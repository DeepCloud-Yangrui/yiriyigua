const test=require('node:test')
const assert=require('node:assert/strict')
const {climate,climateEntries}=require('../sources')
const {assessNatal,buildBazi}=require('../bazi')
const {lookupSource,forRule}=require('../catalog')
const stems='甲乙丙丁戊己庚辛壬癸'
const branches='寅卯辰巳午未申酉戌亥子丑'
const phases='木木火火土土金金水水'

// 按节令月顺序独立复核。并列保留各干，分用不推成固定喜忌。
const first=[
  '丙癸 庚 庚 癸 癸 丁 丁 丁 丁癸 庚丁 丁 庚',
  '丙 丙 癸 癸 分 分 分 分 癸 丙 丙 丙',
  '壬 壬 壬 壬 壬 壬 壬 壬 甲 分 壬 壬',
  '庚 庚 甲 甲庚 分 甲 甲 甲丙庚 甲庚 甲 甲 甲',
  '丙 丙 甲 甲 壬 癸 丙 丙 甲 甲 丙 丙',
  '丙 甲 丙 癸 癸 癸 癸 癸 甲 丙 丙 丙',
  '丙 丁 甲 壬 壬 丁 丁 丁甲丙 甲 丁丙 丁甲 丙',
  '己 壬 壬 壬 己壬 壬 壬 壬 壬 壬 壬丙 丙',
  '庚 戊 甲 壬 癸 辛 戊 甲 甲 戊 戊 丙',
  '辛 庚 丙 辛 庚辛 庚辛 丁 辛 辛 庚辛 丙 丙'
]
test('十干十二月全覆盖，非法组合不猜测，不暴露可变索引',()=>{
  assert.equal(climateEntries().length,120)
  assert.equal(new Set(climateEntries().map(e=>e.id)).size,120)
  assert.equal(forRule('bazi.seasonal').filter(x=>x.id.startsWith('qtbj.')).length,120)
  for (const [a,b] of [['','申'],['丙','亥子'],['庚','庚'],['木','申'],[['甲'],'子'],[null,null]]) assert.equal(climate(a,b),null)
  assert.equal(climate('丙','申').title,'七月丙火')
  assert.match(climate('丙','申').reason,/壬水/)
  assert.deepEqual(climate('壬','未').favor,['金'])
})

for (const [i,day] of [...stems].entries()) test(day+'日的十二个节令月逐条核对首用、并用、段号和八字入口',()=>{
  for(const [m,branch] of [...branches].entries()){
    const key=day+branch, entry=climate(day,branch),expected=first[i].split(' ')[m]
    const selected=expected==='分'?'':expected
    assert.ok(entry,key)
    assert.equal(entry.id,'qtbj.'+key)
    assert.equal(entry.stems,selected,key)
    assert.equal(entry.chapter,'三'+'春夏秋冬'[Math.floor(m/3)]+day+phases[i])
    assert.equal(entry.title,['正','二','三','四','五','六','七','八','九','十','十一','十二'][m]+'月'+day+phases[i])
    assert.ok(entry.paragraphs.length && entry.paragraphs.every(n=>Number.isInteger(n)&&n>0),key)
    assert.equal(new Set(entry.paragraphs).size,entry.paragraphs.length)
    assert.deepEqual(entry.favor,[...new Set([...selected].map(t=>phases[stems.indexOf(t)]))],key)
    assert.deepEqual(entry.avoid,[])
    assert.ok([entry,entry.favor,entry.avoid,entry.paragraphs].every(x=>Object.isFrozen(x)))
    const src=lookupSource(entry.id)
    assert.equal(src.review,'已核对')
    assert.ok(src.location.includes(entry.chapter)&&src.location.includes(entry.locator))
    assert.match(src.version,/2294674/)
    assert.equal(src.meaning,entry.reason)
    assert.ok(entry.reason.length>=25)
    const natal=buildBazi({pillars:['甲子',(m%2?'丁':'丙')+branch,day+(i%2?'丑':'子'),'壬申']})
    const result=assessNatal(natal)
    const s=result.facts.schools.seasonal
    assert.equal(s.sourceId,entry.id)
    assert.deepEqual(s.favor,entry.favor)
    assert.ok(s.source.includes(entry.chapter))
    assert.ok(result.findings.filter(f=>f.ruleId==='bazi.seasonal').every(f=>f.usage==='仅作解读'&&f.sourceId===entry.id))
    if (!selected) assert.deepEqual(s.unknown,[...'木火土金水'])
  }
})
test('异文、分段和合论分别保留依据，不能将同篇相邻月径直照搬',()=>{
  assert.match(climate('乙','丑').reason,/重题十一月.*十二月乙木/)
  assert.match(lookupSource('qtbj.乙丑').version,/十二月乙木/)
  assert.match(climate('乙','酉').reason,/白露.*癸.*秋分后.*丙/)
  assert.match(climate('丙','亥').reason,/木旺.*庚.*水旺.*戊.*火旺.*壬/)
  assert.match(climate('癸','辰').reason,/清明.*谷雨/)
  assert.deepEqual(climate('庚','亥').favor,['火'])
  assert.deepEqual(climate('戊','寅').favor,['火'])
  assert.deepEqual(climate('戊','辰').favor,['木'])
  assert.equal(climate('戊','寅').paragraphs[0],climate('戊','辰').paragraphs[0])
})

