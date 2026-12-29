'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {birth,date,contrastC} = require('./fixtures/core-2.1.json')
const {makeContext} = require('../context')
const {deriveGua} = require('../meihua')
const {collect,opinions,crossLinks} = require('../fusion')
const {readFlights} = require('../ziwei-flies')
const {derive} = require('../numbers')
const {referenceTables} = require('../mapping')
const {climate,lineEntry} = require('../sources')
const {lookupSource,forRule,listSources,stats} = require('../catalog')

const now=Date.parse('2026-12-29T00:00:00Z')
const context=(input=birth,target=date)=>makeContext(input,target,{version:'fusion-1'},now)

test('有规则无出处时能指出缺口。每条记录有复核状态、具体位置和双向索引',()=>{
  const rows=listSources(), ids=new Set(), rules=new Set(), files=new Map()
  for (const entry of rows) {
    const {id,ruleIds,review,quote,usedAt}=entry
    for (const key of ['id','kind','book','chapter','locator','title','location','version','meaning','license','usedAt'])
      assert.ok(typeof entry[key]==='string' && entry[key].trim(),id+' '+key)
    assert.ok(['已核对','软件约定','未收录'].includes(review),id)
    assert.equal(typeof quote,'string',id)
    if (review!=='已核对') assert.equal(quote,'',id)
    assert.doesNotMatch(JSON.stringify(entry),/https?:\/\//i)
    assert.ok(!ids.has(id),id)
    ids.add(id)
    assert.equal(lookupSource(id),entry)
    assert.ok(Object.isFrozen(entry) && Object.isFrozen(ruleIds))
    assert.ok(ruleIds.length && new Set(ruleIds).size===ruleIds.length,id)
    for (const rule of ruleIds) {
      assert.ok(typeof rule==='string' && rule.trim(),id)
      rules.add(rule)
      assert.ok(forRule(rule).includes(entry),rule+' → '+id)
    }
    const [file,symbol]=usedAt.split('#')
    assert.match(file,/^[\w-]+\.js$/)
    assert.match(symbol,/^[A-Za-z]\w*$/)
    if (!files.has(file)) files.set(file,readFileSync(join(__dirname,'..',file),'utf8'))
    assert.match(files.get(file),new RegExp('\\b(?:function|const) '+symbol+'\\b'),usedAt)
  }
  for (const rule of rules)
    assert.deepEqual(forRule(rule),rows.filter(row=>row.ruleIds.includes(rule)),rule)
  const count=status=>rows.filter(e=>e.review===status).length
  assert.deepEqual(stats(),{total:rows.length,reviewed:count('已核对'),software:count('软件约定'),
    missing:count('未收录'),rules:rules.size})
  const historical=rows.slice(0,570)
  assert.equal(historical.filter(e=>e.review==='已核对').length,526)
  assert.equal(historical.filter(e=>e.review==='软件约定').length,44)
  const oldRules=new Set(historical.flatMap(e=>e.ruleIds).filter(id=>!id.startsWith('climate-')))
  assert.equal(oldRules.size,62)
  assert.equal(stats().missing,0)
  for (const version of require('../rule-versions').fusionVersions.slice(1)) {
    const linked=forRule(version)
    assert.ok(linked.includes(lookupSource(version)))
    assert.ok(linked.every(e=>e.review==='软件约定'))
    for (const entry of rows.filter(e=>e.version===version)) assert.ok(linked.includes(entry))
  }
  assert.equal(forRule('climate-choice').filter(e=>e.id.startsWith('qtbj.')).length,120)
  assert.ok(forRule('climate-choice').includes(lookupSource('bazi.balance')))
  assert.ok(Object.isFrozen(rows) && Object.isFrozen(stats()) && Object.isFrozen(forRule('meihua.line')))
  for (const version of ['classic-1','core-2.1','fusion-1']) {
    const linked=forRule(version)
    for (const source of rows.filter(e=>e.version===version)) assert.ok(linked.includes(source),source.id)
  }
  assert.equal(lookupSource('bazi.seasonal').review,'软件约定')
  for (const key of [null,'','__proto__','toString','missing']) {
    assert.equal(lookupSource(key),null)
    assert.deepEqual(forRule(key),[])
  }
})

test('A、B、C 的三术、跨术、宫干飞化和三个版本七步可反查到每个来源',()=>{
  const source=id=>assert.ok(lookupSource(id),'未登记出处 '+id)
  function check(row) {
    const {ruleId,sourceId,sourceIds=[],rankRuleId}=row
    source(sourceId)
    for (const id of sourceIds) {
      source(id)
      assert.ok(forRule(ruleId).includes(lookupSource(id)),ruleId+' → '+id)
    }
    if (ruleId) assert.ok(forRule(ruleId).includes(lookupSource(sourceId)),ruleId+' → '+sourceId)
    if (rankRuleId) assert.ok(forRule(rankRuleId).length,rankRuleId)
  }
  for (const id of ['meihua.vol1','meihua.mutual','meihua.vol2','meihua.numbers','bazi.hidden',
    'bazi.natal','ziwei.natal','mapping-offset','classic-1','core-2.1','fusion-1',referenceTables.sourceId]) source(id)
  for (const ctx of [context(),context({date:'2000-08-02',time:'16:00',gender:'女'}),context(birth,contrastC.date)]) {
    const r=collect(ctx)
    for (const id of Object.values(ctx.chart.sources)) source(id)
    for (const system of ['meihua','bazi','ziwei']) r[system].findings.forEach(check)
    const flights=readFlights(r.ziwei.facts.natal,'申')
    assert.equal(flights.findings.length,4)
    flights.findings.forEach(check)
    crossLinks(r).forEach(check)
    for (let i=1;i<=7;i++) for (const element of '木火土金水')
      opinions(r,i<=5?'front':'back',i,element).forEach(check)
    for (const version of ['classic-1','core-2.1','fusion-1']) {
      const {steps}=derive(ctx.chart,ctx.date,{version})
      for (const step of steps) {
        check(step)
        if (version==='fusion-1') {
          check(step.spec)
          for (const candidate of step.ranked) {
            check(candidate)
            check(candidate.decision)
          }
        }
      }
    }
  }
})

test('跨流派矛盾按原判断分别追溯，每个节令月都能追溯到具体调候条目',()=>{
  const r=collect(context())
  const [balance,seasonal]=opinions(r,'front',1,'水').filter(f=>f.system==='bazi')
  assert.deepEqual([balance.direction,seasonal.direction],['制约','支持'])
  assert.equal(lookupSource(balance.sourceIds[1]).review,'软件约定')
  assert.match(lookupSource(seasonal.sourceIds[1]).location,/七月丙火/)
  assert.match(lookupSource('bazi.hidden').meaning,/庚.*壬.*戊/)
  assert.match(lookupSource('ziwei.horoscope').meaning,/武曲.*科/)
  assert.match(lookupSource('meihua.mutual').location,/互卦起例/)
  assert.match(lookupSource('meihua.vol2').location,/体用总诀/)
  const known=[]
  for (const stem of '甲乙丙丁戊己庚辛壬癸') for (const branch of '子丑寅卯辰巳午未申酉戌亥') {
    const entry=climate(stem,branch)
    const source=lookupSource('qtbj.'+stem+branch)
    assert.ok(entry && source,stem+branch)
    known.push(stem+branch)
    assert.equal(source.meaning,entry.reason)
    assert.ok(forRule('bazi.seasonal').includes(source))
  }
  assert.equal(new Set(known).size,120)
})

test('卦爻位置匹配。六十四卦各六爻自下而上核对阴阳、爻位与原条目',()=>{
  const rows=forRule('meihua.line')
  assert.equal(rows.length,384)
  const titles=['初九 九二 九三 九四 九五 上九','初六 六二 六三 六四 六五 上六'].map(s=>s.split(' '))
  const patterns=['111','110','101','100','011','010','001','000']
  const seen=new Set()
  for (let u=1;u<=8;u++) for (let l=1;l<=8;l++) for (let i=1;i<=6;i++) {
    const {name}=deriveGua(u,l,i), row=lookupSource('zhouyi-'+name+'-'+i)
    const expected=titles[(patterns[l-1]+patterns[u-1])[i-1]==='1'?0:1][i-1]
    assert.ok(rows.includes(row),name+expected)
    assert.ok(row.location.includes(name) && row.location.includes(expected),name+expected)
    assert.equal(row.quote,lineEntry(name,i)?.quote??'')
    if (!row.quote) assert.equal(row.review,'未收录')
    seen.add(row.id)
  }
  assert.equal(seen.size,384)
  const sample=lookupSource('zhouyi-火泽睽-4')
  assert.match(sample.quote,/睽孤.*遇元夫/)
  assert.equal(sample.review,'已核对')
})
