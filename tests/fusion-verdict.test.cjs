'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {makeContext}=require('../context')
const {buildBazi}=require('../bazi')
const {getRulePack}=require('../rule-versions')
const {climatePreference}=require('../climate-choice')
const {collect,opinions,resolveOpinions,crossLinks}=require('../fusion')
const {deriveFusion,replay,takeStep}=require('../replay')
const fixture=require('./fixtures/fusion-2.0.json')
const {version,revision,dates}=fixture
const now=Date.UTC(2026,11,29)
const input=([date,time],options={})=>makeContext({date,time,gender:'女'},'2025-11-01',{version,...options},now)

test('2.0 同组 02、04、07、09 无优先取 09，唯一火取 07，格局限制或当期同干响应后仍取 09',()=>{
  const {resolveBazi}=require('../bazi-verdict')
  const pack=getRulePack(version), ctx=input(dates[0])
  const readings=collect(ctx)
  const pool=fixture.group.map(value=>({zone:'front',value,element:[2,7].includes(value)?'火':'金',
    eligible:true,keys:[0,0,0,0],decision:{category:'一致支持',directions:{bazi:'支持'},conflicts:[]}}))
  const base={...readings.bazi.facts,strength:'偏弱',special:null,
    schools:{balance:{active:true,favor:['火','金'],avoid:['土','水','木'],reason:'合成扶抑'}}}
  function run({last='壬申',paused=false,unknown=false}={}) {
    // 只控制需求和扶抑，不将这组条件当作真实乙申条文。
    const natal=buildBazi({pillars:['庚辰','甲申','乙亥',last]})
    const need={revision:'conditions-1',required:['庚','丙'],status:unknown?'未定':'待补',pending:['丙'],
      preferredElements:['火'],sourceIds:['qtbj.乙申'],factIds:['bazi.facts.natal.monthBranch'],
      items:[{stem:'庚',element:'金',status:'已有',test:'visible-rooted',effectiveStem:'庚',
        evidence:{hidden:last==='壬申'?[{index:1},{index:3}]:[{index:1}]}},
        {stem:'丙',element:'火',status:'待补'}],reason:'合成共同条件'}
    const layers=base.layers.map(l=>paused && ['year','month'].includes(l?.key)?
      {...l,stem:'丙',pillar:'丙午'}:l)
    const facts={...base,natal,layers}
    const baziVerdict=resolveBazi(facts,need,layers,pack)
    const p=climatePreference({ctx,bazi:{facts},climateNeed:need,baziVerdict},pack)
    const step=takeStep(pool,{zone:'front',index:1,local:1},fixture.line,0,p)
    assert.equal(step.refinement.originalValue,fixture.ordinary)
    assert.deepEqual(step.refinement.originalGroup,fixture.group)
    return step
  }
  assert.equal(run({unknown:true}).value,fixture.ordinary)
  const preferred=run()
  assert.equal(preferred.value,fixture.fire)
  assert.deepEqual(preferred.group,[2,7])
  assert.equal(preferred.refinement.prioritySource,'climate')
  assert.equal(run({last:'乙丑'}).value,fixture.constrained)
  assert.equal(run({paused:true}).value,fixture.responded)
})

test('时间起卦、报数与外应各自复算，修改内部意见或借用上一版均被拒绝',()=>{
  for(const pair of dates) for(const options of [{},{casting:'numbers',report:[8,16]},
      {external:{enabled:true,value:9999}}]){
    const ctx=input(pair,options),r=deriveFusion(ctx)
    const v=r.readings.baziVerdict
    assert.equal(v.revision,revision)
    assert.ok(r.steps.every(s=>s.version===version && s.refinement.revision===revision))
    assert.deepEqual(replay(ctx,r.readings,r.steps).steps.map(s=>s.value),r.steps.map(s=>s.value))
    const stale=structuredClone(r.readings)
    stale.baziVerdict.directions.金='伪造'
    assert.throws(()=>replay(ctx,stale,r.steps),/一致/)
    const copied=structuredClone(r.steps)
    copied[6].refinement.prioritySource='tampered'
    assert.throws(()=>replay(ctx,r.readings,copied),{step:7})
    assert.throws(()=>replay(ctx,r.readings,r.steps,getRulePack('fusion-1.2')))
    for(const e of [...v.evidence,...v.ignored]){
      for(const path of e.factIds)
        assert.notEqual(path.split('.').reduce((o,k)=>o?.[k],r.readings),undefined,path)
      for(const id of e.sourceIds) assert.ok(require('../catalog').lookupSource(id),id)
    }
  }
  const r=deriveFusion(input(dates[2]))
  assert.ok(r.front.includes(4) && r.back.includes(4))
  assert.notEqual(r.steps[2].id,r.steps[6].id)
})

