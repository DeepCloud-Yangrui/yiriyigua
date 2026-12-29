'use strict'

const FolkElements = (() => {
  const elements = Object.freeze(['木','火','土','金','水'])
  const generates = Object.freeze({木:'火',火:'土',土:'金',金:'水',水:'木'})
  const controls = Object.freeze({木:'土',土:'水',水:'火',火:'金',金:'木'})

  function wrap(x,n) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(n) || n<1)
      throw Error('一基取余需要整数和正整数除数')
    const r = x % n
    return r>0 ? r : r+n
  }

  function relationOf(self, other) {
    if (!elements.includes(self) || !elements.includes(other)) throw Error('五行无效')
    if (self===other) return '同我'
    if (generates[other]===self) return '生我'
    if (generates[self]===other) return '我生'
    return controls[self]===other ? '我克' : '克我'
  }

  // core-2.1 软件计分。按关系分组，每个五行只进入一边，平分时不偏移。
  function balanceOf(score,dayElement) {
    if (elements.some(e=>!Number.isFinite(score?.[e]) || score[e]<0)) throw Error('五行计分无效')
    const byRelation=Object.fromEntries(elements.map(e=>[relationOf(dayElement,e),e]))
    const supportElements=[byRelation.同我,byRelation.生我]
    const drainElements=[byRelation.我生,byRelation.我克,byRelation.克我]
    const sum=list=>list.reduce((n,e)=>n+score[e],0)
    const support=sum(supportElements), drain=sum(drainElements)
    const strength=support===drain?'相当':support>drain?'偏旺':'偏弱'
    const useful=support===drain?[]:support>drain?drainElements:supportElements
    const avoid=support===drain?[]:support>drain?supportElements:drainElements
    return {supportElements,drainElements,support,drain,strength,useful,avoid}
  }
  return {elements, generates, controls, wrap, relationOf, balanceOf}
})()
if (typeof module !== 'undefined') module.exports = FolkElements
