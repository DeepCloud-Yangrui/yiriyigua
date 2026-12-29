const test=require('node:test')
const assert=require('node:assert/strict')
const {chartFor}=require('../chart')
const {derive}=require('../numbers')
const {version,cases}=require('./fixtures/fusion-1.json')
test('对照 A、B、C 的两区手算组长、位置和取出顺序，最后才升序',()=>{
  for (const {birth,target,values,sizes,positions} of cases) {
    const chart=chartFor({...birth,gender:'女'},'clock')
    const r=derive(chart,target,{version})
    assert.deepEqual(r.steps.map(s=>s.group.length),sizes)
    assert.deepEqual(r.steps.map(s=>s.index),positions)
    assert.deepEqual(r.steps.map(s=>s.value),values)
    assert.deepEqual(r.front,values.slice(0,5).sort((a,b)=>a-b))
    assert.deepEqual(r.back,values.slice(5).sort((a,b)=>a-b))
  }
})
