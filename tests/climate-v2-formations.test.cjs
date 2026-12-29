'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {sample,natal}=require('./climate-v2-utils.cjs')
const {collectEvidence}=require('../climate-evidence')
const {evaluatePredicate:check}=require('../climate-predicates')
const {buildBazi}=require('../bazi-facts')
const from=pillars=>collectEvidence(buildBazi({pillars}))
test('缺支、半合、重复支可以排除完整形，不能从缺资料得出不成局',()=>{
  for(const a of [['乙亥','癸未','甲辰','丁巳'],['乙亥','癸未','甲子','乙亥']]){
    const f=from(a)
    assert.equal(check('木局',f).value,false)
    assert.equal(check('未成木局',f).value,true)
  }
  assert.equal(check('未成木局',{}).value,null)
})
test('亥卯未及巳酉丑齐而有冲突，字齐有据、成化未知',()=>{
  for(const [id,name,form] of [['wood','木局','亥卯未'],['metal','金局','巳酉丑']]){
    const f=collectEvidence(sample(id))
    const c=check(name,f)
    assert.equal(c.value,null)
    assert.ok(c.shapes.some(x=>x.pattern===form && !x.missing.length && x.conflicts.length))
    assert.equal(check('未成'+name,f).value,null)
  }
})
test('三会不与三合混合计数，土局无三合捷径',()=>{
  const f=from(['庚申','乙酉','丙戌','癸巳'])
  assert.equal(check('金局',f).shapes[1].missing.length,0)
  assert.equal(check('土局',f).value,null)
  assert.equal(check('土局',from(['甲子','壬申','丁卯','乙亥'])).value,false)
})
test('明合缺一方可排除，同见也不能算化，争合保留位置',()=>{
  const f=from(['戊寅','癸酉','戊午','乙卯'])
  assert.equal(check('戊癸合化',f).value,null)
  assert.equal(check('丁壬合化',f).value,false)
  assert.equal(check('戊癸合化',f).pairs.length,2)
})
