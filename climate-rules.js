'use strict'

// 条文段号与原表共用。只读取已核字段，不用中文释义或命中数推断强弱。
// 适用边界、人工核对表与每一项未核条件见 docs/rules/climate-conditions.md。
const FolkClimateRules=(()=>{
  const sources=typeof module!=='undefined' && module.exports?require('./sources'):
    (typeof FolkSources==='undefined'?null:FolkSources)
  const revision='conditions-1'
  const complete=new Set([
    '甲寅','乙寅','乙酉','乙子',
    '戊寅','戊卯','戊辰','戊巳','戊申','戊酉','戊亥','戊子','戊丑',
    '己辰','己巳','己午','己未','己申','己丑','庚辰','庚酉','庚子','庚丑','辛辰','辛亥',
    '壬寅','壬卯','壬辰','壬巳','壬午','癸寅','癸辰','癸申','癸子'
  ])
  const deferred={
    甲未:'木势特别强时次序会改为先庚，强度判据未核，不固定先丁。',
    丁子:'癸旺而无比印时另论从杀，例外未排除，不沿用三冬通则。',
    庚巳:'壬、丙、戊须随原局调整，先后条件未定。'
  }
  const segments={乙午:'半月',乙酉:'秋分',癸辰:'谷雨',壬丑:'半月',癸未:'半月'}
  // 一般条目的必要项取自原表 stems。辅助项只解释，不跟首用抢位置。
  const auxiliary={
    甲辰:'壬',甲巳:'丁',甲午:'丁庚',甲申:'庚甲',甲亥:'丙',甲子:'庚丙',甲丑:'丁',
    乙寅:'癸',乙卯:'癸',乙辰:'丙',乙巳:'丙庚辛',乙戌:'辛',乙亥:'戊',
    丙寅:'庚',丙辰:'甲',丙巳:'庚',丙午:'庚',丙未:'庚',丙申:'戊',丙戌:'壬',丙子:'戊',丙丑:'甲',
    丁卯:'甲',丁未:'壬',丁申:'庚丙',丁亥:'庚',丁丑:'庚',
    戊寅:'甲癸',戊卯:'甲癸',戊辰:'丙癸',戊巳:'丙癸',戊午:'甲',戊未:'丙甲',
    戊申:'癸甲',戊酉:'癸',戊亥:'丙',戊子:'甲',戊丑:'甲',
    己寅:'戊',己卯:'癸丙',己辰:'癸甲',己巳:'丙',己午:'丙',己未:'丙',己申:'丙',己酉:'丙辛',
    己亥:'甲戊',己子:'甲',己丑:'甲',
    庚寅:'甲',庚卯:'甲',庚辰:'丁',庚午:'癸',庚戌:'壬',庚亥:'甲',庚子:'丙',庚丑:'丁甲',
    辛寅:'壬庚',辛卯:'甲',辛辰:'甲',辛未:'庚甲',辛申:'甲戊',辛酉:'甲',辛戌:'甲',辛亥:'丙',辛丑:'壬',
    壬寅:'丙戊',壬卯:'辛庚',壬辰:'庚癸',壬巳:'辛庚',壬午:'庚辛',壬未:'甲癸',
    壬申:'丁',壬戌:'丙',壬亥:'庚',壬子:'丙',
    癸寅:'丙',癸卯:'辛',癸午:'壬',癸申:'甲',癸酉:'丙',癸戌:'甲',癸子:'辛'
  }

  function branch(conditions,required,assist,reason) {
    return {conditions,required:[...required],auxiliary:[...assist],reason}
  }

  // 专论有独立条件，不追加无条件的通则兜底。并存的分支由需求层核对唯一性。
  const special={
    甲酉:[branch(['notVisiblePeer'],'丁','丙庚','无比劫透出，取丁。比劫透时还须核木局。')],
    乙午:[
      branch(['manyMetalWater'],'丙','癸','金水多，丙在先。'),
      branch(['notManyMetalWater','firstHalf'],'癸','','金水不多且在上半月，取癸。'),
      branch(['notManyMetalWater','secondHalf'],'丙癸','','金水不多且在下半月，丙癸并看。')
    ],
    乙未:[
      branch(['manyMetalWater'],'丙','癸','六月金水多，先丙温木。'),
      branch(['notManyMetalWater'],'癸','','金水不多，按季夏分论看癸。')
    ],
    乙申:[
      branch(['fewGeng','visibleGui','hiddenBing'],'癸','丙','庚少、癸透且丙藏，不以己为必要项。'),
      branch(['notFewGeng'],'己','丙癸','庚不少，按申月专论先看己。')
    ],
    乙酉:[
      branch(['beforeTerm'],'癸','','白露后至秋分前，取癸。'),
      branch(['fromTerm'],'丙','癸','秋分起先丙，癸为辅。')
    ],
    丙亥:[
      branch(['strongWood'],'庚','','仅木旺成立，取庚。'),
      branch(['strongWater'],'戊','','仅水旺成立，取戊。'),
      branch(['strongFire'],'壬','','仅火旺成立，取壬。')
    ],
    丁辰:[branch(['noWoodFormation'],'甲','庚','未成木局时甲先庚后，成局另论。')],
    丁午:[
      branch(['fireFormation','visibleFire'],'庚壬','','火局成立且有火透，取庚壬。'),
      branch(['noFireFormation','visibleWater'],'甲庚','','不成火局且水透，取甲庚。')
    ],
    戊戌:[
      branch(['hasMetal'],'癸','丙','见金，先癸后丙。'),
      branch(['noMetal'],'甲','癸','未见金，甲先癸后。')
    ],
    庚未:[branch(['noEarthFormation'],'丁','甲','未成土局，丁先甲后。')],
    庚申:[branch(['noEarthFormation'],'丁','甲','未成土局，取丁配甲。')],
    癸辰:[
      branch(['beforeTerm'],'丙','','清明后至谷雨前，取丙。'),
      branch(['fromTerm'],'丙','辛甲','谷雨起仍先丙，另看辛甲。')
    ]
  }
  const criteria={甲寅:{丙:'visible',癸:'hidden'},壬巳:{壬:'other-visible-rooted'},壬申:{戊:'chen-xu-hidden'}}
  const substitutes={
    甲午:{癸:'丁'},丙酉:{壬:'癸'},丙子:{壬:'癸'},丁酉:{甲:'乙'},
    庚卯:{丁:'丙'},辛午:{壬:'癸'},癸寅:{辛:'庚'},癸巳:{辛:'庚'}
  }
  const substituteConditions={丁酉:{甲:['visibleBing']},辛午:{壬:['noFireFormation']}}
  const restrictions={
    甲申:[{stem:'丁',condition:'guiObstruction',reason:'须核实癸确实阻隔丁火，单见癸不能断定。'}],
    甲子:[{stem:'丁',condition:'visibleGuiNoWuJi',reason:'癸透而戊己均未透，丁受制。'}],
    丁午:[{stem:'壬',condition:'visibleEarth',reason:'成火局而火透的分支，土透制壬。'}],
    壬申:[{stem:'戊',condition:'wuGuiTransformed',reason:'戊癸须合化成立，不能仅凭两干相合。'}],
    癸巳:[{stem:'辛',condition:'visibleDingNoRen',reason:'丁透而无壬透，原用受制。'}]
  }

  function freeze(value) {
    if (value && typeof value==='object' && !Object.isFrozen(value)) {
      for (const item of Object.values(value)) freeze(item)
      Object.freeze(value)
    }
    return value
  }
  function ruleFor(dayStem,monthBranch,requested) {
    if (requested!==revision) throw Error('调候条件修订不符')
    if (typeof dayStem!=='string' || typeof monthBranch!=='string' ||
        dayStem.length!==1 || monthBranch.length!==1) return null
    const key=dayStem+monthBranch
    const entry=sources?.climate?.(dayStem,monthBranch)
    if (!entry || entry.id!=='qtbj.'+key) return null
    const {stems,id:sourceId,locator,paragraphs}=entry
    const note=key==='乙丑'?'底本重题十一月，参校《十二月乙木》定位。首用丙，癸透有破格之说，不列为辅助。':
      deferred[key]??entry.reason
    const status=deferred[key]?'仅解读':complete.has(key)?'可执行':'仅部分条件可执行'
    const options=deferred[key]?[]:special[key]??[branch([],stems,auxiliary[key]??'',note)]
    const branches=options.map(b=>({...b,id:key+'.'+(b.conditions.join('.')||'base')}))
    const tests={}
    for (const b of branches) for (const stem of b.required)
      tests[stem]=criteria[key]?.[stem]??'visible-rooted'
    return freeze({key,sourceId,revision,stems,status,note,locator,paragraphs:[...paragraphs],
      segment:segments[key]??null,branches,criteria:tests,substitutes:substitutes[key]??{},
      substituteConditions:substituteConditions[key]??{},restrictions:restrictions[key]??[]})
  }

  // 三值合取。只有显式布尔值能证明条件；有任一反证即可排除，即使其他项未知。
  function branchMatch(rule,branch,natal,checks) {
    const matches=(field,value)=>field==null || field===''?null:field===value
    const states=[matches(natal?.dayStem,rule.key[0]),matches(natal?.monthBranch,rule.key[1]),
      ...branch.conditions.map(id=>checks?.[id])]
    if (states.includes(false)) return false
    return states.every(v=>v===true)?true:null
  }
  return Object.freeze({revision,ruleFor,branchMatch})
})()
if (typeof module!=='undefined') module.exports=FolkClimateRules
