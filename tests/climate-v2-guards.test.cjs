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
