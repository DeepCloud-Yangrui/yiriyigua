'use strict'

const FolkFusionInput = (() => {
  const node=typeof module!=='undefined' && module.exports
  const {elements,relationOf}=node?require('./elements'):FolkElements
  const {branchElements}=node?require('./chart'):FolkChart
  const {starNature}=node?require('./sources'):FolkSources
  const labels={meihua:'梅花',bazi:'八字',ziwei:'紫微'}
  const valid=e=>elements.includes(e)
  const facts=(r,k)=>r?.[k]?.status==='不可用'?null:r?.[k]?.facts
  const layer=(f,key)=>f?.layers?.find(l=>l.key===key)
  const path=(system,key)=>system+'.facts.'+key
  const mPath=key=>path('meihua','gua.'+key)
  const bPath=key=>path('bazi',key)
  const zPath=key=>path('ziwei',key)

  function activeSchool(f) {
    const s=f?.schools?.[f.activeSchool]
    if (s?.active && Array.isArray(s.favor) && Array.isArray(s.avoid) &&
        Object.values(f.schools).filter(v=>v?.active).length===1) return s
    return null
  }

  function wealthView(f) {
    const w=f?.natal?.views?.wealth
    if (w?.trine?.length!==2) return null
    const palaces=[w.target,...w.trine,w.opposite]
    const indices=palaces.map(p=>p?.index)
    return indices.every(i=>Number.isInteger(i) && i>=0 && i<12) && new Set(indices).size===4 ? palaces : null
  }

  // 每个模块独立读取，保留可用的本命和时间层。缺爻辞、调候或大限不影响核心。
  function collect(ctx,gua) {
    const readings={ctx,warnings:[],missing:[]}
    function read(key,load,check,reason) {
      let value=null
      try { value=load() } catch { /* 库异常可能包含个人输入，不转发。 */ }
      readings[key]=value
      for (const w of value?.warnings??[]) readings.warnings.push(labels[key]+' · '+w)
      const f=facts(readings,key)
      if (!f || !check(f)) {
        readings.missing.push(key)
        readings.warnings.push(labels[key]+' · '+reason)
      }
    }
    read('meihua',()=>{
      const m=node?require('./meihua'):FolkMeihua
      return m.readMeihua(gua===undefined?m.castContext(ctx):gua,ctx)
    },f=>['body','use','newUse'].every(k=>valid(f.gua?.[k+'Element'])) && f.gua.mutual,
    '本、互、变卦资料不足。')
    read('bazi',()=>{
      const b=node?require('./bazi'):FolkBazi
      return b.readBaziAt(b.buildBazi(ctx.chart),ctx,ctx.school)
    },f=>{
      const s=activeSchool(f)
      return s && [...s.favor,...s.avoid].some(valid)
    },'本命喜忌未能确定。')
    read('ziwei',()=>{
      const z=node?require('./ziwei'):FolkZiwei
      return z.readZiweiAt(z.buildZiwei(ctx.chart,ctx),ctx)
    },f=>wealthView(f) && layer(f,'daily')?.mutagens?.length===4,
    '本命财帛三方四正或流日四化资料不足。')
    const registry=node?require('./rule-versions'):
      (typeof FolkRuleVersions==='undefined'?null:FolkRuleVersions)
    if (registry?.isFusion(ctx.version) && ctx.version!=='fusion-1') {
      const pack=registry.getRulePack(ctx.version)
      if (!registry.available(ctx.version)) throw Error('缺少本版执行模块，请切回可用版本')
      const choice=node?require('./climate-choice'):FolkClimateChoice
      if (pack.conditionRevision) {
        const modern=pack.conditionRevision==='conditions-2'
        const lookup=modern?(node?require('./climate-rules-v2'):FolkClimateRulesV2).ruleForV2:
          (node?require('./climate-rules'):FolkClimateRules).ruleFor
        const assess=modern?(node?require('./climate-need-v2'):FolkClimateNeedV2).assessClimateV2:
          (node?require('./climate-need'):FolkClimateNeed).assessClimate
        const natal=readings.bazi?.facts?.natal
        const rule=natal?lookup(natal.dayStem,natal.monthBranch,pack.conditionRevision):null
        readings.climateNeed=rule?assess(natal,rule):{
          revision:pack.conditionRevision,status:'未定',reason:'未取得本命或相应条目，保留原组。',
          items:[],pending:[],required:[],preferredElements:[],factIds:[],sourceIds:[],conditions:[]}
      }
      if (pack.strategy==='verdict') {
        const {resolveBazi}=node?require('./bazi-verdict'):FolkBaziVerdict
        const f=facts(readings,'bazi')??{}
        readings.baziVerdict=resolveBazi(f,readings.climateNeed,f.layers??[],pack)
      }
      readings.climatePreference=choice.climatePreference(readings,pack)
    }
    return readings
  }

  // factIds 从 readings 根对象起算，originId 标识原始推导，重复展示不另造来源。
  function finding(system,key,layer,subject,relation,direction,reason,factIds,reference=false) {
    const ruleId='fusion-'+(reference?'cross':system)
    const originId='fusion.'+system+'.'+key+'.'+subject
    return {id:originId,originId,system,layer,subject,relation,direction,reason,factIds,
      ruleId,sourceId:ruleId,usage:reference?'仅作解读':'参与计算'}
  }

  function unknown(system,subject,reason,factIds=[system],reference=false) {
    return finding(system,'unknown','资料',subject,'缺少依据','无法判断',reason,factIds,reference)
  }

  // 参照为“我”。双方方向都写全，只有对方生我或克我才表态。
  function compare(ref,e,label,other) {
    if (!valid(ref) || !valid(e)) return {direction:'无法判断',relation:'缺少五行'}
    const rel=relationOf(ref,e)
    const relation={同我:other+'与'+label+'比和',生我:other+'生'+label,克我:other+'克'+label,
      我生:label+'生'+other,我克:label+'克'+other}[rel]
    return {relation,direction:rel==='生我'?'支持':rel==='克我'?'制约':'中性'}
  }

  function reference(g,key) {
    const label={body:'体',use:'用',newUse:'变后动卦'}[key]
    const element=g?.[key+'Element']
    if (!valid(element)) return {label,name:label,element:null}
    const m=node?require('./meihua'):FolkMeihua
    const name=label+(m.trigrams[g[key]-1]??'')+element
    return {label,name,element}
  }

  function meihuaFor(g,zone,stage,e) {
    const key=zone==='front'?'body':stage===7?'newUse':'use'
    const ref=reference(g,key)
    if (!ref.element) return unknown('meihua',e,'梅花缺少'+ref.label+'的五行，无法判断。')
    const {relation,direction}=compare(ref.element,e,ref.label,'候选')
    const reason=compare(ref.element,e,ref.name,'候选'+e).relation+'。'
    return finding('meihua',key,key==='newUse'?'变卦':'本卦',e,relation,direction,reason,
      [mPath(key),mPath(key+'Element')])
  }

  function tendency(s,e) {
    if (!s || !valid(e)) return '无法判断'
    if (s.favor.includes(e)) return '支持'
    if (s.avoid.includes(e)) return '制约'
    return s.unknown?.includes(e)?'无法判断':'中性'
  }

  function baziFor(f,e,verdict) {
    if (verdict) {
      // 裁决的依据、分歧与限制留在独立诊断中，候选只读一次最终方向。
      const direction=verdict.directions[e]??'无法判断'
      const refs=['baziVerdict.directions.'+e,...verdict.factIds]
      const row=finding('bazi','verdict','本命',e,'扶抑'+direction,direction,
        '本命扶抑对'+e+'的意见为'+direction+'。'+(f?.schools?.balance?.reason??'本命资料不足。'),refs)
      return [{...row,ruleId:'bazi-verdict',sourceId:'bazi-verdict',sourceIds:['bazi-verdict','bazi.balance']}]
    }
    const s=activeSchool(f)
    if (!s) return [unknown('bazi',e,'八字缺少已启用的本命喜忌，无法判断。')]
    const rows=[]
    for (const [key,school] of Object.entries(f.schools)) {
      const main=school===s
      if (!main && (!Array.isArray(school?.favor) || !Array.isArray(school?.avoid) ||
          (!school.favor.includes(e) && !school.avoid.includes(e)))) continue
      const direction=tendency(school,e)
      const relation=school.name+{支持:'列喜',制约:'列忌',中性:'未列',无法判断:'未定'}[direction]
      const prefix='schools.'+key+'.'
      const reason='本命'+relation+'（'+e+'）。'+school.reason
      const refs=[bPath('activeSchool'),bPath(prefix+'favor'),bPath(prefix+'avoid'),
        ...(school.factIds??[]).map(bPath)]
      const row=finding('bazi',key,'本命',e,relation,direction,reason,refs)
      rows.push({...row,usage:main?'参与计算':'仅作解读',sourceIds:[row.sourceId,school.sourceId]})
    }
    return rows
  }

  // 沿用已核对的十四主星流派表。不用宫支、借星或其他时间层补星曜五行。
  function starOf(name) {
    const entry=starNature(name)
    if (!entry) return {reason:name+'的五行未收录'}
    if (!valid(entry.element)) return {reason:name+'有多重五行记法（'+entry.label+'）'}
    return {element:entry.element,reason:name+'属'+entry.label}
  }

  function ziweiFor(f,e) {
    const view=wealthView(f), day=layer(f,'daily')
    if (!view || !day?.mutagens?.length) return [unknown('ziwei',e,
      '紫微缺少'+(!view?'本命财帛三方四正':'流日四化')+'，无法判断。')]
    const root='layers.'+f.layers.indexOf(day)
    const refs=[zPath('natal.views.wealth'),zPath(root+'.stem')]
    const rows=[]
    for (const [i,m] of day.mutagens.entries()) {
      const p=view.find(v=>v.index===m.index)
      if (!p) continue
      const star=starOf(m.star)
      if (star.element && star.element!==e) continue
      const type='化'+m.type
      const direction=star.element?({禄:'支持',忌:'制约',权:'中性',科:'中性'}[m.type]??'无法判断'):'无法判断'
      const relation=m.star+type
      const reason='流日'+day.stem+'干，'+relation+'落本命'+p.name+'（'+p.branch+'）。'+star.reason+
        (star.element?'，与候选'+e+'相符。':'，无法对应单一候选五行。')
      const row=finding('ziwei','daily.'+m.type+'.'+m.star,'流日',e,relation,direction,reason,
        [...refs,zPath(root+'.mutagens.'+i),zPath('natal.palaces.'+m.index)])
      rows.push({...row,sourceIds:[row.sourceId,'ziwei.horoscope','ziwei.major-star']})
    }
    return rows.length?rows:[unknown('ziwei',e,'本命财帛三方四正内，没有五行属'+e+'的流日四化星。',
      [...refs,zPath(root+'.mutagens')])]
  }

  function opinions(readings,zone,stage,element) {
    if (!valid(element)) throw Error('候选五行无效')
    if (!['front','back'].includes(zone)) throw Error('分区无效')
    if (!Number.isInteger(stage) || stage<1 || stage>7 || (stage<=5)!==(zone==='front'))
      throw Error('步号与分区不符')
    let verdict
    if (['fusion-2.0','fusion-2.1'].includes(readings.ctx?.version)) {
      const registry=node?require('./rule-versions'):FolkRuleVersions
      const pack=registry.getRulePack(readings.ctx.version)
      verdict=readings.baziVerdict
      if (verdict?.version!==pack.version || verdict.revision!==pack.revision ||
          !Object.hasOwn(verdict.directions??{},element)) throw Error('八字裁决缺失或版本不符，请重新核盘')
    }
    return [meihuaFor(facts(readings,'meihua')?.gua,zone,stage,element),
      ...baziFor(facts(readings,'bazi'),element,verdict),...ziweiFor(facts(readings,'ziwei'),element)]
  }

  function crossLinks(readings) {
    const g=facts(readings,'meihua')?.gua
    const b=facts(readings,'bazi'), z=facts(readings,'ziwei')
    const links=[]
    function toGua(system,key,name,element,ids,why) {
      const ref=reference(g,key)
      const {relation,direction}=compare(ref.element,element,ref.name,name)
      const reason=direction==='无法判断'?(why??'缺少'+ref.label+'的五行')+'，无法比较'+name+'与'+ref.label+'。':relation+'。'
      const guaIds=ref.element?[mPath(key),mPath(key+'Element')]:['meihua']
      links.push(finding(system,'cross.'+key,'跨术',name,relation,direction,reason,[...ids,...guaIds],true))
    }
    const n=b?.natal
    toGua('bazi','body','日主'+(n?.dayStem??'')+(n?.dayElement??''),n?.dayElement,
      n?[bPath('natal.dayStem'),bPath('natal.dayElement')]:['bazi'],n?null:'八字日主缺失')
    const palace=z?.natal?.views?.natal?.target
    if (!palace?.major?.length) links.push(unknown('ziwei','命宫主星',
      palace?'命宫为空宫，不借对宫主星比较体用。':'紫微命宫资料缺失，无法比较体用。',['ziwei'],true))
    else for (const [i,item] of palace.major.entries()) {
      const star=starOf(item.name)
      for (const key of ['body','use']) toGua('ziwei',key,'命宫'+item.name+(star.element??''),star.element,
        [zPath('natal.views.natal.target.major.'+i)],star.element?null:star.reason)
    }
    const s=activeSchool(b), day=layer(b,'day')
    if (!s || !day) links.push(unknown('bazi','流日干支','八字流日或本命喜忌缺失，无法对照。',['bazi'],true))
    else for (const key of ['stem','branch']) {
      const e=key==='stem'?day.element:branchElements[day.branch]
      const subject=(key==='stem'?'流日天干':'流日地支')+(day[key]??'')+(e??'')
      const direction=tendency(s,e)
      const relation=s.name+{支持:'列喜',制约:'列忌',中性:'未列',无法判断:'未定'}[direction]
      links.push(finding('bazi','cross.'+key,'流日',subject,relation,direction,subject+'，本命'+relation+'。',
        [bPath('layers.'+b.layers.indexOf(day)+'.'+key),bPath('schools.'+b.activeSchool)],true))
    }
    return links
  }

  return {collect,opinions,crossLinks}
})()
if (typeof module!=='undefined') module.exports=FolkFusionInput
