const test = require('node:test')
const assert = require('node:assert/strict')
const {resolveOpinions,collect,opinions,crossLinks} = require('../fusion')
const {makeContext} = require('../context')
const sample = require('./fixtures/classic-1.json')

function finding(system,direction,originId=system+'.base') {
  return {id:originId,originId,system,layer:'本命',subject:'火',relation:'同一候选',
    direction,usage:'参与计算',factIds:['ctx.date',originId+'.element'],
    ruleId:system+'.rule',sourceId:system+'.source',reason:'候选火为'+direction}
}

test('重复引用不加票，归并后仍能追溯十份副本和原件',()=>{
  const original=finding('meihua','支持')
  const copies=Array.from({length:10},(_,i)=>({...original,id:'copy.'+i}))
  const quoted={...original,id:'quote',system:'bazi',ruleId:'bazi.quote'}
  const rows=[...copies,quoted,original]
  const decision=resolveOpinions(rows,'bazi')
  assert.equal(decision.category,'单方支持')
  assert.deepEqual(decision.directions,{meihua:'支持',bazi:'无法判断',ziwei:'无法判断'})
  assert.equal(decision.groups.length,1)
  assert.equal(decision.groups[0].representative,original)
  assert.equal(decision.groups[0].records.length,12)
  assert.equal(decision.bySystem.meihua.length,11)
  assert.deepEqual(decision.bySystem.bazi,[quoted])
  assert.equal(decision.ignored.length,11)
  assert.ok(decision.ignored.every(i=>i.finding!==original && /同源|重复/.test(i.reason)))
  assert.deepEqual(resolveOpinions(rows.toReversed(),'bazi'),decision)
})

test('同一原始事实和推导规则只算一次，日期相同或五行相同不合并独立来源',()=>{
  const first=finding('ziwei','支持','ziwei.star1')
  const repeated={...first,id:'another',originId:'another',factIds:first.factIds.toReversed()}
  const other=finding('ziwei','支持','ziwei.star2')
  const single=resolveOpinions([first,repeated,other])
  assert.equal(single.groups.length,2)
  assert.equal(single.category,'单方支持')
  const withBazi=resolveOpinions([first,other,finding('bazi','支持')])
  assert.equal(withBazi.groups.length,3)
  assert.equal(withBazi.category,'一致支持')
  // 第三条在另一张卡片上转述第二条，仍可沿原始事实路径追溯到第一条。
  const quote={...repeated,system:'bazi',id:'copied',ruleId:'bazi.quote'}
  const linked=resolveOpinions([quote,first,repeated])
  assert.equal(linked.groups.length,1)
  assert.equal(linked.category,'单方支持')
})

test('两支持一制约仍显示冲突，主术改变展示顺序，不能覆盖相反意见',()=>{
  const rows=[finding('meihua','制约'),finding('bazi','支持'),finding('ziwei','支持')]
  const before=structuredClone(rows)
  for (const policy of ['combined','bazi','ziwei','meihua']) {
    const result=resolveOpinions(rows,policy)
    assert.equal(result.category,'存在冲突')
    assert.deepEqual(result.directions,{meihua:'制约',bazi:'支持',ziwei:'支持'})
    assert.equal(result.order[0],policy==='combined'?'meihua':policy)
    assert.ok(result.reason && !result.conflicts.includes(result.reason))
    for (const name of ['梅花','八字','紫微']) assert.ok(result.conflicts.join('').includes(name))
    assert.deepEqual(resolveOpinions(rows.toReversed(),policy),result)
  }
  assert.deepEqual(rows,before)
  assert.deepEqual(resolveOpinions(rows),resolveOpinions(rows,'combined'))
  assert.throws(()=>resolveOpinions(rows,'unknown'),/主术|模式/)
})

test('纸面走查从冲突转为单方支持，再转为一致支持',()=>{
  const fire=(m,z)=>resolveOpinions([finding('meihua',m),finding('bazi','支持'),finding('ziwei',z)])
  assert.equal(fire('制约','中性').category,'存在冲突')
  assert.equal(fire('中性','中性').category,'单方支持')
  assert.equal(fire('中性','支持').category,'一致支持')
})

test('紫微同见化禄和化忌保留内部冲突，权科中性与未知星曜都不能消解它',()=>{
  const rows=['支持','制约','中性','无法判断'].map((d,i)=>finding('ziwei',d,'ziwei.'+i))
  const conflict=resolveOpinions(rows)
  assert.equal(conflict.category,'存在冲突')
  assert.equal(conflict.directions.ziwei,'内部冲突')
  assert.match(conflict.conflicts.join(''),/紫微.*内部/)
  const partial=resolveOpinions(rows.slice(1))
  assert.equal(partial.category,'仅有制约')
  assert.equal(partial.directions.ziwei,'制约')
  assert.deepEqual(partial.conflicts,[])
})

