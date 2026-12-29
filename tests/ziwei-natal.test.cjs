const test = require('node:test')
const assert = require('node:assert/strict')
const {makeContext} = require('../context')
const {astroForChart, positionsFor} = require('../chart')
const {buildZiwei, astroFor, validateBirth} = require('../ziwei-natal')
const sample = {date:'2000-08-16',time:'04:00',gender:'女'}
const context = (patch={}) => makeContext({...sample,...patch},'2025-11-01',{},Date.UTC(2026,0,1))

test('样例 A 财帛三方四正，三个入口按地支关联同一组宫位',()=>{
  const ctx=context(), original=structuredClone(ctx.chart)
  const natal=buildZiwei(ctx.chart,ctx)
  assert.deepEqual(ctx.chart,original)
  assert.deepEqual(positionsFor(ctx.chart.palaces),['午','戌','寅','午','戌','寅','亥'])
  assert.equal(natal.chart,ctx.chart)
  assert.deepEqual([natal.source,natal.bodyBranch,natal.element,natal.yearStem],['iztro 2.7.1','戌','木三局','庚'])
  const {palaces,views}=natal
  assert.equal(palaces.map(p=>p.branch).join(''),'寅卯辰巳午未申酉戌亥子丑')
  const names = view => [view.target,view.opposite,...view.trine].map(p=>p.name+p.branch)
  assert.deepEqual(names(views.wealth),['财帛寅','福德申','命宫午','官禄戌'])
  assert.deepEqual(names(views.natal),['命宫午','迁移子','官禄戌','财帛寅'])
  assert.deepEqual(names(views.travel),['迁移子','命宫午','夫妻辰','福德申'])
  assert.equal(views.wealth.trine[0],views.natal.target)
  assert.equal(views.travel.opposite,views.natal.target)
  assert.equal(views.wealth.trine[1],palaces.find(p=>p.isBody))
  const group=astroFor(natal).surroundedPalaces('财帛')
  assert.deepEqual([group.target,group.opposite,group.career,group.wealth].map(p=>p.earthlyBranch),['寅','申','午','戌'])
})

test('多星同宫，按星名保留亮度、宫干、原宫及生年四化',()=>{
  const ctx=context(), {palaces,views}=buildZiwei(ctx.chart,ctx)
  const wealth=views.wealth.target
  assert.equal(wealth.stem,'戊')
  assert.deepEqual(wealth.major.map(s=>[s.name,s.brightness,s.mutagen,s.branch]),[
    ['武曲','得','权','寅'],['天相','庙','','寅']
  ])
  assert.deepEqual(wealth.minor.map(s=>[s.name,s.brightness,s.mutagen]),[['天马','','']])
  const stars=palaces.flatMap(p=>[...p.major,...p.minor])
  assert.equal(new Set(stars.map(s=>s.factId)).size,28)
  assert.equal(new Set(palaces.map(p=>p.factId)).size,12)
  assert.deepEqual(stars.filter(s=>s.mutagen).map(s=>s.name+s.mutagen),['武曲权','太阳禄','太阴科','天同忌'])
  const next=context({date:'2001-08-16'})
  const minor=buildZiwei(next.chart,next).palaces.flatMap(p=>p.minor).filter(s=>s.mutagen)
  assert.deepEqual(minor.map(s=>s.name+s.mutagen),['文曲科','文昌忌'])
})

test('空宫与借星分开，对宫借星不计入本宫，引用仍指向原星',()=>{
  const ctx=context(), {palaces}=buildZiwei(ctx.chart,ctx)
  const empty=palaces.filter(p=>!p.major.length)
  assert.deepEqual(empty.map(p=>p.name),['父母','田宅'])
  const parents=empty[0],health=palaces.find(p=>p.name==='疾厄')
  assert.deepEqual(parents.minor.map(s=>s.name),['天钺','陀罗'])
  assert.deepEqual(parents.borrowed.map(s=>[s.name,s.branch]),[['天同','丑'],['巨门','丑']])
  assert.equal(parents.borrowed[0],health.major[0])
  assert.deepEqual(health.borrowed,[])
  assert.equal(palaces.flatMap(p=>p.major).length,14)
  assert.equal(new Set(palaces.flatMap(p=>[...p.major,...p.borrowed])).size,14)
})

test('命身同宫只标记一次，换日复用原始本命，普通数据仍可复制',()=>{
  const ctx=context({time:'12:00'}), natal=buildZiwei(ctx.chart,ctx)
  assert.equal(natal.bodyBranch,'寅')
  assert.equal(natal.palaces.filter(p=>p.isBody).length,1)
  assert.equal(natal.palaces.find(p=>p.isBody),natal.views.natal.target)
  assert.deepEqual(structuredClone(natal),natal)
  const next=makeContext(ctx.chart,'2025-11-30')
  assert.equal(astroFor(natal),astroForChart(ctx.chart))
  assert.equal(astroFor(buildZiwei(ctx.chart,next)),astroFor(natal))
})

