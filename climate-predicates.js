'use strict'

// 证明“字面条件成立”与“已经起作用”是两件事。仅在有明确反证时排除。
const FolkClimatePredicates=(()=>{
  const node=typeof module!=='undefined' && module.exports
  if(!node && (typeof FolkClimateNeed==='undefined' || !FolkClimateNeed || typeof FolkChart==='undefined' || !FolkChart)) return null
  const {birthSegment}=node?require('./climate-need'):FolkClimateNeed
  const {stemElements}=node?require('./chart'):FolkChart
  const sets={木局:['亥卯未','寅卯辰'],火局:['寅午戌','巳午未'],水局:['申子辰','亥子丑'],金局:['巳酉丑','申酉戌']}
  const forces={木旺:'甲乙',水旺:'壬癸',火旺:'丙丁',金旺:'庚辛',土重:'戊己',金水多:'庚辛壬癸',
    庚少:'庚',庚盛:'庚',癸旺:'癸',壬多:'壬',己多:'己',戊多:'戊',辛盛:'辛',水多:'壬癸',甲多:'甲'}
  function uniquePath(values){
    return values.filter(v=>v===true).length===1 && values.every(v=>typeof v==='boolean')?values.indexOf(true):-1
  }

  function evaluatePredicate(id,f){
    const path='bazi.facts.natal.'
    const factIds=f?.complete?[path+'pillars']:[]
    const sourceIds=f?.complete?['qtbj.'+f.key]:[]
    const wrap=(value,reason,extra={})=>({id,value,reason,effect:'仅说明',factIds,sourceIds,...extra})
    if(!f?.complete) return wrap(null,'四柱资料不全，不能排除例外。')
    const {branches:b,visible:v,hidden,relations,key}=f
    const shown=v.join(''),all=shown+key[0]+hidden.join('')
    const stems=[v[0],v[1],key[0],v[2]]
    if(id.startsWith('未成')){
      const positive=evaluatePredicate(id.slice(2),f)
      return {...positive,id,value:positive.value===null?null:!positive.value}
    }
    if(Object.hasOwn(sets,id)){
      const shapes=sets[id].map((pattern,i)=>{
        const type=i===0?'三合':'三会'
        const missing=[...pattern].filter(p=>!b.includes(p))
        const nodes=relations.filter(r=>r.type===type&&r.label.startsWith(pattern))
        const conflicts=[...new Set(nodes.flatMap(r=>r.conflicts))]
        return {pattern,type,missing,conflicts,positions:nodes.map(r=>r.indices)}
      })
      const full=shapes.filter(s=>!s.missing.length)
      factIds.push(path+'relations')
      const note=shapes.map(s=>s.pattern+s.type+(s.missing.length?'缺'+s.missing.join(''):'齐'+(s.conflicts.length?'，有冲刑害破':''))).join('。')
      return wrap(full.length?null:false,note+(full.length?'。字齐，成化效力未核。':'。排除这两种完整支形。'),{shapes})
    }
    if(id==='土局'){
      const earth=[...b].filter(c=>'辰戌丑未'.includes(c))
      return wrap(earth.length?null:false,earth.length?'土支见'+earth.join('')+'，不凭支数或四库推定土局。':'无土支，可排除支会土局。',{earth})
    }
    if(/^(甲己|乙庚|丙辛|丁壬|戊癸)合化$/.test(id)){
      const pairs=relations.filter(r=>r.type==='天干五合'&&r.label.startsWith(id.slice(0,2))).map(r=>r.indices)
      factIds.push(path+'relations')
      return wrap(pairs.length?null:false,pairs.length?'明合'+pairs.length+'处，未确认成化。':'明干缺配对，排除本项明合。',{pairs})
    }
    if(id==='半月') return wrap(null,'底本未给统一半月界点，保留共同项。')
    if(['夏至','大暑'].includes(id)){
      const seg=birthSegment({monthBranch:key[1],chart:{times:{clock:f.clock}}},{segment:id})
      factIds.push(...seg.factIds)
      const value=seg.phase==='unknown'?null:seg.phase==='from'
      return wrap(value,'徐注时段，仅作参考。'+seg.reason,{phase:seg.phase})
    }
    if(id==='从杀例外'){
      const against=/[丁甲乙]/.test(shown)
      return wrap(against?false:null,against?'另透比或印，排除全无比印这一条件。':'尚须审藏印与癸旺，不能直接定从杀。')
    }
    if(id==='癸阻隔'){
      const positions=stems.flatMap((s,i)=>s==='癸'?[i]:[])
      return wrap(positions.length?null:false,positions.length?'有癸明透，是否阻隔丁仍待核。':'未见癸透，排除此处明干阻隔。',{positions})
    }
    if(Object.hasOwn(forces,id)){
      const targets=forces[id],roots=[],columns=[]
      stems.forEach((s,i)=>{
        if(targets.includes(s)) columns.push({index:i,stem:s,day:i===2})
        for(const t of targets) if(hidden[i].includes(t)){
          const root=f.byStem[t].hidden.find(p=>p.index===i)
          roots.push({index:i,stem:t,rank:root.rank,month:i===1,branch:b[i]})
        }
      })
      const elements=new Set([...targets].map(t=>stemElements[t]))
      const interactions=stems.map((s,i)=>({index:i,stem:s,element:stemElements[s]}))
        .filter(p=>!elements.has(p.element))
      const conflicts=relations.filter(r=>r.status==='成立'&&roots.some(p=>r.indices.includes(p.index))).map(r=>r.id)
      factIds.push(path+'relations')
      const none=![...targets].some(t=>all.includes(t))
      const excluded=none&&id!=='庚少'
      return wrap(excluded?false:null,excluded?'四柱无'+targets+'，可排除'+id+'。':
        id+'待核。月支'+b[1]+'，明干'+(columns.map(c=>'年月日时'[c.index]+c.stem).join('、')||'未见')+
        '，根位'+(roots.map(p=>'年月日时'[p.index]+p.branch+'藏'+p.stem+p.rank).join('、')||'未见')+
        (conflicts.length?'，根位有冲刑害破':'')+'。不按出现次数定强弱。',{roots,columns,interactions,conflicts})
    }
    throw Error('未知调候判据')
  }
  return Object.freeze({revision:'conditions-2',evaluatePredicate,uniquePath})
})()
if(typeof module!=='undefined') module.exports=FolkClimatePredicates
