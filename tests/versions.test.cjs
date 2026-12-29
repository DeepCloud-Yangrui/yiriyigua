const test = require('node:test')
const assert = require('node:assert/strict')
const {chartFor} = require('../chart')
const {derive,deriveClassic} = require('../numbers')
const classic = require('./fixtures/classic-1.json')
const snapshot = require('./fixtures/snapshot-74bbf31.json')
const core = require('./fixtures/core-2.1.json')
const chart = chartFor(classic.birth,'clock')
const {date} = classic

test('历史演示不跟随个人版本，双参数入口默认按融合版 2.1 综合排序',()=>{
  const personal=derive(chart,date)
  assert.equal(personal.method.version,'fusion-2.1')
  assert.equal(personal.policy,'combined')
  assert.deepEqual(personal,derive(chart,date,{version:'fusion-2.1'}))
  assert.equal(personal.readings.baziVerdict.revision,'verdict-2')
  assert.ok(personal.steps.every(s=>s.refinement.revision==='verdict-2'))
  assert.deepEqual(personal.steps.map(s=>s.value),[18,28,3,23,13,2,7])
  assert.deepEqual(derive(chart,date,{version:core.version}).steps.map(s=>s.value),core.order)
  const history=derive(chart,date,{version:classic.version})
  assert.deepEqual(history,deriveClassic(chart,date))
  assert.equal(history.method.version,classic.version)
  assert.equal(history.front[2],9)
  assert.deepEqual(derive(chart,date),personal)
})

test('不传版本也执行 2.1 通关，原融合版和两个过渡版本可单独复现',()=>{
  const c=chartFor({date:'2000-06-07',time:'12:00',gender:'女'},'clock')
  const options={external:{enabled:true,value:1}}
  const auto=derive(c,date,options)
  assert.equal(auto.version,'fusion-2.1')
  assert.equal(auto.steps[5].refinement.prioritySource,'bridge')
  assert.equal(auto.steps[5].value,5)
  for (const version of ['fusion-1','fusion-1.1','fusion-1.2']) {
    const manual=derive(c,date,{...options,version})
    assert.equal(manual.version,version)
    assert.equal(manual.steps[5].value,4)
    assert.equal(manual.readings.baziVerdict,undefined)
  }
})

test('增强快照仅供复核，未知版本与不相符的日期和时刻停止计算',()=>{
  for(const version of [snapshot.version,'fusion-2','',null,'toString'])
    assert.throws(()=>derive(chart,date,{version}),/版本/)
  for(const version of [classic.version,core.version]){
    const context={date,time:'12:00'}
    assert.deepEqual(derive(chart,date,{version,context}),derive(chart,date,{version}))
    assert.throws(()=>derive(chart,date,{version,context:{...context,date:'2025-11-02'}}),/日期/)
    assert.throws(()=>derive(chart,date,{version,context:{...context,time:'15:20'}}),/午时/)
  }
})

test('三个版本的手算记录均能独立复算，位置与取出值分开核对',()=>{
  for(const f of [classic,snapshot,core]){
    const pools=[35,12].map(n=>Array.from({length:n},(_,i)=>i+1))
    const order=f.terms.map((terms,i)=>{
      const pool=pools[Number(i>=5)]
      const base=terms.reduce((a,b)=>a+b,20251101)
      const total=base+f.relationShift+f.baziShifts[i]+f.lineShifts[i]
      const position=total%pool.length || pool.length
      assert.equal(f.baseTotals[i],base)
      assert.equal(f.finalTotals[i],total)
      assert.equal(f.positions[i],position)
      return pool.splice(position-1,1)[0]
    })
    assert.deepEqual(f.order,order)
    assert.deepEqual(f.front,order.slice(0,5).sort((a,b)=>a-b))
    assert.deepEqual(f.back,order.slice(5).sort((a,b)=>a-b))
  }
})

