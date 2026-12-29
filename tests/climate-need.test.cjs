'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {revision,stemEvidence,assessClimate}=require('../climate-need')
const {ruleFor}=require('../climate-rules')
const {buildBazi}=require('../bazi-facts')
const {chartFor}=require('../chart')
const real=(date,time)=>buildBazi(chartFor({date,time,gender:'女'},'clock',Date.UTC(2026,11,29)))
const rule=n=>ruleFor(n.dayStem,n.monthBranch,revision)
const need=n=>assessClimate(n,rule(n))

// 合成单因素输入，空藏干表示测试中已知没有该干。缺 hidden 表示资料不全。
function fixture(key,visible='甲甲甲',hidden='') {
  const [dayStem,monthBranch]=key
  const pillars=[visible[0],visible[1],dayStem,visible[2]].map((stem,index)=>({
    stem,branch:index===1?monthBranch:'寅',
    hidden:index===0?[...hidden].map((stem,i)=>({stem,rank:['本气','中气','余气'][i]})):[]
  }))
  return {dayStem,monthBranch,pillars,relations:[]}
}

test('A 申中壬只是中气，庚透年时且申中有同干根，天干五合与地支关系可追查',()=>{
  const n=real('2000-08-16','04:00'), before=structuredClone(n)
  const water=stemEvidence(n,'壬'), metal=stemEvidence(n,'庚')
  assert.deepEqual(water.visible,[])
  assert.deepEqual(water.hidden.map(h=>[h.index,h.rank]),[[1,'中气']])
  assert.deepEqual(metal.visible.map(v=>v.index),[0,3])
  assert.deepEqual(metal.hidden.map(h=>[h.index,h.rank]),[[1,'本气']])
  assert.ok(water.relationIds.some(id=>id.includes('冲.寅申')))
  assert.equal(need(n).status,'部分具备')
  assert.deepEqual(need(n).preferredElements,[])
  assert.equal(stemEvidence(n,'丙').dayMaster,true)
  assert.equal(stemEvidence(n,'丙').visible.length,0)
  assert.deepEqual(n,before)
})

test('D 癸寅无辛，年干庚在巳中有根，原条容许替代，取消 1.1 的优先',()=>{
  const n=real('2000-02-05','12:00')
  const assessment=need(n), [item]=assessment.items
  assert.deepEqual(assessment.required,['辛'])
  assert.deepEqual(assessment.pending,[])
  assert.deepEqual(assessment.preferredElements,[])
  assert.equal(assessment.status,'已有')
  assert.equal(item.effectiveStem,'庚')
  assert.match(item.reason,/庚.*替|替.*庚/)
  assert.equal(item.substitute.stem,'庚')
  assert.deepEqual(item.substitute.evidence.visible.map(v=>v.index),[0])
  assert.deepEqual(item.substitute.evidence.hidden.map(h=>h.index),[2])
  assert.ok(assessment.sourceIds.includes('qtbj.癸寅'))
  const readings={bazi:{facts:{natal:n}}}
  for (const r of [assessment,item,item.evidence,item.substitute.evidence]) {
    assert.ok(r.factIds.length)
    for (const path of r.factIds)
      assert.notEqual(path.split('.').reduce((obj,k)=>obj?.[k],readings),undefined,path)
  }
})

test('仅见、仅透或同五行异干不能当作已满足。未获许可不能通用互替',()=>{
  for(const [visible,hidden,status] of [['甲甲甲','','待补'],['甲甲甲','壬','部分具备'],
    ['壬甲甲','','部分具备'],['壬甲甲','壬','已有'],['癸甲甲','癸','部分具备']]) {
    const n=fixture('丙申',visible,hidden), a=need(n)
    assert.equal(a.status,status)
    assert.deepEqual(a.preferredElements,status==='待补'?['水']:[])
    assert.equal(a.items[0].substitute,null)
    if (visible[0]==='癸') assert.equal(a.items[0].evidence.other.length,2)
  }
  const n=fixture('癸寅','辛庚甲','辛庚')
  const item=need(n).items[0]
  assert.equal(item.effectiveStem,'辛')
  assert.equal(item.substitute,null)
  assert.equal(need(fixture('癸寅','辛庚甲','庚')).status,'部分具备')
})

