'use strict'

const FolkClimateChoice = (() => {
  const node=typeof module!=='undefined' && module.exports
  const {climate}=node?require('./sources'):FolkSources
  const {stemElements}=node?require('./chart'):FolkChart
  const version='fusion-1.1', revision='choice-1'

  function supports(pack) {
    return pack?.version===version && pack.revision===revision && pack.strategy==='first' &&
      pack.climateRevision==='qtbj-2294674' && pack.isFusion===true
  }

  function choicePack() {
    const rules=node?require('./rule-versions'):(typeof FolkRuleVersions==='undefined'?null:FolkRuleVersions)
    const pack=rules?.getRulePack(version)
    if (!supports(pack))
      throw Error('调候细分规则或修订不可用')
    return pack
  }

  // 每次核盘只查一次。首用是原条线索，不增加八字票，也不推断原局是否已经满足。
  function climatePreference(readings,pack) {
    if (pack!==choicePack() || (readings?.ctx && readings.ctx.version!==version))
      throw Error('调候规则版本与上下文不一致')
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
      version,revision,ruleId:'climate-choice',stems:entry?.stems??'',preferredElements,
      disagreements,reasonCode,reason,factIds,sourceIds
    })
    if (!entry || !seasonal?.sourceId)
      return result('unavailable','调候条目未载入，保留原组。')
    sourceIds.push(entry.id)
    if (facts.activeSchool!=='balance' || !balance?.active ||
        !Array.isArray(balance.favor) || !Array.isArray(balance.avoid))
      return result('unavailable','扶抑资料不足，无法判断调候优先。')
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

  // 输入为按原四列并列、值升序的整个最高组，不逐对比较或再次排序。
  function refineTopGroup(topRows,preference) {
    const pack=choicePack()
    if (preference?.version!==pack.version || preference.revision!==pack.revision)
      throw Error('调候依据的规则版本或修订不符')
    const {preferredElements,factIds,sourceIds}=preference
    const originalGroup=topRows.map(row=>row.value)
    const result=(reasonCode,reason,finalGroup=originalGroup)=>({
      revision,ruleId:'climate-refine',originalGroup,finalGroup,preferredElements:[...preferredElements],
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
    const selected=topRows.filter(r=>preferredElements.includes(r.element)).map(r=>r.value)
    if (!selected.length) return result('absent','调候优先五行不在原组，保留原组。')
    if (selected.length===topRows.length) return result('all','调候优先覆盖整组，保留原组。')
    return result('refined','原四列并列，三术无冲突且扶抑均支持，按调候首用优先取'+preferredElements.join('、')+'。',selected)
  }
  return {supports,climatePreference,refineTopGroup}
})()
if (typeof module!=='undefined') module.exports=FolkClimateChoice
