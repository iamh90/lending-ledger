import {Capacitor,registerPlugin} from '@capacitor/core'
export const mobile=Capacitor.isNativePlatform()
export const nativeBook=registerPlugin<{loadBook():Promise<{text:string}>;privacy():Promise<{enabled:boolean,delay:number}>;lock(o:{enabled:boolean,delay:number}):Promise<void>;copies():Promise<{ids:string[]}>;copy(o:{id:string}):Promise<{text:string}>;saveBook(o:{text:string,snapshot:boolean}):Promise<void>;exportBook(o:{password:string}):Promise<void>}>('Journal')
import init from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import {encode,readBook,parseBook,serializeBook,type Catalog,type Loan} from './book'
const key='personal'
const sql=mobile?null:init({locateFile:()=>wasm})
let db:IDBDatabase
type Version={rev:number,format:number}
let version:Version={rev:0,format:0}
export class BookChanged extends Error{
 constructor(){super('其他页面刚刚保存了账目，请重试')}
}
export async function load(){
 if(mobile)return readBook(new TextEncoder().encode((await nativeBook.loadBook()).text))
 const snapshot=await latest()
 version=snapshot.version
 return snapshot.book
}
// Looking at another tab's changes does not advance the write token for the current draft.
export async function latest(){
 const SQL=await sql!
 db??=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('jiechu-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('books');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
 const stored=await new Promise<any>((ok,no)=>{const r=db.transaction('books').objectStore('books').get(key);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
 if(!stored)return {version:{rev:0,format:0},book:{loans:[] as Loan[],review:[] as string[],catalog:undefined}}
 const d=new SQL.Database(stored.bytes)
 try{const payload=d.exec('select payload from journal')[0].values[0][0] as Uint8Array
 const {book:result,format}=parseBook(payload)
 if(format<3){
  const copy=readBook(encode(result.loans,result.review,result.catalog))
  if(JSON.stringify(result)!==JSON.stringify(copy))throw Error('升级核对失败')
 }
 return {book:result,version:{rev:stored.rev as number,format}}}finally{d.close()}
}
export async function save(rows:Loan[],review:string[]=[],snapshot=false,catalog?:Catalog,expected=version){
 const {bytes:data,format}=serializeBook(rows,review,catalog);if(mobile)return nativeBook.saveBook({text:new TextDecoder().decode(data),snapshot})
 const SQL=await sql!,d=new SQL.Database()
 let bytes
 try{d.run('create table journal(payload blob not null)');d.run('insert into journal values (?)',[data]);bytes=d.export()}finally{d.close()}
 const {rev}=expected
 let changed=false
 const tx=db.transaction('books','readwrite'),s=tx.objectStore('books'),r=s.get(key)
 await new Promise<void>((ok,no)=>{
 r.onsuccess=()=>{if((r.result?.rev||0)!==rev){changed=true;tx.abort();return} if((expected.format<format||snapshot)&&r.result)s.add(r.result,key+'-before-'+Date.now()); s.put({rev:rev+1,bytes},key)}
 tx.oncomplete=()=>{version={rev:rev+1,format};ok()};tx.onabort=()=>no(changed?new BookChanged():Error('保存失败，请检查可用空间'))
 })
}


export async function snapshots(){
 if(mobile)return (await nativeBook.copies()).ids
 return new Promise<string[]>((ok,no)=>{
  const r=db.transaction('books').objectStore('books').getAllKeys()
  r.onsuccess=()=>ok(r.result.map(String).filter(k=>k.startsWith(key+'-before-')).reverse())
  r.onerror=()=>no(r.error)
 })
}
export async function snapshotBook(id:string){
 if(mobile)return readBook(new TextEncoder().encode((await nativeBook.copy({id})).text))
 const SQL=await sql!
 const bytes=await new Promise<Uint8Array>((ok,no)=>{
  const r=db.transaction('books').objectStore('books').get(id)
  r.onsuccess=()=>r.result?ok(r.result.bytes):no(Error('副本不存在'))
  r.onerror=()=>no(r.error)
 })
 const d=new SQL.Database(bytes)
 try{return readBook(d.exec('select payload from journal')[0].values[0][0] as Uint8Array)}finally{d.close()}
}
