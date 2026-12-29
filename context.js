'use strict'

const FolkContext = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {chartFor} = node ? require('./chart') : FolkChart
  const registry=node?require('./rule-versions'):
    (typeof FolkRuleVersions==='undefined'?null:FolkRuleVersions)
  // 旧包可独立运行。新版执行文件缺失时拒绝指定的版本，不能静默改版。
  const isFusion=registry?.isFusion??(version=>version==='fusion-1')
  const defaultVersion='fusion-2.0'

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

  function positiveInt(raw,label) {
    const n=typeof raw==='string' && /^\d+$/.test(raw)?Number(raw):raw
    if (!Number.isInteger(n) || n<1 || n>9999) throw Error(label+'须为 1 至 9999 的整数')
    return n
  }

  // 无需出生盘即可预览。重建数组和观察记录，不保留表单对象的引用。
  function castingOptions({policy='combined',casting='time',report,external={}}) {
    if (!['combined','meihua','bazi','ziwei'].includes(policy)) throw Error('主术选择无效')
    if (!['time','numbers'].includes(casting)) throw Error('起卦方式无效')
    let pair=null
    if (casting==='numbers') {
      if (!Array.isArray(report) || report.length!==2) throw Error('报数起卦需要两个整数')
      pair=[positiveInt(report[0],'第一个报数'),positiveInt(report[1],'第二个报数')]
    }
    if (!external || typeof external!=='object' || Array.isArray(external)) throw Error('外应记录无效')
    const {text='',time='',enabled=false,value:raw}=external
    if (typeof text!=='string' || typeof enabled!=='boolean') throw Error('外应原文或偏移开关无效')
    if (time!=='') {
      try {
        if (typeof time!=='string' || time.length!==16 || time[10]!==' ') throw Error()
        targetTime(time.slice(0,10),time.slice(11))
      } catch { throw Error('外应记录时刻请填写有效的北京时间，格式为 YYYY-MM-DD HH:mm') }
    }
    if (enabled && pair) throw Error('报数起卦时不能启用外应偏移')
    const value=!enabled && (raw==null || raw==='')?null:positiveInt(raw,'外应偏移')
    return {policy,casting,report:pair,external:{text,time,enabled,value},offset:enabled?value:0}
  }

  function makeContext(input,target,options={},now) {
    const raw=typeof target==='string'?target:target?.date
    const clock=targetTime(raw,options.time)
    const {dateMode=target?.dateMode??'custom',version=defaultVersion,mode=input.mode??'clock'}=options
    if (!['daily','next','custom'].includes(dateMode)) throw Error('测算日期来源无效')
    if (!['core-2.1','classic-1'].includes(version) && !isFusion(version)) throw Error('推演版本无效')
    if (registry && !registry.available(version)) throw Error('当前版本的执行模块未载入，请检查文件或切回其他版本')
    if (options.school!==undefined && options.school!=='balance') throw Error('模拟取数的八字判断只采用扶抑法')

    const casting=isFusion(version)?castingOptions(options):{casting:'time'}

    // Changing a target does not replace the selected birth chart. A different
    // birth time basis requires fresh input so that both calendars are recomputed.
    const chart=input.times ? input : chartFor(input,mode,now)
    if (chart.mode!==mode || !chart.times[mode]) throw Error('时间口径改变后请重新排盘')
    return {
      chart, gender:chart.gender, mode, birth:chart.times.clock, selected:chart.times[mode],
      ...clock, dateMode,
      version, school:'balance', ...casting
    }
  }
  return {defaultVersion,isFusion,makeContext,targetTime,castingOptions}
})()
if (typeof module !== 'undefined') module.exports = FolkContext
