const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext} = require('../context')
const {readTimeline} = require('../bazi-time')
const {buildBazi} = require('../bazi-facts')

const sample = {date:'2000-08-16',time:'04:00',gender:'女',mode:'clock'}
const now = Date.parse('2026-12-23T00:00:00Z')
function reading(date,time='12:00',input=sample) {
  const ctx=makeContext(input,date,{time},now)
  return readTimeline(buildBazi(ctx.chart),ctx)
}

test('起运前后按分钟分界，未起运保留流年柱位，十年后按同一时刻换运',()=>{
  // 甲申月逆排，立秋未时至生日寅时共 8 日 7 个时辰，折为 34 个月 10 天。
  const before=reading('2003-06-26','03:59')
  assert.equal(before.facts.yun.current,null)
  assert.match(before.warnings.join(''),/尚未起运|未到起运|起运前/)
  const [empty,year]=before.facts.layers
  assert.deepEqual([empty.pillar,empty.tenGod,empty.relations],[null,null,[]])
  assert.deepEqual([year.index,year.pillar],[5,'癸未'])
  assert.ok(year.relations.some(r=>r.type==='六合' && r.indices.join() === '2,5'))
  assert.ok(before.facts.layers.every(l=>l.relations.every(r=>!r.indices.includes(4))))
  const first=reading('2003-06-26','04:00').facts.yun
  assert.deepEqual([first.gender,first.yunSect,first.daySect,first.direction,first.precision],[0,1,2,'逆行','分钟'])
  assert.equal(first.start,'2003-06-26 04:00')
  assert.deepEqual(first.current,{index:1,pillar:'癸未',from:first.start,until:'2013-06-26 04:00'})
  assert.deepEqual(reading('2013-06-26','03:59').facts.yun.current,first.current)
  assert.deepEqual(reading('2013-06-26','04:00').facts.yun.current,
    {index:2,pillar:'壬午',from:first.current.until,until:'2023-06-26 04:00'})
  assert.equal(reading('2013-06-26','04:01').facts.yun.current.index,2)
})

test('A 只显示各层新增关系和相对日主的十神，换日保留本命与交运区间',()=>{
  const ctx=makeContext(sample,'2025-11-01',{},now)
  const natal=buildBazi(ctx.chart)
  const original=structuredClone(natal)
  const a=readTimeline(natal,ctx)
  assert.equal(a.status,'完整')
  const {layers,yun}=a.facts
  assert.deepEqual(yun.current,{index:3,pillar:'辛巳',from:'2023-06-26 04:00',until:'2033-06-26 04:00'})
  assert.deepEqual(layers.map(l=>[l.label,l.pillar,l.tenGod]),[
    ['大运','辛巳','正财'],['流年','乙巳','正印'],['流月','丙戌','比肩'],['流日','甲戌','偏印'],['流时','庚午','偏财']
  ])
  assert.equal(layers[3].element,'木')
  assert.ok(layers[2].relations.some(r=>r.type==='冲' && r.positions.join()==='年柱,流月'))
  assert.ok(layers[3].relations.some(r=>r.type==='冲' && r.positions.join()==='年柱,流日'))
  for (const l of layers) {
    assert.ok(l.relations.every(r=>Math.max(...r.indices)===l.index))
    assert.ok(a.findings.some(f=>f.layer===l.label && f.relation===l.tenGod))
  }
  assert.ok(a.findings.every(f=>f.system==='bazi' && f.usage==='仅作解读' && f.sourceId && f.ruleId && f.factIds.length))
  assert.equal(new Set(a.findings.map(f=>f.id)).size,a.findings.length)
  const next=readTimeline(natal,makeContext(ctx.chart,'2025-11-02',{},now))
  assert.deepEqual(next.facts.yun,yun)
  assert.deepEqual(next.facts.layers.slice(0,3),layers.slice(0,3))
  assert.equal(next.facts.layers[3].pillar,'乙亥')
  assert.deepEqual(natal,original)
})

test('立春与春节之间已按节气换流年、流月，交节前一分钟仍在旧月',()=>{
  // 库中 2024 年立春为 2 月 4 日 16:27:07，北京时间 16:27:00 尚未交节。
  const pair=time=>reading('2024-02-04',time).facts.layers.slice(1,3).map(l=>l.pillar)
  assert.deepEqual(pair('16:27'),['癸卯','乙丑'])
  assert.deepEqual(pair('16:28'),['甲辰','丙寅'])
})

test('当日流时切换不回写流日，晚子仍用当日，零点换日',()=>{
  const at=time=>reading('2025-11-01',time).facts.layers
  const noon=at('12:59'), afternoon=at('13:00')
  assert.deepEqual(noon.slice(0,4),afternoon.slice(0,4))
  assert.deepEqual([noon[4].pillar,afternoon[4].pillar],['庚午','辛未'])
  assert.deepEqual(at('23:59').slice(3).map(l=>l.pillar),['甲戌','丙子'])
  assert.deepEqual(reading('2025-11-02','00:00').facts.layers.slice(3).map(l=>l.pillar),['乙亥','丙子'])
})

