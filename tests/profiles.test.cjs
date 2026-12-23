const test = require('node:test')
const assert = require('node:assert/strict')
const profiles = require('../profiles')
const sample = {name:'样例甲',date:'2000-08-16',time:'04:00',longitude:'105.00',gender:'女',
  mode:'solar',reference:'庚辰 甲申 丙午 庚寅'}
const another = {name:'样例乙',date:'1999-02-12',time:'13:22',longitude:'',gender:'男',
  mode:'clock',reference:''}

function setup() {
  const map=new Map([['other','unrelated']])
  const storage={
    getItem:key => map.get(key)??null,
    setItem:(key,data)=>map.set(key,data),
    removeItem:key=>map.delete(key)
  }
  return {map,storage,book:profiles.open(()=>storage)}
}

const password = '测试用的临时口令-2026'
const {key}=profiles

test('首次保存必须加密，锁定不显示昵称，重启只需解锁，删光后清除存储',async()=>{
  const {book,storage,map}=setup()
  assert.equal(book.status(),'empty')
  await assert.rejects(book.save(sample),/密码/)
  await assert.rejects(book.save(sample,null,'太短'),/密码/)
  assert.equal(map.has(key),false)
  const saved=await book.save({...sample,name:' 样例甲 ',numbers:[5],confirmed:true},null,password)
  assert.deepEqual(saved,sample)
  assert.equal(book.status(),'open')
  const first=JSON.parse(map.get(key))
  assert.equal(first.v,2)
  await book.save(another)
  const raw=map.get(key)
  for (const s of [sample.name,another.name,sample.reference,sample.date,password,'longitude']) assert.ok(!raw.includes(s))
  assert.notEqual(JSON.parse(raw).iv,first.iv)
  assert.deepEqual(book.list(),[another,sample])
  book.lock()
  assert.equal(book.status(),'locked')
  assert.deepEqual(book.list(),[])
  const second=profiles.open(()=>storage)
  await assert.rejects(second.save(sample,null,password),/解锁/)
  await assert.rejects(second.unlock('输入的口令不正确'),/密码错误/)
  assert.equal(map.get(key),raw)
  await second.unlock(password)
  assert.deepEqual(second.list(),[another,sample])
  const changed=await second.save({...sample,name:'改名',time:'05:30'},saved)
  assert.deepEqual(second.list(),[changed,another])
  await second.remove(changed)
  assert.deepEqual(second.list(),[another])
  await second.remove(another)
  assert.equal(second.status(),'empty')
  assert.deepEqual([...map],[['other','unrelated']])
})
test('旧档案不自动展示，确认密码后原位迁移，写入失败不损坏旧值',async()=>{
  const {book,storage,map}=setup()
  const legacy=JSON.stringify([sample,another])
  map.set(key,legacy)
  assert.equal(book.status(),'legacy')
  assert.deepEqual(book.list(),[])
  await assert.rejects(book.save(another,null,password),/加密/)
  const setter=storage.setItem
  storage.setItem=()=>{throw Error('no space')}
  await assert.rejects(book.migrate(password),/保存失败/)
  assert.equal(map.get(key),legacy)
  assert.equal(book.status(),'legacy')
  storage.setItem=setter
  await book.migrate(password)
  assert.equal(map.size,2)
  assert.ok(!map.get(key).includes(sample.name))
  assert.deepEqual(book.list(),[sample,another])
  book.lock()
  await book.unlock(password)
  assert.deepEqual(book.list(),[sample,another])
})
test('不覆盖重名或无效资料，写入失败时仍使用原档案',async()=>{
  const {book,storage,map}=setup()
  await book.save(sample,null,password)
  await book.save(another)
  const original=map.get(key)
  for(const fields of [{name:'  '},{name:'名'.repeat(25)},{name:'样例甲 '},{mode:'bad'},
    {date:'2025-02-31'},{time:'25:32'},{gender:'未知'},{longitude:''},{reference:'无效'}])
    await assert.rejects(book.save({...sample,name:'新档案',...fields}))
  await assert.rejects(book.save({...sample,name:another.name},sample),/已存在/)
  storage.setItem=()=>{throw Error('QuotaExceededError')}
  await assert.rejects(book.save({...sample,time:'12:00'},sample),/保存失败/)
  assert.equal(map.get(key),original)
  assert.deepEqual(book.list(),[another,sample])
})
test('旧窗口不能覆盖新数据，锁定会取消未完成的操作',async()=>{
  const {book,storage,map}=setup()
  const second=profiles.open(()=>storage)
  await book.save(sample,null,password)
  await second.unlock(password)
  await book.save(another)
  await assert.rejects(second.remove(sample),/变化|解锁/)
  assert.deepEqual(second.list(),[])
  const pending=second.unlock(password)
  second.lock()
  await assert.rejects(pending,/取消|变化/)
  assert.equal(second.status(),'locked')
  const original=map.get(key)
  const write=book.save({...sample,time:'07:10'},sample)
  book.lock()
  await assert.rejects(write,/取消|变化/)
  assert.equal(map.get(key),original)
})
test('并发写入同一份快照时只能有一个成功',async()=>{
  const {book,storage}=setup()
  const other=profiles.open(()=>storage)
  const results=await Promise.allSettled([
    book.save(sample,null,password),other.save(another,null,password)
  ])
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
  assert.match(results.find(r=>r.status==='rejected').reason.message,/变化/)
  const reader=profiles.open(()=>storage)
  await reader.unlock(password)
  assert.deepEqual(reader.list(),[results.find(r=>r.status==='fulfilled').value])
})
test('损坏、禁用和格式不支持时拒绝覆盖或写入明文',async()=>{
  const {book,map}=setup()
  assert.throws(()=>profiles.open(()=>{throw Error()}).status(),/存储/)
  for (const data of ['{', '{}','null','[null]',JSON.stringify([sample,sample]),
    JSON.stringify([{...sample,extra:'新版本字段'}]),JSON.stringify([{...sample,gender:null}])]){
    map.set(key,data)
    assert.throws(()=>book.status(),/档案数据/)
    await assert.rejects(book.migrate(password))
    await assert.rejects(book.save(another,null,password))
    assert.equal(map.get(key),data)
  }
  map.delete(key)
  await book.save(sample,null,password)
  book.lock()
  const bad=JSON.parse(map.get(key))
  bad.ciphertext=(bad.ciphertext[0]==='a'?'b':'a')+bad.ciphertext.slice(1)
  map.set(key,JSON.stringify(bad))
  await assert.rejects(book.unlock(password),/损坏/)
  assert.equal(book.status(),'locked')
  assert.equal(map.get(key),JSON.stringify(bad))
})
