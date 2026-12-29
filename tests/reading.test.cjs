const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext} = require('../context')
const {collect,opinions,resolveOpinions} = require('../fusion')
const {derive} = require('../numbers')
const {birth,date,contrastC} = require('./fixtures/core-2.1.json')

const now=Date.parse('2026-12-23T00:00:00Z')
const context=(options={},target=date)=>makeContext(birth,target,{version:'fusion-1',...options},now)
const front=r=>[...'木火土金水'].map(e=>resolveOpinions(opinions(r,'front',1,e)))
const text=(article,i)=>article.sections[i].paragraphs.join('\n')
const a=collect(context())
const decisions=front(a)
const steps=derive(a.ctx.chart,date,{context:a.ctx}).steps

test('无模型完整可用，样例 A 的本互变、分歧和实际取序分别有据',()=>{
  const {explain}=require('../reading')
  const catalog=require('../catalog')
  const before=structuredClone([a,decisions,steps])
  const article=explain(a,decisions,steps,catalog)
  assert.deepEqual(article.sections.map(s=>s.title),['依据','变化','分歧','映射','出处'])
  assert.match(article.summary,/火泽睽.*九四.*山泽损/)
  assert.match(text(article,0),/上离下兑.*四爻.*阳.*阴/)
  assert.match(text(article,0),/离火克兑金/)
  assert.match(text(article,1),/水火既济.*下互离火.*上互坎水/)
  assert.match(text(article,1),/艮土生兑金/)
  assert.match(text(article,2),/丙火.*申月.*扶抑.*偏弱.*喜火、木.*忌土、金、水/)
  assert.match(text(article,2),/本命武曲化权.*流日武曲化科/)
  assert.match(text(article,2),/火.*梅花制约.*八字支持.*紫微支持/)
  assert.match(text(article,2),/土.*梅花支持.*八字制约.*紫微无法判断/)
  assert.match(text(article,2),/水.*调候.*扶抑/)
  assert.match(text(article,3),/融合版.*类别.*取象.*流日/)
  assert.match(text(article,3),/前区.*原体.*后区.*原用.*变后动卦/)
  assert.match(text(article,3),/前区第一步.*八字支持/)
  assert.match(text(article,3),/木.*单方支持.*同序.*7.*第\s*4\s*位.*18/)
  assert.match(text(article,4),/软件/)
  const ids=article.sections.at(-1).sourceIds
  for (const id of ['zhouyi-火泽睽-4','meihua.mutual','meihua.vol2','bazi.balance',
    'ziwei.natal','ziwei.horoscope','fusion-resolve','mapping-rank','fusion-step']) assert.ok(ids.includes(id),id)
  for (const id of ids) assert.ok(catalog.lookupSource(id),id)
  assert.deepEqual([a,decisions,steps],before)
  assert.doesNotMatch(JSON.stringify(article),/undefined|中奖|收益|2000-08-16/)
})

test('不生成号码也能读完前三节，目录或单术缺失不会补造判断',()=>{
  const {explain}=require('../reading')
  const full=explain(a,decisions,steps)
  const plain=explain(a,decisions,[])
  assert.deepEqual(plain.sections.slice(0,3),full.sections.slice(0,3))
  assert.equal(plain.summary,full.summary)
  assert.match(text(plain,3),/未.*模拟/)
  assert.match(text(plain,4),/未.*(目录|出处)|目录.*不可用/)
  assert.doesNotMatch(text(plain,4),/爻辞未收录/)
  const partial={...a,ziwei:null,missing:['ziwei']}
  const p=explain(partial,front(partial))
  assert.match(text(p,2),/紫微.*(资料不足|缺少|不可用)/)
  assert.doesNotMatch(JSON.stringify(p),/武曲|化科/)
  const b=explain({bazi:a.bazi},[])
  assert.match(text(b,2),/扶抑/)
  assert.doesNotMatch(JSON.stringify(b),/九四|兑金|undefined|武曲/)
})

test('紫微流日与本命分别追溯，火的支持来自廉贞，早于出生时只列本命',()=>{
  const {explain}=require('../reading')
  const article=explain(a,decisions,steps)
  assert.match(text(article,2),/火有分歧.*紫微支持.*流日廉贞化禄/)
  assert.doesNotMatch(text(article,3),/单方支持。单方支持|一致支持。一致支持/)
  const earlier=collect(context({},'2000-08-15'))
  const partial=text(explain(earlier,front(earlier)),2)
  assert.match(partial,/本命.*武曲化权.*流日四化资料不足/)
  assert.doesNotMatch(partial,/流日武曲化科|流日廉贞化禄/)
})