for(const f of [classic,core]) {
  test(f.version+' 逐项对照样例 A 七步与展示顺序',()=>{
    const original=structuredClone(chart)
    const r=derive(chart,date,{version:f.version})
    assert.deepEqual(chart,original)
    assert.equal(r.version,f.version)
    assert.ok(r.method.title)
    assert.deepEqual(r.front,f.front)
    assert.deepEqual(r.back,f.back)
    assert.equal(r.steps.length,7)
    r.steps.forEach((s,i)=>{
      assert.equal(s.version,f.version)
      assert.equal(s.ordinal,i+1)
      assert.equal(s.zone,i<5?'前区':'后区')
      assert.equal(s.step,i<5?i+1:i-4)
      assert.deepEqual([...s.pillars,s.palaceNumber,...s.terms],f.terms[i])
      assert.equal(s.dateNumber,20251101)
      assert.equal(s.total,f.baseTotals[i])
      assert.equal(s.baseTotal,f.baseTotals[i])
      assert.equal(s.finalTotal,f.finalTotals[i])
      assert.equal(s.modulation.relationShift,f.relationShift)
      assert.equal(s.modulation.baziShift,f.baziShifts[i])
      assert.equal(s.modulation.lineShift,f.lineShifts[i])
      assert.equal(s.poolLength,[35,34,33,32,31,12,11][i])
      assert.equal(s.remaining.length,s.poolLength)
      assert.equal(s.index,f.positions[i])
      assert.equal(s.value,f.order[i])
      assert.equal(s.remaining[s.index-1],s.value)
      assert.ok(s.sourceId && s.selectionReason && s.skipReason)
    })
  })

  test(f.version+' 对照 C 同卦异日，七次位置的差异来自日期整数',()=>{
    const {version,contrastC}=f
    const a=derive(chart,date,{version})
    const c=derive(chart,contrastC.date,{version})
    assert.equal(c.gua.sum,27)
    assert.equal(c.gua.name,a.gua.name)
    assert.equal(c.gua.line,a.gua.line)
    c.steps.forEach((s,i)=>{
      assert.equal(s.baseTotal-a.steps[i].baseTotal,29)
      assert.deepEqual(s.modulation,a.steps[i].modulation)
      assert.notEqual(s.index,a.steps[i].index)
      assert.equal(s.index,contrastC.positions[i])
      assert.equal(s.value,contrastC.order[i])
    })
  })
}

test('手动切换不改变 2.1 默认入口，不能偷换上下文',()=>{
  const {makeContext}=require('../context')
  for (const version of require('../rule-versions').fusionVersions.slice(1)){
    const context=makeContext(chart,date,{version})
    assert.equal(derive(chart,date,{context}).version,version)
    assert.throws(()=>derive(chart,date,{context,version:'fusion-1'}),/不一致/)
    assert.equal(derive(chart,date).version,'fusion-2.1')
  }
})

test('丙巳盘默认第六步走 2.1 通关，手动回到 2.0 后可重现旧结果',()=>{
  const {defaultVersion,makeContext}=require('../context')
  const c=chartFor({date:'1973-05-10',time:'00:00',gender:'女'},'clock')
  assert.equal(defaultVersion,'fusion-2.1')
  const automatic=derive(c,date)
  assert.deepEqual(automatic,derive(c,date,{version:'fusion-2.1'}))
  assert.equal(automatic.readings.climateNeed.status,'已有')
  assert.equal(automatic.steps[5].refinement.prioritySource,'bridge')
  assert.equal(automatic.steps[5].value,9)
  const context=makeContext(c,date,{version:'fusion-2.0'})
  const previous=derive(c,date,{context})
  assert.equal(previous.readings.climateNeed.status,'部分具备')
  assert.equal(previous.steps[5].value,10)
  assert.deepEqual(derive(c,date),automatic)
})

test('默认版 2.1 与手动版 2.0 使用各自的裁决和调候修订',()=>{
  for(const [v,rev,c] of [['fusion-2.1','verdict-2','conditions-2'],['fusion-2.0','verdict-1','conditions-1']]){
    const result=v==='fusion-2.1'?derive(chart,date):derive(chart,date,{version:v})
    assert.equal(result.version,v)
    assert.equal(result.readings.baziVerdict.revision,rev)
    assert.equal(result.readings.climateNeed.revision,c)
  }
})
