'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {isDeepStrictEqual:same}=require('node:util')
const {chartFor}=require('../chart')
const {makeContext}=require('../context')
const {collect}=require('../fusion')
const {deriveFusion,takeStep}=require('../replay')
const {buildPool,rankPool,stepSpec}=require('../mapping')
const legacy=require('./fixtures/fusion-1.json')
const now=Date.UTC(2026,11,29), target='2025-11-01'
const make=(birth,version,date=target,options={})=>makeContext({...birth,gender:'女'},date,
  {version,policy:'combined',time:'12:00',casting:'time',...options},now)
const prev='fusion-2.0', next='fusion-2.1'
const columns=row=>[row.value,row.eligible,...row.keys]
const core=n=>[n.status,n.required,n.pending,n.items.map(i=>[i.status,i.effectiveStem])]
const sorted=a=>a.map(s=>s.value).sort((x,y)=>x-y)

// 各自从第一步取，另在新池上代回旧优先，隔离移除候选引起的连带变化。
function compare(a,b,counts){
  const old=a.readings, current=b.readings
  assert.deepEqual(a.gua,b.gua)
  assert.deepEqual(old.baziVerdict.directions,current.baziVerdict.directions)
  const pools={front:buildPool('front'),back:buildPool('back')}
  let changed=false
  for(const [i,s] of b.steps.entries()){
    const was=a.steps[i],spec=stepSpec(b.gua,i+1)
    const pool=pools[spec.zone]
    const ranked=rankPool(pool,spec,old,old.ctx.policy)
    const byValue=new Map(s.ranked.map(row=>[row.value,columns(row)]))
    assert.deepEqual(ranked.map(columns),ranked.map(row=>byValue.get(row.value)))
    assert.deepEqual(ranked.map(r=>r.value),s.refinement.originalOrder)
    assert.deepEqual(s.remaining,s.ranked.map(r=>r.value))
    const compare=takeStep(ranked,spec,s.line,s.offset,old.climatePreference)
    assert.deepEqual(compare.refinement.originalGroup,s.refinement.originalGroup)
    const samePool=same(new Set(s.remaining),new Set(was.remaining))
    if(samePool){
      assert.deepEqual(compare.group,was.group)
      assert.equal(compare.index,was.index)
      assert.equal(compare.value,was.value)
    }
    const direct=s.value!==compare.value
    const carried=compare.value!==was.value
    if(carried) assert.equal(samePool,false)
    if(direct) counts.同池改值++
    if(carried) counts.连带++
    if(!same(s.group,compare.group)&&!direct) counts.组变值同++
    if(direct || carried || !same(s.group,compare.group)) changed=true
    assert.equal(s.value,s.group[s.index-1])
    pools[spec.zone]=pool.filter(row=>row.value!==s.value)
    counts.步数++
  }
  for(const r of [a,b]){
    assert.deepEqual(r.front,sorted(r.steps.slice(0,5)))
    assert.deepEqual(r.back,sorted(r.steps.slice(5)))
  }
  if(!same(a.front,b.front)||!same(a.back,b.back)) counts.分区变化++
  if(changed||!same(core(old.climateNeed),core(current.climateNeed))){
    const n=current.climateNeed
    assert.ok(n.checks.some(c=>c.reason&&c.factIds.length&&c.sourceIds.length))
    assert.ok(n.branch || n.blockedBy.length)
    if(!changed) counts.需求变排序同++
  }else counts.仅说明++
}

const totals=()=>({运行:0,暂停:0,步数:0,仅说明:0,需求变排序同:0,组变值同:0,同池改值:0,连带:0,分区变化:0})
test('2.0 与 2.1 按首个午时样本逐键、逐步对照，暂停不补算',t=>{
  const keys=new Set(),counts=totals()
  for(let i=1;i<=366;i++){
    const date=new Date(Date.UTC(2000,0,i)).toISOString().slice(0,10)
    const birth={date,time:'12:00'}, chart=chartFor({...birth,gender:'女'},'clock',now)
    const key=chart.pillars[2][0]+chart.pillars[1][1]
    if(keys.has(key)) continue
    keys.add(key)
    const a=make(birth,prev),b=make(birth,next),r=collect(a),s=collect(b)
    assert.deepEqual(r.missing,s.missing)
    for(const x of [s.climateNeed,...s.climateNeed.checks,s.baziVerdict]){
      for(const path of x.factIds)
        assert.notEqual(path.split('.').reduce((o,k)=>o?.[k],s),undefined,key+path)
      for(const id of x.sourceIds) assert.ok(require('../catalog').lookupSource(id),id)
    }
    if(s.missing.length){
      for(const c of [a,b]) assert.throws(()=>deriveFusion(c),/不足|暂停|资料/)
      counts.暂停++
      continue
    }
    counts.运行++
    compare(deriveFusion(a),deriveFusion(b),counts)
  }
  t.diagnostic(JSON.stringify(counts))
  assert.equal(keys.size,120)
  assert.deepEqual([counts.运行,counts.暂停,counts.步数],[112,8,784])
})

test('A–E 五组分别从头对照，旧版第六步、同干暂停和癸巳受制可复核',t=>{
  const counts=totals()
  for(const item of [...legacy.cases,{birth:{date:'2000-02-05',time:'12:00'},target},
      {birth:{date:'2000-08-01',time:'04:00'},target:'2025-11-15'}]){
    const run=v=>deriveFusion(make(item.birth,v,item.target))
    compare(run(prev),run(next),counts)
    counts.运行++
  }
  t.diagnostic('A–E '+JSON.stringify(counts))
  assert.equal(counts.步数,35)
  for(const [version,value] of [['fusion-1.2',4],[prev,5],[next,5]]){
    const birth={date:'2000-06-07',time:'12:00'}
    const offset=n=>make(birth,version,target,{external:{enabled:true,value:n}})
    assert.equal(deriveFusion(offset(1)).steps[5].value,value)
    assert.throws(()=>offset(10000))
    assert.throws(()=>offset(-1))
    if(version===next){
      assert.throws(()=>offset(0))
      assert.ok(deriveFusion(make(birth,version)).steps.every(s=>s.offset===0))
      assert.ok(deriveFusion(offset(9999)).steps.every(s=>s.offset===9999))
    }
    if(version==='fusion-1.2') continue
    const paused=collect(make({date:'1999-02-09',time:'04:00'},version,'2020-04-15')).baziVerdict
    assert.equal(paused.prioritySource,null)
    assert.equal(paused.reasonCode,'response')
    const blocked=collect(make({date:'1990-05-08',time:'10:00'},version))
    assert.equal(blocked.climateNeed.status,'受制')
    assert.equal(blocked.baziVerdict.prioritySource,null)
  }
})

test('丙巳癸代壬后确有通关细分，第六步直接改变，后一步用实际剩余池',()=>{
  const birth={date:'1973-05-10',time:'00:00'}
  const a=deriveFusion(make(birth,prev)),b=deriveFusion(make(birth,next))
  assert.deepEqual([a.readings.climateNeed.status,b.readings.climateNeed.status],['部分具备','已有'])
  assert.equal(b.readings.climateNeed.items[0].effectiveStem,'癸')
  assert.equal(b.readings.baziVerdict.prioritySource,'bridge')
  assert.deepEqual([a.steps[5].value,b.steps[5].value],[10,9])
  assert.deepEqual(a.front,b.front)
  const counts=totals()
  compare(a,b,counts)
  assert.deepEqual([counts.同池改值,counts.连带,counts.分区变化],[1,0,1])
})
