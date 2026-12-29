const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext,targetTime} = require('../context')
const {castContext,castTime,deriveGua,readMeihua} = require('../meihua')
const {collect,opinions} = require('../fusion')
const {derive} = require('../numbers')
const {replay} = require('../replay')
const {birth,date} = require('./fixtures/core-2.1.json')
const now=Date.parse('2026-12-23T00:00:00Z')
const chart=makeContext(birth,date,{},now).chart
const context=options=>makeContext(chart,date,{version:'fusion-1',...options},now)
const numbers={casting:'numbers',report:['8','16']}

test('报数改变卦，8、16 上下皆坤，上六动，两数之和不再加时',()=>{
  const ctx=context(numbers)
  const g=castContext(ctx)
  assert.deepEqual([ctx.casting,ctx.report,ctx.offset],['numbers',[8,16],0])
  assert.deepEqual([g.casting,g.report,g.total],['numbers',[8,16],24])
  assert.deepEqual([g.upper,g.lower,g.line,g.name,g.lineName,g.changed],[8,8,6,'坤为地','上六','山地剥'])
  assert.equal(g.mutual.source,'变卦')
  assert.equal(castTime(ctx).name,'火泽睽')
  const r=collect(ctx)
  assert.deepEqual(r.missing,[])
  assert.deepEqual(r.meihua.facts.gua,g)
  const plain=collect(context())
  for(const system of ['bazi','ziwei']) assert.deepEqual(r[system],plain[system])
})

test('无需出生盘即可报数，两数先后决定上下卦，时刻只提供日历和卦气',()=>{
  for(const [time,month] of [['16:20','丑'],['16:30','寅']]){
    const ctx={...targetTime('2024-02-04',time),version:'fusion-1',casting:'numbers',report:['1','9999']}
    const g=castContext(ctx)
    assert.deepEqual([g.upper,g.lower,g.line,g.total,g.time,g.hourBranch],[1,7,4,10000,time,'申'])
    assert.ok(g.lunar)
    assert.equal(readMeihua(g,ctx).facts.season.branch,month)
    const other=castContext({...ctx,report:[9999,1]})
    assert.deepEqual([other.upper,other.lower,other.line],[7,1,4])
  }
})

test('原报数、方式、时刻或六爻被替换时，拒绝旧卦，即使两组报数同卦同爻',()=>{
  const ctx=context(numbers), g=castContext(ctx)
  const other=castContext(context({...numbers,report:[32,16]}))
  assert.equal(other.name,g.name)
  assert.equal(other.line,g.line)
  for(const stale of [other,{...g,report:[32,16]},{...g,casting:'time'},{...g,time:'12:01'},
    {...g,bits:g.after},deriveGua(8,8,6),castTime(ctx)]){
    assert.equal(readMeihua(stale,ctx).status,'不可用')
  }
  assert.deepEqual(collect(ctx,other).missing,['meihua'])
  assert.equal(readMeihua(g,context()).status,'不可用')
})

test('外应不改卦和三术意见，未启用只保留原文与观察时刻',()=>{
  const text=' <b>屋外有风</b> ', time='2026-12-22 23:35'
  const note={text,time,value:'7'}
  const basic=context(), plain=collect(basic)
  assert.deepEqual([basic.policy,basic.casting,basic.report,basic.external,basic.offset],
    ['combined','time',null,{text:'',time:'',enabled:false,value:null},0])
  assert.deepEqual(castContext(basic),castTime(basic))
  for(const enabled of [false,true]){
    const ctx=context({external:{...note,enabled}})
    assert.deepEqual(ctx.external,{text,time,enabled,value:7})
    assert.equal(ctx.offset,enabled?7:0)
    const r=collect(ctx)
    assert.deepEqual(r.meihua,plain.meihua)
    for(const e of '木火土金水') for(const [zone,i] of [['front',1],['back',6],['back',7]])
      assert.deepEqual(opinions(r,zone,i,e),opinions(plain,zone,i,e))
  }
  const simulate=ctx=>derive(chart,date,{context:ctx}).steps
  const steps=simulate(basic)
  assert.deepEqual(simulate(context({external:note})),steps)
  const shifted=simulate(context({external:{...note,enabled:true}}))
  // 样例 A 首步同序组长 7。偏移 7 恰好一圈，后续各步按各自组长取余。
  assert.deepEqual(shifted[0].group,[3,8,13,18,23,28,33])
  assert.deepEqual([shifted[0].offset,shifted[0].value,shifted[1].value],[7,18,33])
  assert.deepEqual(shifted[0].ranked,steps[0].ranked)
  assert.equal(context({external:{value:''}}).offset,0)
  assert.equal(context({external:{enabled:true,value:9999}}).offset,9999)
  assert.equal(context({...numbers,external:note}).offset,0)
  assert.throws(()=>context({...numbers,external:{enabled:true,value:1}}),/报数.*偏移/)
})

