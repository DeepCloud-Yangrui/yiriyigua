const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext} = require('../context')
const {readFlights} = require('../ziwei-flies')
const {buildZiwei,astroFor} = require('../ziwei-natal')

const sample={date:'2000-08-16',time:'04:00',gender:'女'}
function natalFor(input=sample,date='2025-11-01') {
  const ctx=makeContext(input,date,{},Date.UTC(2026,0,1))
  return buildZiwei(ctx.chart,ctx)
}

test('A 福德甲申按宫干飞化，破军自化权，武曲化科入对宫，其余落他宫',()=>{
  const natal=natalFor(), original=structuredClone(natal)
  const result=readFlights(natal,'申'), {flights}=result.facts
  assert.equal(result.status,'完整')
  assert.deepEqual(result.warnings,[])
  assert.deepEqual(flights.map(f=>[f.star,f.mutagen,f.to.name,f.to.branch,f.relation]),[
    ['廉贞','禄','官禄','戌','他宫'],['破军','权','福德','申','同宫（自化）'],
    ['武曲','科','财帛','寅','对宫'],['太阳','忌','子女','卯','他宫']
  ])
  for (const f of flights) {
    assert.deepEqual(f.from,{index:6,branch:'申',name:'福德',stem:'甲'})
    assert.equal(f.sourceId,'ziwei.flights')
  }
  assert.equal(result.findings.length,4)
  assert.equal(new Set(result.findings.map(f=>f.id)).size,4)
  assert.ok(result.findings.every(f=>f.system==='ziwei' && f.layer==='宫干飞化' && f.usage==='仅作解读' &&
    f.direction==='中性' && f.ruleId && f.sourceId==='ziwei.flights' && f.factIds.length))
  assert.equal(natal.views.wealth.target.major[0].mutagen,'权')
  assert.deepEqual(natal,original)
  assert.deepEqual(readFlights(natalFor(sample,'2025-11-30'),'申'),result)
})

test('A 父母宫借对宫巨门，癸干巨门化权落实星所在的丑宫，未宫不自化',()=>{
  const natal=natalFor()
  assert.ok(natal.palaces[5].borrowed.some(s=>s.name==='巨门'))
  const {flights}=readFlights(natal,'未').facts
  assert.deepEqual(flights.map(f=>f.star+f.mutagen+f.to.branch),['破军禄申','巨门权丑','太阴科亥','贪狼忌子'])
  assert.equal(flights[1].relation,'对宫')
  assert.ok(flights.every(f=>f.relation!=='同宫（自化）'))
})

test('B 财帛甲申廉贞与破军同落卯仍分两行，太阳在申宫自化忌',()=>{
  const b=natalFor({...sample,date:'2000-08-02',time:'16:00'})
  const {flights}=readFlights(b,'申').facts
  assert.deepEqual(flights.map(f=>f.star+f.mutagen+f.to.branch),['廉贞禄卯','破军权卯','武曲科未','太阳忌申'])
  assert.deepEqual(flights.map(f=>f.relation),['他宫','他宫','他宫','同宫（自化）'])
})

test('按紫微研习社十天干四化表逐宫核对 A，含左右昌曲，库内正反落宫一致',()=>{
  const natal=natalFor(), astro=astroFor(natal)
  const table={
    甲:'廉贞破军武曲太阳',乙:'天机天梁紫微太阴',丙:'天同天机文昌廉贞',丁:'太阴天同天机巨门',
    戊:'贪狼太阴右弼天机',己:'武曲贪狼天梁文曲',庚:'太阳武曲太阴天同',辛:'巨门太阳文曲文昌',
    壬:'天梁紫微左辅武曲',癸:'破军巨门太阴贪狼'
  }
  for (const p of natal.palaces) {
    const raw=astro.palace(p.index), {flights}=readFlights(natal,p.branch).facts
    assert.equal(flights.map(f=>f.star).join(''),table[p.stem])
    assert.equal(flights.map(f=>f.mutagen).join(''),'禄权科忌')
    for (const f of flights) {
      assert.equal(raw.fliesTo(f.to.index,f.mutagen),true)
      assert.equal(raw.fliesTo((f.to.index+1)%12,f.mutagen),false)
      assert.equal(raw.selfMutaged(f.mutagen),f.relation==='同宫（自化）')
      assert.equal(astro.surroundedPalaces(p.index).opposite.index===f.to.index,f.relation==='对宫')
    }
  }
})

test('飞化落点或自化证据不一致时仅隐藏未核准行，不让其余四化错位',t=>{
  const natal=natalFor(), raw=astroFor(natal).palace(6)
  const places=raw.mutagedPlaces()
  t.mock.method(raw,'mutagedPlaces',()=>[places[1],places[1],places[2],places[3]])
  t.mock.method(raw,'selfMutaged',()=>false)
  const result=readFlights(natal,'申')
  assert.equal(result.status,'部分可用')
  assert.deepEqual(result.facts.flights.map(f=>f.mutagen),['科','忌'])
  assert.equal(result.findings.length,2)
  assert.ok(result.warnings.length)
})

test('无效起点、脱离原盘或库异常时不显示飞化，不外抛原始资料',t=>{
  const natal=natalFor(), raw=astroFor(natal).palace(6)
  const broken=[readFlights(natal,'命宫'),readFlights(natal,0),readFlights(null,'申'),
    readFlights(structuredClone(natal),'申')]
  t.mock.method(raw,'mutagedPlaces',()=>{throw Error('原始资料')})
  broken.push(readFlights(natal,'申'))
  for (const r of broken) {
    assert.equal(r.status,'不可用')
    assert.deepEqual(r.facts,{flights:[]})
    assert.deepEqual(r.findings,[])
    assert.ok(r.warnings.length)
    assert.doesNotMatch(r.warnings.join(''),/原始资料/)
  }
})

test('实星移错宫，即使星曜仍标着原地支也隐藏该项',()=>{
  const natal=natalFor()
  natal.palaces[4].major.push(natal.palaces[0].major.shift())
  const result=readFlights(natal,'申')
  assert.equal(result.status,'部分可用')
  assert.deepEqual(result.facts.flights.map(f=>f.mutagen),['禄','权','忌'])
  assert.deepEqual(result.findings.map(f=>f.factIds.map(id=>id.split('.').reduce((v,k)=>v[k],result.facts).star)),
    [['廉贞'],['破军'],['太阳']])
})

test('对宫序号与地支互相矛盾时不显示相应落点',t=>{
  const natal=natalFor(), astro=astroFor(natal)
  const {opposite}=astro.surroundedPalaces(6)
  t.mock.method(astro,'surroundedPalaces',()=>({opposite:{...opposite,earthlyBranch:'午'}}))
  const result=readFlights(natal,'申')
  assert.equal(result.status,'部分可用')
  assert.deepEqual(result.facts.flights.map(f=>f.mutagen),['禄','权','忌'])
})
