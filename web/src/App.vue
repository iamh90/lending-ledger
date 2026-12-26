<script setup lang="ts">
import {balances,distribute,mode as planMode,monthly,rule,unassigned,repeatDate} from './monthly'
import {editRule,previewRule,planChanges} from './planRules'
import {returned,type Catalog,type Instalment} from './book'
import Picker from './Picker.vue'
import EntryMoney from './EntryMoney.vue'
import {beginTerms,asInput,quote,entryFields,basisFor,planLabel,autoParts,adjustPlan} from './entry'
import {ref,computed,nextTick,onMounted,watch} from 'vue'
import {types,date,paid,left,done,daysLate,money as format,pendingClose,status,maxBook,type Revision,fresh,check,cents,validate,encode,readBook,crypt,type Loan} from './book'
import {mobile,nativeBook,load,save,latest,BookChanged,snapshots,snapshotBook} from './store'
import {audit,labels,revert,checkPlan,paymentTimeline,planDates,type PeriodDates} from './history'
import log from '../../docs/CHANGELOG.md?raw'
const rows=ref<Loan[]>([]),ready=ref(false),fatal=ref(''),busy=ref(false),page=ref('首页'),trash=ref(false),open=ref(''),tab=ref(0),sort=ref(0),name=ref(''),kind=ref(''),q=ref(''),list=ref<HTMLElement>(),oldScroll=ref(0)
const tabs=['全部','未结清','已结清','逾期'],orders=['最近出借','最早出借','到期日','应收余额'],states=['待核对','未归还','部分归还','已归还','无需归还']
const review=ref<string[]>([]),fund=ref(''),limit=ref(80),importFile=ref<HTMLInputElement>()
const current=computed(()=>rows.value.find(l=>l.key===open.value))
const stated=(v:string)=>['未注明','未分类','未约定','未填写','未设置','—'].includes(v.trim())?'':v.trim()
const category=(v:string)=>v==='消费'?'消费贷':v==='经营'?'经营贷':stated(v)
const shortCategory=(v:string)=>v==='消费贷'?'消费':v==='经营贷'?'经营':stated(v)
const storedCategory=(v:string)=>v==='消费'?'消费贷':v==='经营'?'经营贷':v||'未分类'
const loanTypes=(l:Loan)=>l.entry?.types??[category(l.type)].filter(Boolean)
const typeText=(l:Loan,compact=false)=>loanTypes(l).map(compact?shortCategory:category).join('、')
const titled=(l:Loan)=>[stated(l.name),typeText(l)].filter(Boolean).join(' · ')
const funds=computed(()=>Array.from(new Set(rows.value.flatMap(l=>l.trash?[]:l.sources.map(s=>stated(s.name)).filter(Boolean)))))
function outside(e:MouseEvent){
 const t=e.target as HTMLElement
 if(searching.value&&!t.closest('.quick-search,.cancel-search'))endSearch()
 if(!t.closest('.filter-trigger,.drawer'))panel.value=''
 if(!t.closest('.source-group,.sub,.edit-source,.entry-extra,.commit,.actions'))sourceIndex.value=-1
}
const panel=ref(''),oldX=ref(0),sourceIndex=ref(-1)
const demo=import.meta.env.MODE==='demo'
const storageKey='ledger-display-personal'
// 列名也是旧版偏好设置的键，只在显示时转换。
const columnLabel=(key:string)=>key==='放款日'?'出借日':key==='类别'?'类型':key
const columns=['放款日','类别','本金','余额','回款','到期日','逾期','结清状态','来源','应还总额','结息方式','代理人']
const defaultHidden=['应还总额','结息方式','代理人']
const rename:Record<string,string>={'借出日':'放款日','借出':'本金','已收':'回款','待收':'余额','应收':'应还总额','到期 / 状态':'到期日'}
function preferences(){
 if(demo)return {}
 try{return JSON.parse(localStorage.getItem(storageKey)||'{}')||{}}catch{return {}}
}
const prefs=preferences()
const strings=(a:unknown):string[]=>Array.isArray(a)?a.filter(x=>typeof x==='string'):[]
const migrate=(v:unknown)=>strings(v).map(k=>rename[k]||k).filter(k=>columns.includes(k))
const oldOrder=migrate(prefs.order)
if(oldOrder.includes('到期日')&&!oldOrder.includes('结清状态'))oldOrder.splice(oldOrder.indexOf('到期日')+1,0,'逾期','结清状态')
const orderKeys=ref([...new Set([...oldOrder,...columns])])
const hidden=ref<string[]>(Array.isArray(prefs.hidden)?migrate(prefs.hidden):[...defaultHidden])
if(strings(prefs.hidden).includes('到期 / 状态'))hidden.value.push('结清状态','逾期')
const shown=computed(()=>orderKeys.value.filter(k=>!hidden.value.includes(k)))
const extras=ref(strings(prefs.extras))
const settings=ref({sources:strings(prefs.sources),omitTypes:strings(prefs.omitTypes),omitFunds:strings(prefs.omitFunds),fixed:!!prefs.fixed,full:!!prefs.full,roomy:!!prefs.roomy,mask:!!prefs.mask,shield:!!prefs.shield})
settings.value.omitTypes=settings.value.omitTypes.map(category)
const catalog=():Catalog=>({extras:extras.value,sources:settings.value.sources,omitTypes:settings.value.omitTypes,omitFunds:settings.value.omitFunds})
function restoreCatalog(c?:Catalog){
 if(!c)return
 const {extras:list,...rest}=c;extras.value=list;Object.assign(settings.value,rest);remember()
}
const categories=computed(()=>[...new Set([...types,...extras.value,...rows.value.flatMap(loanTypes)].map(category).filter(Boolean))])
const filterKinds=computed(()=>[...new Set(rows.value.filter(l=>!l.trash).flatMap(loanTypes).filter(Boolean))])
const categoriesInUse=computed(()=>categories.value.filter(v=>!settings.value.omitTypes.includes(v)))
const commonFunds=computed(()=>[...new Set(['自有资金','银行借款','其他来源',...funds.value,...settings.value.sources])].filter(v=>!settings.value.omitFunds.includes(v)))
const groups=['列表显示','借款类型','资金来源','显示偏好','数据管理','隐私安全','关于放贷管家']
const section=ref(''),managingType=computed(()=>section.value===groups[1])
function remember(){
 if(demo)return
 try{localStorage.setItem(storageKey,JSON.stringify({...settings.value,extras:extras.value,order:orderKeys.value,hidden:hidden.value}))}
 catch{toast('设置仅本次生效，浏览器无法保存偏好')}
}
watch(settings,remember,{deep:true})
const previousLayout=ref<{order:string[],hidden:string[]}>()
watch([orderKeys,hidden],()=>{previousLayout.value=undefined},{deep:true,flush:'sync'})
async function defaults(){
 const prev=previousLayout.value
 if(prev){
  orderKeys.value=prev.order;hidden.value=prev.hidden;remember()
  return
 }
 if(!await ask('恢复默认显示？',['恢复默认'],'将重置列表的显示列和排列顺序，账目保持不变。'))return
 const old={order:[...orderKeys.value],hidden:[...hidden.value]}
 orderKeys.value=[...columns];hidden.value=[...defaultHidden];remember()
 previousLayout.value=old
}
const newItem=ref('')
watch(section,()=>newItem.value='')
async function manage(old='',drop=false){
 const isType=managingType.value,what=isType?'类型':'来源'
 const omitted=isType?settings.value.omitTypes:settings.value.omitFunds
 const list=isType?categoriesInUse.value:commonFunds.value
 if(drop){
  if(!await confirm('移除「'+old+'」？','仅移出常用选项，保留已登记的账目。'))return
 }else{
  if(old&&!await ask('修改'+what,['保存'],'只更改常用选项，保留原账目。','text',old))return
  const raw=stated(old?field.value:newItem.value)
  const v=isType?category(raw):raw
  if(!v||v.length>24)return toast('请填写 1 至 24 个字')
  if(v===old)return
  if(list.includes(v))return toast('名称已存在')
  if(omitted.includes(v))omitted.splice(omitted.indexOf(v),1)
  const extra=isType?extras.value:settings.value.sources
  if(!extra.includes(v))extra.push(v)
  if(!old)newItem.value=''
 }
 if(old)omitted.push(old)
 remember()
}
const drag=ref(''),target=ref('')
function grab(e:PointerEvent,k:string){
 const el=e.currentTarget as HTMLElement
 el.setPointerCapture(e.pointerId);drag.value=target.value=k
}
function hover(e:PointerEvent){
 if(!drag.value)return
 const row=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-column]')
 if(row?.dataset.column)target.value=row.dataset.column
}
function dropColumn(){
 const i=orderKeys.value.indexOf(drag.value),j=orderKeys.value.indexOf(target.value)
 if(i>=0&&j>=0)move(i,j-i)
 drag.value=target.value=''
}
const temporary=ref(false)
const masked=computed(()=>settings.value.mask&&!temporary.value)
const editingPrivate=computed(()=>settings.value.mask&&!temporary.value&&['修改回款','登记回款','出借登记','编辑出借'].includes(page.value))
const privacy=ref({enabled:false,delay:60})
const durations=['立即','30 秒','1 分钟','5 分钟','15 分钟'],seconds=[0,30,60,300,900]
if(mobile)nativeBook.privacy().then(v=>privacy.value=v)
async function setLock(enabled:boolean,choose=false){
 let delay=privacy.value.delay
 if(choose){
  const i=durations.indexOf(await ask('自动锁定',durations))
  if(i<0)return
  delay=seconds[i]
 }
 try{await nativeBook.lock({enabled,delay});privacy.value={enabled,delay}}
 catch(e){toast((e as Error).message)}
}
const covered=ref(document.hidden&&settings.value.shield)
let suspended:HTMLDialogElement[]=[]
function resume(){
 covered.value=false
 suspended.forEach(d=>{if(d.isConnected)d.showModal()})
 suspended=[]
}
const today=ref(date())
function tick(){
 today.value=date()
 const d=new Date();d.setHours(24,0,0,50)
 window.setTimeout(tick,Math.max(100,d.getTime()-Date.now()))
}
tick()
document.addEventListener('visibilitychange',()=>{
 today.value=date()
 if(document.hidden&&temporary.value){
  temporary.value=false
  if(dialogVisible.value)answer()
  document.querySelector<HTMLDialogElement>('dialog.picker[open]')?.close()
 }
 if(document.hidden&&settings.value.shield&&!covered.value){
  covered.value=true
  suspended=Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'))
  suspended.forEach(d=>d.close())
 }
})
const late=(l:Loan)=>daysLate(l,today.value)>0
const money=(n:number)=>masked.value?'••••':settings.value.fixed&&n>=0?exact(n):format(n)
const shortDate=(v:string)=>!v?'':settings.value.full?v.replaceAll('-','/'):v.slice(v.startsWith(today.value.slice(0,4))?5:2).replaceAll('-','/')
function move(i:number,d:number){
 const a=orderKeys.value
 if(i+d<0||i+d>=a.length)return
 a.splice(i+d,0,a.splice(i,1)[0]);remember()
}
function toggleColumn(k:string){
 if(hidden.value.includes(k))hidden.value=hidden.value.filter(t=>t!==k)
 else if(shown.value.length>1)hidden.value.push(k)
 else return toast('至少保留一列')
 remember()
}

