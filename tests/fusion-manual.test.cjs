const test=require('node:test')
const assert=require('node:assert/strict')
const {makeContext}=require('../context')
const F=require('../fusion')
const A={date:'2000-08-16',time:'04:00',gender:'女'}
const B={date:'2000-08-02',time:'16:00',gender:'女'}
// 手工逐格推演。木火土金水，分别按原体、原用、变后用。
const expected=[
  [A,'2025-11-01',['单冲冲制制','同同制制制','冲同制制制']],
  [B,'2025-11-01',['单冲同制制','同冲单制制','冲冲单制制']],
  [A,'2025-11-30',['单冲冲制冲','同单制制冲','冲同制制冲']]
]
test('三术对照 A、B、C 三种参照的 45 格独立手算',()=>{
  const symbol={单方支持:'单',一致支持:'同',存在冲突:'冲',仅有制约:'制',全部中性:'中',资料不足:'缺'}
  for(const [birth,date,rows] of expected){
    const readings=F.collect(makeContext(birth,date))
    assert.deepEqual(readings.missing,[])
    const actual=[1,6,7].map(i=>[...'木火土金水'].map(e=>{
      const opinions=F.opinions(readings,i===1?'front':'back',i,e)
      const d=F.resolveOpinions(opinions)
      for(const rule of ['bazi','ziwei','meihua']) assert.equal(F.resolveOpinions(opinions,rule).category,d.category)
      return symbol[d.category]
    }).join(''))
    assert.deepEqual(actual,rows)
  }
})
