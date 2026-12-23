'use strict'

// Only explicitly saved form fields belong here. Results and confirmations are transient.
const FolkProfiles = (() => {
  const chart = typeof module !== 'undefined' ? require('./chart') : FolkChart
  const key = 'yiri-yigua.profiles.v1'
  const fields = ['name','date','time','longitude','gender','mode','reference']

  function validate(input) {
    if (!fields.every(k=>typeof input?.[k]==='string')) throw Error('档案字段不完整')
    const row = Object.fromEntries(fields.map(k=>[k,input[k].trim()]))
    if (!row.name || row.name.length>24 || /[\x00-\x1f]/.test(row.name))
      throw Error('请输入 1 至 24 个字符的档案昵称')
    if (!['solar','clock'].includes(row.mode) || !['男','女'].includes(row.gender))
      throw Error('请选择时间口径与排盘性别')
    if (row.longitude.length>12 || row.reference.length>28) throw Error('经度或参考八字过长')
    const times=chart.birthTimes(row)
    if (!times[row.mode]) throw Error('真太阳时需要填写出生地东经度数')
    chart.comparePillars([],row.reference)
    return row
  }

  // The original storage key is kept so migration can replace one value atomically.
  // Format v2: PBKDF2-HMAC-SHA-256 (600000 rounds), AES-256-GCM, 128-bit tag.
  const encoder=new TextEncoder()
  const aad=encoder.encode('yiri-yigua/profiles/v2')
  const invalid='档案数据无法读取，未覆盖原记录。仍可手动排盘。'
  const changed='档案已变化或操作已取消，请重新解锁。'
  function encode(bytes) {
    let str=''
    for(const b of bytes) str+=String.fromCharCode(b)
    return btoa(str)
  }
  function decode(value) {
    if(typeof value!=='string') throw Error(invalid)
    return Uint8Array.from(atob(value),ch=>ch.charCodeAt(0))
  }
  function validRows(input) {
    const rows=input.map(source=>{
      const row=validate(source)
      // Never discard unexpected fields or normalize previously stored values on migration.
      if(Object.keys(source).length!==fields.length || fields.some(k=>source[k]!==row[k]))
        throw Error(invalid)
      return row
    })
    if (new Set(rows.map(r=>r.name)).size!==rows.length) throw Error(invalid)
    return rows
  }
  function inspect(raw) {
    if(raw===null) return {state:'empty'}
    try {
      const data=JSON.parse(raw)
      if(Array.isArray(data)) return {state:'legacy',rows:validRows(data)}
      if(data.v!==2 || decode(data.salt).length!==16 || decode(data.iv).length!==12 ||
        decode(data.ciphertext).length<16) throw Error(invalid)
      return {state:'locked',data}
    } catch { throw Error(invalid) }
  }
  async function deriveSecret(password,salt) {
    const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
    return crypto.subtle.deriveKey({
      name:'PBKDF2',salt:decode(salt),iterations:600000,hash:'SHA-256'
    },material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  }

  async function createSecret(password) {
    if(typeof password!=='string' || [...password.trim()].length<12)
      throw Error('请设置至少 12 个字符的档案密码，建议使用多个不相关的词。')
    const salt=encode(crypto.getRandomValues(new Uint8Array(16)))
    return {salt,secret:await deriveSecret(password,salt)}
  }
  function params(iv) {
    return {name:'AES-GCM',iv,additionalData:aad,tagLength:128}
  }
  async function decrypt(data,secret) {
    let bytes
    try {
      bytes=await crypto.subtle.decrypt(params(decode(data.iv)),secret,decode(data.ciphertext))
    } catch {throw Error('密码错误或档案已损坏，原档案未更改。')}
    try {return validRows(JSON.parse(new TextDecoder().decode(bytes)))}
    catch {throw Error(invalid)}
  }
  async function seal(rows,{salt,secret}) {
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const plaintext=JSON.stringify(rows)
    const bytes=await crypto.subtle.encrypt(params(iv),secret,encoder.encode(plaintext))
    const raw=JSON.stringify({v:2,salt,iv:encode(iv),ciphertext:encode(new Uint8Array(bytes))})
    // Verify a round trip through the on-disk format before replacing any prior value.
    if(JSON.stringify(await decrypt(inspect(raw).data,secret))!==plaintext) throw Error(invalid)
    return raw
  }

  function open(access=()=>window.localStorage) {
    let session=null
    let generation=0
    function lock() {
      generation++
      session=null
    }
    function read() {
      if(!globalThis.crypto?.subtle || !globalThis.crypto.getRandomValues)
        throw Error('此浏览器不支持本地加密。请使用新版 Chrome 或 Edge，档案未更改。')
      try { return access().getItem(key) }
      catch { throw Error('本地存储不可用，仍可手动排盘。') }
    }
    function current(raw) {
      if(session && raw!==session.raw) lock()
      return session?'open':inspect(raw).state
    }
    function status() {return current(read())}
    function list() {
      if(status()!=='open') return []
      return session.rows.map(row=>({...row}))
    }
    function verify(start,original) {
      if(start!==generation || read()!==original) throw Error(changed)
    }
    async function unlock(password) {
      const start=generation, raw=read()
      const {state,data}=inspect(raw)
      if(state!=='locked') throw Error(changed)
      const secret=await deriveSecret(password,data.salt)
      const rows=await decrypt(data,secret)
      verify(start,raw)
      session={secret,salt:data.salt,raw,rows}
    }
    async function commit(start,original,credentials,rows) {
      const raw=rows.length?await seal(rows,credentials):null
      const write=()=>{
        verify(start,original)
        try {
          if(raw===null) access().removeItem(key)
          else access().setItem(key,raw)
        } catch {throw Error((raw===null?'删除':'保存')+'失败，请检查浏览器存储权限和可用空间。')}
        if(raw===null) lock()
        else session={secret:credentials.secret,salt:credentials.salt,raw,rows}
      }
      // Serialize the final compare-and-write among tabs on supporting browsers.
      if(typeof window!=='undefined' && window.navigator?.locks?.request)
        await window.navigator.locks.request(key,async ()=>write())
      else write()
    }
    async function migrate(password) {
      const start=generation, raw=read()
      const {state,rows}=inspect(raw)
      if(state!=='legacy') throw Error(changed)
      const credentials=await createSecret(password)
      await commit(start,raw,credentials,rows)
    }
    async function change(previous,next,password) {
      const start=generation, original=read()
      const state=current(original)
      if(state==='legacy') throw Error('请先加密已有档案。')
      if(state==='locked') throw Error('请先解锁档案。')
      if(state==='empty' && previous) throw Error(changed)
      const rows=session?[...session.rows]:[]
      if(previous) {
        const idx=rows.findIndex(row=>fields.every(k=>row[k]===previous[k]))
        if(idx<0) throw Error(changed)
        rows.splice(idx,1)
      }
      if(next) {
        if(rows.some(row=>row.name===next.name)) throw Error('该昵称已存在，请换个昵称。')
        rows.unshift(next)
      }
      const credentials=session||await createSecret(password)
      await commit(start,original,credentials,rows)
      return next?{...next}:null
    }
    return {
      status,list,lock,unlock,migrate,
      async save(input,previous=null,password){return change(previous,validate(input),password)},
      async remove(row){
        if(!row) throw Error('请先选择档案')
        await change(row,null)
      }
    }
  }
  return {open,validate,key}
})()
if (typeof module !== 'undefined') module.exports=FolkProfiles
