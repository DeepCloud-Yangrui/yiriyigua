'use strict'

const FolkZiweiView=(()=>{
  const tabs={natal:'本命',wealth:'财帛',travel:'迁移',flow:'运限',mutagens:'四化',flights:'飞化'}
  const missing='本层未提供'
  const textOr=value=>value||missing
  const errors=r=>r.warnings.map(w=>`<p class="warn">${w}</p>`).join('')
  const row=(title,desc)=>`<div class="rule-row"><b>${title}</b>　${desc}</div>`
  const label=p=>p.name+' · '+p.stem+p.branch+(p.isBody?' · 身宫':'')
  const chooser=(id,title,options)=>`<label class="zw-select">${title}<select id="${id}" autocomplete="off">${options}</select></label>`

  function star(s) {
    const element=FolkSources.starNature(s.name)?.label
    return [s.name,element,s.brightness||'亮度未列',s.mutagen?'化'+s.mutagen:''].filter(Boolean).join(' · ')
  }

  function palace(p,role) {
    const primary=p.major.map(s=>`<p>${star(s)}</p>`).join('')||'<p>空宫 · 无本宫主星</p>'
    const opposite=p.borrowed.length?`<p>借看对宫${p.borrowed[0].branch}位　${p.borrowed.map(s=>s.name).join('、')}</p>`:''
    const others=p.minor.length?`<details><summary>辅星　${p.minor.map(s=>s.name).join('、')}</summary>
      ${p.minor.map(s=>`<p>${star(s)}</p>`).join('')}</details>`:'<small>本宫无辅星</small>'
    return `<div class="rule-row"><b>${role}　${label(p)}</b>${primary}${opposite}${others}</div>`
  }

  function perspective(n,key) {
    const v=n.views[key]
    const focus=[v.target,v.opposite,...v.trine]
    const body=n.palaces.find(p=>p.isBody)
    if(key==='natal' && body && !focus.includes(body)) focus.push(body)
    const roles=['本宫','对宫','会照','会照','身宫所在']
    const caption={natal:'以命宫为起点，核对身宫所在。',wealth:'从财帛看对宫福德及命宫、官禄的会照。',travel:'从迁移看外部环境与本命的联系。'}[key]
    return `<p class="zw-caption">${caption}</p>${focus.map((p,i)=>palace(p,roles[i])).join('')}
      <details><summary>展开完整十二宫</summary>${n.palaces.map(p=>palace(p,p.branch+'位')).join('')}</details>
      <small>本命四化取${n.yearStem}年干。主星五行按紫微研习社《十四主星》，多种记法并列。借星仅供参照。</small>`
  }

  function overlay(n,l) {
    if(!l.palaces.length) return '<p class="zw-caption">'+l.label+' · '+missing+'</p>'
    const life=n.palaces[l.index]
    const age=l.key==='decadal'&&l.range?`<small>虚岁 ${l.nominalAge}　当前区间 ${l.range.join(' 至 ')} 岁</small>`:''
    return `<div class="read-quote"><b>${l.label} · ${textOr(l.pillar)}　命宫在${textOr(life?.branch)}</b>${age}
      <p>${l.mutagens.map(m=>m.star+'化'+m.type).join('　')||missing}</p></div>
      <p>同一地支上，左列为本命，右列为${l.label}。下方分列两层星曜。</p>
      ${l.palaces.map(p=>{
        const base=n.palaces[p.index]
        const baseStars=[...base.major,...base.minor].map(s=>s.name).join('、')||'无主辅星'
        const dynamic=p.stars?.join('、')??missing
        return `<div class="zw-overlay"><b>${p.branch}　${base.name} → ${textOr(p.name)}</b>
          <small>本命　${baseStars}</small><span>${l.label}　${dynamic||'无新增星曜'}</span></div>`
      }).join('')}
      <small>${l.source} · 干支描述当前时间层，宫位按本命地支定位。</small>`
  }

  function flow(r) {
    const {natal:n,layers}=r.facts
    if(!layers.length) return errors(r)
    return `<div class="read-tabs zw-switch" role="group" aria-label="时间层">${layers.map(l=>
      `<button data-layer="${l.key}" aria-pressed="${l.key==='daily'}">${l.label}</button>`).join('')}</div>
      <div id="zwLayer">${overlay(n,layers.find(l=>l.key==='daily'))}</div>${errors(r)}`
  }

  function transformations(r) {
    const {natal:n,layers}=r.facts
    // 同一星的本命和各限记录各占一行。界面只把原有记录归组。
    const rows=n.mutagens.map(m=>({...m,label:'本命'}))
    for(const l of layers) for(const m of l.mutagens) rows.push({...m,label:l.label})
    const stars=[...new Set(rows.map(x=>x.star))]
    const html=rows.length?chooser('zwStar','按星曜查',stars.map(s=>`<option>${s}</option>`).join('')):''
    const byStar=name=>rows.filter(m=>m.star===name).map(m=>row(m.label+' · '+textOr(m.stem)+'干',
      m.star+'化'+m.type+'<small>'+m.branch+'位　'+m.natalName+(m.label==='本命'?'':' → '+textOr(m.name))+'</small>')).join('')
    return {byStar,html:`${html}<div id="zwPaths">${byStar(stars[0])}</div>
      <small>只列此星实际出现四化的层。箭头从本命宫指向当层宫名，地支固定。</small>
      <h3>各层四化</h3>${['本命',...layers.map(l=>l.label)].map(label=>{
        const matches=rows.filter(m=>m.label===label)
        return row(label+(matches.length?' · '+textOr(matches[0].stem)+'干':''),matches.length?
          matches.map(m=>`<p>${m.star}化${m.type}　${m.branch}位 · ${m.natalName}${label==='本命'?'':' → '+textOr(m.name)}</p>`).join(''):missing)
      }).join('')}${errors(r)}
      <small>本命按生年干，其余各取本层天干。来源为 ${n.source} 默认四化表。</small>`}
  }

  function flightRows(result) {
    const rows=result.facts.flights
    if(!rows.length) return '<p>该宫飞化未核准，暂不展示。</p>'
    return rows.map(f=>row(f.from.name+' · '+f.from.stem+f.from.branch,
      `${f.star}化${f.mutagen}<p>→ ${f.to.name} · ${f.to.branch}　${f.relation}</p>`)).join('')+errors(result)
  }
  function show(ctx,open) {
    const n=FolkZiwei.buildZiwei(ctx.chart,ctx)
    const r=FolkZiwei.readZiweiAt(n,ctx)
    if(!r.facts.natal) return open('紫微排盘',errors(r))
    const paths=transformations(r)
    const first=n.views.natal.target
    const initial=FolkZiweiFlies.readFlights(n,first.branch)
    const showFlights=initial.facts.flights.length>0
    const flights=()=>chooser('zwFrom','起点宫位',n.palaces.map(p=>
      `<option value="${p.branch}"${p===first?' selected':''}>${label(p)}</option>`).join(''))+
      `<div id="zwFlights">${flightRows(initial)}</div>
       <small>按本命宫干查禄权科忌。落回本宫为自化，相隔六支标对宫。采用 ${n.source} 默认表，独立于流日四化。</small>`
    open('紫微 · '+n.element,`<section id="zwReading" class="read-section">
      <p>命宫在${first.branch}　身宫在${n.bodyBranch} · ${ctx.mode==='clock'?'北京时间':'真太阳时'}</p>
      <small>测算　${ctx.date} ${ctx.time} 北京时间 · ${n.source}</small>
      <div class="read-tabs zw-switch" role="group" aria-label="紫微视角">
      ${Object.entries(tabs).filter(([k])=>k!=='flights'||showFlights).map(([k,v])=>
        `<button data-zw="${k}" aria-pressed="${k==='natal'}">${v}</button>`).join('')}
      </div><div id="zwPanel">${perspective(n,'natal')}</div></section>`)
    const root=document.getElementById('zwReading')
    root.onclick=e=>{
      const b=e.target.closest('button')
      if(!b) return
      for(const item of b.parentElement.children) item.setAttribute('aria-pressed',String(item===b))
      const key=b.dataset.zw
      if(key) {
        const panel=document.getElementById('zwPanel')
        panel.innerHTML=key==='flow'?flow(r):key==='mutagens'?paths.html:key==='flights'?flights():perspective(n,key)
      } else if(b.dataset.layer) {
        const layer=r.facts.layers.find(l=>l.key===b.dataset.layer)
        document.getElementById('zwLayer').innerHTML=overlay(n,layer)
      }
    }
    root.onchange=e=>{
      if(e.target.id==='zwStar') document.getElementById('zwPaths').innerHTML=paths.byStar(e.target.value)
      if(e.target.id==='zwFrom') document.getElementById('zwFlights').innerHTML=flightRows(FolkZiweiFlies.readFlights(n,e.target.value))
    }
  }
  return {show}
})()