const sizes:Record<string,number>={'放款日':56,'类别':46,'本金':68,'回款':58,'余额':66,'应还总额':74,'到期日':60,'逾期':48,'结清状态':64,'来源':64,'结息方式':68,'代理人':58}
// Use the same continuous track widths in the header and every row.
const listWidth=ref(0)
const digitProbe=ref<HTMLElement>()
const textScale=ref(1)
const totalsEl=ref<HTMLElement>()
watch(totalsEl,(el,_,cleanup)=>{
 if(!el)return
 const values=Array.from(el.querySelectorAll('b'))
 // Measure the full number, even while the summary is already stacked.
 const measure=()=>{
  const widest=Math.max(...values.map(b=>b.offsetWidth))
  el.classList.toggle('stacked',3*(widest+12)>el.clientWidth)
 }
 const resize=new ResizeObserver(measure)
 resize.observe(el)
 for(const b of values)resize.observe(b)
 measure()
 cleanup(()=>resize.disconnect())
},{flush:'post'})
// Keep fixed controls on a single line. Table text remains at the system scale.
const barStyle=computed(()=>{
 const width=listWidth.value
 const cap=width<355?1.08:width<380?1.15:1.25
 return {'--bar-ratio':Math.min(1,cap/textScale.value)}
})
watch(list,(el,_,cleanup)=>{
 if(!el)return
 const measure=()=>listWidth.value=el.clientWidth
 measure()
 const observer=new ResizeObserver(measure)
 observer.observe(el)
 cleanup(()=>observer.disconnect())
},{flush:'post'})
// A WebView may resize text independently of its viewport, even mid-edit.
watch(digitProbe,(el,_,cleanup)=>{
 if(!el)return
 const measure=()=>{const ratio=el.offsetWidth/89;textScale.value=ratio>1.04?ratio:1}
 measure()
 const observer=new ResizeObserver(measure)
 observer.observe(el)
 cleanup(()=>observer.disconnect())
},{flush:'post'})
// Keep the distinguishing suffix of longer names visible even while scrolling sideways.
function rowName(name:string){
 const chars=Array.from(stated(name))
 return chars.length<=5?chars.join(''):chars.slice(0,2).join('')+'…'+chars.slice(-2).join('')
}
const columnLayout=computed(()=>{
 const widths={...sizes}
 let nameChars=3
 for(const l of visible.value){
  if(nameChars<5)nameChars=Math.min(5,Math.max(nameChars,Array.from(stated(l.name)).length))
  for(const [k,n] of [['本金',l.amount],['回款',paid(l)],['应还总额',l.total],['余额',left(l)]] as const){
   if(n>=1000000||n%100||settings.value.fixed)widths[k]=Math.max(widths[k],cellMoney(n).length*9+12)
  }
  if(shortDate(l.date).length>5)widths['放款日']=settings.value.full?94:76
  if(shortDate(l.due).length>5)widths['到期日']=settings.value.full?94:76
  if(daysLate(l,today.value)>999)widths['逾期']=76
  if(shown.value.includes('来源'))widths['来源']=Math.max(widths['来源'],Math.min(218,cell(l,'来源').length*14+5))
  widths['类别']=Math.max(widths['类别'],Math.min(220,typeText(l,true).length*14+10))
 }
 const scale=textScale.value
 const nameWidth=Math.max(listWidth.value>=375?66:60,Math.ceil(15*nameChars*scale)+12)
 const available=Math.max(0,listWidth.value-nameWidth)
 // Keep the trailing columns together without forcing a page boundary.
 const keys=shown.value
 // Keep all five default end columns visible when a cross-year date needs extra space.
 if(available>=270){
  if(widths['回款']===58)widths['回款']=50
  if(widths['到期日']===60)widths['到期日']=50
  if(widths['逾期']===48)widths['逾期']=44
  widths['结清状态']=60
 }
 const min=keys.map(k=>Math.ceil(widths[k]*scale))
 // Fill both ends with whole columns. If the two ranges overlap, share
 // only their common spare space, then expand the non-overlapping columns.
 let front=available,back=available,end=0,start=min.length
 while(end<min.length&&min[end]<=front)front-=min[end++]
 while(start>0&&min[start-1]<=back)back-=min[--start]
 function spread(from:number,to:number,space:number){
  for(let i=from;i<to;i++){
   const extra=Math.floor(space/(to-i))
   min[i]+=extra;space-=extra
  }
 }
 const shared=start<end?Math.min(front,back):0
 spread(start,end,shared)
 spread(0,Math.min(start,end),front-shared)
 spread(Math.max(start,end),min.length,back-shared)
 return {'--name-width':nameWidth+'px','--tracks':[nameWidth,...min].map(w=>w+'px').join(' ')}
})
const formatter=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
const cellMoney=(n:number)=>n<0?'':masked.value?'••••':settings.value.fixed?exact(n):formatter.format(n/100)
function cell(l:Loan,k:string){
 switch(k){
 case '放款日':return shortDate(l.date)
 case '类别':return typeText(l,true)
 case '本金':return cellMoney(l.amount)
 case '回款':return cellMoney(paid(l))
 case '余额':return cellMoney(left(l))
 case '应还总额':return cellMoney(l.total)
 case '来源':return l.sources.map(v=>stated(v.name)).filter(Boolean).join('、')
 case '到期日':return shortDate(l.due)
 case '逾期':return late(l)?daysLate(l,today.value)+'天':''
 case '结清状态':return status(l)
 case '结息方式':return planLabel(planMode(l))
 default:return stated(l.agent)
 }
}
const names=computed(()=>Array.from(new Set(rows.value.filter(l=>!l.trash&&stated(l.name)).map(l=>l.name))))
function searchKey(raw:string){
 const v=raw.normalize('NFKC').trim().toLowerCase()
 const d=v.match(/^(?:(\d{2}|\d{4})\s*[年/-]\s*)?(\d{1,2})\s*[月/-]\s*(\d{1,2})\s*[日号]?$/)
 if(d)return [d[1],d[2].padStart(2,'0'),d[3].padStart(2,'0')].filter(Boolean).join('-')
 // Search the same decimal value the ledger stores, regardless of separators or trailing zeros.
 if(!/^\d+$/.test(v)&&/^¥?\s*\d[\d,]*(?:\.\d+)?\s*[万千wk]?\s*元?$/.test(v)){
  try{return String(cents(v)/100)}catch{/* Keep incomplete input searchable as text. */}
 }
 return v
}
const candidates=computed(()=>{
 const raw=q.value.trim().toLowerCase(),v=searchKey(raw)
 return rows.value.filter(l=>{
  if(l.trash!==trash.value||tab.value&&![true,!done(l),done(l),late(l)][tab.value])return false
  if(!v)return true
  const fields=[l.name,l.agent,l.rate,l.entry?.rate,planLabel(planMode(l)),...l.instalments.flatMap(i=>[i.date,i.amount/100]),l.type,category(l.type),l.date,l.due,l.note,l.amount/100,paid(l)/100,l.total/100,left(l)/100,...l.sources.flatMap(s=>[s.name,s.amount/100]),...l.pays.flatMap(p=>[p.date,p.amount/100,p.note])].join(' ').toLowerCase()
  return fields.includes(v)||(v!==raw&&fields.includes(raw))
 })
})
const emptyRange=()=>({start:'',end:'',low:'',high:''})
const range=ref(emptyRange())
type Criteria={name:string,kind:string,fund:string}&ReturnType<typeof emptyRange>
const applied=computed<Criteria>(()=>({...range.value,name:name.value,kind:kind.value,fund:fund.value}))
const pending=ref<Criteria>({...applied.value})
const filterCount=computed(()=>[name.value,kind.value,fund.value,range.value.start||range.value.end,range.value.low||range.value.high].filter(Boolean).length)
const nameQuery=ref(''),nameLimit=ref(6)
function checkRange(c:Criteria){
 if(c.start&&c.end&&c.start>c.end)return '起始日期不能晚于结束日期'
 try{
  const low=c.low?cents(c.low):0
  if(c.high&&cents(c.high)<low)return '最低金额不能高于最高金额'
 }catch{return '请输入有效的本金金额，精确到分'}
 return ''
}
const rangeError=computed(()=>checkRange(pending.value))
const byName=new Intl.Collator('zh-CN-u-co-pinyin').compare
const matchingNames=computed(()=>{
 const conditions={...pending.value,...(rangeError.value?emptyRange():{}),name:''}
 const eligible=new Set(candidates.value.filter(l=>matches(l,conditions)&&stated(l.name)).map(l=>l.name))
 if(pending.value.name)eligible.add(pending.value.name)
 return [...eligible].filter(n=>n.includes(nameQuery.value)).sort(byName)
})
const shownNames=computed(()=>{
 const list=matchingNames.value.slice(0,nameLimit.value)
 const selected=pending.value.name
 if(selected&&matchingNames.value.indexOf(selected)>=nameLimit.value)list.push(selected)
 return list
})
watch([nameQuery,()=>pending.value.kind,()=>pending.value.fund],()=>nameLimit.value=6)
function chooseFilterName(n:string){
 pending.value.name=!nameQuery.value&&pending.value.name===n?'':n
 nameQuery.value=''
}
function chooseOnlyName(e:KeyboardEvent){
 if(e.isComposing||!nameQuery.value||matchingNames.value.length!==1)return
 chooseFilterName(matchingNames.value[0])
 ;(e.target as HTMLInputElement).blur()
}
function matches(l:Loan,c:Criteria){
 if(c.start&&l.date<c.start||c.end&&l.date>c.end)return false
 if(c.low&&l.amount<safeAmount(c.low)||c.high&&l.amount>safeAmount(c.high))return false
 return (!c.name||l.name===c.name)&&(!c.kind||loanTypes(l).includes(c.kind))&&(!c.fund||l.sources.some(s=>stated(s.name)===c.fund))
}
function available(key:'kind'|'fund',value:string){
 const c={...pending.value,[key]:value}
 return !!rangeError.value||pending.value[key]===value||candidates.value.some(l=>matches(l,c))
}
const countPreview=computed(()=>rangeError.value||nameQuery.value?0:candidates.value.reduce((n,l)=>n+Number(matches(l,pending.value)),0))
const visible=computed(()=>{
 const result=candidates.value.filter(l=>matches(l,applied.value))
 const mode=sort.value
 return result.sort((a,b)=>{
  if(mode===1)return a.date.localeCompare(b.date)
  if(mode===2)return (a.due||'z').localeCompare(b.due||'z')
  if(mode===3)return left(b)-left(a)
  return b.date.localeCompare(a.date)
 })
})
function toggleFilters(){
 if(panel.value){panel.value='';return}
 hint.value=''
 endSearch()
 pending.value={...applied.value}
 nameQuery.value=''
 nameLimit.value=6
 panel.value='筛选'
 pulse()
}
function applyFilters(){
 if(!countPreview.value)return
 const c=pending.value
 if(JSON.stringify(c)===JSON.stringify(applied.value)){
  panel.value=''
  return
 }
 range.value={start:c.start,end:c.end,low:c.low,high:c.high};name.value=c.name;kind.value=c.kind;fund.value=c.fund
 filter()
 pulse()
}
const monthCounts=computed(()=>{
 const counts:Record<string,number>={}
 if(sort.value<2)for(const l of visible.value){const key=l.date.slice(0,7);counts[key]=(counts[key]||0)+1}
 return counts
})
const sum=computed(()=>(trash.value?[]:visible.value).reduce((a,l)=>({amount:a.amount+l.amount,paid:a.paid+paid(l),left:a.left+Math.max(left(l),0),active:a.active+(done(l)?0:paid(l)),unpaid:a.unpaid+Number(!done(l)),late:a.late+Number(late(l))}),{amount:0,paid:0,left:0,active:0,unpaid:0,late:0}))
const dialog=ref<HTMLDialogElement>(),prompt=ref(''),msg=ref(''),options=ref<string[]>([]),field=ref(''),repeat=ref(''),mode=ref(''),file=ref<HTMLInputElement>(),hint=ref('')
let resolve:(s:string)=>void,timer:number
const dialogVisible=ref(false),dialogError=ref(''),saveError=ref('')
const cancelLabel=computed(()=>({[conflictTitle]:'保留草稿','放弃本次修改？':'继续编辑','保存并结清？':'返回核对','修改到账金额？':'返回核对'} as Record<string,string>)[prompt.value]||'取消')
const decision=computed(()=>options.value.length===1&&!['常用来源','选择姓名','恢复本地副本'].includes(prompt.value))
const recent=ref<Revision>()
function toast(t:string){recent.value=undefined;hint.value=t;clearTimeout(timer);timer=window.setTimeout(()=>hint.value='',4400)}
function ask(title:string,choices:string[],body='',input='',initial=''){
 dialogError.value='';dialogVisible.value=true
 prompt.value=title;msg.value=body;options.value=choices;mode.value=input;field.value=initial;repeat.value=''
 nextTick(()=>{keyboardNav.value=false;dialog.value!.showModal();dialog.value!.querySelector<HTMLElement>('input,.safe')?.focus()})
 return new Promise<string>(r=>resolve=r)
}
function answer(s=''){
 if(!dialogVisible.value)return
 if(s&&mode.value==='export'&&(field.value.length<8||repeat.value!==field.value)){
  dialogError.value=field.value.length<8?'备份密码至少 8 位':'两次密码不一致，请重新确认密码'
  dialog.value?.querySelectorAll('input')[field.value.length<8?0:1]?.focus()
  return
 }
 dialogVisible.value=false;dialog.value?.close();resolve(s);if(stale&&page.value==='首页')refresh()}
