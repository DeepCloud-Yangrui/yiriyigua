const test = require('node:test')
const assert = require('node:assert/strict')
const {chartFor} = require('../chart')
const {derive} = require('../numbers')
const {makeContext} = require('../context')
const core = require('./fixtures/core-2.1.json')
const {buildBazi,assessNatal,readBaziAt} = require('../bazi')
const chart=chartFor(core.birth,'clock')
const example=buildBazi(chart)
const synthetic=pillars=>buildBazi({pillars})

test('旺衰平分，戌藏丁为丙的异干余气根，月令耗身与两甲生身相抵',()=>{
  const natal=synthetic(['甲子','甲申','丙戌','庚子'])
  const {facts,findings}=assessNatal(natal)
  assert.deepEqual(facts.evidence.map(e=>e.verdict),['泄耗克','持平','助身'])
  assert.equal(facts.strength,'相当')
  assert.deepEqual(facts.schools.balance.favor,[])
  assert.deepEqual(facts.schools.balance.avoid,[])
  assert.deepEqual(facts.schools.balance.unknown,[...'木火土金水'])
  assert.ok(findings.some(f=>f.ruleId==='bazi.balance' && f.direction==='无法判断'))
  // 旧计分在此例为木火 8 对土金水 19，不能覆盖新判断。
  assert.deepEqual([facts.comparison.support,facts.comparison.drain,facts.comparison.strength],[8,19,'偏弱'])
})

test('调候与扶抑相反，丙日申月的水保留两种方向和各自出处',()=>{
  const {facts,findings}=assessNatal(example,'seasonal')
  assert.equal(facts.strength,'偏弱')
  assert.deepEqual(facts.evidence.map(e=>[e.name,e.verdict]),[['得令','泄耗克'],['得地','助身'],['得势','泄耗克']])
  for (const item of facts.evidence) assert.ok(item.reason && item.counter)
  const {balance,seasonal}=facts.schools
  assert.deepEqual(balance.favor,['火','木'])
  assert.deepEqual(balance.avoid,['土','金','水'])
  assert.deepEqual(seasonal.favor,['水'])
  assert.deepEqual(seasonal.avoid,[])
  assert.deepEqual(seasonal.unknown,[...'木火土金'])
  assert.ok(facts.conflicts.some(c=>c.includes('水') && c.includes('扶抑') && c.includes('调候')))
  assert.ok(findings.some(f=>f.subject==='水' && f.direction==='制约' && f.sourceId===balance.sourceId))
  assert.ok(findings.some(f=>f.subject==='水' && f.direction==='支持' && f.sourceId===seasonal.sourceId))
  const {comparison}=facts
  assert.deepEqual([comparison.version,comparison.support,comparison.drain],['core-2.1',15,17])
  assert.ok(comparison.avoid.includes('土') && comparison.structureUseful.includes('土'))
})

test('格局条件缺失，主气未透与月支受冲仍保留，丁申调候已可独立查证',()=>{
  const natal=synthetic(['戊子','壬申','丁酉','壬寅'])
  const {facts,status,warnings}=assessNatal(natal,'structure')
  const {structure,seasonal}=facts.schools
  assert.equal(status,'完整')
  assert.doesNotMatch(warnings.join(''),/调候/)
  assert.equal(seasonal.sourceId,'qtbj.丁申')
  assert.deepEqual(seasonal.favor,['木'])
  assert.match(structure.details.join(''),/庚.*未透/)
  assert.match(structure.details.join(''),/冲/)
  assert.deepEqual(structure.unknown,[...'木火土金水'])
  assert.deepEqual([structure.favor,structure.avoid],[[],[]])
})

test('通关保留相克双方和中间五行，重复天干不重复列路径',()=>{
  const {bridge}=assessNatal(example,'bridge').facts.schools
  assert.equal(bridge.details.length,2)
  assert.match(bridge.details.join(''),/金生水.*水生木/)
  assert.match(bridge.details.join(''),/火生土.*土生金/)
  assert.deepEqual(bridge.favor,[])
})

test('专旺、从格仅提示人工核对，普通偏旺仍能得出扶抑倾向',()=>{
  for(const [pillars,notice] of [
    [['甲寅','甲子','甲寅','甲子'],/专旺/],
    [['庚申','庚申','丙子','壬子'],/从格/]
  ]){
    const {facts}=assessNatal(synthetic(pillars))
    assert.match(facts.special,notice)
    assert.equal(facts.strength,'无法判断')
    assert.deepEqual(facts.schools.balance.unknown,[...'木火土金水'])
  }
  const {facts}=assessNatal(synthetic(['甲寅','甲子','甲辰','庚申']))
  assert.equal(facts.strength,'偏旺')
  assert.deepEqual(facts.schools.balance.favor,['火','土','金'])
  assert.deepEqual(facts.schools.balance.avoid,['木','水'])
})