test('顺逆按性别和原始交节判定，真太阳时跨日只重定日主与十神',()=>{
  const male=reading('2025-11-01','12:00',{...sample,gender:'男'}).facts.yun
  assert.deepEqual([male.gender,male.direction,male.start,male.current.pillar],[1,'顺行','2008-02-16 04:00','丙戌'])
  const input={...sample,time:'00:25',longitude:105}
  const clock=reading('2025-11-01','12:00',input)
  const shifted=reading('2025-11-01','12:00',{...input,mode:'solar'})
  assert.deepEqual(shifted.facts.yun,clock.facts.yun)
  assert.deepEqual([clock.facts.layers[3].tenGod,shifted.facts.layers[3].tenGod],['偏印','劫财'])
})

test('出生当天早于出生时刻、无效日期和其他人的上下文均不输出个人岁运',()=>{
  const ctx=makeContext(sample,'2025-11-01',{},now)
  const natal=buildBazi(ctx.chart)
  const early=reading(sample.date,'03:59')
  assert.match(early.warnings.join(''),/出生/)
  const other=makeContext({...sample,gender:'男'},ctx.date,{},now)
  for (const invalid of [early,readTimeline(natal,other),readTimeline(natal,{...ctx,date:'2101-01-01'}),
    readTimeline(natal,{...ctx,date:'2025-02-29'}),readTimeline(natal,{...ctx,time:'24:00'}),
    readTimeline(natal,{...ctx,time:undefined}),readTimeline(natal,{...ctx,hour:13}),
    readTimeline(natal,{...ctx,chart:{mode:'clock',gender:'女'}})]) {
    assert.equal(invalid.status,'不可用')
    assert.deepEqual(invalid.facts,{yun:null,layers:[]})
    assert.deepEqual(invalid.findings,[])
    assert.ok(invalid.warnings.length)
  }
  assert.equal(reading(sample.date,'04:00').facts.layers[3].pillar,'丙午')
})

test('有效日期上限仍能读取第十运，不受历法库默认年表长度限制',()=>{
  const last=reading('2100-12-31','23:59')
  assert.equal(last.status,'完整')
  assert.deepEqual(last.facts.yun.current,{index:10,pillar:'甲戌',from:'2093-06-26 04:00',until:'2103-06-26 04:00'})
})

test('1901 至 2100 跨越第 20 运，正逆方向均可定位',()=>{
  for (const [gender,pillar] of [['女','戊辰'],['男','戊申']]) {
    const input={...sample,date:'1901-01-01',gender}
    const result=reading('2100-12-31','23:59',input)
    const {current}=result.facts.yun
    assert.deepEqual([result.status,current.index,current.pillar],['完整',20,pillar])
    assert.equal(result.facts.layers[3].pillar,'丁未')
  }
})

test('只有年表或大运库报错时保留其余四层，不能提前判定已交运',t=>{
  const ctx=makeContext(sample,'2025-11-01',{},now)
  const natal=buildBazi(ctx.chart)
  const {Solar}=require('../vendor/lunar')
  const actual=Solar.fromYmdHms
  const birth=actual(2000,8,16,4,0,0).getLunar().getEightChar()
  const yun=birth.getYun(0,1)
  t.mock.method(Solar,'fromYmdHms',(year,...args)=>year===2000
    ? {getLunar:()=>({getEightChar:()=>birth})} : actual(year,...args))
  birth.getYun=()=>({...yun,getStartSolar:undefined})
  const yearly=readTimeline(natal,ctx)
  assert.equal(yearly.facts.yun.precision,'年')
  assert.equal(yearly.facts.yun.current,null)
  assert.match(yearly.warnings.join(''),/年表/)
  birth.getYun=()=>({...yun,getDaYun:()=>{throw Error('库异常')}})
  const broken=readTimeline(natal,ctx)
  for(const result of [yearly,broken]){
    assert.equal(result.status,'部分可用')
    assert.match(result.warnings.join(''),/大运/)
    assert.deepEqual(result.facts.layers.map(l=>l.pillar),[null,'乙巳','丙戌','甲戌','庚午'])
  }
})

test('目标日历法失败不外抛异常或泄露原始资料',t=>{
  const ctx=makeContext(sample,'2025-11-01',{},now)
  const natal=buildBazi(ctx.chart)
  const {Solar}=require('../vendor/lunar')
  const actual=Solar.fromYmdHms
  t.mock.method(Solar,'fromYmdHms',(year,...args)=>{
    if (year===2025) throw Error('原始资料')
    return actual(year,...args)
  })
  const result=readTimeline(natal,ctx)
  assert.equal(result.status,'不可用')
  assert.deepEqual(result.facts.layers,[])
  assert.deepEqual(result.findings,[])
  assert.doesNotMatch(result.warnings.join(''),/原始资料/)
})
