'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const rows=require('./fixtures/climate-v2-rules.json')
const {natal,run}=require('./climate-v2-utils.cjs')
const {ruleFor}=require('../climate-rules')
const {assessClimate}=require('../climate-need')
const focus='甲丑 乙申 丙寅 丙卯 丙巳 丙戌 丁巳 丁申 丁子 辛午 壬酉 癸丑'.split(' ')
const fields=a=>[a.required,a.pending,a.status,a.preferredElements]
for(const {key,yes,no} of rows.filter(r=>r.group==='A')){
  test(key+' 明文配置成立、反例和藏干不全',()=>{
    for(const [value,stamp] of [[true,yes],[false,no]]){
      const [date,time]=stamp.split(' '),n=natal({date,time})
      assert.equal(n.dayStem+n.monthBranch,key)
      const b=run(n)
      assert.equal(b.checks.find(c=>c.id===key+'.专段')?.value,value)
      if(!focus.includes(key)) assert.deepEqual(fields(b),fields(assessClimate(n,ruleFor(...key,'conditions-1'))))
      if(value) assert.ok(b.checks.every(c=>c.factIds.length&&c.sourceIds.length))
      delete n.pillars[0].hidden
      assert.equal(run(n).status,'未定')
    }
  })
}
