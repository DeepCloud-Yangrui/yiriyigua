'use strict'

const FolkZiwei = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {buildZiwei,validateBirth} = node ? require('./ziwei-natal') : FolkZiweiNatal
  const {targetTime} = node ? require('./context') : FolkContext
  const {cycle,branches} = node ? require('./chart') : FolkChart
  const lib = node ? require('./vendor/iztro.min') : globalThis.iztro
  const labels={decadal:'大限',yearly:'流年',monthly:'流月',daily:'流日',hourly:'流时'}

  function withoutLayers(natal,reason) {
    return {facts:{natal,layers:[]},status:natal?'部分可用':'不可用',findings:[],warnings:[reason]}
  }

  // 库在起限前返回童限，超出末限时可能给出 -1 和占位干支。两者均不能当大限。
  function decade(raw,astro,age) {
    if (!Number.isInteger(age) || raw?.name!=='大限') return null
    const candidates=astro.palaces.filter(p=>{
      const range=p.decadal?.range
      return range && age>=range[0] && age<=range[1]
    })
    if (candidates.length!==1 || candidates[0].index!==raw.index) return null
    const d=candidates[0].decadal
    return d.heavenlyStem===raw.heavenlyStem && d.earthlyBranch===raw.earthlyBranch ? [...d.range] : null
  }

  // 固定坐标是寅起的本命宫位。时间层的地支不一定与该层命宫所在支相同。
  // 二次查表只用于校验原始字段。无星为 []，未提供或校验失败为 null。
  function overlay(natal,raw,layer) {
    const {key,index,pillar,stem,branch}=layer
    const names=lib.astro.getPalaceNames(index)
    const reference=pillar ? lib.star.getHoroscopeStar(stem,branch,key) : null
    return natal.palaces.map(p=>{
      const i=p.index
      const name=raw.palaceNames?.[i]===names[i]?names[i]:null
      const list=raw.stars?.[i]
      const expected=reference?.[i]
      const valid=Array.isArray(list) && list.length===expected?.length &&
        expected.every((s,j)=>list[j]?.name===s.name && list[j].scope===key)
      return {index:i,branch:p.branch,name,stars:valid?list.map(s=>s.name):null}
    })
  }

  function transformations(natal,astro,raw,layer) {
    const {stem,palaces}=layer
    if (!stem || !Array.isArray(raw.mutagen) || raw.mutagen.length!==4) return []
    const expected=lib.util.getMutagensByHeavenlyStem(stem)
    const result=[]
    for (const [i,star] of raw.mutagen.entries()) {
      const type='禄权科忌'[i]
      if (star!==expected[i] || lib.util.getMutagen(star,stem)!==type) return []
      // 只查原星，不查对宫借星。文昌、文曲、左辅、右弼等也能承接四化。
      const hits=natal.palaces.filter(p=>[...p.major,...p.minor].some(s=>s.name===star))
      if (hits.length!==1) return []
      const {index,branch,name:natalName}=hits[0]
      const original=astro.palaces[index]
      if (original.earthlyBranch!==branch || original.name!==natalName ||
          ![...original.majorStars,...original.minorStars].some(s=>s.name===star)) return []
      result.push({type,stem,star,index,branch,natalName,name:palaces[index].name})
    }
    return result
  }

  function readLayer(natal,astro,horoscope,key,warnings) {
    const label=labels[key]
    const empty={key,label,source:natal.source,stem:null,branch:null,pillar:null,index:null,
      palaces:[],mutagens:[],reason:null}
    function missing(reason) {
      warnings.push(reason)
      return {...empty,reason}
    }
    try {
      const raw=horoscope[key]
      if (key==='decadal') {
        empty.nominalAge=horoscope.age?.nominalAge??null
        empty.range=decade(raw,astro,empty.nominalAge)
        if (!empty.range) return missing(raw?.name==='童限'
          ?'尚未进入大限，童限不作大限展示。':'虚岁超出大限覆盖范围或宫限无法核对。')
      }
      if (!Number.isInteger(raw?.index) || raw.index<0 || raw.index>=12)
        return missing(label+'缺少有效命宫位置，无法叠盘。')
      const stem=[...'甲乙丙丁戊己庚辛壬癸'].includes(raw.heavenlyStem)?raw.heavenlyStem:null
      const branch=[...branches].includes(raw.earthlyBranch)?raw.earthlyBranch:null
      const pillar=cycle.includes(stem+branch)?stem+branch:null
      const layer={...empty,index:raw.index,stem,branch,pillar}
      layer.palaces=overlay(natal,raw,layer)
      layer.mutagens=transformations(natal,astro,raw,layer)
      if (!pillar || !layer.mutagens.length || layer.palaces.some(p=>!p.name || !p.stars))
        warnings.push(label+'部分字段缺失或未通过核对，仅展示本层可核对的内容。')
      return layer
    } catch {
      return missing(label+'读取失败，保留其余可用层。')
    }
  }

  function layerFindings(layer,i) {
    return layer.mutagens.map((m,j)=>({
      id:'ziwei.'+layer.key+'.'+m.type,system:'ziwei',layer:layer.label,
      subject:m.star,relation:'化'+m.type,direction:'中性',usage:'仅作解读',
      factIds:['layers.'+i+'.stem','layers.'+i+'.mutagens.'+j,'natal.palaces.'+m.index],
      ruleId:'ziwei.horoscope',sourceId:'ziwei.horoscope'
    }))
  }

  function readZiweiAt(natal,ctx) {
    let astro
    try {
      astro=validateBirth(natal.chart,ctx)
    } catch {
      return withoutLayers(null,'本命与测算资料不一致，请重新排盘。')
    }
    let clock
    try {
      if (typeof ctx.time!=='string') return withoutLayers(natal,'缺少测算时刻。')
      clock=targetTime(ctx.date,ctx.time)
    } catch {
      return withoutLayers(natal,'测算日期或时刻无效。')
    }
    if (['hour','minute','index','hourNumber'].some(k=>clock[k]!==ctx[k]))
      return withoutLayers(natal,'时辰字段与测算时刻不一致。')
    // 太阳时跨日时，个人运限仍从真实的北京时间出生瞬间开始。
    const birth=natal.chart.times.clock
    if (clock.date+' '+clock.time < birth.date+' '+birth.time.slice(0,5))
      return withoutLayers(natal,'测算时刻早于出生时刻，仅展示本命。')

    let horoscope
    try {
      horoscope=astro.horoscope(clock.date,clock.index)
      // iztro 的公历日期可能省略月、日的前导零。
      if (horoscope?.solarDate?.split('-').map(Number).join('-')!==clock.date.split('-').map(Number).join('-'))
        return withoutLayers(natal,'运限返回日期与目标日期不一致，仅展示本命。')
    } catch {
      return withoutLayers(natal,'排盘库未能读取该时刻的运限，仅展示本命。')
    }
    const warnings=[]
    const layers=Object.keys(labels).map(key=>readLayer(natal,astro,horoscope,key,warnings))
    return {facts:{natal,layers},findings:layers.flatMap(layerFindings),warnings,
      status:warnings.length?'部分可用':'完整'}
  }
  return {buildZiwei,readZiweiAt}
})()
if (typeof module !== 'undefined') module.exports = FolkZiwei
