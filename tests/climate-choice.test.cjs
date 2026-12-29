'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {climatePreference,refineTopGroup}=require('../climate-choice')
const {getRulePack}=require('../rule-versions')
const {makeContext}=require('../context')
const {collect,opinions}=require('../fusion')
const {climateEntries}=require('../sources')
const {buildPool,stepSpec,rankPool}=require('../mapping')
const {version,cases}=require('./fixtures/fusion-1.1.json')
const pack=getRulePack(version)
const now=Date.parse('2026-12-29T00:00:00Z')

function synthetic(key='癸寅',favor=['金','木','水','火','土'],avoid=[]) {
  const [dayStem,monthBranch]=key
  return {bazi:{facts:{activeSchool:'balance',natal:{dayStem,monthBranch},schools:{
    balance:{active:true,sourceId:'bazi.balance',favor,avoid},
    seasonal:{active:false,sourceId:'qtbj.'+key}
  }}}}
}

test('逐条核对首用天干。并用和分用保留解释，庚辛同属金也不能擅选',()=>{
  const counts={preferred:0,joint:0,conditional:0}
  for (const entry of climateEntries()) {
    const input=synthetic(entry.id.slice(5))
    const before=structuredClone(input)
    const p=climatePreference(input,pack)
    const code=entry.stems.length===1?'preferred':entry.stems?'joint':'conditional'
    assert.equal(p.reasonCode,code,entry.id)
    counts[code]++
    assert.equal(p.stems,entry.stems)
    assert.deepEqual(p.preferredElements,code==='preferred'?entry.favor:[])
    assert.ok(p.reason && p.sourceIds.includes(entry.id) && p.sourceIds.includes('bazi.balance'))
    assert.equal(p.ruleId,'climate-choice')
    for (const path of p.factIds)
      assert.notEqual(path.split('.').reduce((obj,k)=>obj?.[k],input),undefined,path)
    assert.deepEqual(input,before)
  }
  assert.deepEqual(counts,{preferred:100,joint:14,conditional:6})
  assert.deepEqual(climatePreference(synthetic('癸亥'),pack).preferredElements,[])
})

test('未知与分歧不补票，资料缺失可跳过，错用另一条资料或规则包须拒绝',()=>{
  const unknown=climatePreference(synthetic('癸寅',[]),pack)
  assert.deepEqual(unknown.preferredElements,[])
  assert.deepEqual(unknown.disagreements,[])
  assert.match(unknown.reason,/未定|不明|无法判断/)
  for (const data of [{},synthetic('')]) {
    if (data.bazi) data.bazi.facts.schools.seasonal.sourceId='bazi.seasonal'
    const p=climatePreference(data,pack)
    assert.deepEqual(p.preferredElements,[])
    assert.equal(p.reasonCode,'unavailable')
  }
  const stale=synthetic()
  stale.bazi.facts.schools.seasonal.sourceId='qtbj.辛未'
  assert.throws(()=>climatePreference(stale,pack),/不符|不一致/)
  for (const bad of [getRulePack('fusion-1'),{...pack,revision:'wrong'},{...pack,strategy:'other'}])
    assert.throws(()=>climatePreference(synthetic(),bad),/版本|规则|修订/)
  const joint=climateEntries().find(entry=>entry.favor.length>1)
  const p=climatePreference(synthetic(joint.id.slice(5),joint.favor.slice(1),[joint.favor[0]]),pack)
  assert.deepEqual(p.disagreements.map(d=>d.element),[joint.favor[0]])
  assert.equal(p.reasonCode,'joint')
  assert.deepEqual(p.preferredElements,[])
})

for (const sample of cases) test(sample.id+' 核对事由、四列和三术方向，调候不改变八字对外意见',()=>{
  const {birth,time,date,source,element,category}=sample
  const context=v=>makeContext({date:birth,time,gender:'女'},date,{version:v},now)
  const old=collect(context('fusion-1')), current=collect(context(version))
  const p=current.climatePreference
  assert.deepEqual(p,climatePreference(current,pack))
  assert.deepEqual(p.preferredElements,category?[]:[element])
  assert.ok(p.sourceIds.includes(source))
  const seasonal=opinions(current,'front',1,element).find(o=>o.id.startsWith('fusion.bazi.seasonal.'))
  assert.equal(seasonal.usage,'仅作解读')
  if (category) {
    assert.match(p.reason,/八字内部分歧/)
    assert.deepEqual(p.disagreements.map(d=>d.element),[element])
    const [d]=p.disagreements
    assert.ok(d.sourceIds.includes('bazi.balance') && d.sourceIds.includes(source))
    assert.ok(d.factIds.includes('bazi.facts.schools.balance.avoid'))
  }
  for (let i=1;i<=7;i++) {
    const spec=stepSpec(old.meihua.facts.gua,i), pool=buildPool(spec.zone)
    const original=rankPool(pool,spec,old), revised=rankPool(pool,spec,current)
    for (const [j,row] of revised.entries()) {
      const before=original[j].decision, after=row.decision
      assert.equal(row.value,original[j].value)
      assert.deepEqual(row.keys,original[j].keys)
      assert.deepEqual(after.directions,before.directions)
      assert.equal(after.category,before.category)
      assert.deepEqual(after.conflicts,before.conflicts)
      if (category && i===1 && row.element===element) {
        assert.equal(after.category,category)
        assert.equal(after.directions.bazi,'制约')
        assert.equal(Boolean(after.conflicts.length),category==='存在冲突')
        if (category==='存在冲突') assert.equal(after.directions.ziwei,'支持')
      }
    }
  }
})

test('全组检查先于筛选。任一成员有冲突、不同键、失效或扶抑不支持就保留原组',()=>{
  const rows=()=>[1,4,6,9].map(value=>({value,element:value%5===4?'金':'水',eligible:true,
    keys:[0,0,1,1],decision:{directions:{bazi:'支持'},conflicts:[]}}))
  const pref=climatePreference(synthetic(),pack)
  const original=rows()
  assert.deepEqual(refineTopGroup(original,pref).finalGroup,[4,9])
  assert.deepEqual(original,rows())
  const unchanged=(items,p=pref)=>{
    const result=refineTopGroup(items,p)
    assert.equal(result.changed,false)
    assert.deepEqual(result.finalGroup,items.map(r=>r.value))
    assert.ok(result.reasonCode && result.reason)
  }
  unchanged(original.slice(0,1))
  unchanged(original.filter(r=>r.element==='金'))
  unchanged(original,{...pref,preferredElements:['火']})
  unchanged(original,{...pref,preferredElements:['水','金']})
  for (const alter of [
    r=>r.decision.conflicts.push('两术相反'),r=>{r.decision.directions.bazi='制约'},
    r=>{r.decision.directions.bazi='无法判断'},r=>{r.eligible=false},
    ...[0,1,2,3].map(i=>r=>r.keys[i]++)
  ]) {
    const items=rows()
    alter(items[2])
    unchanged(items)
  }
})
