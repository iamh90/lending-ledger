import {pinyin} from 'pinyin-pro'
export const types=['经营贷','消费贷','私人借款','未分类']
export const date=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export const day=(s:string)=>s?s.slice(s.startsWith(date().slice(0,4))?5:2).replaceAll('-','/'):'未约定'
export type Delta={field:string,payId?:string,before:unknown,after:unknown}
export type Revision={id:string,at:string,action:string,fields:Delta[]}
export type Pay={allocation?:Record<string,number>,id?:string,date:string,kind:string,note:string,amount:number,principal:number}
export type Source={repaid?:number,name:string,state:string,amount:number}
export type Instalment={repeatDay?:number,id?:string,interest?:number,date:string,amount:number,estimate:boolean}
export type Entry={basis:'rate'|'interest'|'total'|'',rate:string,interest:number,deal:boolean,types:string[]}
const defaults=()=>({changes:[] as Revision[],legacySettled:false,alias:false,raw:'',agent:'',instalments:[] as Instalment[],key:crypto.randomUUID() as string,name:'',type:'',date:date(),due:'',amount:0,total:-1,note:'',closed:'',plan:'最后结',rate:'',trash:false,sources:[] as Source[],pays:[] as Pay[]})
export type Loan=ReturnType<typeof defaults>&{entry?:Entry|null}
export const fresh=():Loan=>defaults()
export const paid=(l:Loan)=>l.pays.reduce((a,p)=>a+p.amount,0)
export const done=(l:Loan)=>!!l.closed||l.legacySettled===true
export const pendingClose=(l:Loan)=>!done(l)&&l.total>0&&paid(l)>=l.total
export const status=(l:Loan)=>done(l)?'已结清':pendingClose(l)?'待结清':'未结清'
export const returned=(l:Loan)=>l.pays.reduce((a,p)=>a+p.principal,0)
export const left=(l:Loan)=>done(l)?0:Math.max(0,l.total>0?l.total-paid(l):l.amount-returned(l))
export const daysLate=(l:Loan,today=date())=>l.due&&l.due<today&&left(l)>0?(Date.parse(today)-Date.parse(l.due))/86400000:0
export const late=(l:Loan)=>daysLate(l)>0
export const money=(n:number)=>n<0?'待定':(n/100).toLocaleString('en-US',{minimumFractionDigits:n%100?2:0})
export function check(ok:unknown,msg:string){if(!ok)throw Error(msg)}
export function cents(s:string){
 const a=s.trim().replace(/[元￥¥ ]/g,'').match(/^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?([万千wk]?)$/i)
 if(!a)throw Error('请核对金额')
 const n=/[万w]/i.test(a[3])?6:/[千k]/i.test(a[3])?5:2
 const v=Number(a[1].replaceAll(',','')+(a[2]||'').padEnd(n,'0').slice(0,n))
 check(!/[1-9]/.test((a[2]||'').slice(n))&&v<=999999999999,'金额过大或精度超过分');return v
}
const valid=(n:number)=>Number.isSafeInteger(n)&&n>0&&n<=999999999999
function validEntry(value:unknown){
 if(value===null)return true
 if(typeof value!=='object')return false
 const e=value as Entry
 return ['','rate','interest','total'].includes(e.basis)&&typeof e.deal==='boolean'&&
  typeof e.rate==='string'&&(!e.rate||/^\d+(?:\.\d+)?$/.test(e.rate)&&Number.isFinite(Number(e.rate)))&&
  (e.interest===-1||e.interest===0||valid(e.interest))&&Array.isArray(e.types)&&
  e.types.every(t=>typeof t==='string'&&t.trim())&&new Set(e.types).size===e.types.length
}
function validDelta(d:Delta){
 return typeof d.field==='string'&&Object.hasOwn(d,'before')&&Object.hasOwn(d,'after')&&
  (d.field!=='entry'||validEntry(d.before)&&validEntry(d.after))
}
export const iso=(s:string)=>/^\d{4}-\d\d-\d\d$/.test(s)&&new Date(s).toISOString().slice(0,10)===s
export function validate(rows:Loan[]){
 check(Array.isArray(rows)&&new Set(rows.map(l=>l.key)).size===rows.length,'账本格式不符或有重复记录')
 let sum=0
 for(const l of rows){
 check(typeof l.legacySettled==='boolean'&&Array.isArray(l.changes)&&l.changes.every(r=>typeof r.id==='string'&&typeof r.action==='string'&&Number.isFinite(Date.parse(r.at))&&Array.isArray(r.fields)&&r.fields.every(validDelta)),'修改历史格式有误')
 if(l.entry!=null){
  check(validEntry(l.entry),'计息或类型信息有误')
  check((l.entry.types.join('、')||'未分类')===l.type,'借款类型与所选标签不一致，请重新核对')
  check(l.entry.interest===(l.total>=l.amount?l.total-l.amount:-1),'利息与本金、应还总额不一致，请重新核对')
 }
 check(typeof l.alias==='boolean'&&typeof l.raw==='string'&&typeof l.agent==='string','附加信息有误')
 check(Array.isArray(l.instalments)&&l.instalments.every(p=>iso(p.date)&&p.date>=l.date&&(valid(p.amount)||p.interest===0&&p.amount===0)&&typeof p.estimate==='boolean'),'核对分期日期和金额')
 check([l.key,l.name,l.type,l.date,l.due,l.closed,l.plan,l.rate,l.note].every(x=>typeof x==='string')&&l.key&&l.name.trim()&&l.type&&typeof l.trash==='boolean','请核对借款人和借款类型')
 check(iso(l.date)&&l.date<=date()&&(!l.due||iso(l.due)&&l.due>=l.date)&&(!l.closed||iso(l.closed)&&l.closed>=l.date&&l.closed<=date()),'请核对出借日期、到期日期和结清日')
 check(valid(l.amount)&&(l.total===-1||valid(l.total)),'请核对本金和应还总额')
 check(Array.isArray(l.sources)&&(!l.sources.length||l.sources.every(s=>typeof s.name==='string'&&s.name.trim()&&valid(s.amount)&&typeof s.state==='string')&&l.sources.reduce((a,s)=>a+s.amount,0)===l.amount),'请核对来源名称和金额，合计须等于本金')
 check(Array.isArray(l.pays)&&l.pays.every(p=>iso(p.date)&&p.date>=l.date&&p.date<=(l.closed||date())&&valid(p.amount)&&Number.isSafeInteger(p.principal)&&p.principal>=0&&p.principal<=p.amount&&typeof p.kind==='string'&&typeof p.note==='string'),'请核对回款金额和日期，到账日期不能早于出借日期，也不能晚于今天或结清日期')
 check(l.pays.reduce((a,p)=>a+p.principal,0)<=l.amount,'已分配本金超过出借本金')
 if(l.sources.some(s=>s.repaid!=null))check(l.sources.every(s=>s.repaid==null||Number.isSafeInteger(s.repaid)&&s.repaid>=0&&s.repaid<=s.amount),'来源已还金额有误')
 for(const t of l.instalments)if(t.repeatDay!=null)check(Number.isInteger(t.repeatDay)&&t.repeatDay>=1&&t.repeatDay<=31,'重复日无效')
 if(l.instalments.some(t=>t.interest!=null)||l.pays.some(p=>p.allocation)){
  const periods=new Map(l.instalments.map(t=>[t.id,t.interest!]))
  check(l.plan==='月结'&&periods.size===l.instalments.length&&periods.size>0&&l.instalments.every((t,i)=>typeof t.id==='string'&&!!t.id&&Number.isSafeInteger(t.interest)&&t.interest!>=0&&t.amount===t.interest!+(i===periods.size-1?l.amount:0)&&(!i||t.date>l.instalments[i-1].date)),'月结日期或金额有误')
  check(l.due===l.instalments.at(-1)?.date&&l.total===l.instalments.reduce((s,t)=>s+t.amount,0),'月结计划与总额或到期日不一致')
  for(const p of l.pays){
   let remaining=p.kind==='未区分'?0:p.amount-p.principal
   for(const [k,n] of Object.entries(p.allocation||{})){
    check(Number.isSafeInteger(n)&&n>=0&&periods.has(k)&&n<=periods.get(k)!&&n<=remaining,'抵扣超过到账利息或该期尚欠利息，请先调整分配')
    periods.set(k,periods.get(k)!-n);remaining-=n
   }
  }
 }
 const ids=l.pays.map(p=>p.id).filter(Boolean)
 check(new Set(ids).size===ids.length&&ids.every(i=>typeof i==='string'),'回款编号有误')
 sum+=l.amount+paid(l)+Math.max(0,l.total);check(Number.isSafeInteger(sum),'超出金额上限')
 }}
