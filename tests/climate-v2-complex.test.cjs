'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const rows=require('./fixtures/climate-v2-rules.json')
const {natal,run,sample}=require('./climate-v2-utils.cjs')
const {ruleForV2}=require('../climate-rules-v2')
const {ruleFor}=require('../climate-rules')
const {assessClimate}=require('../climate-need')
const at=stamp=>{const [date,time]=stamp.split(' ');return natal({date,time})}
for(const r of rows.filter(r=>r.group==='B')){
  test(r.key+' 实盘核配置及判据、反例、未知',()=>{
    assert.deepEqual(ruleForV2(...r.key).extra,r.extra)
    for(const [stamp,value] of [[r.yes,true],[r.no,false]]){
      const n=at(stamp),x=run(n)
      assert.equal(n.dayStem+n.monthBranch,r.key)
      assert.equal(x.checks.find(c=>c.id===r.key+'.专段')?.value,value)
      assert.ok(x.checks.some(c=>c.id.startsWith(r.key+'.判据.')))
      assert.deepEqual(run({...n,conditions:{strongWood:true,firstHalf:true,earthFormation:true}}),x)
      delete n.pillars[0].hidden
      assert.equal(run(n).status,'未定')
    }
  })
}
for(const r of rows.filter(r=>r.group==='C')){
  test(r.key+' 只展示争议，原判断保持',()=>{
    const n=at(({甲戌:'1970-10-11',己戌:'1970-10-16',辛卯:'1970-03-12',壬未:'1970-07-11'})[r.key]+' 12:00')
    assert.equal(n.dayStem+n.monthBranch,r.key)
    const a=assessClimate(n,ruleFor(...r.key,'conditions-1')),b=run(n)
    assert.equal(b.status,a.status)
    assert.deepEqual(b.required,a.required)
    assert.equal(b.checks[0].effect,'仅说明')
    assert.equal(b.checks[0].value,null)
  })
}
test('核实不成局才开放甲、甲庚、丁三项常序',()=>{
  for(const [key,expected] of [['丁辰','甲'],['丁午','甲庚'],['庚申','丁']]){
    const r=rows.find(r=>r.key===key)
    const a=run(at(key==='丁辰'?r.no:r.yes))
    assert.equal(a.required.join(''),expected)
  }
})
test('甲未、庚巳核到支齐仍不固定先后，丙亥无唯一旺势保留未定',()=>{
  for(const name of ['wood','metal']){
    const a=run(sample(name))
    assert.equal(a.status,'未定')
    assert.ok(a.alternatives.length>=2)
  }
  const x=run(at(rows.find(r=>r.key==='丙亥').yes))
  assert.equal(x.status,'未定')
  assert.deepEqual(x.preferredElements,[])
})

test('四条常序与两条例外均能从历法进入，关键证据可回查',()=>{
  for(const [key,date,stem] of [['甲酉','1970-09-11','丁'],['丁辰','1970-04-17','甲'],
      ['丁午','1970-06-16','甲庚'],['庚申','1971-08-13','丁']]){
    const x=run(at(date+' 00:00'))
    assert.equal(x.branch,key+'.专段')
    assert.equal(x.required.join(''),stem)
    assert.ok(x.checks.some(c=>c.effect==='改变必要项'))
  }
  for(const [time,id] of [['1970-12-01 14:00','乙亥.木局待核'],['1970-02-16 04:00','丁寅.化木待核']]){
    const x=run(at(time))
    assert.deepEqual(x.blockedBy,[id])
    assert.equal(x.status,'未定')
  }
})
test('原解读项逐个给出实际来源、戊与冲破，仍保留未定',()=>{
  const m=run(sample('metal')),w=run(sample('wood')),d=run(sample('peer'))
  assert.ok(m.alternatives.length===4 && m.alternatives.every(a=>a.includes('段')))
  assert.match(m.details.join(' '),/子酉破/)
  assert.match(w.details.join(' '),/卯辰害/)
  assert.match(d.details.join(' '),/月干戊/)
  for(const n of [m,w,d]) assert.equal(n.status,'未定')
})
