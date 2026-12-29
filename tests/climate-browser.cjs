// Exercise the complete lookup index from file://, including a damaged download.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const url=pathToFileURL(join(__dirname,'../index.html')).href

async function run(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true})
  try{
    for(const width of [1366,390]) for(const missing of [false,true]){
      const p=await browser.newPage({offline:true,viewport:{width,height:920}})
      p.setDefaultTimeout(4500)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
      if(missing) await p.route('**/climate.js',r=>r.fulfill({contentType:'application/javascript',body:'/* missing */'}))
      await p.goto(url)
      const text=s=>p.locator(s).textContent()
      await p.click('#sourceBtn')
      await p.selectOption('#bookFilter','climate')
      if(missing){
        assert.match(await text('#book'),/载入 0 \/ 120/)
        assert.match(await text('#bookCount'),/未找到条目/)
      } else {
        assert.match(await text('#bookCount'),/1–12 \/ 120/)
        const all=[]
        for(let i=0;i<10;i++){
          if(i) await p.click('#nextPage')
          all.push(...await p.locator('.book-result summary').allTextContents())
        }
        assert.equal(all.length,120)
        assert.equal(new Set(all).size,120)
        assert.ok(await p.isDisabled('#nextPage'))
        for(const query of ['乙丑','乙日丑月','qtbj.乙丑']){
          await p.fill('#bookSearch',query)
          assert.equal(await p.locator('.book-result').count(),1)
          assert.match(await text('#bookList'),/三冬乙木.*十二月乙木/)
          assert.match(await text('#bookList'),/重题十一月/)
        }
        await p.click('.book-result summary')
        await p.click('#bookList [data-rule="bazi.seasonal"]')
        assert.match(await text('#bookCount'),/121/)
        await p.fill('#bookSearch','丙亥')
        await p.click('.book-result summary')
        assert.match(await text('#bookList'),/木旺.*水旺.*火旺/)
        assert.ok(await p.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
      }
      await p.keyboard.press('Escape')
      await p.click('#dateModes label:has([value=custom])')
      await p.fill('#targetDate','2025-11-01')
      await p.fill('#birth',missing?'2000-08-16':'2000-11-14')
      await p.fill('#clock','04:00')
      await p.locator('.timeMode label').last().click()
      await p.locator('.gender label').last().click()
      await p.click('#profile [type=submit]')
      assert.equal(await p.inputValue('#ruleVersion'),'fusion-2.0')
      await p.click('#readBazi')
      await p.click('[data-bazi=schools]')
      await p.click('[data-school=seasonal]')
      if(missing) assert.match(await text('#bzMethod'),/尚未核对/)
      else {
        assert.match(await text('#bzMethod'),/按条件取用/)
        assert.match(await text('#bzMethod'),/三冬丙火.*第/)
      }
      await p.keyboard.press('Escape')
      await p.click('#readReport')
      if(!missing){
        assert.match(await text('#localReading'),/木旺.*水旺.*火旺/)
        await p.locator('.reading-part').nth(2).locator('summary').click()
        await p.click('.reading-part[open] [data-source="qtbj.丙亥"]')
        assert.match(await text('#sourceDetail'),/2294674/)
      }
      await p.keyboard.press('Escape')
      if(missing){
        await p.click('#generate')
        assert.deepEqual(await p.locator('.ball').allTextContents(),['03','13','18','23','28','02','07'])
      }
      assert.deepEqual(errors,[])
      await p.close()
      console.log('Climate lookup and default version passed',width,missing?'without climate.js':'with all 120 entries')
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
