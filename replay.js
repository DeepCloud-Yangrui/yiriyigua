'use strict'

const FolkReplay = (() => {
  const node=typeof module!=='undefined' && module.exports
  const {buildPool,rankPool,stepSpec}=node?require('./mapping'):FolkMapping
  const {castingOptions}=node?require('./context'):FolkContext
  const {collect}=node?require('./fusion'):FolkFusion
  const version='fusion-1'
  const columns=['融合类别','主术方向','当步取象','流日细分']
  const difference=(a,b)=>a.keys.findIndex((key,i)=>key!==b.keys[i])
  const values=rows=>rows.map(row=>row.value)

  // 先去掉上轮已取项，再看首对换位者。新一轮若完全同序，恢复按数值排列。
  function changeSince(previous,ranked) {
    const before=previous.ranked.filter(c=>c.value!==previous.value)
    const i=ranked.findIndex((c,i)=>c.value!==before[i].value)
    if (i>=0) {
      const first=ranked[i], other=before[i]
      const key=difference(first,ranked.find(c=>c.value===other.value))
      const reason=key<0?'四项同序，按数值升序':columns[key]+'优先'
      return '与上轮剩余顺序相比，第 '+(i+1)+' 位先变化。'+first.value+' 排到 '+other.value+' 前，'+reason+'。'
    }
    for (const [key,name] of columns.entries()) {
      const row=ranked.find((c,i)=>c.keys[key]!==before[i].keys[key])
      if (row) return row.value+' 的'+name+'有变化，本区剩余顺序不变。'
    }
    return '已移除上轮取出的 '+previous.value+'，本区其余候选排序依据和顺序不变。'
  }

  function takeStep(ranked,spec,line,offset=0) {
    const {index:ordinal,zone,local:step,stage,trigram,trigramName,element}=spec
    if (!Number.isInteger(line) || line<1 || line>6) throw Error('动爻须为 1 至 6 的整数')
    if (!Number.isInteger(offset) || offset<0 || offset>9999) throw Error('外应偏移无效')
    if (!ranked.length) throw Error('候选池为空，停止取数')
    if (ranked.some(c=>c.zone!==zone)) throw Error('候选分区与本步不符')
    const first=ranked.find(c=>c.eligible)
    if (!first) throw Error('没有可用的候选依据，停止取数')

    // rankPool 已按四项和数值升序排好。数值本身不计入同序条件。
    const group=values(ranked.filter(c=>c.eligible && difference(c,first)<0))
    const index=1+((line-1+step-1+offset)%group.length)
    const value=group[index-1]
    const {decision,element:numberElement}=ranked.find(c=>c.value===value)
    function skip(c) {
      if (c.value===value) return ''
      if (!c.eligible) return '三术资料不足，本步不可选。'
      const key=difference(c,first)
      return key<0?'与取出项同序，本次落在第 '+index+' 位。':columns[key]+'排在本步同序组之后。'
    }
    return {
      version,id:[version,zone,ordinal].join(':'),ordinal,zone:zone==='front'?'前区':'后区',step,
      spec,stage,trigram,trigramName,element,numberElement,
      poolLength:ranked.length,remaining:values(ranked),ranked:ranked.map(c=>({...c,skipReason:skip(c)})),
      group,line,offset,index,value,decision,sourceId:'fusion-step',ruleId:'fusion-step',
      selectionReason:decision.category+'，同序 '+group.length+' 个，取第 '+index+' 位，即 '+value+'。',
      skipReason:'只在排首位的可用同序组内取一个，其余候选留在本区。',
      changeReason:zone==='front'?'前区首次排序。':'后区独立起排，不沿用前区顺序。'
    }
  }

  function deriveFusion(ctx,recorded) {
    if (ctx.version!==version) throw Error('融合规则版本与上下文不一致')
    const {policy,offset,casting,report}=castingOptions(ctx)
    if (offset!==ctx.offset) throw Error('外应偏移与输入不一致')
    // recorded.ctx 可能与 ctx 共用引用。按当前命盘和起卦输入重取三术，独立核对旧资料。
    const readings=collect(ctx)
    if (recorded!==undefined && !same(readings,recorded)) throw Error('三术资料与推演上下文不一致，请重新生成')
    const gua=readings.meihua?.facts?.gua
    if (!gua) throw Error('梅花卦象资料不足，停止融合模拟')
    const pools={front:buildPool('front'),back:buildPool('back')}
    const steps=[]
    for (let i=1;i<=7;i++) {
      const spec=stepSpec(gua,i)
      const pool=pools[spec.zone]
      const ranked=rankPool(pool,spec,readings,policy)
      const step=takeStep(ranked,spec,gua.line,offset)
      // 同卦同爻可能来自不同报数或时刻。首步只留起卦输入，不带观察原文。
      if (i===1) step.cast={date:gua.date,time:gua.time,casting,report}
      if (spec.local>1) step.changeReason=changeSince(steps.at(-1),ranked)
      steps.push(step)
      pools[spec.zone]=pool.filter(c=>c.value!==step.value)
    }
    const sorted=rows=>values(rows).sort((a,b)=>a-b)
    return {version,policy,gua,readings,steps,front:sorted(steps.slice(0,5)),back:sorted(steps.slice(5)),
      method:{version,title:'融合版',body:'前区参照原体',use:'后区依次参照原用、变后动卦',
        mapping:'号码尾数五行参与排序，1/6 水、2/7 火、3/8 木、4/9 金、5/0 土'}}
  }

  // 记录只有数组、普通对象和基本值。字段排列顺序不影响核验，候选顺序和每条依据都要一致。
  function same(a,b) {
    if (a===b) return true
    if (!a || !b || typeof a!=='object' || typeof b!=='object' || Array.isArray(a)!==Array.isArray(b)) return false
    if (Array.isArray(a) && a.length!==b.length) return false
    const keys=Object.keys(a)
    return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k) && same(a[k],b[k]))
  }

  function replay(ctx,readings,steps,rulePack=version) {
    if ((rulePack?.version??rulePack)!==version) throw Error('未知融合规则版本')
    const result=deriveFusion(ctx,readings)
    // 不用记录中的步号、位置、取出值或剩余池驱动下一步。
    const index=Array.isArray(steps)?result.steps.findIndex((s,i)=>!same(s,steps[i])):0
    if (index>=0 || steps.length!==result.steps.length) {
      const step=index<0?result.steps.length+1:index+1
      throw Object.assign(Error('第 '+step+' 步与复算结果不一致'),{step})
    }
    return result
  }
  return {deriveFusion,takeStep,replay}
})()
if (typeof module!=='undefined') module.exports=FolkReplay
