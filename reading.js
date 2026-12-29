'use strict'

const FolkReading = (() => {
  const node=typeof module!=='undefined' && module.exports
  const {trigrams}=node?require('./meihua'):(typeof FolkMeihua==='undefined'?{}:FolkMeihua)
  const {isFusion}=node?require('./context'):(typeof FolkContext==='undefined'?{}:FolkContext)
  const usesVerdict=v=>['fusion-2.0','fusion-2.1'].includes(v)
  const labels={meihua:'梅花',bazi:'八字',ziwei:'紫微'}
  const trigram=n=>trigrams[n-1]
  const facts=reading=>reading?.status==='不可用'?null:reading?.facts
  const unique=ids=>[...new Set(ids.filter(Boolean))]
  const section=(title,paragraphs,ids=[])=>({title,paragraphs,sourceIds:unique(ids)})
  const lookup=(sources,id)=>sources?.lookupSource?.(id)

  // 按原记录展开主客关系，保留「体生用」和「用生体」的方向。
  function describe(body,other,label,relation) {
    if (relation==='体'+label+'比和') return other===body?'体用同为'+body:other+'与'+body+'比和'
    return relation.replace('体',body).replace(label,other)
  }

  function guaText(reading) {
    const m=facts(reading), g=m?.gua
    if (!trigrams || !g?.mutual || !m.relations) return {
      summary:'梅花卦象资料不足，暂时无法对照本卦与变卦。',
      basis:section('依据',['本卦或体用资料不足。']),
      change:section('变化',['缺少可核对的本、互、变卦记录。'])
    }
    const body=trigram(g.body)+g.bodyElement
    const original=describe(body,trigram(g.use)+g.useElement,'用',g.relation)
    const changed=describe(body,trigram(g.newUse)+g.newUseElement,'用',g.newRelation)
    const summary=g.name+g.lineName+'动，变为'+g.changed+'，'+
      (g.relation===g.newRelation?'变化前后均为'+g.relation:original+'转为'+changed)+'。'
    const cast=g.casting==='numbers'?'报数起卦，两数之和定动爻，不加时支数。':
      g.time?'按'+g.hourBranch+'时起卦。':''
    const castId=g.casting==='numbers'?'meihua.numbers':g.time?'meihua.vol1':null
    const line=reading.findings.find(f=>f.id==='meihua.line')
    const position='一二三四五六'[g.line-1]
    const basis=section('依据',[
      cast+g.name+'上'+trigram(g.upper)+'下'+trigram(g.lower)+'，第'+position+'爻（'+g.lineName+'）由'+
      g.lineNature+'转'+(g.after[g.line-1]?'阳':'阴')+'。以'+body+'为体，'+original+'。'
    ],[castId,line?.sourceId,m.relations.original.sourceId])

    const mutual=({label,trigram:n,element,relation})=>describe(body,label+trigram(n)+element,label,relation)
    const change=section('变化',[
      '从'+g.mutual.source+'取互，得到'+g.mutual.name+'。'+mutual(m.relations.lower)+'，'+
      mutual(m.relations.upper)+'。变为'+g.changed+'后，体卦不变，'+changed+'。'
    ],['meihua.mutual',m.relations.changed.sourceId])
    return {summary,basis,change}
  }

  function baziText(b,ids) {
    const school=b?.schools?.[b.activeSchool], n=b?.natal
    if (!school?.active || !n) return '八字本命资料不足，喜忌未定。'
    const month=n.pillars[1].hidden.map(h=>h.stem).join('、')
    ids.push('bazi.hidden',school.sourceId)
    const tendency=school.favor.length || school.avoid.length?
      '喜'+(school.favor.join('、')||'未定')+'，忌'+(school.avoid.join('、')||'未定'):'喜忌未定'
    return '八字日主为'+n.dayStem+n.dayElement+'，生于'+n.monthBranch+'月，月支藏'+month+'。'+
      (b.activeSchool==='balance'?'三术对照用三项扶抑，看得令、得地和得势，日主'+b.strength:school.name+'法')+'，'+tendency+'。'
  }

  function ziweiText(z,ids) {
    const natal=z?.natal?.mutagens, daily=z?.layers?.find(l=>l.key==='daily')?.mutagens
    if (natal?.length) ids.push('ziwei.natal')
    if (daily?.length) ids.push('ziwei.horoscope')
    if (!natal?.length && !daily?.length) return '紫微本命与流日四化资料不足。'
    const list=(rows,label)=>rows?.length?
      label+rows.map(m=>m.star+'化'+m.type).join('、'):label+'四化资料不足'
    const pairs=[]
    for (const m of natal??[]) {
      const d=daily?.find(item=>item.star===m.star)
      if (d) pairs.push('本命'+m.star+'化'+m.type+'，流日'+d.star+'化'+d.type)
    }
    const comparison=pairs.length?pairs.join('。'):list(natal,'本命')+'，'+list(daily,'流日')
    return '紫微分本命与流日两层看。'+comparison+'。'
  }

  const criteria={'visible-rooted':'透干且有同干根',visible:'明透',hidden:'藏于支',
    'other-visible-rooted':'除日主外另透且有同干根','chen-xu-hidden':'藏于辰或戌'}
  function needEvidence(item,natal) {
    const e=item.evidence
    if (!e?.visible || !e.hidden || e.complete===false) return item.stem+'的透藏资料不足。'
    const positions=rows=>rows.map(x=>x.label).join('、')
    const shown=e.visible.length?'明透于'+positions(e.visible):e.dayMaster?'无其他同干透出':'未透'
    const details=[shown,e.hidden.length?'同干根见'+positions(e.hidden):'未藏']
    if(e.dayMaster) details.push('日主自身另列')
    if(e.other?.length) details.push('同五行异干见'+positions(e.other))
    if(e.controls?.length) details.push('可见相克线索'+positions(e.controls)+'，不据此断定失效')
    const relations=natal?.relations?.filter(x=>e.relationIds?.includes(x.id) && x.status!=='不满足条件')
    if(relations?.length) details.push('所涉组合有'+relations.map(x=>x.label+'（'+x.status+'）').join('、'))
    return item.stem+'　'+details.join('，')+'。'
  }

  // 逐干展示判定器给出的记录，保留替代干自己的证据，不从同五行推断原干已见。
  function needLines(readings) {
    const n=readings.climateNeed
    if (!n || !['fusion-1.2','fusion-2.0','fusion-2.1'].includes(readings.ctx.version)) return []
    const b=facts(readings.bazi)
    const required=n.required.join('、')||'未定'
    const lines=['条文要求　'+required+(n.assist?.length?'，辅用'+[...n.assist].join('、'):'')+'。']
    if(b?.schools?.seasonal?.sourceId?.startsWith('qtbj.')) lines.push(b.schools.seasonal.source)
    if(readings.ctx.version==='fusion-2.1'){
      lines.push('调候复核 · '+n.revision+'　'+(n.locator||'未取得原段')+
        (n.extra?.length?'，同篇补读第 '+n.extra.join('、')+' 段':'')+'。')
      if(n.details?.length) lines.push('原局位置　'+n.details.join('，')+'。')
      for(const item of n.checks??[]){
        const state=item.value===null?'待核':item.value?'成立':'已排除'
        const used=item.effect==='改变必要项'?'已生效 · ':''
        lines.push(item.id+' · '+state+' · '+used+item.effect+'　'+item.reason)
      }
      if(n.alternatives?.length) lines.push('候选路径　'+n.alternatives.join('、')+'，不据此另加优先。')
      if(n.blockedBy?.length) lines.push('停止额外优先　'+n.blockedBy.join('、')+'。')
    }
    if(n.segment?.reason) lines.push('出生节令　'+n.segment.reason)
    for(const c of n.conditions) lines.push('分支条件　'+c.reason)
    for(const item of n.items) {
      if(criteria[item.test]) lines.push(item.stem+'的判据　'+criteria[item.test]+'。')
      lines.push('原局证据　'+needEvidence(item,b?.natal))
      const alt=item.substitute
      if(alt) lines.push('替代核对 · '+alt.status+'　'+needEvidence(alt,b?.natal))
      if(n.items.length>1) lines.push(item.stem+'的要求 · '+item.status+'　'+item.reason)
    }
    const listed=n.items.length>1 && n.reason===n.items.map(i=>i.reason).join('')
    lines.push('满足程度　'+n.status+'。'+(listed?'':n.reason))
    if(n.pending?.length) lines.push('待补天干　'+n.pending.join('、')+'。')
    if(n.branch) lines.push('分支编号　'+n.branch+' · '+n.revision)
    return lines
  }

  const priorityNames={climate:'调候',bridge:'通关'}
  function refinementMethod(s) {
    if(usesVerdict(s.version)) return (priorityNames[s.refinement.prioritySource]||'额外')+'细分'
    return s.version==='fusion-1.2'?'待补细分':'首用细分'
  }

  // 只从本次统一裁决读取方向、限制和唯一优先来源。各步记录另行说明是否采用。
  function verdictLines(readings) {
    const v=readings.baziVerdict
    if(!v || !usesVerdict(readings.ctx.version)) return []
    const b=facts(readings.bazi)
    const {structure,bridges,response}=v
    const lines=(b?.evidence||[]).map(e=>e.name+' · '+e.verdict+'　'+e.reason)
    if(structure){
      lines.push('格局核对　'+structure.reason)
    }
    if(bridges){
      lines.push('通关核对　'+(bridges.paths.length?'明干之间有 '+bridges.paths.length+' 条相生路径。':bridges.reason))
      for(const path of bridges.paths) lines.push([path.from,path.via,path.to].join('→')+'　'+path.reason)
    }
    if(response && b?.layers?.length){
      lines.push('岁运响应　'+response.reason)
      for(const l of response.layers){
        const detail=[l.label,l.pillar,l.tenGod].filter(Boolean).join(' · ')
        lines.push(detail+'　'+l.reason)
      }
    }
    for(const reason of v.limitations) if(reason!==response?.reason) lines.push('限制　'+reason)
    for(const e of v.ignored){
      if(e.reason===e.ignoredReason && response?.layers.some(l=>l.reason===e.reason)) continue
      lines.push('未采用 · '+e.role+'　'+e.ignoredReason)
    }
    const source=priorityNames[v.prioritySource]
    lines.push('优先来源　'+(source?source+' · '+v.preferredElements.join('、'):'无')+'。')
    return unique(lines)
  }

  // 核盘、对照与报告不预判哪一步会采用优先五行。
  function climateNote(readings) {
    const p=readings?.climatePreference
    if (!p || p.version!==readings.ctx.version) return []
    const balance=facts(readings.bazi)?.schools?.balance
    const direction=balance?.favor.length || balance?.avoid.length?
      '支持'+(balance.favor.join('、')||'未定')+'，制约'+(balance.avoid.join('、')||'未定'):'无法判断'
    const verdict=readings.baziVerdict
    const directions=verdict && usesVerdict(p.version)?
      '八字方向　'+[...'木火土金水'].map(e=>e+verdict.directions[e]).join('、'):'扶抑方向　'+direction
    const lines=[directions+'。',p.reason]
    if (readings.climateNeed) lines.push(...p.disagreements.map(d=>d.reason))
    return lines
  }

  // 只展示记录的同池对照值，不把它当成另一版本独立推演的结果。
  function refinementLines(s) {
    const r=s.refinement
    const pad=n=>String(n).padStart(2,'0')
    const group=values=>values.map(pad).join(' ')
    return [
      (r.changed?'本步采用':'本步未采用')+(usesVerdict(s.version)?refinementMethod(s):
        s.version==='fusion-1.2'?'调候待补细分':'调候首用')+'。'+r.reason,
      '细分前　'+group(r.originalGroup)+'。原组第 '+r.originalIndex+' 位，取 '+pad(r.originalValue)+'。',
      '细分后　'+group(r.finalGroup)+'。最终位置第 '+s.index+' 位，取 '+pad(s.value)+'。'+
        (r.changed && !r.valueChanged?'组已缩小，取值不变。':'')
    ]
  }

  function differences(readings,decisions) {
    const b=facts(readings.bazi), z=facts(readings.ziwei)
    const ids=[], paragraphs=[baziText(b,ids)+ziweiText(z,ids)]
    const seasonal=b?.schools?.seasonal
    const note=climateNote(readings)
    if (note.length) {
      const pref=readings.climatePreference
      const evidence=needLines(readings)
      paragraphs.push(note[0],...evidence,...verdictLines(readings),...note.slice(1))
      if (readings.baziVerdict) ids.push(...readings.baziVerdict.sourceIds)
      if (readings.climateNeed) ids.push('climate-conditions',...readings.climateNeed.sourceIds)
      if (seasonal?.sourceId?.startsWith('qtbj.')) paragraphs.push('条文线索　'+seasonal.reason)
      ids.push(pref.ruleId,...pref.sourceIds)
    } else if (seasonal?.sourceId?.startsWith('qtbj.')) {
      paragraphs.push('调候参考　'+seasonal.reason+'此项只供对照。')
      ids.push(seasonal.sourceId)
    }
    if (b?.conflicts?.length) {
      paragraphs.push(b.conflicts.join('')+'仅启用的流派参与五行对照。')
      for (const school of Object.values(b.schools)) {
        if (school.favor.length || school.avoid.length) ids.push(school.sourceId)
      }
    }
    if (!decisions?.length) paragraphs.push('缺少前区五行对照记录。')
    else {
      const conflicts=[]
      for (const [i,d] of decisions.entries()) {
        ids.push(d.sourceId)
        for (const rows of Object.values(d.bySystem)) {
          for (const f of rows) if (f.usage==='参与计算') ids.push(f.sourceId,...(f.sourceIds??[]))
        }
        if (!d.conflicts.length) continue
        const stars=d.bySystem.ziwei.filter(f=>f.usage==='参与计算' && ['支持','制约'].includes(f.direction))
          .map(f=>f.layer+f.relation)
        const voices=d.order.map(k=>labels[k]+d.directions[k]+
          (k==='ziwei' && stars.length?'（'+unique(stars).join('、')+'）':''))
        conflicts.push('木火土金水'[i]+'有分歧，'+voices.join('，')+'。')
      }
      paragraphs.push('前区五行对照中，'+(conflicts.join('')||'现有记录未显示冲突。')+'资料不足时保留「无法判断」。')
    }
    return section('分歧',paragraphs,ids)
  }

  function coreBalance(readings,first) {
    const c=facts(readings.bazi)?.comparison
    if (c?.version!=='core-2.1') return '修正版计分记录缺失，无法核对这一步的扶抑依据。'
    const tendency=c.useful.length?'喜'+c.useful.join('、')+'，忌'+c.avoid.join('、'):'喜忌未定'
    const shift=first.modulation.baziShift
    return '修正版单独计分，生扶 '+c.support+' 分，泄耗克 '+c.drain+' 分，日主'+c.strength+'，'+tendency+
      '。第一步取'+first.trigramName+first.element+'，扶抑偏移 '+(shift>0?'+':'')+shift+'。'
  }

  function mapping(readings,steps) {
    const first=steps?.[0]
    if (!first) return section('映射',['本次未生成模拟号码，五行对照只供解读。'])
    const {version}=first
    const fusion=isFusion?.(version)
    const refined=fusion && version!=='fusion-1'
    if (readings.ctx?.version!==version || steps.length!==7 ||
        steps.some((s,i)=>s?.version!==version || s.ordinal!==i+1) ||
        (!fusion && !['classic-1','core-2.1'].includes(version)) ||
        (['fusion-1.2','fusion-2.0','fusion-2.1'].includes(version) && !readings.climateNeed) ||
        (usesVerdict(version) && (!readings.baziVerdict ||
          steps.some(s=>s.refinement?.prioritySource!==readings.baziVerdict.prioritySource))) ||
        (refined && (readings.climatePreference?.version!==version || steps.some(s=>!s.refinement))))
      return section('映射',['七步记录不完整或版本不一致，暂不解释取数。'])
    const ids=[version,...steps.map(s=>s.sourceId)]
    const paragraphs=[]
    if (fusion) {
      const {policy}=first.decision
      const primary=policy==='combined'?'':labels[policy]+'的意见、'
      paragraphs.push('融合版按尾数对应五行，依次看融合类别、'+primary+'当步取象和流日。'+
        '有冲突时跳过流日细分。前区参照原体，后区两步分别参照原用和变后动卦。'+
        (first.offset?'动爻、区内步号与外应偏移':'动爻与区内步号')+'只在最前的同序组内确定位置。')
      ids.push('mapping-hetu','mapping-tail','mapping-rank',first.spec.sourceId)
      if (first.offset) ids.push('mapping-offset')
      if (refined) {
        const basis=usesVerdict(version)?'八字统一裁决给出的优先五行':
          version==='fusion-1.2'?'核实为待补的调候五行':'调候首用'
        paragraphs.push(basis+'只在四列完全并列的最高组内细分，不增加八字意见。每步的细分前后使用同一个剩余池，下一步只移除本次实际取出值。')
        for (const s of steps) {
          const r=s.refinement
          paragraphs.push('第 '+s.ordinal+' 步 · '+s.zone+' · '+s.stage+'。'+refinementLines(s).join(''))
          ids.push(r.ruleId,...r.sourceIds)
        }
      } else for (const s of [first,steps[5]]) {
        paragraphs.push(s.zone+'第一步，'+s.numberElement+'归为'+s.selectionReason+
          (s.decision.conflicts.length?s.decision.conflicts.join(''):s.decision.reason))
      }
    } else {
      const method=version==='classic-1'?'经典版直接按基础和定位。':
        '修正版在基础和上加入体用偏移、按五行分值计算的扶抑偏移和偶数步动爻偏移。'
      paragraphs.push(method+'基础和包含公历日期整数、柱序、宫位地支序和当步卦爻数。'+
        '尾数五行仅供解读，三术对照不改位置。')
      if (version==='core-2.1') {
        ids.push('core-2.1.balance')
        paragraphs.push(coreBalance(readings,first))
      }
      paragraphs.push('前区第一步，'+first.selectionReason+'，取出 '+first.value+'。')
    }
    return section('映射',paragraphs,ids)
  }

  function explain(readings,decisions,steps,sources) {
    const {summary,basis,change}=guaText(readings.meihua)
    const sections=[basis,change,differences(readings,decisions),mapping(readings,steps)]
    const ids=unique(sections.flatMap(s=>s.sourceIds))
    const entries=ids.map(id=>lookup(sources,id)).filter(Boolean)
    const notes=[]
    if (!entries.length) notes.push('本次未找到可核对的出处条目。')
    else {
      const count=status=>entries.filter(e=>e.review===status).length
      notes.push('本次引用中，已核对 '+count('已核对')+' 项，软件约定 '+count('软件约定')+
        ' 项，未收录 '+(ids.length-entries.length+count('未收录'))+' 项。')
    }
    const line=basis.sourceIds.find(id=>id.startsWith('zhouyi-'))
    if (line && entries.length && !lookup(sources,line)?.quote) notes.push('本卦动爻的爻辞未收录，仅列卦名、爻位和五行关系。')
    notes.push('五行意见的归并与模拟取数由软件规定，古籍未定义这套号码映射。')
    sections.push(section('出处',notes,entries.map(e=>e.id)))
    return {summary,sections}
  }

  // 本地模拟。只给出当前判断中可选的引用组合。响应不能写入自由文本或改动任何步骤。
  function createPreview() {
    let serial=0, pending=null
    function clear() { pending=null }
    function begin(readings,decisions,steps,sources) {
      clear()
      const template=explain(readings,decisions,steps,sources)
      const options=[]
      for (const [key,label] of Object.entries(labels)) {
        const reading=readings[key]
        if (!facts(reading)) continue
        for (const f of reading.findings) {
          if (!['meihua.line','meihua.body-use','bazi.strength','ziwei.horoscope'].includes(f.ruleId)) continue
          const source=lookup(sources,f.sourceId)
          if (f.direction==='无法判断' || !source?.ruleIds?.includes(f.ruleId)) continue
          const choice={findingId:f.id,factIds:[...f.factIds],ruleId:f.ruleId,sourceId:f.sourceId}
          const focus=f.ruleId==='meihua.body-use'?f.relation:f.subject+f.relation
          const text='先看'+label+'的'+f.layer+'，'+focus+'。'
          options.push({choice,text})
        }
      }
      const runId=++serial
      pending={runId,template,options}
      return {runId,choices:options.map(({choice})=>({...choice,factIds:[...choice.factIds]}))}
    }
    function finish(runId,raw) {
      if (!pending || pending.runId!==runId) return null
      const {template,options}=pending
      clear()
      if (typeof raw!=='string' || raw.length>512) return template
      let selected
      try { selected=JSON.parse(raw) } catch { return template }
      if (!selected || typeof selected!=='object' || Array.isArray(selected) ||
          Object.keys(selected).length!==4 || !Array.isArray(selected.factIds)) return template
      const match=options.find(({choice})=>selected.findingId===choice.findingId &&
        selected.ruleId===choice.ruleId && selected.sourceId===choice.sourceId &&
        selected.factIds.length===choice.factIds.length && choice.factIds.every((id,i)=>selected.factIds[i]===id))
      if (match) template.sections[0].paragraphs.unshift(match.text)
      return template
    }
    return {begin,finish,clear}
  }

  return {explain,createPreview,climateNote,needLines,verdictLines,refinementLines,refinementMethod}
})()
if (typeof module!=='undefined') module.exports=FolkReading
