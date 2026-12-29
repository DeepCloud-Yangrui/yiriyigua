'use strict'

// 版本号只在这里登记。旧版的上下文和七步记录不添加新字段。
const FolkRuleVersions=(()=>{
  const node=typeof module!=='undefined' && module.exports
  const packs=new Map()
  function register(version,revision,strategy,isFusion=false,conditionRevision=null) {
    packs.set(version,Object.freeze({version,revision,strategy,isFusion,conditionRevision,
      casting:Object.freeze(isFusion?['time','numbers']:['time']),
      climateRevision:strategy==='none'?null:'qtbj-2294674'}))
  }
  register('classic-1','classic-1','none')
  register('core-2.1','core-2.1','none')
  register('fusion-1','fusion-1','none',true)
  register('fusion-1.1','choice-1','first',true)
  register('fusion-1.2','need-1','need',true,'conditions-1')
  register('fusion-2.0','verdict-1','verdict',true,'conditions-1')
  register('fusion-2.1','verdict-2','verdict',true,'conditions-2')

  const fusionVersions=Object.freeze([...packs.keys()].filter(isFusion))
  function isFusion(version) { return packs.get(version)?.isFusion===true }
  function getRulePack(version) {
    if (!packs.has(version)) throw Error('未知推演版本')
    return packs.get(version)
  }

  // 在页面就绪后检查执行模块。单条引文缺失属于未定，不影响旧版入口。
  function available(version) {
    if (!packs.has(version)) return false
    const pack=getRulePack(version)
    if (['classic-1','core-2.1','fusion-1'].includes(version)) return true
    try {
      const choice=node?require('./climate-choice'):FolkClimateChoice
      if (version!=='fusion-1.1') {
        const rules=node?require('./climate-rules'):FolkClimateRules
        const need=node?require('./climate-need'):FolkClimateNeed
        if (rules.revision!=='conditions-1' || need.revision!=='conditions-1' ||
          typeof rules.ruleFor!=='function' || typeof need.assessClimate!=='function') return false
      }
      if (version==='fusion-2.1') {
        const rules=node?require('./climate-rules-v2'):FolkClimateRulesV2
        const need=node?require('./climate-need-v2'):FolkClimateNeedV2
        const predicates=node?require('./climate-predicates'):FolkClimatePredicates
        const evidence=node?require('./climate-evidence'):FolkClimateEvidence
        const sources=node?require('./sources'):FolkSources
        if (typeof sources.climateReference!=='function') return false
        const base=node?require('./climate-need'):FolkClimateNeed
        if (![rules,need,predicates,evidence].every(m=>m?.revision===pack.conditionRevision) ||
            typeof rules.ruleForV2!=='function' || typeof need.assessClimateV2!=='function' ||
            typeof predicates.evaluatePredicate!=='function' || typeof evidence.collectEvidence!=='function' ||
            typeof base.assessMatched!=='function' || typeof base.stemEvidence!=='function' ||
            typeof base.birthSegment!=='function') return false
      }
      if (pack.strategy==='verdict') {
        const resolver=node?require('./bazi-verdict'):FolkBaziVerdict
        const bazi=node?require('./bazi'):FolkBazi
        const time=node?require('./bazi-time'):FolkBaziTime
        if ((version==='fusion-2.1'?resolver.nextRevision:resolver.revision)!==pack.revision || typeof resolver.resolveBazi!=='function' ||
            typeof bazi.structureEvidence!=='function' || typeof bazi.bridgeEvidence!=='function' ||
            typeof time.timeResponse!=='function') return false
      }
      return choice.supports(pack) && typeof choice.climatePreference==='function' && typeof choice.refineTopGroup==='function'
    } catch { return false }
  }
  return Object.freeze({getRulePack,isFusion,available,fusionVersions})
})()
if (typeof module!=='undefined') module.exports=FolkRuleVersions
