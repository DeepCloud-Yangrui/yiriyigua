'use strict'

const FolkNumbers = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {wrap} = node ? require('./elements') : FolkElements
  const {cast,trigrams,trigramElements} = node ? require('./meihua') : (typeof FolkMeihua==='undefined'?{}:FolkMeihua)
  const {deriveClassic,deriveSeven} = node ? require('./classic') : FolkClassic
  const {defaultVersion,isFusion,makeContext} = node ? require('./context') : FolkContext

  // core-2.1 保留增强版的体用和变卦顺序，仅在第三、四步改用真正的下互和上互。
  function coreShifts(g,bazi) {
    const relationShift={'用生体':2,'体用比和':1,'体克用':0,'体生用':-1,'用克体':-2}[g.relation]
    const stages=['本卦体','本卦体','下互','上互','变卦上卦','变卦下卦','变卦上卦']
    const trigs=[g.body,g.body,g.mutual.lower,g.mutual.upper,g.newUpper,g.newLower,g.newUpper]
    return trigs.map((trigram,i)=>{
      const element=trigramElements[trigram-1]
      const baziShift=bazi.useful.includes(element)?1:bazi.avoid.includes(element)?-1:0
      // 按全程 2、4、6 步计数，后区第一步是全程第六步。
      const lineShift=(i+1)%2===0?g.line-1:0
      return {stage:stages[i],trigram,trigramName:trigrams[trigram-1],
        element,relationShift,baziShift,lineShift}
    })
  }

  function derive(chart,date,options={}) {
    const {context,version=context?.version??defaultVersion}=options
    if (!['classic-1','core-2.1'].includes(version) && !isFusion(version)) throw Error('未知推演版本')
    if (context) {
      if (context.date!==date) throw Error('目标日期与推演上下文不一致')
      if (context.version!==undefined && context.version!==version) throw Error('推演版本与上下文不一致')
      if (!isFusion(version) && context.time!=='12:00') throw Error('经典版与修正版只使用固定午时')
    }
    if (isFusion(version)) {
      const {deriveFusion}=node?require('./replay'):FolkReplay
      const ctx=context??makeContext(chart,date,options)
      if (ctx.chart!==chart) throw Error('所选命盘与推演上下文不一致')
      if (options.policy!==undefined && options.policy!==ctx.policy) throw Error('主术与推演上下文不一致')
      return deriveFusion(ctx)
    }
    if (version==='classic-1') return deriveClassic(chart,date)
    if ([options.school,context?.school].some(s=>s!==undefined && s!=='balance'))
      throw Error('修正版取数仅采用扶抑法')
    return deriveSeven(chart,date,{
      version,title:'修正版',body:'第一、二步取体卦',use:'本卦体用关系参与七步位置计算'
    },coreShifts)
  }
  return {wrap,cast,derive,deriveClassic,trigrams}
})()
if (typeof module !== 'undefined') module.exports = FolkNumbers
