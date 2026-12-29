'use strict'

const FolkClimateChoice = (() => {
  const node=typeof module!=='undefined' && module.exports
  const {climate}=node?require('./sources'):FolkSources
  const {stemElements}=node?require('./chart'):FolkChart
  const version='fusion-1.1', revision='choice-1'

  function supports(pack) {
    if (pack?.climateRevision!=='qtbj-2294674' || pack.isFusion!==true) return false
    if (pack.version===version) return pack.revision===revision && pack.strategy==='first'
    if (pack.version==='fusion-2.1') return pack.revision==='verdict-2' && pack.strategy==='verdict' &&
      pack.conditionRevision==='conditions-2'
    if (pack.version==='fusion-2.0') return pack.revision==='verdict-1' && pack.strategy==='verdict' &&
      pack.conditionRevision==='conditions-1'
    return pack.version==='fusion-1.2' && pack.revision==='need-1' && pack.strategy==='need' &&
      pack.conditionRevision==='conditions-1'
  }

  function choicePack(requested) {
    const rules=node?require('./rule-versions'):(typeof FolkRuleVersions==='undefined'?null:FolkRuleVersions)
    const pack=rules?.getRulePack(requested)
    if (!supports(pack))
      throw Error('调候细分规则或修订不可用')
    return pack
  }

  // 各版共享同一份来源与扶抑校验，只进入本版的判断分支。
  function preferenceFor(readings,pack) {
    const facts=readings?.bazi?.facts, natal=facts?.natal
    const {balance,seasonal}=facts?.schools??{}
    const entry=climate(natal?.dayStem,natal?.monthBranch)
    if (entry && seasonal?.sourceId && entry.id!==seasonal.sourceId)
      throw Error('调候条目与本命日干、月支不符，请重新核盘')
    const factIds=['natal.dayStem','natal.monthBranch','activeSchool','schools.balance.favor',
      'schools.balance.avoid','schools.seasonal.sourceId']
      .filter(path=>path.split('.').reduce((obj,k)=>obj?.[k],facts)!==undefined)
      .map(path=>'bazi.facts.'+path)
    const sourceIds=balance?['bazi.balance']:[]
    const disagreements=[]
    const result=(reasonCode,reason,preferredElements=[])=>({
      version:pack.version,revision:pack.revision,ruleId:pack.strategy==='first'?'climate-choice':'climate-need',stems:entry?.stems??'',preferredElements,
      disagreements,reasonCode,reason,factIds,sourceIds
    })
    if (!entry || !seasonal?.sourceId)
      return result('unavailable','调候条目未载入，保留原组。')
    sourceIds.push(entry.id)
    if (facts.activeSchool!=='balance' || !balance?.active ||
        !Array.isArray(balance.favor) || !Array.isArray(balance.avoid))
      return result('unavailable','扶抑资料不足，无法判断调候优先。')
    if (pack.strategy==='need') return needPreference(readings,pack,entry,{factIds,sourceIds})
    const stems=[...entry.stems]
    if (!stems.length) return result('conditional','调候须按条件分用，当前版本不细分。')
    const elements=stems.map(stem=>stemElements[stem])
    for (const element of new Set(elements)) {
      if (balance.avoid.includes(element)) disagreements.push({
        element,reason:'八字内部分歧，扶抑制约'+element+'，调候取'+element+'。',sourceIds,factIds
      })
    }
    if (stems.length>1)
      return result('joint','调候并用'+stems.join('、')+'，不拆选首用。'+disagreements.map(d=>d.reason).join(''))
    const element=elements[0], label='调候首用'+stems[0]+element
    if (disagreements.length)
      return result('disagreement',label+'，与扶抑制约'+element+'形成八字内部分歧，仍按扶抑制约，不细分。')
    if (!balance.favor.includes(element))
      return result('undetermined',label+'，扶抑方向未定，不细分。')
    return result('preferred',label+'，扶抑也支持'+element+'，仅在符合条件的并列组内优先。',[element])
  }

  // 先逐干判定，再核对整组扶抑。已有、辅助或未核实的天干不产生优先。
  function needPreference(readings,pack,entry,base) {
    const need=readings.climateNeed
    if (need && need.revision!==pack.conditionRevision) throw Error('调候条件修订不符')
    if (need?.sourceIds?.some(id=>id.startsWith('qtbj.') && id!==entry?.id))
      throw Error('调候条件来源与本命不一致')
    const {balance}=readings.bazi.facts.schools
    const items=need?.items??[]
    const required=need?.required??[]
    const sourceIds=[...new Set([...base.sourceIds,...need?.sourceIds??[],'climate-need'])]
    const factIds=[...new Set([...base.factIds,...need?.factIds??[]])]
    const disagreements=[]
    const result=(reasonCode,reason,preferredElements=[])=>({
      version:pack.version,revision:pack.revision,ruleId:'climate-need',
      stems:required.join(''),preferredElements,disagreements,reasonCode,reason,factIds,sourceIds
    })
    if (!need) return result('unavailable','未取得原局需求，保留原组。')
    const elements=[...new Set(required.map(s=>stemElements[s]))]
    for(const element of elements) if(balance.avoid.includes(element)) {
      disagreements.push({element,reason:'八字内部分歧，扶抑制约'+element+'，调候列为所需。',sourceIds,factIds})
    }
    if (need.status!=='待补') return result('no-need',need.status+'。'+need.reason+' 本次保留原组。')
    if (!required.length || items.length!==required.length || required.some(stem=>
        !items.some(i=>i.stem===stem && ['已有','待补'].includes(i.status))))
      return result('incomplete','共同条件仍有未核、受制或部分具备的项目，整组不细分。')
    if (disagreements.length || !elements.every(e=>balance.favor.includes(e)))
      return result('disagreement','所需天干未全部得到扶抑支持，保留原方向，不拆取。')
    const pending=items.filter(i=>i.status==='待补').map(i=>i.stem)
    if (!pending.length || pending.length!==need.pending?.length || pending.some(s=>!need.pending.includes(s)))
      return result('incomplete','待补天干与逐干证据不完整，保留原组。')
    return result('preferred','待补'+pending.join('、')+'，扶抑同向。只在整组满足条件时细分。',
      [...new Set(pending.map(s=>stemElements[s]))])
  }

  function climatePreference(readings,pack) {
    if (!pack || pack!==choicePack(pack.version) || (readings?.ctx && readings.ctx.version!==pack.version))
      throw Error('调候规则版本与上下文不一致')
    if (pack.strategy==='verdict') {
      // 裁决只在核盘时做一次。某一步无法入组也不能另换一条优先路径。
      const v=readings.baziVerdict
      if ((pack.version==='fusion-2.1' && v?.version!==pack.version) || v?.revision!==pack.revision || readings.climateNeed?.revision!==pack.conditionRevision)
        throw Error('八字裁决或调候需求修订不一致')
      const {preferredElements,prioritySource,disagreements,reasonCode,reason,factIds,sourceIds}=v
      return {version:pack.version,revision:v.revision,ruleId:'bazi-verdict',
        stems:readings.climateNeed.required.join(''),preferredElements,prioritySource,disagreements,
        reasonCode,reason,factIds,sourceIds}
    }
    return preferenceFor(readings,pack)
  }

  // 输入为按原四列并列、值升序的整个最高组，不逐对比较或再次排序。
  function refineTopGroup(topRows,preference) {
    const pack=choicePack(preference?.version)
    if (preference?.version!==pack.version || preference.revision!==pack.revision)
      throw Error('调候依据的规则版本或修订不符')
    const {preferredElements,factIds,sourceIds}=preference
    const originalGroup=topRows.map(row=>row.value)
    const result=(reasonCode,reason,finalGroup=originalGroup)=>({
      ...(pack.strategy==='verdict'?{prioritySource:preference.prioritySource}:{}),
      revision:pack.revision,ruleId:pack.strategy==='verdict'?'bazi-verdict':'climate-refine',originalGroup,finalGroup,preferredElements:[...preferredElements],
      changed:finalGroup.length!==originalGroup.length,reasonCode,reason,
      factIds:[...factIds],sourceIds:[...sourceIds]
    })
    if (!preferredElements.length) return result(preference.reasonCode,preference.reason)
    if (topRows.length<2) return result('single','原组只有一个候选，无需细分。')
    const {keys,zone}=topRows[0]
    if (topRows.some(r=>!r.eligible || r.zone!==zone || r.keys?.length!==4 || r.keys.some((k,i)=>k!==keys[i])))
      return result('untied','候选未全部可用或原四列不完全相同，保留原组。')
    if (new Set(topRows.map(r=>r.element)).size<2)
      return result('one-element','原组只有一种五行，无需细分。')
    if (topRows.some(r=>r.decision?.conflicts?.length!==0))
      return result('conflict','原组存在三术冲突或资料不全，保留原组。')
    if (topRows.some(r=>r.decision?.directions?.bazi!=='支持'))
      return result('unsupported','扶抑未支持原组全部成员，保留原组。')
    if (preferredElements.length>1 && !preferredElements.every(e=>topRows.some(r=>r.element===e)))
      return result('incomplete-group','共同待补的五行未全部进入原组，不拆取。')
    const selected=topRows.filter(r=>preferredElements.includes(r.element)).map(r=>r.value)
    if (!selected.length) return result('absent','调候优先五行不在原组，保留原组。')
    if (selected.length===topRows.length) return result('all','调候优先覆盖整组，保留原组。')
    const basis=pack.strategy==='first'?'调候首用':preference.prioritySource==='bridge'?'通关':'调候待补'
    return result('refined','原四列并列，三术无冲突且扶抑均支持，按'+basis+'优先取'+preferredElements.join('、')+'。',selected)
  }
  return {supports,climatePreference,refineTopGroup}
})()
if (typeof module!=='undefined') module.exports=FolkClimateChoice