test('缺失不等于中性，跨术解释与其他流派不投票，保留缺项及其原因',()=>{
  const unknown=finding('ziwei','无法判断')
  const reading={...finding('bazi','支持'),usage:'仅作解读'}
  const missing=resolveOpinions([unknown,reading])
  assert.equal(missing.category,'资料不足')
  assert.equal(resolveOpinions([]).category,'资料不足')
  assert.deepEqual(missing.directions,{meihua:'无法判断',bazi:'无法判断',ziwei:'无法判断'})
  assert.equal(missing.groups.length,0)
  assert.match(missing.ignored.find(i=>i.finding===reading).reason,/解读/)
  assert.match(missing.ignored.find(i=>i.finding===unknown).reason,/无法判断/)
  assert.equal(resolveOpinions([unknown,reading,finding('meihua','中性')]).category,'全部中性')
})

test('样例 A 前区离火克兑金、艮土生兑金，旧扶抑喜火忌土，各自保留分歧',()=>{
  const ctx=makeContext(sample.birth,sample.date,{},Date.parse('2026-12-23T00:00:00Z'))
  const readings=collect(ctx)
  const {comparison}=readings.bazi.facts
  assert.ok(comparison.useful.includes('火') && comparison.avoid.includes('土'))
  const forElement=e=>resolveOpinions([...opinions(readings,'front',1,e),...crossLinks(readings)])
  const fire=forElement('火'), earth=forElement('土')
  assert.deepEqual(fire.directions,{meihua:'制约',bazi:'支持',ziwei:'支持'})
  assert.deepEqual(earth.directions,{meihua:'支持',bazi:'制约',ziwei:'无法判断'})
  assert.equal(fire.category,'存在冲突')
  assert.equal(earth.category,'存在冲突')
  assert.equal(forElement('金').directions.ziwei,'中性')
  const partial=resolveOpinions(opinions({...readings,ziwei:null},'front',1,'火'))
  assert.deepEqual(partial.directions,{meihua:'制约',bazi:'支持',ziwei:'无法判断'})
  assert.equal(partial.category,'存在冲突')
})

test('不能将不同候选五行当成对同一问题的意见',()=>{
  const first=finding('meihua','支持')
  const second={...finding('bazi','制约'),subject:'金'}
  assert.throws(()=>resolveOpinions([first,second]),/候选|五行/)
  assert.equal(resolveOpinions([first,{...second,usage:'仅作解读'}]).category,'单方支持')
})

test('fusion-1.1 A、B、C 八字分歧不改变类别，原有跨术冲突仍然生效',()=>{
  const {cases}=require('./fixtures/fusion-1.json')
  const expected=[['水','仅有制约','中性'],['金','仅有制约','无法判断'],['水','存在冲突','支持']]
  for (const [i,{birth,target}] of cases.entries()) {
    const [element,category,ziwei]=expected[i]
    const input=makeContext({...birth,gender:'女'},target,{version:'fusion-1.1'},Date.UTC(2026,11,29))
    const r=collect(input)
    assert.deepEqual(r.climatePreference.disagreements.map(d=>d.element),[element])
    const rows=opinions(r,'front',1,element)
    const links=crossLinks(r)
    const seasonal=rows.find(f=>f.sourceIds?.includes(r.bazi.facts.schools.seasonal.sourceId))
    for (const policy of ['combined','bazi']) {
      const decision=resolveOpinions([...links,...rows],policy)
      assert.equal(decision.category,category)
      assert.deepEqual(decision.directions,{meihua:'中性',bazi:'制约',ziwei})
      assert.equal(decision.conflicts.length,i===2?1:0)
      if (i===2) assert.match(decision.conflicts[0],/紫微.*支持.*八字.*制约/)
      for (const record of [seasonal,...links]) {
        assert.ok(decision.ignored.some(i=>i.finding===record && /解读/.test(i.reason)))
      }
    }
  }
})

test('fusion-1.1 同向首用重复展示和跨术转述不增加支持票，倒序输入结论相同',()=>{
  const birth={date:'2000-02-05',time:'12:00',gender:'女'}
  const r=collect(makeContext(birth,'2025-11-01',{version:'fusion-1.1'},Date.UTC(2026,11,29)))
  assert.deepEqual(r.climatePreference.preferredElements,['金'])
  const rows=opinions(r,'front',1,'金')
  const original=rows.find(f=>f.system==='bazi' && f.usage==='参与计算')
  const repeated={...original,id:'copy',originId:'repeated',factIds:original.factIds.toReversed()}
  const quote={...repeated,id:'quote',system:'meihua',ruleId:'meihua.quote'}
  const all=[...rows,...crossLinks(r),repeated,quote]
  const before=resolveOpinions(rows)
  assert.equal(before.category,'单方支持')
  for (const policy of ['combined','bazi']) {
    const after=resolveOpinions(all,policy)
    assert.deepEqual(after,resolveOpinions(all.toReversed(),policy))
    assert.deepEqual(after.directions,before.directions)
    assert.equal(after.category,before.category)
    assert.equal(after.groups.length,before.groups.length)
    assert.equal(after.groups.filter(g=>g.representative.direction==='支持').length,1)
    for (const row of [repeated,quote])
      assert.ok(after.ignored.some(i=>i.finding===row && /同源/.test(i.reason)))
  }
})
