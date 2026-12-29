'use strict'

const FolkClimateEvidence=(()=>{
  const node=typeof module!=='undefined' && module.exports
  if(!node && (typeof FolkBaziFacts==='undefined' || !FolkBaziFacts || typeof FolkClimateNeed==='undefined' || !FolkClimateNeed)) return null
  const {buildBazi}=node?require('./bazi-facts'):FolkBaziFacts
  const {stemEvidence}=node?require('./climate-need'):FolkClimateNeed
  const stems='甲乙丙丁戊己庚辛壬癸'
  function collectEvidence(natal){
    const incomplete={complete:false}
    if(!natal?.chart?.pillars || natal.pillars?.length!==4) return incomplete
    let fresh
    try {fresh=buildBazi(natal.chart)} catch {return incomplete}
    if(fresh.dayStem!==natal.dayStem || fresh.monthBranch!==natal.monthBranch ||
       fresh.pillars.some((p,i)=>{
         const got=natal.pillars[i]
         return p.stem!==got?.stem || p.branch!==got.branch || p.hidden.length!==got.hidden?.length ||
           p.hidden.some((h,j)=>h.stem!==got.hidden[j]?.stem || h.rank!==got.hidden[j]?.rank)
       })) return incomplete
    const ps=fresh.pillars
    const visible=ps.filter(p=>p.index!==2).map(p=>p.stem)
    const hidden=ps.map(p=>p.hidden.map(h=>h.stem).join(''))
    const byStem=Object.fromEntries([...stems].map(s=>[s,stemEvidence(fresh,s)]))
    return {complete:true,byStem,visible,hidden,branches:ps.map(p=>p.branch).join(''),
      key:fresh.dayStem+fresh.monthBranch,elsewhere:hidden.filter((_,i)=>i!==1).join(''),
      relations:fresh.relations,clock:natal.chart.times?.clock}
  }
  return Object.freeze({revision:'conditions-2',collectEvidence})
})()
if(typeof module!=='undefined') module.exports=FolkClimateEvidence
