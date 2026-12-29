'use strict'

const FolkContext = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {chartFor} = node ? require('./chart') : FolkChart

  // The caller resolves daily/next once. Validate that civil date with the same
  // parser as a custom date, without advancing "next" again or reading a clock.
  function targetTime(date,time='12:00') {
    const {resolveTarget}=node ? require('./schedule') : FolkSchedule
    if (typeof date!=='string') throw Error('测算日期无效')
    resolveTarget(null,'custom',date)
    if (typeof time!=='string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      throw Error('请填写有效的北京时间，精确到分钟')
    const [hour,minute]=time.split(':').map(Number)
    // 紫微分早子 0、晚子 12。梅花均取子 1，仍用北京时间当日的农历日期。
    const index=Math.floor((hour+1)/2)
    return {date,time,hour,minute,index,hourNumber:index%12+1}
  }

  function makeContext(input,target,options={},now=Date.now()) {
    const raw=typeof target==='string'?target:target?.date
    const clock=targetTime(raw,options.time)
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
      ...clock, dateMode,
      version, school:'balance', casting:'time'
    }
  }
  return {makeContext,targetTime}
})()
if (typeof module !== 'undefined') module.exports = FolkContext
