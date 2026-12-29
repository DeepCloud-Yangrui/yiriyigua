'use strict'

// Only chart primitives, controlled rule labels and fixed calendar fields reach these templates.
const FolkBaziView=(()=>{
  const names=['年柱','月柱','日柱','时柱','大运','流年','流月','流日','流时']
  const positions=indices=>indices.map(i=>names[i]).join('、')||'无'
  const list=items=>items.join('、')||'未定'
  const lines=rows=>rows.map(x=>`<p>${x}</p>`).join('')
  function relations(rows,all) {
    const labels=new Map(all.map(r=>[r.id,r.label+'（'+positions(r.indices)+'）']))
    return rows.map(r=>`<div class="rule-row"><b>${r.label}</b>　${r.status}${r.missing.length?' · 缺'+r.missing.join('、'):''}
      <small>${positions(r.indices)}${r.conflicts.length?' · 并见'+r.conflicts.map(id=>labels.get(id)).filter(Boolean).join('、'):''}</small></div>`).join('')
  }
  function pillars(n) {
    const known=n.relations.filter(r=>r.status!=='不满足条件')
    const other=n.relations.filter(r=>r.status==='不满足条件')
    return `<div class="pillar-grid">${n.pillars.map(p=>`<div><small>${p.name}</small><b>${p.pillar}</b>${p.god}</div>`).join('')}</div>
      <h3>四柱、藏干与根气</h3>
      ${n.pillars.map(p=>`<div class="rule-row"><b>${p.name} · ${p.pillar}</b>　${p.stemPolarity}${p.stemElement} / ${p.branchPolarity}${p.branchElement}
        <small>${p.stem}通根　同干 ${positions(p.roots.sameStem)} · 同五行 ${positions(p.roots.sameElement)}</small>
        ${p.hidden.map(h=>`<div>${h.rank}　${h.stem}${h.element} · ${h.god}　${h.visibleAt.length?'透'+positions(h.visibleAt):'未透'}</div>`).join('')}</div>`).join('')}
      <small>藏干顺序按 lunar-javascript 1.7.9。巳支在这里按丙、庚、戊排列，旧版计分仍按丙、戊、庚。</small>
      <h3>干支关系</h3>
      ${relations(known,n.relations)||'<p>没有成组的关系。</p>'}
      ${other.length?`<details><summary>查看条件不足的关系（${other.length}）</summary>${relations(other,n.relations)}</details>`:''}
      <small>合、冲可并见。这里只记录组合，不改动原五行。</small>`
  }
  function school(s,need) {
    return `<div class="read-quote"><b>${s.name}</b><p>${s.reason}</p>
      <p>喜　${list(s.favor)}　　忌　${list(s.avoid)}</p>
      ${s.unknown.length?`<p>未定　${list(s.unknown)}</p>`:''}</div>
      ${lines(s.details)}<small>${s.source}</small>
      ${need?`<p>以上是条文线索。核对原局后的满足程度为「${need.status}」。${need.reason}</p>`:''}`
  }
  function schools(f) {
    const old=f.comparison
    return `<div class="read-tabs" role="group" aria-label="切换解读方法">${Object.entries(f.schools).map(([k,s])=>
      `<button type="button" data-school="${k}" aria-pressed="${s.active}">${s.name}</button>`).join('')}</div>
      <section id="bzMethod">${school(f.schools[f.activeSchool])}</section>
      ${f.conflicts.length?'<h3>方法之间的分歧</h3>'+lines(f.conflicts):''}
      <h3>旺衰依据 · ${f.strength}</h3>
      ${f.special?`<p class="warn">${f.special}</p>`:''}
      ${f.evidence.map(e=>`<div class="rule-row"><b>${e.name} · ${e.verdict}</b><p>${e.reason}</p><small>${e.counter}</small></div>`).join('')}
      <details><summary>修正版计分对照 · ${old.version}</summary>
      <p>${Object.entries(old.score).map(([k,v])=>k+v).join('、')}</p><p>生扶 ${old.support} · 泄耗克 ${old.drain} · ${old.strength}</p><p>扶抑喜 ${list(old.useful)}，忌 ${list(old.avoid)}。旧格局喜 ${list(old.structureUseful)}。</p></details>
      <small>旺衰为本软件的三项判断。切换方法只改变解读，不重排四柱或改动七步模拟。</small>`
  }
  function timing(f,warnings) {
    const y=f.yun
    if(!f.layers?.length) return '<div class="read-quote">'+lines(warnings)+'</div>'
    const c=y?.current
    const all=[...f.natal.relations,...f.layers.flatMap(l=>l.relations)]
    const intro=y?`<div class="read-quote"><b>${y.direction} · ${y.duration}起运</b>
      <p>交运　${y.start??'只有年表，未判定时刻'}</p>${c?`<p>${c.pillar}运　${c.from} 起<br>至 ${c.until} 前</p>`:''}</div>`:''
    return `${intro}<p>本命　${f.natal.chart.pillars.join('　')}</p>
      ${f.layers.map(l=>`<div class="trend-row"><b>${l.label}　${l.pillar||'暂无'}</b>　${l.pillar?l.stem+l.element+' · '+l.tenGod:''}
        ${l.relations.length?`<details><summary>新增干支关系（${l.relations.length}）</summary>${relations(l.relations,all)}</details>`:'<small>无新增干支关系</small>'}</div>`).join('')}
      ${f.dayReference?`<h3>流日与本命 · ${f.dayReference.direction}</h3><p>${f.dayReference.reason}</p>`:''}
      ${lines(warnings)}
      <small>按出生北京时间交节起运，目标按北京时间。${y?`${y.source} · 起运参数 ${y.yunSect}，日柱参数 ${y.daySect}。`:''}流日只与扶抑喜忌对照。</small>`
  }

  function show(ctx,open,policy,prepared) {
    const readings=prepared||FolkFusion.collect(ctx)
    const r=readings.bazi
    const f=r?.facts
    const n=f?.natal
    if (!n) return open('八字',lines(r?.warnings||['八字资料不足。']))
    const title='八字 · '+n.dayStem+n.dayElement+'日主'
    open(title,`<section class="read-section" id="bzReading">
      <p>日主 ${n.dayStem}${n.dayElement}　月令 ${n.monthBranch}${n.monthElement} · ${ctx.mode==='clock'?'北京时间':'真太阳时'}</p>
      <small>测算　${ctx.date} ${ctx.time} 北京时间 · ${FolkContext.isFusion(ctx.version)?'融合版采用扶抑，流日可细分同序候选':'本页判断仅作解读'}</small>
      ${readings.climatePreference?FolkReaderView.climateNote(readings):''}
      ${readings.baziVerdict?'<small>各流派的意见可分别核对。格局和岁运只能限制优先，不能改变扶抑方向。</small>':''}
      <div class="read-tabs" role="group" aria-label="八字解读">
       <button data-bazi="natal" aria-pressed="true">命局</button><button data-bazi="schools" aria-pressed="false">旺衰与喜忌</button><button data-bazi="time" aria-pressed="false">大运与流日</button>
      </div><div id="bzPanel">${pillars(n)}</div></section>`)
    const root=document.getElementById('bzReading')
    root.onclick=e=>{
      const b=e.target.closest('button')
      if(!b) return
      for(const item of b.parentElement.children) item.setAttribute('aria-pressed',String(item===b))
      if(b.dataset.school) {
        document.getElementById('bzMethod').innerHTML=school(f.schools[b.dataset.school],
          b.dataset.school==='seasonal'?readings.climateNeed:null)
      } else if (b.dataset.bazi) {
        const key=b.dataset.bazi
        document.getElementById('bzPanel').innerHTML=key==='natal'?pillars(n):key==='schools'?schools(f):timing(f,f.timelineWarnings??r.warnings)
      }
    }
  }
  return {show}
})()
