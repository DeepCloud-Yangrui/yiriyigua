'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {all,lookup} = require('../lines')
const {deriveGua} = require('../meihua')

test('卦爻位置匹配 · 经文中的爻题与 64 个上下卦的阴阳逐一相符',()=>{
  assert.equal(all.length,384)
  assert.equal(new Set(all.map(row=>row.id)).size,384)
  assert.equal(new Set(all.map(row=>row.name)).size,64)
  for (let upper=1; upper<=8; upper++) {
    for (let lower=1; lower<=8; lower++) {
      for (let line=1; line<=6; line++) {
        const gua=deriveGua(upper,lower,line)
        const row=lookup(gua.name,line)
        assert.ok(row,gua.name+gua.lineName)
        assert.equal(row.id,'zhouyi-'+gua.name+'-'+line)
        assert.equal(row.name,gua.name)
        assert.equal(row.line,line)
        assert.equal(row.title,gua.lineName,row.id)
        assert.equal(row.lineNature,gua.lineNature,row.id)
        assert.ok(row.source.includes(row.name) && row.source.includes(row.title),row.id)
      }
    }
  }
})

test('按上下经定位到具体版本，短引和自撰线索分别存放',()=>{
  assert.ok(Object.isFrozen(all))
  for (const [index,row] of all.entries()) {
    assert.ok(Object.isFrozen(row))
    assert.equal(row.line,index%6+1)
    assert.equal(lookup(row.name,row.line),row)
    assert.equal(row.book,'周易')
    assert.ok(row.chapter.startsWith(index<180?'上经':'下经'))
    assert.ok(row.locator.includes(row.title))
    assert.match(row.version,/维基文库.*\d{6,}/)
    assert.match(row.license,/公版|公有领域/)
    assert.equal(row.review,'已核对',row.id)
    assert.ok(row.quote.length>0 && row.quote.length<=24,row.id)
    assert.ok(row.meaning.length>=6 && row.meaning!==row.quote,row.id)
    assert.doesNotMatch(JSON.stringify(row),/https?:|<\/?\w/)
  }
  // 独立对照经文，覆盖两个经卷的首尾、纯卦及样例 A。
  for (const [name,line,title,snippet] of [
    ['乾为天',1,'初九','潜龙'],['坤为地',6,'上六','龙战'],
    ['离为火',6,'上九','王用'],['泽山咸',1,'初六','咸其拇'],
    ['火泽睽',4,'九四','交孚'],['火水未济',6,'上九','饮酒']
  ]) {
    const row=lookup(name,line)
    assert.equal(row.title,title)
    assert.ok(row.quote.includes(snippet),row.id)
  }
})

test('拒绝缩写、隐式类型转换和越界，不把用九、用六混进六爻',()=>{
  for (const line of [0,7,1.5,'1',true,NaN,null,undefined]) assert.equal(lookup('乾为天',line),null)
  for (const name of ['乾','火泽睽 ',['乾为天'],'toString',null]) assert.equal(lookup(name,1),null)
})
