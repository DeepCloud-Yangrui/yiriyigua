'use strict'

const FolkZiweiNatal = (() => {
  const node = typeof module !== 'undefined' && module.exports
  const {astroForChart,branches,cycle,positionsFor} = node ? require('./chart') : FolkChart
  const lib = node ? require('./vendor/iztro.min') : globalThis.iztro

  function astroFor(natal) {
    return astroForChart(natal?.chart)
  }

  function palaceFrom(raw,legacy) {
    const {index,name,heavenlyStem:stem,earthlyBranch:branch,isBodyPalace:isBody}=raw
    // 旧版取数按星名定位。校对地支、宫名及整宫主星归属，不依赖旧表的遍历顺序。
    if (!legacy || legacy.name!==name || legacy.body!==isBody ||
        !cycle.includes(stem+branch) || !Array.isArray(raw.majorStars) ||
        raw.majorStars.length!==legacy.stars.length ||
        legacy.stars.some(star=>!raw.majorStars.some(s=>s.name===star)))
      throw Error('紫微宫位或主星归属不一致，请重新排盘')
    const factId='ziwei.natal.palaces.'+branch
    const stars=(list,kind)=>list.map(({name,brightness='',mutagen=''})=>({
      name,branch,brightness,mutagen,factId:factId+'.'+kind+'.'+name
    }))
    return {index,name,stem,branch,isBody,factId,major:stars(raw.majorStars,'major'),
      minor:stars(raw.minorStars,'minor'),borrowed:[]}
  }

  function validateBirth(chart,ctx) {
    const raw=astroForChart(chart)
    const sameTime=(a,b)=>['date','time','index','hour','minute'].every(key=>a?.[key]===b[key])
    if (ctx?.chart!==chart || ctx.mode!==chart.mode || ctx.gender!==chart.gender ||
        !sameTime(ctx.birth,chart.times.clock) || !sameTime(ctx.selected,chart.times[chart.mode]))
      throw Error('紫微命盘与所选出生时刻、口径或性别不一致')
    return raw
  }

  // 生年四化只认本宫原星。先逐星核对化象，再按年干表的禄权科忌顺序取真实落宫。
  function natalMutagens(palaces,stem) {
    if (lib.version!=='2.7.1' || Object.keys(lib.astro.getConfig().mutagens).length)
      throw Error('本命四化表与已核对的版本不一致')
    const expected=lib.util.getMutagensByHeavenlyStem(stem)
    const seen=new Set(), result=new Map()
    for (const {index,branch,name,major,minor} of palaces) for (const s of [...major,...minor]) {
      const {name:star,mutagen:type}=s
      if (!star || seen.has(star) || type!==(lib.util.getMutagen(star,stem)||''))
        throw Error('本命四化与星曜资料不一致，请重新排盘')
      seen.add(star)
      if (type) result.set(star,{type,stem,star,index,branch,natalName:name,name})
    }
    const ordered=expected.map(star=>result.get(star))
    if (result.size!==4 || ordered.map(m=>m?.type).join('')!=='禄权科忌')
      throw Error('本命四化缺失或错位，请重新排盘')
    return ordered
  }

  function buildZiwei(chart,ctx) {
    const raw=validateBirth(chart,ctx)
    const yearStem=raw.rawDates.chineseDate.yearly[0]
    if (raw.lunarDate!==chart.lunar || raw.fiveElementsClass!==chart.element ||
        chart.ziweiPillars[0][0]!==yearStem)
      throw Error('紫微农历生日、年干或五行局不一致，请重新排盘')

    const positions=positionsFor(chart.palaces)
    if (positions.some((value,i)=>value!==chart.positions[i]) ||
        raw.earthlyBranchOfBodyPalace!==positions[1] || raw.earthlyBranchOfSoulPalace!==positions[0])
      throw Error('紫微宫位与原始命盘不一致，请重新排盘')
    // 运限叠盘按库的宫序索引。逐一核实寅为 0、丑为 11，不能只检查地支集合。
    if (!Array.isArray(raw.palaces) || raw.palaces.length!==12 ||
        !Array.from(raw.palaces).every((p,i)=>p?.index===i && p.earthlyBranch===branches[(i+2)%12]))
      throw Error('紫微十二宫顺序或地支异常，请重新排盘')
    const legacyByBranch=new Map(chart.palaces.map(p=>[p.branch,p]))
    const palaces=raw.palaces.map(p=>palaceFrom(p,legacyByBranch.get(p.earthlyBranch)))
    const byBranch=new Map(palaces.map(p=>[p.branch,p]))
    const mutagens=natalMutagens(palaces,yearStem)

    // 寅午戌等三合以地支相隔四、八位求得，对宫相隔六位。空宫只引用原星。
    const relative=(p,step)=>byBranch.get(branches[(branches.indexOf(p.branch)+step)%12])
    for (const p of palaces) if (!p.major.length) p.borrowed=relative(p,6).major.slice()
    const view=name=>{
      const target=palaces.find(p=>p.name===name)
      return {target,opposite:relative(target,6),trine:[relative(target,4),relative(target,8)]}
    }
    return {chart,source:chart.sources.ziwei,bodyBranch:positions[1],element:chart.element,yearStem,palaces,mutagens,
      views:{natal:view('命宫'),wealth:view('财帛'),travel:view('迁移')}}
  }

  return {buildZiwei,astroFor,validateBirth}
})()
if (typeof module !== 'undefined') module.exports = FolkZiweiNatal
