'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const expected=require('./fixtures/climate-conditions.json')
const {climate,climateEntries}=require('../sources')
const {lookupSource}=require('../catalog')
const revision='conditions-1'
const valid=stem=>typeof stem==='string' && stem.length===1 && '甲乙丙丁戊己庚辛壬癸'.includes(stem)

test('手录 120 条预期回查底本的主段、参段和 100/14/6 分类',()=>{
  assert.equal(expected.length,120)
  assert.equal(new Set(expected.map(r=>r.key)).size,120)
  const chapters=new Set(), locations=new Set()
  let cites=0
  for (const {key,paragraphs,stems} of expected) {
    const entry=climate(...key)
    assert.equal(entry.id,'qtbj.'+key)
    assert.ok(lookupSource(entry.id))
    assert.deepEqual(entry.paragraphs,paragraphs,key)
    assert.equal(entry.stems,stems,key)
    chapters.add(entry.chapter)
    for (const n of paragraphs) {
      locations.add(entry.chapter+'.'+n)
      cites++
    }
  }
  assert.deepEqual([chapters.size,cites,locations.size],[40,172,156])
  assert.deepEqual([1,2,0].map(n=>expected.filter(r=>Math.min(r.stems.length,2)===n).length),[100,14,6])
})

test('逐条核对所需干组、辅助、透藏判据、限制与单层替代，未定条目保留出处',()=>{
  const rules=require('../climate-rules')
  assert.equal(rules.revision,revision)
  const ids=new Set()
  for (const item of expected) {
    const {key,stems,status,paragraphs,expect}=item
    const r=rules.ruleFor(...key,revision)
    assert.deepEqual([r.key,r.stems,r.sourceId,r.revision,r.status],[key,stems,'qtbj.'+key,revision,status])
    assert.deepEqual(r.paragraphs,paragraphs,key)
    assert.ok(r.note && r.locator.includes('第 '+paragraphs[0]+' 段'),key)
    assert.equal(r.segment,item.segment??null,key)
    assert.equal(r.branches.length===0,status==='仅解读',key)
    assert.deepEqual(r.branches.map(b=>[b.conditions.join(' '),b.required.join(''),b.auxiliary.join('')]),expect,key)
    const required=new Set()
    for (const b of r.branches) {
      assert.ok(b.reason && b.id.startsWith(key+'.') && !ids.has(b.id),key)
      ids.add(b.id)
      const all=[...b.required,...b.auxiliary]
      assert.ok(b.required.length && all.every(valid) && all.length===new Set(all).size,key)
      assert.ok(Object.isFrozen(b.required) && Object.isFrozen(b.conditions),key)
      for (const stem of b.required) required.add(stem)
    }
    const defaults=Object.fromEntries([...required].map(stem=>[stem,'visible-rooted']))
    assert.deepEqual(r.criteria,{...defaults,...item.criteria},key)
    assert.deepEqual(r.substitutes,item.substitutes??{},key)
    assert.deepEqual(r.substituteConditions,item.substituteConditions??{},key)
    for (const [from,to] of Object.entries(r.substitutes)) {
      assert.ok(required.has(from) && valid(to) && !Object.hasOwn(r.substitutes,to),key)
    }
    assert.deepEqual(r.restrictions.map(x=>x.stem+':'+x.condition),item.restrictions??[],key)
    for (const x of r.restrictions) assert.ok(required.has(x.stem) && x.reason,key)
    assert.ok(Object.isFrozen(r) && Object.isFrozen(r.branches) && Object.isFrozen(r.criteria),key)
  }
  assert.equal(ids.size,127)
})

test('缺底本、非法键或错修订均不借用其他版本，浏览器和 CommonJS 使用相同条件',()=>{
  const {ruleFor}=require('../climate-rules')
  for (const wrong of [null,undefined,'conditions-2','choice-1',1]) assert.throws(()=>ruleFor('癸','寅',wrong),/修订/)
  for (const [day,month] of [['','癸寅'],[['甲'],'寅'],['癸','辰卯'],['火','子'],[null,'寅']])
    assert.equal(ruleFor(day,month,revision),null)
  const code=readFileSync(join(__dirname,'../climate-rules.js'),'utf8')
  const browser=source=>vm.runInNewContext(code+'\nFolkClimateRules',{FolkSources:source})
  for (const source of [undefined,{climate:()=>null}]) {
    assert.equal(browser(source).ruleFor('癸','寅',revision),null)
  }
  const ui=browser({climate})
  for (const entry of climateEntries()) {
    const key=entry.id.slice(5)
    assert.deepEqual(structuredClone(ui.ruleFor(...key,revision)),ruleFor(...key,revision))
  }
})

test('人工核对表逐行保留段号、可执行性和复查依据',()=>{
  const doc=readFileSync(join(__dirname,'../docs/rules/climate-conditions.md'),'utf8')
  const lines=doc.split('\n').filter(line=>line.startsWith('| qtbj.'))
  assert.equal(lines.length,120)
  for (const [i,item] of expected.entries()) {
    const [,id,main,other,stems]=lines[i].split('|').map(s=>s.trim())
    assert.equal(id,'qtbj.'+item.key)
    assert.equal(main,String(item.paragraphs[0]))
    assert.equal(other,item.paragraphs.slice(1).join('、')||'—')
    assert.equal(stems,item.stems||'分用')
    assert.ok(lines[i].includes(item.status) && lines[i].includes(item.note),item.key)
  }
})

test('逐分支验证命中、相反、缺字段三态，已知排除优先于其他未知项',()=>{
  const {ruleFor,branchMatch}=require('../climate-rules')
  for (const item of expected) {
    const r=ruleFor(...item.key,revision)
    const [dayStem,monthBranch]=item.key
    const natal={dayStem,monthBranch}
    for (const [i,b] of r.branches.entries()) {
      const ids=item.expect[i][0].split(' ').filter(Boolean)
      const checks=Object.fromEntries(ids.map(id=>[id,true]))
      assert.equal(branchMatch(r,b,natal,checks),true,b.id)
      assert.equal(branchMatch(r,b,{...natal,dayStem:dayStem==='甲'?'乙':'甲'},checks),false,b.id)
      assert.equal(branchMatch(r,b,{dayStem},checks),null,b.id)
      for (const id of ids) {
        assert.equal(branchMatch(r,b,natal,{[id]:false}),false,b.id)
        for (const unknown of [undefined,null,'是',1])
          assert.equal(branchMatch(r,b,natal,{...checks,[id]:unknown}),null,b.id)
      }
    }
  }
})