export function similar(name:string,all:string[]){
 const sound=(s:string)=>pinyin(s,{toneType:'none'}).replaceAll(' ','').toLowerCase()
 return all.includes(name)?undefined:all.find(n=>sound(n)===sound(name))
}
export const maxBook=64000000
const utf=new TextEncoder()
// An undo may remove the live entry while the history still needs it for redo.
export function serializeBook(rows:Loan[],review:string[]=[],catalog?:Catalog){
 validate(rows)
 const hasEntry=rows.some(l=>l.entry!==undefined||l.changes.some(r=>r.fields.some(d=>d.field==='entry')))
 let format=2
 if(hasEntry)format=4
 else if(catalog||rows.some(l=>l.instalments.some(t=>t.id)||l.sources.some(s=>s.repaid!=null)))format=3
 const bytes=utf.encode(JSON.stringify({format,loans:rows,review,catalog}))
 check(bytes.length<=maxBook,'账本超过 64 MB，未保存，请保留原账本')
 return {format,bytes}
}
export function encode(rows:Loan[],review:string[]=[],catalog?:Catalog){return serializeBook(rows,review,catalog).bytes}
export function parseBook(bytes:Uint8Array){const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));check([1,2,3,4].includes(data.format),'版本不符')
 const loans:Loan[]=data.loans.map((l:Loan)=>{
  const row=data.format===1?Object.assign({alias:false,raw:'',agent:'',instalments:[]},l,{changes:[],legacySettled:!l.closed&&/(?:^|[\d\s元kKwW])已(?:结)?清(?:$|[\s，。])/.test(l.raw||'')}):l
  for(const [i,p] of row.pays.entries())p.id||='old-'+i
  return row
 })
 const review:string[]=data.review??[]
 check(Array.isArray(review)&&review.every(t=>typeof t==='string'),'待核对内容无效')
 validate(loans)
 const catalog:Catalog|undefined=data.catalog
 if(catalog)for(const k of ['extras','sources','omitTypes','omitFunds'] as const)check(Array.isArray(catalog[k])&&catalog[k].every(s=>typeof s==='string'),'常用资料格式有误')
 return {format:data.format as number,book:{loans,review,...(catalog?{catalog}:{})}}
}
export function readBook(bytes:Uint8Array){return parseBook(bytes).book}
export function decode(bytes:Uint8Array){return readBook(bytes).loans}
export async function crypt(data:Uint8Array,pass:string,seal:boolean){
 const head=seal?crypto.getRandomValues(new Uint8Array(32)):data.slice(0,32)
 if(seal)head.set(utf.encode('JC01'));else check(new TextDecoder().decode(head.slice(0,4))==='JC01','无效备份')
 const c=crypto.subtle,raw=await c.importKey('raw',utf.encode(pass),'PBKDF2',false,['deriveKey'])
 const key=await c.deriveKey({name:'PBKDF2',salt:head.slice(4,20),iterations:210000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const opts={name:'AES-GCM',iv:head.slice(20)}
 if(!seal)return new Uint8Array(await c.decrypt(opts,key,data.slice(32)))
 const result=new Uint8Array(data.length+48);result.set(head);result.set(new Uint8Array(await c.encrypt(opts,key,data.slice())),32);return result
}

export type Catalog={extras:string[],sources:string[],omitTypes:string[],omitFunds:string[]}
