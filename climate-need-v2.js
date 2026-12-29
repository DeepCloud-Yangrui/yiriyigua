'use strict'

const FolkClimateNeedV2=(()=>{
  const node=typeof module!=='undefined' && module.exports
  if(!node && (typeof FolkClimateNeed==='undefined' || !FolkClimateNeed || typeof FolkClimateEvidence==='undefined' || !FolkClimateEvidence || typeof FolkClimatePredicates==='undefined' || !FolkClimatePredicates)) return null
  const old=node?require('./climate-need'):FolkClimateNeed
  const {collectEvidence}=node?require('./climate-evidence'):FolkClimateEvidence
  const {evaluatePredicate}=node?require('./climate-predicates'):FolkClimatePredicates
  const revision='conditions-2'
  // 只核可观察的配置，不能根据说明文字推导旺衰。
  function literal(token,f){
    const {visible:v,hidden:h,branches:b,key}=f
    const s=token.at(-1),show=v.includes(s),hide=h.some(col=>col.includes(s))
    const count=x=>v.filter(t=>t===x).length
    switch(token){
      case '财透':return v.some(t=>'戊己'.includes(t))
      case '木透':return v.some(t=>'甲乙'.includes(t))
      case '水透':return v.some(t=>'壬癸'.includes(t))
      case '金透':return v.some(t=>'庚辛'.includes(t))
      case '无土支':return !/[辰戌丑未]/.test(b)
      case '见金或水':return /[庚辛壬癸]/.test(v.join('')+h.join(''))
      case '一二庚':return [1,2].includes(count('庚'))
      case '重壬':return count('壬')>=2
      case '二壬':return count('壬')===2
      case '时甲申':return v[2]==='甲'&&b[3]==='申'
      case '比或印透':return v.some(t=>'丁甲乙'.includes(t))
      case '仅一己':return count('己')+h.join('').split('己').length===2
      case '辰或戌':return /辰|戌/.test(b)
      case '日时辰':return b.endsWith('辰辰')
    }
    switch(token.slice(0,-1)){
      case '透':return show
      case '不透':return !show
      case '藏':return hide
      case '只藏':return hide&&!show
      case '支':return b.includes(s)
      case '不支':return !b.includes(s)
      case '见':return show||hide||key[0]===s
      case '缺':return !(show||hide||key[0]===s)
      default:throw Error('未登记的调候核查项')
    }
  }
  function assessClimateV2(natal,rule){
    const facts=collectEvidence(natal)
    if(!facts.complete || !rule || rule.revision!==revision || facts.key!==rule.key ||
        rule.base?.key!==rule.key || rule.sourceId!=='qtbj.'+facts.key)
      return {revision,status:'未定',reason:'四柱证据或条目不全。',branch:null,required:[],pending:[],
        items:[],conditions:[],preferredElements:[],factIds:[],sourceIds:[],checks:[],blockedBy:[],alternatives:[]}
    const actual={...natal,conditions:undefined,relations:facts.relations}
    const raw=old.assessClimate(actual,rule.base)
    const {climateReference}=node?require('./sources'):FolkSources
    const result={...raw,...climateReference(rule),revision,checks:[],blockedBy:[],alternatives:[]}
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
        {...i,status,reason,effectiveStem:null,substitute:i.substitute?{...i.substitute,status,reason}:null})
      else Object.assign(result,{branch:null,required:[],assist:'',items:[],conditions:[]})
      return result
    }
    // 只有合法节令月内的半月分界可以继续沿用共同项，损坏的时钟不能进入专段。
    const segment=raw.segment
    if((segment?.phase==='unknown' && !(segment.term==='半月' && segment.monthBranch===natal.monthBranch)) ||
        (natal.chart.times && !facts.clock))
      return stop('节令待核','未定','出生节令未能复核，停止判断专段。')
    function adopt(required,assist,description,substitutes={}){
      const match={branch:key+'.专段',required:[...required],assist,conditions:[],reason:description}
      const spec={criteria:rule.base.criteria,substitutes}
      if(rule.substituteGuard && substitutes.壬){
        match.conditions.push(nonFire())
        spec.substituteConditions={壬:['noFireFormation']}
      }
      const checked=old.assessMatched(actual,spec,match,{...result,...match},raw.segment)
      Object.assign(result,checked)
      record('采用专段',true,'改变必要项',description+'。仅调整核对条件，是否细分另查裁决。')
      result.reason=description+'。'+checked.reason
    }
    if(rule.note){
      record('异文',null,'仅说明',rule.note)
      return result
    }
    const tests={}
    for(const name of rule.predicates){
      const c=evaluatePredicate(name,facts)
      c.sourceIds.push('climate-predicates')
      if(!result.sourceIds.includes('climate-predicates')) result.sourceIds.push('climate-predicates')
      tests[name]=c.value
      result.checks.push({...c,id:key+'.判据.'+name,reason:name+' · '+c.reason})
      result.factIds=[...new Set([...result.factIds,...c.factIds])]
    }
    // 复用同一条三值证据。不能写回 natal.conditions，也不能把支形齐备当作成化。
    function nonFire(){
      const source=result.checks.find(c=>c.id===key+'.判据.火局')
      const value=source?.value===false?true:null
      return {id:'noFireFormation',value,reason:value?'完整火局已排除，继续核对癸的透藏与根气。':'火局仍待核，不能确认癸能替代壬。',
        factIds:source?.factIds??['bazi.facts.natal.pillars']}
    }
    if(rule.substituteGuard && rule.base.substituteConditions?.壬?.includes('noFireFormation') &&
       raw.items.some(i=>i.stem==='壬' && i.substitute)){
      const conditions=raw.conditions.map(c=>c.id==='noFireFormation'?nonFire():c)
      const matched={...result,conditions}
      Object.assign(result,old.assessMatched(actual,rule.base,matched,matched,raw.segment))
    }
    if(rule.checks.length){
      const bits=rule.checks.map(token=>literal(token,facts))
      const hit=bits.every(Boolean)
      const names=rule.checks.map((t,i)=>t+(bits[i]?'有据':'不符')).join('、')
      record('专段',hit,'仅说明',names+'。'+rule.label+'。'+rule.limit+'。')
      result.details=Object.keys(facts.byStem).map(stem=>{
        const {visible,hidden}=facts.byStem[stem]
        const places=[...visible,...hidden].map(p=>p.label)
        return stem+'（'+(places.join('、')||'未另见')+'）'
      })
      const ties=facts.relations.filter(r=>r.status==='成立'||r.status==='合而未化')
      if(ties.length){
        result.details.push('干支关系 '+ties.map(r=>r.label+'（'+r.status+'）').join('、'))
        if(!result.factIds.includes('bazi.facts.natal.relations')) result.factIds.push('bazi.facts.natal.relations')
      }
      if(key==='癸酉' && hit){
        const indices=actual.pillars.filter(p=>'丙辛'.includes(p.stem)).map(p=>p.index)
        const gaps=indices.flatMap(i=>indices.filter(j=>j>i && actual.pillars[i].stem!==actual.pillars[j].stem).map(j=>j-i-1))
        result.details.push('丙辛中间隔柱数 '+gaps.join('、')+'，不能仅据间距认定合化')
      }
      if(hit){
        if(key==='乙申') adopt('己','丙癸','丙癸明暗均缺，按申月专段查己')
        if(key==='丙寅'||key==='丙巳'||key==='丁申'){
          const [origin,alternate]=key==='丁申'?['甲','乙']:['壬','癸']
          adopt(origin,raw.assist,rule.label,{[origin]:alternate})
          record('候补',result.status==='未定'?null:result.items[0].effectiveStem===alternate,'候补',result.reason)
        }
        if(key==='丙戌') result.assist='癸'
        if(key==='丙辰') result.assist='庚'
        if(key==='辛酉') result.assist=''
        if(key==='丁子'){
          result.alternatives.push('甲先庚辅')
          record('无比印',false,'排除分支','另透丁或印，排除全无比印。其余例外未核。')
          result.reason='排除全无比印，甲庚暂列候选。月时两壬争合'+
            (visible[1]==='壬'&&visible[2]==='壬'?'有线索。':'未见，仍须审其他例外。')
        }
        if(['丙卯','丁巳','壬酉'].includes(key)){
          result.alternatives.push(key==='丙卯'?'己':'戊')
          return stop('另取','未定',rule.label+'。跨五行另取未作等价替代，暂不细分。')
        }
      }
    }
    // 只有可以排除竞争条件的分支进入决策。支形齐备不作成化。
    if(key==='甲未') result.alternatives=['通常丁先庚后（第5段）','木盛先庚（第5、8段与徐注对读）','庚盛先丁（第5、8段）']
    if(key==='庚巳') result.alternatives=['壬调和（第1段）','戊配合（第1段）','丙相佐（第1、2段）','金局转强后审丁（第2、3段）']
    if(key==='丙亥'){
      result.alternatives=['木旺审庚','水旺审戊','火旺审壬']
      // 亥中固定藏壬，不能依靠全无壬排除壬多，三条路径继续待核。
    }
    const d=rule.decision
    if(d && (!d.when || literal(d.when,facts)) && (!d.unresolvedOnly || !raw.branch)){
      const excluded=d.exclude.every(id=>tests[id]===false)
      if(!excluded && d.block) return stop(d.block,'未定',d.reason)
      if(excluded && d.required) adopt(d.required,d.assist||'',d.reason)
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
