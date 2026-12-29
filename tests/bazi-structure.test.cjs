'use strict'

const test=require('node:test')
const assert=require('node:assert/strict')
const {buildBazi,structureEvidence,bridgeEvidence}=require('../bazi')
const build=(...pillars)=>buildBazi({pillars})

function trace(natal,record,id) {
  const root={bazi:{facts:{natal}}}
  assert.ok(record.sourceIds.includes(id))
  assert.ok(record.factIds.length)
  for (const path of record.factIds) assert.notEqual(path.split('.').reduce((p,k)=>p?.[k],root),undefined,path)
}

test('甲戌丁癸并用，丁的唯一月支根与戊本气位置分开记录。午另有根时保留支持',()=>{
  const single=build('甲寅','庚戌','甲寅','丁酉')
  const before=structuredClone(single)
  const r=structureEvidence(single)
  assert.deepEqual([r.mainStem,r.mainElement,r.visibleIndices],['戊','土',[]])
  assert.deepEqual(r.rootIndices,[0,1,2])
  assert.deepEqual(r.rootIndicesByStem.丁,[1])
  assert.deepEqual(r.breaks.map(b=>[b.label,b.indices]),[['酉戌害',[1,3]]])
  for (const evidence of [r,...r.breaks]) trace(single,evidence,'bazi-structure')
  assert.deepEqual(single,before)
  const other=structureEvidence(build('甲午','庚戌','甲寅','丁酉'))
  assert.deepEqual(other.rootIndicesByStem.丁,[0,1])
  assert.deepEqual(other.breaks.map(b=>b.type),['害'])
  const intact=structureEvidence(build('甲寅','庚戌','甲寅','丁卯'))
  assert.deepEqual(intact.rootIndicesByStem.丁,[1])
  assert.deepEqual(intact.breaks,[])
})

test('月支只采纳成立的冲刑害破。与月支无关、半合、合而未化及重复关系不追加',()=>{
  const n=build('戊辰','庚戌','甲寅','丁卯')
  const clash=n.relations.find(r=>r.type==='冲')
  n.relations.push(structuredClone(clash))
  const result=structureEvidence(n)
  assert.deepEqual(result.visibleIndices,[0])
  assert.deepEqual(result.breaks.map(b=>[b.type,b.indices]),[['冲',[0,1]]])
  const only=structureEvidence(build('甲子','甲午','甲子','甲子'))
  assert.equal(only.monthOnlyRoot,true)
  assert.deepEqual(only.rootIndices,[1])
  assert.equal(only.breaks.length,3)
  for (const [year,month,type] of [['甲辰','戊辰','刑'],['乙未','庚戌','破']]) {
    const r=structureEvidence(build(year,month,'甲子','甲子'))
    assert.deepEqual(r.breaks.map(b=>b.type),[type])
  }
})

test('通关按两端明干去重，藏丙不当作火透。中间已透与第二条备选均可追溯',()=>{
  const n=build('甲寅','戊辰','甲寅','戊辰')
  const before=structuredClone(n)
  const b=bridgeEvidence(n)
  assert.equal(b.paths.length,1)
  const [p]=b.paths
  assert.deepEqual([p.from,p.via,p.to,p.visible],['木','火','土',false])
  assert.deepEqual([p.fromIndices,p.viaIndices,p.toIndices],[[0,2],[],[1,3]])
  for (const record of [b,p]) trace(n,record,'bazi-bridge')
  assert.deepEqual(n,before)
  const shown=bridgeEvidence(build('甲寅','戊辰','甲寅','丙子')).paths
  assert.equal(shown.length,1)
  assert.equal(shown[0].visible,true)
  assert.deepEqual(shown[0].viaIndices,[3])
  const more=bridgeEvidence(build('甲寅','戊辰','甲寅','庚申')).paths
  assert.deepEqual(more.map(p=>[p.from,p.via,p.to]),[['木','火','土'],['金','水','木']])
  assert.deepEqual(bridgeEvidence(build('甲子','甲午','甲子','甲子')).paths,[])
})

test('原局缺失不补格局或通关事实，月支藏干缺失不能据此认定没有根',()=>{
  for (const n of [null,{},build('甲寅','庚戌','甲寅','丁酉')]) {
    if (n?.pillars) delete n.pillars[1].hidden
    const s=structureEvidence(n)
    assert.equal(s.available,false)
    assert.deepEqual(s.breaks,[])
    assert.deepEqual(s.rootIndices,[])
    assert.ok(s.reason)
  }
  for (const n of [null,{},build('甲寅','庚戌','甲寅','丁酉')]) {
    if (n?.pillars) delete n.pillars[2].stem
    const b=bridgeEvidence(n)
    assert.equal(b.available,false)
    assert.deepEqual(b.paths,[])
    assert.ok(b.reason)
  }
})