test('主术与外应只出现在启用的排序说明里，旧步骤缺失不解释取出值',()=>{
  const {explain}=require('../reading')
  const ctx=context({policy:'bazi',external:{enabled:true,value:2,text:'外应原文'}})
  const r=collect(ctx)
  const result=derive(ctx.chart,date,{context:ctx})
  const mapping=text(explain(r,front(r),result.steps),3)
  assert.match(mapping,/类别.*八字.*取象.*流日/)
  assert.match(mapping,/外应偏移.*同序/)
  assert.doesNotMatch(mapping,/外应原文/)
  const broken=text(explain(a,decisions,steps.slice(0,6)),3)
  assert.match(broken,/记录不完整/)
  assert.doesNotMatch(broken,/18/)
})

test('浏览器缺少整份梅花脚本，仍可独立阅读八字和紫微',()=>{
  const {runInNewContext}=require('node:vm')
  const source=require('node:fs').readFileSync(require.resolve('../reading'),'utf8')
  const {explain}=runInNewContext(source+'\nFolkReading')
  const partial={...a,meihua:null,missing:['meihua']}
  const article=explain(partial,front(partial))
  assert.match(article.summary,/梅花.*资料不足/)
  assert.match(text(article,2),/扶抑.*武曲化权/)
})

test('报数不加时，乾坤取变互，外应原文与观察时间不进入解释',()=>{
  const {explain}=require('../reading')
  const r=collect(context({casting:'numbers',report:[8,16],
    external:{text:'<个人观察>',time:'2025-10-31 16:30'}}))
  const catalog=require('../catalog')
  const article=explain(r,front(r),[],catalog)
  assert.match(article.summary,/坤为地.*上六.*山地剥/)
  assert.match(text(article,0),/报数.*不加时/)
  assert.match(text(article,1),/变卦.*取互/)
  const withoutLine={lookupSource:id=>id==='zhouyi-坤为地-6'?null:catalog.lookupSource(id)}
  const incomplete=explain(r,front(r),[],withoutLine)
  assert.match(text(incomplete,4),/爻辞.*未收录/)
  assert.ok(article.sections[0].sourceIds.includes('meihua.numbers'))
  assert.ok(!article.sections[0].sourceIds.includes('meihua.vol1'))
  assert.doesNotMatch(JSON.stringify(article),/个人观察|16:30|九四/)
})

test('经典与修正七步按原位置分别解释，不把融合排序写入两个旧版本',()=>{
  const {explain}=require('../reading')
  for (const [version,expected] of [['classic-1',/经典版.*基础和/],['core-2.1',/修正版.*体用.*扶抑.*动爻/]]) {
    const ctx=context({version})
    const r=collect(ctx)
    const original=derive(ctx.chart,date,{context:ctx}).steps
    const mapping=text(explain(r,front(r),original,require('../catalog')),3)
    assert.match(mapping,expected)
    assert.match(mapping,/尾数.*仅.*解读/)
    assert.match(mapping,version==='classic-1'?/第\s*23\s*位.*23/:/第\s*20\s*位.*20/)
    assert.doesNotMatch(mapping,/同序|融合类别/)
  }
})

test('外来解释不可更改排盘，只允许用当前事实、规则和出处的原有组合',()=>{
  const {createPreview,explain}=require('../reading')
  const catalog=require('../catalog')
  const session=createPreview()
  const before=structuredClone([a,decisions,steps])
  const template=explain(a,decisions,steps,catalog)
  const start=()=>session.begin(a,decisions,steps,catalog)
  const {runId,choices}=start()
  const choice=choices.find(c=>c.sourceId==='zhouyi-火泽睽-4')
  assert.equal(choice.findingId,'meihua.line')
  assert.ok(choice.factIds.includes('gua.line'))
  assert.doesNotMatch(JSON.stringify(choices),/2000-08-16|04:00|外应原文/)
  const valid=session.finish(runId,JSON.stringify(choice))
  assert.notDeepEqual(valid,template)
  assert.match(JSON.stringify(valid),/火泽睽.*九四/)
  assert.deepEqual(valid.sections.slice(1),template.sections.slice(1))
  for (const patch of [{star:'虚构星'},{line:3},{sourceId:'zhouyi-火泽睽-2'},{factIds:['gua.upper']},{findingId:'未知判断'},
    {sourceId:'虚构出处'},{ruleId:'bazi.balance'},{value:35},{text:'建议购彩'}]) {
    const current=start()
    assert.deepEqual(session.finish(current.runId,JSON.stringify({...choice,...patch})),template)
  }
  const changed=start()
  changed.choices[0].factIds[0]='不存在的事实'
  assert.deepEqual(session.finish(changed.runId,JSON.stringify(changed.choices[0])),template)
  assert.deepEqual(session.finish(start().runId,'意外的自由文本'),template)
  assert.deepEqual([a,decisions,steps],before)
})