test('按原条逐干核验丙透癸藏、辰戌中戊、另透比肩，日主自己不替另一比肩',()=>{
  const pair=need(fixture('甲寅','丙乙乙','癸'))
  assert.deepEqual(pair.items.map(i=>[i.stem,i.status]),[['丙','已有'],['癸','已有']])
  assert.equal(need(fixture('甲寅','乙乙乙','丙癸')).status,'部分具备')
  const n=fixture('壬巳')
  assert.equal(need(n).status,'待补')
  n.pillars[0].stem='壬'
  n.pillars[0].hidden=[{stem:'壬',rank:'本气'}]
  assert.equal(need(n).status,'已有')
  const other=fixture('壬申','甲甲甲','戊')
  other.pillars[0].branch='申'
  assert.equal(need(other).status,'部分具备')
  other.pillars[0].branch='辰'
  assert.equal(need(other).status,'已有')
})

test('有明确原条阻碍才标受制，未核的阻隔或合化保留未定，解除后重新判定',()=>{
  const n=fixture('甲子','丁癸甲','丁')
  assert.equal(need(n).status,'受制')
  n.pillars[3].stem='戊'
  assert.equal(need(n).status,'已有')
  const obstruction=fixture('甲申','丁癸甲','丁')
  assert.equal(need(obstruction).status,'未定')
  obstruction.conditions={guiObstruction:true}
  assert.equal(need(obstruction).status,'受制')
  obstruction.conditions.guiObstruction=false
  assert.equal(need(obstruction).status,'已有')
  const transformed=fixture('壬申','戊癸甲','戊')
  transformed.pillars[0].branch='辰'
  assert.equal(need(transformed).status,'未定')
  transformed.conditions={wuGuiTransformed:true}
  assert.equal(need(transformed).status,'受制')
})

test('共同干组不拆开不完整项，替代仅在必要条件成立时生效',()=>{
  const joint=need(fixture('癸亥'))
  assert.deepEqual(joint.pending,['庚','辛'])
  assert.deepEqual(joint.preferredElements,['金'])
  const partial=need(fixture('甲寅','癸甲甲'))
  assert.equal(partial.status,'部分具备')
  assert.deepEqual(partial.preferredElements,[])
  const option=fixture('丁酉','乙庚壬','乙庚')
  assert.notEqual(need(option).items.find(i=>i.stem==='甲').effectiveStem,'乙')
  option.pillars[3].stem='丙'
  assert.equal(need(option).items.find(i=>i.stem==='甲').effectiveStem,'乙')
})

test('资料与修订缺失不得变成待补，来源错配阻止继续，事实路径可追溯',()=>{
  const n=fixture('癸寅'), r=rule(n)
  for (const bad of [null,{...r,revision:'other'}]) assert.equal(assessClimate(n,bad).status,'未定')
  for (const bad of [{...r,key:'甲寅'},{...r,sourceId:'qtbj.甲寅'}])
    assert.throws(()=>assessClimate(n,bad),/不符|不一致/)
  for (const mutate of [p=>delete p.hidden,p=>delete p.stem,p=>p.hidden.push({stem:'辛'})]) {
    const changed=structuredClone(n)
    mutate(changed.pillars[3])
    const a=need(changed)
    assert.equal(a.status,'未定')
    assert.deepEqual(a.preferredElements,[])
  }
  assert.equal(need(fixture('庚巳')).status,'未定')
})

test('相克只记事实。原条明列的限制和解除按各自条件判断',()=>{
  const n=fixture('癸寅','辛丁乙','辛')
  const a=need(n)
  assert.equal(a.status,'已有')
  assert.deepEqual(a.items[0].evidence.controls.map(c=>c.stem),['丁'])
  const limited=fixture('癸巳','辛丁乙','辛')
  assert.equal(need(limited).status,'受制')
  limited.pillars[3].stem='壬'
  assert.equal(need(limited).status,'已有')
  const joint=fixture('丁午','丙戊乙')
  joint.conditions={fireFormation:true}
  assert.equal(need(joint).status,'受制')
  joint.pillars[1].stem='甲'
  assert.equal(need(joint).status,'待补')
})

test('辛午替代依赖不成火局，不能凭见癸就替壬。无辛庚时癸寅也只把辛列为待补',()=>{
  const n=fixture('辛午','癸甲甲','癸')
  const item=()=>need(n).items.find(i=>i.stem==='壬')
  assert.equal(item().status,'未定')
  n.conditions={fireFormation:false}
  assert.equal(item().effectiveStem,'癸')
  n.conditions.fireFormation=true
  assert.equal(item().effectiveStem,null)
  const missing=need(fixture('癸寅'))
  assert.deepEqual(missing.pending,['辛'])
  assert.match(missing.items[0].reason,/庚.*未见/)
})
