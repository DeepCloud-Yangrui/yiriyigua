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
  const {cast,derive,trigrams} = FolkNumbers
  const {dayStatus,calendar,resolveTarget} = FolkSchedule
  const book = FolkProfiles.open()
  const editor = $('saveDialog')
  let selected = null
  const heading = (title,aside='') => '<div class="heading"><h2>'+title+'</h2>'+aside+'</div>'
  const demoBtn = '<button class="link" id="demo">查看历史示例 ↗</button>'
  const dateInput=$('targetDate')
  const labels={daily:'每日测算',custom:'指定日期',next:'下期测算'}
  let today, target, gua, personal, dateMode='daily'

  function openDialog(title,html) {
    $('dialogTitle').textContent=title
    $('dialogBody').innerHTML=html
    modal.showModal()
    modal.scrollTop=0
  }
  modal.querySelector('.close').onclick=()=>modal.close()
  modal.addEventListener('close',()=>{ $('dialogBody').replaceChildren() })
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
    $('scheduleNote').textContent='规则 v1 · 日程核对至 '+calendar.checked+(target.expired?' · 期次表已过期':' · 请以最新公告为准')
    $('today').innerHTML=`
      <div class="today-date">${date.replaceAll('-',' / ')}　周${'日一二三四五六'[weekday]}<span class="sep"></span>${gua.lunar}</div>
      <div class="gua">${symbol(gua.bits,gua.line)}${gua.name}
        <span class="change">变</span>${symbol(gua.after)}${gua.changed}</div>
      <div class="day-status"><span>${dayText(target)}</span>午时起卦 · ${'一二三四五六'[gua.line-1]}爻动</div>`
  }
  function castText(g) {
    return `<p>${g.lunar}，取北京时间午时。年支${g.yearBranch}取 ${g.yearNumber}，农历月取 ${g.month}，日取 ${g.day}，相加得 ${g.sum}。午时取 7。</p>
      <p>上卦　${g.sum} 除以 8，取 ${g.upper}（${trigrams[g.upper-1]}）<br>
      下卦　${g.sum+7} 除以 8，取 ${g.lower}（${trigrams[g.lower-1]}）<br>
      动爻　${g.sum+7} 除以 6，取 ${g.line}</p>
      <p>以上取余数，整除时取除数。${g.name}自下往上第 ${g.line} 爻阴阳翻转，得到${g.changed}。</p>
      <p>动爻在${g.line<=3?'下卦':'上卦'}，体卦取${trigrams[g.body-1]}，用卦取${trigrams[g.use-1]}。本次体用关系为${g.relation}。</p>`
  }
  $('castBtn').onclick=()=>openDialog(target.date+' · 起卦过程',castText(gua))
  $('helpBtn').onclick=()=>openDialog('使用说明',`
    <h3>1　出生资料</h3>
    <p>填写东八区公历出生时间，夏令时关闭。真太阳时使用出生地东经度数，例如东经 105°30′ 填 105.5。勿填写现居地经度。没有经度时可选择北京时间。公历生日支持 1901 年起。</p>
    <h3>2　核对本命盘</h3>
    <p>八字用立春和节令分年、月，紫微用正月初一分年，闰月十六起按次月排盘。晚子时日柱归当日。可填已有八字，用于对照两种排盘口径。修改资料需重新排盘。</p>
    <h3>3　选择测算日期</h3>
    <p>每日测算用北京时间今天，指定日期可选 1901 至 2100 年的公历日期。下期测算从明天起查找下一个候选日，跳过已知休市和日程冲突。三种方式都按所选日期的北京时间午时起卦。</p>
    <p>周一、三、六为常规开奖日。日程只作提醒，非开奖日和休市日也能模拟。离线日程核对至 ${calendar.checked}，无法自动同步临时调整，也无法判断是否已开奖。实际安排请以官方公告为准。</p>
    <p>梅花取象按体用生克、本卦定基调、互卦定过程、变卦定结果，并用动爻调整取数顺序。八字会读取藏干，按月令主气给出格局，并并列展示扶抑、调候、格局三种简化用神口径。默认只有扶抑法参与号码校准，点号码可查看完整理由。规则是民俗演绎，不代表中奖概率。</p>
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
      slot.textContent='请先选择有效的测算日期。'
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
    $('dialogBody').replaceChildren()
    error()
    $('optional').textContent=form.elements.mode.value==='clock'?'选填':''
    renderEmpty()
  }
  function clearPersonal() {
    form.reset()
    selected=null
    $('nameForm').reset()
    invalidate()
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
    selected=row
    $('birth').value=row.date
    $('clock').value=row.time
    $('longitude').value=row.longitude
    $('reference').value=row.reference
    form.elements.gender.value=row.gender
    form.elements.mode.value=row.mode
    // Programmatic assignments do not dispatch input events.
    invalidate()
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
  function updateTarget() {
    target=null
    gua=null
    $('castBtn').disabled=true
    if (modal.open) modal.close()
    $('dialogBody').replaceChildren()
    dateInput.hidden=dateMode!=='custom'
    $('dateHint').textContent={
      daily:'按北京时间今天测算，非开奖日也可使用',
      custom:'按所选公历日期测算，出生日期不变',
      next:'从明天起查找下个候选日，实际安排请核对公告'
    }[dateMode]
    try {
      const day=resolveTarget(today,dateMode,dateInput.value)
      gua=cast(day.date)
      target=day
      showTarget()
      $('castBtn').disabled=false
    } catch(e) {
      $('today').textContent=dateMode==='daily'?'今日起卦失败，已清除旧结果。':e.message
      $('scheduleNote').textContent='请检查测算日期'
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
  function checkDay() {
    const current=dayStatus()
    if (today?.date===current.date && (target || dateMode!=='daily')) return false
    today=current
    $('birth').max=today.date
    // Drop personal results before resolving a new Beijing day, even on failure.
    invalidate()
    updateTarget()
    return true
  }

  function describe(s) {
    const head=s.zone+'第 '+s.step+' 次取数'
    const terms=[s.dateNumber,...s.pillars,s.palaceNumber,...s.terms]
    const left=s.remaining.length
    return `<div class="trace-title"><b>${pad(s.value)} 的由来</b><span>${head}</span></div>
      <div class="terms">
        <div><small>${s.pillarNames}</small><b>${s.pillars.join(' + ')}</b></div>
        <div><small>${s.place}在${s.branch}</small><b>${s.palaceNumber}</b></div>
        <div><small>${s.source}</small><b>${s.terms.join(' + ')}</b></div>
      </div>
      <p class="formula">${terms.join(' + ')} = ${s.total}　→　调制后取第 ${s.index} 个</p>
      <p class="method">${s.stage} · ${s.trigramName}卦属${s.element} · ${s.level} · ${s.reasons.join('；')}。剩余号码中第 <b>${s.index}</b> 个是 <b>${pad(s.value)}</b>。</p>
      <details><summary>查看剩余号码</summary><p class="pool">${s.remaining.map(n=>n===s.value?'<b>'+pad(n)+'</b>':pad(n)).join(' ')}</p></details>`
  }
  function renderBalls(c,date,demo) {
    const r=derive(c,date)
    const title=demo?'历史示例':labels[dateMode]
    const action=demo?'<button id="return" class="link">返回我的推演</button>':'<button id="return" class="link">返回核盘</button>'
    const zone=(name,nums)=>`<div class="zone"><span>${name}</span><div class="balls">${nums.map(n=>{
      const index=r.steps.findIndex(s=>s.zone===name && s.value===n)
      return `<button class="ball" data-index="${index}" aria-label="${name} ${pad(n)}" aria-pressed="false">${pad(n)}</button>`
    }).join('')}</div></div>`
    const b=r.bazi
    const reasoning=`<div class="reason-summary">
      <div class="reason-head"><b>取象判断</b><span>${r.method.version}</span></div>
      <p>体卦${trigrams[r.gua.body-1]}（${r.gua.bodyElement}）／用卦${trigrams[r.gua.use-1]}（${r.gua.useElement}） · ${r.gua.relation} · ${r.gua.line}爻动</p>
      <p>本卦定基调，互卦定过程，变卦定结果。前区以体卦为主，后区以用卦和变卦为主。</p>
      <p>八字日主属${b.dayElement}，命局${b.strength}，月令${b.pattern.monthBranch}藏${b.pattern.monthMain}，按月令主气为${b.pattern.name}。默认扶抑法喜用${b.useful.join('、')}，忌${b.avoid.join('、')}。${b.day?.pillar||''}日${b.dayAdjustment}。</p>
      <p>藏干　${b.hidden.map(row=>row.position+'支'+row.branch+'：'+row.stems.map(x=>x.stem).join('、')).join('　')}</p>
      <p>流派对照　${b.schools.balance.name}：${b.schools.balance.useful.join('、')}　${b.schools.seasonal.name}：${b.schools.seasonal.useful.join('、')}　${b.schools.structure.name}：${b.schools.structure.useful.join('、')}</p>
      <div class="level-legend"><span class="level-main">主选</span><span class="level-second">次选</span><span class="level-avoid">避开</span></div>
    </div>`
    slot.innerHTML=heading(title,action)+`
      <div class="caption"><span class="badge">${demo?'公开样例':dayText(target)}</span>
        ${date}　${r.gua.name} → ${r.gua.changed}</div>
      ${reasoning}
      <div class="ticket">${zone('前区',r.front)}${zone('后区',r.back)}</div>
      <div class="explain"><div id="trace"></div></div>
      <div class="actions"><button class="link" id="viewChart">${demo?'样例命盘':'本命十二宫'}</button>
      <button class="link" id="allSteps">查看七步推演 <svg class="icon"><use href="#arrow"/></svg></button></div>`
    $('return').onclick=()=>{
      if (checkDay()) return
      personal?renderChart():renderEmpty()
    }
    $('viewChart').onclick=()=>showChart(c)
    $('allSteps').onclick=()=>openDialog(title+' · 七步推演',castText(r.gua)+r.steps.map(s=>'<section class="record">'+describe(s)+'</section>').join(''))
    const balls=slot.querySelectorAll('.ball')
    function choose(el) {
      for (const b of balls) b.setAttribute('aria-pressed',String(b===el))
      $('trace').innerHTML=describe(r.steps[Number(el.dataset.index)])
    }
    for (const b of balls) b.onclick=()=>{ if(!checkDay()) choose(b) }
    choose(balls[demo?2:0])
  }
  function showDemo() {
    if (!target) return
    try {
      const c=chartFor({date:'2000-08-16',time:'04:00',gender:'女'},'clock')
      renderBalls(c,'2025-11-01',true)
    } catch(e) { invalidate(); error(e.message) }
  }

  function renderChart() {
    const {chart:c,choices,diffs}=personal
    const chosen=c.times[c.mode]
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
      <div class="options">${times}</div>${near}
      <div class="actions"><button class="link" id="viewChart">查看时间修正与十二宫 ↗</button></div>
      <hr><p class="day-note">${target.date} · ${dayText(target)} · 仅作模拟</p>
      ${confirm}<button id="generate" class="primary">生成${dateMode==='daily'?'今日':dateMode==='next'?'下期':'指定日期'}模拟</button>`
    $('demo').onclick=showDemo
    $('viewChart').onclick=()=>showChart(c)
    for(const btn of slot.querySelectorAll('.compare')) btn.onclick=()=>{
      if (btn.dataset.mode===c.mode || checkDay()) return
      form.elements.mode.value=btn.dataset.mode
      markEdited()
      readChart()
    }
    const generate=$('generate')
    const sync=()=>{generate.disabled=!!slot.querySelector('input:not(:checked)')}
    for (const box of slot.querySelectorAll('input')) box.onchange=sync
    sync()
    generate.onclick=()=>{
      if (checkDay() || generate.disabled || personal?.chart!==c) return
      try { renderBalls(c,target.date,false) } catch(e){ invalidate(); error(e.message) }
    }
  }

  function readChart() {
    checkDay()
    if (!target) return
    invalidate()
    try {
      const input=fields()
      const mode=input.mode
      const chart=chartFor(input,mode)
      const choices=[chart]
      if (input.longitude) choices.push(chartFor(input,mode==='solar'?'clock':'solar'))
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
  window.addEventListener('focus',checkDay)
  document.addEventListener('visibilitychange',checkDay)
  setInterval(checkDay,1000)
  checkDay()
  clearPersonal()
  showDemo()
})()
