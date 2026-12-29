const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext} = require('../context')
const {buildZiwei,readZiweiAt} = require('../ziwei')
const {astroFor} = require('../ziwei-natal')
const iztro = require('../vendor/iztro.min')

const sample={date:'2000-08-16',time:'04:00',gender:'女',mode:'clock'}
const now=Date.parse('2026-12-23T00:00:00Z')
function setup(input=sample) {
  const ctx=makeContext(input,'2025-11-01',{},now)
  const natal=buildZiwei(ctx.chart,ctx)
  const read=(date=ctx.date,time='12:00')=>readZiweiAt(natal,makeContext(ctx.chart,date,{time},now))
  return {ctx,natal,read}
}

test('A 本命权与流日科同星，财帛寅叠为迁移，四化可落辅星',()=>{
  const {ctx,natal,read}=setup()
  const result=read()
  const {layers}=result.facts
  assert.equal(result.status,'完整')
  assert.equal(result.facts.natal,natal)
  assert.deepEqual(layers.map(l=>[l.key,l.label,l.pillar,l.index]),[
    ['decadal','大限','庚辰',2],['yearly','流年','乙巳',3],['monthly','流月','丙戌',7],
    ['daily','流日','甲戌',6],['hourly','流时','庚午',0]
  ])
  const day=layers[3]
  assert.equal(natal.palaces[0].major.find(s=>s.name==='武曲').mutagen,'权')
  assert.deepEqual(day.palaces.map(p=>[p.branch,p.name,p.stars.join('')]),[
    ['寅','迁移','日禄'],['卯','疾厄','日羊'],['辰','财帛',''],['巳','子女','日昌日鸾'],
    ['午','夫妻',''],['未','兄弟','日钺'],['申','命宫','日马'],['酉','父母','日曲'],
    ['戌','福德',''],['亥','田宅','日喜'],['子','官禄',''],['丑','仆役','日魁日陀']
  ])
  assert.deepEqual(day.mutagens.map(m=>[m.stem,m.star,m.type,m.branch,m.natalName,m.name]),[
    ['甲','廉贞','禄','戌','官禄','福德'],['甲','破军','权','申','福德','命宫'],
    ['甲','武曲','科','寅','财帛','迁移'],['甲','太阳','忌','卯','子女','疾厄']
  ])
  const wenchang=layers[2].mutagens[2]
  assert.deepEqual([wenchang.star,wenchang.type,wenchang.branch],['文昌','科','申'])
  assert.ok(natal.palaces[wenchang.index].minor.some(s=>s.name==='文昌'))
  const astro=astroFor(natal)
  const raw=astro.horoscope(ctx.date,6)
  for (const layer of layers) {
    assert.equal(layer.source,'iztro 2.7.1')
    assert.equal(layer.pillar,layer.stem+layer.branch)
    assert.deepEqual(layer.palaces.map(p=>p.name),raw[layer.key].palaceNames)
    assert.deepEqual(layer.palaces.map(p=>p.stars),raw[layer.key].stars.map(xs=>xs.map(s=>s.name)))
    assert.equal(layer.mutagens.map(m=>m.type).join(''),'禄权科忌')
    for (const m of layer.mutagens) {
      assert.equal(m.type,iztro.util.getMutagen(m.star,layer.stem))
      assert.equal(m.index,astro.star(m.star).palace().index)
      assert.equal(m.branch,raw.palace(m.name,layer.key).earthlyBranch)
    }
  }
  assert.ok(result.findings.some(f=>f.layer==='流日' && f.subject==='武曲' && f.relation==='化科'))
  assert.ok(result.findings.every(f=>f.system==='ziwei' && f.usage==='仅作解读' && f.sourceId && f.ruleId &&
    f.factIds.length && f.factIds.every(path=>path.split('.').reduce((v,k)=>v?.[k],result.facts)!=null)))
  assert.equal(new Set(result.findings.map(f=>f.id)).size,result.findings.length)
})

