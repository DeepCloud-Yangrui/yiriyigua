'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {collectEvidence}=require('../climate-evidence')
const {buildBazi}=require('../bazi-facts')
test('日主、月藏、另透、别支藏和残缺资料独立',()=>{
  const n=buildBazi({pillars:['癸未','壬戌','戊午','戊午']})
  const e=collectEvidence(n)
  assert.deepEqual(e.visible,['癸','壬','戊'])
  assert.equal(e.byStem.戊.visible[0].index,3)
  assert.equal(e.byStem.辛.hidden[0].index,1)
  assert.equal(e.elsewhere.includes('辛'),false)
  n.pillars[1].hidden=[]
  assert.equal(collectEvidence(n).complete,false)
  assert.equal(collectEvidence(null).complete,false)
})
