// 一律使用合成资料，以 file:// 断网检查核盘、七步和退回。
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const url=pathToFileURL(join(__dirname,'../index.html')).href
const version='fusion-1.1'
const option='#ruleVersion option[value="'+version+'"]'
const pad=v=>String(v).padStart(2,'0')
const oldD=['14','19','24','29','31','01','09']
const newD=['04','19','29','31','34','04','09']
const noOverflow=async p=>assert.ok(await p.evaluate(()=>{
  const dialog=document.getElementById('dialog')
  return document.documentElement.scrollWidth<=innerWidth && (!dialog.open || dialog.scrollWidth<=dialog.clientWidth)
}))
async function session(browser,width,missing,check){
  const p=await browser.newPage({offline:true,viewport:{width,height:930},
    timezoneId:width===390?'Asia/Shanghai':'America/New_York'})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error') errors.push(e.text())})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  if(missing){
    const file=missing==='revision'?'rule-versions':missing
    const body=missing==='revision'?
      require('node:fs').readFileSync(join(__dirname,'../rule-versions.js'),'utf8').replace("'choice-1'","'unknown'"):
      '/* missing */'
    await p.route('**/'+file+'.js',r=>r.fulfill({contentType:'application/javascript',body}))
  }
  await p.clock.install({time:new Date('2026-12-29T00:00:00Z')})
  await p.goto(url)
  assert.match(await p.textContent('#content'),/classic-1/)
  await p.click('#dateModes label:has([value=custom])')
  await p.fill('#targetDate','2025-11-01')
  await p.fill('#birth','2000-02-05')
  await p.fill('#clock','12:00')
  await p.locator('.timeMode label').last().click()
  await p.locator('.gender label').last().click()
  await p.click('#profile [type=submit]')
  assert.equal(await p.inputValue('#ruleVersion'),'fusion-1')
  assert.equal(await p.locator(option).count(),1)
  await check(p)
  await noOverflow(p)
  assert.equal(await p.evaluate(()=>localStorage.length),0)
  assert.deepEqual(errors,[])
  await p.close()
}