test('跨日按真太阳时确定紫微生日，春节前紫微仍沿用上个年干',()=>{
  const ctx=context({time:'00:25',longitude:105,mode:'solar'})
  const raw=astroFor(buildZiwei(ctx.chart,ctx))
  assert.deepEqual([raw.solarDate,raw.time,raw.gender],['2000-08-15','晚子时','女'])
  const eve=context({date:'2024-02-09'})
  assert.equal(eve.chart.pillars[0],'甲辰')
  assert.equal(buildZiwei(eve.chart,eve).yearStem,'癸')
})

test('错配命盘、性别、时辰或口径时停止，复制的旧数据不能静默重排',()=>{
  const ctx=context()
  for(const patch of [{chart:context({gender:'男'}).chart},{gender:'男'},{mode:'solar'},
    {selected:{...ctx.selected,index:12}},{selected:{...ctx.selected,date:'2000-08-15'}}])
    assert.throws(()=>buildZiwei(ctx.chart,{...ctx,...patch}),/出生|命盘|口径/)
  const copied=structuredClone(ctx)
  assert.throws(()=>buildZiwei(copied.chart,copied),/排盘|命盘/)
})

test('十二宫或十四主星缺失、重复，以及总数齐全但归属错位均停止',()=>{
  for(const corrupt of [
    p=>p.pop(), p=>{p[1].name=p[0].name}, p=>{p[1].branch=p[0].branch},
    p=>p[0].stars.pop(), p=>{p[0].stars[0]=p[0].stars[1]},
    p=>{[p[0].stars[1],p[1].stars[1]]=[p[1].stars[1],p[0].stars[1]]}
  ]) {
    const ctx=context()
    corrupt(ctx.chart.palaces)
    assert.throws(()=>buildZiwei(ctx.chart,ctx),/十二宫|主星|宫位/)
  }
})

test('按星名和地支核对旧结构，不把遍历顺序当成宫位或星曜归属',()=>{
  const ctx=context()
  ctx.chart.palaces.reverse()
  ctx.chart.palaces.find(p=>p.branch==='寅').stars.reverse()
  assert.equal(buildZiwei(ctx.chart,ctx).views.wealth.target.major.find(s=>s.name==='武曲').brightness,'得')
})

test('核对原始出生和所选钟面，换日可复用同盘，拒绝错配资料',()=>{
  const ctx=context({time:'00:25',longitude:105,mode:'solar'})
  const next=makeContext(ctx.chart,'2025-11-30')
  assert.equal(validateBirth(ctx.chart,next),astroForChart(ctx.chart))
  for(const patch of [{birth:{...ctx.birth,date:'2000-08-15'}},{birth:{...ctx.birth,time:'00:26:00'}},
    {selected:{...ctx.selected,hour:12}},{selected:{...ctx.selected,minute:1}}])
    assert.throws(()=>validateBirth(ctx.chart,{...ctx,...patch}),/出生|口径/)
})

test('原盘下标、地支顺序及主星归属异常时禁止按下标叠盘',()=>{
  for(const corrupt of [
    p=>{p[1].index=0},p=>{p[0].index=1.5},p=>p.reverse(),
    p=>{[p[0],p[1]]=[p[1],p[0]]; p[0].index=0; p[1].index=1},
    p=>{p[0].majorStars[0].name='天相'},p=>p[0].majorStars.pop(),
    p=>{p[0].earthlyBranch=p[1].earthlyBranch},p=>p.pop()
  ]) {
    const ctx=context()
    corrupt(astroForChart(ctx.chart).palaces)
    assert.throws(()=>buildZiwei(ctx.chart,ctx),/十二宫|宫位|主星/)
  }
})

test('本命四化按禄权科忌排序，取实星落宫，文曲文昌也可承接四化',()=>{
  const a=context(), {mutagens}=buildZiwei(a.chart,a)
  assert.deepEqual(mutagens,[
    {type:'禄',stem:'庚',star:'太阳',index:1,branch:'卯',natalName:'子女',name:'子女'},
    {type:'权',stem:'庚',star:'武曲',index:0,branch:'寅',natalName:'财帛',name:'财帛'},
    {type:'科',stem:'庚',star:'太阴',index:9,branch:'亥',natalName:'仆役',name:'仆役'},
    {type:'忌',stem:'庚',star:'天同',index:11,branch:'丑',natalName:'疾厄',name:'疾厄'}
  ])
  const b=context({date:'2001-08-16'})
  assert.deepEqual(buildZiwei(b.chart,b).mutagens.map(m=>m.star+m.type+m.branch),
    ['巨门禄巳','太阳权亥','文曲科午','文昌忌申'])
})

test('本命四化缺失、额外标化、禄权互换或辅星重名时拒绝误报',()=>{
  for (const corrupt of [
    p=>{p[0].majorStars[0].mutagen=''},
    p=>{p[0].majorStars[1].mutagen='权'},
    p=>{p[0].majorStars[0].mutagen='禄'; p[1].majorStars[0].mutagen='权'},
    p=>{p[0].minorStars[0].name='武曲'}
  ]) {
    const ctx=context()
    corrupt(astroForChart(ctx.chart).palaces)
    assert.throws(()=>buildZiwei(ctx.chart,ctx),/本命四化|星曜/)
  }
})
