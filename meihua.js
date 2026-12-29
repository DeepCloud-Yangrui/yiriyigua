'use strict'

const FolkMeihua = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const C = node ? require('./chart') : FolkChart
  const {wrap,relationOf} = node ? require('./elements') : FolkElements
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

  function cast(date) {
    const {resolveTarget}=node ? require('./schedule') : FolkSchedule
    resolveTarget(null,'custom',date)
    const l=C.lunarAt({date,hour:12,minute:0})
    const yearBranch=l.getYearZhi()
    const month=Math.abs(l.getMonth()), day=l.getDay()
    const yearNumber=C.branches.indexOf(yearBranch)+1
    const sum=yearNumber+month+day
    const upper=wrap(sum,8), lower=wrap(sum+7,8), line=wrap(sum+7,6)
    const bits=[...bitsOf(lower),...bitsOf(upper)]
    const after=bits.map((b,i)=>i===line-1?1-b:b)
    const newUpper=read(after.slice(3)), newLower=read(after.slice(0,3))
    const body=line<=3?upper:lower, use=line<=3?lower:upper
    const bodyElement=trigramElements[body-1], useElement=trigramElements[use-1]
    const relation={同我:'体用比和',生我:'用生体',我生:'体生用',我克:'体克用',克我:'用克体'}[relationOf(bodyElement,useElement)]
    return {yearBranch,yearNumber,month,day,sum,upper,lower,line,bits,after,newUpper,newLower,
      body,use,bodyElement,useElement,relation,mutual:mutualOf(bits,after),
      lunar:l.getYearInGanZhi()+'年'+l.getMonthInChinese()+'月'+l.getDayInChinese(),
      name:guaName(upper,lower),changed:guaName(newUpper,newLower)}
  }
  return {cast,mutualOf,trigrams,trigramElements}
})()
if (typeof module !== 'undefined') module.exports = FolkMeihua
