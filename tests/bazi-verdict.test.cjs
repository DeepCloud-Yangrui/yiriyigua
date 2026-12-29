'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {resolveBazi,revision}=require('../bazi-verdict')
const {getRulePack}=require('../rule-versions')
const {buildBazi}=require('../bazi-facts')
const {makeContext}=require('../context')
const {collect,opinions,resolveOpinions}=require('../fusion')
const {ruleFor}=require('../climate-rules')
const {assessClimate}=require('../climate-need')
const {stemElements}=require('../chart')
const {elements}=require('../elements')
const version='fusion-2.0', pack=getRulePack(version)
const now=Date.UTC(2026,11,29)
const sample=(date,time,target='2025-11-01')=>collect(makeContext({date,time,gender:'女'},target,{version},now))
const run=(facts,need)=>resolveBazi(facts,need,facts?.layers,pack)

// 合成基础方向与调候状态，分开考察各项是否会越过主判。实际命盘在下方独立核对。
function controlled(pillars=['戊子','甲辰','甲子','戊辰'],favor=['火','金']) {
  return {natal:buildBazi({pillars}),activeSchool:'balance',strength:'偏旺',evidence:[],layers:[],
    schools:{balance:{active:true,favor,avoid:elements.filter(e=>!favor.includes(e)),reason:'受控扶抑'}}}
}
function request(stem='丙',status='待补') {
  const required=[stem], pending=status==='待补'?required:[]
  return {revision:'conditions-1',required,pending,status,
    items:[{stem,element:stemElements[stem],status}],factIds:['bazi.facts.natal.dayStem'],
    sourceIds:[],reason:'受控条件'}
}

test('令地势统一主判。扶抑四种状态与调候同向、相反、缺项、分用未定交叉核对',()=>{
  for (const state of ['支持','制约','相当','特殊']) {
    const facts=controlled(undefined,state==='制约'?['金']:['火'])
    if (state==='相当') facts.strength='相当'
    if (state==='特殊') facts.special='需核特殊格局'
    const direction=['支持','制约'].includes(state)?state:'无法判断'
    for (const need of [request('丙'),request('庚'),null,request('丙','未定')]) {
      const v=run(facts,need)
      assert.equal(v.directions.火,direction)
      assert.equal(v.revision,revision)
      assert.deepEqual(Object.keys(v.directions).sort(),[...elements].sort())
      const usable=need?.status==='待补' && ((need.required[0]==='丙' && state==='支持') ||
        (need.required[0]==='庚' && state==='制约'))
      assert.equal(v.prioritySource,usable?'climate':null)
      assert.deepEqual(v.preferredElements,usable?[stemElements[need.required[0]]]:[])
      assert.ok(v.reason && v.reasonCode)
    }
  }
  for (const data of [null,{}, {...controlled(),natal:{}}, {...controlled(),natal:{pillars:[]}}]) {
    const missing=run(data,request())
    assert.ok(Object.values(missing.directions).every(d=>d==='无法判断'))
    assert.deepEqual(missing.preferredElements,[])
  }
})

test('同源转述只作一次判断，倒序保留相反解释。每个主术下八字对外只有一条计算意见',()=>{
  const r=sample('2000-08-16','04:00'), facts=r.bazi.facts, need=r.climateNeed
  const before=structuredClone(r), v=run(facts,need)
  assert.deepEqual(r.baziVerdict,v)
  assert.equal(v.directions.水,'制约')
  assert.ok(v.disagreements.some(d=>d.element==='水' && d.sourceIds.includes('qtbj.丙申')))
  const duplicate={...facts,evidence:[...facts.evidence,...facts.evidence,...facts.evidence].reverse()}
  const other=run(duplicate,need)
  assert.deepEqual(other.directions,v.directions)
  assert.deepEqual(other.preferredElements,v.preferredElements)
  assert.ok(other.ignored.some(e=>/同源/.test(e.ignoredReason)))
  assert.deepEqual(r,before)
  for (const row of v.evidence) {
    assert.ok(row.role && row.layer && row.reason && row.sourceIds.length && row.factIds.length)
    assert.ok(row.used || row.ignoredReason)
    for (const path of row.factIds)
      assert.notEqual(path.split('.').reduce((obj,k)=>obj?.[k],r),undefined,path)
  }
  for (const policy of ['combined','bazi','meihua','ziwei']) for (const element of elements) {
    const rows=opinions(r,'front',1,element)
    const active=rows.filter(o=>o.system==='bazi' && o.usage==='参与计算')
    assert.equal(active.length,1)
    assert.equal(active[0].direction,v.directions[element])
    const a=resolveOpinions(rows,policy)
    const b=resolveOpinions([...rows,...rows,...rows].reverse(),policy)
    assert.deepEqual(b.directions,a.directions)
    assert.equal(b.category,a.category)
    assert.ok(b.groups.length<=3)
  }
})

