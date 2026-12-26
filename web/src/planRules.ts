import {cents,type Instalment,type Loan} from './book.ts'
import {generate,monthly,repeatDate,rule} from './monthly.ts'

export function editRule(l:Loan){
 const first=l.instalments[0]?.date||repeatDate(l.date,+l.date.slice(-2),1)
 return {...rule(),first,day:String(l.instalments[0]?.repeatDay||+(l.instalments[0]?.date||l.date).slice(-2)),
  count:l.instalments.length?String(l.instalments.length):'',
  fee:monthly(l)?String(l.instalments[0].interest!/100):'',end:l.due}
}

// Keep the actual schedule, including individual exceptions, until its rule
// changes. Editing only dates must not flatten previously adjusted interest.
export function previewRule(l:Loan,r:ReturnType<typeof rule>,principal:number){
 const old=l.instalments
 if(!monthly(l))return generate(r,principal,old)
 const initial=editRule(l)
 const sameDates=r.first===initial.first&&+r.day===+initial.day&&
  (r.byDate?r.end===initial.end:+r.count===old.length)
 const fee=cents(r.fee),sameFee=fee===old[0].interest
 if(sameDates&&sameFee&&principal===l.amount)return old
 const parts=sameDates?old:generate(r,principal,old)
 return parts.map((t,i)=>{
  const interest=sameFee?old[i]?.interest??fee:fee
  return {...t,interest,amount:interest+(i===parts.length-1?principal:0)}
 })
}

export function planChanges(before:Instalment[],after:Instalment[],money:(n:number)=>string){
 const changes:string[]=[]
 const describe=(t:Instalment)=>t.date+'　'+(t.interest==null?'金额 '+money(t.amount):'利息 '+money(t.interest)+'，本息 '+money(t.amount))
 for(let i=0;i<Math.max(before.length,after.length);i++){
  const a=before[i],b=after[i],period='第 '+(i+1)+' 期　'
  if(!a)changes.push(period+'新增 '+describe(b))
  else if(!b)changes.push(period+'移除 '+describe(a))
  else{
   const details:string[]=[]
   if(a.date!==b.date)details.push(a.date+' → '+b.date)
   if(a.interest!==b.interest)details.push('利息 '+(a.interest==null?'未区分':money(a.interest))+' → '+money(b.interest!))
   if(a.amount!==b.amount)details.push('本息 '+money(a.amount)+' → '+money(b.amount))
   if(details.length)changes.push(period+details.join('，'))
  }
 }
 return changes
}
