const test = require('node:test')
const assert = require('node:assert/strict')
const {targetTime} = require('../context')
const {castTime,deriveGua,readMeihua} = require('../meihua')
const noon=targetTime('2025-11-01')

test('本克变生，兑金为体，离火克体，九四变为艮土生体',()=>{
  const g=castTime(noon), before=structuredClone(g)
  const {facts,findings,warnings,status}=readMeihua(g,noon)
  assert.deepEqual(g,before)
  assert.equal(status,'完整')
  assert.deepEqual(warnings,[])
  assert.deepEqual([facts.gua.name,g.mutual.name,g.changed],['火泽睽','水火既济','山泽损'])
  const {original,changed}=facts.relations
  assert.deepEqual([g.body,g.bodyElement,original.trigram,original.element,original.relation,original.direction],
    [2,'金',3,'火','用克体','制约'])
  assert.deepEqual([changed.trigram,changed.element,changed.relation,changed.direction],[7,'土','变用生体','支持'])
  const entry=facts.lineEntry
  assert.deepEqual([g.line,g.lineNature,entry.title,entry.id],[4,'阳','九四','zhouyi-火泽睽-4'])
  assert.match(entry.quote,/睽孤/)
  assert.ok(entry.meaning && entry.source)
  assert.ok(findings.some(f=>f.sourceId===entry.id))
  assert.equal(new Set(findings.map(f=>f.id)).size,findings.length)
  for(const f of findings){
    assert.ok(f.system==='meihua' && f.id && f.layer && f.subject && f.ruleId && f.sourceId && f.relation)
    assert.ok(['支持','制约','中性','无法判断'].includes(f.direction))
    assert.equal(f.usage,'仅作解读')
    assert.ok(f.factIds.length)
    for(const id of f.factIds) assert.notEqual(id.split('.').reduce((data,key)=>data?.[key],facts),undefined,id)
  }
})

test('互卦上下方向不同，下互克体，体生上互，均按本卦原体判读',()=>{
  const {facts,findings}=readMeihua(castTime(noon),noon)
  const {lower,upper}=facts.relations
  assert.deepEqual([lower.label,lower.trigram,lower.element,lower.relation,lower.direction],['下互',3,'火','下互克体','制约'])
  assert.deepEqual([upper.label,upper.trigram,upper.element,upper.relation,upper.direction],['上互',6,'水','体生上互','中性'])
  for(const item of [lower,upper]){
    assert.ok(item.factIds.includes('gua.body'))
    assert.ok(findings.includes(item))
  }
  assert.ok(lower.factIds.includes('gua.mutual.lower'))
  assert.ok(upper.factIds.includes('gua.mutual.upper'))
})

test('跨节气卦气变化，立春前后同一时辰同一卦，月支由丑换寅',()=>{
  const before=targetTime('2024-02-04','16:20'), after=targetTime('2024-02-04','16:30')
  const a=castTime(before), b=castTime(after)
  assert.deepEqual([a.name,a.line,b.name,b.line],['天泽履',2,'天泽履',2])
  const old=readMeihua(a,before).facts.season, next=readMeihua(b,after).facts.season
  assert.deepEqual([old.branch,old.element,old.body,old.use],['丑','土','受生','受生'])
  assert.deepEqual([next.branch,next.element,next.body,next.use],['寅','木','克时令','克时令'])
})

test('十二月支与体用分别比较，卦气不生成倍率',()=>{
  const gua=deriveGua(3,2,4)
  const body={金:'得令',土:'受生',火:'受制',水:'生时令',木:'克时令'}
  const use={火:'得令',木:'受生',水:'受制',土:'生时令',金:'克时令'}
  for(let i=0;i<12;i++){
    const ctx=targetTime('2025-'+String(i+1).padStart(2,'0')+'-15')
    const {facts,findings}=readMeihua(gua,ctx)
    const s=facts.season, branch='丑寅卯辰巳午未申酉戌亥子'[i], element='土木木土火火土金金土水水'[i]
    assert.deepEqual([s.branch,s.element,s.body,s.use],[branch,element,body[element],use[element]])
    assert.ok(findings.some(f=>f.factIds.includes('season.branch') && f.factIds.includes('gua.body')))
    assert.ok(findings.some(f=>f.factIds.includes('season.branch') && f.factIds.includes('gua.use')))
    assert.ok(!findings.some(f=>'multiplier' in f || 'weight' in f))
  }
})

test('固定午时的二十四种组合，原文索引必须同时对应卦名、爻位与阴阳',()=>{
  const keys=new Set()
  for(let d=1;d<=30;d++){
    const ctx=targetTime('2025-11-'+String(d).padStart(2,'0'))
    const g=castTime(ctx), r=readMeihua(g,ctx), entry=r.facts.lineEntry
    assert.equal(r.status,'完整',g.name+g.lineName)
    assert.equal(entry.title,g.lineName)
    assert.equal(entry.id,'zhouyi-'+g.name+'-'+g.line)
    assert.ok(entry.quote && entry.meaning)
    keys.add(entry.id)
  }
  assert.equal(keys.size,24)
})

test('缺少爻辞保留完整卦图、体用和月令，不把未知当作中性',t=>{
  t.mock.method(require('../sources'),'lineEntry',()=>null)
  const ctx=targetTime('2025-11-01','23:00'), g=castTime(ctx)
  const r=readMeihua(g,ctx)
  assert.equal(r.status,'部分可用')
  assert.equal(r.facts.lineEntry,null)
  assert.match(r.warnings.join(''),/爻辞/)
  assert.deepEqual(r.facts.gua,g)
  assert.equal(r.facts.season.branch,'戌')
  assert.equal(r.facts.relations.original.relation,g.relation)
  assert.ok(r.findings.some(f=>f.direction==='无法判断'))
})

test('陈旧时刻、缺卦或六爻被改写时停用解读',()=>{
  const g=castTime(noon)
  for(const [input,ctx] of [[g,targetTime(noon.date,'14:00')],[g,targetTime('2025-11-30')],
    [null,noon],[{...g,bits:g.after},noon],[g,{...noon,index:0}]]){
    const r=readMeihua(input,ctx)
    assert.equal(r.status,'不可用')
    assert.ok(r.warnings.length)
    assert.deepEqual(r.findings,[])
    assert.deepEqual(r.facts,{})
  }
})
