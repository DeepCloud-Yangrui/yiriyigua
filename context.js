'use strict'

const FolkContext = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {chartFor} = node ? require('./chart') : FolkChart

  // The caller resolves daily/next once. Validate that civil date with the same
  // parser as a custom date, without advancing "next" again or reading a clock.
  function makeContext(input,target,options={},now=Date.now()) {
    const {resolveTarget}=node ? require('./schedule') : FolkSchedule
    const raw=typeof target==='string'?target:target?.date
    const {date}=resolveTarget(null,'custom',raw)
    const {dateMode=target?.dateMode??'custom',version='core-2.1',mode=input.mode??'clock'}=options
    if (!['daily','next','custom'].includes(dateMode)) throw Error('测算日期来源无效')
    if (!['core-2.1','classic-1'].includes(version)) throw Error('推演版本无效')
    if (options.school!==undefined && options.school!=='balance') throw Error('修正版只采用扶抑法')

    // Changing a target does not replace the selected birth chart. A different
    // birth time basis requires fresh input so that both calendars are recomputed.
    const chart=input.times ? input : chartFor(input,mode,now)
    if (chart.mode!==mode || !chart.times[mode]) throw Error('时间口径改变后请重新排盘')
    return {
      chart, gender:chart.gender, mode, birth:chart.times.clock, selected:chart.times[mode],
      date, dateMode, time:'12:00', hour:12, minute:0, index:6, hourNumber:7,
      version, school:'balance', casting:'time'
    }
  }
  return {makeContext}
})()
if (typeof module !== 'undefined') module.exports = FolkContext
