'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const rows=require('./fixtures/climate-v2-rules.json')
const {ruleForV2}=require('../climate-rules-v2')
test('120 条来源与独立预期一致，补段和主段分开',()=>{
  assert.equal(new Set(rows.map(r=>r.key)).size,120)
  assert.deepEqual(['原','A','B','C'].map(g=>rows.filter(r=>r.group===g).length),[34,46,36,4])
  for(const r of rows){
    const rule=ruleForV2(...r.key)
    assert.equal(rule.sourceId,'qtbj.'+r.key)
    assert.deepEqual(rule.base.paragraphs,r.paragraphs)
    assert.deepEqual(rule.extra,r.extra,r.key)
    if(['A','B'].includes(r.group)){
      assert.equal(rule.scope,r.group==='A'?'明文':'复杂')
      assert.ok(rule.checks.length)
    }
  }
  assert.equal(ruleForV2('甲','无'),null)
})