test('每个候选五行八字只发一个计算意见，同源转述、主术切换与输入倒序不改类别',()=>{
  for(const pair of dates){
    const r=collect(input(pair)), old=collect(input(pair,{version:'fusion-1'}))
    for(const e of '木火土金水'){
      const rows=opinions(r,'front',1,e)
      const b=rows.filter(o=>o.usage==='参与计算' && o.system==='bazi')
      assert.equal(b.length,1)
      assert.equal(b[0].ruleId,'bazi-verdict')
      assert.equal(b[0].direction,r.baziVerdict.directions[e])
      const original=resolveOpinions(opinions(old,'front',1,e))
      const copies=[...rows,...rows,...rows,...crossLinks(r)].reverse()
      for(const policy of ['combined','meihua','bazi','ziwei']){
        const after=resolveOpinions(copies,policy)
        assert.deepEqual(after.directions,original.directions)
        assert.equal(after.category,original.category)
        assert.deepEqual(after.conflicts,original.conflicts)
        assert.ok(after.groups.filter(g=>g.representative.system==='bazi').length<=1)
      }
    }
  }
})

test('相当和专旺仍有诊断，缺命盘时保留其他两术并暂停取数',t=>{
  for(const pair of [['2000-01-01','12:00'],['1972-12-08','00:00']]){
    const ctx=input(pair), r=collect(ctx)
    assert.deepEqual(r.missing,['bazi'])
    assert.deepEqual(r.baziVerdict.preferredElements,[])
    assert.deepEqual([...new Set(Object.values(r.baziVerdict.directions))],['无法判断'])
    assert.throws(()=>deriveFusion(ctx))
  }
  t.mock.method(require('../bazi'),'buildBazi',()=>{throw Error('缺命盘')})
  const ctx=input(dates[0])
  assert.deepEqual(collect(ctx).missing,['bazi'])
  assert.throws(()=>deriveFusion(ctx))
})

test('地支同五行不能替代同干响应，年和月都见庚时暂停，不写回本命',()=>{
  const a=dates[2], before=deriveFusion(input(a))
  const ctx=makeContext({date:a[0],time:a[1],gender:'女'},'2020-04-15',{version},now)
  const r=deriveFusion(ctx)
  assert.equal(before.readings.baziVerdict.prioritySource,'climate')
  assert.deepEqual(before.readings.climateNeed,r.readings.climateNeed)
  assert.equal(r.readings.climateNeed.status,'待补')
  assert.equal(r.readings.baziVerdict.response.paused,true)
  assert.deepEqual(r.readings.baziVerdict.response.responded,['庚'])
  assert.deepEqual(r.readings.baziVerdict.preferredElements,[])
  assert.ok(r.steps.every(s=>!s.refinement.changed))
})

test('通关独立于调候。第六步缩组而仍取 10，跳过依据能查回通关',()=>{
  const r=deriveFusion(input(['2000-06-07','12:00']))
  assert.equal(r.readings.climateNeed.status,'已有')
  const s=r.steps[5]
  assert.equal(s.refinement.prioritySource,'bridge')
  assert.deepEqual(s.refinement.originalGroup,[4,5,9,10])
  assert.deepEqual(s.group,[5,10])
  assert.equal(s.value,10)
  assert.equal(s.refinement.valueChanged,false)
  assert.match(s.ranked.find(c=>c.value===4).skipReason,/通关/)
  assert.match(s.selectionReason,/通关/)
  assert.match(s.refinement.reason,/通关/)
  assert.equal(s.refinement.ruleId,'bazi-verdict')
})

test('同一通关盘固定偏移 1 时实际换值，只调整组长，不额外改动偏移',()=>{
  const run=version=>deriveFusion(input(['2000-06-07','12:00'],{version,external:{enabled:true,value:1}}))
  const old=run('fusion-1.2'), newer=run(version)
  assert.deepEqual(old.steps.map(s=>s.value),[25,35,10,30,20,4,10])
  assert.deepEqual(newer.steps.map(s=>s.value),[25,35,10,30,20,5,10])
  assert.equal(newer.steps[5].offset,1)
  assert.equal(newer.steps.filter(s=>s.refinement.changed).length,1)
})

test('缺少 2.0 裁决或修订错配时不能复用其他版本的计算意见',()=>{
  const r=collect(input(dates[0])), old=collect(input(dates[0],{version:'fusion-1.2'}))
  for (const v of [null,undefined,{...r.baziVerdict,revision:'obsolete'}])
    assert.throws(()=>opinions({...r,baziVerdict:v},'front',1,'金'),/裁决/)
  assert.deepEqual(opinions({...old,baziVerdict:r.baziVerdict},'front',1,'金'),
    opinions(old,'front',1,'金'))
})

test('流时显示与待补原用是否同干，切换时辰仍不另开排序列',()=>{
  const read=time=>collect(input(dates[2],{time}))
  const noon=read('12:00'),later=read('13:00')
  const hour=r=>r.baziVerdict.response.layers.find(l=>l.key==='hour')
  assert.equal(hour(noon).stem,'庚')
  assert.match(hour(noon).reason,/与待补庚同干/)
  assert.equal(hour(later).stem,'辛')
  assert.match(hour(later).reason,/与待补庚不同干/)
  for(const r of [noon,later]) {
    assert.equal(hour(r).adopted,false)
    assert.equal(r.baziVerdict.response.paused,false)
    assert.deepEqual(r.baziVerdict.preferredElements,['金'])
  }
  assert.deepEqual(noon.climateNeed,later.climateNeed)
})
