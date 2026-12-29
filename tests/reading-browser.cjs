// End-to-end checks for the offline reader and stale-state boundaries.
const {chromium}=require('playwright-core')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href
async function run(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true})
  try{
    for(const width of [1366,390]){
      const p=await browser.newPage({viewport:{width,height:920},offline:true,timezoneId:'Europe/Berlin'})
      p.setDefaultTimeout(4000)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
      p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
      await p.clock.install({time:new Date('2026-12-21T05:00:00Z')})
      await p.goto(url)
      const text=s=>p.locator(s).textContent()
      const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
        (!document.querySelector('#dialog').open || document.querySelector('#dialog').scrollWidth<=document.querySelector('#dialog').clientWidth)))
      await p.selectOption('#castingMode','numbers')
      await p.fill('#reportUpper','8')
      await p.click('#helpBtn')
      await p.clock.fastForward(2100)
      assert.equal(await p.isVisible('#dialog'),true,'未填第二个报数时，帮助仍应可读')
      await p.keyboard.press('Escape')
      await p.click('#sourceBtn')
      await p.clock.fastForward(2100)
      assert.equal(await p.isVisible('#book'),true,'未完成报数时仍能查典籍')
      await p.keyboard.press('Escape')
      await p.selectOption('#castingMode','time')
      await p.focus('#sourceBtn')
      await p.keyboard.press('Enter')
      await p.fill('#bookSearch','睽九四')
      assert.equal(await p.locator('#bookList details').count(),1)
      await p.locator('#bookList summary').first().focus()
      await p.keyboard.press('Enter')
      assert.match(await text('#bookList'),/睽孤/)
      assert.match(await text('#bookList'),/已核对/)
      await p.fill('#bookSearch','fusion-step')
      assert.match(await text('#bookList'),/软件约定/)
      await p.fill('#bookSearch','<b>查不到</b>')
      assert.equal(await p.locator('#bookList b').count(),0)
      await p.fill('#bookSearch','')
      await p.selectOption('#bookFilter','lines')
      assert.match(await text('#bookCount'),/384/)
      await fit()
      await p.keyboard.press('Escape')
      await p.click('#dateModes label:has([value=custom])')
      await p.fill('#targetDate','2025-11-01')
      await p.fill('#birth','2000-08-16')
      await p.fill('#clock','04:00')
      await p.locator('.timeMode label').last().click()
      await p.locator('.gender label').last().click()
      await p.click('#profile [type=submit]')
      assert.equal(await p.locator('.ball').count(),0)
      assert.match(await text('#readingSummary'),/睽/)
      await p.click('#readReport')
      assert.equal(await p.locator('#localReading>.reading-part').count(),5)
      const intro=await text('#localReading')
      for(const term of ['离','兑','互','艮','武曲','化权','化科','分歧']) assert.ok(intro.includes(term),term)
      assert.doesNotMatch(intro,/undefined|\[object Object\]|null/)
      await p.locator('.reading-part').first().locator('summary').first().click()
      await p.locator('#localReading [data-source]').first().click()
      assert.ok((await text('#sourceDetail')).length>20)
      await fit()
      await p.keyboard.press('Escape')
      const sampleA={
        'classic-1':'06 08 09 21 23 03 05',
        'core-2.1':'04 06 07 20 22 05 12',
        'fusion-1':'03 13 18 23 28 02 07',
        'fusion-1.1':'03 13 18 23 28 02 07',
        'fusion-1.2':'03 13 18 23 28 02 07',
        'fusion-2.0':'03 13 18 23 28 02 07',
        'fusion-2.1':'03 13 18 23 28 02 07'
      }
      for(const version of Object.keys(sampleA)){
        await p.selectOption('#ruleVersion',version)
        assert.equal(await p.locator('.ball').count(),0)
        await p.click('#generate')
        const values=await p.locator('.ball').allTextContents()
        assert.deepEqual(values,sampleA[version].split(' '),version)
        await p.click('#readReport')
        assert.ok((await text('#localReading')).includes(version))
        await p.click('#dialog .close')
        assert.deepEqual(await p.locator('.ball').allTextContents(),values)
        await p.click('#return')
      }
      await p.fill('#targetDate','2025-11-04')
      await p.click('#readBazi')
      await p.click('[data-bazi=time]')
      assert.match(await text('#bzPanel'),/丁属火.+无冲突.+同序/)
      assert.doesNotMatch(await text('#bzPanel'),/不改七步结果/)
      await p.keyboard.press('Escape')
      await p.fill('#targetDate','2025-11-01')
      await p.check('#externalOn')
      await p.fill('#externalText','测试清理的记录')
      await p.click('#generate')
      await p.click('#readReport')
      await p.clock.fastForward('11:00:01')
      assert.equal(await p.locator('.ball,#readReport,#localReading').count(),0)
      assert.equal(await text('#dialogBody'),'')
      assert.equal(await p.inputValue('#externalText'),'')
      assert.equal(await p.inputValue('#birth'),'2000-08-16')
      await p.click('#profile [type=submit]')
      await p.fill('#birth','2000-08-02')
      assert.equal(await p.locator('#readReport,.ball').count(),0)
      await p.click('#profile [type=submit]')
      await p.click('#readReport')
      // Trigger a click in the gap before the next date check.
      await p.keyboard.press('Escape')
      await p.evaluate(()=>{
        const old=Date.now
        try {
          Date.now=()=>old()+86400000
          document.querySelector('#readReport').click()
        } finally { Date.now=old }
      })
      assert.equal(await p.locator('#localReading,#readReport').count(),0)
      await p.click('#profile [type=submit]')
      await p.click('#readReport')
      await p.goto('about:blank')
      await p.goBack()
      assert.equal(await p.inputValue('#birth'),'')
      assert.equal(await p.locator('#localReading').count(),0)
      await fit()
      assert.deepEqual(errors,[])
      console.log('Offline reader, source index and cleanup passed at width',width)
      await p.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
