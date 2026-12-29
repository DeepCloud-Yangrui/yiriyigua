'use strict'

const FolkSimulationView=(()=>{
  const $=id=>document.getElementById(id)
  const pad=n=>String(n).padStart(2,'0')
  const names={combined:'综合',meihua:'梅花',bazi:'八字',ziwei:'紫微'}
  const mode=()=>$('castingMode').value
  let observed=''
  function resetNote(){
    $('externalText').value=''
    $('externalValue').value=''
    $('useOffset').checked=false
    observed=''
  }
  function reset(){
    $('castingMode').value='time'
    $('reportUpper').value=$('reportLower').value=''
    $('externalOn').checked=false
    resetNote()
  }
  function sync(fusion) {
    const report=mode()==='numbers'
    $('reportPair').hidden=!report
    $('externalPanel').hidden=!fusion
    $('observation').hidden=!$('externalOn').checked
    $('observedAt').textContent=observed?'记录于 '+observed+' 北京时间':''
    $('useOffset').disabled=report
    $('externalValue').hidden=!$('useOffset').checked
    $('offsetHint').textContent=report?'报数起卦时，外应只作解读。':'仅勾选并填数后，在最高同序组内移动。'
  }
  function bind(changed) {
    $('castingMode').onchange=()=>{
      $('reportUpper').value=$('reportLower').value=''
      $('useOffset').checked=false
      $('externalValue').value=''
      changed(mode()==='numbers')
    }
    for(const key of ['reportUpper','reportLower','externalOn','externalText','externalValue','useOffset']){
      $(key).oninput=()=>{
        if(!$('externalOn').checked) resetNote()
        if(!$('useOffset').checked) $('externalValue').value=''
        if(!$('externalText').value && !$('externalValue').value) observed=''
        else if(!observed) observed=new Date(Date.now()+8*3600000).toISOString().slice(0,16).replace('T',' ')
        changed(false)
      }
    }
  }
  function options(version,policy) {
    if(!FolkContext.isFusion(version)) return {}
    const enabled=$('externalOn').checked && $('useOffset').checked
    return {policy,casting:mode(),report:mode()==='numbers'?[$('reportUpper').value,$('reportLower').value]:null,
      external:{text:$('externalText').value,time:observed,enabled,value:enabled?$('externalValue').value:null}}
  }
  function formula(g) {
    return `<p>报数起卦　上卦数 ${g.report[0]}，下卦数 ${g.report[1]}。各除以八，依次取 ${g.upper}、${g.lower}。两数和 ${g.total} 除以六取 ${g.line}，余零用除数。</p>
      <p>${g.name} · ${g.lineName}动，互卦${g.mutual.name}，变为${g.changed}。不加时辰，所选时刻只用于岁运和卦气。</p>`
  }
  function tables() {
    const {earlier,later,luoshu}=FolkMapping.referenceTables
    const order=text=>[...text].map((label,i)=>label+(i+1)).join('、')
    return `<details><summary>河图与卦序对照</summary>
      <p>河图　1、6 水，2、7 火，3、8 木，4、9 金，5、10 土。超过 10 按个位延伸，0 尾归土。</p>
      <p>先天卦序　${order(earlier)}</p><p>后天配数　${order(later)}</p>
      <p>洛书九宫　${luoshu.map(row=>row.join(' ')).join(' ／ ')}</p>
      <small>只用河图对应及尾数延伸来定候选五行。卦序与洛书仅供对照。</small></details>`
  }
  function paths(ctx,g) {
    const ref=i=>FolkMeihua.trigrams[i-1]+FolkMeihua.trigramElements[i-1]
    return `<details class="reason-summary fusion-paths">
      <summary>三条取象路径 · ${names[ctx.policy]} · ${ctx.casting==='numbers'?'报数':'时间'}起卦</summary>
      <p>主象　${g.name}，体${ref(g.body)}、用${ref(g.use)}，${g.relation}。${g.lineName}动，变用${ref(g.newUse)}。</p>
      <p>过程　由${g.mutual.source}取互，第三步看下互${ref(g.mutual.lower)}，第四步看上互${ref(g.mutual.upper)}。</p>
      <p>外应　${ctx.offset?'只在同序组内偏移 '+ctx.offset+' 位。':'不改变同序位置。'}<span data-note></span></p>
      ${tables()}
      <small>七步各自重排，只有同序组内使用动爻和区内步号。日期不直接相加。</small>
    </details>`
  }
  function fillNote(root,ctx){
    const target=root.querySelector('[data-note]')
    // 观察是用户原文，只能以文本节点显示，不能进入 HTML 或档案。
    if(target && ctx.external?.text) target.textContent=ctx.external.time+'　'+ctx.external.text
  }
  function refinement(s,r,chosen) {
    const f=s.refinement
    const [status,original,final]=FolkReading.refinementLines(s)
    const primary=r.ctx.policy==='combined'?'综合不分主次':names[r.ctx.policy]+chosen.decision.directions[r.ctx.policy]
    const day=['在前','居中','在后'][chosen.keys[3]]
    return `${FolkReaderView.climateNote(r,f.reason)}
      ${s.version==='fusion-2.1'?'<p>调候复核 · '+r.climateNeed.status+'。'+r.baziVerdict.reason+'</p>':''}
      <p>原组四列同序　融合类别「${chosen.decision.category}」，主术方向「${primary}」，当步取象${chosen.keys[2]?'不同':'相同'}，流日细分${day}。</p>
      <div class="refinement" data-changed="${f.changed}"><b>${status}</b>
        <p>${original}</p><p>${final}</p></div>
      <details><summary>核对${r.baziVerdict?'八字裁决':'调候'}规则与事实</summary>
        <small>${f.ruleId} · ${f.revision} · ${f.reasonCode}</small>
        <small>${f.sourceIds.join('、')}</small><small>${f.factIds.join('、')}</small>
      </details>`
  }
  function describe(s,r) {
    const keys=item=>s.refinement?'<small>原四列　'+item.keys.join(' / ')+' · 扶抑'+item.decision.directions.bazi+'。'+item.dayReason+'</small>':''
    const rows=s.ranked.map(item=>`<div class="option-row"><b>${pad(item.value)} · ${item.element}</b>　${item.decision.category}${keys(item)}
      <small>${item.keys[2]?'与当步卦不同':'同当步卦'} · ${item.value===s.value?'本步取出':item.skipReason}</small></div>`).join('')
    const chosen=s.ranked.find(x=>x.value===s.value)
    const basis=r.baziVerdict?'八字裁决的优先五行':s.version==='fusion-1.2'?'待补五行':'调候首用'
    const source=chosen.sourceId==='mapping-hetu'?'河图本数':'软件按河图延伸的尾数'
    const primary=r.ctx.policy==='combined'?'综合 · 不分主次':names[r.ctx.policy]+'为主 · '+s.decision.directions[r.ctx.policy]
    return `<section class="fusion-step" data-step-id="${s.id}">
      <div class="trace-title"><b>${pad(s.value)} 的由来</b><span>${s.zone}第 ${s.step} 次 · 第 ${s.ordinal} 步</span></div>
      <h3>${s.stage} · ${s.trigramName}${s.element}</h3><p>${s.spec.reason}</p>
      ${s.refinement?refinement(s,r,chosen):''}
      <p>${s.zone}剩余 ${s.poolLength} 个，${s.refinement?'最终组':'最高同序组'}有 ${s.group.length} 个。</p>
      <div class="same">${s.group.map(v=>v===s.value?`<b>${pad(v)}</b>`:`<span>${pad(v)}</span>`).join('')}</div>
      <p>动爻 ${s.line}，区内第 ${s.step} 步，外应偏移 ${s.offset}。<br>1 ＋（${s.line} − 1 ＋ ${s.step} − 1 ＋ ${s.offset}）除以 ${s.group.length} 的余数，取第 ${s.index} 位。</p>
      <p>${pad(s.value)} 按${source}属${s.numberElement}。本步${chosen.keys[2]?'不匹配':'匹配'}卦五行，列为${s.decision.category}。</p>
      <small>${primary}。${chosen.dayReason}</small>
      <details><summary>本轮排序变化与未取原因</summary><p>${s.changeReason}</p>${s.refinement?'<small>原四列依次为融合类别、主术方向、当步取象、流日细分。各列数字越小越靠前，四列相同才并列。</small>':''}${rows}</details>
      ${FolkFusionView.explain(s.decision,s.numberElement,'all',r)}
      <small>按类别、主术、当步卦五行、流日依次比较。${s.refinement?basis+'只在原组内细分，八字仍按扶抑给出一个方向。':'调候、跨术关系与原文只作解释。'}</small>
    </section>`
  }
  return {bind,reset,sync,options,formula,describe,paths,fillNote}
})()
