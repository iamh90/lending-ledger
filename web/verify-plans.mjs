import assert from 'node:assert/strict'
import {fresh,encode,decode,crypt,money} from './src/book.ts'
import {audit,paymentTimeline,revert} from './src/history.ts'
import {generate} from './src/monthly.ts'
import {editRule,previewRule,planChanges} from './src/planRules.ts'

const amount=1000000
const rule={first:'2024-01-31',day:'31',count:'3',fee:'800',byDate:false,end:''}
const base={...fresh(),name:'隔离月结',type:'经营贷',date:'2024-01-01',due:'2024-03-31',plan:'月结',
 amount,total:1240000,instalments:generate(rule,amount)}
const id=base.instalments.at(-1).id
const original={date:'2024-03-31',period:3},later={date:'2024-12-29',period:3}
const paid=structuredClone(base)
paid.pays.push({id:'p1',date:'2024-03-31',kind:'利息',amount:80000,principal:0,note:'',allocation:{[id]:80000}})
const receipt=audit(base,paid,'登记回款')
const extended=structuredClone(paid)
extended.due=later.date
extended.total+=20000
Object.assign(extended.instalments.at(-1),{date:extended.due,interest:100000,amount:1100000})
const extension=audit(paid,extended,'延期')
const edited=structuredClone(extended)
edited.pays[0].note='已核对'
audit(extended,edited,'修改回款')
const restored=revert(edited,extension)
const undo=audit(edited,restored,'撤回延期')
const redone=revert(restored,undo)
audit(restored,redone,'再次延期')
const timeline=l=>l.changes.flatMap(r=>r.fields).filter(d=>d.field==='payment').map(d=>paymentTimeline(l).get(d))
for(const l of [paid,extended,edited,restored,redone])assert.deepEqual(timeline(l)[0].after[id],original)
assert.deepEqual(timeline(redone)[1].before[id],later)
assert.deepEqual(timeline(redone)[1].after[id],later)
assert.deepEqual(revert(extended,receipt).pays,[])
const legacy=l=>{
 const old=structuredClone(l)
 for(const r of old.changes)for(const d of r.fields)delete d.periodDates
 return decode(encode([old]))[0]
}
assert.deepEqual(timeline(legacy(paid))[0].after[id],{...original,current:true})
for(const l of [extended,edited,restored,redone])assert.deepEqual(timeline(legacy(l))[0].after[id],original)
assert.deepEqual(timeline(legacy(edited))[1].after[id],later)
assert.deepEqual(timeline(legacy(redone))[1].before[id],later)
const simultaneous=structuredClone(edited)
audit(paid,simultaneous,'同时修改')
assert.deepEqual(timeline(legacy(simultaneous))[1].before[id],original)
assert.deepEqual(timeline(legacy(simultaneous))[1].after[id],later)
const key=crypto.randomUUID()
const bytes=await crypt(encode([redone]),key,true)
const loaded=decode(await crypt(bytes,key,false))[0]
assert.deepEqual(timeline(loaded),JSON.parse(JSON.stringify(timeline(redone))))
assert.deepEqual(loaded.pays,redone.pays)

const r=editRule(extended)
assert.equal(editRule({...fresh(),date:'2023-01-31'}).day,'31')
assert.equal(editRule({...fresh(),date:'2023-01-31'}).first,'2023-02-28')
const preview=options=>previewRule(extended,{...r,...options},amount)
const saved=structuredClone(extended)
for(const same of [{},{byDate:true},{fee:'800.00',count:'03'}])assert.equal(preview(same),extended.instalments)
const feeOnly=preview({fee:'900'})
assert.equal(feeOnly.at(-1).date,later.date)
assert.equal(feeOnly.at(-1).interest,90000)
assert.equal(feeOnly.at(-1).id,id)
const repeat=preview({count:'4'})
assert.equal(repeat[2].date,original.date)
assert.equal(repeat[2].interest,100000)
assert.equal(repeat[2].id,id)
assert.equal(repeat[3].interest,80000)
const diff=planChanges(extended.instalments,repeat,money).join('\n')
assert.match(diff,/第 3 期.*2024-12-29 → 2024-03-31.*11,000 → 1,000/)
assert.match(diff,/第 4 期.*新增.*2024-04-30.*10,800/)
assert.match(planChanges(extended.instalments,preview({count:'2'}),money).join('\n'),/第 3 期.*移除.*2024-12-29.*11,000/)
assert.equal(JSON.stringify(extended),JSON.stringify(saved))
console.log('PASS #5 payment dates, legacy, undo/redo, encrypted backup · #8 preserved plan, date and amount differences')
