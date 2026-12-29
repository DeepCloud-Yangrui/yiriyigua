'use strict'

// 卦爻与调候的本地数据。索引和固定版本见 docs/rules/。
const FolkSources = (() => {
  const lines=typeof module!=='undefined' && module.exports?require('./lines'):
    (typeof FolkLines==='undefined'?null:FolkLines)
  const lineEntry=(name,line)=>lines?.lookup(name,line)??null
  const lineEntries=()=>lines?.all??[]

  const table=typeof module!=='undefined' && module.exports?require('./climate'):
    (typeof FolkClimate==='undefined'?null:FolkClimate)
  const climate=(day,month)=>table?.lookup(day,month)??null
  const climateEntries=()=>table?.all??[]

  // 补段属于第二版对读，不改底本的段号，也不改旧记录。
  function climateReference(rule){
    return {locator:rule.base.locator,extra:[...rule.extra],scope:rule.scope,
      sourceIds:[rule.sourceId,'climate-conditions-2']}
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
  return {fusionRules,climateReference,climate,climateEntries,starNature,lineEntries,lineEntry}
})()
if(typeof module!=='undefined') module.exports=FolkSources
