// Simulate a missing local script without changing the user's installation.
const {chromium}=require('playwright-core')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href
async function run(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true})
  try{
    for(const [moduleName,name] of [['meihua','梅花'],['bazi','八字'],['ziwei','紫微']]){
      const p=await browser.newPage({offline:true,viewport:{width:390,height:900}})
      const errors=[]
      let replaced=false
      p.setDefaultTimeout(3000)
      await p.route('**/'+moduleName+'.js',route=>{
        replaced=true
        return route.fulfill({contentType:'application/javascript',body:'/* unavailable */'})
      })
      p.on('pageerror',e=>errors.push(e.message))
      await p.goto(url)
      assert.ok(replaced)
      assert.deepEqual(errors,[])
      await p.click('#dateModes label:has([value=custom])')
      await p.fill('#targetDate','2025-11-01')
      await p.fill('#birth','2000-08-16')
      await p.fill('#clock','04:00')
      await p.locator('.timeMode label').last().click()
      await p.locator('.gender label').last().click()
      await p.click('#profile [type=submit]')
      await p.click('#readFusion')
      assert.match(await p.textContent('#fxStatus'),new RegExp(name))
      assert.equal(await p.locator('#fxMatrix button').count(),20)
      assert.match(await p.textContent('#fxMatrix'),/支持/)
      await p.click('#dialog .close')
      assert.equal(await p.inputValue('#ruleVersion'),'fusion-2.1')
      assert.ok(await p.isDisabled('#generate'))
      assert.match(await p.textContent('#fusionReason'),new RegExp(name))
      if(moduleName!=='meihua'){
        assert.match(await p.textContent('#fusionReason'),/修正版/)
        await p.selectOption('#ruleVersion','core-2.1')
        await p.click('#generate')
        assert.deepEqual(await p.locator('.ball').allTextContents(),['04','06','07','20','22','05','12'])
      }
      assert.deepEqual(errors,[])
      await p.close()
      console.log('Missing '+moduleName+' · remaining views passed')
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
