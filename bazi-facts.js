'use strict'

const FolkBaziFacts = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {cycle,branches,stemElements,branchElements} = node ? require('./chart') : FolkChart
  const {relationOf} = node ? require('./elements') : FolkElements
  const lunar = node ? require('./vendor/lunar').LunarUtil : globalThis.LunarUtil
  const stems = '甲乙丙丁戊己庚辛壬癸'
  const ranks = ['本气','中气','余气']
  const gods = {
    同我:['比肩','劫财'], 生我:['偏印','正印'], 我生:['食神','伤官'],
    我克:['偏财','正财'], 克我:['七杀','正官']
  }
  const polarity = (sequence,value) => sequence.indexOf(value)%2===0 ? '阳' : '阴'

  function tenGod(dayStem,stem) {
    if (![dayStem,stem].every(s=>typeof s==='string' && Object.hasOwn(stemElements,s)))
      throw Error('十神所需天干无效')
    const relation = relationOf(stemElements[dayStem],stemElements[stem])
    return gods[relation][polarity(stems,dayStem)===polarity(stems,stem)?0:1]
  }

  // 三合表以旺支居中。三刑只在三字齐全时成立，子卯与四组自刑独立判断。
  const rules = [
    ['天干五合',['甲己','乙庚','丙辛','丁壬','戊癸']],
    ['六合',['子丑','寅亥','卯戌','辰酉','巳申','午未']],
    ['三合',['申子辰','亥卯未','寅午戌','巳酉丑']],
    ['三会',['寅卯辰','巳午未','申酉戌','亥子丑']],
    ['冲',['子午','丑未','寅申','卯酉','辰戌','巳亥']],
    ['刑',['子卯','寅巳申','丑戌未','辰辰','午午','酉酉','亥亥']],
    ['害',['子未','丑午','寅巳','卯辰','申亥','酉戌']],
    ['破',['子酉','丑辰','寅亥','卯午','巳申','未戌']]
  ]
  const combines = ['天干五合','六合','三合','三会']

  // 一种所需成员选一柱，重复出现时保留各自位置。自刑须占两个不同位置且只记一次。
  function positionsFor(groups) {
    if (groups[0]===groups[1])
      return groups[0].flatMap((i,k)=>groups[0].slice(k+1).map(j=>[i,j]))
    return groups.reduce((sets,group)=>sets.flatMap(set=>group.map(i=>[...set,i])),[[]])
  }

  function relationsFor(pillars) {
    if (!Array.isArray(pillars) || pillars.length<1 || pillars.length>9 ||
        !Array.from(pillars).every((p,i)=>cycle.includes(p) || (i===4 && p===null)))
      throw Error('干支序列无效')
    // 天干、地支各不相交。起运前用 null 保留大运的位置。
    const positions = new Map()
    pillars.forEach((pillar,i)=>{
      if (pillar===null) return
      for (const member of pillar) {
        if (!positions.has(member)) positions.set(member,[])
        positions.get(member).push(i)
      }
    })
    const records = []
    for (const [type,patterns] of rules) for (const pattern of patterns) {
      const missing = [...pattern].filter(member=>!positions.has(member))
      const groups = [...pattern].map(member=>positions.get(member)).filter(Boolean)
      if (groups.length<2) continue
      const status = missing.length
        ? (type==='三合' && positions.has(pattern[1]) ? '半合' : '不满足条件')
        : (combines.includes(type) ? '合而未化' : '成立')
      const kind = type!=='刑' ? type : pattern.length===3 ? '三刑' : pattern[0]===pattern[1] ? '自刑' : '刑'
      for (const selection of positionsFor(groups)) {
        const indices = selection.sort((a,b)=>a-b)
        const id = ['bazi','relations',type,pattern,...indices].join('.')
        records.push({id,type,indices,label:pattern+kind,status,missing:[...missing],conflicts:[]})
      }
    }
    // 同一地支柱位既有合会（含半合），又有已成立的冲刑害破，双向记录而不相互抵消。
    const active = records.filter(r=>r.status==='成立')
    for (const link of records) {
      if (link.type==='天干五合' || !['合而未化','半合'].includes(link.status)) continue
      for (const other of active) if (link.indices.some(i=>other.indices.includes(i))) {
        link.conflicts.push(other.id)
        other.conflicts.push(link.id)
      }
    }
    return records
  }

  function buildBazi(chart) {
    const raw = chart?.pillars
    if (!Array.isArray(raw) || raw.length!==4 || !Array.from(raw).every(p=>cycle.includes(p)))
      throw Error('四柱干支无效，无法确定日主和月令')
    const dayStem = raw[2][0]
    const monthBranch = raw[1][1]
    // 仅取最终四柱和库的藏干次序。巳藏丙庚戊，core-2.1 的丙戊庚仍在旧计分表中。
    const hiddenRows = raw.map(p=>lunar.ZHI_HIDE_GAN[p[1]])
    const pillars = raw.map((pillar,index)=>{
      const [stem,branch] = pillar
      const stemElement = stemElements[stem]
      const hidden = hiddenRows[index].map((s,i)=>({
        stem:s,element:stemElements[s],polarity:polarity(stems,s),god:tenGod(dayStem,s),rank:ranks[i],
        visibleAt:raw.flatMap((p,j)=>p[0]===s?[j]:[])
      }))
      const roots = {
        sameStem:hiddenRows.flatMap((row,j)=>row.includes(stem)?[j]:[]),
        sameElement:hiddenRows.flatMap((row,j)=>row.some(s=>stemElements[s]===stemElement)?[j]:[])
      }
      return {index,name:'年月日时'[index]+'柱',pillar,stem,branch,stemElement,branchElement:branchElements[branch],
        stemPolarity:polarity(stems,stem),branchPolarity:polarity(branches,branch),
        god:index===2?'日主':tenGod(dayStem,stem),hidden,roots}
    })
    return {chart,dayStem,dayElement:stemElements[dayStem],monthBranch,monthElement:branchElements[monthBranch],
      pillars,relations:relationsFor(raw)}
  }

  return {buildBazi,tenGod,relationsFor}
})()
if (typeof module !== 'undefined') module.exports = FolkBaziFacts