test('旧响应不覆盖新盘，即使同卦换日、锁定或重复返回也作废',()=>{
  const session=require('../reading').createPreview()
  const catalog=require('../catalog')
  const stale=session.begin(a,decisions,[],catalog)
  const c=collect(context({},contrastC.date))
  const current=session.begin(c,front(c),[],catalog)
  const answer=JSON.stringify(stale.choices[0])
  assert.equal(session.finish(stale.runId,answer),null)
  assert.ok(session.finish(current.runId,JSON.stringify(current.choices[0])))
  assert.equal(session.finish(current.runId,answer),null)
  const pending=session.begin(a,decisions,[],catalog)
  session.clear()
  assert.equal(session.finish(pending.runId,answer),null)
})

test('七步内部同版但与当前推演版本不同，不引用旧版位置与出处',()=>{
  const {explain}=require('../reading')
  const r=collect(context({version:'core-2.1'}))
  const report=explain(r,front(r),steps,require('../catalog'))
  assert.match(text(report,3),/版本不一致/)
  assert.doesNotMatch(text(report,3),/18|同序/)
  assert.deepEqual(report.sections[3].sourceIds,[])
  assert.ok(!report.sections[4].sourceIds.includes('fusion-step'))
})

test('三项扶抑偏旺与修正版计分偏弱并存，金按修正版喜神加一',()=>{
  const {explain}=require('../reading')
  const ctx=makeContext({...birth,date:'2000-08-01'},date,{version:'core-2.1'},now)
  const r=collect(ctx), d=front(r)
  const result=derive(ctx.chart,date,{context:ctx})
  const report=explain(r,d,result.steps,require('../catalog'))
  assert.match(text(report,2),/三项扶抑.*偏旺.*忌金、土/)
  assert.match(text(report,3),/修正版.*计分.*生扶\s*14.*泄耗克\s*16.*偏弱.*喜金、土.*忌水、木、火/)
  assert.match(text(report,3),/兑金.*扶抑偏移\s*\+1/)
  assert.match(text(report,3),/第\s*22\s*位/)
  assert.ok(report.sections[2].sourceIds.includes('bazi.balance'))
  assert.ok(report.sections[3].sourceIds.includes('core-2.1.balance'))
  assert.ok(report.sections[4].sourceIds.includes('core-2.1.balance'))
  const missing={...r,bazi:{...r.bazi,facts:{...r.bazi.facts,comparison:null}}}
  const mapping=text(explain(missing,d,result.steps),3)
  assert.match(mapping,/计分.*缺失/)
  assert.doesNotMatch(mapping,/偏旺|忌金、土|undefined/)
})

