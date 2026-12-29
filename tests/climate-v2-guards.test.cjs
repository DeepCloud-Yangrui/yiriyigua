'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {sample,run}=require('./climate-v2-utils.cjs')
test('子丑齐且另透癸时丙有根仍不足，仅换年支就解除本条限制',()=>{
  assert.equal(run(sample('cold')).status,'受制')
  assert.equal(run(sample('warm')).status,'已有')
})
test('甲丑庚全丁缺时禁止通关，不新增丁票',()=>{
  const a=run(sample('noDing'))
  assert.deepEqual(a.required,['庚'])
  assert.equal(a.status,'部分具备')
  assert.equal(run(sample('withDing')).status,'已有')
})
test('辛午癸代壬有戊透、只藏、不见戊分开核查',()=>{
  assert.equal(run(sample('wu')).status,'受制')
  assert.equal(run(sample('hiddenWu')).status,'未定')
  assert.ok(!run(sample('noWu')).blockedBy.includes('辛午.戊阻'))
})
test('戊戌仅月藏不可当作金透，资料残缺不能走反向',()=>{
  const n=sample('monthMetal')
  assert.equal(run(n).status,'未定')
  for(const key of ['monthMetal','cold','noDing','wu']){
    const bad=sample(key)
    delete bad.pillars[3].hidden
    assert.equal(run(bad).status,'未定')
  }
})
test('月藏以外另藏金与透金，两种情况不混作一类',()=>{
  const {natal}=require('./climate-v2-utils.cjs')
  const oct=date=>run(natal({date,time:'00:00'}))
  assert.equal(oct('1970-10-15').branch,'戊戌.hasMetal')
  assert.match(oct('1973-10-19').reason,/别支/)
  assert.match(run(sample('monthMetal')).reason,/固定藏辛/)
})

test('辛午火局已排除，候补复查癸只藏，仍不满足透根要求',()=>{
  const n=sample('noWu'),x=run(n)
  const raw=require('../climate-need').assessClimate(n,require('../climate-rules').ruleFor('辛','午','conditions-1'))
  assert.equal(raw.status,'未定')
  assert.equal(x.conditions.find(c=>c.id==='noFireFormation').value,true)
  assert.equal(x.status,'部分具备')
  assert.equal(x.items[1].substitute.status,'部分具备')
  assert.equal(x.items[1].effectiveStem,null)
  assert.deepEqual(x.preferredElements,[])
  assert.deepEqual(run({...n,conditions:{fireFormation:true}}),x)
})
test('丙寅成局未核不认可候补全备，火局可排除时仍核癸透根',()=>{
  const {natal}=require('./climate-v2-utils.cjs')
  const a=run(natal({date:'1973-02-19',time:'12:00'}))
  assert.equal(a.checks.find(c=>c.id==='丙寅.判据.火局')?.value,null)
  assert.equal(a.status,'未定')
  assert.equal(a.items[0].effectiveStem,null)
  assert.equal(a.items[0].substitute.status,'未定')
  assert.deepEqual(a.preferredElements,[])
  assert.equal(run(natal({date:'1970-02-25',time:'10:00'})).items[0].effectiveStem,'癸')
})
test('出生时钟无效，专段不能把未核重新改成已有',()=>{
  const {natal}=require('./climate-v2-utils.cjs')
  const n=natal({date:'1973-05-10',time:'00:00'})
  assert.equal(run(n).status,'已有')
  n.chart.times.clock={}
  const failed=run(n)
  assert.equal(failed.status,'未定')
  assert.equal(failed.branch,null)
  assert.match(failed.reason,/节令/)
})

test('经个人盘入口看到的候补、额外优先和复算记录保持一致',()=>{
  const {makeContext}=require('../context')
  const {deriveFusion,replay}=require('../replay')
  const {needLines}=require('../reading')
  for(const [date,time,status,description] of [
    ['1979-06-23','02:00','部分具备',/完整火局已排除/],
    ['1973-02-19','12:00','未定',/火局仍待核/]
  ]){
    const ctx=makeContext({date,time,gender:'女'},'2025-11-01',{version:'fusion-2.1'},Date.UTC(2026,11,29))
    const {readings:r,steps}=deriveFusion(ctx)
    assert.equal(r.climateNeed.status,status)
    assert.equal(r.baziVerdict.prioritySource,null)
    assert.match(needLines(r).join(' '),description)
    assert.ok(steps.every(s=>!s.refinement.changed))
    assert.deepEqual(replay(ctx,r,steps).steps,steps)
  }
})
