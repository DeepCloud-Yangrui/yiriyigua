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
    if(r.group==='A'){
      assert.deepEqual(rule.extra,r.extra,r.key)
      assert.equal(rule.scope,'明文')
      assert.ok(rule.checks.length)
    }
  }
  assert.equal(ruleForV2('甲','无'),null)
})
