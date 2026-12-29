'use strict'

const FolkClimateNeed=(()=>{
  const node=typeof module!=='undefined' && module.exports
  const chart=node?require('./chart'):FolkChart
  const {stemElements,branches,controls}=chart
  const revision='conditions-1'
  const path=key=>'bazi.facts.natal.'+key
  const unique=items=>[...new Set(items)]
  const validStem=s=>typeof s==='string' && Object.hasOwn(stemElements,s)
  const monthNames=['DA_XUE','小寒','立春','惊蛰','清明','立夏','芒种','小暑','立秋','白露','寒露','立冬','大雪','XIAO_HAN']
  const pad=n=>String(n).padStart(2,'0')

  // 节令一律用原始北京时间。年首、年尾借库表中的相邻年节令作闭开区间边界。
  function birthSegment(natal,rule) {
    const clock=natal?.chart?.times?.clock
    const term=rule?.segment??null
    const factIds=clock?[path('chart.times.clock')]:[]
    const result=(phase,reason,monthBranch=null)=>({term,phase,reason,monthBranch,factIds})
    const unknown=()=>result('unknown','出生节令界点缺失或年份不符，不能确定分段。')
    if (!clock) {
      if (term && term!=='半月') return unknown()
      return result('none',term?'半月分界未核，只保留共同结论。':'本条不另分节内时段。')
    }
    const {date,hour,minute,second=0}=clock
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || ![hour,minute,second].every(Number.isInteger) ||
        hour<0 || hour>23 || minute<0 || minute>59 || second<0 || second>59) return unknown()
    const time=date+' '+[hour,minute,second].map(pad).join(':')
    const year=Number(date.slice(0,4))
    let month,point
    try {
      const table=chart.lunarAt(clock).getJieQiTable()
      const times=monthNames.map(name=>table[name].toYmdHms())
      if (!times.every((value,i)=>value.startsWith((year+(i===0?-1:i===13?1:0))+'-') &&
          (!i || times[i-1]<value))) return unknown()
      const index=times.findIndex((value,i)=>value<=time && time<times[i+1])
      if (index<0) return unknown()
      month='子丑寅卯辰巳午未申酉戌亥子'[index]
      if (term && term!=='半月') {
        point=table[term].toYmdHms()
        if (!point.startsWith(year+'-') || point<=times[index] || point>=times[index+1]) return unknown()
      }
    } catch { return unknown() }
    if (month!==natal.monthBranch) throw Error('出生节令与本命月支不符')
    if (!term) return result('none','北京时间核为'+month+'月，本条不另分段。',month)
    if (term==='半月') return result('unknown','半月分界未核，不以公历日期或中气代替。',month)
    return time<point?result('before','出生在'+term+'前。',month):result('from','出生在'+term+'起的后段。',month)
  }

  // 扫描所有支的原始藏干顺序。日主单列，不能当作另透的比肩。
  function complete(n) {
    return n?.pillars?.length===4 && Array.from(n.pillars).every(p=>validStem(p?.stem) &&
      typeof p.branch==='string' && p.branch.length===1 && branches.includes(p.branch) && Array.isArray(p.hidden) &&
      Array.from(p.hidden).every(h=>validStem(h?.stem) && ['本气','中气','余气'].includes(h.rank)))
  }
  function stemEvidence(natal,stem) {
    if (!validStem(stem)) throw Error('调候天干无效')
    const element=stemElements[stem], visible=[],hidden=[],other=[],relationIds=[],factIds=[]
    const evidence={stem,element,visible,hidden,other,controls:[],dayMaster:natal?.dayStem===stem,
      relationIds,factIds,complete:complete(natal)}
    if (!evidence.complete) return evidence
    natal.pillars.forEach((p,index)=>{
      const column='年月日时'[index]
      const id=path('pillars.'+index)
      factIds.push(id+'.stem',id+'.hidden')
      const shown={index,stem:p.stem,label:column+'干'+p.stem,factId:id+'.stem'}
      // 明干相克只提供线索，是否受制另由原条所列条件核实。
      if (controls[stemElements[p.stem]]===element)
        evidence.controls.push({...shown,label:shown.label+'克'+stem})
      if (p.stem===stem) {
        if (index!==2) visible.push(shown)
      } else if (stemElements[p.stem]===element) other.push(shown)
      p.hidden.forEach((h,i)=>{
        if (stemElements[h.stem]!==element) return
        const target=h.stem===stem?hidden:other
        target.push({index,branch:p.branch,stem:h.stem,rank:h.rank,factId:id+'.hidden.'+i,
          label:column+'支'+p.branch+'藏'+h.stem+'（'+h.rank+'）'})
      })
    })
    natal.relations?.forEach((r,i)=>{
      const positions=r.type==='天干五合'?visible:hidden
      if (r.id && r.indices?.some(j=>positions.some(p=>p.index===j) ||
          (r.type==='天干五合' && j===2 && evidence.dayMaster))) {
        relationIds.push(r.id)
        factIds.push(path('relations.'+i))
      }
    })
    return evidence
  }

  const titles={
    beforeTerm:'节内界点前',fromTerm:'节内界点起',firstHalf:'上半月',secondHalf:'下半月',
    manyMetalWater:'金水多',notManyMetalWater:'金水不多',fewGeng:'庚少',notFewGeng:'庚不少',
    visibleGui:'癸透',visibleBing:'丙透',hiddenBing:'丙藏',notVisiblePeer:'无其他比劫透出',
    strongWood:'木旺',strongFire:'火旺',strongWater:'水旺',fireFormation:'成火局',
    noFireFormation:'未成火局',noWoodFormation:'未成木局',noEarthFormation:'未成土局',
    visibleWater:'水透',visibleFire:'火透',visibleEarth:'土透',hasMetal:'见金',noMetal:'不见金',
    visibleGuiNoWuJi:'癸透而戊己不透',visibleDingNoRen:'丁透而壬不透',
    guiObstruction:'癸水阻隔',wuGuiTransformed:'戊癸合化'
  }
  const opposite={notManyMetalWater:'manyMetalWater',notFewGeng:'fewGeng',secondHalf:'firstHalf',
    noFireFormation:'fireFormation',noWoodFormation:'woodFormation',noEarthFormation:'earthFormation'}

  // 只有明透、藏干、节气能从现有事实直接读出。强旺、多少、合化等缺独立证据时保持三值未知。
  function condition(id,n,segment) {
    const factIds=[]
    let value=null
    if (id==='beforeTerm' || id==='fromTerm') {
      factIds.push(...(segment.factIds??[]))
      if (['before','from'].includes(segment.phase)) value=segment.phase===(id==='beforeTerm'?'before':'from')
    } else if (complete(n)) {
      const visible=n.pillars.filter((_,i)=>i!==2).map(p=>p.stem)
      const has=stem=>visible.includes(stem)
      const shows=element=>visible.some(stem=>stemElements[stem]===element)
      const hidden=n.pillars.flatMap(p=>p.hidden.map(h=>h.stem))
      const metal=shows('金') || hidden.some(stem=>stemElements[stem]==='金')
      const direct={
        visibleGui:has('癸'),hiddenBing:hidden.includes('丙'),visibleBing:has('丙'),
        visibleFire:shows('火'),visibleWater:shows('水'),visibleEarth:shows('土'),
        visibleGuiNoWuJi:has('癸') && !has('戊') && !has('己'),
        visibleDingNoRen:has('丁') && !has('壬'),notVisiblePeer:!shows(stemElements[n.dayStem]),
        hasMetal:metal,noMetal:!metal,
        guiObstruction:has('癸')?null:false,wuGuiTransformed:has('戊') && has('癸')?null:false
      }
      if (Object.hasOwn(direct,id)) {
        value=direct[id]
        factIds.push(path('pillars'))
      }
      if (value===null) {
        const field=opposite[id]??id
        const checked=n.conditions?.[field]
        if (typeof checked==='boolean') {
          value=field===id?checked:!checked
          factIds.push(path('conditions.'+field))
        } else if (field==='firstHalf' && typeof n.conditions?.secondHalf==='boolean') {
          value=id==='secondHalf'?n.conditions.secondHalf:!n.conditions.secondHalf
          factIds.push(path('conditions.secondHalf'))
        }
      }
    }
    if (!factIds.length && n?.pillars) factIds.push(path('pillars'))
    const reason=(titles[id]??id)+(value===null?'未核实。':value?'成立。':'不成立。')
    return {id,value,reason,factIds}
  }

  function matchConditions(rule,natal,segment=birthSegment(natal,rule)) {
    const branches=rule?.branches??[]
    const ids=unique(branches.flatMap(b=>b.conditions))
    const conditions=ids.map(id=>condition(id,natal,segment))
    const checks=Object.fromEntries(conditions.map(c=>[c.id,c.value]))
    const result=(reason,b=null)=>({
      branch:b?.id??null,reason,conditions,required:b?[...b.required]:[],assist:b?.auxiliary.join('')??'',
      factIds:unique([...(segment.factIds??[]),...conditions.flatMap(c=>c.factIds)])
    })
    if (!branches.length) return result(rule?.note||'本条未核实可用分支，仅作解读。')
    if (!complete(natal)) return result('四柱或藏干资料不全，不能核实分支。')
    if (segment.phase==='unknown' && rule.segment!=='半月') return result(segment.reason)
    const rules=node?require('./climate-rules'):FolkClimateRules
    const outcomes=branches.map(branch=>({branch,hit:rules.branchMatch(rule,branch,natal,checks)}))
    const possible=outcomes.filter(o=>o.hit!==false)
    const matched=possible.filter(o=>o.hit===true).map(o=>o.branch)
    if (matched.length>1) return result('多项条件同时命中，不能确定先后。')
    if (possible.length>matched.length) return result('关键条件未核实，保留未定。')
    if (!matched.length) return result('当前条件未命中可执行分支。')
    return result(matched[0].reason,matched[0])
  }

  function evaluateEvidence(e,test) {
    const {visible,hidden,dayMaster,other}=e
    const shown=visible.length>0 || (dayMaster && test!=='other-visible-rooted')
    const rooted=hidden.length>0
    const criteria={
      'visible-rooted':[shown && rooted,'透出且有同干根'],
      'other-visible-rooted':[shown && rooted,'除日主外另透且有同干根'],
      visible:[shown,'明透'],hidden:[rooted,'藏于支'],
      'chen-xu-hidden':[hidden.some(h=>h.branch==='辰' || h.branch==='戌'),'藏于辰或戌']
    }
    if (!Object.hasOwn(criteria,test)) return {status:'未定',reason:'本条透藏判据未核。'}
    const [meets,description]=criteria[test]
    if (meets) return {status:'已有',reason:e.stem+'已'+description+'。'}
    if (shown || rooted) return {status:'部分具备',reason:e.stem+'已见，尚未满足「'+description+'」。'}
    if (other.length) return {status:'部分具备',reason:'仅见同五行异干，不能据此认定'+e.stem+'已满足。'}
    return {status:'待补',reason:e.stem+'未见，原条要求'+description+'。'}
  }

  function assessStem(stem,natal,rule,check) {
    const evidence=stemEvidence(natal,stem)
    const test=rule.criteria?.[stem]??'visible-rooted'
    const item={stem,element:evidence.element,test,evidence,substitute:null,effectiveStem:null,
      ...evaluateEvidence(evidence,test),factIds:[...evidence.factIds]}
    function blocked(status,reason) { return {...item,status,reason} }
    for (const limit of rule.restrictions??[]) {
      if (limit.stem!==stem) continue
      const c=check(limit.condition)
      item.factIds.push(...c.factIds)
      if (c.value===null) return blocked('未定',c.reason+limit.reason)
      if (c.value) return blocked('受制',c.reason+limit.reason)
    }
    if (item.status==='已有') item.effectiveStem=stem
    // 只在本干确实缺席时核对一次明列的替代，不能沿替代链继续寻找。
    const alternate=rule.substitutes?.[stem]
    if (!alternate || evidence.visible.length || evidence.hidden.length || evidence.dayMaster) return item
    const candidate=stemEvidence(natal,alternate)
    if (!candidate.visible.length && !candidate.hidden.length && !candidate.dayMaster)
      return {...item,reason:item.reason+'原条允许替代的'+alternate+'也未见。'}
    const alternateTest=rule.criteria?.[alternate]??'visible-rooted'
    const substitute={stem:alternate,test:alternateTest,evidence:candidate,...evaluateEvidence(candidate,alternateTest)}
    item.substitute=substitute
    item.factIds=unique([...item.factIds,...candidate.factIds])
    const requirements=(rule.substituteConditions?.[stem]??[]).map(check)
    for (const c of requirements) item.factIds.push(...c.factIds)
    if (requirements.some(c=>c.value!==true)) {
      const status=requirements.some(c=>c.value===false)?'部分具备':'未定'
      const reason=alternate+'替代'+stem+'的条件不足。'+requirements.map(c=>c.reason).join('')
      Object.assign(substitute,{status,reason})
      return blocked(status,reason)
    }
    if (substitute.status==='已有')
      return {...item,status:'已有',effectiveStem:alternate,reason:stem+'未见，按原条以'+alternate+'替代。'+substitute.reason}
    return blocked(substitute.status,stem+'未见，替代也未满足。'+substitute.reason)
  }

  function assessClimate(natal,rule) {
    const sourceIds=rule?.sourceId?[rule.sourceId]:[]
    const base={revision,sourceIds,branch:null,segment:null,conditions:[],required:[],assist:'',
      items:[],pending:[],preferredElements:[],factIds:[],status:'未定'}
    if (rule?.revision!==revision) return {...base,reason:'调候条件修订缺失或不可用。'}
    if (!natal?.dayStem || !natal.monthBranch) return {...base,reason:'日干或月支资料不全。'}
    const key=natal.dayStem+natal.monthBranch
    if (key!==rule.key || rule.sourceId!=='qtbj.'+key)
      throw Error('调候条件条目与日干、月支不符')
    const segment=birthSegment(natal,rule)
    const match=matchConditions(rule,natal,segment)
    const factIds=unique([path('dayStem'),path('monthBranch'),...match.factIds])
    const result={...base,...match,segment,factIds}
    if (!match.branch || !match.required.length) return result
    return assessMatched(natal,rule,match,result,segment)
  }

  // 不同版本只共用已选中分支的逐干核查，不跨版本查找或替换条件表。
  function assessMatched(natal,rule,match,result,segment){
    function check(id) {
      let row=match.conditions.find(c=>c.id===id)
      if (!row) {
        row=condition(id,natal,segment)
        match.conditions.push(row)
      }
      return row
    }
    const items=match.required.map(stem=>assessStem(stem,natal,rule,check))
    const pending=items.filter(i=>i.status==='待补').map(i=>i.stem)
    const status=['未定','受制','部分具备','待补','已有'].find(s=>items.some(i=>i.status===s))
    const preferredElements=status==='待补'?unique(pending.map(stem=>stemElements[stem])):[]
    const reason=items.map(i=>i.reason).join('')+(pending.length && !preferredElements.length?'共同需求未能全部核实，不单取其中一干。':'')
    return {...result,items,pending,preferredElements,status,reason,
      factIds:unique([...result.factIds,...items.flatMap(i=>i.factIds)])}
  }

  return Object.freeze({revision,birthSegment,matchConditions,stemEvidence,assessClimate,assessMatched})
})()
if (typeof module!=='undefined') module.exports=FolkClimateNeed