test('各流派切换只改变选中项，流日同序参考固定扶抑，七步保持修正版',()=>{
  const before=structuredClone(example)
  const ctx=makeContext(chart,core.date,{version:core.version})
  for(const key of ['balance','seasonal','structure','bridge']){
    const {facts,findings}=readBaziAt(example,ctx,key)
    assert.equal(facts.activeSchool,key)
    assert.deepEqual(Object.keys(facts.schools).filter(k=>facts.schools[k].active),[key])
    assert.equal(facts.layers[3].pillar,'甲戌')
    assert.deepEqual([facts.dayReference.element,facts.dayReference.direction],['木','支持'])
    assert.equal(new Set(findings.map(f=>f.id)).size,findings.length)
    for (const f of findings){
      assert.ok(f.system==='bazi' && f.layer && f.subject && f.relation && f.sourceId && f.ruleId)
      assert.equal(f.usage,'仅作解读')
      assert.ok(['支持','制约','中性','无法判断'].includes(f.direction))
      assert.ok(f.factIds.length)
      for (const id of f.factIds) assert.notEqual(id.split('.').reduce((a,k)=>a?.[k],facts),undefined,id)
    }
  }
  assert.deepEqual(example,before)
  assert.deepEqual(derive(chart,core.date,{context:ctx}).steps.map(s=>s.index),core.positions)
})

test('流日同序细分只适用于融合版，避开有冲突的候选',()=>{
  for(const version of ['classic-1','core-2.1','fusion-1']){
    const ctx=makeContext(chart,'2025-11-04',{version})
    const {facts,findings}=readBaziAt(example,ctx)
    assert.equal(facts.dayReference.element,'火')
    const finding=findings.find(f=>f.id==='bazi.day-reference')
    if (version==='fusion-1') {
      assert.match(facts.dayReference.reason,/无冲突.+同序/)
      assert.equal(finding.usage,'参与计算')
    } else {
      assert.match(facts.dayReference.reason,/不改七步/)
      assert.equal(finding.usage,'仅作解读')
    }
  }
})

test('换目标日只更换动态解释，出生前保留本命并停用同序参考',()=>{
  const at=date=>readBaziAt(example,makeContext(chart,date))
  const today=at(core.date), later=at('2025-11-03'), early=at('2000-08-15')
  assert.deepEqual(today.facts.schools,later.facts.schools)
  assert.deepEqual(today.facts.evidence,later.facts.evidence)
  assert.equal(later.facts.layers[3].pillar,'丙子')
  assert.equal(later.facts.dayReference.element,'火')
  assert.equal(early.status,'部分可用')
  assert.equal(early.facts.timelineStatus,'不可用')
  assert.deepEqual(early.facts.natal,example)
  assert.equal(early.facts.dayReference,null)
  assert.deepEqual(early.facts.layers,[])
})

test('未知流派拒绝静默回退，陈旧或缺失的本命记录不能用于推演',()=>{
  for(const school of ['other','toString',null]) assert.throws(()=>assessNatal(example,school),/流派/)
  for(const natal of [null,{...example,dayStem:'乙'},{...example,pillars:[]}]){
    const r=readBaziAt(natal,makeContext(chart,core.date))
    assert.equal(r.status,'不可用')
    assert.deepEqual(r.findings,[])
    assert.ok(r.warnings.length)
  }
})

test('反例 B 的三项扶抑偏旺，保留旧版 14 对 19 偏弱与调候分歧',()=>{
  const input=chartFor({date:'2000-08-02',time:'16:00',gender:'女'},'clock')
  assert.deepEqual(input.pillars,['庚辰','癸未','壬辰','戊申'])
  const f=assessNatal(buildBazi(input)).facts
  assert.deepEqual(f.evidence.map(e=>e.verdict),['泄耗克','助身','助身'])
  assert.equal(f.strength,'偏旺')
  assert.deepEqual([f.comparison.support,f.comparison.drain,f.comparison.strength],[14,19,'偏弱'])
  assert.ok(f.schools.balance.avoid.includes('金'))
  assert.deepEqual(f.schools.seasonal.favor,['金'])
})
