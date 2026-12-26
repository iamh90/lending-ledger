import {calculate,duration,type Basis} from './entryMath.ts'
import {money,type Loan,type Entry,type Instalment} from './book.ts'
import {balances,repeatDate} from './monthly.ts'

export const asInput=(n:number)=>n<0?'':String(n/100)
export const planLabel=(s:string)=>s==='最后结'?'到期结息':['月结','按月结'].includes(s)?'按月结息':s
export function beginTerms(l:Loan){
 const e=l.entry
 return {
  basis:e?.basis??(l.total>0?'total':'') as Basis,
  rate:e?.rate||'',interest:asInput(l.total>0?l.total-l.amount:-1),
  deal:e?.deal??false
 }
}
export type Terms=ReturnType<typeof beginTerms>
export function quote(l:Loan,amount:string,total:string,t:Terms){
 const input={...t,amount,total,date:l.date,due:l.due}
 const result=calculate(input)
 // 用户直接改利息时，保留原月利率和新谈好的金额两份依据。
 if(t.basis==='interest'&&t.deal){
  const original=calculate({...input,basis:'rate'})
  result.rate=original.rate;result.day=original.day;result.originalInterest=original.interest
  result.error||=original.error
 }
 return result
}
export function basisFor(t:Terms,key:Exclude<Basis,''>,raw:string){
 if(key==='rate'){
  t.rate=raw
  if(t.deal){
   t.deal=!!raw.trim()
   return
  }
 }else{
  if(t.basis==='rate'||t.deal)t.deal=!!t.rate.trim()
  else t.rate=''
  if(key==='interest')t.interest=raw
 }
 t.basis=raw.trim()||t.deal?key:''
}

export function entryFields(l:Loan,t:Terms,types:string[],rate:string):Entry{
 const deal=t.deal&&l.total>0
 return {types,basis:deal?'total':l.total<0&&t.rate?'rate':t.basis,
  deal,rate,interest:l.total<l.amount?-1:l.total-l.amount}
}

// 为尚无计划的按月结息账目生成草稿。按累计金额取分，最后一期收回余数和本金。
export function autoParts(l:Loan,amount:number,total:number,t:Terms):Instalment[]{
 if(!l.due||l.due<=l.date||amount<=0||total<amount)return []
 const day=Number(l.date.slice(-2))
 const dates:string[]=[]
 for(let i=1;i<=1200;i++){
  const next=repeatDate(l.date,day,i)
  dates.push(next>=l.due?l.due:next)
  if(next>=l.due)break
 }
 if(dates.at(-1)!==l.due)return []
 const fee=total-amount
 const days=duration(l.date,l.due).days!
 let allocated=0
 return dates.map((date,i)=>{
  const last=i===dates.length-1
  const running=last?fee:t.basis==='rate'?
   calculate({...t,amount:asInput(amount),date:l.date,due:date,total:''}).interest:
   Number((BigInt(fee)*BigInt(30*(i+1))+days/2n)/days)
  const interest=running-allocated
  allocated=running
  const repeatDay=dates.length===1&&repeatDate(l.date,day,1)!==date?+date.slice(-2):day
  return {id:l.instalments[i]?.id||crypto.randomUUID(),date,repeatDay,interest,estimate:false,amount:interest+(last?amount:0)}
 })
}

// 自动排期更正本金时逐期换算，沿用每期编号。原定额计划只调整末期构成。
export function adjustPlan(l:Loan,principal:number,total:number,t:Terms){
 const last=l.instalments.at(-1)
 if(!last||last.interest==null||principal<=0||total<0)return ''
 if(!t.deal&&(t.basis==='rate'||t.basis==='interest')&&
    (l.entry?.basis==='rate'||l.entry?.basis==='interest')){
  const revised=autoParts(l,principal,total,t)
  if(revised.length===l.instalments.length&&revised.every((p,i)=>p.date===l.instalments[i].date)){
   const remaining=balances({...l,amount:principal,instalments:revised})
   const i=remaining.findIndex(p=>p.interest<0)
   if(i!==-1)return allocationError(i,-remaining[i].interest)
   l.instalments=revised
   l.amount=principal
   return ''
  }
 }
 const next=total-l.instalments.slice(0,-1).reduce((s,t)=>s+t.amount,0)
 const interest=next-principal
 if(interest<0)return '末期本息不足以归还本金，相差 '+money(-interest)+' 元，请核对本金或调整计划'
 const allocated=last.interest-balances(l).at(-1)!.interest
 if(allocated>interest)return allocationError(l.instalments.length-1,allocated-interest)
 last.interest=interest;last.amount=next
 l.amount=principal
 return ''
}
function allocationError(index:number,gap:number){
 return '第 '+(index+1)+' 期已收利息比调整后多 '+money(gap)+' 元，请核对本期利息或已收款分配'
}
