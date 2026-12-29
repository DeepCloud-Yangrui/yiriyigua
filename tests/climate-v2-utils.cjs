'use strict'
const {chartFor}=require('../chart')
const {buildBazi}=require('../bazi-facts')
const cases=require('./fixtures/climate-v2-cases.json')
const natal=({date,time})=>buildBazi(chartFor({date,time,gender:'女'},'clock',Date.UTC(2026,11,29)))
const sample=id=>natal(cases[id])
const run=n=>require('../climate-need-v2').assessClimateV2(n,require('../climate-rules-v2').ruleForV2(n.dayStem,n.monthBranch))
module.exports={natal,sample,run}
