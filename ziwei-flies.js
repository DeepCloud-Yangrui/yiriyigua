'use strict'

const FolkZiweiFlies = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {astroFor} = node ? require('./ziwei-natal') : FolkZiweiNatal
  const iztro = node ? require('./vendor/iztro.min') : globalThis.iztro
  const sourceId='ziwei.flights'
  const endpoint=({name,branch,stem,index})=>({name,branch,stem,index})

  function matches(p,raw) {
    return p && raw && p.index===raw.index && p.name===raw.name &&
      p.branch===raw.earthlyBranch && p.stem===raw.heavenlyStem
  }

  // 宫干只决定化星。落宫查本命实星，排除空宫的借星，也不读取生年和运限四化。
  function checkedFlight(natal,from,origin,opposite,target,star,mutagen) {
    const to=natal.palaces[target?.index]
    if (!star || !matches(to,target)) return null
    const hits=natal.palaces.flatMap(p=>[...p.major,...p.minor].filter(s=>s.name===star))
    if (hits.length!==1 || hits[0].branch!==to.branch || ![...to.major,...to.minor].includes(hits[0]) ||
        iztro.util.getMutagen(star,from.stem)!==mutagen || origin.fliesTo(to.index,mutagen)!==true) return null

    const self=from.index===to.index
    const across=(from.index+6)%12===to.index
    if (origin.selfMutaged(mutagen)!==self || (opposite.index===to.index)!==across ||
        (opposite.earthlyBranch===to.branch)!==across) return null
    const relation=self?'同宫（自化）':across?'对宫':'他宫'
    return {from:endpoint(from),to:endpoint(to),star,mutagen,relation,source:natal.source,sourceId}
  }

  function finding(f,i) {
    return {id:sourceId+'.'+f.from.branch+'.'+f.mutagen,system:'ziwei',layer:'宫干飞化',
      subject:f.star,relation:'化'+f.mutagen+'入'+f.to.name+' · '+f.relation,
      direction:'中性',usage:'仅作解读',factIds:['flights.'+i],ruleId:sourceId,sourceId}
  }

  function unavailable(reason) {
    return {status:'不可用',facts:{flights:[]},findings:[],warnings:[reason]}
  }

  function readFlights(natal,branch) {
    const flights=[],warnings=[]
    try {
      const astro=astroFor(natal)
      const from=natal.palaces.find(p=>p.branch===branch)
      if (!from || natal.palaces.length!==12) return unavailable('未找到本命起宫。')
      const origin=astro.palace(from.index)
      if (!matches(from,origin) || natal.source!=='iztro 2.7.1' || iztro.version!=='2.7.1' ||
          Object.keys(iztro.astro.getConfig().mutagens).length)
        return unavailable('起宫或四化表与已核对的版本不一致。')

      const stars=iztro.util.getMutagensByHeavenlyStem(from.stem)
      const targets=origin.mutagedPlaces()
      const {opposite}=astro.surroundedPalaces(from.index)
      // 库顺序固定为禄权科忌。同宫可接收多项，不对落点去重。
      for (const [i,mutagen] of [...'禄权科忌'].entries()) {
        let flight
        try {
          flight=checkedFlight(natal,from,origin,opposite,targets[i],stars[i],mutagen)
        } catch {
          // 单项校验失败时其余项仍按原始下标匹配。
        }
        if (flight) flights.push(flight)
        else warnings.push('化'+mutagen+'的落宫或关系未核准，已隐藏。')
      }
    } catch {
      return unavailable('无法核对本命宫干飞化。')
    }
    return {status:!flights.length?'不可用':warnings.length?'部分可用':'完整',
      facts:{flights},findings:flights.map(finding),warnings}
  }
  return {readFlights}
})()
if (typeof module !== 'undefined') module.exports = FolkZiweiFlies
