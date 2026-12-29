const test=require('node:test')
const assert=require('node:assert/strict')
const {cast}=require('../meihua')
const {lineEntry}=require('../sources')
test('午时全部 24 个组合都有逐爻短引，未收录位置不借用相邻爻辞',()=>{
  const cases=new Set()
  for(let day=1;day<=30;day++){
    const g=cast('2025-11-'+String(day).padStart(2,'0'))
    const entry=lineEntry(g.name,g.line)
    assert.ok(entry.quote && entry.meaning && entry.source)
    assert.ok(entry.title.includes(g.bits[g.line-1]?'九':'六'))
    cases.add(entry.source)
  }
  assert.equal(cases.size,24)
  assert.equal(lineEntry('火泽睽',1).title,'初九')
  assert.equal(lineEntry('火泽睽',7),null)
  assert.equal(lineEntry('不存在',1),null)
  assert.equal(lineEntry('火泽睽',4).quote,'睽孤，遇元夫，交孚，厉无咎。')
})
