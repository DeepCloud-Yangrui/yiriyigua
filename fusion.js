'use strict'

const FolkFusion = (() => {
  const node=typeof module!=='undefined' && module.exports
  const {collect,opinions,crossLinks}=node?require('./fusion-input'):FolkFusionInput
  const systems=['meihua','bazi','ziwei']
  const names={meihua:'梅花',bazi:'八字',ziwei:'紫微'}
  const perSystem=fn=>Object.fromEntries(systems.map(s=>[s,fn(s)]))

  // 优先保留原件。展示顺序和主术选择均不能改变同源意见的归属。
  function compare(a,b) {
    const original=Number(b.id===b.originId)-Number(a.id===a.originId)
    if (original) return original
    const bySystem=systems.indexOf(a.system)-systems.indexOf(b.system)
    if (bySystem) return bySystem
    const x=JSON.stringify([a.originId,a.id,a]), y=JSON.stringify([b.originId,b.id,b])
    return x<y?-1:x>y?1:0
  }

  // 同一推导可被不同卡片引用，同一来源也可用不同规则转述。
  // 先连通两种标识再分组，防止第三条引用串联两组时重复计入。
  function groupOrigins(rows) {
    const links=new Map()
    function root(key) {
      while (links.has(key)) key=links.get(key)
      return key
    }
    const origin=f=>JSON.stringify([f.originId||f.id,f.direction])
    for (const f of rows) {
      const trace=JSON.stringify([f.system,f.ruleId,[...f.factIds].sort(),f.direction])
      const a=root(origin(f)), b=root(trace)
      if (a!==b) links.set(b,a)
    }
    const groups=new Map()
    for (const f of rows) {
      const key=root(origin(f))
      if (!groups.has(key)) groups.set(key,{originId:f.originId||f.id,representative:f,records:[]})
      groups.get(key).records.push(f)
    }
    return [...groups.values()]
  }

  function directionOf(set) {
    if (set.has('支持') && set.has('制约')) return '内部冲突'
    if (set.has('支持')) return '支持'
    if (set.has('制约')) return '制约'
    return set.has('中性')?'中性':'无法判断'
  }

  // fusion-resolve 为软件自定的分类规则。同术只给出一个方向，分歧不能按多数消除。
  function resolveOpinions(findings,policy='combined') {
    if (policy!=='combined' && !systems.includes(policy)) throw Error('未知主术模式')
    const order=policy==='combined'?[...systems]:[policy,...systems.filter(s=>s!==policy)]
    const bySystem=perSystem(()=>[]), ignored=[], rows=[]
    for (const finding of [...findings].sort(compare)) {
      if (!systems.includes(finding.system)) throw Error('意见来源无效')
      bySystem[finding.system].push(finding)
      if (finding.usage!=='参与计算') ignored.push({finding,reason:'仅作解读，不参与归并。'})
      else if (finding.direction==='无法判断') ignored.push({finding,reason:'无法判断，保留缺项说明。'})
      else rows.push(finding)
    }
    if (new Set(rows.map(f=>f.subject)).size>1) throw Error('不能合并不同候选五行的意见')
    const groups=groupOrigins(rows)
    const votes=perSystem(()=>new Set())
    for (const {representative,records} of groups) {
      votes[representative.system].add(representative.direction)
      for (const finding of records.slice(1)) ignored.push({finding,reason:'同源重复引用，已合并。'})
    }
    const directions=perSystem(s=>directionOf(votes[s]))
    const named=d=>systems.filter(s=>directions[s]===d).map(s=>names[s])
    const support=named('支持'), limit=named('制约')
    const conflicts=named('内部冲突').map(name=>name+'内部同时有支持和制约。')
    if (support.length && limit.length)
      conflicts.push(support.join('、')+'支持，'+limit.join('、')+'制约。')

    let category,reason
    if (conflicts.length) {
      category='存在冲突'
      reason='支持与制约同时出现，保留双方依据。'
    } else if (support.length) {
      category=support.length>1?'一致支持':'单方支持'
      reason=support.join('、')+'支持，没有制约意见。'
    } else if (limit.length) {
      category='仅有制约'
      reason=limit.join('、')+'制约，没有支持意见。'
    } else if (named('中性').length) {
      category='全部中性'
      reason='能判断的意见均为中性，缺失项单列。'
    } else {
      category='资料不足'
      reason='三术都无法判断该候选五行。'
    }
    return {policy,order,category,reason,directions,bySystem,groups,ignored,conflicts,
      ruleId:'fusion-resolve',sourceId:'fusion-resolve'}
  }
  return {resolveOpinions,collect,opinions,crossLinks}
})()
if (typeof module!=='undefined') module.exports=FolkFusion
