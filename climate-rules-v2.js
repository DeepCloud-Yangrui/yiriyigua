'use strict'

const FolkClimateRulesV2=(()=>{
  const node=typeof module!=='undefined' && module.exports
  const rules=node?require('./climate-rules'):FolkClimateRules
  const revision='conditions-2'
  const changed=['戊戌','甲丑','辛午','癸丑']
  function ruleForV2(dayStem,monthBranch){
    const base=rules.ruleFor(dayStem,monthBranch,'conditions-1')
    if(!base) return null
    const {key,sourceId}=base
    return Object.freeze({key,sourceId,revision,base,scope:changed.includes(key)?'明文':'继承'})
  }
  return Object.freeze({revision,ruleForV2})
})()
if(typeof module!=='undefined') module.exports=FolkClimateRulesV2
