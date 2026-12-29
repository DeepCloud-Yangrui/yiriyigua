'use strict'

// 统一八字意见只在本次三术事实齐备后执行。主术选择、候选与区内顺序都不进入此处。
const FolkBaziVerdict=(()=>{
  const node=typeof module!=='undefined' && module.exports
  const revision='verdict-1', nextRevision='verdict-2'
  const unique=list=>[...new Set(list)]
  const rootTests=['visible-rooted','other-visible-rooted','hidden','chen-xu-hidden']
  const baseId='bazi.facts.schools.balance'

  function directionTable(facts,elements) {
    const balance=facts?.schools?.balance
    const ready=facts?.natal && !facts.special && (!facts.strength || ['偏弱','偏旺'].includes(facts.strength)) &&
      (!facts.activeSchool || facts.activeSchool==='balance') && balance?.active!==false &&
      Array.isArray(balance?.favor) && Array.isArray(balance.avoid)
    return Object.fromEntries(elements.map(element=>{
      const favor=ready && balance.favor.includes(element), avoid=ready && balance.avoid.includes(element)
      return [element,favor===avoid?'无法判断':favor?'支持':'制约']
    }))
  }

  // 既有项与待补项必须完整覆盖原组，不从只有总状态、没有逐干检查的记录中推断已满足。
  function choosePriority(need,directions,bridges,stemElements) {
    const stop=(code,reason)=>({code,reason,source:null,elements:[]})
    if (Object.values(directions).every(d=>d==='无法判断'))
      return stop('unavailable','扶抑未定或本命资料不足，暂停融合，不以其他依据补足。')
    if (!need || !['已有','待补'].includes(need.status))
      return stop('unresolved','调候'+(need?.status??'资料缺失')+'，不启用调候或通关优先。')
    const required=unique(need.required??[]), items=need.items??[], pending=unique(need.pending??[])
    const valid=required.length && required.every(stem=>Object.hasOwn(stemElements,stem) &&
      items.some(i=>i.stem===stem) && items.filter(i=>i.stem===stem).every(i=>
        i.status===(pending.includes(stem)?'待补':'已有'))) &&
      items.every(i=>required.includes(i.stem)) && pending.every(s=>required.includes(s)) &&
      (need.status==='待补')===Boolean(pending.length)
    if (!valid) return stop('incomplete','调候必要项与逐干证据不完整，不另启用通关。')
    if (pending.length) {
      if (required.some(stem=>directions[stemElements[stem]]!=='支持'))
        return stop('disagreement','扶抑未支持全部调候必要项，保留内部意见，不拆取、不另用通关。')
      return {source:'climate',elements:unique(pending.map(s=>stemElements[s])),
        code:'climate',reason:'调候待补'+pending.join('、')+'，必要项均获扶抑支持。'}
    }
    const via=unique(bridges.paths.filter(p=>!p.visible && directions[p.via]==='支持').map(p=>p.via))
    if (!via.length) return stop('no-bridge','调候已有，未见缺少且获扶抑支持的通关五行。')
    if (via.length>1) return stop('multiple-bridges','调候已有，可用通关五行不唯一，不任选其一。')
    return {source:'bridge',elements:via,code:'bridge',reason:'调候已有，通关中介'+via[0]+'未透，且是唯一获扶抑支持的可用路径。'}
  }

  // 待补干本身尚未出现。只核对共同需求中已经依靠月支成立的必要项，包括替代项。
  function rootLimit(items,structure) {
    if (!structure.breaks.length) return null
    for (const item of items) {
      if (item.status!=='已有') continue
      const stem=item.effectiveStem??item.stem
      const actual=stem===item.stem?item:item.substitute
      if (!rootTests.includes(actual?.test)) continue
      const indices=structure.rootIndicesByStem[stem]
      const hidden=actual.evidence?.hidden
      if (indices?.length===1 && indices[0]===1 && hidden?.length && hidden.every(h=>h.index===1))
        return stem+'仅以月支为有效根，月支有已成立的冲刑害破，暂停共同需求的优先。'
    }
    return null
  }

  function resolveBazi(facts,need,timeline,pack) {
    const registry=node?require('./rule-versions'):FolkRuleVersions
    const modern=pack?.version==='fusion-2.1'
    const version=modern?'fusion-2.1':'fusion-2.0'
    const expected=modern?nextRevision:revision
    if (pack!==registry.getRulePack(version) || pack.revision!==expected || pack.strategy!=='verdict' ||
        pack.conditionRevision!==(modern?'conditions-2':'conditions-1')) throw Error('八字裁决规则版本或修订不符')
    const {elements,stemElements}=node?require('./chart'):FolkChart
    const {structureEvidence,bridgeEvidence}=node?require('./bazi'):FolkBazi
    const {timeResponse}=node?require('./bazi-time'):FolkBaziTime
    const natal=facts?.natal
    if (need && need.revision!==pack.conditionRevision) throw Error('调候条件修订不符')
    if (natal?.dayStem && natal.monthBranch && need?.sourceIds?.some(id=>id.startsWith('qtbj.') && id!=='qtbj.'+natal.dayStem+natal.monthBranch))
      throw Error('调候需求来源与本命不符')
    const structure=structureEvidence(natal), bridges=bridgeEvidence(natal)
    // 外带的扶抑结果不能替代缺失的四柱、藏干与干支关系。
    const directions=directionTable(structure.available && bridges.available?facts:null,elements)
    const proposal=choosePriority(need,directions,bridges,stemElements)
    const climate=proposal.source==='climate'
    const blocked=climate?rootLimit(need.items,structure):null
    const pending=climate && !blocked?unique(need.pending):[]
    const response=timeResponse({pending,observed:need?.pending??[],yun:facts?.yun},timeline??[])
    const limitations=blocked?[blocked]:response.paused?[response.reason]:[]
    const prioritySource=limitations.length?null:proposal.source
    const preferredElements=prioritySource?proposal.elements:[]
    const reasonCode=blocked?'structure':response.paused?'response':proposal.code
    const reason=limitations[0]??proposal.reason
    const evidence=[], ignored=[], seen=new Set()
    // 路径、层、作用及结论共同定位同源引用。相反意见保留，不能被后来的解释覆盖。
    function record(layer,role,text,paths,sources,used,why='',effect='') {
      const factIds=unique(paths?.length?paths:['bazi'])
      const key=JSON.stringify([layer,role,[...factIds].sort(),effect])
      const duplicate=seen.has(key)
      seen.add(key)
      const row={layer,role,reason:text,factIds,sourceIds:unique(sources),used:used && !duplicate,
        ignoredReason:duplicate?'同源证据重复引用，只采用一次。':used?'':why}
      evidence.push(row)
      if (!row.used) ignored.push(row)
    }
    const balance=facts?.schools?.balance
    const basePaths=balance?[baseId+'.favor',baseId+'.avoid']:['bazi']
    const determined=Object.values(directions).some(d=>d!=='无法判断')
    record('本命','扶抑方向',balance?.reason||'本命扶抑方向未定。',basePaths,['bazi.balance'],
      determined,'本命方向不足，不参与融合。')
    for (const item of facts?.evidence??[]) {
      const paths=item.factIds.map(p=>'bazi.facts.'+p)
      record('本命',item.name,item.reason,paths,['bazi.balance'],determined,'保留扶抑未定的原始依据。',item.verdict)
    }
    const needSources=['climate-need',...(need?.sourceIds??[])]
    const needPaths=need?['climateNeed.status',...(need.factIds??[])]:['bazi']
    const disagreements=unique((need?.required??[]).map(s=>stemElements[s])).filter(e=>directions[e]==='制约')
      .map(element=>({element,reason:'八字内部分歧，调候所需为'+element+'，扶抑仍制约'+element+'。',
        sourceIds:['bazi.balance',...needSources],factIds:unique([...basePaths,...needPaths])}))
    record('本命','调候需求',need?.reason||'未取得调候需求。',needPaths,needSources,
      prioritySource==='climate',reason)
    record('本命','格局限制',structure.reason,structure.factIds,['bazi-structure'],Boolean(blocked),
      '没有必要项明确依赖受损月支的唯一根，不据此改变优先。')
    if (!bridges.paths.length)
      record('本命','通关路径',bridges.reason,bridges.factIds,['bazi-bridge'],false,'没有明干之间的通关路径。')
    for (const p of bridges.paths) {
      const used=prioritySource==='bridge' && preferredElements.includes(p.via) && !p.visible
      const ignoredReason=climate?'已按调候核对，不重复启用通关。':
        p.visible?'中间五行已经明透。':directions[p.via]!=='支持'?'扶抑未支持中间五行。':reason
      record('本命','通关路径',p.reason,p.factIds,['bazi-bridge'],used,ignoredReason,p.from+p.via+p.to)
    }
    for (const layer of response.layers)
      record(layer.label??layer.key,'当期响应',layer.reason,layer.factIds,['bazi-response'],layer.adopted,layer.reason)
    const sourceIds=unique(['bazi-verdict','bazi-response',...evidence.flatMap(e=>e.sourceIds)])
    const factIds=unique(evidence.flatMap(e=>e.factIds))
    return {version,revision:expected,directions,prioritySource,preferredElements,reasonCode,reason,disagreements,
      limitations,structure,bridges,response,evidence,ignored,sourceIds,factIds}
  }
  return Object.freeze({revision,nextRevision,resolveBazi})
})()
if (typeof module!=='undefined') module.exports=FolkBaziVerdict
