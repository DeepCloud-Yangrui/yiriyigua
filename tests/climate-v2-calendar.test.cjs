'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {sample,natal}=require('./climate-v2-utils.cjs')
const {collectEvidence}=require('../climate-evidence')
const {evaluatePredicate:check}=require('../climate-predicates')
const {lunarAt}=require('../chart')
test('夏至、大暑前后按北京秒界列注家时段，不能冒充底本半月',()=>{
  for(const [term,date] of [['夏至','2000-06-21'],['大暑','2000-07-22']]){
    const n=natal({date,time:'12:00'}),f=collectEvidence(n)
    const d=lunarAt(f.clock).getJieQiTable()[term].toYmdHms()
    const ms=Date.parse(d.replace(' ','T')+'Z')
    const at=t=>{
      const m=new Date(t)
      return check(term,{...f,clock:{...f.clock,date:m.toISOString().slice(0,10),hour:m.getUTCHours(),minute:m.getUTCMinutes(),second:m.getUTCSeconds()}})
    }
    assert.equal(at(ms-1000).value,false)
    assert.equal(at(ms).value,true)
    assert.equal(at(ms+1000).value,true)
    const minute=Math.floor(ms/60000)*60000
    assert.equal(at(minute-60000).value,false)
    assert.equal(at(minute+60000).value,true)
    assert.equal(check('半月',f).value,null)
    assert.equal(check(term,{...f,clock:null}).value,null)
  }
})
test('时钟与月令冲突停止；日期不明不跨年猜界点',()=>{
  const f=collectEvidence(natal({date:'2000-06-14',time:'12:00'}))
  assert.throws(()=>check('夏至',{...f,key:'乙未'}),/不符/)
  assert.equal(check('夏至',{...f,clock:{}}).value,null)
})