test('fusion-1 全年 366 天逐日排盘，移除调候不改变 1,800 次三术裁决',()=>{
  const {chartFor}=require('../chart')
  const {makeContext}=require('../context')
  const {collect,opinions,resolveOpinions}=require('../fusion')
  const seen=new Set()
  let comparisons=0
  const now=Date.UTC(2026,11,29)
  for(let day=1;day<=366;day++){
    const date=new Date(Date.UTC(2000,0,day)).toISOString().slice(0,10)
    const chart=chartFor({date,time:'12:00',gender:'女'},'clock',now)
    const key=chart.pillars[2][0]+chart.pillars[1][1]
    assert.equal(assessNatal(buildBazi(chart)).facts.schools.seasonal.sourceId,'qtbj.'+key)
    if(seen.has(key)) continue
    seen.add(key)
    const readings=collect(makeContext(chart,'2025-11-01',{version:'fusion-1'},now))
    assert.equal('climatePreference' in readings,false)
    const facts=readings.bazi.facts
    const stripped={...readings,bazi:{...readings.bazi,
      facts:{...facts,schools:{...facts.schools,seasonal:null}}}}
    for(const [zone,step] of [['front',1],['back',6],['back',7]]) for(const e of '木火土金水'){
      const check=source=>resolveOpinions(opinions(source,zone,step,e))
      const before=check(readings),after=check(stripped)
      assert.equal(before.category,after.category,key)
      assert.deepEqual(before.directions,after.directions,key)
      comparisons++
    }
  }
  assert.equal(seen.size,120)
  assert.equal(comparisons,1800)
})

test('逐项核对文档内的日干、季篇、段号、取用和释义，避免改表漏改说明',()=>{
  const {readFileSync}=require('node:fs')
  const {join}=require('node:path')
  const doc=readFileSync(join(__dirname,'../docs/rules/climate.md'),'utf8')
  const rows=doc.split('\n').filter(line=>/^\| [甲乙丙丁戊己庚辛壬癸][寅卯辰巳午未申酉戌亥子丑] \|/.test(line))
  assert.equal(rows.length,120)
  for(const [i,e] of climateEntries().entries()){
    const [,key,where,chosen,reason]=rows[i].split('|').map(v=>v.trim())
    assert.equal('qtbj.'+key,e.id)
    assert.ok(where.startsWith('['+e.chapter+']')&&where.includes('oldid=2294674'))
    assert.ok(where.endsWith('#'+e.chapter+') '+e.paragraphs.join('、')),key)
    assert.equal(chosen,[...e.stems].join('、')||'分用')
    assert.equal(reason,e.reason)
  }
})
