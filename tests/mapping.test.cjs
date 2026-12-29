const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext} = require('../context')
const {deriveGua} = require('../meihua')
const fusion = require('../fusion')
const {buildPool,stepSpec,rankPool,referenceTables} = require('../mapping')
const core = require('./fixtures/core-2.1.json')
const example=fusion.collect(makeContext(core.birth,core.date,{},Date.parse('2026-12-23T00:00:00Z')))
const gua=example.meihua.facts.gua
const front=buildPool('front')
const values=rows=>rows.map(c=>c.value)
const choice=(...values)=>values.map(v=>front[v-1])
const first=stepSpec(gua,1)

test('两区候选全覆盖，个位 0 对应土，跨区同号互不影响',()=>{
  for (const [zone,n] of [['front',35],['back',12]]) {
    const pool=buildPool(zone)
    assert.deepEqual(values(pool),Array.from({length:n},(_,i)=>i+1))
    assert.ok(pool.every(c=>c.zone===zone && c.tail===c.value%10))
    assert.equal(pool.map(c=>c.element).join(''),'水火木金土'.repeat(7).slice(0,n))
    pool.pop()
    assert.equal(buildPool(zone).length,n)
  }
  assert.throws(()=>buildPool('middle'),/分区/)
})

test('尾数相同但来源不同，河图和软件扩展可追溯，九宫与卦序只供对照',()=>{
  assert.deepEqual(choice(1,10,11,20).map(c=>[c.tail,c.element,c.sourceId]),[
    [1,'水','mapping-hetu'],[0,'土','mapping-hetu'],[1,'水','mapping-tail'],[0,'土','mapping-tail']
  ])
  assert.deepEqual(referenceTables.luoshu,[[4,9,2],[3,5,7],[8,1,6]])
  assert.equal(referenceTables.earlier,'乾兑离震巽坎艮坤')
  assert.equal(referenceTables.later,'坎坤震巽中乾兑艮离')
  assert.deepEqual(rankPool(choice(11,1),first,example).map(c=>c.keys),[[4,0,1,1],[4,0,1,1]])
})

test('睽的七步，原用克体时第二步仍看体，下互上互与变后动卦分别可查',()=>{
  const steps=Array.from({length:7},(_,i)=>stepSpec(gua,i+1))
  assert.deepEqual(steps.map(s=>s.index),[1,2,3,4,5,6,7])
  assert.deepEqual(steps.map(s=>s.local),[1,2,3,4,5,1,2])
  assert.deepEqual(steps.map(s=>s.zone),['front','front','front','front','front','back','back'])
  assert.deepEqual(steps.map(s=>s.trigram),[2,2,3,6,7,3,7])
  assert.equal(steps.map(s=>s.trigramName+s.element).join(''),'兑金兑金离火坎水艮土离火艮土')
  assert.ok(steps.every(s=>s.stage && s.reason))
  for (const [index,pattern] of [[2,/用克体/],[3,/下互克体/],[4,/体生上互/],[5,/离火.*艮土/],[7,/离火/]])
    assert.match(steps[index-1].reason,pattern)
  for (const index of [0,8,1.5,'1']) assert.throws(()=>stepSpec(gua,index),/步/)
})

test('第二步只在用克体时取体，变前变后看动卦，乾坤按取互来源记录',()=>{
  // 兑金为体，离火、艮土、坎水、震木、乾金分别克体、生体、体生、体克、比和。
  for (const [upper,expected] of [[3,2],[7,7],[6,6],[4,4],[1,1]]) {
    const g=deriveGua(upper,2,4)
    assert.equal(stepSpec(g,2).trigram,expected)
    assert.ok(stepSpec(g,2).reason.includes(g.relation))
  }
  const below=deriveGua(3,2,1)
  assert.deepEqual([5,6,7].map(i=>stepSpec(below,i).trigram),[6,2,6])
  const pure=deriveGua(8,8,2)
  assert.match(stepSpec(pure,3).reason,/变卦/)
  assert.equal(stepSpec(pure,3).trigram,4)
})

test('同一输入多次复算不变，不改原池，A 的冲突、制约与日干细分逐列可查',()=>{
  const pool=choice(5,4,3,2,1,8)
  const before=structuredClone({pool,example})
  const ranked=rankPool(pool,first,example)
  assert.deepEqual(ranked.map(c=>[c.value,c.keys]),[
    [3,[1,0,1,0]],[8,[1,0,1,0]],[2,[3,0,1,1]],[5,[3,0,1,1]],[4,[4,0,0,1]],[1,[4,0,1,1]]
  ])
  assert.ok(ranked.every(c=>c.eligible && c.dayReason))
  assert.deepEqual(rankPool(pool.toReversed(),first,example),ranked)
  assert.deepEqual(rankPool(pool,first,example,'combined'),ranked)
  assert.deepEqual({pool,example},before)
  assert.deepEqual(values(rankPool(pool,first,example,'meihua')),[3,8,5,2,4,1])
  assert.deepEqual(values(rankPool(pool,first,example,'bazi')),[3,8,2,5,4,1])
  assert.deepEqual(values(rankPool(pool,stepSpec(gua,4),example)),[3,8,2,5,1,4])
  assert.throws(()=>rankPool(pool,first,example,'other'),/主术/)
})

