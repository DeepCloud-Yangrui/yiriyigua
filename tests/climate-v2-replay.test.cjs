'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {makeContext}=require('../context')
const {deriveFusion,replay}=require('../replay')
const {getRulePack}=require('../rule-versions')
const {needLines}=require('../reading')
const {lookupSource,forRule}=require('../catalog')
const ctx=(version='fusion-2.1')=>makeContext({date:'1973-05-10',time:'00:00',gender:'女'},'2025-11-01',
  {version,external:{enabled:true,value:1}},Date.UTC(2026,11,29))

test('条件来源、未采纳意见、藏干、外应、未取候选和第七步一律独立复算',()=>{
  const c=ctx(),{readings:r,steps}=deriveFusion(c)
  assert.deepEqual(replay(c,r,steps).steps,steps)
  assert.equal(r.climateNeed.status,'已有')
  assert.equal(r.baziVerdict.prioritySource,'bridge')
  assert.match(needLines(r).join(' '),/调候复核.*conditions-2.*丙巳.*候补/)
  const old=deriveFusion(ctx('fusion-2.0'))
  assert.doesNotMatch(needLines(old.readings).join(' '),/conditions-2/)
  assert.throws(()=>replay(c,r,steps,getRulePack('fusion-2.0')))
  assert.throws(()=>replay(c,old.readings,steps))
  for(const change of [
    x=>x.bazi.facts.natal.pillars[0].hidden[0].stem='假',
    x=>x.climateNeed.checks[0].value=null,
    x=>x.climateNeed.checks[0].factIds[0]='bazi',
    x=>x.climateNeed.locator='换段',
    x=>x.baziVerdict.ignored[0].ignoredReason='改写',
    x=>x.ctx.offset=9,
    x=>x.ctx.external.value=9
  ]){
    const copy=structuredClone(r)
    change(copy)
    assert.throws(()=>replay(c,copy,steps))
  }
  for(const step of [1,7]){
    const copy=structuredClone(steps)
    if(step===1) copy[0].ranked.find(row=>row.value!==copy[0].value).keys[0]=999
    else copy[6].refinement.prioritySource='伪造'
    assert.throws(()=>replay(c,r,copy),{step})
  }
})
test('新增来源双向可查，原段和补段分开记录',()=>{
  const r=deriveFusion(ctx()).readings
  assert.ok(forRule('fusion-2.1').includes(lookupSource('climate-conditions-2')))
  assert.ok(r.climateNeed.sourceIds.includes('climate-conditions-2'))
  assert.deepEqual(r.climateNeed.extra,require('../climate-rules-v2').ruleForV2('丙','巳').extra)
  for(const item of [r.climateNeed,...r.climateNeed.checks,...r.baziVerdict.evidence]){
    for(const path of item.factIds) assert.notEqual(path.split('.').reduce((x,k)=>x?.[k],r),undefined,path)
    for(const id of item.sourceIds) assert.ok(lookupSource(id),id)
  }
})
