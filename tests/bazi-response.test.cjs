'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {readTimeline,timeResponse}=require('../bazi-time')
const {buildBazi}=require('../bazi-facts')
const {makeContext}=require('../context')
const now=Date.UTC(2026,11,29)
const sample={date:'2000-08-16',time:'04:00',gender:'女'}
const keys=['yun','year','month','day','hour']

function control(yun,year,month,day='丙午',hour='丙申') {
  const layers=[yun,year,month,day,hour].map((pillar,i)=>({
    key:keys[i],index:i+4,pillar,stem:pillar?.[0]??null,relations:[]
  }))
  return {yun:{precision:'分钟',current:yun?{pillar:yun}:null},layers}
}
const response=({yun,layers},pending=['丙'])=>timeResponse({pending,yun},layers)
function actual(date,time) {
  const ctx=makeContext(sample,date,{time},now)
  const natal=buildBazi(ctx.chart)
  return {...readTimeline(natal,ctx).facts,natal}
}

test('流月必须与可定位大运或流年同干。流日、流时、同五行异干都不能补证',()=>{
  for (const [yun,year,month,pause] of [
    [null,'丙午',null,false],[null,'丙午','丁亥',false],[null,'乙巳','丙戌',false],
    [null,'丙午','丙戌',true],['丙子','乙巳','丙戌',true],['丙子','丙午','丙戌',true]
  ]) {
    const facts=control(yun,year,month)
    const before=structuredClone(facts)
    const r=response(facts,['丙','丙','壬'])
    assert.equal(r.paused,pause)
    assert.deepEqual(r.responded,pause?['丙']:[])
    assert.equal(r.layers.filter(l=>l.adopted).length,pause?2:0)
    assert.ok(r.layers.slice(3).every(l=>!l.adopted))
    assert.deepEqual(response(facts,[]).responded,[])
    assert.deepEqual(facts,before)
  }
})

test('大运仅有年表、未起运或柱位错配时不提前响应，流年流月仍可独立判断',()=>{
  const facts=control('丙子','乙巳','丙戌')
  for (const yun of [null,{precision:'年',current:{pillar:'丙子'}},{precision:'分钟',current:null},
    {precision:'分钟',current:{pillar:'壬申'}}]) {
    assert.equal(response({...facts,yun}).paused,false)
    assert.equal(response({...control('丙子','丙午','丙戌'),yun}).paused,true)
  }
  const shuffled=control(null,'丙午','丙戌').layers.toReversed().filter(l=>l.key!=='yun')
  assert.equal(response({layers:shuffled}).paused,true)
  for (const layers of [shuffled.filter(l=>l.key!=='month'),[...shuffled,...shuffled],
    shuffled.map(l=>l.key==='year'?{...l,index:4}:l)]) assert.equal(response({layers}).paused,false)
})

test('A 起运及换运前后分钟，流年仍在第 5 柱。出生前不生成岁运证据',()=>{
  const early=response(actual('2000-08-16','03:59'))
  assert.deepEqual(early.layers,[])
  assert.equal(early.paused,false)
  for (const [date,time,pillar] of [
    ['2003-06-26','03:59',null],['2003-06-26','04:00','癸未'],
    ['2013-06-26','03:59','癸未'],['2013-06-26','04:00','壬午']
  ]) {
    const facts=actual(date,time)
    const r=response(facts)
    assert.deepEqual(r.layers.map(l=>l.index),[4,5,6,7,8])
    assert.deepEqual(r.layers.map(l=>l.key),keys)
    assert.equal(r.layers[0].pillar,pillar)
    assert.equal(r.layers[1].pillar,facts.layers[1].pillar)
    const root={bazi:{facts}}
    for (const row of [r,...r.layers,...r.layers.flatMap(l=>l.relations)]) {
      assert.ok(row.sourceIds.includes('bazi-response') && row.factIds.length)
      for (const path of row.factIds) assert.notEqual(path.split('.').reduce((p,k)=>p?.[k],root),undefined,path)
    }
  }
})

test('A 流时换柱和午夜换日只更新对应事实，新增关系限本层，一条关系重复出现也只留一次',()=>{
  const a=actual('2025-11-01','12:59')
  const before=structuredClone(a)
  const noon=response(a), after=response(actual('2025-11-01','13:00'))
  assert.deepEqual(a,before)
  assert.deepEqual(noon.layers.slice(0,4),after.layers.slice(0,4))
  assert.deepEqual([noon.layers[4].pillar,after.layers[4].pillar],['庚午','辛未'])
  assert.deepEqual([noon.layers[4].tenGod,after.layers[4].tenGod],['偏财','正财'])
  const late=response(actual('2025-11-01','23:59')), next=response(actual('2025-11-02','00:00'))
  assert.deepEqual([late.layers[3].pillar,next.layers[3].pillar],['甲戌','乙亥'])
  assert.deepEqual(late.layers.slice(0,3),next.layers.slice(0,3))
  for (const r of [noon,after,late,next]) assert.deepEqual(r.responded,[])
  const duplicate=a.layers[2].relations.find(r=>r.type==='冲')
  assert.ok(duplicate)
  a.layers[2].relations.push(duplicate)
  a.layers[3].relations.push(duplicate)
  const updated=response(a)
  assert.equal(updated.layers.flatMap(l=>l.relations).filter(r=>r.id===duplicate.id).length,1)
  assert.ok(updated.layers.every(l=>l.relations.every(r=>Math.max(...r.indices)===l.index)))
  assert.ok(updated.layers.every(l=>l.reason))
})
