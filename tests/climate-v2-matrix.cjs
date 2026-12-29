'use strict'
// 只读历法接口；不从测试注入任何强弱、成局变量。
const assert=require('node:assert/strict')
const {natal,run}=require('./climate-v2-utils.cjs')
const {ruleFor}=require('../climate-rules')
const {assessClimate}=require('../climate-need')
const {ruleForV2}=require('../climate-rules-v2')
const {isDeepStrictEqual}=require('node:util')
const mode=process.argv[2]
assert.ok(['--baseline','--compare'].includes(mode))
const counts={},next={},diff={},keys=new Set(),target=new Set(),noon=new Set()
const bump=(o,k)=>o[k]=(o[k]||0)+1
let total=0,miss=0,checked=0
const core=a=>[a.status,a.required,a.preferredElements,a.pending,a.items.map(i=>[i.status,i.effectiveStem])]
for(let d=0;d<366;d++) for(let h=0;h<24;h+=2){
  const date=new Date(Date.UTC(2000,0,d+1)).toISOString().slice(0,10)
  const time=String(h).padStart(2,'0')+':00'
  const n=natal({date,time}),rule=ruleFor(n.dayStem,n.monthBranch,'conditions-1')
  const a=assessClimate(n,rule),key=rule.key
  total++; keys.add(key)
  if(h===12) noon.add(key)
  const included=rule.status!=='可执行'
  if(included){
    target.add(key); checked++
    bump(counts,a.status)
    if(!a.branch) miss++
  }
  if(mode==='--baseline') continue
  const b=run(n)
  if(included) bump(next,b.status)
  if(!isDeepStrictEqual(core(a),core(b))){
    assert.notEqual(ruleForV2(...key).scope,'继承',key)
    const reason=b.blockedBy[0]||b.branch
    assert.ok(reason,key)
    bump(diff,key+' '+a.status+'→'+b.status+' '+reason)
    if(process.env.FOLK_COMPARISON==='1') console.log(date,time,key,core(a),core(b),b.reason)
  }
}
assert.deepEqual([total,keys.size,noon.size,target.size,checked,miss],[4392,120,120,86,3143,432])
assert.deepEqual(counts,{部分具备:2329,已有:333,待补:43,未定:435,受制:3})
console.log(JSON.stringify({mode,total,checked,miss,counts,next,diff}))
