const test = require('node:test')
const assert = require('node:assert/strict')
const {targetTime,makeContext} = require('../context')
const {cast,castTime,deriveGua} = require('../meihua')
const {derive} = require('../numbers')
const date='2025-11-01'

test('午时全月覆盖与十二时辰对照，时间法不会覆盖全部 384 种组合',()=>{
  const noon=new Set(), all=new Set(), noonLines=new Set(), allLines=new Set()
  for (let day=1;day<=30;day++){
    const d='2025-11-'+String(day).padStart(2,'0')
    for (let hour=0;hour<24;hour+=2){
      const g=castTime(targetTime(d,String(hour).padStart(2,'0')+':00'))
      all.add(g.name)
      allLines.add(g.name+g.line)
      if (hour===12) {
        assert.deepEqual(g,cast(d))
        noon.add(g.name)
        noonLines.add(g.name+g.line)
      }
    }
  }
  assert.deepEqual([noon.size,noonLines.size,all.size,allLines.size],[8,24,64,192])
})

test('三四爻换体用，体卦保持原位，变后只重算动卦与原体的关系',()=>{
  const three=deriveGua(3,2,3), four=deriveGua(3,2,4)
  assert.deepEqual([three.body,three.use,three.newUpper,three.newUse],[3,2,3,1])
  assert.deepEqual([four.body,four.use,four.newLower,four.newUse],[2,3,2,7])
  assert.deepEqual([three.lineName,three.relation,three.newRelation],['六三','体克用','体克用'])
  assert.deepEqual([four.lineName,four.relation,four.newRelation],['九四','用克体','用生体'])
})

test('六十四卦逐爻翻转，自下而上校验六爻、动爻阴阳和互卦取爻',()=>{
  const lines=['','111','110','101','100','011','010','001','000']
  const names=new Set(), changed=new Set()
  for (let u=1;u<=8;u++) for (let l=1;l<=8;l++) for (let n=1;n<=6;n++) {
    const g=deriveGua(u,l,n), bits=lines[l]+lines[u]
    names.add(g.name)
    changed.add(g.changed)
    assert.equal(g.bits.join(''),bits)
    assert.equal(g.after.join(''),lines[g.newLower]+lines[g.newUpper])
    assert.deepEqual(g.after.flatMap((v,i)=>v!==g.bits[i]?[i+1]:[]),[n])
    assert.equal(g.lineNature,bits[n-1]==='1'?'阳':'阴')
    const titles=bits[n-1]==='1'?['初九','九二','九三','九四','九五','上九']:['初六','六二','六三','六四','六五','上六']
    assert.equal(g.lineName,titles[n-1])
    const from=bits==='000000'||bits==='111111'?g.after:g.bits
    assert.deepEqual(g.mutual.bits,[from[1],from[2],from[3],from[2],from[3],from[4]])
    assert.equal(g.mutual.bits.join(''),lines[g.mutual.lower]+lines[g.mutual.upper])
  }
  assert.deepEqual([names.size,changed.size],[64,64])
})

test('乾坤纯卦默认从变卦取互，仍可对照本卦常规取互',()=>{
  for(const [n,name,mutual] of [[1,'乾为天','风火家人'],[8,'坤为地','雷水解']]){
    const g=deriveGua(n,n,3)
    assert.deepEqual([g.mutual.source,g.mutual.name],['变卦',mutual])
    assert.deepEqual([g.ordinaryMutual.source,g.ordinaryMutual.name],['本卦',name])
    assert.deepEqual(deriveGua(n,n,3,'ordinary').mutual,g.ordinaryMutual)
  }
  assert.equal(deriveGua(3,3,4).mutual.source,'本卦')
})

test('早子晚子在紫微分开，梅花均取子一，指定时刻不能进入固定午时取数',()=>{
  const birth={date:'2000-08-16',time:'04:00',gender:'女',mode:'clock'}
  const at=Date.parse('2026-12-23T00:00:00Z')
  const ctx=makeContext(birth,date,{version:'core-2.1',time:'23:45'},at)
  assert.deepEqual([ctx.hour,ctx.minute,ctx.time,ctx.index,ctx.hourNumber,ctx.birth.hour],[23,45,'23:45',12,1,4])
  assert.throws(()=>derive(ctx.chart,date,{context:ctx}),/午时/)
  for(const [time,index,number,branch] of [
    ['00:59',0,1,'子'],['01:00',1,2,'丑'],['10:59',5,6,'巳'],['11:00',6,7,'午'],
    ['12:59',6,7,'午'],['13:00',7,8,'未'],['22:59',11,12,'亥'],['23:00',12,1,'子']
  ]){
    const clock=targetTime(date,time), g=castTime(clock)
    assert.deepEqual([clock.index,clock.hourNumber,g.hourNumber,g.hourBranch,g.time],[index,number,number,branch,time])
    assert.deepEqual([g.yearBranch,g.yearNumber,g.month,g.day,g.sum,g.total],['巳',6,9,12,27,27+number])
  }
  const late=castTime(ctx)
  assert.deepEqual([late.upper,late.lower,late.line,late.name],[3,4,4,'火雷噬嗑'])
  assert.deepEqual(castTime(targetTime(date)),cast(date))
})

test('年月日时整除时取八与六，闰月十五、十六均保留原月号',()=>{
  const g=castTime(targetTime(date,'09:00')) // 27 + 6 = 33
  assert.deepEqual([g.total,g.lower,g.line],[33,1,3])
  const eight=castTime(targetTime(date,'08:00')) // 27 + 5 = 32
  const six=castTime(targetTime(date,'16:00')) // 27 + 9 = 36
  assert.deepEqual([eight.lower,six.line],[8,6])
  for(const [d,day] of [['2025-08-08',15],['2025-08-09',16]]){
    const leap=castTime(targetTime(d,'23:59'))
    assert.deepEqual([leap.leap,leap.month,leap.day],[true,6,day])
  }
})

test('无效卦数、爻位、测算时分、日期及冲突的时辰字段均被拒绝',()=>{
  for(const args of [[0,2,3],[8,9,6],['1',2,4],[1,2,0],[1,2,7],[1,2,3.5],[1,2,3,'unknown']])
    assert.throws(()=>deriveGua(...args),/卦|爻|规则/)
  for(const time of ['24:00','12:60','1:08','12:00:05','',null,['12:00']])
    assert.throws(()=>targetTime(date,time),/时/)
  for(const d of ['2025-02-29','2101-01-01',[date]]) assert.throws(()=>targetTime(d),/日期/)
  for(const bad of [{hour:23},{minute:15},{index:7},{hourNumber:8}])
    assert.throws(()=>castTime({...targetTime(date),...bad}),/时/)
})
