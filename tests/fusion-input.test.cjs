const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext} = require('../context')
const {deriveGua} = require('../meihua')
const {collect,opinions,crossLinks} = require('../fusion-input')
const core = require('./fixtures/core-2.1.json')

const now=Date.parse('2026-12-23T00:00:00Z')
// 这些逐项修改流派的测试针对初版原始意见。2.0 和 2.1 在核盘时统一裁决。
const context=(birth=core.birth,date=core.date)=>makeContext(birth,date,{version:'fusion-1'},now)
const example=collect(context())
const forSystem=(list,name)=>list.filter(f=>f.system===name && f.usage==='参与计算')
const front=(r,e)=>opinions(r,'front',1,e)
const daily=r=>r.ziwei.facts.layers.find(l=>l.key==='daily')
const directions=(r,e,system)=>forSystem(front(r,e),system).map(f=>f.direction)

test('同一五行不同主客，前区参照兑金，后区先参照离火再参照艮土',()=>{
  assert.deepEqual(example.missing,[])
  const compare=(e,stage)=>forSystem(opinions(example,stage<=5?'front':'back',stage,e),'meihua')[0]
  assert.deepEqual([...'木火土金水'].map(e=>compare(e,1).relation),
    ['体克候选','候选克体','候选生体','候选与体比和','体生候选'])
  assert.deepEqual([...'木火土金水'].map(e=>compare(e,5).direction),
    ['中性','制约','支持','中性','中性'])
  assert.deepEqual([1,6,7].map(i=>compare('火',i).direction),['制约','中性','支持'])
  assert.match(compare('水',6).reason,/水克.*离火/)
  assert.match(compare('火',7).reason,/火生.*艮土/)
  assert.throws(()=>front(example,'风'),/五行/)
  assert.throws(()=>opinions(example,'other',6,'火'),/分区/)
  assert.throws(()=>opinions(example,'back',8,'金'),/步/)
})

test('只使用启用的本命喜忌，调候与流日不重复投票，未列和未定分开',()=>{
  const r=structuredClone(example)
  const water=front(r,'水').filter(f=>f.system==='bazi')
  assert.deepEqual(water.map(f=>[f.direction,f.usage]),[['制约','参与计算'],['支持','仅作解读']])
  assert.match(water[1].reason,/调候/)
  const {balance}=r.bazi.facts.schools
  balance.favor=['木']
  assert.deepEqual(directions(r,'火','bazi'),['中性'])
  balance.unknown=['火']
  assert.deepEqual(directions(r,'火','bazi'),['无法判断'])
  assert.deepEqual(directions(r,'木','bazi'),['支持'])
  delete r.bazi.facts.schools.balance
  assert.deepEqual(directions(r,'木','bazi'),['无法判断'])
})

test('A 只看本命财帛及三方四正里的流日四化，卯位太阳忌和本命武曲权不加入',()=>{
  const r=structuredClone(example)
  assert.deepEqual([...'木火土金水'].map(e=>directions(r,e,'ziwei')),
    [['无法判断'],['支持'],['无法判断'],['中性'],['中性']])
  const read=e=>forSystem(front(r,e),'ziwei')[0].reason
  assert.match(read('火'),/廉贞.*禄/)
  assert.match(read('水'),/破军.*权/)
  assert.match(read('金'),/武曲.*科/)
  assert.doesNotMatch(read('金'),/武曲化权/)
  const before=[...'木火土金水'].map(e=>front(r,e))
  daily(r).mutagens[0].type='忌'
  assert.deepEqual(directions(r,'火','ziwei'),['制约'])
  const other=rows=>rows.filter(f=>f.system!=='ziwei' || f.subject!=='火')
  assert.deepEqual([...'木火土金水'].map(e=>other(front(r,e))),before.map(other))
})

test('缺少星曜五行和多重五行分别说明原因，不能借宫支或另一层的星',()=>{
  for (const [star,pattern] of [['文昌',/未收录/],['贪狼',/多重/],['巨门',/多重/]]) {
    const r=structuredClone(example)
    daily(r).mutagens=[{...daily(r).mutagens[2],star,type:'禄'}]
    for (const e of '木火土金水') {
      const [f]=forSystem(front(r,e),'ziwei')
      assert.equal(f.direction,'无法判断')
      assert.match(f.reason,pattern)
      assert.ok(f.reason.includes(star))
    }
  }
})

