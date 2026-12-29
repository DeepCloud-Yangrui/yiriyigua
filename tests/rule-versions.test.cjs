'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {gunzipSync}=require('node:zlib')
const {getRulePack,isFusion,fusionVersions,available}=require('../rule-versions')
const frozen=require('./fixtures/replay-fusion-1.json')
const {makeContext}=require('../context')
const {collect}=require('../fusion')
const {replay}=require('../replay')
const now=Date.UTC(2026,11,29)
const ctx=version=>makeContext(frozen.birth,frozen.date,{version},now)

test('版本和规则修订精确匹配，名称相近也不能绕过入口',()=>{
  assert.equal(isFusion('fusion-1.1'),true)
  assert.equal(isFusion('classic-1'),false)
  assert.equal(isFusion('core-2.1'),false)
  assert.ok(Object.isFrozen(fusionVersions))
  for (const v of ['',null,undefined,'snapshot-74bbf31','__proto__','fusion-2','fusion-1.10','fusion-1.1 ','fusion-3', ['fusion-1']]) {
    assert.equal(isFusion(v),false)
    assert.equal(available(v),false)
    assert.throws(()=>getRulePack(v))
    if(v!==undefined) assert.throws(()=>ctx(v))
  }
  for(const v of fusionVersions){
    const pack=getRulePack(v)
    assert.equal(pack.version,v)
    assert.equal(getRulePack(v),pack)
    assert.ok(Object.isFrozen(pack) && pack.revision && pack.strategy)
    assert.equal(available(v),true)
  }
})
test('改动前的原始七步能完整复算，换规则或换上下文都拒绝',()=>{
  assert.equal(frozen.base,'3a1c713d7c354c6a36ed80b3520ecccf91de53b2')
  const steps=JSON.parse(gunzipSync(Buffer.from(frozen.stepsGzip,'base64')))
  const c=ctx(frozen.version), r=collect(c)
  assert.deepEqual(replay(c,r,steps).steps,steps)
  assert.deepEqual(steps.map(s=>s.value),[18,28,3,23,13,2,7])
  for (const v of fusionVersions.slice(1)) {
    assert.throws(()=>replay(c,r,steps,getRulePack(v)))
    assert.throws(()=>replay(ctx(v),r,steps))
    assert.throws(()=>replay(ctx(v),collect(ctx(v)),steps))
  }
})

test('默认版 2.1 精确匹配两处修订与底本',()=>{
  const {supports}=require('../climate-choice')
  const pack=getRulePack('fusion-2.1')
  assert.deepEqual(pack,{version:'fusion-2.1',revision:'verdict-2',strategy:'verdict',conditionRevision:'conditions-2',
    isFusion:true,climateRevision:'qtbj-2294674',casting:['time','numbers']})
  assert.ok(supports(pack))
  for (const change of [{revision:'verdict-1'},{conditionRevision:'conditions-1'},{climateRevision:'unknown'}])
    assert.equal(supports({...pack,...change}),false)
})
