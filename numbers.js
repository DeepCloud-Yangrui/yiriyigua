'use strict'

const FolkNumbers = (() => {
  const C = typeof module !== 'undefined' ? require('./chart') : FolkChart
  const trigrams = '乾兑离震巽坎艮坤'
  const images = '天泽火雷风水山地'
  const trigramElements = ['金','金','火','木','木','水','土','土']
  const elementOrder = ['木','火','土','金','水']
  const tailElements = {1:'水',6:'水',2:'火',7:'火',3:'木',8:'木',4:'金',9:'金',0:'土',5:'土'}
  const titles = [
    '乾 履 同人 无妄 姤 讼 遁 否', '夬 兑 革 随 大过 困 咸 萃',
    '大有 睽 离 噬嗑 鼎 未济 旅 晋', '大壮 归妹 丰 震 恒 解 小过 豫',
    '小畜 中孚 家人 益 巽 涣 渐 观', '需 节 既济 屯 井 坎 蹇 比',
    '大畜 损 贲 颐 蛊 蒙 艮 剥', '泰 临 明夷 复 升 师 谦 坤'
  ].map(row=>row.split(' '))
  const wrap = (x,n) => (x-1)%n+1
  function guaName(u,l) {
    const title = titles[u-1][l-1]
    return u===l ? title+'为'+images[u-1] : images[u-1]+images[l-1]+title
  }
  // Arrays start at the bottom line. 乾 = 111, 兑 = 110, ... 坤 = 000.
  const bitsOf = n => (8-n).toString(2).padStart(3,'0').split('').map(Number)
  const read = bits => 8 - parseInt(bits.join(''),2)
  function cast(date) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date))
        || new Date(date).toISOString().slice(0,10)!==date) throw Error('起卦日期无效')
    const l = C.lunarAt({date,hour:12,minute:0})
    const yearBranch = l.getYearZhi()
    const month = Math.abs(l.getMonth()), day = l.getDay()
    const yearNumber = C.branches.indexOf(yearBranch)+1
    const sum = yearNumber+month+day
    const upper=wrap(sum,8), lower=wrap(sum+7,8), line=wrap(sum+7,6)
    const bits = [...bitsOf(lower), ...bitsOf(upper)]
    const after = bits.map((b,i)=>i===line-1?1-b:b)
    const newUpper=read(after.slice(3)), newLower=read(after.slice(0,3))
    const body = line<=3 ? upper : lower
    const use = line<=3 ? lower : upper
    const bodyElement=trigramElements[body-1], useElement=trigramElements[use-1]
    const relation = useElement===bodyElement ? '体用比和'
      : elementOrder[(elementOrder.indexOf(useElement)+1)%5]===bodyElement ? '用生体'
      : elementOrder[(elementOrder.indexOf(bodyElement)+1)%5]===useElement ? '体生用'
      : ({木:'土',土:'水',水:'火',火:'金',金:'木'}[useElement]===bodyElement ? '用克体' : '体克用')
    return {yearBranch,yearNumber,month,day,sum,upper,lower,line,bits,after,newUpper,newLower,
      body,use,bodyElement,useElement,relation,
      lunar:l.getYearInGanZhi()+'年'+l.getMonthInChinese()+'月'+l.getDayInChinese(),
      name:guaName(upper,lower),changed:guaName(newUpper,newLower)}
  }
  function derive(chart,date) {
    const g=cast(date)
    const bazi=C.baziAnalyze(chart.pillars,date)
    const D=Number(date.replaceAll('-',''))
    const p=chart.pillars.map(v=>C.cycle.indexOf(v)+1)
    if (p.length!==4 || p.includes(0)) throw Error('四柱干支无效')
    const branches=C.positionsFor(chart.palaces)
    const {upper:u, lower:l, line:m, newUpper:u2, newLower:l2}=g
    // Each row specifies the contributing pillars, palace or star, and hexagram terms.
    const rows=[
      [[0],'命宫',[u],'上卦'], [[1],'身宫',[l],'下卦'], [[2],'财帛宫',[m],'动爻'],
      [[3],'紫微',[u2],'变卦上卦'], [[0,1,2,3],'天府',[l2],'变卦下卦'],
      [[2,3],'武曲',[u,m],'上卦＋动爻'], [[0,1],'太阴',[l,m],'下卦＋动爻']
    ]
    const pool=n=>Array.from({length:n},(_,i)=>i+1)
    const front=pool(35),back=pool(12)
    const relationShift={
      '用生体':2,'体用比和':1,'体克用':0,'体生用':-1,'用克体':-2
    }[g.relation]
    const stageNames=['本卦主象','本卦主象','互卦过程','互卦过程','变卦结果','变卦结果','变卦结果']
    const stageTrigrams=[g.body,g.body,g.lower,g.upper,g.newUpper,g.newLower,g.newUpper]
    const steps=rows.map(([ids,place,terms,source],i)=>{
      const list=i<5?front:back
      const remaining=list.slice()
      const palaceNumber=C.branches.indexOf(branches[i])+1
      const pillars=ids.map(id=>p[id])
      const total=[...pillars,palaceNumber,...terms].reduce((a,b)=>a+b,D)
      const trigram=stageTrigrams[i]
      const trigramElement=trigramElements[trigram-1]
      const baziShift=bazi.useful.includes(trigramElement)?1:bazi.avoid.includes(trigramElement)?-1:0
      const index=wrap(total+relationShift+baziShift+(g.line-1)*(i%2?1:0),list.length)
      const value=list.splice(index-1,1)[0]
      const numberElement=tailElements[value%10]
      const level=bazi.useful.includes(numberElement)?'主选':bazi.avoid.includes(numberElement)?'避开':'次选'
      const reasons=[stageNames[i]+'取'+trigrams[trigram-1]+'卦',g.relation,
        '动爻'+g.line+'调制'+(relationShift+baziShift),'号码尾数属'+numberElement,
        level==='主选'?'落在命局喜用神':level==='避开'?'落在命局忌神':'命局中性']
      return {zone:i<5?'前区':'后区',step:i<5?i+1:i-4,value,total,index,remaining,
        dateNumber:D, pillars,pillarNames:ids.map(id=>'年月日时'[id]+'柱').join('＋'),
        palaceNumber,place,branch:branches[i],terms,source,stage:stageNames[i],trigram,
        trigramName:trigrams[trigram-1],element:trigramElement,numberElement,level,reasons,
        modulation:{relationShift,baziShift,movingLine:g.line}}
    })
    const sorted=part=>part.map(s=>s.value).sort((a,b)=>a-b)
    return {gua:g,bazi,front:sorted(steps.slice(0,5)),back:sorted(steps.slice(5)),steps,
      method:{version:'梅花取象 v1 · 体用—本互变—动爻调制',mapping:'号码尾数五行：1/6水、2/7火、3/8木、4/9金、5/0土',
        body:'体卦主前区',use:'用卦与变卦主后区'}}
  }
  return {wrap,cast,derive,trigrams}
})()
if (typeof module !== 'undefined') module.exports = FolkNumbers