// 测试只替换意见，保留实际去重、分术裁决与排序。每行依次为梅花、八字、紫微。
function table(t,rows) {
  const systems=['meihua','bazi','ziwei']
  t.mock.method(fusion,'opinions',(r,zone,step,subject)=>rows[subject].map((entry,i)=>{
    const [direction,usage='参与计算']=entry.split('/')
    const system=systems[i%3], id=system+'.'+subject+i
    return {id,originId:id,subject,system,direction,usage,layer:'合成',factIds:[id],ruleId:id,sourceId:id}
  }))
}

test('合成候选只改八字，或只改紫微禄忌，先改变排序再取出',t=>{
  const rows={
    水:['中性','中性','中性'],火:['中性','支持','中性'],
    木:['中性','中性','制约'],金:['中性','中性','支持'],土:['支持','支持','中性']
  }
  table(t,rows)
  const rank=()=>values(rankPool(choice(1,2,3,4,5),first,example))
  assert.deepEqual(rank(),[5,4,2,1,3])
  rows.火[1]='制约'
  assert.deepEqual(rank(),[5,4,1,2,3])
  rows.木[2]='支持'
  assert.deepEqual(rank(),[5,4,3,1,2])
  rows.木[2]='支持/仅作解读'
  assert.deepEqual(rank(),[5,4,1,3,2])
  rows.木[2]='制约/仅作解读'
  assert.deepEqual(rank(),[5,4,1,3,2])
})

test('流日甲木只按有效八字方向细分，取象优先，冲突与解读项不借日干重入',t=>{
  const rows={木:['支持','支持','中性'],火:['支持','支持','中性'],金:['支持','支持','中性']}
  table(t,rows)
  const rank=()=>rankPool(choice(2,3,4),first,example)
  assert.deepEqual(values(rank()),[4,3,2])
  for (const e of '木火金') rows[e]=['中性','制约','中性']
  assert.equal(rank().find(c=>c.value===3).keys[3],2)
  for (const e of '木火金') rows[e]=['支持','制约','中性']
  const conflict=rank().find(c=>c.value===3)
  assert.equal(conflict.keys[3],1)
  assert.match(conflict.dayReason,/冲突/)
  for (const e of '木火金') rows[e]=['支持','支持/仅作解读','中性']
  const ignored=rank()
  assert.deepEqual(values(ignored),[4,2,3])
  assert.ok(ignored.every(c=>c.keys[3]===1 && c.decision.directions.bazi==='无法判断'))
})

test('主术在同类内依次支持、中性、制约、未知，内部冲突保留，三术全未知不可选',t=>{
  table(t,{
    水:['支持','制约','无法判断'],火:['支持','制约','制约'],
    木:['支持','制约','中性'],金:['支持','制约','支持'],土:['无法判断','无法判断','无法判断']
  })
  const ranked=rankPool(choice(1,2,3,4,5),first,example,'ziwei')
  assert.deepEqual(ranked.map(c=>[c.value,c.keys[1],c.eligible]),
    [[4,0,true],[3,1,true],[2,2,true],[1,3,true],[5,3,false]])
  assert.equal(ranked.at(-1).decision.category,'资料不足')
  assert.equal(ranked.at(-1).keys[0],5)
})

test('主术内部禄忌冲突不能当单向支持，流日不得替它裁决',t=>{
  table(t,{木:['中性','支持','支持','中性','中性','制约']})
  const [row]=rankPool(choice(3),first,example,'ziwei')
  assert.deepEqual(row.keys,[3,3,1,1])
  assert.equal(row.decision.directions.ziwei,'内部冲突')
})

test('核心术数缺失时停止融合，部分可用仍保留，拒绝跨区或重复候选',()=>{
  const rank=r=>rankPool(choice(1),first,r)
  for (const key of ['meihua','bazi','ziwei']) {
    assert.throws(()=>rank({...example,missing:[key]}),/资料|缺失|不可用/)
    assert.throws(()=>rank({...example,[key]:null}),/资料|缺失|不可用/)
    assert.throws(()=>rank({...example,[key]:{...example[key],status:'不可用'}}),/资料|缺失|不可用/)
    assert.equal(rank({...example,[key]:{...example[key],status:'部分可用'}}).length,1)
  }
  assert.throws(()=>rankPool(buildPool('back'),first,example),/分区|候选/)
  assert.throws(()=>rankPool(choice(1,1),first,example),/重复/)
  assert.throws(()=>rankPool([{...front[0],element:'木'}],first,example),/五行|候选/)
})
