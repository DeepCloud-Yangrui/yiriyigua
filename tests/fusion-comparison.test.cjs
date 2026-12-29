const test = require('node:test')
const assert = require('node:assert/strict')
const {chartFor} = require('../chart')
const {makeContext} = require('../context')
const {dayStatus,resolveTarget} = require('../schedule')
const {getRulePack,fusionVersions} = require('../rule-versions')
const {collect} = require('../fusion')
const {climate} = require('../sources')
const {stepSpec,rankPool,buildPool} = require('../mapping')
const {deriveFusion,replay} = require('../replay')
const legacy = require('./fixtures/fusion-1.json')

const now=Date.parse('2026-12-29T00:00:00Z')
const target='2025-11-01'
const birth=(date,time='12:00')=>({date,time,gender:'女'})
const values=rows=>rows.map(row=>row.value)
const sorted=rows=>values(rows).sort((a,b)=>a-b)
const numbered=steps=>steps.map(step=>step.ordinal)
const ctx=(chart,version,options={},date=target)=>makeContext(chart,date,
  {version,time:'12:00',policy:'combined',casting:'time',...options},now)

// 1.1 先数原条天干，再查扶抑。并用即使映射到同一五行也不能作单一首用。
function reference(facts) {
  const {dayStem,monthBranch}=facts.natal
  const entry=climate(dayStem,monthBranch)
  const agree=entry.favor.filter(e=>facts.schools.balance.favor.includes(e))
  const kind=!entry.stems?'分用':!agree.length?'全部相反':agree.length===entry.favor.length?'全部同向':'部分相反'
  return {kind,preferred:entry.stems.length===1?agree:[]}
}

function verifySteps(result,base,label) {
  const {version,readings,steps,gua}=result
  const {policy,offset}=readings.ctx
  assert.equal(steps.length,7,label)
  assert.deepEqual(gua,base.meihua.facts.gua,label)
  assert.deepEqual(result.front,sorted(steps.slice(0,5)),label)
  assert.deepEqual(result.back,sorted(steps.slice(5)),label)
  assert.deepEqual(values(replay(readings.ctx,readings,steps).steps),values(steps),label)
  const pref=readings.climatePreference
  for (const path of pref?.factIds??[])
    assert.notEqual(path.split('.').reduce((o,k)=>o?.[k],readings),undefined,label+' '+path)
  for (const id of pref?.sourceIds??[])
    assert.ok(require('../catalog').lookupSource(id),label+' '+id)
  if (version==='fusion-1.1') assert.deepEqual(pref.preferredElements,reference(base.bazi.facts).preferred,label)
  const pools={front:buildPool('front'),back:buildPool('back')}
  for (const [i,s] of steps.entries()) {
    const at=label+' 第 '+(i+1)+' 步'
    const spec=stepSpec(gua,i+1), zone=spec.zone
    // 用 1.0 的三术意见重排本版的剩余池。前一步移除值可能不同，不可沿用旧版剩余池。
    const ranked=rankPool(pools[zone],spec,base,policy)
    const byValue=new Map(ranked.map(row=>[row.value,row]))
    const first=ranked.find(row=>row.eligible)
    const top=ranked.filter(row=>row.eligible && row.keys.every((k,j)=>k===first.keys[j]))
    const original=values(top)
    let group=original
    const position=list=>1+((gua.line-1+spec.local-1+offset)%list.length)
    if (version===legacy.version) {
      assert.equal('refinement' in s,false,at)
    } else {
      const f=s.refinement
      const eligible=new Set(top.map(row=>row.element)).size>1 &&
        top.every(row=>!row.decision.conflicts.length && row.decision.directions.bazi==='支持')
      const kept=values(top.filter(row=>pref.preferredElements.includes(row.element)))
      const complete=pref.preferredElements.every(e=>top.some(row=>row.element===e))
      if (eligible && complete && kept.length && kept.length<original.length) group=kept
      assert.deepEqual(f.originalOrder,values(ranked),at)
      assert.deepEqual(f.originalGroup,original,at)
      assert.deepEqual(f.finalGroup,group,at)
      assert.equal(f.changed,group.length!==original.length,at)
      assert.equal(f.originalIndex,position(original),at)
      assert.equal(f.originalValue,original[position(original)-1],at)
      assert.equal(f.valueChanged,s.value!==f.originalValue,at)
      assert.equal(f.revision,getRulePack(version).revision,at)
      assert.ok(f.reasonCode && f.reason && f.factIds.length && f.sourceIds.length,at)
    }
    assert.deepEqual([s.ordinal,s.step,s.line,s.offset],[i+1,spec.local,gua.line,offset],at)
    assert.deepEqual(s.group,group,at)
    assert.equal(s.index,position(group),at)
    assert.equal(s.value,group[s.index-1],at)
    const order=[...group,...values(ranked).filter(n=>!group.includes(n))]
    assert.deepEqual(s.remaining,order,at)
    assert.deepEqual(values(s.ranked),order,at)
    for (const row of s.ranked) {
      const before=byValue.get(row.value)
      assert.deepEqual(row.keys,before.keys,at)
      assert.equal(row.decision.category,before.decision.category,at)
      assert.deepEqual(row.decision.directions,before.decision.directions,at)
      assert.deepEqual(row.decision.conflicts,before.decision.conflicts,at)
      assert.equal(Boolean(row.skipReason),row.value!==s.value,at)
    }
    pools[zone]=pools[zone].filter(row=>row.value!==s.value)
  }
}

