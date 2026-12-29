'use strict'

;(() => {
  const $ = id => document.getElementById(id)
  const form = $('profile')
  const slot = $('content')
  const modal = $('dialog')
  const pad = n => String(n).padStart(2,'0')
  const modeName = mode => mode==='solar' ? '真太阳时' : '北京时间'
  const columnNames = ['年柱','月柱','日柱','时柱']
  const {chartFor,comparePillars} = FolkChart
  const {derive,trigrams} = FolkNumbers
  const {dayStatus,calendar,resolveTarget} = FolkSchedule
  const book = FolkProfiles.open()
  const editor = $('saveDialog')
  let selected = null
  const heading = (title,aside='') => '<div class="heading"><h2>'+title+'</h2>'+aside+'</div>'
  const demoBtn = '<button class="link" id="demo">查看历史示例 ↗</button>'
  const dateInput=$('targetDate')
  const timeInput=$('readingTime')
  const labels={daily:'每日测算',custom:'指定日期',next:'下期测算'}
  const simulation=FolkSimulationView
  const {defaultVersion,isFusion}=FolkContext
  let policy='combined'
  let today, target, clock, gua, personal, dateMode='daily', version=defaultVersion

  function openDialog(title,html) {
    $('dialogTitle').textContent=title
    $('dialogBody').innerHTML=html
    if(!modal.open) modal.showModal()
    modal.scrollTop=0
  }
  modal.querySelector('.close').onclick=()=>modal.close()
  function clearDialog(){
    $('dialogBody').replaceChildren()
    $('dialogTitle').textContent=''
  }
  modal.addEventListener('close',()=>{if(!modal.open)clearDialog()})
  $('sourceBtn').onclick=()=>FolkReaderView.library(openDialog)
  function symbol(lines,line) {
    return '<span class="hex" aria-hidden="true">'+lines.map((v,i)=>
      '<i class="'+(v?'yang':'yin')+(line===i+1?' moving':'')+'"></i>').join('')+'</span>'
  }
  function dayText(day) {
    return {off:'非例行开奖日',manual:'常规开奖日 · 待核对',closed:'公告休市',conflict:'日程冲突',
      open:day.issue?'公告期号 '+day.issue:'公告开奖日'}[day.status]
  }
  function showTarget() {
    const {date,weekday}=target
    $('scheduleNote').textContent='日程核对至 '+calendar.checked+(target.expired?' · 期次表已过期':' · 请以最新公告为准')
    $('today').innerHTML=`
      <div class="today-date">${date.replaceAll('-',' / ')}　周${'日一二三四五六'[weekday]}<span class="sep"></span>${gua.lunar}</div>
      <div class="gua">${symbol(gua.bits,gua.line)}${gua.name}
        <span class="change">变</span>${symbol(gua.after)}${gua.changed}</div>
      <div class="day-status"><span>${dayText(target)}</span>${clock.time} ${gua.hourBranch}时 · ${'一二三四五六'[gua.line-1]}爻动</div>`
  }
  function castText(g) {
    if(g.casting==='numbers') return simulation.formula(g)
    return `<p>${g.lunar}，取北京时间${g.time}。年支${g.yearBranch}取 ${g.yearNumber}，农历月取 ${g.month}，日取 ${g.day}，相加得 ${g.sum}。${g.hourBranch}时取 ${g.hourNumber}。</p>
      <p>上卦　${g.sum} 除以 8，取 ${g.upper}（${trigrams[g.upper-1]}）<br>
      下卦　${g.total} 除以 8，取 ${g.lower}（${trigrams[g.lower-1]}）<br>
      动爻　${g.total} 除以 6，取 ${g.line}</p>
      <p>以上取余数，整除时取除数。${g.name}自下往上第 ${g.line} 爻阴阳翻转，得到${g.changed}。</p>
      <p>动爻在${g.line<=3?'下卦':'上卦'}，体卦取${trigrams[g.body-1]}，用卦取${trigrams[g.use-1]}。本次体用关系为${g.relation}。互卦为${g.mutual.name}。</p>`
  }
  $('castBtn').onclick=()=>{
    if (checkDay() || !target) return
    try {
      const detail=FolkMeihuaView.detail(gua,clock,symbol,castText(gua))
      openDialog(target.date+' '+clock.time+' · 梅花取象',detail)
      FolkMeihuaView.bind()
    } catch(e){ error(e.message) }
  }
  $('helpBtn').onclick=()=>openDialog('使用说明',`
    <h3>1　出生资料</h3>
    <p>填写东八区公历出生时间，夏令时关闭。真太阳时使用出生地东经度数，例如东经 105°30′ 填 105.5。勿填写现居地经度。没有经度时可选择北京时间。公历生日支持 1901 年起。</p>
    <h3>2　核对本命盘</h3>
    <p>八字用立春和节令分年、月，紫微用正月初一分年，闰月十六起按次月排盘。晚子时日柱归当日。可填已有八字，用于对照两种排盘口径。修改资料需重新排盘。</p>
    <p>点「查看本互变与爻辞」可单独读卦。点「排本命盘」后，再从「八字与岁运」查看四柱、不同流派的分歧和交运时刻，从「紫微叠盘」按星曜查看各层四化。核盘后即可查看。切换解读标签不改变模拟结果。</p>
    <p>周易收录六十四卦的三百八十四个爻位。调候收录 120 种日干与节令月支组合，分段和附带条件可在「典籍与规则」中查看。出生前只看本命。未起运或超出大限范围时，仍可查看其他可用时间层。</p>
    <h3>3　选择测算日期</h3>
    <p>每日测算用北京时间今天，指定日期可选 1901 至 2100 年的公历日期。下期测算从明天起查找下一个候选日，跳过已知休市和日程冲突。默认取北京时间 12:00。当天点「取此刻」会固定当前时分。经典版和修正版仅在午时模拟。融合版支持指定时刻，也可以报两个 1 至 9999 的整数起卦。</p>
    <p>周一、三、六为常规开奖日。日程只作提醒，非开奖日和休市日也能模拟。离线日程核对至 ${calendar.checked}，无法自动同步临时调整，也无法判断是否已开奖。实际安排请以官方公告为准。</p>
    <p>历史示例固定用经典版。个人排盘默认用融合版 2.1（综合）。在「模拟规则」中可改选融合版 2.0、1.2、1.1、原融合版、修正版或经典版。经典版按七步基础和定位，修正版再计体用、各步卦的五行与动爻偏移。点击号码可复算。取数映射是软件约定。</p>
    <p>融合版先按三术意见分组，再比主术、当步取象和流日。外应默认只作记录，勾选偏移后只改变最高同序组内的位置。报数起卦时不再使用外应偏移。换人、锁定或离开会清除观察原文。</p>
    <p>手动选「融合版 1.1」时，调候首用只在四项并列、全组扶抑支持且无冲突时细分不同五行。核盘只显示本命关系，生成后点号码查看该步原组与最终组。切回「融合版 · fusion-1」可用同样的输入重新推演。</p>
    <p>选「融合版 1.2」时，展开「调候条件」可查原条、节令分段、每个天干透出或藏在何处，以及能否替代。只让核实为待补的五行进入并列组比较。已有、部分具备、受制或条件不明时保留原组。</p>
    <p>默认的「融合版 2.1」会复核调候。展开调候说明可查看补读段落、核对条件与待核原因。要复现上一版的结果，手动选「融合版 2.0」后重新生成。</p>
    <p>融合版 2.1 和 2.0 都可以展开「八字裁决」查看通关路径、格局限制和各层岁运。调候已满足时才核对通关。流月与大运或流年同见待补天干时，本期暂停额外优先。八字对每个五行只给一个方向。</p>
    <p>在「看依据与出处」中展开解释，点击所引条目核对来源。顶部「典籍与规则」支持按卦爻、关键词和规则编号检索。全部解读在本地生成，关闭模拟也可以查看。</p>
    <h3>4　常用档案</h3>
    <p>填写资料后点「保存档案」，取一个昵称。首次保存时，为所有档案设置同一个密码。旧版用户点「加密已有档案」即可，无需重新录入。请妥善保管密码，忘记后无法找回。</p>
    <p>再次打开时点「解锁档案」，输入密码，再点昵称即可填入。点「＋ 新增」录入另一人。修改资料后点「更新档案」才会保存。点「锁定」会隐藏昵称并清空本次输入和结果。清空表单不会删除已存档案，选中昵称后可单独删除。</p>
    <p>昵称和出生资料加密保存在本机浏览器。请使用同一浏览器和用户配置打开原文件。清除网站数据、移动文件或退出隐私窗口可能使档案无法使用。未保存的表单、命盘和号码会在关闭或刷新时清除。</p>`)

  function timing(t) {
    const near=t.near?' · 临近'+t.near.join('／')+'时分界，请核对出生时间和经度':''
    return t.date+' '+t.time+' · '+t.branch+'时'+near
  }
  function chartDetails(c) {
    const {times:t}=c
    const minutes=n=>(n>=0?'+':'−')+Math.abs(n).toFixed(2)+' 分钟'
    return `<p>北京时间　${timing(t.clock)}</p>`+
      (t.solar?`<p>经度修正 ${minutes(t.correction)}　均时差 ${minutes(t.equation)}<br>真太阳时　约 ${timing(t.solar)}</p>`:'')+
      `<p>采用${modeName(c.mode)} · ${c.lunar} · ${c.element}<br>${c.pillars.join('　')}</p>
      <div class="palaces">${c.palaces.map(p=>`<div class="${p.body?'body-palace':''}">
        <b>${p.name}${p.name.endsWith('宫')?'':'宫'} · ${p.branch}${p.body?'（身）':''}</b>
        <span>${p.stars.join('、')||'无主星'}</span></div>`).join('')}</div>`
  }
  function showChart(c) { openDialog('本命十二宫',chartDetails(c)) }
  function error(message='') {
    $('error').textContent=message
    $('error').hidden=!message
  }
  function renderEmpty() {
    if (!gua) {
      slot.textContent=target?'请填写出生资料，仍可查看八字和紫微。':'请先选择有效的测算日期。'
      return
    }
    slot.innerHTML=heading('我的推演',demoBtn)+`
      <div class="empty">${symbol(gua.bits,gua.line)}<h3>等待排盘</h3>
        <p>填写出生资料后，可核对四柱与本命十二宫。</p></div>`
    $('demo').onclick=showDemo
  }
  function invalidate() {
    personal=null
    if (modal.open) modal.close()
    if (editor.open) editor.close()
    clearDialog()
    error()
    $('optional').textContent=form.elements.mode.value==='clock'?'选填':''
    renderEmpty()
  }
  function clearPersonal() {
    form.reset()
    policy='combined'
    version=defaultVersion
    simulation.reset()
    selected=null
    $('nameForm').reset()
    invalidate()
    if(today) updateTarget()
    refreshProfiles()
  }

  function fields() {
    return {date:$('birth').value,time:$('clock').value,gender:form.elements.gender.value,
      longitude:$('longitude').value.trim(),mode:form.elements.mode.value,reference:$('reference').value.trim()}
  }
  function profileNote(message='',warn=false) {
    $('profileStatus').textContent=message
    $('profileStatus').classList.toggle('warn',warn)
  }
  function refreshProfiles(message='') {
    const list=$('profileList')
    list.replaceChildren()
    $('profileBar').hidden=true
    $('vaultBar').hidden=true
    $('saveProfile').textContent=selected?'更新档案':'保存档案'
    $('deleteProfile').hidden=!selected
    try {
      const state=book.status()
      const rows=state==='open'?book.list():[]
      $('saveProfile').disabled=state==='legacy'||state==='locked'
      if (state!=='empty') {
        const [label,action]={
          legacy:['旧档案仍为明文','加密已有档案'],
          locked:['常用档案已锁定','解锁档案'],
          open:['档案已解锁','锁定']
        }[state]
        $('vaultStatus').textContent=label
        $('vaultAction').textContent=action
        $('vaultBar').classList.toggle('legacy',state==='legacy')
        $('vaultBar').hidden=false
      }
      $('profileBar').hidden=!rows.length
      for (const row of rows) {
        const button=document.createElement('button')
        button.type='button'
        button.textContent=row.name
        button.setAttribute('aria-pressed',String(row.name===selected?.name))
        button.onclick=()=>fillProfile(row)
        list.append(button)
      }
      profileNote(message)
    } catch(e) {
      $('saveProfile').disabled=true
      profileNote(e.message,true)
    }
  }
  function canSwitch() {
    const current=fields()
    const dirty=selected ? Object.keys(current).some(k=>current[k]!==selected[k])
      : current.date || current.time || current.longitude || current.reference
    return !dirty || window.confirm('表单有未保存的资料。要放弃这些修改吗？')
  }
  function fillProfile(row) {
    if (!canSwitch()) return
    simulation.reset()
    policy='combined'
    version=defaultVersion
    selected=row
    $('birth').value=row.date
    $('clock').value=row.time
    $('longitude').value=row.longitude
    $('reference').value=row.reference
    form.elements.gender.value=row.gender
    form.elements.mode.value=row.mode
    // Programmatic assignments do not dispatch input events.
    invalidate()
    if(today) updateTarget()
    refreshProfiles()
  }
  $('newProfile').onclick=()=>{
    if (!canSwitch()) return
    clearPersonal()
    if (!$('saveProfile').disabled) profileNote('填写资料后，点「保存档案」添加新成员。')
    $('birth').focus()
  }
  const password=$('passphrase')
  const repeat=$('repeatPassphrase')
  const nickname=$('profileName')
  let busy=false
  let request=null
  function lockProfiles(external=false) {
    request=null
    book.lock()
    if(external && !selected) {
      // A different tab's save must not erase an unrelated manual entry.
      if (editor.open) editor.close()
      $('nameForm').reset()
      refreshProfiles('其他页面修改了档案，请重新核对。')
    } else {
      clearPersonal()
      if(external) profileNote('其他页面修改了档案，已清空本次填入的资料。')
    }
  }
  function edit(state) {
    const save=state==='open'||state==='empty'
    const setup=state==='empty'||state==='legacy'
    const title=save?(selected?'更新档案':'保存档案'):(setup?'加密已有档案':'解锁档案')
    const action=save?(selected?'确认更新':(setup?'加密并保存':'确认保存')):(setup?'确认加密':'解锁')
    request={state,setup,action}
    $('saveTitle').textContent=title
    $('confirmSave').textContent=action
    $('nameForm').reset()
    $('nameLine').hidden=nickname.disabled=!save
    $('passwordLine').hidden=password.disabled=state==='open'
    $('repeatLine').hidden=repeat.disabled=!setup
    nickname.value=save?(selected?.name||''):''
    password.autocomplete=setup?'new-password':'off'
    password.placeholder=setup?'至少 12 个字符':'输入档案密码'
    $('privacyHint').textContent=setup?
      (save?'昵称和出生资料仅保存在此浏览器。':'确认后会一次加密全部旧档案，无需重新录入。')+
        '所有档案共用一个密码，请妥善保管。忘记密码将无法恢复档案。':
      save?'昵称和出生资料将加密保存在此浏览器。':'本次解锁后可点昵称填入。刷新、关闭页面或点「锁定」会重新上锁。'
    $('saveError').hidden=true
    editor.showModal()
    const first=save?nickname:password
    first.focus()
    first.select()
  }
  $('vaultAction').onclick=()=>{
    try {
      const state=book.status()
      if (state==='open') {
        if (canSwitch()) lockProfiles()
      } else if (state==='locked'||state==='legacy') edit(state)
      else refreshProfiles()
    } catch(e) { profileNote(e.message,true) }
  }
  $('saveProfile').onclick=()=>{
    error()
    try {
      const state=book.status()
      if (state==='locked'||state==='legacy') return refreshProfiles()
      FolkProfiles.validate({...fields(),name:selected?.name||'新档案'})
      edit(state)
    } catch(e) { error(e.message) }
  }
  $('cancelSave').onclick=()=>editor.close()
  editor.addEventListener('cancel',e=>{ if(busy) e.preventDefault() })
  editor.addEventListener('close',()=>{
    if(editor.open) return
    $('nameForm').reset()
    request=null
  })
  $('nameForm').onsubmit=async e=>{
    e.preventDefault()
    if (busy || !request) return
    const pending=request
    const {state,setup,action}=pending
    const updating=!!selected
    busy=$('confirmSave').disabled=$('cancelSave').disabled=true
    $('confirmSave').textContent='处理中…'
    $('saveError').hidden=true
    try {
      if (setup && password.value!==repeat.value) throw Error('两次密码不一致，请重新输入。')
      if (state!==book.status()) throw Error('档案已变化，请关闭弹窗后重试。')
      let message
      if (state==='locked') {
        await book.unlock(password.value)
        message='已解锁，点昵称即可填入。'
      } else if (state==='legacy') {
        await book.migrate(password.value)
        message='已有档案已全部加密，点昵称即可填入。'
      } else {
        const row=await book.save({...fields(),name:nickname.value},selected,password.value)
        if(request===pending) selected=row
        message=updating?'档案已更新。':'档案已加密保存，下次解锁后点昵称即可填入。'
      }
      if (request!==pending) return
      editor.close()
      refreshProfiles(message)
    } catch(err) {
      if (request!==pending) return
      $('saveError').textContent=err.message
      $('saveError').hidden=false
      if(!password.disabled) password.focus()
    } finally {
      password.value=repeat.value=''
      busy=$('confirmSave').disabled=$('cancelSave').disabled=false
      $('confirmSave').textContent=action
    }
  }
  $('deleteProfile').onclick=async ()=>{
    if (!selected || !window.confirm('确定删除「'+selected.name+'」并清空当前表单吗？删除后无法恢复。')) return
    $('deleteProfile').disabled=true
    try {
      await book.remove(selected)
      clearPersonal()
      profileNote(book.status()==='empty'?'已删除最后一份档案。下次保存时请重新设置密码。':'已删除这份档案。')
    } catch(e) { profileNote(e.message,true) }
    finally { $('deleteProfile').disabled=false }
  }
  window.addEventListener('storage',e=>{
    if (e.key!==null && e.key!==FolkProfiles.key) return
    lockProfiles(true)
  })
  function markEdited() {
    if (!$('saveProfile').disabled)
      profileNote(selected?'修改只对本次生效，点「更新档案」可保存。':'')
  }
  function upgradeReady(id) {
    return typeof FolkRuleVersions!=='undefined' && FolkRuleVersions.available(id) &&
      typeof FolkReading!=='undefined' && typeof FolkReaderView!=='undefined'
  }
  function contextFor(chart,includeExternal=true) {
    // 默认版文件不完整时仍允许查阅基础资料。生成时必须使用用户选定的版本。
    const selectedVersion=!includeExternal && version===defaultVersion && !upgradeReady(version)
      ?'fusion-1':version
    const options=simulation.options(selectedVersion,policy)
    if(!includeExternal) delete options.external
    return FolkContext.makeContext(chart,target,{version:selectedVersion,dateMode,time:clock.time,...options})
  }
  simulation.bind(report=>{
    if (checkDay()) return
    if(report && !isFusion(version)) version=defaultVersion
    updateTarget()
  })
  function updateTarget() {
    simulation.sync(isFusion(version))
    target=null
    gua=null
    clock=null
    $('captureTime').disabled=true
    $('castBtn').disabled=true
    if (modal.open) modal.close()
    clearDialog()
    dateInput.hidden=dateMode!=='custom'
    $('dateHint').textContent={
      daily:'按北京时间今天测算，非开奖日也可使用',
      custom:'按所选公历日期测算，出生日期不变',
      next:'从明天起查找下个候选日，实际安排请核对公告'
    }[dateMode]
    try {
      const day=resolveTarget(today,dateMode,dateInput.value)
      $('captureTime').disabled=day.date!==today.date
      clock=FolkContext.targetTime(day.date,timeInput.value)
      if (typeof FolkMeihua==='undefined') {
        target=day
        $('today').textContent=day.date+' · 梅花模块未载入，模拟不可用。仍可排盘查看其余依据。'
        $('scheduleNote').textContent=dayText(day)
      } else {
        const {casting,report}=simulation.options(version,policy)
        clock={...clock,version,casting:casting||'time',report}
        gua=FolkMeihua.castContext(clock)
        target=day
        showTarget()
        $('castBtn').disabled=false
      }
    } catch(e) {
      $('today').textContent=!timeInput.value?'请填写有效的北京时间':dateMode==='daily' && clock?.casting!=='numbers'?'今日起卦失败，已清除旧结果。':e.message
      $('scheduleNote').textContent=clock?.casting==='numbers'?'请核对两个报数':'请检查测算日期'
    }
    // Changing the target invalidates old numbers, never the birth details.
    if (personal && target) renderChart()
    else renderEmpty()
  }
  $('dateModes').onchange=e=>{
    checkDay()
    dateMode=e.target.value
    if(dateMode==='custom' && !dateInput.value) dateInput.value=today.date
    updateTarget()
  }
  dateInput.oninput=()=>{
    if(dateMode==='custom' && !checkDay()) updateTarget()
  }
  timeInput.oninput=()=>{ if(!checkDay()) updateTarget() }
  $('resetTime').onclick=()=>{ timeInput.value='12:00'; checkDay(); updateTarget() }
  $('captureTime').onclick=()=>{
    const now=Date.now()
    if (checkDay(now) || $('captureTime').disabled) return
    timeInput.value=new Date(now+8*3600000).toISOString().slice(11,16)
    updateTarget()
  }
  function checkDay(now=Date.now()) {
    const current=dayStatus(now)
    if (today?.date===current.date) {
      // Incomplete reports wait for input. Only a failed daily time cast needs a retry.
      if (!target && dateMode==='daily' && timeInput.value && clock?.casting!=='numbers') updateTarget()
      return false
    }
    if (today) {timeInput.value='12:00';simulation.reset();policy='combined'}
    today=current
    $('birth').max=today.date
    // Drop personal results before resolving a new Beijing day, even on failure.
    invalidate()
    updateTarget()
    return true
  }

  function signed(n) { return n<0?'−'+(-n):n>0?'+'+n:'0' }
  function describe(s,r) {
    if(isFusion(s.version)) return simulation.describe(s,r.readings)
    const head=s.zone+'第 '+s.step+' 次取数'
    const terms=[s.dateNumber,...s.pillars,s.palaceNumber,...s.terms]
    const m=s.modulation
    const adjustment=s.version==='classic-1'?'经典版沿用基础和':`
      ${s.stage} · ${s.trigramName}${s.element} · 参与位置计算<br>
      体用 ${signed(m.relationShift)}　八字 ${signed(m.baziShift)}　动爻 ${signed(m.lineShift)}`
    const left=s.remaining.length
    return `<div class="trace-title"><b>${pad(s.value)} 的由来</b><span>${head}</span></div>
      <div class="terms">
        <div><small>${s.pillarNames}</small><b>${s.pillars.join(' + ')}</b></div>
        <div><small>${s.place}在${s.branch}</small><b>${s.palaceNumber}</b></div>
        <div><small>${s.source}</small><b>${s.terms.join(' + ')}</b></div>
      </div>
      <p class="formula">${terms.join(' + ')} = ${s.total}</p>
      <p class="method">${adjustment}<br>最终和 ${s.finalTotal}，除以 ${left} 取余，整除取末位。<br>余下按升序取第 <b>${s.index}</b> 个，即 <b>${pad(s.value)}</b>。其余位置本步不取。</p>
      ${s.version==='classic-1'?'':'<p class="method">尾数属'+s.numberElement+'，仅供解读。</p>'}
      <details><summary>查看剩余号码</summary><p class="pool">${s.remaining.map(n=>n===s.value?'<b>'+pad(n)+'</b>':pad(n)).join(' ')}</p></details>`
  }
  function renderBalls(c,date,demo,now) {
    const selectedVersion=demo?'classic-1':version
    const fusion=isFusion(selectedVersion)
    const context=fusion?contextFor(c):FolkContext.makeContext(c,date,{version:selectedVersion,dateMode:demo?'custom':dateMode},now)
    const r=derive(c,date,{version:selectedVersion,context})
    const title=demo?'历史示例':labels[dateMode]
    const action=demo?'<button id="return" class="link">返回我的推演</button>':'<button id="return" class="link">返回核盘</button>'
    const zone=(name,nums)=>`<div class="zone"><span>${name}</span><div class="balls">${nums.map(n=>{
      const index=r.steps.findIndex(s=>s.zone===name && s.value===n)
      return `<button class="ball" data-index="${index}" aria-label="${name} ${pad(n)}" aria-pressed="false">${pad(n)}</button>`
    }).join('')}</div></div>`
    const b=r.bazi
    const reasoning=fusion?simulation.paths(context,r.gua):selectedVersion==='classic-1'?'':`<details class="reason-summary">
      <summary>取象依据 · ${r.gua.relation} · 互卦${r.gua.mutual.name}</summary>
      <p>体为${trigrams[r.gua.body-1]}${r.gua.bodyElement}，用为${trigrams[r.gua.use-1]}${r.gua.useElement}。仅第 2、4、6 步另加动爻位减一。</p>
      <p>扶抑计分 · 日主${b.dayElement}，扶助 ${b.support}，克泄耗 ${b.drain}，${b.strength}。喜 ${b.useful.join('、')||'无'}，忌 ${b.avoid.join('、')||'无'}。</p>
      <p>仅供解读 · ${b.day.pillar}日，${b.dayAdjustment}。调候与格局不参与取数。</p>
    </details>`
    slot.innerHTML=heading(title,action)+`
      <div class="caption"><span class="badge">${demo?'公开样例 · 固定 12:00':dayText(target)}</span>
        ${date}${fusion?' '+context.time:''}　${r.gua.name} → ${r.gua.changed} · ${r.version}</div>
      <div id="reportPanel"></div>
      ${reasoning}
      <div class="ticket">${zone('前区',r.front)}${zone('后区',r.back)}</div>
      <div class="explain"><div id="trace"></div></div>
      <div class="actions"><button class="link" id="viewChart">${demo?'样例命盘':'本命十二宫'}</button>
      <button class="link" id="allSteps">查看七步推演 <svg class="icon"><use href="#arrow"/></svg></button></div>`
    if(fusion) simulation.fillNote(slot,context)
    attachReport(context,r.readings,r.steps,demo?'combined':policy)
    $('return').onclick=()=>{
      if (checkDay()) return
      personal?renderChart():renderEmpty()
    }
    $('viewChart').onclick=()=>!checkDay() && showChart(c)
    $('allSteps').onclick=()=>{
      if(checkDay()) return
      let check=''
      if(fusion) {
        try {
          FolkReplay.replay(context,r.readings,r.steps)
          check='<p>七步复算一致 · 已核对来源、剩余池与同序位置。</p>'
        } catch(e) {
          renderChart()
          return openDialog('复算未通过','<p>第 '+(Number(e.step)||1)+' 步记录不一致，已清除旧结果，请核对后重新生成。</p>')
        }
      }
      openDialog(title+' · '+r.version+' · 七步推演',check+castText(r.gua)+r.steps.map(s=>'<section class="record">'+describe(s,r)+'</section>').join(''))
    }
    const balls=slot.querySelectorAll('.ball')
    function choose(el) {
      for (const b of balls) b.setAttribute('aria-pressed',String(b===el))
      $('trace').innerHTML=describe(r.steps[Number(el.dataset.index)],r)
    }
    for (const b of balls) b.onclick=()=>{ if(!checkDay()) choose(b) }
    choose(balls[demo?2:0])
  }
  function showDemo() {
    const now=Date.now()
    if (checkDay(now) || !target || !gua) return
    try {
      const c=chartFor({date:'2000-08-16',time:'04:00',gender:'女'},'clock',now)
      renderBalls(c,'2025-11-01',true,now)
    } catch(e) { invalidate(); error(e.message) }
  }

  function attachReport(ctx,readings,steps,viewPolicy) {
    // A damaged reference index must not invalidate a verified chart or change a step.
    try {
      FolkReaderView.attach(ctx,readings||FolkFusion.collect(ctx),steps,viewPolicy,
        (title,html)=>{ if(!checkDay()) openDialog(title,html) })
    } catch {
      $('reportPanel').textContent='离线解读不可用，原排盘与推演仍可查看。'
    }
  }

  function readPersonal(c,view,prepared) {
    if (checkDay() || personal?.chart!==c || !clock) return
    try {
      const ctx=contextFor(c,false)
      view.show(ctx,openDialog,policy,prepared)
    } catch {
      openDialog('解读暂不可用','<p>无法核对本次排盘或所选时刻，请检查出生资料与测算时间。</p>')
    }
  }

  function renderChart() {
    const {chart:c,choices,diffs}=personal
    const chosen=c.times[c.mode]
    const fusion=isFusion(version)
    const preview=!fusion && clock.time!=='12:00'
    const upgrade=(id,name)=>{
      const ready=upgradeReady(id)
      const note=!ready?'（不可用）':id===defaultVersion?'（默认）':''
      return `<option value="${id}" ${ready?'':'disabled'}>${name}${note}</option>`
    }
    const conflict=diffs && diffs[0].length>0
    const unique=diffs && diffs.filter(d=>d.length===0).length===1 && diffs.length===2
    const near=chosen.near?`<p class="warn">接近${chosen.near.join('／')}时分界，请核对经度和生时。</p>`:''
    const times=choices.map((other,i)=>{
      const t=other.times[other.mode]
      const clockDate=other.times.clock.date
      const shift=t.date===clockDate?'':t.date<clockDate?'前一日 ':'次日 '
      const note=diffs?(diffs[i].length ? diffs[i].map(k=>columnNames[k]).join('、')+'不同':'与参考八字一致'+(unique?' · 推荐':'')):''
      return `<button class="compare" data-mode="${other.mode}" aria-pressed="${!i}">
        <b>${modeName(other.mode)}　${shift}${other.mode==='solar'?'约 '+t.time:t.time.slice(0,5)} · ${t.branch}时</b>
        <span>${other.pillars.join(' ')}　命${other.positions[0]} 身${other.positions[1]}</span>
        ${note?'<small class="'+(diffs[i].length?'warn':'match')+'">'+note+'</small>':''}</button>`
    }).join('')
    const confirm=conflict?'<label class="confirm"><input type="checkbox" id="confirmMode">已核对差异，本次使用'+modeName(c.mode)+'</label>':''
    slot.innerHTML=heading('我的推演',demoBtn)+`
      <p class="caption">${c.lunar} · ${c.element}　命宫在${c.positions[0]}，身宫在${c.positions[1]}</p>
      <div class="pillars">${c.pillars.map((p,i)=>'<div><small>'+columnNames[i]+'</small><b>'+p+'</b></div>').join('')}</div>
      <div id="reportPanel"></div>
      <div class="options">${times}</div>${near}${c.warnings.map(w=>`<p class="warn">${w}</p>`).join('')}
      <div class="read-tools"><button id="readBazi">八字与岁运</button><button id="readZiwei">紫微叠盘</button><button id="viewChart">时间修正与十二宫 ↗</button></div>
      <div class="fx-tools"><button id="readFusion">三术对照 ↗</button>
        <label>主术 <select id="fusionPolicy" autocomplete="off">
          <option value="combined">综合</option><option value="meihua">梅花</option><option value="bazi">八字</option><option value="ziwei">紫微</option>
        </select></label></div>
      <hr>
      <label class="version-choice">模拟规则
        <select id="ruleVersion" autocomplete="off">
          ${upgrade('fusion-2.1','融合版 2.1 · 调候复核')}
          ${upgrade('fusion-2.0','融合版 2.0 · 八字裁决')}
          ${upgrade('fusion-1.2','融合版 1.2 · 条件核对')}
          ${upgrade('fusion-1.1','融合版 1.1 · 首用细分')}
          <option value="fusion-1">融合版 · fusion-1</option>
          <option value="core-2.1">修正版 · core-2.1</option><option value="classic-1">经典版 · classic-1</option></select>
      </label>
      <p id="fusionReason" class="warn" role="status" hidden></p>
      <p class="day-note">${target.date} · ${dayText(target)} · ${preview?clock.time+' 仅作对照，回到午时可模拟':fusion?clock.time+' · 三术排序，仅作模拟':'仅作模拟'}</p>
      ${confirm}<button id="generate" class="primary">生成${dateMode==='daily'?'今日':dateMode==='next'?'下期':'指定日期'}模拟</button>`
    $('demo').disabled=!gua
    $('readBazi').disabled=typeof FolkBazi==='undefined'
    $('readZiwei').disabled=typeof FolkZiwei==='undefined'
    $('fusionPolicy').value=policy
    $('fusionPolicy').onchange=e=>{policy=e.target.value;updateTarget()}
    $('ruleVersion').value=version
    $('ruleVersion').onchange=e=>{
      version=e.target.value
      if(!isFusion(version)) simulation.reset()
      updateTarget()
    }
    $('demo').onclick=showDemo
    $('readZiwei').onclick=()=>readPersonal(c,FolkZiweiView)
    $('viewChart').onclick=()=>!checkDay() && showChart(c)
    for(const btn of slot.querySelectorAll('.compare')) btn.onclick=()=>{
      if (btn.dataset.mode===c.mode || checkDay()) return
      form.elements.mode.value=btn.dataset.mode
      markEdited()
      readChart()
    }
    const generate=$('generate')
    let unavailable=''
    try {
      const previewContext=contextFor(c,false)
      const previewReadings=FolkFusion.collect(previewContext)
      $('readFusion').onclick=()=>readPersonal(c,FolkFusionView,previewReadings)
      $('readBazi').onclick=()=>readPersonal(c,FolkBaziView,previewReadings)
      attachReport(previewContext,previewReadings,[],policy)
      if(previewContext.version!==version) {
        unavailable='融合版 2.1 不可用。请检查文件是否完整、修订是否匹配。当前仅按 fusion-1 展示可用解读。'+
          (upgradeReady('fusion-2.0')?'请手动选择融合版 2.0 或其他可用版本后再模拟。':'请手动选择其他可用版本后再模拟。')+
          (FolkFusionView.state(previewReadings)||'')
        if(previewReadings.missing.length) unavailable+='可在午时用时间起卦切回修正版。'
      } else if(fusion) {
        contextFor(c)
        unavailable=FolkFusionView.state(previewReadings)
        if (unavailable && gua) unavailable+='如需模拟，可在「模拟规则」中选择修正版，回到 12:00 用时间起卦。'
      }
    } catch(e) {
      unavailable=e.message
      if (!$('readFusion').onclick) $('readFusion').disabled=$('readBazi').disabled=true
    }
    $('fusionReason').textContent=unavailable
    $('fusionReason').hidden=!unavailable
    const sync=()=>{generate.disabled=!gua || preview || !!unavailable || !!slot.querySelector('input:not(:checked)')}
    for (const box of slot.querySelectorAll('input')) box.onchange=sync
    sync()
    generate.onclick=()=>{
      const now=Date.now()
      if (checkDay(now) || generate.disabled || personal?.chart!==c) return
      try { renderBalls(c,target.date,false,now) } catch(e){ renderChart(); error(e.message) }
    }
  }

  function readChart() {
    const now=Date.now()
    checkDay(now)
    if (!target) return
    invalidate()
    try {
      const input=fields()
      const mode=input.mode
      // 排本命盘与模拟规则解耦，缺少新版模块时仍可打开版本选择器。
      const chart=chartFor(input,mode,now)
      const choices=[chart]
      if (input.longitude) choices.push(chartFor(input,mode==='solar'?'clock':'solar',now))
      const diffs=comparePillars(choices,input.reference)
      personal={chart,choices,diffs}
      renderChart()
      if (window.innerWidth<800) $('result').scrollIntoView({block:'start'})
    } catch(e) { error(e.message) }
  }
  form.onsubmit=e=>{ e.preventDefault(); readChart() }
  form.addEventListener('input',()=>{ invalidate(); markEdited() })
  $('reset').onclick=clearPersonal
  window.addEventListener('pagehide',()=>lockProfiles())
  window.addEventListener('pageshow',e=>{ if (e.persisted) lockProfiles(); checkDay() })
  window.addEventListener('focus',()=>checkDay())
  document.addEventListener('visibilitychange',()=>checkDay())
  setInterval(checkDay,1000)
  checkDay()
  clearPersonal()
  showDemo()
})()
