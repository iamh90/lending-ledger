import {check,validate,type Loan,type Pay,type Delta,type Revision} from './book.ts'

export const labels={
 raw:'原始备注',name:'借款人',alias:'化名',type:'借款类型',agent:'代理人',date:'出借日期',amount:'出借本金',total:'应还总额',
 due:'到期日期',plan:'结息方式',rate:'原利息备注',entry:'计息与类型',note:'备注',instalments:'还款计划',sources:'资金来源',
 closed:'结清日期',legacySettled:'原账已清',trash:'移入回收站',payment:'回款'
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
const keys=Object.keys(labels).filter(k=>k!=='payment') as (keyof Loan)[]
export type PeriodDates=Record<string,{date:string,period:number,current?:boolean}>
type DatesAtChange={before:PeriodDates,after:PeriodDates}
type PaymentDelta=Delta & {periodDates?:DatesAtChange}
export function planDates(parts:unknown,current=false,assigned?:Record<string,number>):PeriodDates{
 if(!Array.isArray(parts))return {}
 const dates:PeriodDates=Object.create(null)
 parts.forEach((t,i)=>{
  if(t?.id&&t.date&&(!assigned||assigned[t.id]>0))
   dates[t.id]={date:t.date,period:i+1,...(current?{current:true}:{})}
 })
 return dates
}
function allocatedDates(l:Loan,p:Pay|null){
 if(!p?.allocation)return {}
 return planDates(l.instalments,false,p.allocation)
}
// A period keeps its id when extended. Older books have plan deltas instead of
// payment snapshots, so reconstruct the dates on either side of each change once.
export function paymentTimeline(l:Loan){
 const dates=new Map<Delta,DatesAtChange>()
 let next:PeriodDates|undefined
 for(let i=l.changes.length-1;i>=0;i--){
  const revision=l.changes[i]
  const plan=revision.fields.find(d=>d.field==='instalments')
  if(plan)next=planDates(plan.after)
  const before=plan?planDates(plan.before):undefined
  for(const field of revision.fields){
   if(field.field!=='payment')continue
   const snapshot=(field as PaymentDelta).periodDates
   if(snapshot){dates.set(field,snapshot);continue}
   if(!next){
    // No later plan change. Prefer the last historical plan to live data.
    for(let n=i-1;n>=0;n--){
     const last=l.changes[n].fields.find(d=>d.field==='instalments')
     if(last){next=planDates(last.after);break}
    }
    next??=planDates(l.instalments,true)
   }
   dates.set(field,{before:before||next,after:next})
  }
  if(before)next=before
 }
 return dates
}
export function audit(before:Loan|undefined,after:Loan,action:string){
 const fields:Delta[]=[]
 if(before){
  for(const field of keys){
   // JSON drops undefined. Keep both sides of a legacy-to-entry change in the backup.
   const from=before[field]??null,to=after[field]??null
   if(!equal(from,to))fields.push({field,before:from,after:to})
  }
  const index=(l:Loan)=>new Map(l.pays.map(p=>[p.id!,p]))
  const prev=index(before),next=index(after)
  for(const payId of new Set([...prev.keys(),...next.keys()])){
   const a=prev.get(payId)??null,b=next.get(payId)??null
   if(equal(a,b))continue
   const delta:PaymentDelta={field:'payment',payId,before:a,after:b}
   if(a?.allocation||b?.allocation)delta.periodDates={before:allocatedDates(before,a),after:allocatedDates(after,b)}
   fields.push(delta)
  }
  if(!fields.length)return
 }
 const r={id:crypto.randomUUID(),at:new Date().toISOString(),action,fields}
 after.changes=[...(before?.changes||[]),r]
 return r
}
export function checkPlan(l:Loan){
 if(!l.instalments.length)return
 check(l.due===l.instalments.map(t=>t.date).sort().at(-1),'请核对最后一期与到期日')
 if(!l.instalments.some(t=>t.estimate)&&l.total>0)
  check(l.total===l.instalments.reduce((s,v)=>s+v.amount,0),'各期金额之和需等于应还总额')
}
export function revert(current:Loan,r:Revision){
 const l:Loan=JSON.parse(JSON.stringify(current))
 const conflict='该项后来又有修改，请先核对较新的记录'
 check(r.fields.length,'首次记录不能撤销')
 for(const d of r.fields){
  if(d.field==='payment'){
   const pos=l.pays.findIndex(p=>p.id===d.payId)
   check(equal(l.pays[pos]??null,d.after),conflict)
   if(!d.before)l.pays.splice(pos,1)
   else{
    const pay=d.before as Pay
    check(!!d.payId&&pay.id===d.payId,'回款编号不一致')
    l.pays[pos<0?l.pays.length:pos]=pay
   }
  }else{
   const k=d.field as keyof Loan
   check(keys.includes(k)&&equal(l[k]??null,d.after),conflict)
   if(k==='entry'&&d.before===null)delete l.entry
   else Object.assign(l,{[k]:d.before})
  }
 }
 validate([l]);checkPlan(l)
 return l
}
