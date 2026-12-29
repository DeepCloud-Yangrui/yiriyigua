'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {sample,run,natal}=require('./climate-v2-utils.cjs')
const rows=require('./fixtures/climate-v2-rules.json')
const yes=key=>{
  const [date,time]=rows.find(r=>r.key===key).yes.split(' ')
  return run(natal({date,time}))
}
test('乙申专项确认己，未满足同干根不能算已有',()=>{
  const a=run(sample('noBingGui'))
  assert.deepEqual(a.required,['己'])
  assert.equal(a.status,'部分具备')
})
test('另透丁只排除无比印，不因排除从杀就放行',()=>{
  const a=run(sample('peer'))
  assert.ok(a.alternatives.includes('甲先庚辅'))
  assert.equal(a.status,'未定')
})
test('同类只查一次，辅助和跨五行候选保持职责',()=>{
  for(const [key,alt] of [['丙寅','癸'],['丙巳','癸'],['丁申','乙']])
    assert.equal(yes(key).items[0].substitute.stem,alt)
  assert.equal(yes('丙戌').assist,'癸')
  for(const key of ['丙卯','丁巳','壬酉']){
    const a=yes(key)
    assert.ok(a.alternatives.length)
    assert.equal(a.status,'未定')
    assert.deepEqual(a.preferredElements,[])
  }
})
