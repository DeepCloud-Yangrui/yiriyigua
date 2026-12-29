'use strict'

const FolkMeihua = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const C = node ? require('./chart') : FolkChart
  const {wrap,relationOf} = node ? require('./elements') : FolkElements
  const {targetTime,castingOptions,isFusion} = node ? require('./context') : FolkContext
  const sources = node ? require('./sources') : FolkSources
  const trigrams = '乾兑离震巽坎艮坤'
  const images = '天泽火雷风水山地'
  const trigramElements = '金金火木木水土土'
  const titles = [
    '乾 履 同人 无妄 姤 讼 遁 否', '夬 兑 革 随 大过 困 咸 萃',
    '大有 睽 离 噬嗑 鼎 未济 旅 晋', '大壮 归妹 丰 震 恒 解 小过 豫',
    '小畜 中孚 家人 益 巽 涣 渐 观', '需 节 既济 屯 井 坎 蹇 比',
    '大畜 损 贲 颐 蛊 蒙 艮 剥', '泰 临 明夷 复 升 师 谦 坤'
  ].map(row=>row.split(' '))
  function guaName(u,l) {
    const title=titles[u-1][l-1]
    return u===l ? title+'为'+images[u-1] : images[u-1]+images[l-1]+title
  }

  // 自下而上。乾 111，兑 110，离 101，直至坤 000。
  const bitsOf = n => (8-n).toString(2).padStart(3,'0').split('').map(Number)
  const read = bits => 8-parseInt(bits.join(''),2)

  function mutualOf(bits,after,policy='changed-for-pure') {
    if (!['ordinary','changed-for-pure'].includes(policy)) throw Error('取互规则无效')
    const valid=lines=>Array.isArray(lines) && lines.length===6 &&
      Array.from(lines).every(b=>b===0 || b===1)
    if (!valid(bits)) throw Error('本卦六爻无效')
    const changed=policy==='changed-for-pure' && bits.every(b=>b===bits[0])
    if (changed && !valid(after)) throw Error('乾坤取互需要变卦六爻')
    const lines=changed?after:bits
    const below=lines.slice(1,4), above=lines.slice(2,5)
    const lower=read(below), upper=read(above)
    return {lower,upper,bits:[...below,...above],name:guaName(upper,lower),source:changed?'变卦':'本卦'}
  }

  function relationLabel(rel,label='用') {
    return {同我:'体'+label+'比和',生我:label+'生体',我生:'体生'+label,
      我克:'体克'+label,克我:label+'克体'}[rel]
  }

  function deriveGua(upper,lower,line,policy='changed-for-pure') {
    if (![upper,lower].every(n=>Number.isInteger(n) && n>=1 && n<=8))
      throw Error('上下卦须为 1 至 8 的整数')
    if (!Number.isInteger(line) || line<1 || line>6) throw Error('动爻须为 1 至 6 的整数')
    const bits=[...bitsOf(lower),...bitsOf(upper)]
    const after=bits.map((b,i)=>i===line-1?1-b:b)
    const newUpper=read(after.slice(3)), newLower=read(after.slice(0,3))
    const body=line<=3?upper:lower, use=line<=3?lower:upper, newUse=line<=3?newLower:newUpper
    const bodyElement=trigramElements[body-1], useElement=trigramElements[use-1]
    const newUseElement=trigramElements[newUse-1]
    const relation=relationLabel(relationOf(bodyElement,useElement))
    const newRelation=relationLabel(relationOf(bodyElement,newUseElement))
    const yang=bits[line-1]===1
    const lineName=(yang?['初九','九二','九三','九四','九五','上九']:['初六','六二','六三','六四','六五','上六'])[line-1]
    const mutual=mutualOf(bits,after,policy)
    const ordinaryMutual=mutual.source==='本卦'?mutual:mutualOf(bits,after,'ordinary')
    return {upper,lower,line,lineName,lineNature:yang?'阳':'阴',bits,after,newUpper,newLower,
      body,use,newUse,bodyElement,useElement,newUseElement,relation,newRelation,policy,mutual,ordinaryMutual,
      name:guaName(upper,lower),changed:guaName(newUpper,newLower)}
  }

  function clockOf(ctx) {
    const clock=targetTime(ctx?.date,ctx?.time)
    for (const key of ['hour','minute','index','hourNumber']) {
      if (ctx[key]!==undefined && ctx[key]!==clock[key]) throw Error('时辰字段与测算时刻不一致')
    }
    return clock
  }

  function castTime(ctx) {
    const clock=clockOf(ctx)
    return castAt(clock,C.lunarAt(clock))
  }

  function castContext(ctx) {
    const clock=clockOf(ctx)
    return castAt(clock,C.lunarAt(clock),castingOptions(ctx))
  }

  function castAt(clock,l,{casting='time',report}={}) {
    const {date,time,hourNumber}=clock
    const hourBranch=C.branches[hourNumber-1]
    const lunar=l.getYearInGanZhi()+'年'+l.getMonthInChinese()+'月'+l.getDayInChinese()
    // 报数法保留测算时刻供月令和岁运使用，不将时支数加入动爻。
    if (casting==='numbers') {
      const [a,b]=report, total=a+b
      const gua=deriveGua(wrap(a,8),wrap(b,8),wrap(total,6))
      return {...gua,date,time,casting,report,total,lunar,hourBranch,hourNumber}
    }
    const yearBranch=l.getYearZhi()
    const month=Math.abs(l.getMonth()), day=l.getDay()
    const yearNumber=C.branches.indexOf(yearBranch)+1
    const sum=yearNumber+month+day, total=sum+hourNumber
    const gua=deriveGua(wrap(sum,8),wrap(total,8),wrap(total,6))
    return {...gua,date,time,yearBranch,yearNumber,month,leap:l.getMonth()<0,day,hourBranch,hourNumber,sum,total,lunar}
  }

  function cast(date) { return castTime({date}) }

  // 以 subject 为参照。仅标出他生我、他克我，两者之外保留原关系。
  function direction(rel) {
    return rel==='生我'?'支持':rel==='克我'?'制约':'中性'
  }

  function finding(key,layer,subject,relation,direction,factIds,ruleId,sourceId) {
    return {id:'meihua.'+key,system:'meihua',layer,subject,relation,direction,factIds,
      ruleId:'meihua.'+ruleId,sourceId,usage:'仅作解读'}
  }

  function bodyRelations(g) {
    function compare(key,layer,label,path,trigram) {
      const element=trigramElements[trigram-1]
      const rel=relationOf(g.bodyElement,element)
      return {...finding(key,layer,'体',relationLabel(rel,label),direction(rel),
        ['gua.body','gua.'+path],'body-use','meihua.vol2'),label,trigram,element}
    }
    return {
      original:compare('original','本卦','用','use',g.use),
      lower:compare('lower','互卦','下互','mutual.lower',g.mutual.lower),
      upper:compare('upper','互卦','上互','mutual.upper',g.mutual.upper),
      changed:compare('changed','变卦','变用','newUse',g.newUse)
    }
  }

  function seasonOf(g,lunar) {
    // 按测算瞬间交节换月。复用月支表，闰月取数不参与卦气判断。
    const branch=lunar.getMonthZhiExact(), element=C.branchElements[branch]
    const season={branch,element,source:'lunar-javascript 1.7.9'}
    const labels={同我:'得令',生我:'受生',克我:'受制',我生:'生时令',我克:'克时令'}
    const findings=['body','use'].map(key=>{
      const rel=relationOf(g[key+'Element'],element)
      season[key]=labels[rel]
      return finding('season.'+key,'卦气',key==='body'?'体':'用',labels[rel],direction(rel),
        ['gua.'+key,'season.branch','season.element'],'season',season.source)
    })
    return {season,findings}
  }

  // 按原始输入核对已有卦图，避免把另一时刻的月令或已被改写的爻位带入解读。
  function matchesGua(value,expected) {
    if (value===expected) return true
    if (!expected || typeof expected!=='object' || !value || typeof value!=='object') return false
    if (Array.isArray(expected) && (!Array.isArray(value) || value.length!==expected.length)) return false
    return Object.keys(expected).every(k=>matchesGua(value[k],expected[k]))
  }

  function readMeihua(input,ctx) {
    let gua,lunar
    try {
      const clock=clockOf(ctx)
      lunar=C.lunarAt(clock)
      // 既有的独立六爻解读允许手工输入。融合版须核对完整起卦来源，
      // 两组报数即便卦爻相同也不能相互替换。
      const options=castingOptions(ctx)
      const manual=!isFusion(ctx.version) && options.casting==='time' &&
        input?.date===undefined && input?.time===undefined
      gua=manual?deriveGua(input?.upper,input?.lower,input?.line,input?.policy):castAt(clock,lunar,options)
      if (input?.casting!==gua.casting || !matchesGua(input,gua))
        throw Error('卦象与起卦方式、原始输入或六爻记录不一致，请重新起卦')
    } catch (error) {
      return {facts:{},findings:[],warnings:[error.message],status:'不可用'}
    }
    const relations=bodyRelations(gua)
    const {season,findings:seasonFindings}=seasonOf(gua,lunar)
    const entry=sources.lineEntry(gua.name,gua.line)
    const lineEntry=entry?.title===gua.lineName?entry:null
    const line=finding('line','动爻',gua.name,gua.lineName,lineEntry?'中性':'无法判断',
      ['gua.name','gua.line','gua.lineNature','gua.lineName'],'line',lineEntry?.id??'zhouyi-'+gua.name+'-'+gua.line)
    const warnings=lineEntry?[]:[gua.name+gua.lineName+'的爻辞暂未收录，保留卦图与五行关系。']
    return {facts:{gua,relations,season,lineEntry},findings:[...Object.values(relations),...seasonFindings,line],
      warnings,status:lineEntry?'完整':'部分可用'}
  }

  return {cast,castTime,castContext,deriveGua,mutualOf,readMeihua,trigrams,trigramElements}
})()
if (typeof module !== 'undefined') module.exports = FolkMeihua