test('1.1 核盘只列本命关系，七步按本次记录分别列出组、对照值与最终位置',()=>{
  const {explain}=require('../reading')
  const catalog=require('../catalog')
  const ctx=makeContext({...birth,date:'2000-02-05',time:'12:00'},date,{version:'fusion-1.1',
    external:{text:'仅本次观察',time:'2025-10-31 16:30'}},now)
  const {readings,steps}=derive(ctx.chart,date,{context:ctx})
  const decisions=front(readings)
  const before=JSON.stringify({readings,steps})
  const preview=explain(readings,decisions,[],catalog)
  const report=explain(readings,decisions,steps,catalog)
  assert.deepEqual(preview.sections.slice(0,3),report.sections.slice(0,3))
  assert.match(text(preview,2),/扶抑方向.*水、金/)
  assert.match(text(preview,2),/调候首用.*辛金/)
  assert.match(text(preview,3),/未生成/)
  assert.doesNotMatch(JSON.stringify(preview),/本步采用|最终位置|细分前/)
  const mapping=text(report,3)
  for (const s of steps) {
    const r=s.refinement
    const line=report.sections[3].paragraphs.find(p=>p.startsWith('第 '+s.ordinal+' 步'))
    assert.ok(line?.includes(s.zone),s.ordinal)
    assert.ok(line.includes(r.reason))
    const numbers=values=>values.map(n=>String(n).padStart(2,'0')).join(' ')
    assert.ok(line.includes(numbers(r.originalGroup)))
    assert.ok(line.includes(numbers(r.finalGroup)))
    assert.ok(line.includes('最终位置第 '+s.index+' 位，取 '+numbers([s.value])))
    assert.ok(line.includes(r.changed?'本步采用':'本步未采用'))
  }
  assert.match(mapping,/第 3 步.*细分前.*第 6 位.*14.*细分后.*04 09 14 24 34.*第 1 位.*04/)
  assert.match(mapping,/第 7 步.*后区.*01 04 06 11.*04/)
  const ids=report.sections.at(-1).sourceIds
  for(const id of ['fusion-1.1','qtbj.癸寅','bazi.balance',readings.climatePreference.ruleId,steps[0].refinement.ruleId])
    assert.ok(ids.includes(id),id)
  for(const part of report.sections) for(const id of part.sourceIds) assert.ok(catalog.lookupSource(id),id)
  assert.doesNotMatch(JSON.stringify(report),/调候只供对照|此项只供对照|仅本次观察|16:30|2000-02-05|undefined|NaN/)
  assert.equal(JSON.stringify({readings,steps}),before)
  const incomplete=steps.map((s,i)=>i===6?{...s,refinement:null}:s)
  assert.match(text(explain(readings,decisions,incomplete,catalog),3),/记录不完整/)
})

test('1.1 八字分歧保留双方依据，退回原版不继承优先规则',()=>{
  const {explain}=require('../reading')
  const catalog=require('../catalog')
  const ctx=context({version:'fusion-1.1'})
  const {readings,steps:newSteps}=derive(ctx.chart,date,{context:ctx})
  const report=explain(readings,front(readings),newSteps,catalog)
  assert.match(text(report,2),/八字内部分歧/)
  assert.match(text(report,2),/壬水/)
  assert.equal(text(report,3).match(/本步未采用/g)?.length,7)
  assert.ok(report.sections[2].sourceIds.includes('qtbj.丙申'))
  const old=explain(a,decisions,steps,catalog)
  assert.doesNotMatch(JSON.stringify(old),/八字内部分歧|fusion-1\.1|climate-refine|本步未采用|最终位置/)
  assert.match(text(explain(a,decisions,newSteps,catalog),3),/版本不一致/)
})

test('1.2 原局证据区分辛与庚，逐干说明要求、透藏和替代，退回 1.1 不显示条件结论',()=>{
  const {explain}=require('../reading')
  const catalog=require('../catalog')
  const run=version=>{
    const ctx=makeContext({...birth,date:'2000-02-05',time:'12:00'},date,{version,
      external:{text:'观察不入报告',time:'2025-10-31 16:30'}},now)
    return derive(ctx.chart,date,{context:ctx})
  }
  const {readings,steps}=run('fusion-1.2')
  const snapshot=JSON.stringify(readings)
  const preview=explain(readings,front(readings),[],catalog)
  const report=explain(readings,front(readings),steps,catalog)
  assert.deepEqual(report.sections.slice(0,3),preview.sections.slice(0,3))
  const note=text(preview,2)
  assert.match(note,/条文要求.*辛/)
  assert.match(note,/原局证据.*辛.*未透.*未藏/)
  assert.match(note,/替代.*庚.*年干庚.*巳.*中气/)
  assert.match(note,/满足程度.*已有/)
  assert.ok(note.includes(readings.climateNeed.items[0].reason))
  assert.doesNotMatch(note,/辛已透|辛透年干|辛金优先|本步采用/)
  assert.equal(text(report,3).match(/本步未采用/g)?.length,7)
  assert.match(text(report,3),/第 7 步.*取 01/)
  for (const id of ['climate-need','qtbj.癸寅','fusion-1.2'])
    assert.ok(report.sections.at(-1).sourceIds.includes(id),id)
  for(const part of report.sections) for(const id of part.sourceIds) assert.ok(catalog.lookupSource(id),id)
  assert.doesNotMatch(JSON.stringify(report),/观察不入报告|16:30|2000-02-05|undefined|NaN|\[object Object\]/)
  assert.equal(JSON.stringify(readings),snapshot)
  const old=run('fusion-1.1')
  const original=explain(old.readings,front(old.readings),old.steps,catalog)
  assert.doesNotMatch(JSON.stringify(original),/climate-need|满足程度|原局证据/)
  assert.match(text(original,3),/第 7 步.*取 04/)
})

