const test = require('node:test')
const assert = require('node:assert/strict')
const {chartFor} = require('../chart')
const {makeContext} = require('../context')
const {collect} = require('../fusion')
const {derive} = require('../numbers')
const {birth,date,contrastC} = require('./fixtures/core-2.1.json')

const now=Date.parse('2026-12-23T00:00:00Z')
const chart=chartFor(birth,'clock',now)
const version='fusion-1'
const context=(target=date,options={})=>makeContext(chart,target,{version,...options},now)
const numbers=(target=date,options={})=>derive(chart,target,{version,context:context(target,options)})

test('保留原融合版排序，默认午时、自选时刻和规则版本互不串用',()=>{
  const result=derive(chart,date,{version})
  assert.equal(result.method.version,version)
  assert.deepEqual(result.steps,numbers().steps)
  assert.deepEqual(derive(chart,date).steps,derive(chart,date,{version:'fusion-2.0'}).steps)
  assert.equal(derive(chart,date,{version:'core-2.1'}).version,'core-2.1')
  assert.throws(()=>derive(chart,date,{school:'seasonal'}),/扶抑/)
  assert.equal(derive(chart,date,{version:'classic-1'}).front[2],9)
  const ctx=context(date,{time:'23:30',policy:'ziwei'})
  const other=derive(chart,date,{context:ctx})
  assert.deepEqual(derive(chart,date,{version,time:'23:30',policy:'ziwei'}).steps,other.steps)
  assert.equal(other.policy,'ziwei')
  assert.equal(other.gua.time,'23:30')
  assert.equal(other.steps[0].decision.policy,'ziwei')
  assert.throws(()=>derive(chart,contrastC.date,{context:ctx}),/日期/)
  assert.throws(()=>derive(chart,date,{version:'core-2.1',context:ctx}),/版本/)
  assert.throws(()=>derive(chart,date,{context:ctx,policy:'bazi'}),/主术/)
})

test('融合版不用隐式时钟，不将另一命盘或启用前的记录接到本次结果',()=>{
  const read=Date.now
  const ctx=context()
  const other=chartFor({...birth,time:'07:10'},'clock',now)
  try {
    Date.now=()=>{throw Error('不可读取系统时间')}
    assert.deepEqual(derive(chart,date,{version}).back,[2,7])
    assert.throws(()=>derive(other,date,{context:ctx}),/命盘/)
    assert.throws(()=>derive(chart,date,{context:{...ctx,offset:12}}),/偏移/)
  } finally {Date.now=read}
})

test('动爻只在最终同序项内移动，四爻动、区内第二步、同序四项回到第一位',()=>{
  const {takeStep}=require('../replay')
  const spec={zone:'front',index:2,local:2}
  const row=(value,keys)=>({zone:'front',value,keys,element:'木',eligible:true,
    decision:{category:'存在冲突',conflicts:['支持与制约并存']}})
  const same=[3,8,13,18].map(n=>row(n,[3,0,0,1]))
  const ranked=[...same,row(23,[3,0,0,2]),row(28,[3,0,1,0]),row(33,[4,0,0,0])]
  const before=structuredClone(ranked)
  const s=takeStep(ranked,spec,4,0)
  assert.deepEqual(s.group,[3,8,13,18])
  assert.deepEqual([s.index,s.value],[1,3])
  assert.deepEqual(s.decision.conflicts,['支持与制约并存'])
  assert.match(s.ranked[4].skipReason,/流日/)
  assert.match(s.ranked[5].skipReason,/取象/)
  assert.match(s.ranked[6].skipReason,/类别/)
  assert.equal(takeStep(ranked,spec,4,4).value,3)
  assert.equal(takeStep(ranked,spec,4,3).value,18)
  assert.equal(takeStep([ranked[1]],spec,6,9999).index,1)
  assert.deepEqual(ranked,before)
  assert.throws(()=>takeStep([],spec,4,0),/空|没有/)
  assert.throws(()=>takeStep([{...same[0],eligible:false}],spec,4,0),/依据|可用/)
  assert.throws(()=>takeStep(same,spec,0,0),/动爻/)
  assert.throws(()=>takeStep(same,spec,4,-1),/偏移/)
})