test('同五行化禄与化忌各自保留，落在范围外的星不形成冲突',()=>{
  const r=structuredClone(example)
  const day=daily(r)
  day.mutagens[3].index=day.mutagens[0].index
  const fire=forSystem(front(r,'火'),'ziwei')
  assert.deepEqual(fire.map(f=>f.direction),['支持','制约'])
  assert.notEqual(fire[0].originId,fire[1].originId)
  assert.match(fire[1].reason,/太阳.*忌/)
})

test('命宫双主星意见相反，分别对体用展开；日主、流日干支只作对照',()=>{
  const r=structuredClone(example)
  r.ziwei.facts.natal.views.natal.target.major=[{name:'太阳'},{name:'天府'}]
  const rows=crossLinks(r)
  assert.ok(rows.every(f=>f.usage==='仅作解读'))
  const stars=rows.filter(f=>f.system==='ziwei')
  assert.equal(stars.length,4)
  assert.deepEqual(stars.filter(f=>f.reason.includes('兑金')).map(f=>f.direction),['制约','支持'])
  assert.ok(rows.some(f=>f.reason.includes('丙火') && f.reason.includes('兑金') && f.direction==='制约'))
  assert.ok(rows.some(f=>f.reason.includes('甲木') && f.direction==='支持'))
  assert.ok(rows.some(f=>f.reason.includes('戌土') && f.direction==='制约'))
  r.ziwei.facts.natal.views.natal.target.major=[]
  assert.match(crossLinks(r).find(f=>f.system==='ziwei').reason,/空宫/)
})

test('记录可追溯至本次读取的原始事实，只读且不含昵称或日期标识',()=>{
  const before=structuredClone(example)
  const rows=[...[...'木火土金水'].flatMap(e=>front(example,e)),...crossLinks(example)]
  assert.equal(new Set(rows.map(f=>f.id)).size,rows.length)
  for (const f of rows) {
    for (const key of ['id','originId','system','layer','subject','relation','reason','sourceId','ruleId'])
      assert.ok(f[key],key)
    assert.doesNotMatch(f.id+f.originId,/2000|2025/)
    assert.ok(f.factIds.length)
    for (const path of f.factIds) assert.notEqual(path.split('.').reduce((a,k)=>a?.[k],example),undefined,path)
  }
  assert.deepEqual(example,before)
})

test('非关键层缺失保留三术，出生前缺流日四化时停止融合，模块异常不外泄',t=>{
  const child=collect(context({date:'2000-08-17',time:'04:00',gender:'女'},'2000-08-18'))
  assert.ok(child.warnings.every(w=>!w.includes('调候')))
  assert.equal(child.bazi.facts.schools.seasonal.sourceId,'qtbj.丁申')
  assert.ok(child.warnings.some(w=>w.includes('大限')))
  assert.deepEqual(child.missing,[])
  const early=collect(context(core.birth,'2000-08-15'))
  assert.deepEqual(early.missing,['ziwei'])
  assert.ok(early.ziwei.facts.natal)
  assert.deepEqual(directions(early,'火','ziwei'),['无法判断'])
  t.mock.method(require('../bazi'),'buildBazi',()=>{throw Error('个人资料')})
  const partial=collect(context())
  assert.deepEqual(partial.missing,['bazi'])
  assert.equal(partial.bazi,null)
  assert.doesNotMatch(partial.warnings.join(''),/个人资料/)
  assert.deepEqual(directions(partial,'火','meihua'),['制约'])
  assert.deepEqual(directions(partial,'火','ziwei'),['支持'])
  assert.ok(crossLinks(partial).some(f=>f.direction==='无法判断'))
  for (const system of ['meihua','bazi','ziwei']) {
    const [f]=forSystem(front({...example,[system]:null},'火'),system)
    assert.equal(f.direction,'无法判断')
    assert.ok(f.reason)
  }
})