test('调候和通关同向只用一次。已有才可通关，明透、反向、多路径、未定或受制时不补',()=>{
  const n=controlled()
  assert.equal(run(n,request('丙')).prioritySource,'climate')
  const met=request('甲','已有')
  const v=run(n,met)
  assert.equal(v.prioritySource,'bridge')
  assert.deepEqual(v.preferredElements,['火'])
  for (const no of [controlled(['戊子','甲辰','甲子','丙辰']),controlled(undefined,['金']),
    controlled(['戊子','甲辰','甲子','壬辰'])])
    assert.deepEqual(run(no,met).preferredElements,[])
  for (const status of ['未定','部分具备','受制'])
    assert.deepEqual(run(n,request('丙',status)).preferredElements,[])
  const pending=request()
  assert.equal(run(n,{...pending,pending:[]}).prioritySource,null)
  assert.equal(run(n,{...met,items:[]}).prioritySource,null)
  const direct=sample('2000-06-07','12:00')
  assert.equal(direct.baziVerdict.prioritySource,'bridge')
  assert.deepEqual(direct.baziVerdict.preferredElements,['土'])
})

test('共同必要项只依赖受损月支的一处中余气根才暂停。另有独立根、月支无害则不暂停',()=>{
  const runPair=(year,hour)=>{
    const f=controlled([year,'庚戌','甲寅',hour],['火','水'])
    const need=assessClimate(f.natal,ruleFor('甲','戌','conditions-1'))
    assert.deepEqual(need.items.map(i=>i.status),['已有','待补'])
    return run(f,need)
  }
  const limited=runPair('甲寅','丁酉')
  assert.equal(limited.prioritySource,null)
  assert.match(limited.reason,/月支/)
  assert.ok(limited.limitations.length)
  assert.deepEqual(runPair('甲午','丁酉').preferredElements,['水'])
  assert.deepEqual(runPair('甲寅','丁卯').preferredElements,['水'])
})

test('同干响应不改变本命，不改走通关。流日流时单独出现不能暂停，必要组不拆取',()=>{
  const n=controlled()
  const need=request('丙')
  need.items.push({stem:'庚',element:'金',status:'待补'})
  need.required.push('庚')
  const layer=(key,index)=>({key,index,pillar:'丙寅',stem:'丙',relations:[]})
  n.layers=[layer('day',7),layer('hour',8)]
  assert.deepEqual(run(n,need).preferredElements,['火','金'])
  n.layers=[layer('year',5),layer('month',6)]
  const before=structuredClone(need), v=run(n,need)
  assert.ok(v.response.paused)
  assert.equal(v.prioritySource,null)
  assert.deepEqual(v.preferredElements,[])
  assert.deepEqual(need,before)
  const normal=sample('1999-02-09','04:00'), paused=sample('1999-02-09','04:00','2020-04-15')
  assert.deepEqual(normal.baziVerdict.preferredElements,['金'])
  assert.deepEqual(ordinaryNeed(normal),ordinaryNeed(paused))
  assert.equal(paused.baziVerdict.prioritySource,null)
  assert.match(paused.baziVerdict.reason,/同干响应/)
  function ordinaryNeed(r) { return [r.climateNeed.status,r.climateNeed.pending] }
})

test('版本错误、调候修订和来源错配不可套用旧判',()=>{
  const facts=controlled(), need=request()
  for (const bad of [null,{...pack},getRulePack('fusion-1.2')])
    assert.throws(()=>resolveBazi(facts,need,[],bad),/版本|规则|修订/)
  assert.throws(()=>run(facts,{...need,revision:'unknown'}),/修订/)
  assert.throws(()=>run(facts,{...need,sourceIds:['qtbj.癸寅']}),/来源|不符/)
})