test('1.2 只藏与分支不明保留证据，未定不推断待补',()=>{
  const {explain}=require('../reading')
  const catalog=require('../catalog')
  for(const [day,pattern] of [['2000-08-16',/原局证据.*壬.*未透.*申.*中气/],['2000-11-14',/满足程度.*未定/]]){
    const ctx=makeContext({...birth,date:day},date,{version:'fusion-1.2'},now)
    const r=collect(ctx)
    const note=text(explain(r,front(r),[],catalog),2)
    assert.match(note,pattern)
    assert.ok(note.includes(r.climateNeed.reason))
    if(day==='2000-08-16') assert.match(note,/八字内部分歧.*水/)
    assert.ok(explain(r,front(r),[],catalog).sections[2].sourceIds.includes('climate-conditions'))
    assert.doesNotMatch(note,/待补五行.*优先|本步采用/)
    for(const c of r.climateNeed.conditions) assert.ok(note.includes(c.reason))
  }
})

test('1.2 壬寅原局无金，只有待补的庚进入本次细分',()=>{
  const {explain}=require('../reading')
  const ctx=makeContext({...birth,date:'1999-02-09'},date,{version:'fusion-1.2'},now)
  const {readings,steps}=derive(ctx.chart,date,{context:ctx})
  const article=explain(readings,front(readings),steps,require('../catalog'))
  assert.match(text(article,2),/条文要求.*庚.*满足程度.*待补/s)
  assert.match(text(article,3),/第 3 步.*本步采用.*待补.*取 04/)
  assert.equal(text(article,3).match(/本步采用/g)?.length,3)
  assert.deepEqual(steps.map(s=>s.value),[19,29,4,31,34,9,4])
})

test('1.2 乙酉以出生节令分段，报告保留先后要求和条件，改测算日期不重选',()=>{
  const {explain,needLines}=require('../reading')
  for(const [day,stem] of [['2000-09-14','癸'],['2000-09-24','丙']]){
    const run=target=>collect(makeContext({...birth,date:day,time:'12:00'},target,{version:'fusion-1.2'},now))
    const readings=run(date)
    const other=run('2025-11-30')
    const lines=needLines(readings)
    assert.deepEqual(lines,needLines(other))
    assert.match(lines[0],new RegExp('条文要求.*'+stem))
    assert.ok(lines.some(line=>line.includes('秋分')))
    const report=text(explain(readings,front(readings),[],require('../catalog')),2)
    for(const line of lines) assert.ok(report.includes(line))
    assert.ok(!report.includes(day))
  }
})

test('1.2 相克只作线索，展示时不把「部分具备」改成「受制」',()=>{
  const {needLines}=require('../reading')
  const r=collect(context({version:'fusion-1.2'}))
  const n=structuredClone(r.climateNeed)
  n.items[0].evidence.controls=[{label:'示例戊土克壬水'}]
  const note=needLines({...r,climateNeed:n}).join('\n')
  assert.match(note,/示例戊土克壬水.*不据此断定失效/)
  assert.match(note,/满足程度.*部分具备/)
})

function unifiedReading(day,time,target=date,readingTime='12:00',simulate=true) {
  const ctx=makeContext({...birth,date:day,time},target,{version:'fusion-2.0',time:readingTime,
    external:{text:'自由观察不得进入报告',time:'2025-10-31 16:30'}},now)
  const {readings,steps}=simulate?derive(ctx.chart,target,{context:ctx}):{readings:collect(ctx),steps:[]}
  const article=require('../reading').explain(readings,front(readings),steps,require('../catalog'))
  return {readings,steps,article}
}

