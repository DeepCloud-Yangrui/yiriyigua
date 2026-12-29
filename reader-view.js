'use strict'

// Templates escape every value coming from an entry. Observation text never enters the reader.
const FolkReaderView=(()=>{
  const $=id=>document.getElementById(id)
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const fold=value=>value.replace(/[\s·《》、：，。\-/]/g,'').toLowerCase()
  const text=value=>Array.isArray(value)?value.join('、'):value
  const group=e=>e.id.startsWith('zhouyi-')?'lines':e.id.startsWith('qtbj.')?'climate':'rules'
  function sourceInfo(e){
    const tags=e.ruleIds.map(id=>`<button data-rule="${escape(id)}">${escape(id)}</button>`).join('')
    return `<div class="source-info">
      <p>${escape(e.location)}</p>
      ${e.quote?`<blockquote>${escape(e.quote)}</blockquote>`:''}
      <p>${escape(e.meaning)}</p>
      <small>${escape(e.review)} · ${escape(e.version)}</small>
      <small>${escape(e.license)}</small>
      ${e.usedAt?`<small>引用位置　${escape(text(e.usedAt))}</small>`:''}
      <div class="source-pills">${tags}</div>
    </div>`
  }
  function library(open,rule){
    const entries=FolkCatalog.listSources()
    const {reviewed,software,missing}=FolkCatalog.stats()
    const climates=entries.filter(e=>group(e)==='climate').length
    open('典籍与规则',`<section id="book" class="read-section">
      <p>已核对 ${reviewed} 条 · 软件约定 ${software} 条 · 未收录 ${missing} 条</p>
      <small>调候已载入 ${climates} / 120 种组合。可查「乙酉」或「乙日酉月」。各季篇的段号按正文计算，略过命例表。</small>
      <div class="book-filters">
        <input id="bookSearch" type="search" placeholder="查睽九四、体用或规则编号" aria-label="在本地查找出处" autocomplete="off" maxlength="80">
        <select id="bookFilter" aria-label="资料分类" autocomplete="off">
          <option value="all">全部资料</option><option value="lines">周易爻辞</option>
          <option value="climate">调候条目</option><option value="rules">规则与依据</option>
        </select>
      </div>
      <div class="book-nav"><small id="bookCount" aria-live="polite"></small>
        <button id="prevPage">上一页</button><button id="nextPage">下一页</button></div>
      <div id="bookList"></div>
    </section>`)
    const search=$('bookSearch'),filter=$('bookFilter'),list=$('bookList')
    if(!search || !filter || !list) return
    let page=0,selected=rule
    const size=12
    const index=entries.map(e=>({e,key:fold([e.title,e.location,e.book,e.chapter,e.id,e.quote,e.meaning,text(e.usedAt),...e.ruleIds].join(' '))}))
    function update() {
      const needle=fold(search.value.trim())
      const pair=/^([甲乙丙丁戊己庚辛壬癸])日?([寅卯辰巳午未申酉戌亥子丑])月?$/.exec(needle)
      const matches=selected?FolkCatalog.forRule(selected):index.filter(({e,key})=>
        (filter.value==='all'||filter.value===group(e)) && (pair && filter.value!=='lines' && filter.value!=='rules'
          ? e.id==='qtbj.'+pair[1]+pair[2] : key.includes(needle))).map(x=>x.e)
      const a=page*size,b=Math.min(matches.length,a+size)
      $('bookCount').textContent=matches.length?`${a+1}–${b} / ${matches.length} 条`:'未找到条目'
      $('prevPage').disabled=page===0
      $('nextPage').disabled=b>=matches.length
      list.innerHTML=matches.slice(a,b).map(e=>`<details class="book-result">
        <summary>${escape(e.title)}</summary>${sourceInfo(e)}</details>`).join('')
    }
    const reset=()=>{selected=null;page=0;update()}
    search.oninput=filter.onchange=reset
    $('prevPage').onclick=()=>{if(page>0){page--;update()}}
    $('nextPage').onclick=()=>{page++;update()}
    function follow(id){
      selected=id
      page=0
      filter.value='all'
      search.value=id
      update()
      $('dialog').scrollTop=0
      search.focus()
    }
    list.onclick=e=>{if(e.target.dataset.rule)follow(e.target.dataset.rule)}
    if(rule) follow(rule)
    else { update();search.focus() }
  }

  function climateNote(readings,stepReason) {
    const lines=FolkReading.climateNote(readings).filter(line=>line!==stepReason)
    if(!lines.length) return ''
    const paragraphs=rows=>rows.map(line=>'<p>'+escape(line)+'</p>').join('')
    const need=FolkReading.needLines(readings)
    const evidence=need.length?`<details class="climate-need">
      <summary>调候条件 · ${escape(readings.climateNeed.status)}　查看逐干依据</summary>
      ${paragraphs(need)}</details>`:''
    const verdict=FolkReading.verdictLines(readings)
    const details=verdict.length?`<details class="bazi-verdict">
      <summary>八字裁决 · 依据、限制与响应</summary>
      ${paragraphs(verdict)}
      <details><summary>查看每条依据的来源与位置</summary>
      ${readings.baziVerdict.evidence.map(e=>`<div class="verdict-record">
        <p>${escape(e.layer)} · ${escape(e.role)} · ${e.used?'采用':'未采用'}</p>
        <p>${escape(e.reason)}${e.reason===e.ignoredReason?'':escape(e.ignoredReason)}</p>
        <small>${escape(e.sourceIds.join('、'))}</small><small>${escape(e.factIds.join('、'))}</small>
      </div>`).join('')}</details>
    </details>`:''
    return '<aside class="climate-note">'+paragraphs(lines)+evidence+details+'</aside>'
  }

  function refinementSummary(steps) {
    const changed=steps.filter(s=>s.refinement.changed)
    const method=FolkReading.refinementMethod(steps[0])
    if (!changed.length) return '七步均未采用'+method+'。点号码可查看原因。'
    const ordinals=rows=>'第 '+rows.map(s=>s.ordinal).join('、')+' 步'
    const same=changed.filter(s=>!s.refinement.valueChanged)
    return ordinals(changed)+'采用'+method+'。'+(same.length?
      ordinals(same)+'的组已缩小，取值不变。':'这些步骤与各自原组相比，取值均有变化。')
  }

  function present(report,ctx,open) {
    open('本次解读 · '+ctx.time,`<section id="localReading" class="read-section">
      <p>${escape(report.summary)}</p>
      <small>${escape(ctx.date)} · ${escape(ctx.version)} · 离线解读</small>
      ${report.sections.map(part=>`<details class="reading-part">
        <summary>${escape(part.title)}</summary>
        ${part.paragraphs.map(p=>`<p>${escape(p)}</p>`).join('')}
        <div class="source-pills">${part.sourceIds.map(id=>{
          const e=FolkCatalog.lookupSource(id)
          return e?`<button data-source="${escape(id)}">${escape(e.title)}</button>`:''
        }).join('')}</div>
      </details>`).join('')}
      <aside id="sourceDetail" tabindex="-1" hidden></aside>
    </section>`)
    const reader=$('localReading'),box=$('sourceDetail')
    // Opening can be cancelled by the Beijing date rollover.
    if(!reader || !box) return
    reader.onclick=ev=>{
      const {source,rule}=ev.target.dataset
      if(rule) return library(open,rule)
      if(!source) return
      const entry=FolkCatalog.lookupSource(source)
      if(!entry) return
      box.hidden=false
      box.innerHTML=`<h3>${escape(entry.title)}</h3>${sourceInfo(entry)}`
      ev.target.closest('.reading-part').after(box)
      box.focus()
      box.scrollIntoView({block:'nearest'})
    }
  }
  function attach(ctx,readings,steps,policy,open) {
    const wrap=$('reportPanel')
    if(!wrap) return
    try {
      const decisions=[...'木火土金水'].map(e=>FolkFusion.resolveOpinions(
        FolkFusion.opinions(readings,'front',1,e),policy))
      const report=FolkReading.explain(readings,decisions,steps,FolkCatalog)
      wrap.innerHTML='<p id="readingSummary"></p><button class="link" id="readReport">看依据与出处 ↗</button>'
      $('readingSummary').textContent=report.summary
      if (readings.climatePreference) {
        if (!steps.length) wrap.insertAdjacentHTML('beforeend',climateNote(readings))
        else {
          const summary=document.createElement('p')
          summary.className='climate-summary'
          summary.textContent=refinementSummary(steps)
          wrap.append(summary)
        }
      }
      $('readReport').onclick=()=>present(report,ctx,open)
    } catch {
      wrap.textContent='本次解读资料不足，仍可查看已有排盘和推演。'
    }
  }
  return {library,attach,climateNote}
})()
