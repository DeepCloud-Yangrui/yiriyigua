const test = require('node:test')
const assert = require('node:assert/strict')
const {chartFor,baziAnalyze} = require('../chart')
const {cast,derive} = require('../numbers')
const core = require('./fixtures/core-2.1.json')
const c = chartFor(core.birth,'clock')

test('睽的上下互由二三四、三四五爻重建，第三步下离、第四步上坎',()=>{
  const r=derive(c,core.date,{version:core.version})
  const g=r.gua
  assert.deepEqual(g.bits,[1,1,0,1,0,1])
  assert.deepEqual(g.mutual.bits,[1,0,1,0,1,0])
  assert.deepEqual([g.mutual.lower,g.mutual.upper,g.mutual.name],[3,6,'水火既济'])
  assert.equal(r.steps.map(s=>s.trigramName).join(''),core.trigrams)
  assert.deepEqual(r.steps.map(s=>s.element),['金','金','火','水','土','金','土'])
  assert.equal(g.relation,'用克体')
})

test('偶数步动爻修正按全程步号，第六步为后区第一次',()=>{
  const r=derive(c,core.date,{version:core.version})
  assert.deepEqual(r.steps.map(s=>s.modulation.lineShift),[0,3,0,3,0,3,0])
  assert.equal(r.steps[1].finalTotal,r.steps[1].baseTotal)
  assert.deepEqual(r.bazi.score,{木:7,火:8,土:7,金:7,水:3})
  assert.equal(r.bazi.support,core.support)
  assert.equal(r.bazi.drain,core.drain)
  assert.equal(r.bazi.activeSchool,'balance')
  for(const s of r.steps){
    assert.equal(s.level,'仅供解读')
    assert.doesNotMatch(s.reasons.join(''),/主选|避开|次选/)
  }
})

test('反例 B 翻转，木火土金水分数全部且只计算一次',()=>{
  const b=chartFor({date:'2000-08-02',time:'16:00',gender:'女'},'clock')
  assert.deepEqual(b.pillars,['庚辰','癸未','壬辰','戊申'])
  const a=baziAnalyze(b.pillars,core.date)
  assert.deepEqual(a.score,{木:5,火:2,土:12,金:5,水:9})
  assert.equal(a.score.木*2+a.score.火,12) // 旧式重复我生，漏了克我
  assert.deepEqual([a.support,a.drain,a.strength],[14,19,'偏弱'])
  assert.deepEqual(a.useful,['水','金'])
  assert.deepEqual(new Set(a.avoid),new Set(['木','火','土']))
  assert.equal(a.support+a.drain,Object.values(a.score).reduce((x,y)=>x+y,0))
})

test('流派激活状态唯一，错误流派无法静默切回扶抑',()=>{
  for(const school of ['balance','seasonal','structure']){
    const b=baziAnalyze(c.pillars,core.date,{school})
    assert.equal(b.activeSchool,school)
    assert.deepEqual(Object.keys(b.schools).filter(k=>b.schools[k].active),[school])
    assert.deepEqual(b.useful,b.schools[school].useful)
  }
  for(const school of ['unknown','toString',''])
    assert.throws(()=>baziAnalyze(c.pillars,core.date,{school}),/流派/)
})

test('每个日主的五类关系完整，偏旺和相当均不遗漏任何一侧',()=>{
  const {relationOf,balanceOf}=require('../elements')
  for(const e of '木火土金水'){
    assert.deepEqual([...'木火土金水'].map(x=>relationOf(e,x)).sort(),
      ['同我','生我','我生','我克','克我'].sort())
    const score={木:1,火:1,土:1,金:1,水:1,[e]:3}
    const strong=balanceOf(score,e)
    assert.equal(strong.strength,'偏旺')
    assert.deepEqual([strong.support,strong.drain],[4,3])
    assert.deepEqual(strong.useful.map(x=>relationOf(e,x)).sort(),['我生','我克','克我'].sort())
    assert.deepEqual(strong.avoid.map(x=>relationOf(e,x)).sort(),['同我','生我'].sort())
    const tie=balanceOf({...score,[e]:2},e)
    assert.deepEqual([tie.strength,tie.useful,tie.avoid],['相当',[],[]])
  }
})

test('六种动爻的修正与一基位置逐步复算',()=>{
  const lines=new Set()
  for(let day=1;day<=30;day++){
    const date='2025-11-'+String(day).padStart(2,'0')
    const g=cast(date)
    const r=derive(c,date,{version:core.version})
    lines.add(g.line)
    for(const [i,s] of r.steps.entries()){
      const relation={'用生体':2,'体用比和':1,'体克用':0,'体生用':-1,'用克体':-2}[g.relation]
      const bazi=['木','火'].includes(s.element)?1:-1
      const delta=relation+bazi+(i%2===1?g.line-1:0)
      assert.equal(s.finalTotal,s.total+delta)
      assert.equal(s.index,s.finalTotal%s.poolLength || s.poolLength)
      assert.equal(s.remaining[s.index-1],s.value)
    }
  }
  assert.equal(lines.size,6)
})

test('日期范围、上下文版本和扶抑法不得被隐式改写',()=>{
  for(const date of ['1900-12-31','2101-01-01']) assert.throws(()=>cast(date),/日期/)
  const context={date:core.date,time:'12:00',version:'classic-1'}
  assert.equal(derive(c,core.date,{context}).version,'classic-1')
  assert.throws(()=>derive(c,core.date,{version:'core-2.1',context}),/版本/)
  assert.throws(()=>derive(c,core.date,{version:core.version,school:'seasonal'}),/扶抑/)
  assert.throws(()=>derive(c,core.date,{context:{...context,version:'core-2.1',school:'structure'}}),/扶抑/)
})