test('男女大限差异按各自宫限核对，禁止把另一人的上下文叠入本命',()=>{
  const woman=setup(),man=setup({...sample,gender:'男'})
  const decade=x=>x.read().facts.layers[0]
  assert.deepEqual([woman,man].map(x=>{
    const d=decade(x)
    return [d.nominalAge,d.range,d.pillar]
  }),[[26,[23,32],'庚辰'],[26,[23,32],'甲申']])
  for (const ctx of [man.ctx,{...woman.ctx,mode:'solar'},{...woman.ctx,gender:'男'},
    setup({...sample,time:'04:01'}).ctx]) {
    const result=readZiweiAt(woman.natal,ctx)
    assert.equal(result.status,'不可用')
    assert.deepEqual(result.facts,{natal:null,layers:[]})
    assert.deepEqual(result.findings,[])
  }
})

test('出生前和跨年边界，童限不冒充大限，超过宫限仅停用大限',()=>{
  const {natal,read}=setup()
  const early=read(sample.date,'03:59')
  assert.equal(early.status,'部分可用')
  assert.equal(early.facts.natal,natal)
  assert.deepEqual(early.facts.layers,[])
  assert.match(early.warnings.join(''),/出生/)
  for (const result of [read(sample.date,sample.time),read('2002-02-11'),
    setup({...sample,date:'1901-01-01'}).read('2100-12-31','23:59')]) {
    assert.equal(result.status,'部分可用')
    const [limit,...others]=result.facts.layers
    assert.match(limit.reason,/大限/)
    assert.match(result.warnings.join(''),/大限/)
    assert.deepEqual([limit.index,limit.range,limit.pillar,limit.palaces,limit.mutagens],[null,null,null,[],[]])
    assert.equal(others.length,4)
    assert.ok(others.every(l=>l.palaces.length===12 && l.mutagens.length===4))
  }
  const start=read('2002-02-12').facts.layers[0]
  assert.deepEqual([start.nominalAge,start.range,start.pillar],[3,[3,12],'壬午'])
  const year=date=>read(date).facts.layers[1].pillar
  assert.deepEqual(['2024-12-31','2025-01-01','2025-01-28','2025-01-29'].map(year),['甲辰','甲辰','甲辰','乙巳'])
})

test('同日换时、早晚子、农历跨月与闰月沿用库口径，不覆盖出生盘',t=>{
  const {natal,read}=setup()
  const before=structuredClone(natal)
  const spy=t.mock.method(astroFor(natal),'horoscope')
  const at=time=>read('2025-11-01',time).facts.layers
  const noon=at('12:59'), afternoon=at('13:00')
  assert.deepEqual(noon.slice(0,4),afternoon.slice(0,4))
  assert.deepEqual([noon[4].pillar,afternoon[4].pillar],['庚午','辛未'])
  for (const time of ['00:00','23:59']) assert.deepEqual(at(time).slice(3).map(l=>l.pillar),['甲戌','甲子'])
  assert.deepEqual(spy.mock.calls.map(c=>c.arguments),[6,7,0,12].map(i=>['2025-11-01',i]))
  assert.deepEqual(read('2025-11-02','00:00').facts.layers.slice(3).map(l=>l.pillar),['乙亥','丙子'])
  const month=date=>read(date).facts.layers[2].pillar
  assert.deepEqual(['2025-08-08','2025-08-09','2025-11-19','2025-11-20'].map(month),['癸未','甲申','丙戌','丁亥'])
  assert.deepEqual(natal,before)
})

test('无效时辰、日期或叠盘库故障，保留本人命盘且不泄漏异常详情',t=>{
  const {natal,ctx}=setup()
  const spy=t.mock.method(astroFor(natal),'horoscope',()=>{throw Error('原始资料')})
  for (const change of [{date:'2025-02-29'},{time:'24:00'},{time:undefined},{index:0},{hour:18},{minute:1},{}]) {
    const result=readZiweiAt(natal,{...ctx,...change})
    assert.equal(result.status,'部分可用')
    assert.equal(result.facts.natal,natal)
    assert.deepEqual(result.facts.layers,[])
    assert.ok(result.warnings.length)
    assert.doesNotMatch(result.warnings.join(''),/原始资料/)
  }
  assert.equal(spy.mock.callCount(),1)
})

