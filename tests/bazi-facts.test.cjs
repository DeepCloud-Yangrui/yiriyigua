const test = require('node:test')
const assert = require('node:assert/strict')
const { LunarUtil } = require('../vendor/lunar')
const { baziAnalyze, chartFor } = require('../chart')
const { buildBazi, tenGod, relationsFor } = require('../bazi-facts')
const sample = {date:'2000-08-16',time:'04:00',gender:'女'}

test('丙日申月 · 庚透年时，丙在寅同干通根，在午、寅同五行通根',()=>{
  const chart = chartFor(sample,'clock')
  const before = structuredClone(chart)
  const natal = buildBazi(chart)
  assert.deepEqual(chart,before)
  assert.deepEqual([natal.dayStem,natal.dayElement,natal.monthBranch,natal.monthElement],['丙','火','申','金'])
  assert.deepEqual(natal.pillars.map(p=>p.god),['偏财','偏印','日主','偏财'])
  const [,month,day] = natal.pillars
  assert.deepEqual([month.stemPolarity,month.stemElement,month.branchPolarity,month.branchElement],['阳','木','阳','金'])
  assert.deepEqual(month.hidden,[
    {stem:'庚',element:'金',polarity:'阳',god:'偏财',rank:'本气',visibleAt:[0,3]},
    {stem:'壬',element:'水',polarity:'阳',god:'七杀',rank:'中气',visibleAt:[]},
    {stem:'戊',element:'土',polarity:'阳',god:'食神',rank:'余气',visibleAt:[]}
  ])
  assert.deepEqual(day.roots,{sameStem:[3],sameElement:[2,3]})
  assert.equal(natal.pillars[3].hidden[1].god,'比肩')
  assert.deepEqual(natal.pillars[3].hidden[1].visibleAt,[2])
})

test('十日干交叉 · 一百组十神逐对核对本地 lunar-javascript',()=>{
  const stems = '甲乙丙丁戊己庚辛壬癸'
  for (const day of stems) for (const other of stems)
    assert.equal(tenGod(day,other),LunarUtil.SHI_SHEN[day+other],day+other)
})

test('十二支藏干及次序 · 巳支解读遵循历法库，原 core-2.1 计分保持原序',()=>{
  const rows = ['甲子','乙丑','丙寅','丁卯','戊辰','己巳','庚午','辛未','壬申','癸酉','甲戌','乙亥']
  const hidden = []
  for (let i=0;i<rows.length;i+=4)
    hidden.push(...buildBazi({pillars:rows.slice(i,i+4)}).pillars.map(p=>p.hidden.map(h=>h.stem).join('')))
  assert.deepEqual(hidden,['癸','己癸辛','甲丙戊','乙','戊乙癸','丙庚戊','丁己','己丁乙','庚壬戊','辛','戊辛丁','壬甲'])
  assert.equal(baziAnalyze(rows.slice(4,8)).hidden[1].stems.map(h=>h.stem).join(''),'丙戊庚')
})

test('真太阳时跨日重定十神 · 年月未换，丙午日变乙巳日后重算所有天干、藏干',()=>{
  const input = {...sample,time:'00:25',longitude:105}
  const clock = buildBazi(chartFor(input,'clock'))
  const solar = buildBazi(chartFor(input,'solar'))
  assert.deepEqual(clock.pillars.map(p=>p.god),['偏财','偏印','日主','食神'])
  assert.equal(solar.dayStem,'乙')
  assert.deepEqual(solar.pillars.map(p=>p.god),['正官','劫财','日主','正财'])
  assert.deepEqual(solar.pillars[1].hidden.map(h=>h.god),['正官','正印','正财'])
  assert.deepEqual([solar.pillars[2].stemPolarity,solar.pillars[2].branchPolarity],['阴','阴'])
})

