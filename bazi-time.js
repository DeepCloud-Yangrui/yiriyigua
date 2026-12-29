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
  // 大运、流年、流月只核对尚缺的原用天干。流日与流时保留解释，不再参与取序。
  function timeResponse(verdictInputs,layers) {
    const {pending=[],observed=pending,yun}=verdictInputs??{}
    const sourceIds=['bazi-response']
    const entries=Array.isArray(layers)?layers:[]
    const rows=[]
    for (const [i,key] of keys.entries()) {
      const index=i+4
      const matches=entries.filter(l=>l?.key===key)
      if (matches.length!==1 || matches[0].index!==index) continue
      const layer=matches[0], path='bazi.facts.layers.'+entries.indexOf(layer)
      const factIds=[path]
      const precise=key!=='yun' || (yun?.precision==='分钟' && yun.current?.pillar===layer.pillar)
      if (key==='yun' && yun) factIds.push('bazi.facts.yun')
      const usable=precise && cycle.includes(layer.pillar) && layer.stem===layer.pillar[0]
      const relations=[], seen=new Set()
      if (usable) for (const [j,r] of (layer.relations??[]).entries()) {
        if (!Array.isArray(r.indices) || Math.max(...r.indices)!==index || seen.has(r.id)) continue
        seen.add(r.id)
        relations.push({id:r.id,type:r.type,label:r.label,status:r.status,indices:[...r.indices],
          sourceIds,factIds:[path+'.relations.'+j]})
      }
      rows.push({key,index,label:positions[index],pillar:usable?layer.pillar:null,
        stem:usable?layer.stem:null,tenGod:usable?layer.tenGod??null:null,
        relations,adopted:false,reason:'',sourceIds,factIds})
    }

    const stemAt=key=>rows.find(l=>l.key===key)?.stem
    const month=stemAt('month')
    // 两层长期依据若同干，保留两处事实，只采用流年与流月这一次组合。
    const partner=month && (stemAt('year')===month?'year':stemAt('yun')===month?'yun':null)
    const paused=Boolean(partner && pending.includes(month))
    for (const row of rows) {
      row.adopted=paused && (row.key==='month' || row.key===partner)
      if (!row.stem) row.reason=row.key==='yun'?'尚未起运或交运时刻未核实，不采用大运。':'本层资料不足。'
      else if (row.key==='day') row.reason='流日沿用原第四列，不另作响应。'
      else if (row.key==='hour') {
        // 流时对照逐干需求，即使整组受限也保留说明。它不能启动或解除暂停。
        const matches=observed.includes(row.stem)
        const detail=observed.length?'流时'+row.stem+'与待补'+(matches?row.stem:observed.join('、'))+
          (matches?'同干。':'不同干。'):'原局暂无已核实的待补天干。'
        row.reason=detail+'流时只作解读，不参与取序。'
      }
      else if (row.adopted) row.reason=row.label+'明干'+month+'与待补原用相同，参与本次响应。'
      else if (paused && row.stem===month) row.reason='与已采用的长期依据同干，不重复暂停。'
      else if (!pending.includes(row.stem)) row.reason='本层明干不在待补原用中。'
      else row.reason='未同时得到流月与大运或流年的同干响应。'
    }
    const reason=paused?'流月与'+(partner==='yun'?'大运':'流年')+'同见'+month+'，当期已有同干响应，暂停整组优先。':
      !rows.length?'没有可用的个人岁运资料。':!pending.length?'没有待核对的原用天干。':
      !month?'流月缺失，不暂停优先。':'未同时满足流月与大运或流年同干，不暂停优先。'
    return {paused,responded:paused?[month]:[],layers:rows,reason,sourceIds,
      factIds:rows.flatMap(l=>l.factIds)}
  }

  return {readTimeline,timeResponse}
})()
if (typeof module !== 'undefined') module.exports = FolkBaziTime
