'use strict'

const FolkMapping = (() => {
  const node=typeof module!=='undefined' && module.exports
  const fusion=node?require('./fusion'):FolkFusion
  const {relationOf}=node?require('./elements'):FolkElements

  // 《钦定协纪辨方书》卷一。对照表独立于尾数映射和排序，不将九宫配数当作先天卦数。
  const referenceTables=Object.freeze({
    sourceId:'mapping-reference',earlier:'乾兑离震巽坎艮坤',later:'坎坤震巽中乾兑艮离',
    luoshu:Object.freeze([[4,9,2],[3,5,7],[8,1,6]].map(row=>Object.freeze(row)))
  })
  const byTail='土水火木金土水火木金'
  const categories=['一致支持','单方支持','全部中性','存在冲突','仅有制约','资料不足']
  const directions={支持:0,中性:1,制约:2,无法判断:3,内部冲突:3}
  const stageNames=['本卦体','本卦体用','下互','上互','变后动卦','原用','变后动卦']

  function sizeOf(zone) {
    if (zone==='front') return 35
    if (zone==='back') return 12
    throw Error('候选分区无效')
  }

  function candidate(zone,value) {
    const tail=value%10
    const sourceId=value<=10?'mapping-hetu':'mapping-tail'
    return {zone,value,tail,element:byTail[tail],sourceId,ruleId:sourceId}
  }

  function buildPool(zone) {
    return Array.from({length:sizeOf(zone)},(_,i)=>candidate(zone,i+1))
  }

  // 一至五步的梅花意见始终以原体为参照。这里的当步取象只影响第三列。
  function stepSpec(g,index) {
    if (!Number.isInteger(index) || index<1 || index>7) throw Error('步号须为 1 至 7 的整数')
    const {trigrams,trigramElements}=node?require('./meihua'):FolkMeihua
    const name=n=>trigrams[n-1]+trigramElements[n-1]
    const {body,use,newUse,mutual,relation}=g
    const zone=index<=5?'front':'back', local=index<=5?index:index-5
    const stage=stageNames[index-1]
    const second=relation==='用克体'?body:use
    const trigram=[body,second,mutual.lower,mutual.upper,newUse,use,newUse][index-1]
    const trigramName=trigrams[trigram-1], element=trigramElements[trigram-1]
    const change='原用'+name(use)+'变为'+name(newUse)
    let reason
    if (index===1) reason='前区以原体'+name(body)+'为参照，先看体。'
    if (index===2) reason=relation+'，'+(relation==='用克体'?'仍看体':'看用')+name(second)+'。'
    if (index===3 || index===4) {
      const rel=relationOf(g.bodyElement,element)
      const text={同我:stage+'与体比和',生我:stage+'生体',克我:stage+'克体',我生:'体生'+stage,我克:'体克'+stage}
      reason='从'+mutual.source+'取'+stage+name(trigram)+'，'+text[rel]+'，原体为'+name(body)+'。'
    }
    if (index===5) reason='第'+g.line+'爻动，'+change+'，'+g.relation+'转为'+g.newRelation+'。'
    if (index===6) reason='换到后区，参照和取象都看原用'+name(use)+'。'
    if (index===7) reason=change+'，后区改以变后动卦为参照。'
    return {index,zone,local,stage,trigram,trigramName,element,reason,
      sourceId:'mapping-stage',ruleId:'mapping-stage'}
  }

  // 只读当日干和归并后有效的本命方向。不得让仅供解读的流派或重复引用重新参与。
  function dayOrder(day,element,decision) {
    if (decision.conflicts.length) return [1,'意见存在冲突，流日不参与细分。']
    if (!day?.element) return [1,'缺少流日天干五行，不作细分。']
    const label='流日天干'+day.stem+day.element
    if (day.element!==element) return [1,label+'与候选不同，不作细分。']
    if (decision.directions.bazi==='支持') return [0,label+'与候选同属本命所喜，同序时在前。']
    if (decision.directions.bazi==='制约') return [2,label+'与候选同属本命所忌，同序时在后。']
    return [1,label+'与候选相同，本命喜忌无明确方向，不作细分。']
  }

  function compare(a,b) {
    for (let i=0;i<a.keys.length;i++) {
      if (a.keys[i]!==b.keys[i]) return a.keys[i]-b.keys[i]
    }
    return a.value-b.value
  }

  function rankPool(pool,spec,readings,policy='combined') {
    if (readings?.missing?.length || ['meihua','bazi','ziwei'].some(key=>
      !readings?.[key]?.facts || readings[key].status==='不可用'))
      throw Error('三术核心资料不足，无法进行融合模拟。')
    const {zone,index}=spec, size=sizeOf(zone)
    const day=readings.bazi.facts.layers?.find(l=>l.key==='day')
    const seen=new Set(), byElement=new Map()
    return pool.map(item=>{
      const {value,element}=item
      if (item.zone!==zone || !Number.isInteger(value) || value<1 || value>size || byTail[value%10]!==element)
        throw Error('候选分区、数值或五行不符')
      if (seen.has(value)) throw Error('同一分区的候选重复')
      seen.add(value)
      if (!byElement.has(element)) {
        const decision=fusion.resolveOpinions(fusion.opinions(readings,zone,index,element),policy)
        const primary=policy==='combined'?0:directions[decision.directions[policy]]
        const [fine,dayReason]=dayOrder(day,element,decision)
        const keys=[categories.indexOf(decision.category),primary,element===spec.element?0:1,fine]
        byElement.set(element,{decision,keys,eligible:decision.category!=='资料不足',dayReason})
      }
      const row=byElement.get(element)
      return {...candidate(zone,value),...row,keys:[...row.keys],rankRuleId:'mapping-rank'}
    }).sort(compare)
  }

  return {buildPool,stepSpec,rankPool,referenceTables}
})()
if (typeof module!=='undefined') module.exports=FolkMapping
