'use strict'
// 只读历法接口；不从测试注入任何强弱、成局变量。
const assert=require('node:assert/strict')
const {natal,run}=require('./climate-v2-utils.cjs')
const {ruleFor}=require('../climate-rules')
const {assessClimate}=require('../climate-need')
const {ruleForV2}=require('../climate-rules-v2')
const {isDeepStrictEqual}=require('node:util')
const mode=process.argv[2]
// 枚举合法年干支、节令月、日干支与时柱的必要限制。能配对不代表某公历日一定出现。
function reachability(){
  const {cycle}=require('../chart')
  const hidden=require('../vendor/lunar').LunarUtil.ZHI_HIDE_GAN
  const stems='甲乙丙丁戊己庚辛壬癸',months='寅卯辰巳午未申酉戌亥子丑'
  function possible(key,predicate){
    const m=months.indexOf(key[1])
    for(const y of cycle) for(const d of cycle.filter(c=>c[0]===key[0])) for(let h=0;h<12;h++){
      const month=stems[(2*stems.indexOf(y[0])+2+m)%10]
      const time=stems[(2*stems.indexOf(key[0])+h)%10]
      const visible=y[0]+month+time
      const b=y[1]+key[1]+d[1]+cycle[h][1]
      if(predicate(visible,b,visible+[...b].flatMap(z=>hidden[z]).join(''))) return true
    }
    return false
  }
  const impossible={
    壬亥同柱:cycle.includes('壬亥'),
    戊戌全无金:possible('戊戌',(_,b,o)=>!/[庚辛]/.test(o)),
    壬辰日辰时戊庚同透且亥月:possible('壬亥',(v,b)=>b.endsWith('辰辰')&&v.includes('庚')&&v.includes('戊')),
    壬酉另透双壬申亥齐:possible('壬酉',(v,b)=>b.includes('申')&&b.includes('亥')&&v.split('壬').length===3),
    辛午癸透而戊明暗皆无:possible('辛午',(v,b,o)=>v.includes('癸')&&!o.includes('戊')),
    庚申四库齐:possible('庚申',(v,b)=>[...'辰戌丑未'].every(s=>b.includes(s)))
  }
  for(const [name,found] of Object.entries(impossible)) assert.equal(found,false,name)
  assert.ok(possible('辛午',v=>v.includes('癸')&&v.includes('戊')))
  const rows=require('./fixtures/climate-v2-rules.json')
  const seen=[]
  for(const r of rows.filter(r=>r.yes)){
    const [date,time]=r.yes.split(' ')
    const n=natal({date,time})
    assert.equal(n.dayStem+n.monthBranch,r.key)
    assert.equal(run(n).checks.find(x=>x.id===r.key+'.专段')?.value,true,r.key)
    seen.push(r.key)
  }
  console.log(JSON.stringify({有历法实盘:seen,结构上不可能:Object.keys(impossible),
    只有受控反例:['三旺唯一成立的真假组合'],限定样本未见:rows.filter(r=>r.group!=='原'&&r.group!=='C'&&!r.yes).map(r=>r.key)}))
}
if(mode==='--reachability'){reachability();return}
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
