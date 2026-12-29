'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {birthSegment,matchConditions,assessClimate,revision}=require('../climate-need')
const {ruleFor}=require('../climate-rules')
const {chartFor}=require('../chart')
const {buildBazi}=require('../bazi-facts')
const now=Date.UTC(2026,11,29)
const real=(date,time,mode='clock')=>buildBazi(chartFor({date,time,gender:'女',longitude:105},mode,now))
const rule=n=>ruleFor(n.dayStem,n.monthBranch,revision)
const matched=n=>matchConditions(rule(n),n,birthSegment(n,rule(n)))

// 受控条件只用于逐支验证。空藏干、假设的强旺、成局或半月判断均非真实排盘。
function fixture(key,conditions={},visible='戊戊戊',hidden='') {
  const [dayStem,monthBranch]=key
  const pillars=[visible[0],visible[1],dayStem,visible[2]].map((stem,index)=>({
    stem,branch:index===1?monthBranch:'辰',
    hidden:index===0?[...hidden].map((stem,i)=>({stem,rank:['本气','中气','余气'][i]})):[]
  }))
  return {dayStem,monthBranch,pillars,conditions,relations:[]}
}
function check(input,expected) {
  const r=matched(input)
  assert.equal(r.required.join(''),expected,input.dayStem+input.monthBranch)
  assert.ok(r.reason)
  if (!expected) assert.equal(r.branch,null)
  else assert.ok(r.branch)
  return r
}

test('按北京时间核月，立春保留秒，改真太阳时只改最终日干索引',()=>{
  const a=real('2024-02-04','16:27'), b=real('2024-02-04','16:28')
  assert.deepEqual(a.chart.pillars.slice(0,2),['癸卯','乙丑'])
  assert.deepEqual(b.chart.pillars.slice(0,2),['甲辰','丙寅'])
  assert.equal(birthSegment(a,rule(a)).monthBranch,'丑')
  assert.equal(birthSegment(b,rule(b)).monthBranch,'寅')
  for (const [mode,key] of [['clock','丙申'],['solar','乙申']]) {
    const natal=real('2000-08-16','00:25',mode)
    assert.equal(rule(natal).key,key)
    assert.equal(birthSegment(natal,rule(natal)).monthBranch,'申')
  }
})

for(const [term,date,time,next,second,before,from] of [
  ['秋分','2008-09-22','23:44','23:45',30,'癸','丙'],
  ['谷雨','2022-04-20','10:24','10:25',18,'丙','丙']
]) test(term+' 按锁定历法库核对相邻分钟，界点归新段，改目标时刻无效',()=>{
  const n=real(date,time), m=real(date,next)
  assert.equal(rule(n).segment,term)
  const old=check(n,before), newer=check(m,from)
  assert.notEqual(old.branch,newer.branch)
  assert.notEqual(old.assist,newer.assist)
  for (const delta of [-1,0,1]) {
    // 同一出生分钟内的秒级边界测试，不改变用户输入精度。
    const clock={...n.chart.times.clock,second:second+delta}
    const exact={...n,chart:{...n.chart,times:{clock}}}
    const segment=birthSegment(exact,rule(n))
    assert.equal(segment.phase,delta<0?'before':'from')
    assert.deepEqual(birthSegment({...exact,date:'2026-01-01',time:'12:00'},rule(n)),segment)
  }
  const missed={...n,chart:{}}
  assert.equal(matched(missed).branch,null)
  assert.equal(assessClimate(missed,rule(n)).status,'未定')
})

test('缺界点、节气表错年、出生月令与节令不符时不猜测',t=>{
  const n=real('2008-09-22','23:44')
  const {Solar}=require('../vendor/lunar'), original=Solar.fromYmdHms
  const table=original(2008,9,22,23,44,0).getLunar().getJieQiTable()
  const wrong=original(2007,9,22,23,44,0)
  let bad
  t.mock.method(Solar,'fromYmdHms',()=>({getLunar:()=>({getJieQiTable:()=>bad})}))
  for (const replacement of [null,wrong]) {
    bad={...table,秋分:replacement}
    assert.equal(assessClimate(n,rule(n)).status,'未定')
  }
  bad=table
  const stale={...n,monthBranch:'戌'}
  assert.throws(()=>assessClimate(stale,rule(stale)),/不符|不一致/)
})

test('乙午和乙未分别核金水多寡与专论。不把公历日期或藏水数量换算成条件',()=>{
  check(fixture('乙午',{manyMetalWater:true}),'丙')
  check(fixture('乙午',{manyMetalWater:false,firstHalf:true}),'癸')
  check(fixture('乙午',{manyMetalWater:false,firstHalf:false}),'丙癸')
  check(fixture('乙午',{manyMetalWater:false}),'')
  check(fixture('乙未',{manyMetalWater:true}),'丙')
  check(fixture('乙未',{manyMetalWater:false}),'癸')
  for (const key of ['乙午','乙未']) check(fixture(key,{},'戊戊戊','癸'),'')
  for (const [key,expected] of [['壬丑','丙'],['癸未','庚辛']]) check(fixture(key),expected)
})

test('乙申只在庚少、癸透而丙藏齐全时采用例外，庚少未核不得舍己',()=>{
  check(fixture('乙申',{fewGeng:true},'癸己己','丙'),'癸')
  check(fixture('乙申',{fewGeng:false},'癸己己','丙'),'己')
  check(fixture('乙申',{},'癸己己','丙'),'')
  check(fixture('乙申',{fewGeng:true},'己己己','丙'),'')
  check(fixture('乙申',{fewGeng:true},'癸己己'),'')
})

test('丙亥只采纳唯一已核的旺势，不用其他未知项补判断',()=>{
  const none={strongWood:false,strongWater:false,strongFire:false}
  for (const [field,stem] of [['strongWood','庚'],['strongWater','戊'],['strongFire','壬']])
    check(fixture('丙亥',{...none,[field]:true}),stem)
  for (const conditions of [none,{}, {strongWood:true},{...none,strongWood:true,strongWater:true}])
    check(fixture('丙亥',conditions,'甲乙甲','甲乙'),'')
})

test('丁午分别核实成局与火透或未成局与水透。日主、半合及合而未化不能补证',()=>{
  check(fixture('丁午',{fireFormation:true},'丙甲甲'),'庚壬')
  check(fixture('丁午',{fireFormation:true},'甲甲甲'),'')
  check(fixture('丁午',{fireFormation:false},'壬甲甲'),'甲庚')
  check(fixture('丁午',{fireFormation:false},'甲甲甲'),'')
  for (const status of ['半合','合而未化']) {
    const input=fixture('丁午',{},'丙壬甲')
    input.relations=[{type:'三合',label:'寅午戌三合',status}]
    check(input,'')
  }
})

test('戊戌见金走专论，藏干缺失不能直接回到无金通则',()=>{
  check(fixture('戊戌',{},'甲甲甲','辛'),'癸')
  check(fixture('戊戌',{},'甲甲甲'),'甲')
  const n=fixture('戊戌')
  delete n.pillars[2].hidden
  check(n,'')
})

test('有明示前提的分支须先排除其他情形，不凭关系表猜测成局',()=>{
  check(fixture('甲酉',{},'乙己丙'),'')
  check(fixture('甲酉',{},'丙己丙'),'丁')
  for (const [key,field,stem] of [['丁辰','woodFormation','甲'],['庚未','earthFormation','丁'],['庚申','earthFormation','丁']]) {
    check(fixture(key,{[field]:false}),stem)
    check(fixture(key,{[field]:true}),'')
    check(fixture(key),'')
  }
})