async function upgrade(p){
  const balls=p.locator('.ball')
  const close=()=>p.keyboard.press('Escape')
  const enter=selector=>p.locator(selector).press('Enter')
  const read=selector=>p.locator(selector).textContent()
  const select=value=>p.selectOption('#ruleVersion',value)
  const clear=async()=>{
    assert.equal(await p.locator('.ball,.refinement,#localReading').count(),0)
    assert.equal(await read('#dialogBody'),'')
  }
  await select(version)
  await clear()
  assert.match(await read('#content .climate-note'),/扶抑方向.*调候首用.*辛金/s)
  for(const [button,panel] of [['#readBazi','#bzReading'],['#readFusion','#fxReading'],['#readReport','#localReading']]){
    await enter(button)
    if(button==='#readBazi'){
      await enter('[data-bazi=schools]')
      await enter('[data-school=seasonal]')
    }
    const intro=await read(panel)
    assert.match(intro,/调候首用.*辛金/s)
    assert.doesNotMatch(intro,/调候只供对照|本步采用|最终位置|细分前|undefined|NaN/)
    await noOverflow(p)
    await close()
  }
  await enter('#generate')
  assert.deepEqual(await balls.allTextContents(),newD)
  assert.match(await read('#reportPanel'),/第 3、5、7 步.*细分/)
  const traces=[]
  for(const [i,n] of [19,29,4,31,34,9,4].entries()){
    const zone=i<5?'前区':'后区'
    await enter('.ball[aria-label="'+zone+' '+pad(n)+'"]')
    const trace=await read('#trace')
    assert.ok(trace.includes('第 '+(i+1)+' 步'))
    assert.match(trace,/扶抑方向.*调候首用.*细分前.*细分后.*最终位置/s)
    assert.match(trace,/融合类别.*主术方向.*当步取象.*流日细分/s)
    assert.doesNotMatch(trace,/调候、跨术关系与原文只作解释|undefined|NaN|\[object Object\]/)
    const line=await read('#trace .refinement')
    assert.match(line,[2,4,6].includes(i)?/本步采用/:/本步未采用/)
    assert.ok(line.includes('取 '+pad(n)))
    traces.push(line)
  }
  assert.match(traces[2],/细分前.*第 6 位.*14.*细分后.*04 09 14 24 34.*第 1 位.*04/s)
  assert.match(traces[6],/01 04 06 11.*细分后.*04/s)
  await enter('#trace .refinement + details summary')
  assert.match(await read('#trace .refinement + details'),/qtbj\.癸寅/)
  await noOverflow(p)
  await enter('#allSteps')
  assert.match(await read('#dialogBody'),/七步复算一致/)
  assert.deepEqual(await p.locator('#dialogBody .record .refinement').allTextContents(),traces)
  await noOverflow(p)
  await close()
  await enter('#readReport')
  const mapping=p.locator('.reading-part').nth(3)
  await mapping.locator('summary').press('Enter')
  const report=await mapping.textContent()
  const compact=s=>s.replace(/\s+/g,'')
  for(const line of traces) assert.ok(compact(report).includes(compact(line)))
  await mapping.locator('[data-source="qtbj.癸寅"]').press('Enter')
  assert.match(await read('#sourceDetail'),/癸水/)
  await noOverflow(p)
  await close()
  // 模拟发现第七步记录损坏，必须先清空旧号码和报告，再允许人工切回旧版。
  await p.evaluate(()=>{
    const original=FolkReplay.replay
    FolkReplay.replay=(ctx,readings,steps)=>{
      FolkReplay.replay=original
      return original(ctx,readings,steps.map((s,i)=>i===6?{...s,value:0}:s))
    }
  })
  await enter('#allSteps')
  assert.match(await read('#dialogBody'),/第 7 步.*清除/)
  assert.equal(await balls.count(),0)
  await close()
  await enter('#readReport')
  assert.match(await read('#localReading'),/未生成/)
  await close()
  await select('fusion-1')
  await clear()
  assert.equal(await p.locator('.climate-note').count(),0)
  await enter('#generate')
  assert.deepEqual(await balls.allTextContents(),oldD)
  assert.doesNotMatch(await read('#reportPanel'),/首用细分/)
  await enter('#readReport')
  assert.doesNotMatch(await read('#localReading'),/fusion-1\.1|首用细分|本步采用|最终位置/)
  await close()
  await enter('#return')
  await select(version)

  // 原池和前六步都相同，唯独第七步由 06 改取 09。
  await p.fill('#targetDate','2025-11-25')
  for(const v of ['fusion-1',version]){
    await select(v)
    await enter('#generate')
    await enter('#allSteps')
    assert.match(await read('#dialogBody'),/七步复算一致/)
    const steps=await p.locator('#dialogBody .record .trace-title b').allTextContents()
    assert.deepEqual(steps.map(t=>t.slice(0,2)),['21','31','06','26','16','04',v===version?'09':'06'])
    if(v===version){
      const rows=await p.locator('#dialogBody .refinement').allTextContents()
      assert.deepEqual(rows.map(line=>line.includes('本步采用')),[false,false,false,false,false,false,true])
    }
    await close()
    await enter('#return')
  }

  await p.fill('#targetDate','2025-11-01')
  await p.check('#externalOn')
  await p.check('#useOffset')
  await p.fill('#externalValue','3')
  await enter('#generate')
  assert.match(await read('#reportPanel'),/第 3 步.*取值不变/)
  await enter('.ball[aria-label="前区 24"]')
  assert.match(await read('#trace .refinement'),/组已缩小，取值不变/)
  await p.uncheck('#externalOn')
  await clear()
  await p.fill('#birth','2000-08-16')
  await p.fill('#clock','04:00')
  await enter('#profile [type=submit]')
  await enter('#readFusion')
  assert.match(await read('#fxReading'),/八字内部分歧/)
  await enter('[data-cell="水.all"]')
  assert.match(await read('#fxDetail'),/仅有制约/)
  await close()
  await enter('#generate')
  assert.deepEqual(await balls.allTextContents(),['03','13','18','23','28','02','07'])
  assert.match(await read('#reportPanel'),/七步均未采用首用细分/)
  await enter('#allSteps')
  assert.equal(await p.locator('#dialogBody .refinement').filter({hasText:'本步未采用'}).count(),7)
  await close()

  await p.check('#externalOn')
  await p.fill('#externalText','仅本次观察')
  await p.check('#useOffset')
  await p.fill('#externalValue','9999')
  await enter('#generate')
  assert.match(await read('#trace'),/偏移 9999/)
  await p.selectOption('#castingMode','numbers')
  await clear()
  assert.ok(await p.isDisabled('#useOffset'))
  assert.equal(await p.inputValue('#externalValue'),'')
  await p.fill('#reportUpper','8')
  await p.fill('#reportLower','16')
  assert.equal(await p.inputValue('#ruleVersion'),version)
  await p.selectOption('#fusionPolicy','bazi')
  await clear()
  await enter('#generate')
  assert.match(await read('#trace'),/偏移 0.*八字为主/s)
  await enter('#readReport')
  assert.doesNotMatch(await read('#localReading'),/仅本次观察/)
  await close()
  await p.fill('#reportUpper','32')
  await clear()
  await select('core-2.1')
  assert.equal(await p.inputValue('#castingMode'),'time')
  assert.equal(await p.inputValue('#reportUpper'),'')
  assert.equal(await p.inputValue('#externalText'),'')
  await p.selectOption('#castingMode','numbers')
  await p.fill('#reportUpper','8')
  await p.fill('#reportLower','16')
  assert.equal(await p.inputValue('#ruleVersion'),'fusion-1')
  await select(version)
  await enter('#generate')
  await enter('#readReport')
  await p.clock.fastForward('16:00:01')
  await clear()
  assert.equal(await p.inputValue('#reportUpper'),'')
}

async function run(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true})
  try{
    for(const width of [1366,390]){
      await session(browser,width,null,upgrade)
      console.log('Offline 1.1, all seven steps, version switching and cleanup passed',width)
    }
    for(const missing of ['rule-versions','climate-choice','revision','climate']){
      await session(browser,390,missing,async p=>{
        if(missing==='climate'){
          await p.selectOption('#ruleVersion',version)
          await p.click('#generate')
          await p.click('#allSteps')
          assert.match(await p.textContent('#dialogBody'),/七步复算一致/)
          assert.equal(await p.locator('#dialogBody .refinement').filter({hasText:'本步未采用'}).count(),7)
          await p.keyboard.press('Escape')
        } else {
          // isDisabled() 对 option 可能只报告父 select 的状态。核对原生属性及实际键盘选择。
          assert.ok(await p.locator(option).evaluate(el=>el.disabled))
          assert.match(await p.textContent('#content'),/1\.1.*不可用/)
          await p.press('#ruleVersion','ArrowDown')
          assert.equal(await p.inputValue('#ruleVersion'),'core-2.1')
          await p.selectOption('#ruleVersion','fusion-1')
          await p.click('#generate')
        }
        assert.deepEqual(await p.locator('.ball').allTextContents(),oldD)
        await p.click('#return')
        await p.selectOption('#ruleVersion','fusion-1')
        await p.click('#generate')
        await p.click('#allSteps')
        assert.match(await p.textContent('#dialogBody'),/七步复算一致/)
      })
      console.log('Missing '+missing+' handled')
    }
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
