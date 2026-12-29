'use strict'

// These are local, pinned UMD bundles. The page and tests load the same bytes.
const FolkChart = (() => {
  const node = typeof module !== 'undefined' && module.exports
  if (node && !globalThis.self) globalThis.self = globalThis
  const solar = node ? require('./vendor/lunar').Solar : globalThis.Solar
  const astro = (node ? require('./vendor/iztro.min') : globalThis.iztro).astro
  astro.config({ yearDivide: 'normal', dayDivide: 'current' })
  const branches = '子丑寅卯辰巳午未申酉戌亥'
  const cycle = Array.from({length:60}, (_,i) => '甲乙丙丁戊己庚辛壬癸'[i%10] + branches[i%12])
  const {elements,generates,controls,relationOf,balanceOf} = node ? require('./elements') : FolkElements
  const stemElements = {甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水'}
  const branchElements = {子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水'}
  const hiddenStems = {
    子:['癸'],丑:['己','癸','辛'],寅:['甲','丙','戊'],卯:['乙'],辰:['戊','乙','癸'],巳:['丙','戊','庚'],
    午:['丁','己'],未:['己','丁','乙'],申:['庚','壬','戊'],酉:['辛'],戌:['戊','辛','丁'],亥:['壬','甲']
  }
  const seasons = {寅:'春',卯:'春',辰:'春',巳:'夏',午:'夏',未:'夏',申:'秋',酉:'秋',戌:'秋',亥:'冬',子:'冬',丑:'冬'}
  const sources = Object.freeze({bazi:'lunar-javascript 1.7.9',ziwei:'iztro 2.7.1'})
  const dayMs = 86400000
  // iztro 的对象含函数，不写入要展示、复制的普通数据，随本次命盘一起释放。
  const astrolabes = new WeakMap()

  function astroForChart(chart) {
    const saved = astrolabes.get(chart)
    const t = chart?.times?.[chart.mode]
    if (!saved || !t || chart.mode!==saved.mode || chart.gender!==saved.raw.gender ||
        t.date!==saved.date || t.time!==saved.time || t.index!==saved.index)
      throw Error('出生资料与原始命盘不一致，请重新排盘')
    return saved.raw
  }

  // A UTC container for local wall-clock fields. Never read the host's time zone.
  function moment(ms) {
    const t = new Date(ms)
    const date = t.toISOString().slice(0,10)
    if (date < '1901-01-01' || date > '2099-12-31') throw Error('排盘日期须在 1901 至 2099 年内')
    const hour = t.getUTCHours()
    const minute = t.getUTCMinutes()
    const index = Math.floor((hour+1)/2)
    const near = hour%2 && minute < 5 ? [branches[index-1], branches[index%12]]
      : !(hour%2) && minute >= 55 ? [branches[index], branches[(index+1)%12]]
      : (hour === 23 && minute >= 55 || !hour && minute < 5) ? ['晚子','早子'] : null
    return { date, hour, minute, time:t.toISOString().slice(11,19), index, branch:branches[index%12], near }
  }

  function birthTimes({date, time, longitude}, now = Date.now()) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      throw Error('请完整填写公历出生日期和时分')
    const ms = Date.parse(date+'T'+time+':00Z')
    if (!Number.isFinite(ms) || moment(ms).date !== date) throw Error('出生日期无效')
    if (!Number.isFinite(Number(now))) throw Error('当前时钟无效')
    if (ms > Number(now)+8*3600000) throw Error('出生时间不能晚于当前北京时间')
    const clock = moment(ms)
    if (longitude == null || longitude === '') return { clock }
    if (!/^\d+(\.\d+)?$/.test(String(longitude)) || longitude <= 0 || longitude > 180)
      throw Error('东经度数应大于 0 且不超过 180')
    const y = Number(date.slice(0,4))
    const start = Date.UTC(y,0)
    // NOAA fractional year, including leap years. Keep full precision at boundaries.
    const g = 2*Math.PI * (ms - start - dayMs/2) / (Date.UTC(y+1,0) - start)
    const equation = 229.18 * (0.000075 + 0.001868*Math.cos(g) - 0.032077*Math.sin(g)
      - 0.014615*Math.cos(2*g) - 0.040849*Math.sin(2*g))
    const correction = 4*(Number(longitude)-120)
    return { clock, equation, correction, solar:moment(ms + (equation+correction)*60000) }
  }

  function lunarAt(t) {
    return solar.fromYmdHms(...t.date.split('-').map(Number), t.hour,t.minute,0).getLunar()
  }

  function positionsFor(palaces) {
    const names = ['命宫','兄弟','夫妻','子女','财帛','疾厄','迁移','仆役','官禄','田宅','福德','父母']
    const stars = ['紫微','天机','太阳','武曲','天同','廉贞','天府','太阴','贪狼','巨门','天相','天梁','七杀','破军']
    const complete = (actual,expected) => {
      const set = new Set(actual)
      return actual.length===expected.length && expected.every(v=>set.has(v))
    }
    if (!complete(palaces.map(p=>p.branch),[...branches]) ||
        !complete(palaces.map(p=>p.name),names) ||
        !complete(palaces.flatMap(p=>p.stars),stars))
      throw Error('十二宫、地支或十四主星不完整或重复，已停止计算')
    const one = predicate => {
      const hits = palaces.filter(predicate)
      if (hits.length !== 1) throw Error('宫位或主星定位异常，请核对命盘')
      return hits[0].branch
    }
    return [one(p=>p.name==='命宫'),one(p=>p.body),one(p=>p.name==='财帛'),
      ...['紫微','天府','武曲','太阴'].map(star => one(p=>p.stars.includes(star)))]
  }

  function chartFor(input, mode, now=Date.now()) {
    if (!['clock','solar'].includes(mode)) throw Error('请选择排盘时间口径')
    const times = birthTimes(input,now)
    const t = times[mode]
    if (!t) throw Error('真太阳时需要填写出生地东经度数')
    if (!['男','女'].includes(input.gender)) throw Error('请选择排盘性别')
    // Solar terms refer to absolute instants. Only day/hour use the shifted clock.
    const original = lunarAt(times.clock).getEightChar()
    const l = lunarAt(t)
    const adjusted = l.getEightChar()
    adjusted.setSect(2)
    const pillars = [original.getYear(),original.getMonth(),adjusted.getDay(),adjusted.getTime()]
    const a = astro.bySolar(t.date,t.index,input.gender,true,'zh-CN')
    const r = a.rawDates.lunarDate
    const month=(r.isLeap?-1:1)*r.lunarMonth
    if (l.getYear()!==r.lunarYear || l.getMonth()!==month || l.getDay()!==r.lunarDay) {
      const label=(y,m,d)=>y+'年'+(m<0?'闰':'')+Math.abs(m)+'月'+d+'日'
      throw Error('农历生日不一致，已停止计算。历法库 '+label(l.getYear(),l.getMonth(),l.getDay())+
        '，排盘库 '+label(r.lunarYear,month,r.lunarDay))
    }
    // Compare the two libraries' own calendar values. Never splice iztro stems into 八字.
    const dates = a.rawDates.chineseDate
    const ziweiPillars = ['yearly','monthly','daily','hourly'].map(k=>dates[k].join(''))
    if (![...pillars,...ziweiPillars].every(p=>cycle.includes(p))) throw Error('历法库干支无效，已停止排盘')
    const warnings = []
    if (pillars[0]!==ziweiPillars[0] || pillars[1]!==ziweiPillars[1])
      warnings.push('八字按出生瞬间交节定年月，得'+pillars.slice(0,2).join('、')+
        '。紫微以正月初一换年，库内年月为'+ziweiPillars.slice(0,2).join('、')+'。')
    if (pillars[2]!==ziweiPillars[2] || pillars[3]!==ziweiPillars[3])
      warnings.push((t.index===12?'晚子时':'日时柱')+'口径有差异。八字按 '+sources.bazi+' 取'+pillars[2]+'日'+pillars[3]+
        '时，紫微 '+sources.ziwei+' 为'+ziweiPillars[2]+'日'+ziweiPillars[3]+'时，各自沿用原库结果。')
    const palaces = a.palaces.map(p=>({
      name:p.name, branch:p.earthlyBranch, body:p.isBodyPalace, stars:p.majorStars.map(s=>s.name)
    }))
    const chart={mode,times,gender:input.gender,pillars,ziweiPillars,warnings,sources,palaces,
      positions:positionsFor(palaces),lunar:a.lunarDate,element:a.fiveElementsClass}
    astrolabes.set(chart,{raw:a,mode,date:t.date,time:t.time,index:t.index})
    return chart
  }

  function comparePillars(charts, reference) {
    const raw = reference.replace(/\s/g,'')
    if (!raw) return null
    const ref = raw.match(/../g)
    if (raw.length !== 8 || !ref.every(p=>cycle.includes(p)))
      throw Error('参考八字需为四组有效的六十甲子干支')
    return charts.map(c=>c.pillars.flatMap((p,i)=>p===ref[i]?[]:[i]))
  }
  function relationName(day, other) {
    return {同我:'比劫',生我:'印',我生:'食伤',我克:'财',克我:'官杀'}[relationOf(day,other)]
  }
  function unique(list) { return [...new Set(list)] }
  function baziAnalyze(pillars, targetDate, options={}) {
    if (!Array.isArray(pillars) || pillars.length!==4 || !Array.from(pillars).every(p=>cycle.includes(p)))
      throw Error('四柱干支无效，无法进行八字校准')
    const stems=pillars.map(p=>p[0]), zhis=pillars.map(p=>p[1])
    const dayElement=stemElements[stems[2]]
    const score=Object.fromEntries(elements.map(e=>[e,0]))
    stems.forEach(s=>score[stemElements[s]]+=2)
    const hidden=zhis.map((branch,i)=>({position:'年月日时'[i],branch,stems:hiddenStems[branch].map((stem,j)=>({stem,element:stemElements[stem],weight:[3,2,1][j]||1}))}))
    hidden.forEach(row=>row.stems.forEach(item=>score[item.element]+=item.weight))
    score[dayElement]+=1
    const monthElement=branchElements[zhis[1]]
    const monthMain=hiddenStems[zhis[1]][0]
    const patternRelation=relationName(dayElement,stemElements[monthMain])
    const patternCandidates=hiddenStems[zhis[1]].map((stem,i)=>({stem,element:stemElements[stem],relation:relationName(dayElement,stemElements[stem]),
      name:relationName(dayElement,stemElements[stem])+'格',weight:[3,2,1][i]||1}))
    const pattern={name:patternRelation+'格',monthBranch:zhis[1],monthMain,relation:patternRelation,candidates:patternCandidates,
      note:'按月令藏干主气归类，兼气列为候选，不强行定格。'}
    const balance=balanceOf(score,dayElement)
    const {support,drain,strength,supportElements,drainElements}=balance
    const seasonalUseful={春:['金','火'],夏:['水','金'],秋:['火','木'],冬:['火','土']}[seasons[zhis[1]]]
    const seasonalAvoid={春:['木'],夏:['火'],秋:['金'],冬:['水']}[seasons[zhis[1]]]
    const structureDefaults={比劫:[controls[dayElement],generates[dayElement]],印:[controls[dayElement],generates[dayElement]],
      '食伤':[controls[dayElement]],财:[generates[dayElement],supportElements[1]],官杀:[generates[dayElement]]}
    const structureUseful=structureDefaults[patternRelation]
    const activeKey=options.school===undefined?'balance':options.school
    const schools={
      balance:{name:'扶抑法',useful:balance.useful,avoid:balance.avoid,note:'按软件计分比较扶助和泄耗克，平分不偏移。',active:activeKey==='balance'},
      seasonal:{name:'调候法',useful:unique(seasonalUseful),avoid:unique(seasonalAvoid),note:'按月令季节做寒暖燥湿的辅助判断。',active:activeKey==='seasonal'},
      structure:{name:'格局法',useful:unique(structureUseful),avoid:[],note:'按月令主气格局给出结构性辅助取向。',active:activeKey==='structure'}
    }
    if (typeof activeKey!=='string' || !Object.hasOwn(schools,activeKey)) throw Error('八字流派无效')
    const active=schools[activeKey]
    const useful=active.useful, avoid=active.avoid
    let day=null
    if (targetDate!=null) {
      const d=new Date(targetDate+'T00:00:00Z')
      if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==targetDate ||
          targetDate<'1901-01-01' || targetDate>'2100-12-31') throw Error('八字校准日期无效')
      const l=lunarAt({date:targetDate,hour:12,minute:0})
      const pillar=l.getDayInGanZhi()
      day={pillar,stem:pillar[0],branch:pillar[1],element:stemElements[pillar[0]]}
    }
    const dayAdjustment=day ? (useful.includes(day.element)?'喜用神得日气':avoid.includes(day.element)?'当日五行偏忌':'当日五行中性') : '未启用当日校准'
    return {version:'八字校准 v2.1 · 藏干与流派对照',pillars,dayElement,monthElement,score,hidden,hiddenStems:hidden,
      support,drain,strength,supportElements,drainElements,pattern,patternCandidates,schools,activeSchool:activeKey,useful,avoid,day,dayAdjustment,
      rule:'本次解读采用'+active.name+'。修正版取数仅用扶抑法，调候、格局和日气仅供解读。计分为软件自定。'}
  }
  return {birthTimes, chartFor, astroForChart, comparePillars, lunarAt, positionsFor, cycle, branches, baziAnalyze,
    stemElements, branchElements, elements, generates, controls}
})()
if (typeof module !== 'undefined') module.exports = FolkChart
