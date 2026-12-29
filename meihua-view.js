'use strict'

const FolkMeihuaView = (() => {
  const {trigrams,trigramElements,readMeihua} = (typeof FolkMeihua==='undefined'?{}:FolkMeihua)
  const label=i=>trigrams[i-1]+trigramElements[i-1]
  function detail(g,ctx,symbol,formula){
    const reading=readMeihua(g,ctx)
    if(reading.status==='不可用') throw Error(reading.warnings.join('。')||'当前时刻无法解读')
    const {season,relations,lineEntry:entry}=reading.facts
    const hu=g.mutual
    const figure=(title,name,bits,line)=>`<div><small>${title}</small>${symbol(bits,line)}<b>${name}</b></div>`
    const lineCard=entry?`<div class="read-quote"><small>${entry.source} · 经文短引</small>
      <b>${entry.quote}</b><p>白话解读　${entry.meaning}</p></div>`:
      `<p class="muted">《周易》${g.name} · ${g.lineName} 的爻辞尚未收录。</p>`
    return `<div class="read-section">
      <div class="triad">
        ${figure('本卦',g.name,g.bits,g.line)}
        ${figure('互卦',hu.name,hu.bits)}
        ${figure('变卦',g.changed,g.after,g.line)}
      </div>
      <div class="read-tabs">
        <button id="byStage" aria-pressed="true" aria-controls="stages">按阶段查看</button>
        <button id="byLine" aria-pressed="false" aria-controls="lineView">按爻查看</button>
      </div>
      <div id="stages">
        <h3>本卦 · ${g.relation}</h3>
        <p>${g.lineName}动，${g.line<=3?'上':'下'}卦${label(g.body)}为体，${label(g.use)}为用。</p>
        <h3>互卦 · ${hu.name}</h3>
        <p>取${hu.source}二三四爻作下互${label(hu.lower)}，${relations.lower.relation}。三四五爻作上互${label(hu.upper)}，${relations.upper.relation}。</p>
        ${hu.source==='变卦'?'<p>乾坤按变卦取互。若直接取本卦中四爻，则为'+g.ordinaryMutual.name+'。</p>':''}
        <h3>变卦 · ${relations.changed.relation}</h3>
        <p>体仍为${label(g.body)}。第 ${g.line} 爻由${g.lineNature}转${g.bits[g.line-1]?'阴':'阳'}，用卦从${label(g.use)}变为${label(g.newUse)}。</p>
      </div>
      <div id="lineView" hidden>
        <div class="yao-caption"><b>爻位</b><b>本卦</b><b>变卦</b><b>取互来源</b></div>
        ${[5,4,3,2,1,0].map(i=>`<div class="yao-row ${g.line===i+1?'moving':''}">
          <b>${['初','二','三','四','五','上'][i]}${g.line===i+1?'动':''}</b>
          ${symbol([g.bits[i]])}${symbol([g.after[i]])}
          <span>${['—','下互','下互、上互','下互、上互','上互','—'][i]}</span></div>`).join('')}
        <small>自下往上读，实线为阳，断线为阴。本次取互使用${hu.source}。</small>
      </div>
      ${lineCard}
      <h3>时令 · ${season.branch}月属${season.element}</h3>
      <p>体卦${label(g.body)}${season.body}，用卦${label(g.use)}${season.use}。按交节定月，不参与七步偏移。</p>
      <details><summary>查看起卦算式和约定</summary>${formula}
        <small>取象依据 · 《梅花易数》卷一、卷二。时令分组与取数方式按本项目约定。午时固定起卦只会出现 8 种本卦、24 种本卦与动爻组合。</small></details>
    </div>`
  }
  function bind(){
    function change(byLine){
      document.getElementById('stages').hidden=byLine
      document.getElementById('lineView').hidden=!byLine
      document.getElementById('byLine').setAttribute('aria-pressed',String(byLine))
      document.getElementById('byStage').setAttribute('aria-pressed',String(!byLine))
    }
    document.getElementById('byStage').onclick=()=>change(false)
    document.getElementById('byLine').onclick=()=>change(true)
  }
  return {detail,bind}
})()
