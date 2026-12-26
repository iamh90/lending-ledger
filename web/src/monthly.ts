import {cents,check,iso,returned,type Loan,type Pay,type Instalment} from './book.ts'
export const mode=(l:Loan)=>['月结','按月结'].includes(l.plan)?'月结':l.plan==='最后结'&&!l.instalments.length?'最后结':'自定义'
export const monthly=(l:Loan)=>l.instalments[0]?.interest!=null
export const rule=()=>({first:'',day:'',fee:'',count:'',end:'',byDate:false})
export function repeatDate(first:string,day:number,i:number){
 if(!Number.isInteger(day)||day<1||day>31||!/^\d{4}-\d\d-\d\d$/.test(first))return ''
 const [y,m]=first.split('-').map(Number)
 const last=new Date(Date.UTC(y,m+i,0))
 last.setUTCDate(Math.min(day,last.getUTCDate()))
 return last.toISOString().slice(0,10)
}
export function generate(r:ReturnType<typeof rule>,amount:number,old:Instalment[]=[]){
 const day=Number(r.day),fee=cents(r.fee)
 check(amount>0&&iso(r.first)&&day>=1&&day<=31&&Number.isInteger(day),'请填写本金、首次结息日和每月 1 至 31 日')
 check(repeatDate(r.first,day,0)===r.first,'首次结息日须与重复日一致，短月可选月底')
 const distance=(+r.end.slice(0,4)- +r.first.slice(0,4))*12+ +r.end.slice(5,7)- +r.first.slice(5,7)
 if(r.byDate)check(iso(r.end)&&r.end>=r.first,'请核对结束日期')
 const n=r.byDate?distance+1:Number(r.count)
 check(Number.isInteger(n)&&n>0&&n<=1200,'请填写 1 至 1200 期')
 return Array.from({length:n},(_,i)=>{
  const date=r.byDate&&i===n-1?r.end:repeatDate(r.first,day,i)
  check(i>0||date===r.first,'同月只有一期，请将首次结息日设为到期日')
  return {date,repeatDay:day,id:old[i]?.id||crypto.randomUUID(),interest:fee,estimate:false,amount:fee+(i===n-1?amount:0)}
 })
}
export function balances(l:Loan,except=-1){
 const used=new Map<string,number>()
 l.pays.forEach((p,i)=>{if(i!==except)for(const [k,n] of Object.entries(p.allocation||{}))used.set(k,(used.get(k)||0)+n)})
 return l.instalments.map((t,i)=>{
  const interest=(t.interest||0)-(used.get(t.id!)||0)
  const principal=i===l.instalments.length-1?l.amount-returned(l):0
  return {date:t.date,id:t.id!,interest,principal,amount:interest+principal}
 })
}
export const unassigned=(p:Pay)=>p.kind==='未区分'?0:p.amount-p.principal-Object.values(p.allocation||{}).reduce((a,b)=>a+b,0)
export function distribute(l:Loan,interest:number,except=-1){
 return Object.fromEntries(balances(l,except).map(t=>{
  const n=Math.min(interest,Math.max(0,t.interest));interest-=n;return [t.id,n]
 }))
}
