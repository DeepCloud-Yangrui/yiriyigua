'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {makeContext}=require('../context')
const {buildBazi}=require('../bazi')
const {getRulePack}=require('../rule-versions')
const {climatePreference}=require('../climate-choice')
const {collect,opinions,resolveOpinions,crossLinks}=require('../fusion')
const {deriveFusion,replay,takeStep}=require('../replay')
const fixture=require('./fixtures/fusion-2.0.json')
const {dates}=fixture, version='fusion-2.1'
const now=Date.UTC(2026,11,29)
const input=([date,time],options={})=>makeContext({date,time,gender:'女'},'2025-11-01',{version,...options},now)

test('2.1 同组 02、04、07、09 无优先取 09，唯一火取 07，格局限制或当期同干响应后仍取 09',()=>{
  const {resolveBazi}=require('../bazi-verdict')
  const pack=getRulePack(version), ctx=input(dates[0])
  const readings=collect(ctx)
  const pool=fixture.group.map(value=>({zone:'front',value,element:[2,7].includes(value)?'火':'金',
    eligible:true,keys:[0,0,0,0],decision:{category:'一致支持',directions:{bazi:'支持'},conflicts:[]}}))
  const base={...readings.bazi.facts,strength:'偏弱',special:null,
    schools:{balance:{active:true,favor:['火','金'],avoid:['土','水','木'],reason:'合成扶抑'}}}
  function run({last='壬申',paused=false,unknown=false}={}) {
    // 只控制需求和扶抑，不将这组条件当作真实乙申条文。
    const natal=buildBazi({pillars:['庚辰','甲申','乙亥',last]})
    const need={revision:'conditions-2',required:['庚','丙'],status:unknown?'未定':'待补',pending:['丙'],
      preferredElements:['火'],sourceIds:['qtbj.乙申'],factIds:['bazi.facts.natal.monthBranch'],
      items:[{stem:'庚',element:'金',status:'已有',test:'visible-rooted',effectiveStem:'庚',
        evidence:{hidden:last==='壬申'?[{index:1},{index:3}]:[{index:1}]}},
        {stem:'丙',element:'火',status:'待补'}],reason:'合成共同条件'}
    const layers=base.layers.map(l=>paused && ['year','month'].includes(l?.key)?
      {...l,stem:'丙',pillar:'丙午'}:l)
    const facts={...base,natal,layers}
    const baziVerdict=resolveBazi(facts,need,layers,pack)
    const p=climatePreference({ctx,bazi:{facts},climateNeed:need,baziVerdict},pack)
    const step=takeStep(pool,{zone:'front',index:1,local:1},fixture.line,0,p)
    assert.equal(step.refinement.originalValue,fixture.ordinary)
    assert.deepEqual(step.refinement.originalGroup,fixture.group)
    return step
  }
  assert.equal(run({unknown:true}).value,fixture.ordinary)
  const preferred=run()
  assert.equal(preferred.value,fixture.fire)
  assert.deepEqual(preferred.group,[2,7])
  assert.equal(preferred.refinement.prioritySource,'climate')
  assert.equal(run({last:'乙丑'}).value,fixture.constrained)
  assert.equal(run({paused:true}).value,fixture.responded)
})

test('2.1 每个五行只有一个八字方向，跨版或复制的裁决包不接受',()=>{
  const {resolveBazi}=require('../bazi-verdict')
  const pack=getRulePack(version)
  for(const date of dates){
    const r=collect(input(date)),v=r.baziVerdict
    assert.equal(v.version,version)
    assert.equal(v.revision,'verdict-2')
    assert.equal(r.climateNeed.revision,'conditions-2')
    const facts=r.bazi.facts
    for(const p of [{...pack},getRulePack('fusion-2.0')])
      assert.throws(()=>resolveBazi(facts,r.climateNeed,facts.layers,p),/修订/)
    assert.throws(()=>climatePreference({...r,baziVerdict:{...v,version:'fusion-2.0'}},pack),/修订/)
    for(const e of '木火土金水'){
      const rows=opinions(r,'front',1,e)
      assert.deepEqual(rows.filter(o=>o.usage==='参与计算' && o.system==='bazi').map(o=>o.direction),[v.directions[e]])
      for(const policy of ['combined','meihua','bazi','ziwei'])
        assert.deepEqual(resolveOpinions([...rows,...rows].reverse(),policy).directions,resolveOpinions(rows,policy).directions)
    }
    if(['未定','部分具备','受制'].includes(r.climateNeed.status)) assert.equal(v.prioritySource,null)
  }
})