// 当步反事实只在本步同一个池内计算。跨版差异必须取两条真实轨迹。
function compare(previous,current) {
  const group=numbered(current.steps.filter(s=>s.refinement.changed))
  const direct=numbered(current.steps.filter(s=>s.value!==s.refinement.originalValue))
  const cross=[],carried=[]
  for (const [i,s] of current.steps.entries()) {
    const prior=previous.steps[i]
    if (s.value===prior.value) continue
    cross.push(s.ordinal)
    if (!direct.includes(s.ordinal) && !prior.refinement?.valueChanged) {
      assert.notDeepEqual(new Set(prior.remaining),new Set(s.remaining),'两版同池都未改变取值，不能出现跨版差异')
      carried.push(s.ordinal)
    }
  }
  const i=cross.length?cross[0]-1:null
  const first=i===null?null:[i+1,previous.steps[i].value,current.steps[i].value]
  const zones=['front','back'].filter(zone=>previous[zone].join()!==current[zone].join())
  return {group,direct,cross,carried,first,zones}
}

function report(t,version,rows) {
  assert.equal(rows.length,120)
  const active=rows.filter(row=>!row.pause)
  const count=key=>active.reduce((n,row)=>n+row[key].length,0)
  const summary={可运行:active.length,暂停:rows.length-active.length,步数:active.length*7,
    组变:count('group'),同池取值变:count('direct'),跨版取值变:count('cross'),仅连带:count('carried'),
    首次差异盘数:active.filter(row=>row.first).length,分区集合变化盘数:active.filter(row=>row.zones.length).length}
  t.diagnostic(version+' '+JSON.stringify(summary))
  if (version!=='fusion-1.1') {
    const counts={}
    for (const {status} of rows) {
      assert.ok(['已有','受制','部分具备','待补','未定'].includes(status),version+' '+status)
      counts[status]=(counts[status]??0)+1
    }
    t.diagnostic(version+' 120 盘原局需求 '+JSON.stringify(counts))
  }
  // 按日干月支复核所有固定样本，不输出命盘、原始外应或报数。
  if (process.env.FOLK_COMPARISON==='1') for (const row of rows) t.diagnostic(version+' '+JSON.stringify(row))
  if (version==='fusion-1.1') {
    assert.deepEqual(rows.filter(row=>row.pause).map(row=>row.key),
      ['戊子','甲寅','甲卯','壬辰','壬午','壬申','甲亥','甲子'])
    assert.deepEqual(['全部同向','全部相反','部分相反','分用'].map(kind=>active.filter(row=>row.kind===kind).length),
      [48,53,5,6])
    assert.deepEqual(summary,{可运行:112,暂停:8,步数:784,组变:19,同池取值变:19,跨版取值变:19,仅连带:0,
      首次差异盘数:11,分区集合变化盘数:11})
    const first=active.find(row=>row.first)
    assert.deepEqual([first.key,first.first],['癸寅',[3,14,4]])
    assert.deepEqual(active.find(row=>row.key==='己巳').cross,[7])
  }
}

test('120 盘各版从头推演，逐盘保留暂停原因、首次差异和前后区变化',t=>{
  assert.deepEqual(fusionVersions.slice(0,2),[legacy.version,'fusion-1.1'])
  const tables=new Map(fusionVersions.slice(1).map(version=>[version,[]]))
  const seen=new Set()
  for (let day=1;day<=366;day++) {
    const date=new Date(Date.UTC(2000,0,day)).toISOString().slice(0,10)
    const chart=chartFor(birth(date),'clock',now)
    const key=chart.pillars[2][0]+chart.pillars[1][1]
    if (seen.has(key)) continue
    seen.add(key)
    const input=ctx(chart,legacy.version), base=collect(input)
    const facts=base.bazi.facts
    assert.equal(facts.schools.seasonal.sourceId,'qtbj.'+key)
    if (base.missing.length) {
      assert.deepEqual(base.missing,['bazi'],key)
      assert.equal(facts.strength,'相当',key)
      assert.throws(()=>deriveFusion(input),/资料|不足|暂停/,key)
      for (const [version,rows] of tables) {
        const next=ctx(chart,version), r=collect(next)
        assert.deepEqual(r.missing,base.missing,key)
        const pause=r.bazi.facts.schools.balance.reason
        assert.match(pause,/相当/,key)
        assert.throws(()=>deriveFusion(next),/资料|不足|暂停/,key)
        rows.push({key,pause,status:r.climateNeed?.status})
      }
      continue
    }
    let previous=deriveFusion(input)
    verifySteps(previous,base,key+' '+legacy.version)
    for (const [version,rows] of tables) {
      const current=deriveFusion(ctx(chart,version))
      assert.equal(current.version,version,key)
      verifySteps(current,base,key+' '+version)
      const diff=compare(previous,current)
      const reason=diff.first?current.steps[diff.first[0]-1].refinement.reasonCode:null
      rows.push({key,kind:reference(facts).kind,...diff,reason,status:current.readings.climateNeed?.status})
      previous=current
    }
  }
  assert.equal(seen.size,120)
  for (const [version,rows] of tables) report(t,version,rows)
})