test('2.0 调候已满足时追溯通关路径，第六步仅缩小组，记录前后都取 10',()=>{
  const {readings,steps,article}=unifiedReading('2000-06-07','12:00')
  const v=readings.baziVerdict
  assert.equal(v.prioritySource,'bridge')
  assert.deepEqual(v.preferredElements,['土'])
  const basis=text(article,2), mapping=text(article,3)
  assert.match(basis,/八字方向.*土支持/)
  assert.match(basis,/条文要求.*壬.*满足程度.*已有/s)
  assert.match(basis,/格局.*通关.*火→土→金.*岁运/s)
  assert.match(basis,/优先来源.*通关.*土/)
  assert.ok(basis.includes(v.reason))
  for(const e of v.ignored) assert.ok(basis.includes(e.ignoredReason),e.role)
  for(const l of v.response.layers) {
    assert.ok(basis.includes(l.reason),l.key)
    assert.ok(!basis.includes(l.reason+l.reason),l.key)
  }
  for(const id of ['fusion-2.0','bazi-verdict','bazi-response','bazi-bridge','bazi-structure'])
    assert.ok(article.sections.at(-1).sourceIds.includes(id),id)
  assert.match(mapping,/第 6 步.*本步采用通关细分.*04 05 09 10.*05 10.*组已缩小，取值不变/)
  assert.equal(mapping.match(/本步采用/g)?.length,1)
  assert.equal(steps[5].value,10)
  assert.doesNotMatch(JSON.stringify(article),/自由观察不得进入报告|16:30|2000-06-07|undefined|NaN|\[object Object\]/)
})

test('2.0 流年流月同见庚时仍列本命待补，额外优先暂停；流时单见庚不能暂停',()=>{
  const active=unifiedReading('1999-02-09','04:00')
  const paused=unifiedReading('1999-02-09','04:00','2020-04-15')
  assert.match(text(active.article,2),/优先来源.*调候.*金/)
  assert.match(text(active.article,3),/第 3 步.*本步采用调候细分.*取 04/)
  assert.deepEqual(active.readings.climateNeed,paused.readings.climateNeed)
  const note=text(paused.article,2)
  assert.match(note,/满足程度.*待补/)
  assert.match(note,/流年.*庚子.*流月.*庚辰/s)
  assert.match(note,/暂停/)
  assert.match(note,/优先来源.*无/)
  assert.equal(text(paused.article,3).match(/本步未采用/g)?.length,7)
  assert.doesNotMatch(text(paused.article,3),/本步采用通关/)
})

test('2.0 未模拟时只看命盘和当期限制，流时与流日分层，不向旧版带入统一判断',()=>{
  const before=unifiedReading(birth.date,birth.time,date,'12:59',false)
  const after=unifiedReading(birth.date,birth.time,date,'13:00',false)
  for(const [result,hour] of [[before,'庚午'],[after,'辛未']]){
    const basis=text(result.article,2)
    assert.match(basis,/八字内部分歧.*水/)
    assert.match(basis,new RegExp('流日.*甲戌.*流时.*'+hour,'s'))
    assert.match(text(result.article,3),/未生成/)
    assert.doesNotMatch(basis,/本步采用|最终位置/)
  }
  assert.deepEqual(before.readings.climateNeed,after.readings.climateNeed)
  const natal=unifiedReading(birth.date,birth.time,'1999-01-01','12:00',false)
  assert.doesNotMatch(text(natal.article,2),/流日.*甲戌|流时.*辛未/)
  for(const version of ['fusion-1.2','fusion-1.1','fusion-1']){
    const r=collect(context({version}))
    const prior=require('../reading').explain(r,front(r),[],require('../catalog'))
    assert.doesNotMatch(JSON.stringify(prior),/bazi-verdict|bazi-response|优先来源|当期响应/)
  }
})

test('2.0 分用条件未核时不转向通关，混入其他优先来源时不引用这组七步',()=>{
  const {readings,article,steps}=unifiedReading('2000-11-14','04:00')
  assert.match(text(article,2),/满足程度.*未定/)
  assert.match(text(article,2),/优先来源.*无/)
  assert.equal(text(article,3).match(/本步未采用/g)?.length,7)
  const wrong=steps.map((s,i)=>i===6?{...s,refinement:{...s.refinement,prioritySource:'bridge'}}:s)
  const report=require('../reading').explain(readings,front(readings),wrong,require('../catalog'))
  assert.match(text(report,3),/记录不完整/)
  assert.doesNotMatch(text(report,3),/第 7 步|本步采用/)
})
