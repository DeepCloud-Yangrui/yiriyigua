'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {deriveFusion,takeStep,replay}=require('../replay')
const {makeContext}=require('../context')
const {buildPool,rankPool}=require('../mapping')
const {cases,version,revision}=require('./fixtures/fusion-1.1.json')
const now=Date.parse('2026-12-29T00:00:00Z')
const values=rows=>rows.map(r=>r.value)
const ascending=items=>[...items].sort((a,b)=>a-b)
const D=cases[3]
function context({birth,time,date}=D,options={}) {
  return makeContext({date:birth,time,gender:'女'},date,{version,...options},now)
}

for (const sample of cases) test(sample.id+' 独立推演新旧版，原四列、稳定分区、区内移除和复算均可追踪',()=>{
  const old=deriveFusion(context(sample,{version:'fusion-1'}))
  const ctx=context(sample), result=deriveFusion(ctx)
  assert.deepEqual(values(old.steps),sample.original)
  assert.ok(old.steps.every(s=>!Object.hasOwn(s,'refinement')))
  assert.deepEqual(values(result.steps),sample.expected)
  assert.deepEqual(result.front,ascending(sample.expected.slice(0,5)))
  assert.deepEqual(result.back,ascending(sample.expected.slice(5)))
  assert.deepEqual(replay(ctx,result.readings,structuredClone(result.steps)),result)
  const pools={front:buildPool('front'),back:buildPool('back')}
  for (const s of result.steps) {
    const r=s.refinement, zone=s.spec.zone
    assert.equal(s.version,version)
    assert.equal(r.revision,revision)
    assert.equal(r.ruleId,'climate-refine')
    assert.ok(r.sourceIds.includes(sample.source))
    assert.ok(r.factIds.length && r.reasonCode && r.reason)
    const ranked=rankPool(pools[zone],s.spec,result.readings)
    const first=ranked.find(row=>row.eligible)
    const top=ranked.filter(c=>c.eligible && c.keys.every((k,i)=>k===first.keys[i]))
    assert.deepEqual(r.originalOrder,values(ranked))
    assert.deepEqual(r.originalGroup,values(top))
    assert.deepEqual(s.group,r.finalGroup)
    assert.equal(r.changed,r.originalGroup.length!==s.group.length)
    assert.equal(r.valueChanged,r.originalValue!==s.value)
    const position=(s.line-1)+(s.step-1)+s.offset
    assert.equal(r.originalIndex,1+position%top.length)
    assert.equal(r.originalValue,top[r.originalIndex-1].value)
    assert.equal(s.index,1+position%s.group.length)
    assert.equal(s.remaining[s.index-1],s.value)
    assert.equal(s.group[s.index-1],s.value)
    const behind=ranked.filter(row=>!s.group.includes(row.value))
    assert.deepEqual(s.remaining,[...s.group,...values(behind)])
    assert.deepEqual(s.remaining,values(s.ranked))
    for (const row of s.ranked) {
      assert.deepEqual(row.keys,ranked.find(c=>c.value===row.value).keys)
      if (r.originalGroup.includes(row.value) && !s.group.includes(row.value))
        assert.match(row.skipReason,/调候/)
    }
    if (sample.category) assert.equal(r.changed,false)
    pools[zone]=pools[zone].filter(c=>c.value!==s.value)
  }
  if (sample.id==='D') {
    const [,,third,,fifth,sixth,last]=result.steps
    assert.deepEqual(third.refinement.originalGroup,[1,4,6,9,11,14,16,21,24,26,31,34])
    assert.deepEqual(third.group,[4,9,14,24,34])
    assert.deepEqual([third.refinement.originalIndex,third.index],[6,1])
    assert.deepEqual(fifth.group,[9,14,24,34])
    assert.equal(fifth.index,4)
    assert.equal(sixth.refinement.changed,false)
    assert.deepEqual(last.refinement.originalGroup,[1,4,6,11])
    assert.deepEqual(last.group,[4])
    assert.notEqual(last.id,third.id)
    assert.doesNotMatch(last.changeReason,/数值升序/)
  }
  if (sample.id==='E') {
    const [sixth,last]=result.steps.slice(5)
    assert.deepEqual(sixth.refinement.originalGroup,[1,3,6,8,11])
    assert.deepEqual(sixth.group,[1,6,11])
    assert.equal(sixth.index,3)
    assert.ok(!last.remaining.includes(11) && last.remaining.includes(1))
    assert.deepEqual(last.group,[1,6])
    assert.equal(last.index,1)
  }
})