test('报数与启用的外应偏移严格限于 1 至 9999 的整数或十进制数字串',()=>{
  for(const value of [0,-1,10000,1.5,NaN,Infinity,'',' ',' 1','1 ','1.0','+1','1e1','0x10','0','10000',
    '1\n',undefined,null,true,[1],{}]){
    assert.throws(()=>context({...numbers,report:[value,2]}),/报数/)
    assert.throws(()=>context({...numbers,report:[2,value]}),/报数/)
    assert.throws(()=>context({external:{enabled:true,value}}),/外应/)
  }
  for(const report of [[],['8'],[8,16,24],[,16],'8,16',null,undefined])
    assert.throws(()=>context({...numbers,report}),/报数/)
  assert.throws(()=>castContext({...targetTime(date),version:'fusion-1',...numbers,report:['1e1',2]}),/报数/)
})

test('外应时刻按北京时间校验，主术、起卦方式和启用开关不能静默回退',()=>{
  for(const time of ['2025-02-29 01:00','2026-01-30 24:00','12:00','2026-01-30T00:01',23])
    assert.throws(()=>context({external:{time}}),/外应/)
  for(const external of [null,[],{enabled:'false'},{text:42},{value:'1.5'}])
    assert.throws(()=>context({external}),/外应/)
  for(const policy of ['combined','meihua','bazi','ziwei']) assert.equal(context({policy}).policy,policy)
  for(const bad of ['wrong',null,'']){
    assert.throws(()=>context({policy:bad}),/主术/)
    assert.throws(()=>context({casting:bad}),/起卦/)
  }
})

test('同一输入可复现，设备时区与后续表单改写不影响记录',()=>{
  const tz=process.env.TZ
  const opts={casting:'numbers',report:[8,16],time:'23:55',external:{text:'风',time:'2024-02-29 00:10'}}
  try {
    process.env.TZ='Pacific/Honolulu'
    const ctx=makeContext(birth,date,{version:'fusion-1',...opts},now)
    const gua=castContext(ctx), saved=derive(ctx.chart,date,{context:ctx})
    process.env.TZ='Pacific/Kiritimati'
    const other=makeContext(birth,date,{version:'fusion-1',...opts},now)
    assert.deepEqual(castContext(other),gua)
    const result=derive(other.chart,date,{context:other})
    assert.ok(result.steps.every(s=>s.line===6 && s.offset===0))
    assert.deepEqual(replay(other,result.readings,saved.steps),result)
    opts.report[0]=1
    opts.external.text='雨'
    assert.deepEqual(ctx.report,[8,16])
    assert.equal(ctx.external.text,'风')
    assert.deepEqual(castContext(ctx),gua)
    assert.notEqual(gua.report,ctx.report)
  } finally {
    if(tz===undefined) delete process.env.TZ
    else process.env.TZ=tz
  }
})

test('复用已排好的命盘与目标时刻时，不再读取设备时钟',t=>{
  const clock=t.mock.method(Date,'now',()=>now)
  const ctx=makeContext(chart,date,{version:'fusion-1',...numbers})
  const g=castContext(ctx)
  assert.equal(readMeihua(g,ctx).facts.gua.line,6)
  assert.equal(clock.mock.callCount(),0)
})

test('经典与修正版保持原时间法，不带入融合版的报数和观察',()=>{
  for(const version of ['classic-1','core-2.1']){
    const ctx=context({version,...numbers,external:{text:'风'}})
    assert.deepEqual(ctx,makeContext(chart,date,{version},now))
    assert.deepEqual(castContext(ctx),castTime(ctx))
  }
})

test('各融合版独立记录报数，手工卦和同卦异数无法借用',()=>{
  for (const version of require('../rule-versions').fusionVersions){
    const a=context({version,...numbers}), b=context({version,casting:'numbers',report:[32,16]})
    const g=castContext(a)
    assert.equal(readMeihua(g,b).status,'不可用')
    const clock=context({version}), h=castContext(clock)
    assert.equal(readMeihua(deriveGua(h.upper,h.lower,h.line),clock).status,'不可用')
    assert.throws(()=>context({version,...numbers,external:{enabled:true,value:1}}))
  }
})