test('修正版可单独传入六爻，替换卦象只影响梅花，陈旧记录停用该术',()=>{
  const manual=makeContext(core.birth,core.date,{version:'core-2.1'},now)
  const gua=deriveGua(8,8,6)
  const r=collect(manual,gua)
  assert.deepEqual(r.missing,[])
  assert.equal(r.meihua.facts.gua.name,'坤为地')
  assert.deepEqual(directions(r,'火','meihua'),['支持'])
  const other=rows=>rows.filter(f=>f.system!=='meihua')
  assert.deepEqual(other(front(r,'火')),other(front(collect(manual),'火')))
  assert.deepEqual(collect(manual,{...gua,line:2}).missing,['meihua'])
})

test('融合版默认按输入复核，裸六爻不能替代时间起卦，同卦报数可以独立生成',()=>{
  const ctx=makeContext(core.birth,core.date,{},now)
  assert.equal(ctx.version,'fusion-2.1')
  assert.deepEqual(collect(ctx,deriveGua(8,8,6)).missing,['meihua'])
  const reported=collect(makeContext(core.birth,core.date,{casting:'numbers',report:[8,16]},now))
  assert.equal(reported.ctx.version,'fusion-2.1')
  assert.deepEqual(reported.missing,[])
  assert.equal(reported.meihua.facts.gua.name,'坤为地')
  assert.equal(reported.meihua.facts.gua.line,6)
})

test('非启用流派资料不全不影响本命，跨术一方缺失不伪造原始字段',()=>{
  const r=structuredClone(example)
  r.bazi.facts.schools.seasonal=null
  assert.deepEqual(directions(r,'水','bazi'),['制约'])
  for (const system of ['bazi','ziwei','meihua']) {
    const partial={...r,[system]:null}
    const rows=[...crossLinks(partial),...front(partial,'水')]
    for (const f of rows) for (const path of f.factIds)
      assert.notEqual(path.split('.').reduce((a,k)=>a?.[k],partial),undefined,path)
    assert.ok(rows.some(f=>f.direction==='无法判断'))
  }
})

test('fusion-1.1 调候与扶抑相反时保留双方出处，三处取象都只采纳扶抑',()=>{
  const r=collect(makeContext(core.birth,core.date,{version:'fusion-1.1'},now))
  const preference=r.climatePreference
  assert.deepEqual(preference.preferredElements,[])
  assert.deepEqual(preference.disagreements.map(row=>row.element),['水'])
  const [disagreement]=preference.disagreements
  for (const id of ['bazi.balance','qtbj.丙申']) assert.ok(disagreement.sourceIds.includes(id),id)
  assert.ok(disagreement.reason)
  for (const item of [preference,disagreement]) {
    assert.ok(item.factIds.length)
    for (const path of item.factIds) assert.notEqual(path.split('.').reduce((v,k)=>v?.[k],r),undefined,path)
  }
  for (const [zone,step] of [['front',1],['back',6],['back',7]]) {
    const rows=opinions(r,zone,step,'水')
    assert.deepEqual(forSystem(rows,'bazi').map(f=>f.direction),['制约'])
    const seasonal=rows.find(f=>f.sourceIds?.includes('qtbj.丙申'))
    assert.deepEqual([seasonal.direction,seasonal.usage],['支持','仅作解读'])
  }
})

test('fusion-1.1 扶抑相当、专旺待核和命盘缺失均暂停，调候不能替补',t=>{
  const {deriveFusion}=require('../replay')
  const ctx=(date,time)=>makeContext({date,time,gender:'女'},core.date,{version:'fusion-1.1'},now)
  for (const [date,time,reason] of [['2000-01-01','12:00',/相当/],['1972-12-08','00:00',/专旺/]]) {
    const input=ctx(date,time),r=collect(input)
    const {balance,seasonal}=r.bazi.facts.schools
    assert.match(balance.reason,reason)
    assert.ok(seasonal.favor.length)
    assert.deepEqual(r.missing,['bazi'])
    assert.deepEqual(directions(r,seasonal.favor[0],'bazi'),['无法判断'])
    assert.throws(()=>deriveFusion(input),/资料|不足|暂停|未能/)
  }
  t.mock.method(require('../bazi'),'buildBazi',()=>{throw Error('模拟缺失')})
  const input=ctx('2000-02-05','12:00')
  assert.deepEqual(collect(input).missing,['bazi'])
  assert.throws(()=>deriveFusion(input),/资料|不足|暂停|未能/)
})
