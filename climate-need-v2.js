'use strict'

const FolkClimateNeedV2=(()=>{
  const node=typeof module!=='undefined' && module.exports
  const old=node?require('./climate-need'):FolkClimateNeed
  const {collectEvidence}=node?require('./climate-evidence'):FolkClimateEvidence
  const revision='conditions-2'
  function assessClimateV2(natal,rule){
    const facts=collectEvidence(natal)
    if(!facts.complete || !rule || rule.revision!==revision || facts.key!==rule.key ||
        rule.base?.key!==rule.key || rule.sourceId!=='qtbj.'+facts.key)
      return {revision,status:'未定',reason:'四柱证据或条目不全。',branch:null,required:[],pending:[],
        items:[],conditions:[],preferredElements:[],factIds:[],sourceIds:[],checks:[],blockedBy:[],alternatives:[]}
    const raw=old.assessClimate({...natal,conditions:undefined,relations:facts.relations},rule.base)
    const result={...raw,revision,checks:[],blockedBy:[],alternatives:[]}
    if(rule.scope==='继承') return result
    const {key,visible,hidden,branches,elsewhere}=facts
    const shows=s=>visible.includes(s)
    const hides=s=>hidden.some(h=>h.includes(s))
    const absent=s=>!shows(s)&&!hides(s)&&key[0]!==s
    function record(name,value,effect,reason){
      const id=key+'.'+name
      const factIds=['bazi.facts.natal.pillars']
      result.checks.push({id,value,effect,reason,factIds,sourceIds:[rule.sourceId]})
      if(!result.factIds.includes(factIds[0])) result.factIds=[...result.factIds,...factIds]
      return id
    }
    function stop(name,status,reason,stem){
      const id=record(name,status==='未定'?null:true,'限制',reason)
      result.blockedBy.push(id)
      Object.assign(result,{status,reason,preferredElements:[],pending:[]})
      if(stem) result.items=result.items.map(i=>i.stem!==stem?i:
        {...i,status,reason,effectiveStem:null})
      else Object.assign(result,{branch:null,required:[],assist:'',items:[],conditions:[]})
      return result
    }
    if(key==='癸丑' && branches.includes('子') && shows('癸') && shows('丙'))
      return stop('寒阻','受制','子丑同见，另有癸透。即使丙透也不能据此认定解冻。','丙')
    if(key==='甲丑' && absent('丁'))
      return stop('缺丁','部分具备','庚用于引丁，丁明暗均缺。配套不足，不另加火票。','庚')
    if(key==='辛午' && absent('壬') && shows('癸')){
      if(shows('戊')) return stop('戊阻','受制','无壬且癸戊同透，暂不认可癸代壬。','壬')
      if(hides('戊')) return stop('藏戊','未定','癸透而戊只藏，救应未核。','壬')
    }
    if(key==='戊戌'){
      const other=/[庚辛]/.test(elsewhere)
      if(!visible.some(s=>'庚辛'.includes(s))){
        result.alternatives=['甲先癸辅','癸先丙辅']
        return stop('藏金','未定',(other?'别支也有藏金':'仅戌中固定藏辛')+'，不能断定金能泄土，甲先与癸先暂不裁决。')
      }
      record('金透',true,'仅说明','金已明透，可按见金专段查癸。')
    }
    return result
  }
  return Object.freeze({revision,assessClimateV2})
})()
if(typeof module!=='undefined') module.exports=FolkClimateNeedV2
