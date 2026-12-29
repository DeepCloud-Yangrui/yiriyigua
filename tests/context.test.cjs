const test = require('node:test')
const assert = require('node:assert/strict')
const {dayStatus,resolveTarget} = require('../schedule')
const {makeContext} = require('../context')
const sample = Object.freeze({date:'2000-08-16',time:'04:00',gender:'女',mode:'clock'})
const now=Date.parse('2026-12-23T00:00:00Z')

test('同一天三个入口相同，日期来源只作说明，保留午时与独立出生时刻',()=>{
  for (const dateMode of ['daily','next','custom']) {
    const at=dateMode==='next'?now-86400000:now
    const target=resolveTarget(dayStatus(at),dateMode,'2026-12-23')
    const ctx=makeContext(sample,target,{dateMode},at)
    assert.equal(ctx.dateMode,dateMode)
    assert.deepEqual([ctx.date,ctx.time,ctx.hour,ctx.minute,ctx.index,ctx.hourNumber],['2026-12-23','12:00',12,0,6,7])
    assert.deepEqual([ctx.birth.date,ctx.selected.hour,ctx.gender,ctx.mode],['2000-08-16',4,'女','clock'])
    assert.deepEqual(ctx.chart.pillars,['庚辰','甲申','丙午','庚寅'])
    assert.deepEqual([ctx.version,ctx.school,ctx.policy,ctx.casting,ctx.offset],['fusion-2.0','balance','combined','time',0])
  }
})
test('切换目标日可复用原命盘，禁止把旧盘改作另一时间口径',()=>{
  const a=makeContext({...sample,longitude:105,time:'00:25'},'2025-11-01',{mode:'solar'},now)
  const b=makeContext(a.chart,'2025-11-30',{},now)
  assert.equal(b.chart,a.chart)
  assert.equal(b.date,'2025-11-30')
  assert.deepEqual([a.birth.date,a.selected.date,b.mode],['2000-08-16','2000-08-15','solar'])
  assert.throws(()=>makeContext(a.chart,b.date,{mode:'clock'},now),/口径/)
})
test('出生校验依赖显式时钟，默认时钟只读一次，不以当前本机时区切日',()=>{
  const at=Date.parse('2000-08-15T20:00:00Z')
  assert.throws(()=>makeContext(sample,'2025-11-01',{},at-1),/晚于/)
  const read=Date.now
  let count=0
  try {
    Date.now=()=>{count++; return at}
    makeContext(sample,'2025-11-01')
    assert.equal(count,1)
  } finally { Date.now=read }
})
test('上下文与日程共用日期范围，错误日期和未知规则不能静默回退',()=>{
  for(const date of ['1901-01-01','2100-12-31'])
    assert.equal(makeContext(sample,date,{},now).date,date)
  for(const target of [null,{},'1900-12-31','2101-01-01',{date:'2025-02-29'},'2025-1-1'])
    assert.throws(()=>makeContext(sample,target,{},now),/日期/)
  for(const version of ['none',null,''])
    assert.throws(()=>makeContext(sample,'2025-11-01',{version},now),/版本/)
  assert.throws(()=>makeContext(sample,'2025-11-01',{dateMode:'unavailable'},now),/日期/)
  assert.throws(()=>makeContext(sample,'2025-11-01',{mode:null},now),/口径/)
  assert.throws(()=>makeContext(sample,'2025-11-01',{school:'seasonal'},now),/扶抑/)
})
