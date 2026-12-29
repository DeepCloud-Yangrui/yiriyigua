// 一律使用合成资料，以 file:// 断网检查核盘、七步和退回。
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const url=pathToFileURL(join(__dirname,'../index.html')).href
const version='fusion-2.1'
const option='#ruleVersion option[value="'+version+'"]'
const noOverflow=async p=>assert.ok(await p.evaluate(()=>{
  const dialog=document.getElementById('dialog')
  return document.documentElement.scrollWidth<=innerWidth && (!dialog.open || dialog.scrollWidth<=dialog.clientWidth)
}))
async function session(browser,width,missing,timezoneId='Asia/Shanghai'){
  const p=await browser.newPage({offline:true,viewport:{width,height:930},
    timezoneId})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error') errors.push(e.text())})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  if(missing){
    const mismatch=['revision','conditionRevision'].includes(missing)
    const file=mismatch?'rule-versions':missing
    const body=mismatch?require('node:fs').readFileSync(join(__dirname,'../rule-versions.js'),'utf8')
      .replace(missing==='revision'?"'verdict-2'":"'conditions-2'","'stale'"):'/* missing */'
    await p.route('**/'+file+'.js',r=>r.fulfill({contentType:'application/javascript',body}))
  }
  await p.clock.install({time:new Date('2026-12-29T00:00:00Z')})
  await p.goto(url)
  assert.match(await p.textContent('#content'),/classic-1/)
  await p.click('#dateModes label:has([value=custom])')
  await p.fill('#targetDate','2025-11-01')
  await p.fill('#birth','1973-05-10')
  await p.fill('#clock','00:00')
  await p.locator('.timeMode label').last().click()
  await p.locator('.gender label').last().click()
  await p.click('#profile [type=submit]')
  const select=v=>p.selectOption('#ruleVersion',v)
  const enter=s=>p.locator(s).press('Enter')
  const read=()=>p.textContent('#content .climate-need')
  const clear=async()=>{
    assert.equal(await p.locator('.ball,.refinement,#localReading').count(),0)
    assert.equal(await p.textContent('#dialogBody'),'')
  }
  assert.equal(await p.inputValue('#ruleVersion'),version)
  const options=await p.locator('#ruleVersion option').evaluateAll(list=>list.map(o=>o.value))
  assert.deepEqual(options,[version,'fusion-2.0','fusion-1.2','fusion-1.1','fusion-1','core-2.1','classic-1'])
  assert.equal(await p.inputValue('#fusionPolicy'),'combined')
  assert.equal(await p.locator(option).evaluate(el=>el.disabled),!!missing)
  if(missing){
    assert.match(await p.textContent(option),/不可用/)
    assert.match(await p.textContent('#fusionReason'),/2\.1.*不可用.*fusion-1.*手动/)
    assert.ok(await p.isDisabled('#generate'))
    await clear()
    await select('fusion-2.0')
    assert.ok(await p.isEnabled('#generate'))
    assert.doesNotMatch(await read(),/conditions-2/)
    await enter('#generate')
    assert.deepEqual(await p.locator('.ball').allTextContents(),['05','15','20','25','30','05','10'])
  }else{
    assert.match(await p.textContent(option),/2\.1.*默认/)
    assert.equal(await p.locator('#ruleVersion option').filter({hasText:'默认'}).count(),1)
    let first
    for(const v of [version,'fusion-2.0',version]){
      // 第一次直接生成，以实际七步结果验证默认入口。
      if(first) await select(v)
      await clear()
      if(v===version) assert.match(await read(),/调候复核.*conditions-2.*丙巳.*候补/s)
      else assert.doesNotMatch(await read(),/conditions-2/)
      await enter('#generate')
      const balls=await p.locator('.ball').allTextContents()
      assert.deepEqual(balls,['05','15','20','25','30','05',v===version?'09':'10'])
      if(v===version){
        if(first) assert.deepEqual(balls,first)
        first=balls
      }
      await enter('#allSteps')
      assert.match(await p.textContent('#dialogBody'),/七步复算一致/)
      assert.equal(await p.locator('#dialogBody .refinement').count(),7)
      if(v===version) assert.match(await p.textContent('#dialogBody'),/调候复核.*原组.*最终组/s)
      await noOverflow(p)
      await p.keyboard.press('Escape')
      await enter('#return')
    }
    await p.selectOption('#castingMode','numbers')
    await clear()
    await p.selectOption('#castingMode','time')
    await enter('#generate')
    await enter('#return')
    await p.check('#externalOn')
    await clear()
    await p.uncheck('#externalOn')
    await enter('#generate')
    await p.fill('#targetDate','2025-11-15')
    await clear()
  }
  await noOverflow(p)
  assert.deepEqual(errors,[])
  await p.close()
}
async function run(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true})
  try{
    for(const w of [1366,390]) for(const zone of ['Asia/Shanghai','America/New_York']) await session(browser,w,null,zone)
    for(const module of ['climate-evidence','climate-predicates','climate-rules-v2','climate-need-v2','revision','conditionRevision'])
      await session(browser,1366,module)
    console.log('2.1 断网核对通过，桌面和手机切换复算、四处缺件及错版回退均通过')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