async function confirm(s:string,body:string){
 const action=({'放弃本次修改？':'放弃修改','移入回收站？':'移入回收站','删除这次回款？':'删除回款','撤销结清？':'撤销结清','先保存修改？':'保存并继续','替换并恢复？':'确认替换','追加到个人账本？':'确认追加'} as Record<string,string>)[s]
 return !!await ask(s,[action||(s.startsWith('移除')?'移除':'确认')],body)
}
function reset(){range.value=emptyRange();searching.value=false;panel.value='';oldX.value=0;fund.value=q.value=name.value=kind.value=open.value='';tab.value=sort.value=0;trash.value=false;oldScroll.value=0}
function filter(){
 panel.value='';if(!q.value&&!searching.value)limit.value=80;open.value=''
 nextTick(()=>{if(list.value)list.value.scrollTop=0})
}
const searching=ref(false),searchBox=ref<HTMLInputElement>()
let priorPosition=[0,0]
function searchInput(){
 if(q.value)filter()
 else nextTick(()=>list.value?.scrollTo(priorPosition[0],priorPosition[1]))
}
function startSearch(){
 if(!q.value&&!searching.value)priorPosition=[list.value?.scrollLeft||0,list.value?.scrollTop||0]
 searching.value=true
 panel.value=''
}
function endSearch(clear=false){
 searchBox.value?.blur()
 searching.value=false
 if(clear){
  q.value=''
  nextTick(()=>list.value?.scrollTo(priorPosition[0],priorPosition[1]))
 }
}
function clearInput(){
 q.value='';searching.value=true
 nextTick(()=>{list.value?.scrollTo(priorPosition[0],priorPosition[1]);searchBox.value?.focus()})
}
function pulse(){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches && navigator.userActivation?.isActive)
  navigator.vibrate?.(9)
}
async function order(){let s=await ask('排序',orders);if(s){sort.value=orders.indexOf(s);filter()}}
const footerTotals=computed(()=>{
 const s=sum.value
 if(tabs[tab.value]==='已结清')return {label:'出借本金',amount:s.amount,received:s.paid}
 return {label:tabs[tab.value]==='逾期'?'逾期余额':'应收余额',amount:s.left,received:s.active}
})
async function summary(){
 const s=sum.value,f=footerTotals.value
 const lines=['匹配 '+visible.value.length+' 笔 · 逾期 '+s.late+' 笔','出借本金   ¥ '+money(s.amount)]
 if(tab.value===0)lines.push('累计实收   ¥ '+money(s.paid),'','其中未结清 '+s.unpaid+' 笔（含待结清）')
 if(tabs[tab.value]!=='已结清')lines.push(f.label+'   ¥ '+money(f.amount))
 lines.push('累计回款   ¥ '+money(f.received))
 await ask('当前列表汇总',[],lines.join('\n'))
}
async function menu(){
 const choice=await ask('放贷管家',['设置','当前列表汇总',...(!mobile&&!demo?['追加本地账单']:[])])
 if(choice==='设置'){rememberPosition();section.value='';page.value='设置'}
 if(choice==='当前列表汇总')summary()
 if(choice==='追加本地账单')importFile.value?.click()
}
async function localRestore(){
 try{
  const ids=await snapshots()
  if(!ids.length)return toast('暂无操作前副本')
  const dates=ids.map((k,i)=>(i+1)+' · '+new Date(Number(k.split('-').at(-1))).toLocaleString())
  const i=dates.indexOf(await ask('恢复本地副本',dates,'升级写入、追加和替换前自动保留'))
  if(i>=0)await replaceBook(await snapshotBook(ids[i]))
 }catch{toast('读取副本失败，账目未改变')}
}
async function replaceBook(data:ReturnType<typeof readBook>){
 const a=data.loans,active=a.filter(l=>!l.trash)
 if(await confirm('替换并恢复？','将保留操作前副本，再替换当前 '+rows.value.length+' 笔记录。\n恢复出借记录 '+active.length+' 笔，本金 '+money(active.reduce((n,l)=>n+l.amount,0))+' 元，回收站 '+(a.length-active.length)+' 笔，待核对 '+data.review.length+' 组。'))await persist(a,'',true,data.review,true,'已恢复',undefined,data.catalog)
}
async function backup(){
 if(!await ask('导出加密备份',['导出'],'包含回收站和修改历史。请保管好密码，旧版手机不能读取此备份。','export'))return
 const pw=field.value;field.value='';let same=pw===repeat.value;repeat.value=''
 if(!same||pw.length<8)return toast('密码至少 8 位且两次输入须一致')
 try{if(mobile){await nativeBook.exportBook({password:pw});toast('已校验并保存至 下载 / Jiechu');return}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([await crypt(encode(rows.value,review.value,catalog()),pw,true)]));a.download='Jiechu-'+date()+'.jcb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}catch{toast('导出失败，请检查存储空间或下载设置')}
}
async function restore(){
 const f=file.value!.files?.[0];file.value!.value='';if(!f||!await ask('读取备份',['继续'],f.name,'import'))return
 const pw=field.value;field.value=''
 if(f.size>maxBook+48)return toast('备份正文超过 64 MB，账目未改变')
 try{await replaceBook(readBook(await crypt(new Uint8Array(await f.arrayBuffer()),pw,false)))
 }catch{toast('密码错误或备份无效，账目未改变')}
}
const draft=ref(fresh()),amt=ref(''),total=ref(''),src=ref<{name:string,state:string,value:string,refund?:string,amount?:number}[]>([]),dirty=ref(false)
const pay=ref({date:date(),principal:'',interest:'',other:'',note:''}),idx=ref(-1),unallocated=ref(false)
const clone=<T,>(x:T):T=>JSON.parse(JSON.stringify(x))
function enter(p:string,l:Loan){hint.value='';rememberPosition();page.value=p;draft.value=clone(l);dirty.value=false}
const generation=ref(0)
function loadForm(l:Loan){draft.value=clone(l);sourceIndex.value=-1;tool.value='';distribution.value=null;partText.value=l.instalments.map(v=>String(v.amount/100));amt.value=l.amount?String(l.amount/100):'';total.value=l.total>0?String(l.total/100):'';src.value=l.sources.map(s=>({...s,refund:s.repaid==null?'':String(s.repaid/100),value:s.amount?String(s.amount/100):''}))}
const editingLoan=computed(()=>page.value==='出借登记'||page.value==='编辑出借')
const terms=ref(beginTerms(draft.value)),picked=ref<string[]>([]),typed=ref(''),entryPanel=ref('')
const extraTags=ref<string[]>([])
const typeOptions=computed(()=>[...new Set([...categoriesInUse.value,...extraTags.value])])
function toggleType(v:string){
 const pos=picked.value.indexOf(v)
 if(pos>=0)picked.value.splice(pos,1)
 else picked.value.push(v)
 if(category(typed.value.trim())===v)typed.value=''
}
const selectedTypes=computed(()=>[...new Set([...picked.value,category(typed.value.trim())].filter(Boolean))])
function acceptType(){
 const v=category(typed.value.trim())
 if(v&&!typeOptions.value.includes(v))extraTags.value.push(v)
 if(v&&!picked.value.includes(v))picked.value.push(v)
 typed.value=''
}
const savedPlan=ref<Record<string,{parts:Instalment[],text:string[]}>>({})
function edit(l?:Loan){
 enter(l?'编辑出借':'出借登记',l||fresh())
 loadForm(draft.value)
 draft.value.plan=planMode(draft.value)
 terms.value=beginTerms(draft.value)
 picked.value=[...loanTypes(draft.value)]
 extraTags.value=[...picked.value]
 typed.value=entryPanel.value=customTotal.value=''
 savedPlan.value={}
}
const result=computed(()=>quote(draft.value,amt.value,total.value,terms.value))
const detailQuote=computed(()=>{
 const l=current.value
 if(l?.entry)return quote(l,asInput(l.amount),asInput(l.total),beginTerms(l))
})
const sourceWarning=computed(()=>{
 const gap=sourceGap.value
 if(!src.value.length||!gap||src.value.length===1&&!src.value[0].value.trim())return ''
 return '来源合计比本金'+(gap>0?'少 ':'多 ')+money(Math.abs(gap))+' 元，请核对来源金额'
})
const financeChanged=computed(()=>{
 const l=current.value
 return !l||amt.value!==asInput(l.amount)||total.value!==asInput(l.total)||
  l.date!==draft.value.date||l.due!==draft.value.due||JSON.stringify(terms.value)!==JSON.stringify(beginTerms(l))
})
const entryError=computed(()=>{
 if(!editingLoan.value)return ''
 const r=result.value,l=draft.value
 if(r.error&&financeChanged.value)return r.error
 if(terms.value.deal&&r.total<0&&r.amount>0)return '请填协商金额，或撤销修改以恢复原约定'
 if(r.amount<=0)return ''
 const diff=returned(l)-r.amount
 if(diff>0)return '出借本金比已收本金少 '+money(diff)+' 元，请先核对回款'
 if(monthly(l)){
  if(r.total<0)return '请填写应还总额，或先调整按月还款计划'
  return adjustPlan({...l,instalments:l.instalments.map(t=>({...t}))},r.amount,r.total,terms.value)
 }
 return ''
})
const autoSchedule=computed(()=>{
 const l=draft.value,r=result.value
 const previous=current.value
 if(previous&&planMode(previous)==='月结'&&!previous.instalments.length)return []
 return l.plan==='月结'&&!l.instalments.length&&!r.error?
  autoParts(l,r.amount,r.total,terms.value):[]
})
const schedulePreview=computed(()=>autoSchedule.value.length?{...draft.value,amount:result.value.amount,instalments:autoSchedule.value}:draft.value)
const tailNote=computed(()=>{
 const prev=current.value?.instalments.at(-1),last=draft.value.instalments.at(-1)
 if(!prev||!last||prev.interest==null||last.interest==null||last.interest===prev.interest||last.amount!==prev.amount)return ''
 return '末期利息由 '+money(prev.interest)+' 元改为 '+money(last.interest)+' 元'
})
const validRate=computed(()=>terms.value.basis==='rate'||terms.value.deal?terms.value.rate:result.value.rate)
const interestText=computed(()=>terms.value.basis==='interest'?terms.value.interest:asInput(result.value.interest))
const dealDelta=computed(()=>{
 const r=result.value
 return terms.value.deal&&r.interest>=0&&r.originalInterest>=0?r.interest-r.originalInterest:0
})
function recalculate(){
 const r=result.value
 if(terms.value.basis!=='total')total.value=asInput(r.total)
 if(monthly(draft.value)&&!r.error)adjustPlan(draft.value,r.amount,r.total,terms.value)
}
function inputMoney(key:'amount'|'total'|'rate'|'interest',raw:string){
 const v=raw.normalize('NFKC')
 if(key==='amount'){
  if(terms.value.deal&&terms.value.basis==='interest'&&total.value)fixTotal()
  amt.value=v
  syncSource(0)
 }
 else{
  if(key==='total')total.value=v
  basisFor(terms.value,key,v)
 }
 recalculate()
}
function fixTotal(){
 const t=terms.value
 if(t.basis==='interest'&&!t.deal)t.rate=''
 t.basis='total';t.deal=!!t.rate
 t.interest=asInput(safeAmount(total.value)-safeAmount(amt.value))
}
function datesChanged(){
 const l=current.value
 if(l?.due&&draft.value.due>l.due&&l.total>0&&total.value&&terms.value.basis==='rate')fixTotal()
 recalculate()
}
function focusPrincipal(){document.querySelector<HTMLInputElement>('.entry-form input[aria-label="出借本金"]')?.focus()}
const wideFields=(a:string,b:string)=>[a,b].some(v=>v.length>9||v.replaceAll(',','').length>7&&listWidth.value<360)
const principalChanged=computed(()=>current.value&&result.value.amount>0&&result.value.amount!==current.value.amount)
const totalHint=computed(()=>{
 if(!total.value)return ''
 if(principalChanged.value&&result.value.total===current.value?.total)return '不变'
 return terms.value.deal?'协商后':terms.value.basis!=='total'?'自动':''
})
const interestHint=computed(()=>{
 if(!interestText.value)return ''
 const old=current.value
 if(principalChanged.value&&old&&old.total>=old.amount&&old.total-old.amount!==result.value.interest)return '原 '+money(old.total-old.amount)
 return terms.value.deal?'协商后':terms.value.basis!=='interest'?'自动':''
})
function openPanel(which:string){
 sourceIndex.value=-1
 entryPanel.value=entryPanel.value===which?'':which
 if(!entryPanel.value)return
 nextTick(()=>document.querySelector('.entry-extra')?.scrollIntoView({block:'nearest'}))
}
function addSource(){
 src.value.push({name:'',value:'',state:'未归还'})
 sourceIndex.value=src.value.length-1
 nextTick(()=>document.querySelector('.edit-source .block')?.scrollIntoView({block:'nearest'}))
}
function sourcePaid(state:string,amount:number,v?:string,remaining=false){
 const repaid=v?safeAmount(v):state==='已归还'?amount:state==='未归还'?0:null
 return repaid===null?'待核对':exact(remaining?amount-repaid:repaid)
}
function sourceValue(i:number){
 return src.value[i]?.value||(src.value.length===1?amt.value:'')
}
function syncSource(i:number,paidChanged=false){
 const s=src.value[i]
 if(!s||s.state==='无需归还')return
 if(!s.refund){
  // Old entries may record only the fully returned status. On amount edits
  // retain that historical amount instead of silently raising the repayment.
  if(paidChanged){s.state='待核对';return}
  const old=s.amount
  if(s.state!=='已归还'||!old||old===safeAmount(sourceValue(i)))return
  s.refund=String(old/100)
 }
 const n=safeAmount(s.refund),amount=safeAmount(sourceValue(i))
 s.state=!n?'未归还':n===amount?'已归还':n<amount?'部分归还':'待核对'
}
function selectSourceState(i:number){
 const s=src.value[i]
 s.refund=s.state==='已归还'?sourceValue(i):s.state==='未归还'?'0':''
}
const selectedPay=ref(0)
const viewed=computed(()=>current.value?.pays[selectedPay.value])
function payInfo(i:number){hint.value='';selectedPay.value=i;tool.value='回款详情'}
const tool=ref(''),person=ref(''),lookup=ref(''),config=ref(rule()),slot=ref(0),fee=ref(''),future=ref(false),extendDate=ref(''),addFee=ref(''),distribution=ref<Record<string,string>|null>(null)
const directory=computed(()=>names.value.filter(n=>n.includes(lookup.value.trim())).sort(byName))
const contactCounts=computed(()=>{
 const counts=new Map<string,number>()
 for(const l of rows.value)if(!l.trash)counts.set(l.name,(counts.get(l.name)||0)+1)
 return counts
})
const personal=computed(()=>rows.value.filter(l=>!l.trash&&l.name===person.value).sort((a,b)=>b.date.localeCompare(a.date)))
function contacts(){hint.value='';person.value=lookup.value='';tool.value='借款人通讯录'}
function chooseName(n:string){draft.value.name=n;tool.value=''}
let toolScroll=0
watch(tool,(value,old)=>{
 if(value&&!old)toolScroll=document.querySelector('main')?.scrollTop||0
 if(!value&&old)nextTick(()=>document.querySelector('main')?.scrollTo(0,toolScroll))
})
function exitTool(){
 if(tool.value==='借款人通讯录'&&person.value){person.value='';return}
 tool.value=''
}
const targetParts=computed(()=>{
 const l=draft.value
 try{
  const principal=cents(amt.value)
  if(tool.value==='月结设置')return previewRule(schedulePreview.value,config.value,principal)
  const parts=clone(schedulePreview.value.instalments)
  if(tool.value==='调整利息'){
   const value=cents(fee.value)
   for(let i=slot.value;i<(future.value?parts.length:slot.value+1);i++)parts[i].interest=value
  }
  if(tool.value==='出借延期'){
   check(extendDate.value>l.due,'新到期日须晚于原到期日')
   const last=parts.at(-1)!
   last.date=extendDate.value;last.interest=last.interest!+cents(addFee.value||'0')
  }
  if(!monthly(schedulePreview.value))return []
  return parts.map((t,i)=>({...t,amount:t.interest!+(i===parts.length-1?principal:0)}))
 }catch{return []}
})
const sumParts=(a:Instalment[])=>a.reduce((n,t)=>n+t.amount,0)
const proposal=computed(()=>({...draft.value,amount:safeAmount(amt.value),instalments:targetParts.value,total:sumParts(targetParts.value),due:targetParts.value.at(-1)?.date||''}))
function safeAmount(v:string){try{return cents(v)}catch{return 0}}
function applyParts(parts:Instalment[]){
 const l=draft.value
 l.amount=cents(amt.value);l.instalments=parts;l.plan='月结';l.due=parts.at(-1)!.date
 total.value=asInput(sumParts(parts));partText.value=parts.map(p=>asInput(p.amount))
 fixTotal()
 savedPlan.value={}
 tool.value=''
}
async function commitParts(){
 try{
  const l=proposal.value
  if(tool.value==='月结设置'&&l.instalments===schedulePreview.value.instalments){exitTool();return}
  check(l.instalments.length&&l.instalments[0].date>=l.date,'请核对日期、期数、本金及利息')
  check(balances(l).every(t=>t.interest>=0),'新利息低于已抵扣金额，请先调整回款归属')
  check(l.pays.every(p=>Object.keys(p.allocation||{}).every(id=>l.instalments.some(t=>t.id===id))),'已有回款关联被移除的期次，请先核对')
  if(tool.value==='月结设置'&&(draft.value.instalments.length||total.value||draft.value.due)){
   const summary='新到期日 '+l.due+'，应还总额 '+exact(l.total)+' 元。原约定将被替换，实收不变。'
   const details=planChanges(draft.value.instalments,l.instalments,money)
   if(!await ask('应用新计划？',['应用计划'],[summary,...details].join('\n')))return
  }
  applyParts(l.instalments)
 }catch(e){toast((e as Error).message)}
}
function openRule(){
 const l=draft.value
 if(!safeAmount(amt.value))return toast('请先填写出借本金')
 config.value=editRule(schedulePreview.value)
 if(!monthly(schedulePreview.value)&&terms.value.basis==='rate'&&result.value.day>=0){
  const first=repeatDate(l.date,+l.date.slice(-2),1)
  config.value.fee=asInput(quote({...l,due:first},amt.value,'',terms.value).interest)
 }
 tool.value='月结设置'
}
async function changeMode(m:string){
 const l=draft.value
 if(m===l.plan)return
 if(l.instalments.length){
  if(l.pays.some(p=>p.allocation&&Object.values(p.allocation).some(Boolean)))return toast('已有抵扣，请先在回款记录中解除分配')
  if(!await ask('改为'+planLabel(m)+'？',['确认切换'],m==='最后结'?'保存后移除分期，保留总额、到期日与回款。':m==='月结'?'按月重新排期，回款保持不变。':'保留各期金额和日期，取消自动排期。'))return
  savedPlan.value[l.plan]={parts:clone(l.instalments),text:[...partText.value]}
 }
 const old=savedPlan.value[m]
 const keep=m==='自定义'?l.instalments.map(({date,amount,estimate})=>({date,amount,estimate})):[]
 l.instalments=old?clone(old.parts):keep
 partText.value=old?[...old.text]:keep.map(t=>asInput(t.amount))
 l.plan=m
 recalculate()
}
async function selectMode(m:string,e:Event){
 const input=e.target as HTMLInputElement
 const group=input.closest('.ls-segments')!
 await changeMode(m)
 for(const el of group.querySelectorAll<HTMLInputElement>('input'))el.checked=el.value===draft.value.plan
}
function adjust(i:number){slot.value=i;fee.value=String(schedulePreview.value.instalments[i].interest!/100);future.value=false;tool.value='调整利息'}
function extend(){extendDate.value='';addFee.value='';tool.value='出借延期'}
const dueParts=computed(()=>balances(draft.value,idx.value))
const allocation=computed(()=>{
 const l=draft.value
 const interest=unallocated.value?0:safeAmount(pay.value.interest)
 return distribution.value?Object.fromEntries(dueParts.value.map(t=>[t.id,safeAmount(distribution.value![t.id]||'0')])):distribute(l,interest,idx.value)
})
const difference=computed(()=>safeAmount(pay.value.interest)-Object.values(allocation.value).reduce((a,b)=>a+b,0))
function manual(){distribution.value=Object.fromEntries(Object.entries(allocation.value).map(([k,v])=>[k,String(v/100)]))}
function planText(l:Loan){return planLabel(planMode(l))+(monthly(l)?' · '+l.instalments.length+' 期':'')}
const sourceGap=computed(()=>safeAmount(amt.value)-src.value.reduce((n,s)=>n+safeAmount(s.value),0))
function rememberPosition(){
 hint.value=''
 endSearch()
 if(list.value){oldScroll.value=list.value.scrollTop;oldX.value=list.value.scrollLeft}
 panel.value=''
}
async function showDetails(l:Loan){
 temporary.value=false
 rememberPosition()
 open.value=l.key
 generation.value++;loadForm(l);steps.value=[];sourceIndex.value=-1
 dirty.value=false
 page.value='出借详情'
}
async function canLeave(){
 if(!dirty.value)return true
 if(!await confirm('先保存修改？','保存当前出借记录后继续。'))return false
 await saveLoan()
 return !dirty.value
}
async function reveal(){
 if(!masked.value)return true
 if(!await ask('临时显示金额？',['临时显示'],'退出编辑或切到后台后自动隐藏。'))return false
 temporary.value=true;return true
}
async function moreLoan(l:Loan){
 if(!await canLeave())return
 l=current.value||l
 const actions=['修改历史',...(done(l)?['撤销结清']:[]),'移入回收站']
 const choice=await ask('出借操作',actions)
 if(choice==='修改历史')page.value='修改历史'
 else if(choice==='移入回收站'){
  if(await confirm('移入回收站？','该笔出借记录及相关回款将移出统计，可从回收站恢复。'))await change({...l,trash:true})
 }else if(choice&&await confirm('撤销结清？','按现有回款重新计算余额与逾期。'))await change({...l,closed:'',legacySettled:false},'撤销结清')
}
const channel=!mobile&&!demo&&typeof BroadcastChannel!=='undefined'?new BroadcastChannel('jiechu-personal'):null
let stale=false
const loading=ref(false)
async function refresh(){
 if(loading.value||busy.value||page.value!=='首页'||dialog.value?.open)return
 loading.value=true
 try{
  do{
   stale=false
   const book=await load()
   rows.value=book.loans;review.value=book.review
   ready.value=true
  }while(stale)
 }catch{fatal.value='无法读取本地账本，已停止写入。';ready.value=false}
 finally{loading.value=false}
}
if(channel)channel.onmessage=event=>{
 stale=true
 if(busy.value||dialogVisible.value)return
 if(page.value==='首页')refresh()
 else if(page.value==='出借详情'&&!dirty.value){
  if(!event.data?.key||event.data.key===open.value)home()
 }
 else toast(dirty.value?'其他页面已更新，保存时会核对改动':'其他页面已更新，返回首页后刷新')
}
type ImportState={possible:{old:Loan,incoming:Loan}[],keep:(boolean|null)[],add:Loan[],notes:string[],skipped:number}
const importState=ref<ImportState>()
const importCount=computed(()=>importState.value?importState.value.add.length+importState.value.keep.filter(Boolean).length:0)
async function commitImport(){
 const s=importState.value
 if(!s||s.keep.includes(null))return
 const next=[...s.add,...s.possible.filter((_,i)=>s.keep[i]).map(p=>p.incoming)]
 if(!next.length&&s.notes.length===review.value.length){await home();return toast('未追加账目')}
 await persist([...rows.value,...next],'',true,s.notes,true,'已追加 '+next.length+' 笔')
}
async function appendFile(){
 const input=importFile.value!,f=input.files?.[0];input.value=''
 if(!f||mobile)return
 try{
  if(f.size>maxBook)return toast('文件超过 64 MB，未导入')
  const data=readBook(new Uint8Array(await f.arrayBuffer()))
  const byKey=new Map(rows.value.map(r=>[r.key,r]))
  const add:Loan[]=[]
  const possible:{old:Loan,incoming:Loan}[]=[]
  const index=new Map<string,Loan[]>()
  const groupKey=(l:Loan)=>JSON.stringify([l.date,l.amount,[...loanTypes(l)].sort()])
  for(const l of rows.value){
   const k=groupKey(l)
   if(!index.has(k))index.set(k,[])
   index.get(k)!.push(l)
  }
  for(const incoming of data.loans){
   if(byKey.has(incoming.key))continue
   const old=index.get(groupKey(incoming))?.find(r=>r.name===incoming.name||incoming.alias||r.alias)
   if(old)possible.push({old,incoming})
   else{
    add.push(incoming)
    const k=groupKey(incoming)
    if(!index.has(k))index.set(k,[])
    index.get(k)!.push(incoming)
   }
  }
  const skipped=data.loans.length-add.length-possible.length
  const notes=Array.from(new Set([...review.value,...data.review]))
  const n=notes.length-review.value.length
  if(!add.length&&!n&&!possible.length)return toast('账目编号均已存在，未重复导入')
  if(possible.length){
   importState.value={possible,keep:possible.map(()=>null),add,notes,skipped}
   rememberPosition();page.value='导入核对'
   return
  }
  if(await confirm('追加到个人账本？','新增 '+add.length+' 笔 · 跳过 '+skipped+' 笔相同编号的出借记录\n新增待核对 '+n+' 组 · 保留原记录和导入前快照'))
   await persist([...rows.value,...add],'',true,notes,true)
 }catch{toast('文件无效，未导入')}
}
async function home(){tool.value='';importState.value=undefined;temporary.value=false;hint.value='';open.value='';page.value='首页';dirty.value=false;if(stale||(!mobile&&!channel))await refresh();await nextTick();if(list.value)list.value.scrollTo(oldX.value,oldScroll.value)}
async function back(){if(page.value==='设置'&&section.value){section.value='';return}if(sourceIndex.value>=0){sourceIndex.value=-1;return}if(dirty.value&&!await confirm('放弃本次修改？','未保存的修改将丢失。'))return;if(page.value!=='出借详情'&&current.value)return showDetails(current.value);home()}
const conflictTitle='另一页改了这笔出借'
async function reviewConflict(before:Loan|undefined,other:Loan|undefined,local:Loan,undo?:Revision){
 const incoming=other&&before?audit(before,clone(other),'其他页面'):undefined
 const changes=(record:Loan,r?:Revision)=>{
  if(!r?.fields.length)return titled(record)+'　本金 '+money(record.amount)
  const dates=planDates(record.instalments)
  return r.fields.map(d=>labels[d.field as keyof typeof labels]+'　'+describe(d.field,d.after,dates)).join('\n')
 }
 const info=['其他页面已保存',other?changes(other,incoming):'当前账本中已无这笔记录',
  '本页未保存',changes(local,undo),'可选中文字复制。查看新版会放弃本页修改。'].join('\n')
 busy.value=false
 const choice=await ask(conflictTitle,['放弃并查看新版'],info)
 if(!choice)return
 busy.value=true
 const book=await load()
 rows.value=book.loans;review.value=book.review;stale=false
 const currentRow=book.loans.find(v=>v.key===local.key)
 if(currentRow&&!currentRow.trash)await showDetails(currentRow)
 else await home()
}
async function persist(a:Loan[],key:string,clear=false,notes=review.value,snapshot=false,notice='已保存',undo?:Revision,restored?:Catalog){
 if(busy.value||loading.value||dialogVisible.value)return
 if(stale&&!key)return toast('账本已更新，请返回首页后重新核对')
 busy.value=true;saveError.value=''
 try{
  // Rebase only this single record. Never replay an import or full-book replacement.
  const before=rows.value.find(l=>l.key===key),local=a.find(l=>l.key===key)
  for(let attempt=0;;attempt++){
   let expected
   if(stale&&key&&local){
    const {book,version}=await latest()
    const other=book.loans.find(l=>l.key===key)
    if(JSON.stringify(before)!==JSON.stringify(other)){
     await reviewConflict(before,other,local,undo)
     return
    }
    expected=version
    a=before?book.loans.map(l=>l.key===key?local:l):[local,...book.loans]
    notes=book.review
    restored=book.catalog
   }
   try{await save(a,notes,snapshot,restored||catalog(),expected);break}
   catch(e){
    if(!(e instanceof BookChanged))throw e
    stale=true
    if(!key||attempt>=2)throw e
   }
  }
  stale=false
  if(!key)restoreCatalog(restored)
  rows.value=a;review.value=notes;channel?.postMessage({key})
  if(clear)reset()
  if(local&&!local.trash&&!trash.value)await showDetails(local)
  else await home()
  pulse();toast(notice);recent.value=undo?.fields.length&&local&&!local.trash?undo:undefined
 }catch(e){saveError.value='未保存，'+(e as Error).message;toast(saveError.value)}
 finally{busy.value=false}
}
async function change(l:Loan,action='修改出借记录'){
 const before=rows.value.find(x=>x.key===l.key)
 const r=audit(before,l,before?l.trash!==before.trash?l.trash?'移入回收站':'恢复出借记录':action:'出借登记')
 if(!r){dirty.value=false;return showDetails(l)}
 const remind=pendingClose(l)&&(!before||!pendingClose(before)||l.total!==before.total||paid(l)!==paid(before))
 rememberPosition()
 await persist(before?rows.value.map(x=>x.key===l.key?l:x):[l,...rows.value],l.key,!before,review.value,false,remind?'已收齐，请手动结清':'已保存',r)
}
const paymentDates=computed(()=>current.value?paymentTimeline(current.value):undefined)
function describe(k:string,x:any,dates?:PeriodDates):string{
 if(masked.value)return '••••'
 if(x===null||x==='')return '空'
 if(typeof x==='boolean')return x?'是':'否'
 if(k==='amount'||k==='total')return money(x)
 if(k==='plan')return planLabel(x)
 if(k==='entry')return [x.types.join('、'),x.deal?'协商后金额':({rate:'按月利率计算',interest:'按利息计算',total:'按总额计算'} as Record<string,string>)[x.basis],x.rate?'月利率 '+x.rate+'%':'',x.interest>=0?'利息 '+money(x.interest):''].filter(Boolean).join(' · ')||'未约定'
 if(k==='payment'){
  const periods=Object.entries((x.allocation||{}) as Record<string,number>).filter(([,v])=>v>0).map(([key,v])=>{
   const t=dates&&Object.hasOwn(dates,key)?dates[key]:undefined
   return (t?.date?(t.current?'当前计划 ':'')+'第 '+t.period+' 期 '+t.date:'原期次日期待核对')+' '+money(v)
  })
  return [x.date,x.kind,money(x.amount),x.kind==='本息都有'?'本金 '+money(x.principal)+' 利息 '+money(x.amount-x.principal):'',periods.length?'抵扣 '+periods.join(' / '):'',x.note].filter(Boolean).join(' ')
 }
 if(Array.isArray(x))return x.map(v=>[v.name||v.date,v.estimate?'约':'',money(v.amount),v.state,v.repaid!=null?'已归还 '+money(v.repaid):''].filter(Boolean).join(' ')).join('、')||'空'
 return String(x)
}
function diff(r:Revision,reverse=false,restored?:Loan){
 const preview=restored?{before:planDates(restored.instalments),after:planDates(current.value?.instalments)}:undefined
 return r.fields.map(d=>{
 const dates=preview||paymentDates.value?.get(d)
 const pair=[describe(d.field,d.before,dates?.before),describe(d.field,d.after,dates?.after)]
 return labels[d.field as keyof typeof labels]+'　'+(reverse?pair.reverse():pair).join(' → ')}).join('\n')
}
async function restoreChange(r:Revision){
 const l=current.value
 if(!l||dirty.value)return toast('请先核对当前修改')
 if(masked.value)return toast('请先在隐私安全中显示金额再核对')
 try{
  const next=revert(l,r)
  if(!await ask(done(next)&&!done(l)?'恢复并确认结清？':'恢复这次修改前的内容？',['确认恢复'],diff(r,true,next)+(done(next)&&!done(l)?'\n'+settlement(next):'')))return
  await change(next,'恢复修改')
 }catch(e){toast((e as Error).message)}
}
function settlement(l:Loan){
 const gap=paid(l)-l.total
 return [(l.total>0?'应还总额　¥ '+exact(l.total):'出借本金　¥ '+exact(l.amount)),'累计回款　¥ '+exact(paid(l)),l.total<0?'未约定应还总额，请核对。':gap?(gap>0?'多收':'少收')+'　¥ '+exact(Math.abs(gap)):'已收齐','结清后退出未结清汇总，不新增回款。'].join('\n')
}
const partText=ref<string[]>([])
function addCustomPart(){
 draft.value.instalments.push({date:draft.value.due||draft.value.date,amount:0,estimate:false})
 partText.value.push('')
 nextTick(()=>document.querySelector('.ls-plan-slot .block:last-child')?.scrollIntoView({block:'nearest'}))
}
function updateCustomPlan(){
 const l=draft.value,parts=l.instalments
 if(!parts.length||parts.some(t=>t.estimate||!t.amount)){
  if(customTotal.value&&customTotal.value===total.value){
   total.value=customTotal.value=''
   terms.value=beginTerms(fresh())
  }
  return
 }
 l.due=parts.map(t=>t.date).sort().at(-1)!
 if(!total.value||terms.value.basis===''||(!current.value&&terms.value.basis==='total'&&!terms.value.deal&&customTotal.value===total.value)){
  total.value=customTotal.value=asInput(sumParts(parts))
  fixTotal()
 }
 recalculate()
}
const customTotal=ref('')
function updatePart(i:number,s:string){
 partText.value[i]=s
 try{draft.value.instalments[i].amount=cents(s)}catch{draft.value.instalments[i].amount=0}
 updateCustomPlan()
}
async function saveLoan(close=false){
 if(busy.value||dialogVisible.value)return

 try{
 if(close&&page.value==='出借详情'&&current.value){
   if(!await reveal())return
   const l=clone(current.value)
   if(await ask('保存并结清？',['确认结清'],settlement(l))){l.closed=date();validate([l]);await change(l,'手动结清')}
   temporary.value=false;return
 }
 const l=clone(draft.value)
 if(typed.value.trim()&&!category(typed.value.trim()))throw Error('请填写有效的借款类型或留空')
 const tags=selectedTypes.value
 const changedTypes=!current.value||JSON.stringify(loanTypes(current.value))!==JSON.stringify(tags)
 if(current.value&&planMode(current.value)===l.plan&&!monthly(l)&&
    JSON.stringify(l.instalments)===JSON.stringify(current.value.instalments))l.plan=current.value.plan
 l.name=l.name.trim();check(l.name,'请填写借款人姓名');check(amt.value,'请填写出借本金')
 check(!/[一二三四五六七八九十两零百]/.test(amt.value),'本金金额请用数字填写，如 12000 或 1.2万')
 check(!entryError.value,entryError.value)
 check(!sourceWarning.value,sourceWarning.value)
 if(autoSchedule.value.length)l.instalments=clone(autoSchedule.value)
 if(!monthly(l))for(const p of l.pays)if(p.allocation&&!Object.values(p.allocation).some(Boolean))delete p.allocation
 l.amount=cents(amt.value)
 try{l.total=total.value.trim()?cents(total.value):-1;check(l.total!==0,'')}catch{throw Error('请核对应还总额')}
 l.sources=src.value.map((s,i)=>{
  function invalid(field:number,message:string):never{
   entryPanel.value='source'
   sourceIndex.value=i
   nextTick(()=>document.querySelectorAll<HTMLInputElement>('.edit-source .block input')[field]?.focus())
   throw Error(message)
  }
  if(!s.name.trim())invalid(0,'请填写来源名称')
  const amount=src.value.length===1&&!s.value.trim()?l.amount:safeAmount(s.value)
  if(!amount)invalid(1,'请核对来源金额')
  let repaid:number|undefined
  if(s.state!=='无需归还'&&s.refund?.trim()){
   try{repaid=cents(s.refund)}catch{invalid(2,'请核对已归还金额')}
   if(repaid>amount)invalid(2,'已归还金额超过来源金额 '+money(repaid-amount)+' 元')
  }
  return {name:s.name.trim(),amount,state:repaid==null?s.state:repaid===amount?'已归还':repaid?'部分归还':'未归还',...(repaid==null?{}:{repaid})}
 })
 if(l.plan==='月结'&&!l.instalments.length&&!(current.value&&planMode(current.value)==='月结'))throw Error('请补充到期日期和利息，或点「设置每月重复」排期')
 if(monthly(l)){
  l.instalments.at(-1)!.amount=l.amount+l.instalments.at(-1)!.interest!
 }
 l.instalments.sort((a,b)=>a.date.localeCompare(b.date))
 if(l.instalments.length){
  const last=l.instalments[l.instalments.length-1]
  if(current.value&&current.value.due!==l.due&&current.value.due===last.date&&l.due)last.date=l.due
  if(current.value?.due&&!l.due&&current.value.instalments.length)throw Error('请先在编辑出借中调整最后一期日期')
  if(!l.due||l.due===current.value?.due)l.due=last.date
  if(!monthly(l)&&l.instalments.length===1&&l.total>0&&l.total!==current.value?.total&&last.amount===current.value?.instalments[0]?.amount){last.amount=l.total;last.estimate=false}
  if(l.instalments.some(v=>v.estimate)){
   if(l.total===current.value?.total&&!current.value?.instalments.some(v=>v.estimate))l.total=-1
  }else{
   const planned=l.instalments.reduce((n,v)=>n+v.amount,0)
   if(l.total<0&&current.value&&current.value.total>0&&current.value.instalments.length)throw Error('已有还款计划合计 '+money(planned)+' 元，请先调整分期')
   if(l.total<0)l.total=planned
   check(l.total===planned,'各期金额之和需等于应还总额')
  }
  check(l.due===last.date&&l.instalments.every(v=>v.date<=last.date),'请核对最后一期与到期日')
 }
 if(financeChanged.value||changedTypes||l.total!==current.value?.total){
  l.type=storedCategory(tags.join('、'))
  const t={...terms.value}
  if(l.total>0&&(!t.basis||l.total!==result.value.total)){
   t.basis='total';t.deal=!!t.rate
  }
  l.entry=entryFields(l,t,tags,result.value.rate)
 }
 checkPlan(l)
 validate([l])
 if(current.value&&l.name!==current.value.name)l.alias=false
 if(close){
  if(!await reveal())return
  if(!await ask('保存并结清？',['确认结清'],(dirty.value?'将同时保存本次修改。\n':'')+settlement(l)))return
  l.closed=date();temporary.value=false
 }
 await change(l,close?'手动结清':'修改出借记录')
 }catch(e){issue(e)}
}
const planWarning=computed(()=>{
 const parts=draft.value.instalments
 if(!parts.length||parts.some(p=>p.estimate)||!total.value)return ''
 try{
  const gap=cents(total.value)-parts.reduce((s,p)=>s+p.amount,0)
  if(!monthly(draft.value)&&parts.length===1&&parts[0].amount===current.value?.instalments[0]?.amount&&cents(total.value)!==current.value?.total)return '保存时将同步调整这期约定金额'
  return gap?'与分期合计相差 '+money(Math.abs(gap))+' 元，请核对总额或分期金额。':''
 }catch{return ''}
})
function issue(e:unknown){
 const msg=(e as Error).message
 toast(msg)
 if(editingLoan.value&&entryPanel.value==='source'&&sourceIndex.value>=0&&/来源|已归还/.test(msg))return
 const selector=msg==='请核对应还总额'?'input[aria-label="应还总额"]':/本次利息/.test(msg)?'.split label:last-child input':/来源/.test(msg)?'.block input[placeholder="单项可留空"]':/各期|分期|最后一期/.test(msg)?'.block input[inputmode]':/日期|到期日|出借日/.test(msg)?'.pick[aria-label*="日期"]':/姓名/.test(msg)?'.who input':'input[inputmode="decimal"]'
 document.querySelector<HTMLElement>(selector)?.focus()
}
async function receipt(l:Loan,i=-1){
 if(!await canLeave()||!await reveal())return
 l=current.value||l
 if(i<0&&done(l))return
 enter(i<0?'登记回款':'修改回款',l);idx.value=i
 const p=l.pays[i]
 unallocated.value=p?.kind==='未区分'
 // Preserve saved period links, including historical interest still awaiting allocation.
 distribution.value=p&&monthly(l)&&!unallocated.value&&p.amount>p.principal
  ?Object.fromEntries(Object.entries(p.allocation||{}).map(([k,n])=>[k,String(n/100)])):null
 pay.value={date:p?.date||date(),principal:p?.principal?String(p.principal/100):'',interest:p&&!unallocated.value&&p.amount>p.principal?String((p.amount-p.principal)/100):'',other:p&&unallocated.value?String(p.amount/100):'',note:p?.note||''}
 await nextTick();document.querySelector<HTMLInputElement>('input.amount')?.focus()
}
const oldPay=computed(()=>page.value==='修改回款'?draft.value.pays[idx.value]:undefined)
const delta=computed(()=>{try{return oldPay.value?receiptTotal()-oldPay.value.amount:0}catch{return 0}})
const duePreview=computed(()=>{
 const l=current.value
 if(!l||done(l))return 0
 try{return total.value.trim()?Math.max(0,cents(total.value)-paid(l)):left({...l,amount:cents(amt.value),total:-1})}catch{return left(l)}
})
const afterPay=computed(()=>{
 const l=draft.value
 try{
  const a=l.pays.slice();a[idx.value<0?a.length:idx.value]={...split(),date:pay.value.date,note:''}
  return exact(left({...l,pays:a}))
 }catch{return '请核对金额'}
})
function split(asSingle=unallocated.value){
 const p=pay.value
 function part(value:string,label:string){
  try{return asSingle?0:cents(value||'0')}catch{throw Error('请核对本次'+label+'金额')}
 }
 const principal=part(p.principal,'本金'),interest=part(p.interest,'利息')
 const amount=asSingle?cents(p.other||'0'):principal+interest
 return {principal,amount,kind:asSingle?'未区分':interest?principal?'本息都有':'利息':'本金'}
}
// In split mode, a retained single amount is a target, never an inferred principal.
const splitGap=computed(()=>{
 if(unallocated.value||!pay.value.other)return 0
 try{return cents(pay.value.other)-split(false).amount}catch{return null}
})
const receiptTotal=()=>pay.value.other?cents(pay.value.other):split().amount
function switchReceipt(single:boolean){
 if(unallocated.value===single)return
 try{
  const amount=receiptTotal()
  if(single)pay.value.other=amount?String(amount/100):''
  else pay.value.other=split(false).amount===amount?'':String(amount/100)
  unallocated.value=single
 }catch(e){issue(e)}
}
const appliedInterest=computed(()=>dueParts.value.map((t,i)=>({period:i+1,amount:allocation.value[t.id]})).filter(t=>t.amount>0))
const keyboardNav=ref(false)
const preview=computed(()=>{try{return '¥ '+exact(receiptTotal())}catch{return '请核对金额'}})
async function savePay(){
 try{
 const l=clone(draft.value),p=pay.value,parts=split(),before=oldPay.value
 check(splitGap.value===0,'请先核对本金和利息，合计应等于到账金额')
 check(parts.amount>0,unallocated.value?'请填写到账金额':'请输入本次收回本金或利息')
 // Keep the existing field order so an unchanged receipt stays a no-op in history.
 const payment:Loan['pays'][number]={...before,id:before?.id||crypto.randomUUID(),date:p.date,...parts,note:p.note}
 const review:string[]=[]
 if(before&&delta.value)review.push('到账 '+exact(before.amount)+' → '+exact(parts.amount)+' 元','累计回款将'+(delta.value>0?'增加':'减少')+exact(Math.abs(delta.value))+' 元。')
 if(before&&(before.kind!==parts.kind||(before.principal!==parts.principal&&(!delta.value||before.kind==='本息都有')))){
  const nature=(v:typeof parts)=>v.kind==='未区分'?'未区分本息':'本金 '+money(v.principal)+'、利息 '+money(v.amount-v.principal)
  review.push(nature(before)+' → '+nature(parts))
 }
 if(monthly(l)&&!unallocated.value&&parts.amount>parts.principal){
  if(distribution.value)for(const [i,t] of dueParts.value.entries()){
   const n=cents(distribution.value[t.id]||'0')
   check(n<=t.interest,'第 '+(i+1)+' 期抵扣超过欠息，请调整本次抵扣')
  }
  check(difference.value>=0,'抵扣超过本次利息，请调整期次金额或恢复自动')
  const assigned=Object.entries(allocation.value).filter(([,n])=>n>0)
  if(assigned.length||before?.allocation)payment.allocation=Object.fromEntries(assigned)
  if(difference.value&&(!before||unassigned(before)!==difference.value))review.push(exact(difference.value)+' 元利息将计入实收，暂不抵扣期次。')
 }else delete payment.allocation
 if(before&&monthly(l)){
  let changed=false
  for(const [i,t] of dueParts.value.entries()){
   const old=before.allocation?.[t.id]||0,next=payment.allocation?.[t.id]||0
   if(old===next)continue
   changed=true
   review.push('第 '+(i+1)+' 期（'+shortDate(t.date)+'）抵扣 '+money(old)+' → '+money(next)+' 元')
  }
  if(!changed&&before.allocation&&payment.allocation)payment.allocation=clone(before.allocation)
 }
 l.pays[idx.value<0?l.pays.length:idx.value]=payment
 validate([l])
 if(review.length){
  const title=before?(delta.value?'修改到账金额？':'修改回款分配？'):'还有利息未分配'
  if(!await ask(title,[before?'确认修改':'保留待分配'],review.join('\n')))return
 }
 await change(l,idx.value<0?'登记回款':'修改回款')
 }catch(e){issue(e)}
}
async function remove(){const l=clone(draft.value)
 const [removed]=l.pays.splice(idx.value,1)
 const body='删除 '+removed.date+' 的 '+exact(removed.amount)+' 元回款后，累计回款为 '+exact(paid(l))+' 元。\n'+
  (done(l)?'仍为已结清，应收余额为 0。若需继续收款，请在出借详情右上角选择“撤销结清”。':'应收余额为 '+exact(left(l))+' 元。')+
  '\n可从修改历史恢复这笔回款。'
 if(!await confirm('删除这次回款？',body))return
 await change(l,'删除回款')
}
const steps=ref<string[]>([])
let baseline=''
let rewinding=false
function capture(){
 const {changes,...fields}=draft.value
 const entry=editingLoan.value?{terms:terms.value,picked:picked.value,typed:typed.value,plans:savedPlan.value,customTotal:customTotal.value}:undefined
 return JSON.stringify({fields,entry,distribution:distribution.value,amt:amt.value,total:total.value,src:src.value,parts:partText.value,pay:pay.value,unallocated:unallocated.value})
}
watch(()=>[page.value+generation.value,capture()],([p,now],[oldP,prev])=>{
 if(p!==oldP){steps.value=[];baseline=now;dirty.value=false;saveError.value=''}
 else if(!rewinding&&prev!==now){steps.value.push(prev);dirty.value=now!==baseline;saveError.value=''}
 rewinding=false
})
function undoEdit(){
 const prev=steps.value.pop()
 if(!prev)return
 rewinding=true
 const v=JSON.parse(prev)
 Object.assign(draft.value,v.fields);distribution.value=v.distribution
 if(v.entry){
  terms.value=v.entry.terms;picked.value=v.entry.picked;typed.value=v.entry.typed;savedPlan.value=v.entry.plans;customTotal.value=v.entry.customTotal
 }
 amt.value=v.amt;total.value=v.total;src.value=v.src;partText.value=v.parts;pay.value=v.pay;unallocated.value=v.unallocated
 dirty.value=prev!==baseline
 nextTick(()=>rewinding=false)
}
function history(l:Loan){return l.pays.map((p,i)=>({...p,i})).sort((a,b)=>b.date.localeCompare(a.date)||b.i-a.i)}
onMounted(refresh)
const namedSources=computed(()=>src.value.map((v,i)=>({v,i})).filter(({v})=>stated(v.name)))
const compactFooter=computed(()=>Math.max(money(footerTotals.value.received).length,money(footerTotals.value.amount).length)>Math.floor((listWidth.value-144)/(18*textScale.value))-2)
const exact=(n:number)=>masked.value?'••••':n<0?'':(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
function scrollList(e:Event){
 const m=e.target as HTMLElement
 if(m.scrollHeight-m.scrollTop-m.clientHeight<700&&limit.value<visible.value.length)limit.value+=80
}
window.addEventListener('pageshow',e=>{if(e.persisted){stale=true;refresh()}})
window.addEventListener('beforeunload',e=>{if(dirty.value||busy.value){e.preventDefault();e.returnValue=true}})
// Keep the active field and primary action inside the visible keyboard viewport.
const viewport=window.visualViewport
let resizeFrame=0
function fitKeyboard(){
 cancelAnimationFrame(resizeFrame)
 resizeFrame=requestAnimationFrame(()=>{
  const input=document.activeElement
  const typing=input instanceof HTMLInputElement||input instanceof HTMLTextAreaElement
  const root=document.documentElement
  const reduced=typing&&viewport&&viewport.scale===1&&innerHeight-viewport.height>80
  root.style.setProperty('--visible-height',reduced?viewport.height+'px':'100dvh')
  root.style.setProperty('--visible-top',reduced?viewport.offsetTop+'px':'0px')
  root.style.setProperty('--keyboard',reduced?Math.max(0,innerHeight-viewport.height-viewport.offsetTop)+'px':'0px')
  if(typing)input.scrollIntoView({block:'nearest',inline:'nearest'})
 })
}
onMounted(()=>{
 viewport?.addEventListener('resize',fitKeyboard)
 viewport?.addEventListener('scroll',fitKeyboard)
 window.addEventListener('resize',fitKeyboard)
 document.addEventListener('focusin',fitKeyboard)
 document.addEventListener('focusout',fitKeyboard)
})
function stepBack(){
 if(busy.value||covered.value)return true
 const picker=document.querySelector<HTMLDialogElement>('dialog.picker[open]')
 if(picker)picker.close()
 else if(dialog.value?.open)answer()
 else if(tool.value)exitTool()
 else if(panel.value)panel.value=''
 else if(sourceIndex.value>=0)sourceIndex.value=-1
 else if(editingLoan.value&&entryPanel.value)entryPanel.value=''
 else if(page.value==='首页'&&(searching.value||q.value))endSearch(true)

 else if(page.value!=='首页')back()
 else if(filterCount.value){range.value=emptyRange();name.value=kind.value=fund.value='';filter()}
 else if(trash.value||tab.value||sort.value){reset();filter()}
 else return false
 return true
}
if(mobile){
 document.documentElement.classList.add('native')
 Object.assign(window,{journalBack:stepBack})
}else if(window.top===window){
 // One temporary history entry for the current interaction. Never trap Back on the root list.
 const nested=computed(()=>!!(dialogVisible.value||page.value!=='首页'||panel.value||searching.value||filterCount.value||trash.value||tab.value||q.value||name.value||kind.value||sort.value))
 const nav=window.history
 nav.scrollRestoration='manual'
 let unwinding=false
 function syncBack(){
  if(unwinding)return
  if(nested.value&&!nav.state?.ledgerStep)nav.pushState({ledgerStep:true},'')
  else if(!nested.value&&nav.state?.ledgerStep){unwinding=true;nav.back()}
 }
 window.addEventListener('popstate',()=>{
  if(!unwinding&&!nav.state?.ledgerStep)stepBack()
  unwinding=false
  nextTick(syncBack)
 })
 watch(nested,syncBack,{immediate:true})
}
</script>
<template>
<div id="viewport" :class="{covered}">
<button v-if="covered" class="cover" @click="resume">账目已遮挡　·　点击继续</button>
<section @pointerdown.capture="keyboardNav=false" @keydown.capture="keyboardNav=$event.key==='Tab'||$event.key.startsWith('Arrow')" class="phone" :class="{expanded:!!panel,roomy:settings.roomy,largeLabels:textScale>1.22,concealed:masked}" :inert="busy||loading||covered||editingPrivate" :style="editingPrivate?{visibility:'hidden'}:{}" @keydown.esc="panel='';sourceIndex=-1" @click.capture="outside">
<p v-if="!ready" class="empty">{{fatal||'正在打开账本…'}}</p>
<template v-else-if="tool">
<header class="sub"><button @click="stepBack">‹ 返回</button><h2>{{tool==='借款人通讯录'&&person?'借款人名片':tool==='月结设置'?'按月结息设置':tool}}</h2></header>
<template v-if="tool==='回款详情'&&viewed&&current">
<main class="directory"><h3>{{titled(current)}}</h3>
<div class="readout"><span>本次到账<b>{{exact(viewed.amount)}}</b></span><span>当前应收余额<b>{{exact(left(current))}}</b></span></div>
<p class="line">到账日期<b>{{viewed.date}}</b></p>
<p v-if="viewed.kind==='未区分'">未区分本息</p>
<template v-else><p class="line">收回本金<b>{{exact(viewed.principal)}}</b></p><p class="line">收到利息<b>{{exact(viewed.amount-viewed.principal)}}</b></p>
<template v-if="monthly(current)&&viewed.amount>viewed.principal">
<h3>本次利息抵扣</h3>
<div class="matrix"><b>日期</b><b>约定利息</b><b>本次抵扣</b><b>当前未收</b>
<template v-for="(t,i) in balances(current)"><span>{{shortDate(t.date)}}</span><span>{{money(current.instalments[i].interest!)}}</span><span>{{money(viewed.allocation?.[t.id]||0)}}</span><span>{{money(t.interest)}}</span></template></div>
<p>待分配　{{exact(unassigned(viewed))}}</p></template></template>
<p v-if="viewed.note">{{masked?'••••':viewed.note}}</p></main>
<button class="dark commit" @click="async()=>{if(current&&await reveal()){tool='';receipt(current,selectedPay)}}">修改回款</button>
</template>
<template v-else-if="tool==='借款人通讯录'">
<main class="directory" v-if="!person">
<input type="search" v-model="lookup" placeholder="搜索姓名" aria-label="搜索姓名">
<p v-if="!directory.length">{{names.length?'没有匹配的姓名':'保存出借记录后自动生成名片'}}</p>
<div v-for="n in directory" class="contact-row">
<button @click="page==='设置'?person=n:chooseName(n)">{{n}}</button><small>{{contactCounts.get(n)}} 笔</small><button @click="person=n">查看名片 ›</button></div>
</main>
<main class="directory" v-else><h2>{{person}}</h2>
<div class="readout"><span>未结清<b>{{personal.filter(l=>!done(l)).length}} 笔</b></span><span>应收余额<b>¥ {{money(personal.reduce((v,l)=>v+left(l),0))}}</b></span></div>
<h3>出借记录 · {{personal.length}} 笔</h3>
<div class="matrix"><b>出借日</b><b>类型</b><b>本金</b><b>状态</b>
<template v-for="l in personal"><span>{{shortDate(l.date)}}</span><span>{{typeText(l)}}</span><span>{{money(l.amount)}}</span><span>{{status(l)}}</span></template></div>
</main>
<button class="dark commit" v-if="person&&page!=='设置'" @click="chooseName(person)">选择{{person}}</button>
</template>
<template v-else>
<main class="form" :key="tool">
<h3>{{titled(draft)}}　<small>本金 {{money(safeAmount(amt))}}</small></h3>
<template v-if="tool==='月结设置'">
<label>首次结息日<Picker title="首次结息日" v-model="config.first" :min="draft.date" @change="config.day=String(+config.first.slice(-2))"/></label>
<label>每月几日<input maxlength="2" v-model="config.day" inputmode="numeric" placeholder="1 至 31"/></label>
<div class="segments"><button :aria-pressed="!config.byDate" @click="config.byDate=false">按期数结束</button><button :aria-pressed="config.byDate" @click="config.byDate=true">按日期结束</button></div>
<label v-if="!config.byDate">期数<input v-model="config.count" inputmode="numeric" placeholder="共几期"/></label>
<label v-else>截止日<Picker title="截止日" v-model="config.end" :min="config.first"/></label>
<label>每期利息<input v-model="config.fee" inputmode="decimal" placeholder="元"/></label>
<p v-if="monthly(draft)&&draft.instalments.some(t=>t.interest!==draft.instalments[0].interest)">各期利息不同。修改每期利息会同时调整所有期次。</p>
<button v-if="config.first&&config.day&&+config.day>0&&+config.day<=31&&repeatDate(config.first,+config.day,0)!==config.first" @click="config.first=repeatDate(config.first,+config.day,repeatDate(config.first,+config.day,0)<draft.date?1:0)">将首次结息日对齐到每月 {{config.day}} 日</button>
<p v-if="config.byDate&&targetParts.length&&repeatDate(config.first,+config.day,targetParts.length-1)!==config.end">末期按截止日回款，按一期计息。可应用后调整该期利息。</p>
</template>
<template v-if="tool==='调整利息'">
<p>第 {{slot+1}} 期　{{schedulePreview.instalments[slot].date}}　已收 {{money(schedulePreview.instalments[slot].interest!-balances(schedulePreview)[slot].interest)}}</p>
<label>约定利息<input v-model="fee" inputmode="decimal"/></label>
<div class="segments"><button :aria-pressed="!future" @click="future=false">仅本期</button><button :aria-pressed="future" @click="future=true">本期及以后</button></div>
</template>
<template v-if="tool==='出借延期'">
<p>原到期日　{{draft.due}}</p>
<label>新到期日<Picker title="新到期日" v-model="extendDate" :min="draft.due"/></label>
<div class="readout"><span>剩余本金<b>{{exact(safeAmount(amt)-returned(draft))}}</b></span><span>末期未收利息<b>{{exact(balances(draft).at(-1)!.interest)}}</b></span></div>
<label>新增利息<input v-model="addFee" inputmode="decimal" placeholder="0.00"/></label>
<p>留空或填 0 不加息。调整原利息可返回点选期次。</p>
</template>
<template v-if="targetParts.length">
<h3>还款计划 · {{targetParts.length}} 期</h3>
<div class="matrix"><b>日期</b><b>利息</b><b>本息</b><b>剩余</b>
<template v-for="(t,i) in balances(proposal)"><span>{{shortDate(t.date)}}</span><span>{{money(targetParts[i].interest!)}}</span><span>{{money(targetParts[i].amount)}}</span><span>{{money(t.amount)}}</span></template></div>
<div class="readout"><span>应还总额<b>{{exact(proposal.total)}}</b></span><span>应收余额<b>{{exact(left(proposal))}}</b></span></div>
</template>
<p v-else-if="tool==='月结设置'&&/[%％]/.test(config.fee)" class="warning">每期利息请填金额，利率请填在「月利率」。</p>
<p v-else class="warning">{{tool==='出借延期'?'请选择晚于原到期日的日期，核对新增利息':'请核对本金、日期、期数和利息'}}</p>
</main>
<div class="two actions"><button @click="exitTool">取消</button><button class="dark" @click="commitParts" :disabled="!targetParts.length">{{tool==='出借延期'?'应用延期':tool==='调整利息'?'应用调整':'应用计划'}}</button></div>
</template></template>
<template v-else-if="page==='首页'">
<header @contextmenu.prevent :style="barStyle">
<h1 class="home-title" v-show="!searching">{{trash?'回收站':'出借明细'}}<small v-if="!review.length||textScale<=1.1||listWidth>=480">{{visible.length}} 笔</small></h1>
<button v-if="trash" @click="reset">返回</button>
<template v-else>
<form class="quick-search" role="search" @submit.prevent="endSearch()">
<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7.5"/><path d="m16 16 6 6"/></svg>
<input ref="searchBox" v-model="q" type="search" enterkeyhint="search" aria-label="搜索出借记录" :placeholder="searching?'借款人、类型、日期、金额、来源':'搜索'" @focus="startSearch" @input="searchInput" @keydown.esc.stop.prevent="endSearch(true)">
<button v-if="q" type="button" aria-label="清空搜索" @click="clearInput">×</button>
</form>
<button v-if="searching" class="cancel-search" @click="endSearch(true)">取消</button>
<button v-show="!searching" v-if="review.length" class="review" @click="rememberPosition();page='待核对'">待核对 {{review.length}}</button>
<button v-show="!searching" class="icon" aria-label="更多" @click="menu">•••</button>
</template></header>
<nav class="rail" :style="barStyle" @contextmenu.prevent aria-label="出借状态和筛选">
<template v-if="!trash">
<button v-for="(s,i) in tabs" :class="{active:tab===i}" :aria-pressed="tab===i" @click="tab=i;filter();pulse()">{{s}}</button>
</template>
<button v-else @click="order">{{orders[sort]}}<i/></button>
<button v-if="!trash" class="filter-trigger" :class="{applied:filterCount&&!trash}" :aria-expanded="!!panel" aria-controls="filters" @click="toggleFilters">
筛选<b v-if="filterCount&&!trash">{{filterCount}}</b>
<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v5l-4 2v-7z"/></svg>
</button>
</nav>
<div class="shade" v-if="panel" aria-hidden="true"></div>
<section id="filters" class="drawer" v-if="panel" aria-label="筛选">
<div v-if="panel==='筛选'" class="filter-body">
<div class="filter-caption"><h3>类型</h3><button class="dismiss" aria-label="关闭筛选" @click="panel=''">×</button></div>
<div class="options"><button v-for="v in filterKinds" :key="v" :disabled="!available('kind',v)" :aria-pressed="pending.kind===v" @click="pending.kind=pending.kind===v?'':v">{{v}}</button></div>
<template v-if="funds.length"><h3>来源</h3>
<div class="options"><button v-for="v in funds" :key="v" :disabled="!available('fund',v)" :aria-pressed="pending.fund===v" @click="pending.fund=pending.fund===v?'':v">{{v}}</button></div></template>
<template v-if="names.length">
<div class="filter-caption"><h3>姓名</h3>
<input v-if="names.length>6" type="search" v-model.trim="nameQuery" aria-label="查找姓名" placeholder="查找后点选姓名" enterkeyhint="done" @keydown.enter="chooseOnlyName"></div>
<div class="options">
<button v-for="n in shownNames" :key="n" :aria-pressed="pending.name===n" @click="chooseFilterName(n)">{{n}}</button>
</div>
<button class="show-names" v-if="matchingNames.length>shownNames.length" @click="nameLimit+=24">更多姓名（{{matchingNames.length-shownNames.length}}）</button>
<p v-if="nameQuery&&!matchingNames.length" role="status">没有匹配的姓名，请更换或清空关键词</p>
</template>
<div class="bounds" role="group" aria-label="出借日期范围">出借日<input type="date" aria-label="起始日期" v-model="pending.start">至<input type="date" aria-label="结束日期" v-model="pending.end"></div>
<div class="bounds" role="group" aria-label="出借本金范围">本金<input inputmode="decimal" aria-label="最低金额" placeholder="最低金额" v-model.trim="pending.low">至<input inputmode="decimal" aria-label="最高金额" placeholder="最高金额" v-model.trim="pending.high"></div>
</div>
<p v-if="rangeError" class="range-error" role="alert">{{rangeError}}</p>
<div class="filter-actions">
<button @click="pending={...emptyRange(),name:'',kind:'',fund:''};nameQuery=''">重置</button>
<button class="dark" @click="applyFilters" :disabled="!countPreview">{{rangeError?'查看结果':nameQuery?(matchingNames.length?'请点选姓名':'请更换姓名'):'查看 '+countPreview+' 笔'}}</button>
</div>
</section>
<div v-if="filterCount&&!trash" class="active-filters">
<button v-if="range.start||range.end" @click="range.start=range.end='';filter()">出借日 ×</button><button v-if="range.low||range.high" @click="range.low=range.high='';filter()">本金 ×</button>
<button v-if="kind" @click="kind='';filter()">{{kind}} ×</button>
<button v-if="fund" @click="fund='';filter()">{{fund}} ×</button>
<button v-if="name" @click="name='';filter()">{{name}} ×</button>
</div>

<main ref="list" :inert="!!panel" class="sheet" @scroll.passive="scrollList" tabindex="0" aria-label="出借列表，可左右滚动" :style="columnLayout">
<div class="ledger-head ledger-row"><b>借款人</b><span v-for="k in shown" :class="{num:['本金','余额','回款','应还总额'].includes(k)}">{{columnLabel(k)}}</span></div>
<div v-if="!visible.length" class="empty">{{trash?'回收站为空':rows.length?'没有匹配的出借记录':'还没有出借记录'}}<button v-if="q" @click="endSearch(true)">清空搜索</button><button v-else-if="filterCount" @click="range=emptyRange();name=kind=fund='';filter()">清除筛选</button></div>
<template v-for="(l,index) in visible.slice(0,limit)" :key="l.key">
<div class="month" v-if="sort<2&&l.date.slice(0,7)!==visible[index-1]?.date.slice(0,7)">{{l.date.slice(0,4)}} 年 {{+l.date.slice(5,7)}} 月 <span>{{monthCounts[l.date.slice(0,7)]}} 笔</span></div>
<button class="ledger-row row" :class="{done:done(l)}" @click="showDetails(l)"><b :title="stated(l.name)" :aria-label="stated(l.name)">{{rowName(l.name)}}</b><span v-for="k in shown" :class="{num:['本金','余额','回款','应还总额'].includes(k),principal:k==='本金'}">{{cell(l,k)}}</span></button>
</template>
</main>
<footer v-if="!trash" class="dock" :style="barStyle" :inert="!!panel">
<button class="foot" :class="{stacked:compactFooter}" @click="summary" title="当前列表汇总">
<span><small>{{footerTotals.label}}</small><strong>¥ {{money(footerTotals.amount)}}</strong></span>
<span><small>累计回款</small><strong>¥ {{money(footerTotals.received)}}</strong></span>
</button>
<button class="dark new" @click="async()=>{if(await reveal())edit()}">新增一笔</button>
</footer>
</template>
<template v-else-if="page==='设置'">
<header class="sub" :class="{'columns-header':section===groups[0]}" :style="barStyle"><button @click="stepBack">‹ 返回</button><h2>{{section||'设置'}}</h2><button v-if="section===groups[0]" @click="defaults">{{previousLayout?'撤销重置':'恢复默认'}}</button></header>
<main class="settings" :class="{overview:!section}" :key="section">
<template v-if="!section">
<button class="item" @click="contacts">借款人通讯录<span>›</span></button>
<button v-for="(g,i) in groups" class="item" :class="{break:i===4||i===6}" @click="section=g">{{g}}<span>›</span></button>
</template>
<template v-else-if="section===groups[0]">
<p>借款人固定在左侧。拖动右侧手柄排序。</p>
<div class="setting" v-for="(k,i) in orderKeys" :key="k" :data-column="k" :class="{moving:target===k}">
<button :aria-pressed="!hidden.includes(k)" @click="toggleColumn(k)">{{columnLabel(k)}}<span>{{hidden.includes(k)?'隐藏':'显示'}}</span></button>
<button :disabled="!i" :aria-label="'上移'+columnLabel(k)" @click="move(i,-1)">↑</button>
<button :disabled="i===orderKeys.length-1" :aria-label="'下移'+columnLabel(k)" @click="move(i,1)">↓</button>
<button class="handle" :aria-label="'拖动'+columnLabel(k)" @pointerdown="grab($event,k)" @pointermove="hover" @pointerup="dropColumn" @pointercancel="drag=target=''">≡</button>
</div>

</template>
<template v-else-if="managingType||section===groups[2]">
<form class="catalog-add" @submit.prevent="manage()"><input v-model="newItem" maxlength="24" :placeholder="managingType?'输入新类型':'输入新来源'"><button :disabled="!newItem.trim()">添加{{managingType?'类型':'来源'}}</button></form>
<div v-for="v in (managingType?categoriesInUse:commonFunds)" :key="v" class="setting">
<button @click="manage(v)">{{v}}<span>修改</span></button><button @click="manage(v,true)">移除</button>
</div><p>移除只影响常用选项，历史账目保留原值。</p>
</template>
<template v-else-if="section===groups[3]">
<button class="item" @click="settings.fixed=!settings.fixed">金额格式<span>{{settings.fixed?'固定两位小数':'自动小数位'}} ⇄</span></button>
<button class="item" @click="settings.full=!settings.full">列表日期<span>{{settings.full?'年月日':'简短日期'}} ⇄</span></button>
<button class="item" @click="settings.roomy=!settings.roomy">列表密度<span>{{settings.roomy?'宽松':'紧凑'}} ⇄</span></button>
</template>
<template v-else-if="section===groups[4]">
<template v-if="!demo">
<button class="item" @click="backup">导出加密备份<span>›</span></button>
<button class="item" @click="file?.click()">恢复备份<span>替换 ›</span></button>
<button class="item" @click="localRestore">恢复本地副本<span>替换 ›</span></button>
<button v-if="!mobile" class="item" @click="importFile?.click()">追加本地账单<span>›</span></button>
</template>
<button class="item" @click="reset();trash=true;filter();home()">回收站<span>{{rows.filter(l=>l.trash).length}} 笔 ›</span></button>
<p v-if="!demo">账本和操作前副本仅保存在本机。清除数据前请导出加密备份。</p>
</template>
<template v-else-if="section===groups[5]">
<button class="item" role="switch" :aria-checked="settings.mask" @click="settings.mask=!settings.mask">隐藏金额<span>{{settings.mask?'已开启':'已关闭'}}</span></button>
<button class="item" role="switch" :aria-checked="settings.shield" @click="settings.shield=!settings.shield">后台自动遮挡<span>{{settings.shield?'已开启':'已关闭'}}</span></button>
<template v-if="mobile">
<button class="item" role="switch" :aria-checked="privacy.enabled" @click="setLock(!privacy.enabled)">指纹解锁<span>{{privacy.enabled?'已开启':'已关闭'}}</span></button>
<button class="item" v-if="privacy.enabled" @click="setLock(true,true)">自动锁定<span>{{durations[seconds.indexOf(privacy.delay)]}} ›</span></button>
<p>开启后也可用系统锁屏密码验证。</p></template><p v-else>开启后台自动遮挡后，返回时点击继续。指纹解锁仅在手机应用中提供。</p>
</template>
<template v-else>
<h3>放贷管家</h3><p>{{mobile?'安卓版':'网页版'}} · {{log.match(/v[\d.]+/)?.[0]}}</p>
<button class="item" @click="ask('更新日志',[])">更新日志<span>›</span></button>
<p>{{demo?"体验数据刷新后重置。":"账本保存在本机。"}}整月按月计息，余下天数按每月 30 天折算，金额四舍五入到分。</p>
</template>
</main></template>
<template v-else-if="page==='修改历史'&&current">
<header class="sub"><button @click="stepBack">‹ 返回</button><h2>修改历史</h2></header>
<main class="details">
<p>{{titled(current)}} · {{current.changes.length}} 次记录</p>
<p v-if="!current.changes.length">启用修改历史后，保存的改动会显示在这里。</p>
<article v-for="r in [...current.changes].reverse()" :key="r.id">
<div class="receipt-head"><h3>{{r.action}}</h3><button v-if="r.fields.length" @click="restoreChange(r)">恢复修改前</button></div>
<small>{{new Date(r.at).toLocaleString()}}</small><p>{{diff(r)}}</p>
</article></main></template>
<template v-else-if="page==='导入核对'&&importState">
<header class="sub"><button @click="stepBack">‹ 返回</button><h2>追加账单</h2></header>
<main class="details">
<h3>导入预览</h3>
<dl><dt>新增</dt><dd>{{importState.add.length}} 笔</dd><dt>编号重复</dt><dd>{{importState.skipped}} 笔</dd><dt>疑似重复</dt><dd>{{importState.possible.length}} 笔</dd><dt>新增待核对</dt><dd>{{importState.notes.length-review.length}} 组</dd></dl>
<section v-for="({old,incoming},i) in importState.possible" :key="incoming.key">
<h3>核对疑似重复项 {{i+1}}</h3>
<div class="compare"><span></span><b>{{old.trash?'回收站':importState.add.includes(old)?'本批前一笔':'现有账目'}}</b><b>导入账目</b>
<template v-for="k in ['借款人','放款日','类别','本金','到期日','回款','来源']"><span>{{columnLabel(k)}}</span><span v-for="r in [old,incoming]">{{k==='借款人'?r.name+(r.alias?'（化名）':''):cell(r,k)}}</span></template></div>
<div class="two"><button v-for="v in [false,true]" :aria-pressed="importState.keep[i]===v" @click="importState.keep[i]=v">{{v?'保留两笔':'跳过此笔'}}</button></div>
</section><p>原账目保持不变，追加前将保留本地副本。</p></main>
<button class="dark commit" :disabled="importState.keep.includes(null)" @click="commitImport">{{importState.keep.includes(null)?'请先核对疑似重复项':'确认追加 '+importCount+' 笔'}}</button>
</template>
<template v-else-if="page==='待核对'">
<header class="sub"><button @click="stepBack">‹ 返回</button><h2>待核对</h2></header>
<main class="details"><p>出借日期、款项归属或重复情况待核实，未计入汇总。</p>
<article v-for="(line,i) in review"><p>原始记录 {{i+1}}</p><p class="raw">{{masked?'••••':line}}</p></article></main>
</template>
<template v-else-if="page==='出借详情'&&current">
<header class="sub"><button @click="stepBack">‹ 返回</button><h2>出借详情</h2>
<button v-if="!trash" class="more" aria-label="出借操作" @click="moreLoan(current)">•••</button></header>
<main class="details">
<div class="identity"><h3 v-if="stated(current.name)">{{current.name}}<small v-if="current.alias">化名</small></h3>
<p><template v-if="typeText(current)">{{typeText(current)}} · </template>{{status(current)}}</p>
<div class="totals" ref="totalsEl"><div>出借本金<b>{{exact(current.amount)}}</b></div><div>累计回款<b>{{exact(paid(current))}}</b></div><div>{{dirty?'预计余额':'应收余额'}}<b>{{exact(duePreview)}}</b></div></div></div>
<p v-if="done(current)&&left({...current,closed:'',legacySettled:false})>0">已手动结清，原约定未收部分不计入余额。</p>
<p v-if="pendingClose(current)&&!dirty&&!trash">已收齐，请手动结清。</p>
<button class="undo" v-if="steps.length" @click="undoEdit">撤销上一步</button>
<dl><dt>出借日期</dt><dd>{{current.date}}</dd>
<template v-if="current.due"><dt>到期日期</dt><dd>{{current.due}}</dd></template>
<template v-if="current.total>0"><dt>{{current.entry?.deal?'协商应还总额':'应还总额'}}</dt><dd>{{exact(current.total)}}</dd></template>
<template v-if="late(current)"><dt>逾期天数</dt><dd>{{daysLate(current,today)}} 天</dd></template>
<template v-if="current.closed"><dt>结清日期</dt><dd>{{current.closed}}</dd></template>
<template v-if="current.legacySettled"><dt>结清依据</dt><dd>原账已清</dd></template>
<template v-if="done(current)&&current.total>0&&paid(current)!==current.total"><dt>实收差额</dt><dd>{{paid(current)>current.total?'+':'−'}}{{exact(Math.abs(paid(current)-current.total))}}</dd></template>
<template v-if="stated(current.plan)"><dt>结息方式</dt><dd>{{planText(current)}}</dd></template>
<template v-if="current.entry?.rate"><dt>{{current.entry.deal?'原月利率':current.entry.basis==='interest'?'月利率（反推）':'月利率'}}</dt><dd>{{masked?'••••':current.entry.rate+'%'}}</dd></template>
<template v-if="current.total>=current.amount"><dt>{{current.entry?.deal?'协商后利息':'约定利息'}}</dt><dd>{{exact(current.total-current.amount)}}</dd></template>
<template v-if="detailQuote?.term"><dt>计息期限</dt><dd>{{detailQuote.term}}</dd></template>
<template v-if="detailQuote&&detailQuote.day>=0"><dt>{{current.entry?.deal?'原日息':'日息'}}</dt><dd>{{exact(detailQuote.day)}}</dd></template>
<template v-if="stated(current.rate)"><dt>原利息备注</dt><dd>{{masked?'••••':current.rate}}</dd></template>
<template v-if="stated(current.agent)"><dt>代理人</dt><dd>{{current.agent}}</dd></template>
<template v-if="stated(current.note)"><dt>备注</dt><dd>{{masked?'••••':current.note}}</dd></template></dl>
<section v-if="current.instalments.length"><h3>还款计划</h3>
<template v-if="monthly(current)"><div class="matrix"><b>日期</b><b>约定本息</b><b>未收利息</b><b>剩余</b><template v-for="(t,i) in balances(current)"><span>{{shortDate(t.date)}}</span><span>{{money(current.instalments[i].amount)}}</span><span>{{money(t.interest)}}</span><span>{{money(t.amount)}}</span></template></div>
<p v-if="current.pays.some(p=>unassigned(p)||p.kind==='未区分')">部分回款尚未分配，计划余额可能与实际余额不同。</p></template>
<template v-else><div class="line" v-for="t in current.instalments">{{t.date}}<b>{{t.estimate?'约 ':''}}{{exact(t.amount)}}</b></div></template></section>
<section v-if="namedSources.length"><h3>资金来源</h3>
<div class="source-group" v-for="{v,i} in namedSources" :key="i">
<div v-if="v.state==='无需归还'" class="line"><span>{{v.name}}</span><b>{{exact(current.sources[i].amount)}}</b><small>无需归还</small></div>
<button v-else class="line" :disabled="trash" :aria-expanded="sourceIndex===i" @click="sourceIndex=sourceIndex===i?-1:i"><span>{{v.name}}</span><b>{{exact(current.sources[i].amount)}}</b><small>{{stated(v.state)}} <i/></small></button>
<div class="choices" v-if="sourceIndex===i&&v.state!=='无需归还'">已归还　{{sourcePaid(v.state,current.sources[i].amount,v.refund)}}　尚未归还　{{sourcePaid(v.state,current.sources[i].amount,v.refund,true)}}</div></div></section>
<section><div class="receipt-head"><h3>回款记录 <small>共 {{current.pays.length}} 笔</small></h3><button v-if="!trash&&!done(current)" @click="receipt(current)">登记回款</button></div>
<p v-if="!current.pays.length">暂无回款</p>
<button class="line" v-for="v in history(current)" :disabled="trash" @click="payInfo(v.i)">{{shortDate(v.date)}}<span>{{v.kind==='本息都有'?'本金 '+money(v.principal)+' · 利息 '+money(v.amount-v.principal):v.kind}}</span><b>+{{exact(v.amount)}}　›</b></button></section>
<section v-if="current.raw&&current.raw.trim()!==stated(current.note)"><h3>{{stated(current.note)?'录入内容':'备注'}}</h3><p>{{masked?'••••':current.raw}}</p></section>
</main>
<button v-if="trash" class="dark commit" @click="change({...current,trash:false})">恢复这笔出借记录</button>
<div v-else class="two actions"><button v-if="!done(current)" @click="saveLoan(true)">结清</button>
<button class="dark" @click="async()=>{if(current&&await reveal())edit(current)}">编辑</button></div>
</template>
<template v-else>
<header class="sub"><button @click="stepBack">‹ 返回</button><h2>{{page}}</h2><button v-if="steps.length" class="more undo" @click="undoEdit">撤销</button></header>
<main :key="page" class="form" :class="{'entry-form':editingLoan}" :style="editingLoan?barStyle:undefined">
<div v-if="editingLoan" class="ls-content">
 <div class="ls-row ls-name">
  <span class="ls-label">借款人<small v-if="!draft.name">必填</small></span>
  <div class="ls-value who"><input aria-label="借款人" aria-required="true" v-model="draft.name" placeholder="填写姓名" enterkeyhint="next" @keydown.enter.prevent="!$event.isComposing&&focusPrincipal()">
   <button aria-label="借款人通讯录" @click="contacts"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="16" height="18" rx="3"/><path d="M3 7h4M3 12h4M3 17h4"/><circle cx="13" cy="9" r="2.15"/><path d="M9.5 16a3.5 3.5 0 0 1 7 0"/></svg></button>
  </div>
 </div>
 <p v-if="draft.name.trim()!==current?.name&&names.includes(draft.name.trim())">已有{{draft.name.trim()}}，本笔将归入该名片。</p>
 <div class="ls-row ls-type"><span class="ls-label">借款类型<small v-if="typeOptions.length">可多选</small></span>
  <div class="ls-value"><input aria-label="借款类型" v-model="typed" placeholder="手动输入" maxlength="24" enterkeyhint="done" @keydown.enter.prevent="!$event.isComposing&&acceptType()"></div>
 </div>
 <div class="ls-tags" role="group" aria-label="借款类型，可多选">
  <label class="ls-toggle" v-for="v in typeOptions" :key="v"><input type="checkbox" :checked="picked.includes(v)" :value="v" @change="toggleType(v)"><span>{{v}}</span></label>
 </div>
 <div class="ls-twin" :class="{'ls-wide':wideFields(amt,total)}">
  <EntryMoney title="出借本金" required heavy :value="amt" :hint="!amt?'必填':principalChanged?'原 '+money(current!.amount):''" @input="inputMoney('amount',$event)"/>
  <EntryMoney title="应还总额" heavy :value="total" :hint="totalHint" @input="inputMoney('total',$event)"/>
 </div>
 <div class="ls-twin">
  <div class="ls-group"><div class="ls-title">出借日期</div>
   <Picker compact title="出借日期" v-model="draft.date" :max="date()" @change="datesChanged"/>
  </div>
  <div class="ls-group"><div class="ls-title">到期日期</div>
   <button v-if="monthly(draft)&&current" class="pick ls-date" aria-label="到期日期，办理延期" @click="extend">{{draft.due.replaceAll('-','/')}}<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>
   <Picker v-else compact title="到期日期" v-model="draft.due" :min="draft.date" clearable @change="datesChanged"/>
  </div>
 </div>
 <div class="ls-twin" :class="{'ls-wide':wideFields(interestText,validRate)}">
  <EntryMoney title="月利率" percent :value="validRate" :hint="terms.deal?'原约定':terms.basis==='interest'&&validRate?'反推':''" @input="inputMoney('rate',$event)"/>
  <EntryMoney title="约定利息" :value="interestText" :hint="interestHint" @input="inputMoney('interest',$event)"/>
 </div>
 <div v-if="result.day>=0||result.term" class="ls-stats" aria-live="polite">
  <span v-if="result.term">期限<b>{{result.term}}</b></span>
  <span v-if="result.day>=0">{{terms.deal?'原日息':'日息'}}<b>¥ {{money(result.day)}}</b></span>
 </div>
 <div v-if="dealDelta" class="ls-note"><span>原利息 {{money(result.originalInterest)}} 元</span><b>协商后{{dealDelta<0?'少':'多'}} {{money(Math.abs(dealDelta))}} 元</b></div>
 <div v-if="current?.due&&draft.due>current.due&&current.total>0&&current.total===result.total" class="ls-note"><span>原到期日 {{current.due}}</span><b>延期后总额不变</b></div>
 <div v-if="current" class="ls-receipts"><div><small>累计回款</small><b>¥ {{money(paid(current))}}</b></div><div><small>应收余额</small><b>{{result.error?'请核对':'¥ '+money(duePreview)}}</b></div></div>
 <div v-if="entryError" class="ls-error" role="alert">{{entryError}}</div>
 <div v-if="sourceWarning" class="ls-error" role="alert">{{sourceWarning}}</div>
 <div class="ls-choices">
  <span class="ls-label">结息方式</span>
  <div class="ls-segments" role="radiogroup" aria-label="结息方式">
   <label class="ls-toggle" v-for="m in ['最后结','月结','自定义']" :key="m">
    <input type="radio" name="settlement" :checked="draft.plan===m" :value="m" @change="selectMode(m,$event)"><span>{{planLabel(m)}}</span>
   </label>
  </div>
 </div>
 <div class="ls-plan-slot" v-if="draft.plan!=='最后结'">
  <template v-if="draft.plan==='月结'">
   <div class="inline-head"><button @click="openRule">{{monthly(schedulePreview)?'每月 '+(schedulePreview.instalments[0].repeatDay||+schedulePreview.instalments[0].date.slice(-2))+' 日 · '+schedulePreview.instalments.length+' 期 ›':'设置每月重复'}}</button><button v-if="monthly(draft)&&current" @click="extend">办理延期</button></div>
   <template v-if="monthly(schedulePreview)">
    <div class="matrix"><b>日期</b><b>约定本息</b><b>未收利息</b><b>剩余</b></div>
    <button class="matrix period" v-for="(t,i) in balances(schedulePreview)" :key="t.id" @click="adjust(i)"><span>{{shortDate(t.date)}}</span><span>{{money(schedulePreview.instalments[i].amount)}}</span><span>{{money(t.interest)}}</span><span>{{money(t.amount)}} ›</span></button>
    <div v-if="tailNote" class="ls-note"><span>{{tailNote}}</span><b>末期总额不变</b></div>
   </template>
   <p v-else-if="draft.instalments.length">原计划按原值保留，应用重复规则后才重新排期。</p>
  </template>
  <p v-if="planWarning&&!entryError" class="warning">{{planWarning}}</p>
  <template v-if="draft.plan==='自定义'||draft.instalments.length&&!monthly(draft)">
   <div class="inline-head"><h3>还款计划</h3><button @click="addCustomPart">添加一期</button></div>
   <div v-for="(part,i) in draft.instalments" :key="i" class="block">
    <label>第 {{i+1}} 期<Picker title="计划日期" v-model="part.date" :min="draft.date" @change="updateCustomPlan"/></label>
    <label>约定金额<input inputmode="decimal" enterkeyhint="done" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()" :value="partText[i]" @input="updatePart(i,($event.target as HTMLInputElement).value)"></label>
    <div class="two"><button @click="part.estimate=!part.estimate;updateCustomPlan()">{{part.estimate?'约数':'确定金额'}} ⇄</button><button @click="draft.instalments.splice(i,1);partText.splice(i,1);updateCustomPlan()">移除此期</button></div>
   </div>
  </template>
 </div>
 <div class="ls-toolsrow">
  <button :aria-expanded="entryPanel==='source'" :class="{'ls-current':entryPanel==='source'}" @click="openPanel('source')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6V4a1 1 0 0 0-1-1L5 5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h15V7H5"/><rect x="14" y="11" width="7" height="5" rx="1.5"/></svg>资金来源{{src.length?' · '+src.length:''}}</button>
  <button :aria-expanded="entryPanel==='note'" :class="{'ls-current':entryPanel==='note'}" @click="openPanel('note')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4M13 21h8"/></svg>备注{{draft.note||draft.agent?' · 已填':''}}</button>
 </div>
 <div v-if="entryPanel==='note'" class="entry-extra">
  <label>备注<input v-model="draft.note" placeholder="选填"></label>
  <label>代理人<input v-model="draft.agent" placeholder="选填"></label>
  <label v-if="current?.rate">原利息备注<input v-model="draft.rate"></label>
 </div>
 <div v-if="entryPanel==='source'" class="entry-extra">
  <div class="inline-head"><span>合计 ¥ {{money(src.reduce((s,_,i)=>s+safeAmount(sourceValue(i)),0))}}</span><button @click.stop="addSource">添加来源</button></div>
  <div class="edit-source" v-for="(s,i) in src" :key="i">
<button class="line" :aria-expanded="sourceIndex===i" @click="sourceIndex=sourceIndex===i?-1:i">{{s.name||'填写来源'}}<b>{{money(safeAmount(s.value||(src.length===1?amt:'')))}}</b>{{s.state}} <i/></button>
<div class="block" v-if="sourceIndex===i">
<label>来源名称<input v-model="s.name" placeholder="手动填写或选择"></label>
<div class="pills"><button v-for="v in commonFunds" @click="s.name=v">{{v}}</button></div>
<label>来源金额<input v-model="s.value" inputmode="decimal" placeholder="单项可留空" @input="syncSource(i)"></label>
<label v-if="s.state!=='无需归还'">已归还<input v-model="s.refund" inputmode="decimal" placeholder="选填" @input="syncSource(i,true)"></label>
<label>归还状态<Picker title="归还状态" v-model="s.state" :options="states" @change="selectSourceState(i)"/></label>
<p v-if="s.refund&&s.state!=='无需归还'">{{safeAmount(s.refund)>safeAmount(sourceValue(i))?'已归还金额超过来源金额':'尚未归还　'+money(safeAmount(sourceValue(i))-safeAmount(s.refund))}}</p>
<div class="two"><button @click="src.splice(i,1);sourceIndex=-1">移除来源</button><button @click="sourceIndex=-1">完成</button></div>
</div></div>
 </div>
</div>
<template v-else>
<div class="pay-who"><h3>{{titled(draft)}}</h3><span>应收余额 ¥{{money(left(draft))}}</span></div>
<p v-if="oldPay" class="original">原到账金额 <b>¥ {{exact(oldPay.amount)}}</b></p>
<div class="segments"><button :aria-pressed="!unallocated" @click="switchReceipt(false)">区分本息</button><button :aria-pressed="unallocated" @click="switchReceipt(true)">未区分</button></div>
<template v-if="unallocated">
<label>未区分回款<input class="amount" inputmode="decimal" v-model="pay.other"></label>
</template>
<div class="split" v-else>
<label>本次收回本金<input class="amount" inputmode="decimal" v-model="pay.principal" placeholder="0.00" enterkeyhint="next" @keydown.enter.prevent="($event.target as HTMLElement).closest('.split')?.querySelectorAll('input')[1].focus()"></label>
<label>本次收到利息<input class="amount" inputmode="decimal" v-model="pay.interest" placeholder="0.00" enterkeyhint="done" @keydown.enter.prevent="($event.target as HTMLElement).blur()"></label>
</div>
<div class="warning" v-if="splitGap!==0" role="status">
<template v-if="splitGap===null">请核对本金和利息的金额格式。</template>
<template v-else>本息合计比到账金额{{splitGap>0?'少':'多'}} {{exact(Math.abs(splitGap))}} 元，请核对。
<button v-if="split().amount>0" @click="pay.other=''">改用本息合计 {{exact(split().amount)}} 元</button></template>
</div>
<template v-if="monthly(draft)&&!unallocated">
<div class="inline-head"><h3>利息抵扣</h3><button @click="distribution?distribution=null:manual()">{{distribution?'恢复自动':'手动调整'}}</button></div>
<div v-if="!distribution" class="applied-interest">
<span v-for="t in appliedInterest" :key="t.period">第 {{t.period}} 期　<b>¥{{money(t.amount)}}</b></span>
<span v-if="!appliedInterest.length">{{difference?'暂无可抵扣利息':'优先抵扣最早未收齐的一期'}}</span></div>
<div v-else class="matrix"><b>期次</b><b>日期</b><b>抵扣前欠息</b><b>本次抵扣</b>
<template v-for="(t,i) in dueParts"><span>{{i+1}}</span><span>{{shortDate(t.date)}}</span><span>{{money(t.interest)}}</span>
<input v-if="distribution" :aria-label="'第'+(i+1)+'期抵扣'" inputmode="decimal" v-model="distribution[t.id]"><span v-else>{{money(allocation[t.id])}}</span></template></div>
<p v-if="distribution||difference">{{difference<0?'超出':'未分配'}}　{{exact(Math.abs(difference))}}</p></template>

<p v-if="oldPay" class="original">与原到账差额 <b>{{delta>0?'+':delta<0?'−':''}}{{exact(Math.abs(delta))}}</b></p>
<p v-else-if="splitGap===0" class="original">回款后应收余额 <b>¥ {{afterPay}}</b></p>
<label>到账日期<Picker title="到账日期" v-model="pay.date" :min="draft.date" :max="draft.closed||date()" @change="dirty=true"/></label>
<label>备注<input v-model="pay.note" placeholder="选填"></label>
<button v-if="idx>=0" @click="remove">删除这次回款</button>
</template>
</main>
<p v-if="saveError" role="alert" class="warning">{{saveError}}，输入已保留。</p>
<div v-if="page==='编辑出借'" class="two actions"><button v-if="!done(draft)" :disabled="busy||!!entryError||!!sourceWarning" @click="saveLoan(true)">结清</button><button class="dark" :disabled="busy||!!entryError||!!sourceWarning" @click="saveLoan()">{{saveError?'重新保存':'保存'}}</button></div>
<div v-else-if="page.includes('回款')" class="pay-save"><div role="status">本次到账合计<b>{{preview}}</b></div><button class="dark" :disabled="busy" @click="savePay">{{busy?'保存中…':saveError?'重新保存':'保存回款'}}</button></div>
<button v-else class="dark commit" :disabled="busy" @click="saveLoan()">{{busy?'保存中…':saveError?'重新保存':'保存出借记录'}}</button>
</template>
<span ref="digitProbe" aria-hidden="true" class="digit-probe">0000000000</span>
<input v-if="!demo" type="file" accept=".json" hidden ref="importFile" @change="appendFile">
<input v-if="!demo" type="file" hidden ref="file" @change="restore">
<div :class="{saved:recent&&current&&!dirty}" class="toast" role="status" v-if="hint">{{hint}}<button v-if="recent&&current&&!dirty&&!tool" @click="restoreChange(recent)">撤销</button></div>
<dialog ref="dialog" :class="{decision,keyboardNav}" aria-labelledby="dialog-heading" @cancel.prevent="answer()" @click.self="answer()">
<form @submit.prevent="mode&&answer(options[0])">
<h2 id="dialog-heading">{{prompt}}</h2><div v-if="prompt==='更新日志'"><template v-for="line in log.split(/\r?\n/)"><h3 v-if="line.startsWith('**')">{{line.replaceAll('*','')}}</h3><b v-else-if="line.startsWith('##')">{{line.replaceAll('#','')}} </b><p v-else-if="line&&!line.startsWith('#')">{{line}}</p></template></div><p v-if="msg" :class="{comparison:prompt===conflictTitle}">{{msg}}</p>
<input v-if="mode" autocomplete="off" :type="mode==='text'?'text':'password'" v-model="field" :placeholder="mode==='text'?'填写名称':'备份密码（至少 8 位）'">
<input v-if="mode==='export'" v-model="repeat" autocomplete="new-password" type="password" placeholder="再次输入密码">
<p class="warning" v-if="dialogError" role="alert">{{dialogError}}</p>
<div v-if="decision" class="decision-buttons">
<button type="button" class="safe" @click="answer()">{{cancelLabel}}</button>
<button type="button" @click="answer(options[0])">{{options[0]}}</button>
</div>
<template v-else>
<button type="button" v-for="s in options" @click="answer(s)">{{s}}</button>
<button type="button" @click="answer()">{{options.length?'取消':'关闭'}}</button></template>
</form></dialog>
</section>
<button v-if="editingPrivate&&!covered" class="cover" @click="temporary=true">继续编辑并临时显示金额</button>
<aside v-if="demo" class="demo-notice">虚构账本 · 刷新后重置，请勿填写真实信息</aside>
<aside v-else-if="ready&&!mobile">个人账本 · 仅保存在当前浏览器</aside>
</div>
</template>
