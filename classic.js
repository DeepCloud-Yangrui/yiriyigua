'use strict'

const FolkClassic = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const C = node ? require('./chart') : FolkChart
  const {wrap} = node ? require('./elements') : FolkElements
  const {cast} = node ? require('./meihua') : (typeof FolkMeihua==='undefined'?{}:FolkMeihua)
  const tailElements='土水火木金土水火木金'

  // c456ef1 的七个加法式。两版共享基础和，经典版不传入位置修正。
  function deriveSeven(chart,date,method,corrections) {
    const gua=cast(date)
    const bazi=C.baziAnalyze(chart.pillars,date,{school:'balance'})
    const dateNumber=Number(date.replaceAll('-',''))
    const p=chart.pillars.map(v=>C.cycle.indexOf(v)+1)
    const branches=C.positionsFor(chart.palaces)
    const {upper:u,lower:l,line:m,newUpper:u2,newLower:l2}=gua
    const rows=[
      [[0],'命宫',[u],'上卦'], [[1],'身宫',[l],'下卦'], [[2],'财帛宫',[m],'动爻'],
      [[3],'紫微',[u2],'变卦上卦'], [[0,1,2,3],'天府',[l2],'变卦下卦'],
      [[2,3],'武曲',[u,m],'上卦＋动爻'], [[0,1],'太阴',[l,m],'下卦＋动爻']
    ]
    const {version}=method
    const shifts=corrections?.(gua,bazi)
    const pool=n=>Array.from({length:n},(_,i)=>i+1)
    const front=pool(35),back=pool(12)
    const steps=rows.map(([ids,place,terms,source],i)=>{
      const list=i<5?front:back
      const remaining=list.slice()
      const poolLength=list.length
      const palaceNumber=C.branches.indexOf(branches[i])+1
      const pillars=ids.map(id=>p[id])
      const baseTotal=[...pillars,palaceNumber,...terms].reduce((a,b)=>a+b,dateNumber)
      const shift=shifts?shifts[i]:{
        stage:'经典七步',trigram:null,trigramName:'',element:'',
        relationShift:0,baziShift:0,lineShift:0
      }
      const {stage,trigram,trigramName,element,relationShift,baziShift,lineShift}=shift
      const finalTotal=baseTotal+relationShift+baziShift+lineShift
      const index=wrap(finalTotal,poolLength)
      const value=list.splice(index-1,1)[0]
      const numberElement=tailElements[value%10]
      const reasons=shifts?[stage+'取'+trigramName+'卦属'+element,gua.relation]:['经典版按基础和直接定位']
      reasons.push('号码尾数属'+numberElement+'，仅供解读')
      return {
        version,ordinal:i+1,zone:i<5?'前区':'后区',step:i<5?i+1:i-4,
        dateNumber,pillars,pillarNames:ids.map(id=>'年月日时'[id]+'柱').join('＋'),
        palaceNumber,place,branch:branches[i],terms,source,
        stage,trigram,trigramName,element,numberElement,level:'仅供解读',reasons,
        modulation:{relationShift,baziShift,lineShift,movingLine:m},
        total:baseTotal,baseTotal,finalTotal,remaining,poolLength,index,value,
        sourceId:version+'.step.'+(i+1),
        selectionReason:'最终和 '+finalTotal+' 按余下 '+poolLength+' 个数取第 '+index+' 位',
        skipReason:'其余位置留在本区，不随本次取出'
      }
    })
    const sorted=part=>part.map(s=>s.value).sort((a,b)=>a-b)
    return {version,gua,bazi,front:sorted(steps.slice(0,5)),back:sorted(steps.slice(5)),steps,
      method:{...method,mapping:'号码尾数五行（仅供解读）　1/6 水、2/7 火、3/8 木、4/9 金、5/0 土'}}
  }

  function deriveClassic(chart,date) {
    return deriveSeven(chart,date,{
      version:'classic-1',title:'经典版',body:'体卦仅供解读',use:'用卦仅供解读'
    })
  }
  return {deriveClassic,deriveSeven}
})()
if (typeof module !== 'undefined') module.exports = FolkClassic