test('A–E 取出顺序与分区升序分别核验，前区和后区各自保留 04 的依据',()=>{
  const cases=[...legacy.cases,
    {birth:birth('2000-02-05'),target,values:[19,29,14,31,24,9,1],next:[19,29,4,31,34,9,4]},
    {birth:birth('2000-08-01','04:00'),target:'2025-11-15',values:[27,2,17,7,12,1,8],next:[27,2,17,7,12,11,1]}]
  for (const [i,item] of cases.entries()) {
    const chart=chartFor({...item.birth,gender:'女'},'clock',now)
    const old=deriveFusion(ctx(chart,legacy.version,{},item.target))
    const current=deriveFusion(ctx(chart,'fusion-1.1',{},item.target))
    assert.deepEqual(values(old.steps),item.values)
    assert.deepEqual(values(current.steps),item.next??item.values)
    verifySteps(current,old.readings,'ABCDE'[i])
    if (i===3) {
      const fours=current.steps.filter(s=>s.value===4)
      assert.deepEqual(fours.map(s=>[s.zone,s.ordinal]),[['前区',3],['后区',7]])
      assert.notEqual(fours[0].id,fours[1].id)
    }
  }
})

test('四种主术与三种日期入口交叉核对，时间法可偏移，报数同卦同爻不可换记录',()=>{
  const chart=chartFor(birth('2000-02-05'),'clock',now)
  const dates=[
    ['daily',resolveTarget(dayStatus(Date.parse('2025-11-01T04:00Z')),'daily')],
    ['next',resolveTarget(dayStatus(Date.parse('2025-10-31T04:00Z')),'next')],
    ['custom',resolveTarget(null,'custom',target)]
  ]
  const external={enabled:true,value:9999}
  for (const version of fusionVersions) for (const policy of ['combined','meihua','bazi','ziwei']) {
    const numbers={casting:'numbers',report:[8,16]}
    assert.throws(()=>ctx(chart,version,{policy,...numbers,external}),/报数.*偏移/)
    for (const options of [{},{external},numbers]) {
      const results=dates.map(([dateMode,date])=>{
        const input=ctx(chart,version,{policy,dateMode,...options},date)
        assert.deepEqual([input.date,input.dateMode],[target,dateMode])
        const r=deriveFusion(input)
        assert.equal(r.policy,policy)
        assert.ok(r.steps.every(s=>s.offset===(options.external?.value??0) && s.decision.policy===policy))
        return r
      })
      const [first,...others]=results
      for (const other of others) {
        for (const system of ['meihua','bazi','ziwei'])
          assert.deepEqual(other.readings[system].facts,first.readings[system].facts)
        assert.deepEqual(other.steps,first.steps)
      }
      if (options.casting==='numbers') {
        const other=deriveFusion(ctx(chart,version,{policy,...numbers,report:[32,16],dateMode:'daily'}))
        assert.deepEqual([other.gua.name,other.gua.line],[first.gua.name,first.gua.line])
        assert.throws(()=>replay(other.readings.ctx,other.readings,first.steps),error=>error.step===1)
      }
    }
  }
})

test('D 偏移 1 第四步仅连带变化，偏移 3 第三步缩组不改值，均从实际移除后的池重算',()=>{
  const chart=chartFor(birth('2000-02-05'),'clock',now)
  const compareAt=value=>{
    const run=version=>deriveFusion(ctx(chart,version,{external:{enabled:true,value}}))
    const old=run(legacy.version), current=run('fusion-1.1')
    verifySteps(current,old.readings,'D 偏移 '+value)
    return compare(old,current)
  }
  assert.deepEqual(compareAt(1),{group:[3,5,7],direct:[3,5,7],cross:[3,4,5,7],carried:[4],
    first:[3,16,9],zones:['front','back']})
  assert.deepEqual(compareAt(3),{group:[3,5,7],direct:[5,7],cross:[5,7],carried:[],
    first:[5,1,19],zones:['front','back']})
})