test('样例 A 手算每步取出后剩余池正确，前区逐轮只在木内取，后区先取离火再取火',()=>{
  const r=numbers()
  assert.equal(r.steps.map(s=>s.trigramName).join(''),'兑兑离坎艮离艮')
  assert.deepEqual(r.steps.map(s=>s.poolLength),[35,34,33,32,31,12,11])
  assert.deepEqual(r.steps.map(s=>s.group),[
    [3,8,13,18,23,28,33],[3,8,13,23,28,33],[3,8,13,23,33],[8,13,23,33],[8,13,33],
    [2,7,12],[7,12]
  ])
  assert.deepEqual(r.steps.map(s=>s.index),[4,5,1,3,2,1,1])
  assert.deepEqual(r.steps.map(s=>s.value),[18,28,3,23,13,2,7])
  assert.deepEqual(r.front,[3,13,18,23,28])
  assert.deepEqual(r.back,[2,7])
  const pools=[35,12].map(n=>new Set(Array.from({length:n},(_,i)=>i+1)))
  for (const [i,s] of r.steps.entries()) {
    const pool=pools[Number(i>=5)]
    assert.equal(s.ordinal,i+1)
    assert.equal(s.step,i<5?i+1:i-4)
    assert.equal(s.zone,i<5?'前区':'后区')
    assert.deepEqual(new Set(s.remaining),pool)
    assert.deepEqual(s.remaining,s.ranked.map(row=>row.value))
    assert.equal(s.remaining[s.index-1],s.value)
    assert.equal(s.line,4)
    assert.equal(s.offset,0)
    assert.ok(s.sourceId && s.selectionReason && s.skipReason && s.changeReason)
    assert.ok(s.ranked.every(row=>row.value===s.value || row.skipReason))
    assert.ok(pool.delete(s.value))
    assert.equal('dateNumber' in s,false)
  }
  assert.match(r.steps[2].changeReason,/取象/)
  // 木从一致支持变为冲突，仍排在火后。真正首处换位是土 05 因艮土取象排到水 01 前。
  assert.deepEqual(r.steps.slice(5).map(s=>s.ranked.find(c=>c.value===3).decision.category),
    ['一致支持','存在冲突'])
  assert.deepEqual(r.steps[5].remaining.filter(n=>n!==2).slice(0,5),[7,12,3,8,1])
  assert.deepEqual(r.steps[6].remaining.slice(0,5),[7,12,3,8,5])
  assert.match(r.steps[6].changeReason,/取象/)
})

test('对照 C 同卦异日没有公历整数直接加项，后区因流日意见换组',()=>{
  const a=numbers(), c=numbers(contrastC.date)
  assert.deepEqual([a.gua.sum,a.gua.line,a.gua.name],[27,4,'火泽睽'])
  assert.deepEqual([c.gua.sum,c.gua.line,c.gua.name],[27,4,'火泽睽'])
  const day=r=>r.readings.bazi.facts.layers.find(l=>l.key==='day').pillar
  assert.deepEqual([day(a),day(c)],['甲戌','癸卯'])
  const fire=r=>r.steps[5].ranked.find(row=>row.value===2).decision
  assert.equal(fire(a).directions.ziwei,'支持')
  assert.equal(fire(c).directions.ziwei,'无法判断')
  assert.deepEqual(c.steps[5].group,[3,8])
  assert.deepEqual(c.steps[6].group,[2,7,12])
  assert.match(c.steps[6].changeReason,/类别/)
  assert.deepEqual(c.steps.map(s=>s.value),[18,28,3,23,13,8,7])
  assert.deepEqual(c.front,a.front)
  assert.deepEqual(c.back,[7,8])
})

test('分区同号分别追溯，前区移除 08 后后区仍可取到 08',()=>{
  const external={enabled:true,value:2,text:'风声',time:'2025-11-30 11:20'}
  const r=numbers(contrastC.date,{external})
  const eights=r.steps.filter(s=>s.value===8)
  assert.deepEqual(eights.map(s=>[s.zone,s.step]),[['前区',4],['后区',1]])
  assert.equal(new Set(eights.map(s=>s.id)).size,2)
  assert.ok(eights.every(s=>s.offset===2))
  assert.equal(JSON.stringify(r.steps).includes('风声'),false)
})

