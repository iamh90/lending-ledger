import {cents,iso,money} from './book.ts'
import {repeatDate} from './monthly.ts'

export type Basis='rate'|'interest'|'total'|''
type Entry={amount:string,rate:string,interest:string,total:string,date:string,due:string,basis:Basis,deal:boolean}
type Result={amount:number,total:number,interest:number,rate:string,day:number,term:string,error:string,originalInterest:number}
const limit=999999999999

// 每次从出借日期定位整月，避免 1 月 31 日经过 2 月后逐月提前。
export function duration(start:string,end:string){
 if(!start||!end)return {term:'',days:null}
 if(!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||!iso(start)||!iso(end))
  throw Error('请核对出借日期和到期日期')
 if(end<start)throw Error('到期日期不能早于出借日期')
 const [year,month,day]=start.split('-').map(Number)
 let months=(+end.slice(0,4)-year)*12+(+end.slice(5,7)-month)
 if(months&&repeatDate(start,day,months)>end)months--
 const anchor=months?repeatDate(start,day,months):start
 const days=(Date.parse(end)-Date.parse(anchor))/86400000
 const term=[months?months+' 个月':'',days||!months?days+' 天':''].filter(Boolean).join(' ')
 return {term,days:BigInt(months*30+days)}
}

// 分子、分母保留为整数。日息仅供查看，整笔利息单独四舍五入到分。
const round=(n:bigint,d:bigint)=>(n+d/2n)/d
function asMoney(n:bigint){
 if(n>limit)throw Error('计算结果超过金额上限，请核对本金、利率和期限')
 return Number(n)
}
function percent(raw:string){
 const text=raw.normalize('NFKC').trim().replace(/%$/,'').trim()
 if(text.length>64||!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))
  throw Error('请填写有效的月利率，如 3 或 3%')
 const [whole,tail='']=text.split('.')
 const fraction=tail.replace(/0+$/,'')
 const value=BigInt(whole+fraction)
 return {value,scale:10n**BigInt(fraction.length),text:BigInt(whole||0).toString()+(fraction?'.'+fraction:'')}
}
function amountOf(raw:string,name:string){
 if(!raw.trim())return -1
 try{return cents(raw.normalize('NFKC'))}
 catch(err){throw Error(err instanceof Error&&err.message.includes('精度')?name+'过大或精度超过分':'请核对'+name)}
}

// 只读当前依据，绝不将上次推算的字段再作为输入。未定的金额用 -1，明确零息为 0。
export function calculate(input:Entry):Result{
 const out:Result={amount:-1,total:-1,interest:-1,rate:'',day:-1,term:'',error:'',originalInterest:-1}
 try{
  const {days,term}=duration(input.date,input.due)
  out.term=term
  out.amount=amountOf(input.amount,'出借本金')
  if(out.amount===0)throw Error('出借本金须大于 0 元')
  const p=BigInt(out.amount)
  if(input.basis==='total'){
   out.total=amountOf(input.total,'应还总额')
   if(out.total>=0&&p>0n){
    if(out.total<out.amount)throw Error('应还总额比本金少 '+money(out.amount-out.total)+' 元，请核对金额')
    out.interest=out.total-out.amount
   }
  }
  if(input.basis==='interest'){
   out.interest=amountOf(input.interest,'约定利息')
   if(out.interest>=0&&p>0n){
    const interest=BigInt(out.interest)
    out.total=asMoney(p+interest)
    if(days){
     out.day=asMoney(round(interest,days))
     const rate=round(interest*3000n*1000000n,p*days).toString().padStart(7,'0')
     out.rate=(rate.slice(0,-6)+'.'+rate.slice(-6)).replace(/\.?0+$/,'')
    }
   }
  }
  if((input.basis==='rate'||input.basis==='total'&&input.deal)&&input.rate.trim()){
   const rate=percent(input.rate)
   out.rate=rate.text
   if(p>0n){
    const n=p*rate.value,d=3000n*rate.scale
    out.day=asMoney(round(n,d))
    if(days!==null){
     out.originalInterest=asMoney(round(n*days,d))
     if(input.basis==='rate'){
      out.interest=out.originalInterest
      out.total=asMoney(p+BigInt(out.interest))
     }
    }
   }
  }
 }catch(error){out.error=error instanceof Error?error.message:'请核对金额和日期'}
 return out
}
