'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {sample,natal}=require('./climate-v2-utils.cjs')
const {collectEvidence}=require('../climate-evidence')
const {evaluatePredicate:check}=require('../climate-predicates')
const {buildBazi}=require('../bazi-facts')
test('扶抑标签、受控开关不能替旺衰背书，改根位可以回查依据',()=>{
  const n=sample('wood'),f=collectEvidence(n)
  n.conditions={strongWood:true}
  n.strength='偏弱'
  assert.deepEqual(check('木旺',f),check('木旺',collectEvidence(n)))
  assert.equal(check('木旺',f).value,null)
  const changed=collectEvidence(buildBazi({pillars:['乙酉','癸未','甲辰','丁卯']}))
  assert.notDeepEqual(check('木旺',f).roots,check('木旺',changed).roots)
  const z=collectEvidence(buildBazi({pillars:['甲午','己未','丁卯','丙午']}))
  assert.equal(check('金水多',z).value,false)
  assert.equal(check('庚少',collectEvidence(sample('noBingGui'))).value,null)
})
test('仅一个旺势被确认且竞争全部排除才可用',()=>{
  const {uniquePath}=require('../climate-predicates')
  assert.equal(uniquePath([false,true,false]),1)
  for(const group of [[true,true,false],[true,null,false],[false,false,false],[null,null,null]])
    assert.equal(uniquePath(group),-1)
})
test('从杀有明确反证可排除，阻隔和多少不看字数猜测',()=>{
  assert.equal(check('从杀例外',collectEvidence(sample('peer'))).value,false)
  assert.equal(check('癸阻隔',collectEvidence(sample('wood'))).value,null)
  assert.equal(check('癸旺',collectEvidence(sample('cold'))).value,null)
})
