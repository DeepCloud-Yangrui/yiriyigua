'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {chartFor}=require('../chart')
const {buildBazi}=require('../bazi-facts')
const {ruleFor}=require('../climate-rules')
const {assessClimate}=require('../climate-need')
const cases=require('./fixtures/climate-v2-cases.json')
test('复核用例须能从历法排出，不能预先灌入条件',()=>{
  for(const {date,time,pillars,key} of Object.values(cases)){
    const c=chartFor({date,time,gender:'女'},'clock',Date.UTC(2026,11,29))
    assert.equal(c.pillars.join(''),pillars,date)
    const n=buildBazi(c)
    assert.equal(n.dayStem+n.monthBranch,key)
    assert.equal(n.conditions,undefined)
    const need=assessClimate(n,ruleFor(...key,'conditions-1'))
    if(key==='癸丑') assert.equal(need.status,'已有')
    if(key==='戊戌') assert.equal(need.branch,'戊戌.hasMetal')
  }
})