test('合而未化 · 干合与支合、冲同时可见，只有共用地支的合冲互报冲突',()=>{
  const natal = buildBazi({pillars:['甲子','己丑','丙午','壬申']})
  const {relations} = natal
  const stem = relations.find(r=>r.type==='天干五合')
  const pair = relations.find(r=>r.type==='六合')
  const clash = relations.find(r=>r.type==='冲')
  assert.deepEqual(stem.indices,[0,1])
  assert.deepEqual(stem.conflicts,[])
  assert.equal(stem.status,'合而未化')
  assert.equal(pair.status,'合而未化')
  assert.deepEqual(clash.indices,[0,2])
  assert.equal(clash.status,'成立')
  assert.ok(pair.conflicts.includes(clash.id))
  assert.ok(clash.conflicts.includes(pair.id))
  assert.deepEqual(natal.pillars.map(p=>p.stemElement),['木','土','火','水'])
  assert.deepEqual(natal.pillars.map(p=>p.branchElement),['水','土','火','金'])
})

test('三合须三种地支 · 重复成员不补缺，不含旺支与半合分开记录',()=>{
  const triples = pillars => relationsFor(pillars).filter(r=>r.type==='三合')
  const incomplete = triples(['庚申','甲辰','丙辰'])
  assert.deepEqual(incomplete.map(r=>r.indices),[[0,1],[0,2]])
  for (const r of incomplete) {
    assert.equal(r.status,'不满足条件')
    assert.deepEqual(r.missing,['子'])
  }
  const [half] = triples(['庚申','壬子'])
  assert.equal(half.status,'半合')
  assert.deepEqual(half.missing,['辰'])
  const full = triples(['庚申','甲辰','丙辰','壬子'])
  assert.deepEqual(full.map(r=>r.indices),[[0,1,3],[0,2,3]])
  assert.ok(full.every(r=>!r.missing.length && r.status==='合而未化'))
})

test('三会、三刑须齐支，自刑须两个不同柱位，害破与六合并存',()=>{
  const relation = (type,...pillars) => relationsFor(pillars).filter(r=>r.type===type)
  assert.equal(relation('三会','丙寅','辛卯')[0].status,'不满足条件')
  assert.equal(relation('三会','丙寅','辛卯','壬辰')[0].status,'合而未化')
  assert.deepEqual(relation('刑','甲寅','庚申')[0].missing,['巳'])
  assert.equal(relation('刑','甲寅','庚申','己巳')[0].status,'成立')
  assert.equal(relation('刑','戊辰','壬子').length,0)
  assert.deepEqual(relation('刑','戊辰','壬辰','庚辰').map(r=>r.indices),[[0,1],[0,2],[1,2]])
  assert.equal(relation('刑','甲子','乙卯')[0].status,'成立')
  assert.equal(relation('害','甲子','己未')[0].status,'成立')
  assert.deepEqual(relationsFor(['壬寅','乙亥']).map(r=>r.type),['六合','破'])
})

test('岁运叠加保留绝对索引、关系唯一编号与重复柱各自的冲',()=>{
  const input = Object.freeze(['庚辰','甲申','丙午','庚寅',null,'乙巳','丙戌','甲戌','庚午'])
  const relations = relationsFor(input)
  assert.equal(new Set(relations.map(r=>r.id)).size,relations.length)
  assert.deepEqual(relations.filter(r=>r.type==='冲' && r.indices.includes(0)).map(r=>r.indices),[[0,6],[0,7]])
  assert.ok(relations.every(r=>!r.indices.includes(4) && r.label))
  const oldClash = relationsFor(input.slice(0,4)).find(r=>r.type==='冲')
  assert.deepEqual(relations.find(r=>r.id===oldClash.id).indices,[1,3])
  for (const r of relations) for (const id of r.conflicts)
    assert.ok(relations.find(other=>other.id===id).conflicts.includes(r.id))
})

test('无效日干或干支、残缺四柱、空缺本命柱均拒绝推断',()=>{
  for (const invalid of [null,'','甲乙','辰','constructor']) {
    assert.throws(()=>tenGod(invalid,'甲'),/天干/)
    assert.throws(()=>tenGod('甲',invalid),/天干/)
  }
  for (const pillars of [null,[],Array(4),['乙丑','甲子','甲午','甲丑'],['乙丑','甲子',null,'壬午']])
    assert.throws(()=>buildBazi({pillars}),/四柱/)
  assert.throws(()=>relationsFor(['甲丑','壬午']),/干支/)
})