test('缺宫名、星曜或四化失序均不借用本命，不影响其他层',t=>{
  const {natal,ctx}=setup()
  const astro=astroFor(natal)
  const raw=astro.horoscope(ctx.date,ctx.index)
  const original=raw.daily
  const names=[...original.palaceNames]
  names[0]=undefined
  const stars=[...original.stars]
  stars[1]=undefined
  stars[2]=original.stars[0]
  t.mock.method(astro,'horoscope',()=>({...raw,daily:{...original,palaceNames:names,stars},
    monthly:{...raw.monthly,mutagen:[...raw.monthly.mutagen].reverse()},
    hourly:{...raw.hourly,heavenlyStem:undefined,stars:undefined}}))
  const result=readZiweiAt(natal,ctx)
  assert.equal(result.status,'部分可用')
  const [limit,year,month,day,hour]=result.facts.layers
  assert.equal(day.palaces[0].name,null)
  assert.equal(day.mutagens[2].name,null)
  assert.equal(day.palaces[1].stars,null)
  assert.equal(day.palaces[2].stars,null)
  assert.deepEqual(day.palaces[3].stars,['日昌','日鸾'])
  assert.deepEqual(month.mutagens,[])
  assert.deepEqual([hour.pillar,hour.stem,hour.mutagens],[null,null,[]])
  assert.ok(hour.palaces.every(p=>p.stars===null))
  assert.ok([limit,year].every(l=>l.mutagens.length===4 && l.palaces.length===12))
})
test('库返回空值或错日时只保留本命，单层故障隔离至该层',t=>{
  const {natal,ctx}=setup()
  const astro=astroFor(natal)
  const ok=astro.horoscope(ctx.date,ctx.index)
  let raw=astro.horoscope('2025-11-02',ctx.index)
  t.mock.method(astro,'horoscope',()=>raw)
  for (const value of [raw,null]) {
    raw=value
    const result=readZiweiAt(natal,ctx)
    assert.equal(result.status,'部分可用')
    assert.equal(result.facts.natal,natal)
    assert.deepEqual(result.facts.layers,[])
  }
  raw={...ok,get daily(){ throw Error('原始资料') }}
  const partial=readZiweiAt(natal,ctx)
  assert.equal(partial.status,'部分可用')
  assert.deepEqual(partial.facts.layers.map(l=>l.pillar),['庚辰','乙巳','丙戌',null,'庚午'])
  assert.doesNotMatch(partial.warnings.join(''),/原始资料/)
})

test('真太阳时跨日仍依据北京时间检查出生前，流时取目标时辰',()=>{
  const {read}=setup({...sample,time:'00:25',longitude:105,mode:'solar'})
  assert.deepEqual(read(sample.date,'00:24').facts.layers,[])
  const birth=read(sample.date,'00:25')
  assert.equal(birth.facts.natal.chart.times.solar.date,'2000-08-15')
  assert.deepEqual(birth.facts.layers.slice(3).map(l=>l.pillar),['丙午','戊子'])
})

test('本命星曜归属被修改时不发布错误的动态四化落点',()=>{
  const {natal,read}=setup()
  const [wealth,children]=natal.palaces
  const wuqu=wealth.major.shift()
  children.major.push({...wuqu,branch:children.branch})
  const result=read()
  assert.equal(result.status,'部分可用')
  assert.deepEqual(result.facts.layers[3].mutagens,[])
  assert.equal(result.facts.layers[1].mutagens.length,4)
  assert.equal(result.findings.some(f=>f.subject==='武曲'),false)
})
