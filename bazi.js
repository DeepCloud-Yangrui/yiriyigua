'use strict'

const FolkBazi = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {isFusion}=node?require('./context'):FolkContext
  const {buildBazi} = node ? require('./bazi-facts') : FolkBaziFacts
  const {readTimeline} = node ? require('./bazi-time') : FolkBaziTime
  const {climate} = node ? require('./sources') : FolkSources
  const {baziAnalyze,stemElements} = node ? require('./chart') : FolkChart
  const {elements,relationOf,controls,generates} = node ? require('./elements') : FolkElements
  const names={balance:'扶抑',seasonal:'调候',structure:'格局',bridge:'通关'}
  const actions={同我:'同类帮身',生我:'生身',我生:'泄身',我克:'耗身',克我:'克身'}
  const helpers=rel=>rel==='同我' || rel==='生我'
  const stemLabel=p=>p.name[0]+'干'+p.stem+p.stemElement
  const branchLabel=p=>p.name[0]+'支'+p.branch
  const path=p=>'natal.pillars.'+p.index

  // 软件自定。月支、其余三支、日主以外三干各回答一个问题，月令根不重复计入得地。
  function strengthOf({pillars,dayElement,dayStem}) {
    const relation=e=>relationOf(dayElement,e)
    const assists=e=>helpers(relation(e))
    const month=pillars[1], main=month.hidden[0]
    const others=pillars.filter(p=>p.index!==1)
    const stems=pillars.filter(p=>p.index!==2)
    const roots=others.flatMap(p=>p.hidden.filter(h=>h.element===dayElement)
      .map(h=>({label:branchLabel(p)+'藏'+h.stem+'（'+h.rank+'）',direct:h.stem===dayStem || h.rank==='本气'})))
    const firm=roots.some(r=>r.direct)
    const noRoot=others.filter(p=>!p.hidden.some(h=>h.element===dayElement)).map(branchLabel)
    const support=stems.filter(p=>assists(p.stemElement))
    const minority=stems.filter(p=>assists(p.stemElement)!==(support.length>=2))
    const action=p=>stemLabel(p)+actions[relation(p.stemElement)]
    const evidence=[
      {name:'得令',verdict:assists(main.element)?'助身':'泄耗克',
        reason:branchLabel(month)+'本气'+main.stem+main.element+'，对'+dayStem+dayElement+'为'+actions[relation(main.element)]+'。',
        counter:month.hidden.length===1?'本月支只藏一干，仍需看其他柱位。':
          '另藏'+month.hidden.slice(1).map(h=>h.stem+h.element+actions[relation(h.element)]).join('、')+'，不重复判断月令。',
        factIds:['natal.dayStem','natal.pillars.1.hidden']},
      {name:'得地',verdict:firm?'助身':roots.length?'持平':'泄耗克',
        reason:roots.length?roots.map(r=>r.label).join('、')+'。'+(firm?'有同干或本气同五行的根。':'仅中余气异干同五行，暂取持平。'):
          '年、日、时三支均未见'+dayElement+'根，日主在这三支少助。',
        counter:(roots.length && noRoot.length?noRoot.join('、')+'未见同类根。':'')+'月支单独看得令，在此不重复。',
        factIds:['natal.dayStem',...others.map(p=>path(p)+'.hidden')]},
      {name:'得势',verdict:support.length>=2?'助身':'泄耗克',
        reason:stems.map(action).join('、')+'。助身 '+support.length+' 干，泄耗克 '+(3-support.length)+' 干。',
        counter:minority.length?'反向依据为'+minority.map(action).join('、')+'。':'三干同向，藏干与日主本人不计入此项。',
        factIds:['natal.dayStem',...stems.map(p=>path(p)+'.stem')]}
    ]
    const helps=evidence.filter(e=>e.verdict==='助身').length
    const drains=evidence.filter(e=>e.verdict==='泄耗克').length
    let special=null
    if (support.length===3 && pillars.every(p=>assists(p.hidden[0].element)))
      special='三干及四支本气均生扶日主，专旺等特殊格局需人工核对。'
    if (!support.length && !pillars.some(p=>p.hidden.some(h=>assists(h.element))))
      special='四支无根且未见生扶，从格条件需人工核对。'
    const strength=special?'无法判断':helps===drains?'相当':helps>drains?'偏旺':'偏弱'
    return {evidence,strength,special}
  }

  function balanceOfNatal({dayElement,pillars},{strength,special}) {
    const byRelation=Object.fromEntries(elements.map(e=>[relationOf(dayElement,e),e]))
    const support=[byRelation.同我,byRelation.生我]
    const drain=[byRelation.我生,byRelation.我克,byRelation.克我]
    const locations=list=>{
      const found=pillars.flatMap(p=>[
        ...(p.index!==2 && list.includes(p.stemElement)?[stemLabel(p)]:[]),
        ...p.hidden.filter(h=>list.includes(h.element)).map(h=>branchLabel(p)+'藏'+h.stem+h.element)
      ])
      return found.join('、')||'未见'
    }
    const reason={偏弱:'日主偏弱，取同类与生身者为喜。',偏旺:'日主偏旺，取泄、耗、克身者为喜。',
      相当:'助身与泄耗克相当，喜忌暂不判断。',无法判断:'暂不定喜忌。'+special}[strength]
    return {reason,source:'软件自定 · 得令、得地、得势三项对照，根气见得地。',
      favor:strength==='偏弱'?support:strength==='偏旺'?drain:[],
      avoid:strength==='偏弱'?drain:strength==='偏旺'?support:[],
      details:['受助　'+locations(support),'受克　'+locations([byRelation.克我]),
        '泄身　'+locations([byRelation.我生]),'耗身　'+locations([byRelation.我克])],
      factIds:['natal.dayStem',...pillars.map(path)]}
  }

  function climateOf({dayStem,monthBranch},refining) {
    const entry=climate(dayStem,monthBranch)
    const factIds=['natal.dayStem','natal.monthBranch']
    if (!entry) return {reason:dayStem+'日'+monthBranch+'月的调候条目尚未核对，保留未定。',
      source:'待核对 · 不按四季套用',factIds}
    return {reason:entry.reason,source:'典籍依据 · '+entry.source,sourceId:entry.id,factIds,
      favor:entry.favor,avoid:entry.avoid,details:[
        entry.stems ? (entry.stems.length>1?'并用':'首用')+'天干　'+[...entry.stems].join('、')+'。未列的五行保留未定。'
          :'本条按条件取用，仅凭日干和月支不能定喜忌。',
        '段号按季篇内的正文计算，略过命例表。'+(refining?'调候不另投票，符合本版条件时只细分最高并列组。':'调候只供对照，不参与融合排序。')
      ]}
  }

  function visibleComplete(pillars) {
    return Array.isArray(pillars) && pillars.length===4 && Array.from(pillars).every((p,i)=>
      p?.index===i && Object.hasOwn(stemElements,p.stem) && p.stemElement===stemElements[p.stem])
  }
  const monthBreak=r=>r.indices.includes(1) && r.status==='成立' && ['冲','刑','害','破'].includes(r.type)
  const evidencePath=p=>'bazi.facts.'+path(p)

  // 本气用于格局说明。是否依赖受影响的月支，须按实际生效干另查全部藏干的同干根。
  function structureEvidence(natal) {
    const sourceIds=['bazi-structure'], {pillars,relations}=natal??{}
    if (!visibleComplete(pillars) || !Array.isArray(relations) ||
        !pillars.every(p=>Array.isArray(p.hidden) && p.hidden.length &&
          p.hidden.every(h=>h && Object.hasOwn(stemElements,h.stem)))) {
      return {available:false,mainStem:null,mainElement:null,visibleIndices:[],rootIndices:[],
        rootIndicesByStem:{},breaks:[],monthOnlyRoot:false,factIds:[],sourceIds,
        reason:'月令、透干、藏干或干支关系资料不全，无法核实唯一根。'}
    }
    const mainStem=pillars[1].hidden[0].stem
    const mainElement=stemElements[mainStem]
    const visibleIndices=pillars.filter(p=>p.stem===mainStem).map(p=>p.index)
    const rootIndicesByStem=Object.fromEntries(Object.keys(stemElements).map(stem=>
      [stem,pillars.filter(p=>p.hidden.some(h=>h.stem===stem)).map(p=>p.index)]))
    const rootIndices=rootIndicesByStem[mainStem]
    const seen=new Set(), breaks=[]
    for (const [i,r] of relations.entries()) {
      if (!monthBreak(r) || seen.has(r.id)) continue
      seen.add(r.id)
      breaks.push({id:r.id,type:r.type,indices:[...r.indices],label:r.label,status:r.status,
        sourceIds,factIds:['bazi.facts.natal.relations.'+i]})
    }
    const factIds=pillars.flatMap(p=>[evidencePath(p)+'.stem',evidencePath(p)+'.hidden'])
    factIds.push('bazi.facts.natal.relations')
    const names=indices=>indices.map(i=>pillars[i].name).join('、')
    const reason='月支'+pillars[1].branch+'本气'+mainStem+mainElement+
      (visibleIndices.length?'透'+names(visibleIndices):'未透干')+'，同干根见'+names(rootIndices)+'。'+
      (breaks.length?'月支有'+breaks.map(r=>r.label).join('、')+'，须逐干核实是否另有根。':'月支未见已成立的冲刑害破。')
    return {available:true,mainStem,mainElement,visibleIndices,rootIndices,rootIndicesByStem,
      monthOnlyRoot:rootIndices.length===1 && rootIndices[0]===1,breaks,reason,factIds,sourceIds}
  }

  // 只看四个明干。重复出现的起点和终点保留柱位，不复制整条路径。
  function bridgePaths(pillars) {
    const visible=e=>pillars.filter(p=>p.stemElement===e).map(p=>p.index)
    const paths=[]
    for (const from of elements) {
      const to=controls[from], via=generates[from]
      const fromIndices=visible(from), toIndices=visible(to), viaIndices=visible(via)
      if (!fromIndices.length || !toIndices.length || generates[via]!==to) continue
      paths.push({from,via,to,fromIndices,toIndices,viaIndices,visible:viaIndices.length>0})
    }
    return paths
  }

  function bridgeEvidence(natal) {
    const sourceIds=['bazi-bridge'], pillars=natal?.pillars
    if (!visibleComplete(pillars))
      return {available:false,paths:[],reason:'四柱明干不全，无法核实通关路径。',sourceIds,factIds:[]}
    const factIds=pillars.map(p=>evidencePath(p)+'.stem')
    const paths=bridgePaths(pillars).map(p=>({...p,sourceIds,factIds,
      reason:p.from+'克'+p.to+'，'+p.from+'生'+p.via+'、'+p.via+'生'+p.to+'。'+
        (p.visible?p.via+'已经透干，不再优先。':p.via+'未透干，仍须核对扶抑与调候。')}))
    const reason=paths.map(p=>p.reason).join('')||'四柱明干之间未见相克，无通关路径。'
    return {available:true,paths,reason,sourceIds,factIds}
  }

  function patternOf({pillars,relations}) {
    const month=pillars[1], main=month.hidden[0]
    const visible=main.visibleAt.map(i=>pillars[i].name)
    const roots=pillars.filter(p=>p.hidden.some(h=>h.stem===main.stem)).map(branchLabel)
    const breaks=relations.filter(monthBreak)
    const details=[
      main.stem+(visible.length?'透'+visible.join('、'):'未透干')+'，同干根见'+roots.join('、')+'。',
      breaks.length?'月支并见'+breaks.map(r=>r.label).join('、')+'，需核对破格条件。':'月支未见已成立的冲、刑、害、破。'
    ]
    const candidate=branchLabel(month)+'本气'+main.stem+main.element+'为'+main.god+'。'
    const reason=candidate+(!visible.length || breaks.length?'条件不足，暂不定格。':'可作格局候选，仍需人工核对成格与喜忌。')
    return {reason,details,source:'软件自定 · 月令本气、透干、同干根和月支关系。',
      factIds:['natal.dayStem','natal.pillars.1.hidden.0','natal.relations',...pillars.map(path)]}
  }

  function bridgesOf({pillars}) {
    const visible=e=>pillars.filter(p=>p.stemElement===e).map(stemLabel).join('、')
    const details=[]
    for (const {from,via,to} of bridgePaths(pillars)) {
      details.push(visible(from)+'克'+visible(to)+'。可看'+from+'生'+via+'、'+via+'生'+to+'。'+
        (visible(via)?'中间五行见'+visible(via)+'。':via+'未透干。'))
    }
    return {reason:details.length?'按明干相克列出可衔接的五行，能否通关仍需另辨，不直接定喜忌。':'四柱明干之间未见相克，暂无通关路径。',
      details,source:'软件自定 · 只看明干，按相克的五行对去重。',factIds:pillars.map(p=>path(p)+'.stem')}
  }

  function comparisonOf(natal) {
    const old=baziAnalyze(natal.chart.pillars)
    const {score,strength,support,drain,useful,avoid}=old
    return {version:'core-2.1',score,strength,support,drain,useful,avoid,structureUseful:old.schools.structure.useful}
  }

  function directionOf(school,e) {
    return school.favor.includes(e)?'支持':school.avoid.includes(e)?'制约':'无法判断'
  }

  function differences(schools) {
    const methods=Object.values(schools)
    const conflicts=[]
    for (const e of elements) {
      const likes=methods.filter(s=>s.favor.includes(e)).map(s=>s.name)
      const avoids=methods.filter(s=>s.avoid.includes(e)).map(s=>s.name)
      if (likes.length && avoids.length)
        conflicts.push(e+'在'+likes.join('、')+'列喜，在'+avoids.join('、')+'列忌。两种判断分别保留。')
    }
    return conflicts
  }

  function findingsOf({evidence,schools}) {
    const base={system:'bazi',layer:'本命',usage:'仅作解读'}
    const findings=evidence.map(e=>({...base,id:'bazi.strength.'+e.name,
      subject:e.name,relation:e.verdict,direction:{助身:'支持',持平:'中性',泄耗克:'制约'}[e.verdict],
      factIds:e.factIds,ruleId:'bazi.strength',sourceId:'bazi.balance'}))
    for (const [key,s] of Object.entries(schools)) for (const element of elements) {
      const direction=directionOf(s,element)
      const relation=s.name+{支持:'列喜',制约:'列忌',无法判断:'未定'}[direction]
      findings.push({...base,id:'bazi.'+key+'.'+element,subject:element,relation,direction,
        factIds:s.factIds,ruleId:'bazi.'+key,sourceId:s.sourceId})
    }
    return findings
  }

  // 只核对最终四柱派生的字段，拒绝陈旧十神、根气及关系。chart 直接沿用，不序列化个人信息。
  function matches(value,expected) {
    if (value===expected) return true
    if (!value || typeof value!=='object' || !expected || typeof expected!=='object') return false
    if (Array.isArray(expected) && (!Array.isArray(value) || value.length!==expected.length)) return false
    return Object.keys(expected).every(k=>matches(value[k],expected[k]))
  }

  function assessNatal(natal,school='balance',refining=false) {
    if (typeof school!=='string' || !Object.hasOwn(names,school)) throw Error('八字流派无效')
    try {
      if (!matches(natal,buildBazi(natal?.chart))) throw Error('本命资料与四柱不符，请重新排盘。')
    } catch (error) {
      return {facts:{},findings:[],warnings:[error.message],status:'不可用'}
    }
    const strength=strengthOf(natal)
    const methods={balance:balanceOfNatal(natal,strength),seasonal:climateOf(natal,refining),
      structure:patternOf(natal),bridge:bridgesOf(natal)}
    const warnings=[]
    if (!methods.seasonal.sourceId) warnings.push(methods.seasonal.reason)
    if (strength.special) warnings.push(strength.special)
    const schools={}
    for (const [key,method] of Object.entries(methods)) {
      const {favor=[],avoid=[]}=method
      const unknown=elements.filter(e=>!favor.includes(e) && !avoid.includes(e))
      schools[key]={name:names[key],active:key===school,sourceId:'bazi.'+key,details:[],
        ...method,favor,avoid,unknown}
    }
    const facts={natal,...strength,activeSchool:school,schools,comparison:comparisonOf(natal),conflicts:differences(schools)}
    return {facts,findings:findingsOf(facts),warnings,status:warnings.length?'部分可用':'完整'}
  }

  function readBaziAt(natal,ctx,school='balance') {
    const fusion=isFusion(ctx.version)
    const reading=assessNatal(natal,school,fusion && ctx.version!=='fusion-1')
    if (reading.status==='不可用') return reading
    const timeline=readTimeline(natal,ctx)
    const facts={...reading.facts,...timeline.facts,timelineStatus:timeline.status,
      timelineWarnings:timeline.warnings,dayReference:null}
    const warnings=[...reading.warnings,...timeline.warnings]
    const findings=[...reading.findings,...timeline.findings]
    const day=facts.layers[3]
    if (day?.element) {
      const element=day.element
      const direction=directionOf(facts.schools.balance,element)
      const relation={支持:'扶抑列喜',制约:'扶抑列忌',无法判断:'扶抑未定'}[direction]
      const reason='流日天干'+day.stem+'属'+element+'，本命'+relation+'。'+(fusion
        ?'融合版只在无冲突且前三项同序时，用流日细分顺序。'
        :'仅作同序参考，不改七步结果。')
      facts.dayReference={element,direction,reason}
      findings.push({id:'bazi.day-reference',system:'bazi',layer:'流日',subject:element,relation,direction,
        factIds:['layers.3.element','schools.balance.favor','schools.balance.avoid'],
        ruleId:'bazi.day-reference',sourceId:'bazi.day-reference',usage:fusion?'参与计算':'仅作解读'})
    }
    const status=reading.status==='完整' && timeline.status==='完整'?'完整':'部分可用'
    return {facts,findings,warnings,status}
  }

  return {buildBazi,assessNatal,readBaziAt,structureEvidence,bridgeEvidence}
})()
if (typeof module !== 'undefined') module.exports=FolkBazi
