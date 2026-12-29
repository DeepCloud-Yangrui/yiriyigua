'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {getRulePack}=require('../rule-versions')
const {climatePreference,refineTopGroup}=require('../climate-choice')
const {makeContext}=require('../context')
const {collect}=require('../fusion')
const {deriveFusion}=require('../replay')
const {stemElements}=require('../chart')
const version='fusion-1.2'
const now=Date.UTC(2026,11,29)
function input(date,time='04:00',v=version) {
  return makeContext({date,time,gender:'女'},'2025-11-01',{version:v},now)
}

test('D 缺辛而庚透且有根，取消 1.1 优先。庚辛仍分别记录',()=>{
  const old=deriveFusion(input('2000-02-05','12:00','fusion-1.1'))
  const result=deriveFusion(input('2000-02-05','12:00'))
  const {climateNeed:n,climatePreference:p}=result.readings
  assert.equal(n.status,'已有')
  assert.equal(n.items[0].stem,'辛')
  assert.equal(n.items[0].effectiveStem,'庚')
  assert.equal(n.items[0].evidence.visible.length,0)
  assert.ok(n.items[0].substitute.evidence.hidden.length)
  assert.deepEqual(p.preferredElements,[])
  assert.equal(old.steps[2].value,4)
  assert.deepEqual(result.steps.map(x=>x.value),[19,29,14,31,24,9,1])
  assert.ok(result.steps.every(s=>!s.refinement.changed))
})

test('壬寅取庚，无金，仍能细分。A 申中壬只藏未透，扶抑分歧不改号',()=>{
  const sample=deriveFusion(input('1999-02-09'))
  assert.equal(sample.readings.climateNeed.status,'待补')
  assert.deepEqual(sample.readings.climatePreference.preferredElements,['金'])
  assert.deepEqual(sample.steps.map(s=>s.value),[19,29,4,31,34,9,4])
  assert.deepEqual(sample.steps.filter(s=>s.refinement.changed).map(s=>s.ordinal),[3,5,7])
  const a=deriveFusion(input('2000-08-16'))
  assert.equal(a.readings.climateNeed.status,'部分具备')
  assert.ok(a.readings.climatePreference.disagreements.some(d=>d.element==='水'))
  assert.ok(a.steps.every(s=>!s.refinement.changed))
})

function preference(stems,statuses,avoid=[]) {
  const rd=collect(input('2000-02-05','12:00'))
  const {balance}=rd.bazi.facts.schools
  balance.favor=['水','金','木','火','土'].filter(e=>!avoid.includes(e))
  balance.avoid=avoid
  const items=[...stems].map((stem,i)=>({stem,element:stemElements[stem],status:statuses[i]}))
  const pending=items.filter(i=>i.status==='待补').map(i=>i.stem)
  const need={...rd.climateNeed,items,required:[...stems],pending,status:'待补',reason:'受控共同条件',
    preferredElements:pending.map(s=>stemElements[s])}
  return climatePreference({...rd,climateNeed:need},getRulePack(version))
}
test('共同组不能拆取，任何必要项受制、不全或扶抑相反都阻止优先',()=>{
  for (const status of ['未定','部分具备','受制'])
    assert.deepEqual(preference('庚丁',['待补',status]).preferredElements,[])
  assert.deepEqual(preference('庚丁',['待补','已有'],['火']).preferredElements,[])
  assert.deepEqual(preference('庚丁',['待补','已有']).preferredElements,['金'])
  assert.deepEqual(preference('庚辛',['待补','待补']).preferredElements,['金'])
})
test('两种待补五行必须同时出现在最高组，不能从中任挑一种',()=>{
  const p=preference('庚丁',['待补','待补'])
  const row=(value,element)=>({value,element,eligible:true,zone:'front',keys:[0,0,0,0],
    decision:{conflicts:[],directions:{bazi:'支持'}}})
  const g=[row(1,'水'),row(2,'火'),row(4,'金')]
  assert.deepEqual(refineTopGroup(g,p).finalGroup,[2,4])
  assert.equal(refineTopGroup(g.slice(1),p).changed,false)
  assert.equal(refineTopGroup(g.slice(0,2),p).changed,false)
})

test('14 个并用条目都经过逐干核实，分歧不加入三术冲突，分用未定不取',()=>{
  const {ruleFor}=require('../climate-rules')
  const keys='庚亥 癸午 癸未 癸亥 甲寅 甲戌 甲亥 丁巳 丁酉 丁戌 庚酉 庚子 辛午 辛子'.split(' ')
  for(const key of keys) {
    const r=ruleFor(...key,'conditions-1')
    assert.ok(r.stems.length>=2,key)
    assert.ok(r.branches.length || r.status==='仅解读',key)
    for (const b of r.branches) {
      assert.equal(new Set(b.required).size,b.required.length,key)
      assert.ok(b.required.every(s=>!b.auxiliary.includes(s)),key)
    }
  }
  const rd=collect(input('1999-02-09'))
  const p=climatePreference({...rd,climateNeed:{...rd.climateNeed,status:'未定'}},getRulePack(version))
  assert.deepEqual(p.preferredElements,[])
  assert.throws(()=>climatePreference({...rd,climateNeed:{...rd.climateNeed,revision:'wrong'}},getRulePack(version)))
})

test('受制和关键前提未定的真盘均不细分。原局证据可定位，不进入其他版本',()=>{
  for (const [date,time,status] of [['1990-05-08','10:00','受制'],['2000-04-09','12:00','未定']]) {
    const r=deriveFusion(input(date,time))
    assert.equal(r.readings.climateNeed.status,status)
    assert.deepEqual(r.readings.climatePreference.preferredElements,[])
    assert.ok(r.steps.every(s=>!s.refinement.changed))
    assert.ok(!('climateNeed' in collect(input(date,time,'fusion-1.1'))))
    for(const path of r.readings.climatePreference.factIds)
      assert.notEqual(path.split('.').reduce((o,k)=>o?.[k],r.readings),undefined,path)
  }
})
