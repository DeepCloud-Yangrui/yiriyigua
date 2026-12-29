'use strict'

const FolkFusionView=(()=>{
  const labels={meihua:'梅花',bazi:'八字',ziwei:'紫微',combined:'综合',all:'合看'}
  const signs={支持:'＋',制约:'−',中性:'○',无法判断:'？',内部冲突:'±'}
  const short={一致支持:'一致',单方支持:'单方',全部中性:'中性',存在冲突:'冲突',仅有制约:'制约',资料不足:'缺项'}
  const colors={支持:'yes',制约:'no',内部冲突:'mix',存在冲突:'mix',一致支持:'yes',单方支持:'yes',仅有制约:'no'}
  const elements=[...'木火土金水']

  function state(readings) {
    return readings.missing.length?'缺少'+readings.missing.map(k=>labels[k]).join('、')+'的核心依据，融合模拟不可用。可继续查看其余依据。':''
  }
  function cell(e,k,value) {
    const word=short[value]||(value==='无法判断'?'缺项':value==='内部冲突'?'冲突':value)
    return `<td><button class="${colors[value]||''}" data-cell="${e}.${k}" aria-label="${e} · ${labels[k]} · ${value}" aria-pressed="false">${signs[value]||''}${word}</button></td>`
  }
  function evidence(r,system) {
    const g=r?.meihua?.facts.gua, b=r?.bazi?.facts, z=r?.ziwei?.facts
    if(system==='meihua' && g) return g.name+g.lineName+'，互见'+g.mutual.name+'，变为'+g.changed+'。'+g.relation+'，变后'+g.newRelation+'。'
    if(system==='bazi' && b?.natal) {
      const s=b.schools[b.activeSchool]
      return b.natal.chart.pillars.join('　')+'。日主'+b.natal.dayStem+b.natal.dayElement+'。'+
        b.evidence.map(e=>e.name+'取'+e.verdict).join('、')+'。'+s.name+'喜'+(s.favor.join('、')||'未定')+'，忌'+
        (s.avoid.join('、')||'未定')+'。'+b.natal.chart.sources.bazi
    }
    const w=z?.natal?.views.wealth, day=z?.layers.find(l=>l.key==='daily')
    if(system==='ziwei' && w && day) return '本命范围为'+[w.target,w.opposite,...w.trine].map(p=>p.name+p.branch).join('、')+'。流日'+day.mutagens.map(m=>m.star+'化'+m.type+'在'+m.branch).join('、')+'。'+z.natal.source
    return ''
  }
  function detail(f,r) {
    return `<div class="fx-evidence"><p>${f.reason||f.relation}</p>
      <small>${f.layer} · ${f.direction} · ${f.usage==='参与计算'?'参与本表归并':f.usage}</small>
      <details><summary>核对规则与原始记录</summary>
        <p>${evidence(r,f.system)}</p>
        <small>${FolkSources.fusionRules[f.sourceId]||f.sourceId} · ${(f.sourceIds||[f.ruleId]).join('、')}</small>
        <small>${f.factIds.join('、')||'本项无可用原始记录'}</small>
      </details></div>`
  }
  function explain(d,e,key='all',r) {
    const show=key==='all'?d.order:[key]
    const ignored=d.ignored.map(x=>`<p>${labels[x.finding.system]||'说明'} · ${x.reason}</p>`).join('')
    return `<div class="fx-heading"><strong>${e} · ${d.category}</strong><span>${d.groups.length} 组有效来源</span></div>
      <p>${d.reason}</p>${d.conflicts.map(c=>`<p class="warn">${c}</p>`).join('')}
      ${show.map(k=>`<h3>${labels[k]} · ${d.directions[k]}</h3>${d.bySystem[k].map(f=>detail(f,r)).join('')||'<p>本术资料不足。</p>'}`).join('')}
      ${ignored?`<details><summary>未计入的依据与原因</summary>${ignored}</details>`:''}`
  }
  function show(ctx,open,policy='combined',prepared) {
    const r=prepared||FolkFusion.collect(ctx)
    const g=r.meihua?.facts.gua
    const reference=(key)=>g?FolkMeihua.trigrams[g[key]-1]+g[key+'Element']:'无卦'
    const links=FolkFusion.crossLinks(r)
    open('三术对照 · 五行',`<section class="read-section" id="fxReading">
      <p id="fxIntro">${ctx.date} ${ctx.time} · ${labels[policy]}视角</p>
      <small>点任意格查看依据。主术先解释，同一术最多给一个方向。缺项不作中性。</small>
      <p id="fxStatus" class="warn">${state(r)}</p>
      ${r.climatePreference?FolkReaderView.climateNote(r):''}
      ${r.baziVerdict?'<small>八字列只计一次。调候或通关只对并列组排序，不改变此处的三术归并。</small>':
        r.climateNeed?'<small>八字列只显示扶抑方向。原局有待补的天干时，仍须核对全组是否同序。</small>':''}
      ${r.warnings.length?`<details><summary>资料范围与缺项（${r.warnings.length}）</summary>${r.warnings.map(w=>`<p>${w}</p>`).join('')}</details>`:''}
      <label class="fx-choice">参照<select id="fxStage" autocomplete="off">
        <option value="1">前区 · 1–5 步</option><option value="6">后区 · 第 6 步</option><option value="7">后区 · 第 7 步</option>
      </select><b id="fxReference"></b></label>
      <table id="fxMatrix"><thead><tr><th>行</th><th>梅花</th><th>八字</th><th>紫微</th><th>合看</th></tr></thead><tbody></tbody></table>
      <div id="fxDetail" aria-live="polite"></div>
      <details id="fxLinks"><summary>跨术关系 · 只作解释</summary>${links.map(f=>detail(f,r)).join('')||'缺少可核对的双方资料。'}</details>
      <details id="fxHistory"><summary>历史样例 A · 独立对照</summary>
        <p>2000-08-16 04:00 女命，2025-11-01 午时。离火克兑金，旧扶抑喜火。变后艮土生兑金，旧扶抑忌土。武曲化科对应金，不能据此推断土。</p>
        <small>这里对照旧口径。上表按本次所选命盘与新版扶抑，均为软件约定。</small></details>
      </section>`)
    const $=id=>document.getElementById(id)
    const matrix=$('fxMatrix')
    let decisions
    function select(key) {
      const [e,k]=key.split('.')
      for(const cell of matrix.querySelectorAll('button')) cell.setAttribute('aria-pressed',String(cell.dataset.cell===key))
      $('fxDetail').innerHTML=explain(decisions[e],e,k,r)
    }
    function refresh(){
      const stage=Number($('fxStage').value)
      const zone=stage===1?'front':'back'
      $('fxReference').textContent=stage===1?'体 · '+reference('body'):stage===6?'用 · '+reference('use'):'变用 · '+reference('newUse')
      decisions=Object.fromEntries(elements.map(e=>[e,FolkFusion.resolveOpinions(FolkFusion.opinions(r,zone,stage,e),policy)]))
      matrix.tBodies[0].innerHTML=elements.map(e=>{
        const d=decisions[e]
        return `<tr id="fx${e}"><th scope="row">${e}</th>${['meihua','bazi','ziwei'].map(k=>cell(e,k,d.directions[k])).join('')}${cell(e,'all',d.category)}</tr>`
      }).join('')
      select((elements.find(e=>decisions[e].category==='存在冲突')||'木')+'.all')
    }
    matrix.onclick=e=>{const cell=e.target.closest('button');if(cell) select(cell.dataset.cell)}
    $('fxStage').onchange=refresh
    refresh()
  }
  return {show,state,explain}
})()
