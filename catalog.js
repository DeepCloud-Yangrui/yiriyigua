'use strict'

// 只索引静态资料。定位和版本可离线读，外部核对地址见 docs/rules/sources.md。
const FolkCatalog = (() => {
  const sources=typeof module!=='undefined' && module.exports ? require('./sources') : FolkSources
  const byId=new Map(), byRule=new Map()
  const empty=Object.freeze([])
  const ancient='古籍原文公版 · 维基文库转录 CC BY-SA 4.0 · 释义自撰'
  const summary='自撰说明，未转载现代文献原文'
  const local='项目自撰，无古籍引文'
  const lunar='lunar-javascript 1.7.9', iztro='iztro 2.7.1'
  const codeLicense='MIT · 见 vendor/LICENSES.txt'
  const school='八字解读 v1'
  const original='classic-1', core='core-2.1', fusion='fusion-1'

  function add({id,kind,book,chapter,locator,title,version,license,usedAt,meaning,
    quote='',review='已核对',ruleIds=[id]}) {
    if (byId.has(id)) throw Error('重复的出处编号 '+id)
    const location=kind==='软件自定'?'软件约定 · '+version:[...new Set([book,chapter,locator])].join(' · ')
    const entry=Object.freeze({id,kind,book,chapter,locator,title,location,
      version,license,usedAt,meaning,quote,review,ruleIds:Object.freeze(ruleIds)})
    byId.set(id,entry)
    for (const rule of ruleIds) {
      if (!byRule.has(rule)) byRule.set(rule,[])
      byRule.get(rule).push(entry)
    }
  }
  function software(id,title,version,usedAt,meaning,ruleIds=[id]) {
    // 查单步也能返回版本总表，两个入口共用同一个条目。
    if ([original,core,fusion].includes(version) && id!==version) ruleIds=[...ruleIds,version]
    add({id,title,kind:'软件自定',book:'一日一卦',chapter:version,locator:title,version,
      usedAt,meaning,ruleIds,license:local,review:'软件约定'})
  }
  function library(id,title,version,locator,usedAt,meaning,ruleIds) {
    add({id,title,kind:'库值',book:version,chapter:version,locator,version,usedAt,
      meaning,ruleIds,license:codeLicense})
  }
  function classic(book,chapter,revision) {
    return (id,title,locator,usedAt,meaning,quote,ruleIds)=>add({id,title,kind:'典籍依据',
      book,chapter,locator,usedAt,meaning,quote,ruleIds,license:ancient,
      version:'维基文库转录本 · 修订 '+revision})
  }

  // 三个模块采用各自时钟，公历目标与出生时刻分开。
  software('context.date','测算日期入口','时间口径 v1','schedule.js#resolveTarget',
    '每日取北京时间当天，指定日期直接使用，下期从明天起查找候选日。日程只作提醒，入口名称不影响同一日期的推演。')
  software('context.time','北京时间与时辰编号','时间口径 v1','context.js#targetTime',
    '三种日期入口共用同一目标时刻，默认为午时。紫微早子为 0、晚子为 12，梅花均取子 1，避免把两种编号混用。')
  add({id:'chart.solar',kind:'计算依据',book:'NOAA',chapter:'General Solar Position Calculations',
    locator:'第 1 页 · 均时差与真太阳时',title:'出生地经度与均时差',version:'NOAA solareqns · 本地实现 v1',
    license:summary,usedAt:'chart.js#birthTimes',
    meaning:'可选修正量为均时差加东经相对 120 度的差值，每度四分钟。按平年或闰年的实际天数求近似均时差。'})
  software('chart.clocks','出生双时钟','时间口径 v1','chart.js#chartFor',
    '八字年、月按原始北京时间交节，日、时按所选钟面。紫微单独排盘，两个库的农历生日含闰月须一致，干支差异分列。')
  library(lunar,'农历、节令月与八字',lunar,'Solar.getLunar / getMonthZhiExact / getEightChar',
    'chart.js#lunarAt','起卦读农历年月日，卦气按交节取月支。四柱、流日和起运各从本地历法库取得。',
    ['meihua.time','meihua.season','bazi.natal','bazi.timeline','bazi.day-reference'])
  library(iztro,'紫微排盘与运限',iztro,'astro.bySolar / horoscope','chart.js#chartFor',
    '按正月初一换年，晚子沿用当日。闰月十五及以前按本月，十六起按次月。排盘与运限使用同一原盘。',
    ['ziwei.natal','ziwei.horoscope','ziwei.flights'])

  const vol1=classic('《梅花易数》','卷一 · 象数易理篇之一',13881655)
  const vol2=classic('《梅花易数》','卷二',1441921)
  vol1('elements.relation','五行生克','五行生克','elements.js#relationOf',
    '木火土金水依次相生，木土水火金依次相克。固定参照后，再分同我、生我、我生、我克、克我。')
  vol1('bazi.stems','干支五行','十天干、十二地支','bazi-facts.js#buildBazi',
    '天干按甲乙、丙丁、戊己、庚辛、壬癸分属木火土金水。地支寅卯木、巳午火、申酉金、亥子水，辰戌丑未土。')
  vol1('meihua.trigrams','八卦的次序与五行','周易卦数、八宫所属五行、八卦象例','meihua.js#deriveGua',
    '乾兑离震巽坎艮坤依次为一至八。乾兑金、离火、震巽木、坎水、艮坤土。由下向上排爻，只翻转动爻。')
  vol1('meihua.vol1','年月日时起卦','年月日时起例、卦以八除、爻以六除','meihua.js#castAt',
    '年支序数加农历月、日取八余为上卦。再加时支序数，分别取八余、六余定下卦与动爻。整除取八或六。',
    '年月日为上卦。',['meihua.time'])
  vol1('meihua.mutual','互卦起例','互卦起例','meihua.js#mutualOf',
    '自下而上取二三四爻作下互，三四五爻作上互。纯乾纯坤默认取变卦中间四爻，同时保留常规互卦对照。',
    '乾坤无互，互其变卦。')
  vol2('meihua.vol2','体用总诀','体用总诀','meihua.js#bodyRelations',
    '把静卦作为体，动卦作为用。本卦的用、两互和变后动卦分别与原体比较，保留生克方向。',
    '体卦为主，用卦为事',['meihua.body-use'])
  software('meihua.season','卦气与节令月支','梅花取象 v1','meihua.js#seasonOf',
    '寅卯木、巳午火、申酉金、亥子水、辰戌丑未土。分开比较时令与体、用，避免用起卦的农历月替代节令月。')
  software('meihua.calendar','时间起卦的换年与闰月','梅花取象 v1','meihua.js#castAt',
    '正月初一换年，闰月沿用同一月号。早子与晚子均用北京时间当天的农历日期。',['meihua.time'])
  software('meihua.numbers','两数起卦',fusion,'meihua.js#castAt',
    '两个 1 至 9999 的整数各取八余定上、下卦，和取六余定动爻。为单独观察报数的作用，不再加时支数。')
  for (const row of sources.lineEntries()) {
    const {id,name,title,quote,meaning}=row
    const checked=row.review==='已核对' && quote && row.version && row.license
    add({id,kind:checked?'典籍依据':'待核对',book:row.book||'《周易》',title:name+' · '+title,
      chapter:row.chapter||'经文',locator:row.locator||name+' · '+title,
      version:row.version||'维基文库转录本',license:row.license||(checked?ancient:local),
      quote:checked?quote:'',meaning:meaning||'仅核对卦名与爻位，爻辞待核。',
      review:checked?'已核对':'未收录',ruleIds:['meihua.line'],usedAt:'meihua.js#readMeihua'})
  }

  library('bazi.natal','八字本命与月令',lunar,'EightChar · setSect(2)','chart.js#chartFor',
    '从最终四柱取日干为日主，月支为月令。晚子日柱按当日，时柱也只读本库。')
  library('bazi.hidden','月令与藏干',lunar,'LunarUtil.ZHI_HIDE_GAN','bazi-facts.js#buildBazi',
    '按库内顺序分本、中、余气。申藏庚、壬、戊，丙日依次为偏财、七杀、食神。巳藏丙、庚、戊，旧计分另表。')
  software('bazi.cycle','阴阳与干支序数',school,'bazi-facts.js#polarity',
    '甲和子起阳，十干与十二支各自阴阳交替。旧版以六十甲子序号计柱，以子 1 至亥 12 计宫支，区分两种编号。')
  software('bazi.roots','透干和通根',school,'bazi-facts.js#buildBazi',
    '藏干与明干同字才记透干。同干根和同五行根分别列出所在柱，方便核对强弱判断。')
  add({id:'bazi.tenGod',kind:'流派约定',book:'八字命局与岁运',chapter:'日主与十神',locator:'日干五行与阴阳',
    title:'十神与日主',version:school+' · 对照 '+lunar,license:summary,usedAt:'bazi-facts.js#tenGod',
    meaning:'同我、生我、我生、我克、克我，阴阳相同时依次为比肩、偏印、食神、偏财、七杀，相异为劫财、正印、伤官、正财、正官。'})
  classic('《三命通会》','卷二',2292392)('bazi.relations.text','地支关系的典籍线索',
    '论支元六合、论支元三合、论六害、论三刑、论冲击','bazi-facts.js#relationsFor',
    '可对读子丑合、申子辰三合、寅巳申三刑等组合。半合条件、六破表和冲突的展示顺序另见软件规则。','',['bazi.relations'])
  software('bazi.relations','干支合会冲刑害破',school,'bazi-facts.js#relationsFor',
    '按柱位查五合、六合、三合、三会及冲刑害破，合会只记合而未化。三合缺一而有旺支记半合，自刑须不同柱，共用柱位的相反关系并列。')
  software('bazi.balance','令、地、势与本命扶抑',school,'bazi.js#strengthOf',
    '月支本气、其余三支根气、日干外三干各判断一次。偏弱喜生扶，偏旺喜泄耗克，平分或特殊格局待核。与修正版计分分开。',
    ['bazi.strength','bazi.balance','fusion-bazi','climate-choice','climate-refine','climate-need'])
  software('bazi.structure','格局候选',school,'bazi.js#patternOf',
    '由月令本气查透干、同干根和月支冲刑害破。条件不足时不定格，避免把候选当成喜忌。')
  software('bazi.bridge','明干通关路径',school,'bazi.js#bridgesOf',
    '只在相克明干之间找连续相生的五行，按五行对去重。缺少中间一环也不直接列喜。')
  const climates=sources.climateEntries()
  if (climates.length===120) {
    software('bazi.seasonal','调候条目如何使用','调候索引 v2','bazi.js#climateOf',
      '按出生日干和节令月支查原段。首用、并用和分条件取用分别标明。未列的五行保留未定。原融合版只对照，后续版本按各自的并列细分规则核对。')
  } else {
    add({id:'bazi.seasonal',kind:'待核对',book:'《穷通宝鉴》',chapter:'十干分论',locator:'日干与节令月组合',
      title:'调候资料不完整',version:school,license:local,usedAt:'bazi.js#climateOf',review:'未收录',
      meaning:'本次只载入 '+climates.length+' 种调候资料，请检查本地文件 climate.js。'})
  }
  for (const {id,title,chapter,locator,reason} of climates) {
    add({id,title:'调候 · '+title,kind:'典籍依据',book:'《穷通宝鉴》',chapter,locator,
      usedAt:'bazi.js#climateOf',license:ancient,meaning:reason,
      version:'维基文库简体 · 修订 2294674'+(id==='qtbj.乙丑'?' · 月题参校古籍典藏《十二月乙木》':''),
      quote:id==='qtbj.丙申'?'故仍用壬水，辅映光辉。':'',ruleIds:['bazi.seasonal','fusion-bazi','climate-choice','climate-refine','climate-need']})
  }
  library('bazi.yun','起运与大运干支',lunar,'EightChar.getYun / getStartSolar / getDaYun',
    'bazi-time.js#yunAt','从原始北京时间按性别取起运法一。首运用库的起始时刻，大运干支按序读取。',['bazi.timeline'])
  software('bazi.timeline','大运与逐层干支',school,'bazi-time.js#layersAt',
    '从首运起每十个公历年换运，含起点不含终点。大运到流时逐层加入，保留新柱涉及的关系，避免重复显示旧关系。')
  software('bazi.day-reference','流日对照',school,'bazi.js#readBaziAt',
    '流日天干只与本命扶抑对照。融合版另按同序规则细分，经典版与修正版不增加日气偏移。')

  library('ziwei.natal','本命十二宫与生年四化',iztro,'palaces / getMutagensByHeavenlyStem',
    'ziwei-natal.js#natalMutagens','按生年天干核对禄、权、科、忌四颗实星及落宫，包含辅星。庚年武曲化权。')
  library('ziwei.horoscope','运限叠盘与四化',iztro,'horoscope / getMutagensByHeavenlyStem',
    'ziwei.js#transformations','各层独立查本层天干。以甲日为例，廉贞化禄、破军化权、武曲化科、太阳化忌。保留本命星位和叠盘后的宫名。',['ziwei.horoscope','fusion-ziwei'])
  library('ziwei.flights','宫干飞化、自化与对宫',iztro,'mutagedPlaces / fliesTo / selfMutaged',
    'ziwei-flies.js#readFlights','以起宫天干查化星，以本命实星所在宫为终点，回到原宫为自化，相隔六支为对宫。只展示核准的落点。')
  const ziwei={kind:'流派约定',book:'紫微研习社',version:'项目紫微解读 v1 · 对照 '+iztro,license:summary}
  add({...ziwei,id:'ziwei.palaces',title:'三方四正与空宫',chapter:'宫位',locator:'三方四正',
    usedAt:'ziwei-natal.js#buildZiwei',ruleIds:['ziwei.palaces','fusion-ziwei'],
    meaning:'按地支相隔四、八位取三合，六位取对宫，连同本宫构成三方四正。空宫只借看对宫主星，星位不移动。'})
  add({...ziwei,id:'ziwei.major-star',title:'十四主星五行',chapter:'十四主星',locator:'各星资料表 · 五行',
    usedAt:'sources.js#starNature',ruleIds:['ziwei.major-star','fusion-ziwei','fusion-cross'],
    meaning:'按各星资料表查五行，如武曲属辛金。贪狼与巨门保留复合记法。未收录或多重记法均不借宫支代定。'})
  add({...ziwei,id:'ziwei.mutagens',title:'十干四化表',chapter:'四化',locator:'十天干四化表',
    usedAt:'ziwei.js#transformations',ruleIds:['ziwei.natal','ziwei.horoscope','ziwei.flights'],
    meaning:'本项目采用本地库默认四化表。生年、各运限和起宫分别取自己的天干，依禄权科忌的次序查星。'})

  // 三版的输入与位置公式分别列明，不能将某一版的修正套入另一版。
  software(original,'经典七步',original,'classic.js#deriveClassic',
    '保留历史演示。固定午时，以公历年月日整数加柱序、宫支序和卦数，除以本区余量，按余数选位，整除取末位。尾数只用于说明。')
  software(core,'修正版七步',core,'numbers.js#coreShifts',
    '在经典基础和上，用生体加 2，比和加 1，体克用不变，体生用减 1，用克体减 2。步骤卦五行喜加 1、忌减 1，偶数步再加动爻位减 1。')
  software('core-2.1.balance','修正版五行计分',core,'chart.js#baziAnalyze',
    '天干各计 2，藏干按旧表次序计 3、2、1，日主另计 1。生扶与泄耗克各计一次，平分不偏移。调候、格局和日气仅供对照。')
  software('core-2.1.compare','修正版流派对照',core,'chart.js#baziAnalyze',
    '旧调候按月支分四季，旧格局按月令本气归类，流日固定午时。保留这些对照便于重看旧例，七步只读计分扶抑。')
  const stepTerms=[
    '年柱、命宫、上卦','月柱、身宫、下卦','日柱、财帛宫、动爻',
    '时柱、紫微、变卦上卦','四柱、天府、变卦下卦','日时两柱、武曲、上卦与动爻','年月两柱、太阴、下卦与动爻'
  ]
  const images=['原体','原体','下互','上互','变卦上卦','变卦下卦','变卦上卦']
  for (const version of [original,core]) stepTerms.forEach((terms,i)=>{
    const step=i+1, id=version+'.step.'+step
    const title=(version===core?'修正版':'经典版')+' · 第'+step+'步'
    const change=version===core?'计入体用与'+images[i]+'五行的修正，'+
      (step%2?'本步无动爻偏移。':'另加动爻位减 1。'):'按基础和直接定位。'
    software(id,title,version,'classic.js#deriveSeven',
      '公历日期整数加'+terms+'的序数。'+change+'取出后只从'+(step<=5?'前':'后')+'区移除。')
  })

  software(fusion,'融合版七步',fusion,'replay.js#deriveFusion',
    '分别在前区 1 至 35 与后区 1 至 12 建池。每步重排余下候选。日期只通过卦象与岁运影响依据，任一术核心资料失效即停。')
  software('fusion-meihua','梅花意见的参照',fusion,'fusion-input.js#meihuaFor',
    '前区以原体为参照，后区依次看原用与变后动卦。候选生参照为支持，克参照为制约，其余中性，保留主客方向。')
  software('fusion-bazi','本命喜忌与其他流派',fusion,'fusion-input.js#baziFor',
    '只采纳启用的本命扶抑，喜为支持、忌为制约，未定单列。其他流派可保留不同意见，不重复计入。')
  software('fusion-ziwei','流日四化与候选五行',fusion,'fusion-input.js#ziweiFor',
    '取本命财帛宫与三方四正内的流日四化实星。五行相符时禄支持、忌制约，权科中性。缺少可配星曜时保留未知。')
  software('fusion-cross','跨术对照',fusion,'fusion-input.js#crossLinks',
    '日主对体、命宫主星对体用、流日干支对本命喜忌分别说明。它们引用已有事实，不重复投票。')
  software('fusion-resolve','同源合并与分歧',fusion,'fusion.js#resolveOpinions',
    '同源判断只取一次，每术最多一个方向。正反并见就保留冲突，缺依据与中性分列，避免用出现次数替代判断。')

  const numbers=classic('《钦定协纪辨方书》','四库全书本 · 卷一 · 本原一',787334)
  numbers('mapping-hetu','河图原数','河图','mapping.js#candidate',
    '1 和 6 属水，2 和 7 属火，3 和 8 属木，4 和 9 属金，5 和 10 属土。仅 1 至 10 直接查原表。','河圖一六為水居北')
  numbers('mapping-reference','洛书和先后天八卦','洛书、先天八卦次序、后天卦配洛书之数','mapping.js#referenceTables',
    '洛书上排四九二、中排三五七、下排八一六。先天卦序与后天配数各自查表，仅供对照，不叠加排序。')
  software('mapping-tail','十进制尾数扩展',fusion,'mapping.js#candidate',
    '为覆盖大于 10 的候选，只看个位，尾数零查十。11 与 1 同属水，前者由软件扩展得出。')
  software('mapping-stage','七步各自取象',fusion,'mapping.js#stepSpec',
    '第一步看体。第二步若用克体就仍看体，否则看用。三至五步看下互、上互、变后动卦。后区看原用、变后动卦。取象只改变第三列。')
  software('mapping-rank','候选排序',fusion,'mapping.js#rankPool',
    '类别依次为一致支持、单方支持、全部中性、存在冲突、仅有制约。再按主术的支持、中性、制约、未知排序，综合模式略过此项。随后同取象者优先。无冲突且与流日天干同五行时，喜前忌后。资料不足不可选。')
  software('mapping-offset','外应记录与偏移',fusion,'context.js#castingOptions',
    '外应文字仅作解读。单独启用的整数只在同序组内参与偏移。报数起卦禁用该项，避免重复用数。')
  software('fusion-step','同序组内定位',fusion,'replay.js#takeStep',
    '取最高可用组，按数值升序。以动爻位减一、区内步号减一及外应偏移之和除以组长，余数加一定位，避免越过更高等级。')

  software('fusion-1.1','融合版 1.1 · 首用细分','fusion-1.1','rule-versions.js#getRulePack',
    '原四列顺序不变。调候只能在并列组内细分一次，旧版按各自版本复算。')
  software('climate-choice','首用与扶抑同向','fusion-1.1','climate-choice.js#climatePreference',
    '核对出生日干与月支，只取单一明确的首用天干。并用、分用和分歧保留解读。',['climate-choice','fusion-1.1'])
  software('climate-refine','最高同序组内细分','fusion-1.1','climate-choice.js#refineTopGroup',
    '最高组全体无冲突、扶抑都支持且有多个五行，才在同组内保留优先五行。空组和全组命中均保持原组。',['climate-refine','fusion-1.1'])

  software('fusion-1.2','融合版 1.2 · 核对原局','fusion-1.2','rule-versions.js#getRulePack',
    '依次核实月内分支、逐干透藏及替代，再检查扶抑。未定、已有、受制和部分具备均不额外优先。')
  software('climate-conditions','调候分支','fusion-1.2','climate-rules.js#ruleFor',
    '按日干、节令月支核对原段。命中条件才取相应干组，未核实的分支不猜测。',['climate-conditions','fusion-1.2'])
  software('climate-need','原局是否待补','fusion-1.2','climate-need.js#assessClimate',
    '共同条件逐干核实。要求已有或明确待补，且全部得到扶抑支持。多个待补五行必须同在原组。',['climate-need','fusion-1.2'])

  software('fusion-2.0','融合版 2.0 · 八字统一裁决','fusion-2.0','rule-versions.js#getRulePack',
    '扶抑决定对外方向。内部最多保留一组优先五行，每步仅在四列完全相同的最高组判断一次。')
  software('bazi-verdict','八字一次判断','fusion-2.0','bazi-verdict.js#resolveBazi',
    '内部保留分歧，格局与岁运只能限制优先。调候已满足且条件完整时才核对通关。',['bazi-verdict','fusion-2.0'])
  software('bazi-structure','共同条件的根气限制','fusion-2.0','bazi.js#structureEvidence',
    '只看必要项实际依赖的月支唯一根。已成立的冲刑害破影响该根且没有独立支持时，暂停整组优先。',['bazi-structure','fusion-2.0'])
  software('bazi-bridge','明干之间的通关路径','fusion-2.0','bazi.js#bridgeEvidence',
    '由相克的明干取相生中介。已有中介不再优先，缺项须唯一且扶抑支持。',['bazi-bridge','fusion-2.0'])
  software('bazi-response','同干响应与暂停','fusion-2.0','bazi-time.js#timeResponse',
    '流月与可定位的大运或流年同现待补天干时暂停优先。流日保留原列，流时仅解读。',['bazi-response','fusion-2.0'])

  software('fusion-2.1','融合版 2.1 · 调候复核','fusion-2.1','rule-versions.js#getRulePack',
    '手动选择的复核版。保留扶抑方向与最高同序组限制。')
  software('climate-conditions-2','调候专段与待核项','fusion-2.1','climate-need-v2.js#assessClimateV2',
    '本命核对原段与补段。明暗、通根和专段候补分开，争议影响取序时停止额外优先。',['climate-conditions-2','fusion-2.1'])
  software('climate-predicates','调候条件的成立与排除','fusion-2.1','climate-predicates.js#evaluatePredicate',
    '条件按成立、不成立和未能判断记录。齐支不直接认作成化。',['climate-predicates','fusion-2.1'])

  for (const entries of byRule.values()) Object.freeze(entries)
  const all=Object.freeze([...byId.values()])
  const count=review=>all.filter(entry=>entry.review===review).length
  const totals=Object.freeze({total:all.length,reviewed:count('已核对'),software:count('软件约定'),
    missing:count('未收录'),rules:byRule.size})
  return {
    lookupSource:id=>byId.get(id)??null,
    forRule:rule=>byRule.get(rule)??empty,
    listSources:()=>all,
    stats:()=>totals
  }
})()
if (typeof module!=='undefined') module.exports=FolkCatalog
