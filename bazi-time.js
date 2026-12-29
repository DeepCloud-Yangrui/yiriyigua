'use strict'

const FolkBaziTime = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {lunarAt,cycle,stemElements} = node ? require('./chart') : FolkChart
  const {targetTime} = node ? require('./context') : FolkContext
  const {tenGod,relationsFor} = node ? require('./bazi-facts') : FolkBaziFacts
  const positions=['年柱','月柱','日柱','时柱','大运','流年','流月','流日','流时']
  const keys=['yun','year','month','day','hour']
  const yunSect=1, daySect=2
  const minuteOf=solar=>solar.toYmdHms().slice(0,16)

  function unavailable(reason) {
    return {status:'不可用',warnings:[reason],facts:{yun:null,layers:[]},findings:[]}
  }

  function chartMatches(natal,ctx) {
    const chart=natal?.chart, birth=chart?.times?.clock
    const selected=ctx?.chart
    if (!birth || !selected || !ctx.birth || !Array.isArray(chart.pillars) ||
        !Array.isArray(selected.pillars) || typeof birth.time!=='string') return false
    return ['男','女'].includes(chart.gender) && chart.gender===ctx.gender && chart.gender===selected.gender &&
      chart.mode===ctx.mode && chart.mode===selected.mode &&
      birth.date===ctx.birth.date && birth.time===ctx.birth.time &&
      chart.pillars.length===4 && selected.pillars.length===4 &&
      chart.pillars.every((p,i)=>cycle.includes(p) && p===selected.pillars[i]) &&
      natal.dayStem===chart.pillars[2][0]
  }

  function yunAt(chart,instant,warnings) {
    const gender=chart.gender==='男'?1:0
    // 起运从原始北京时间取交节间隔。真太阳时修正只影响本命日时柱。
    const original=lunarAt(chart.times.clock).getEightChar()
    original.setSect(daySect)
    const yun=original.getYun(gender,yunSect)
    const duration=yun.getStartYear()+'年'+yun.getStartMonth()+'个月'+
      yun.getStartDay()+'天'+yun.getStartHour()+'小时'
    const info={gender,yunSect,daySect,direction:yun.isForward()?'顺行':'逆行',
      duration,current:null,source:chart.sources.bazi}
    const first=yun.getStartSolar?.()
    if (!first?.toYmdHms || !first.nextYear) {
      warnings.push('大运仅有年表，无法按分钟判定交运，保留其余时间层。')
      return {...info,precision:'年',start:null}
    }
    info.start=minuteOf(first)
    info.precision='分钟'
    if (instant<info.start) {
      warnings.push('尚未起运，当前无大运。')
      return info
    }

    // 库返回的年表只定位干支。各运从首次交运起整十年递增，左闭右开。
    // 每次均从首日推算，2 月 29 日遇平年由 nextYear 落到 2 月 28 日。
    const boundary=i=>minuteOf(first.nextYear((i-1)*10))
    let index=1+Math.floor((Number(instant.slice(0,4))-first.getYear())/10)
    if (instant<boundary(index)) index--
    const entry=yun.getDaYun(index+1)[index]
    const pillar=entry?.getGanZhi()
    if (!cycle.includes(pillar) || entry.getIndex()!==index) {
      warnings.push('大运干支缺失，保留其余时间层。')
      return info
    }
    info.current={index,pillar,from:boundary(index),until:boundary(index+1)}
    return info
  }

  function layersAt(natal,yun,clock) {
    const target=lunarAt(clock).getEightChar()
    target.setSect(daySect)
    const dynamic=[yun?.current?.pillar??null,target.getYear(),target.getMonth(),target.getDay(),target.getTime()]
    const pillars=[...natal.chart.pillars]
    return dynamic.map((pillar,i)=>{
      const index=pillars.length
      // 大运缺席也保留第 5 柱，避免流年与后续柱位错位。
      pillars.push(pillar)
      const layer={key:keys[i],label:positions[index],index,pillar}
      if (pillar===null && i===0)
        return {...layer,stem:null,branch:null,element:null,tenGod:null,relations:[]}
      if (!cycle.includes(pillar)) throw Error('历法库未返回有效干支')
      const [stem,branch]=pillar
      const relations=relationsFor(pillars).filter(r=>r.indices.includes(index))
        .map(r=>({...r,positions:r.indices.map(j=>positions[j])}))
      return {...layer,stem,branch,element:stemElements[stem],tenGod:tenGod(natal.dayStem,stem),relations}
    })
  }

  function layerFindings(layer,i) {
    if (!layer.pillar) return []
    const path='layers.'+i
    const base={system:'bazi',layer:layer.label,usage:'仅作解读',subject:layer.pillar}
    return [
      {...base,id:'bazi.time.'+layer.key+'.god',relation:layer.tenGod,direction:'中性',
        factIds:['natal.dayStem',path+'.stem'],ruleId:'bazi.tenGod',sourceId:'bazi.tenGod'},
      ...layer.relations.map((r,j)=>({...base,id:'bazi.time.'+layer.key+'.'+r.id,
        relation:r.label+' · '+r.status,direction:r.status==='不满足条件'?'无法判断':'中性',
        factIds:[path+'.relations.'+j],ruleId:'bazi.relations',sourceId:'bazi.relations'}))
    ]
  }

  function readTimeline(natal,ctx) {
    if (!chartMatches(natal,ctx)) return unavailable('本命与测算资料不一致，请重新排盘。')
    if (typeof ctx.time!=='string') return unavailable('缺少测算时刻。')
    let clock
    try {
      clock=targetTime(ctx.date,ctx.time)
    } catch (error) {
      return unavailable(error.message)
    }
    if (['hour','minute','index','hourNumber'].some(k=>clock[k]!==ctx[k]))
      return unavailable('时辰字段与测算时刻不一致。')
    const instant=clock.date+' '+clock.time
    const birth=natal.chart.times.clock
    if (instant<birth.date+' '+birth.time.slice(0,5))
      return unavailable('测算时刻早于出生时刻，不显示个人岁运。')
    const warnings=[]
    let yun=null, layers
    try {
      yun=yunAt(natal.chart,instant,warnings)
    } catch {
      warnings.push('历法库未能排出大运，保留其余时间层。')
    }
    try {
      layers=layersAt(natal,yun,clock)
    } catch {
      return unavailable('无法读取目标时刻的干支，当前仅保留本命。')
    }
    return {status:warnings.length?'部分可用':'完整',warnings,facts:{yun,layers},findings:layers.flatMap(layerFindings)}
  }
  return {readTimeline}
})()
if (typeof module !== 'undefined') module.exports = FolkBaziTime
