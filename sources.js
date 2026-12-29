'use strict'

// 《周易》经文短引。索引和版本见 docs/rules/meihua.md。白话为本项目自撰。
const FolkSources = (() => {
  const entries = new Map()
  function add(name,start,rows) {
    rows.forEach(([title,quote,meaning],i)=>{
      const line=start+i*2
      entries.set(name+line,Object.freeze({
        title,quote,meaning,source:'《周易》'+name+' · '+title,id:'zhouyi-'+name+'-'+line
      }))
    })
  }
  add('火泽睽',2,[
    ['九二','遇主于巷，无咎。','在寻常小巷相遇，分歧中仍有接触的机会。'],
    ['九四','睽孤，遇元夫，交孚，厉无咎。','孤立时遇见可以相互信任的人。处境仍有风险，关键在彼此守信。'],
    ['上九','先张之弧，后说之弧','由张弓到放下弓，表现疑虑逐渐消解。']
  ])
  add('雷火丰',1,[
    ['初九','遇其配主','遇到能与自己配合的同伴。'],
    ['九三','折其右肱','用手臂受伤比喻眼下行动受到限制。'],
    ['六五','来章，有庆誉，吉。','优秀的人聚拢，带来值得称许的事。']
  ])
  add('风雷益',2,[
    ['六二','或益之','帮助可能来自自身以外。'],
    ['六四','中行，告公从。','行事持中，说明缘由后得到响应。'],
    ['上九','立心勿恒，凶。','只求增益而缺少恒心，容易引起反作用。']
  ])
  add('水风井',1,[
    ['初六','井泥不食','井底有泥，水暂时不可用。'],
    ['九三','井渫不食','井已清理，却还没有人来汲水。'],
    ['九五','井冽，寒泉食。','清冽的泉水终于能供人饮用。']
  ])
  add('山水蒙',2,[
    ['九二','包蒙吉','包容初学者的懵懂。'],
    ['六四','困蒙，吝。','受困于无知，需要寻找学习的机会。'],
    ['上九','不利为寇，利御寇。','纠正偏差应着重防护，避免过度攻击。']
  ])
  add('地山谦',1,[
    ['初六','谦谦君子','以谦逊的态度开始。'],
    ['九三','劳谦君子，有终吉。','付出努力仍能谦让，重在善始善终。'],
    ['六五','不富，以其邻','凝聚邻人不只靠物质条件。']
  ])
  add('天地否',2,[
    ['六二','包承','处于闭塞之时，留意迎合与承受的界限。'],
    ['九四','有命，无咎','有了明确的托付再行动。'],
    ['上九','倾否，先否后喜。','闭塞走向转折，前后处境不同。']
  ])
  add('泽天夬',1,[
    ['初九','壮于前趾','起步时容易急于前行。'],
    ['九三','独行遇雨','独自前行可能遇到意外和误解。'],
    ['九五','中行无咎。','作出决断时仍要把握分寸。']
  ])
  // 《穷通宝鉴》按节令月支索引。只记已核对的首选线索，不推断反向忌神。
  const climates=new Map()
  function record(stem,branch,element,reason) {
    const month='寅卯辰巳午未申酉戌亥子丑'.indexOf(branch)
    const label=['正','二','三','四','五','六','七','八','九','十','十一','十二'][month]
    const title=label+'月'+stem+(stem==='丙'?'火':'水')
    climates.set(stem+branch,Object.freeze({
      id:'qtbj.'+stem+branch,title,source:'《穷通宝鉴》· '+title,reason,
      favor:Object.freeze([element]),avoid:Object.freeze([])
    }))
  }
  record('丙','寅','水','初春火气渐升，先看壬水，庚金为辅。')
  record('丙','卯','水','春阳渐长，先看壬水，还需分辨透干、根气与丁壬之合。')
  record('丙','辰','水','火渐旺，先取壬水。土聚时还需观察甲木。')
  record('丙','巳','水','巳月火旺，取壬水调热，并看庚金能否生水。')
  record('丙','申','水','入秋火气渐退，原文以日映湖海取象，先看壬水。还要辨壬的透藏和戊土的配置。')
  record('丙','酉','水','秋深日光转弱，沿用壬水映照之象。')
  record('丙','戌','木','晚秋土重易晦火，先看甲木疏土，再察壬水。')
  record('丙','子','水','冬至前后阳气初回，先看壬水，另察戊土能否约束。')
  record('丙','丑','水','寒冬阳气渐进，先看壬水，土多另看甲木。')
  record('壬','寅','金','初春壬水尚弱，先看庚金能否生水。')
  record('壬','卯','土','春寒减退，先看戊土约水，再察辛金。')
  record('壬','辰','木','辰月土旺，先看甲木疏土，庚金为辅。')
  record('壬','巳','水','入夏水弱，先看壬水同类相助，再看辛金。')
  record('壬','午','水','盛夏水弱，先看癸水相助，再看庚金。')
  record('壬','未','金','季夏土重，段中两种次序均列辛金在前，甲木与癸水的先后留待核对。')
  record('壬','申','土','秋金生水，先看戊土约束，须分清戊土所在支位。')
  record('壬','酉','木','秋金当令，先看甲木对戊土的制约。')
  record('壬','戌','木','季秋取甲木为先，丙火次之。')
  record('壬','子','土','冬水旺盛，先看戊土约水，丙火为辅。')
  record('壬','丑','火','寒冬两段均以丙火为先，月内后段另看甲木。')
  function climate(dayStem,monthBranch) {
    if (dayStem?.length!==1 || monthBranch?.length!==1) return null
    return climates.get(dayStem+monthBranch)??null
  }
  // 紫微研习社《十四主星》所列五行，保留复合记法，不从亮度或四化推定五行。
  const nature=new Map(Object.entries({
    紫微:'己土',天机:'乙木',太阳:'丙火',武曲:'辛金',天同:'壬水',廉贞:'丁火',天府:'戊土',
    太阴:'癸水',贪狼:'甲木（气为水）',巨门:'癸水、己土（藏金木）',天相:'壬水',天梁:'戊土',七杀:'辛金',破军:'癸水'
  }).map(([name,label])=>[name,Object.freeze({
    label,element:label.length===2?label[1]:null,sourceId:'ziwei.major-star'
  })]))
  const starNature=name=>nature.get(name)??null
  const fusionRules=Object.freeze({
    'fusion-meihua':'软件约定 · 候选生参照为支持，克参照为制约',
    'fusion-bazi':'软件约定 · 只取本命扶抑喜忌',
    'fusion-ziwei':'软件约定 · 财帛三方四正内的流日禄忌定方向，权科中性',
    'fusion-cross':'软件约定 · 跨术关系不再计票',
    'fusion-resolve':'软件约定 · 同源合并，保留冲突，每术最多一个方向'
  })
  return {fusionRules,climate,starNature,lineEntry:(name,line)=>entries.get(name+line)??null}
})()
if(typeof module!=='undefined') module.exports=FolkSources