test('七步全量复算对输入只读，缺任一术核心资料时停止',()=>{
  const {deriveFusion,replay}=require('../replay')
  const ctx=context(), readings=collect(ctx), before=structuredClone(readings)
  const r=deriveFusion(ctx,readings)
  const saved=structuredClone(r.steps)
  assert.deepEqual(replay(ctx,readings,saved,version),r)
  assert.deepEqual(r.steps,saved)
  assert.deepEqual(readings,before)
  for (const system of ['meihua','bazi','ziwei'])
    assert.throws(()=>deriveFusion(ctx,{...readings,[system]:null}),/缺|资料|不足|不可用/)
  assert.throws(()=>deriveFusion(context(contrastC.date),readings),/上下文|日期/)
  assert.throws(()=>replay(ctx,readings,saved,'core-2.1'),/版本|规则/)
})

test('反例 B 七步独立复核，土在前区居首，后区木土先后取出',()=>{
  const b=chartFor({date:'2000-08-02',time:'16:00',gender:'女'},'clock',now)
  const r=derive(b,date,{version})
  assert.deepEqual(r.steps.map(s=>s.value),[20,30,5,25,15,8,5])
  assert.equal(r.steps.map(s=>s.numberElement).join(''),'土土土土土木土')
})

test('报数变动即使卦象相同也不能沿用旧推演，外应只在同序内偏移',()=>{
  const {deriveFusion,replay}=require('../replay')
  const ctx=context(date,{casting:'numbers',report:[8,16]})
  const r=deriveFusion(ctx)
  assert.equal(r.gua.name,'坤为地')
  assert.ok(r.steps.every(s=>s.line===6 && s.offset===0))
  ctx.report[0]=32
  assert.throws(()=>replay(ctx,r.readings,r.steps),/起卦|报数|上下文/)
  const other=numbers(date,{external:{enabled:true,value:7}})
  const plain=numbers()
  assert.deepEqual(other.steps[0].ranked,plain.steps[0].ranked)
  assert.equal(other.steps[0].value,plain.steps[0].value)
})

test('复算检出首个不一致步骤，覆盖依据、未取候选、顺序、位置、少步和多步',()=>{
  const {replay}=require('../replay')
  const r=numbers()
  const check=(index,alter)=>{
    const steps=structuredClone(r.steps)
    alter(steps)
    assert.throws(()=>replay(r.readings.ctx,r.readings,steps),e=>
      e.step===index && e.message.includes(String(index)))
  }
  for (let i=0;i<7;i++) check(i+1,steps=>{steps[i].index++})
  check(2,steps=>{steps[1].decision.bySystem.meihua[0].factIds[0]='其他'; steps[3].index++})
  check(3,steps=>{steps[2].ranked.at(-1).decision.bySystem.bazi[0].reason='已更改'})
  check(4,steps=>{steps[3].remaining.reverse()})
  check(5,steps=>{steps[4].spec.trigram=8})
  check(6,steps=>{steps.splice(5,1)})
  check(7,steps=>{steps.pop()})
  check(8,steps=>{steps.push(steps[6])})
})

test('复算绑定原起卦输入，新取的同卦资料也不能套用旧步骤',()=>{
  const {deriveFusion,replay}=require('../replay')
  const options={casting:'numbers',report:[8,16],external:{text:'窗边的风',time:'2025-10-31 16:30'}}
  const original=deriveFusion(context(date,options))
  const saved=structuredClone(original.steps)
  assert.doesNotMatch(JSON.stringify(saved),/窗边的风|2025-10-31 16:30/)
  for (const change of [{report:[32,16]},{time:'12:01'}]) {
    const ctx=context(date,{...options,...change})
    const current=deriveFusion(ctx)
    assert.deepEqual(current.front,original.front)
    assert.deepEqual(current.back,original.back)
    assert.throws(()=>replay(ctx,current.readings,saved),e=>e.step===1)
  }
})

test('上下文原位替换命盘后，复算拒绝先前的三术依据',()=>{
  const {deriveFusion,replay}=require('../replay')
  const ctx=context()
  const original=deriveFusion(ctx)
  const other=makeContext({date:'2000-08-02',time:'16:00',gender:'女'},date,{version},now)
  assert.notDeepEqual(deriveFusion(other).front,original.front)
  Object.assign(ctx,other)
  assert.throws(()=>replay(ctx,original.readings,original.steps),/命盘|上下文/)
})