test('原值只作同池对照，组变、值变独立记录。后排不能越过前四列，单项同类照常取',()=>{
  const preference=deriveFusion(context()).readings.climatePreference
  const spec={zone:'front',index:1,local:1}
  const row=(value,score=0)=>({zone:'front',value,keys:[0,0,score,1],eligible:true,
    element:value%5===4?'金':'水',decision:{category:'一致支持',directions:{bazi:'支持'},conflicts:[]}})
  const run=(list,offset=0)=>takeStep([...list.map(n=>row(n)),row(14,1)],spec,2,offset,preference)
  const a=run([1,4,6,9]), b=run([4,9,11])
  assert.deepEqual([a.refinement.originalValue,a.value,a.refinement.valueChanged],[4,9,true])
  assert.deepEqual([b.refinement.originalValue,b.value,b.refinement.valueChanged],[9,9,false])
  assert.ok(a.refinement.changed && b.refinement.changed)
  assert.deepEqual(a.remaining,[4,9,1,6,14])
  assert.deepEqual(b.remaining,[4,9,11,14])
  assert.match(a.ranked.at(-1).skipReason,/取象/)
  assert.equal(run([1,4,6,9],9999).value,4)
  for (const list of [[1],[4,9],[1,6]]) {
    const step=run(list)
    assert.equal(step.refinement.changed,false)
    assert.deepEqual(step.group,list)
  }
})

test('复算拒绝无效规则、错版、来源和未取候选的改动，定位最早差异',()=>{
  const {getRulePack}=require('../rule-versions')
  const pack=getRulePack(version), ctx=context(), result=deriveFusion(ctx)
  const {readings,steps}=result
  assert.deepEqual(replay(ctx,readings,steps,pack),result)
  assert.throws(()=>deriveFusion({...ctx,school:'seasonal'}),/扶抑/)
  assert.throws(()=>replay(ctx,undefined,steps),/资料|缺少/)
  assert.throws(()=>replay(ctx,readings,steps,{...pack}),/规则|修订/)
  for (const bad of ['fusion-1','fusion-1.2',{...pack,revision:'other'},{...pack,strategy:'other'},null])
    assert.throws(()=>replay(ctx,readings,steps,bad),/版本|规则|修订/)
  assert.throws(()=>replay({...ctx,version:'fusion-1'},readings,steps),/版本|规则/)
  const stale=structuredClone(readings)
  stale.bazi.facts.schools.seasonal.sourceId='qtbj.丙申'
  assert.throws(()=>replay(ctx,stale,steps),/资料|不一致/)
  const check=(expected,alter)=>{
    const changed=structuredClone(steps)
    alter(changed)
    assert.throws(()=>replay(ctx,readings,changed),error=>error.step===expected)
  }
  check(2,s=>{s[1].value=3;s[6].value=6})
  check(3,s=>{s[2].refinement.finalGroup.push(1)})
  check(3,s=>{s[2].refinement.originalOrder.reverse()})
  check(4,s=>{s[3].refinement.revision='choice-0'})
  check(4,s=>{s[3].ranked.at(-1).sourceId='other'})
  check(5,s=>{s[4].refinement.factIds[0]='bazi.facts'})
  check(5,s=>{s[4].version='fusion-1'})
  check(6,s=>{s[5].offset++})
  check(6,s=>s.splice(5,1))
  check(7,s=>{s[6].refinement.sourceIds=['qtbj.丙申']})
  check(7,s=>s.pop())
  check(8,s=>s.push(s.at(-1)))
})

test('外应极值与同卦异报数独立核验，记录不含外应原文或观察时刻',()=>{
  const ctx=context(D,{external:{enabled:true,value:9999,text:'树声',time:'2025-10-31 16:30'}})
  const r=deriveFusion(ctx)
  assert.ok(r.steps.every(s=>s.offset===9999 && s.index===1+(s.line+s.step-2+9999)%s.group.length))
  assert.doesNotMatch(JSON.stringify(r.steps),/树声|2025-10-31 16:30/)
  assert.throws(()=>replay({...ctx,offset:0},r.readings,r.steps),/偏移/)
  const cast=n=>context(D,{casting:'numbers',report:[n,16]})
  const a=deriveFusion(cast(8)), other=cast(32), b=deriveFusion(other)
  assert.deepEqual(values(a.steps),values(b.steps))
  assert.throws(()=>replay(other,b.readings,a.steps),error=>error.step===1)
})

test('1.2 重读原局，不接受跨版、跨时、异盘、藏干或引用证据被改写',()=>{
  const v='fusion-1.2', ctx=context(D,{version:v}), r=deriveFusion(ctx)
  const natal=r.readings.bazi.facts.natal
  for (const other of [context(D),context(D,{version:v,time:'13:00'}),
      context({...D,date:'2025-11-02'},{version:v}),context(cases[0],{version:v})])
    assert.throws(()=>replay(other,r.readings,r.steps))
  const original=JSON.stringify(natal)
  for (const change of [
    rec=>rec.bazi.facts.natal.pillars[1].hidden.pop(),
    rec=>rec.climateNeed.items[0].evidence.hidden.push({stem:'辛'}),
    rec=>delete rec.climateNeed.items,
    rec=>rec.climatePreference.sourceIds.pop()
  ]) {
    const copy=structuredClone(r.readings)
    change(copy)
    assert.throws(()=>replay(ctx,copy,r.steps),/资料|一致/)
  }
  assert.equal(JSON.stringify(natal),original)
  assert.deepEqual(replay(ctx,r.readings,r.steps).steps.map(s=>s.value),D.original)
})
