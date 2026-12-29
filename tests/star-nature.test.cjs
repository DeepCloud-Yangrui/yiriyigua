const test=require('node:test')
const assert=require('node:assert/strict')
const {starNature}=require('../sources')
test('十四主星按资料列五行，多重记法与未知星不强配唯一五行',()=>{
  const stars='紫微 天机 太阳 武曲 天同 廉贞 天府 太阴 贪狼 巨门 天相 天梁 七杀 破军'.split(' ')
  assert.deepEqual(stars.map(name=>starNature(name).label),
    ['己土','乙木','丙火','辛金','壬水','丁火','戊土','癸水','甲木（气为水）','癸水、己土（藏金木）','壬水','戊土','辛金','癸水'])
  assert.equal(starNature('巨门').element,null)
  assert.equal(starNature('武曲').element,'金')
  assert.equal(starNature('文曲'),null)
  assert.equal(starNature('__proto__'),null)
  assert.ok(Object.isFrozen(starNature('天相')))
})
