<script setup lang="ts">
import {computed,ref} from 'vue'
import {date} from './book'
const props=defineProps<{title:string,options?:string[],min?:string,max?:string,clearable?:boolean,compact?:boolean}>()
const value=defineModel<string>({required:true})
const emit=defineEmits(['change'])
const box=ref<HTMLDialogElement>()
const month=ref('')
const lower=computed(()=>props.min||'0001-01-01')
const upper=computed(()=>props.max||'9999-12-31')
function show(){
 let anchor=value.value||date()
 if(anchor<lower.value)anchor=lower.value
 if(anchor>upper.value)anchor=upper.value
 month.value=anchor.slice(0,7)
 box.value?.showModal()
}
function choose(s:string){
 if(s!==value.value){value.value=s;emit('change')}
 box.value?.close()
}
function shift(n:number){
 const d=new Date(month.value+'-01T00:00:00Z')
 d.setUTCMonth(d.getUTCMonth()+n)
 return d.toISOString().slice(0,7)
}
const days=computed(()=>{
 const first=new Date(month.value+'-01T00:00:00Z')
 const skip=(first.getUTCDay()+6)%7
 first.setUTCMonth(first.getUTCMonth()+1,0)
 return Array.from({length:first.getUTCDate()},(_,i)=>({
   key:month.value+'-'+String(i+1).padStart(2,'0'),day:i+1,column:i===0?skip+1:undefined
 }))
})
</script>
<template>
<button class="pick" :class="{'ls-date':compact}" type="button" aria-haspopup="dialog" :aria-label="title+' '+value" @click="show">
 <template v-if="compact">
  <span v-if="!value" class="ls-quiet">选填</span>
  <span v-else-if="title==='出借日期'&&value===date()">今天</span>
  <span v-else>{{value.slice(0,4)===date().slice(0,4)?(+value.slice(5,7))+' 月 '+(+value.slice(8))+' 日':value.replaceAll('-','/')}}</span>
  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18M7 14h1m4 0h1m4 0h.2M7 17h1m4 0h1"/></svg>
 </template>
 <template v-else>{{options ? value||'请选择' : value.replaceAll('-','/')||'选择日期'}}</template>
</button>
<Teleport to="body">
<dialog class="picker" ref="box" :aria-label="title" @click.self="box?.close()">
 <section v-if="month">
  <h2>{{title}}</h2>
  <template v-if="options">
   <button v-for="s in options" :key="s" :aria-pressed="s===value" @click="choose(s)">{{s}}</button>
  </template>
  <template v-else>
   <div class="months">
    <button aria-label="上一年" :disabled="shift(-12)<lower.slice(0,7)" @click="month=shift(-12)">«</button>
    <button aria-label="上个月" :disabled="month<=lower.slice(0,7)" @click="month=shift(-1)">‹</button>
    <b aria-live="polite">{{month.slice(0,4)}}年{{+month.slice(5)}}月</b>
    <button aria-label="下个月" :disabled="month>=upper.slice(0,7)" @click="month=shift(1)">›</button>
    <button aria-label="下一年" :disabled="month.slice(0,4)==='9999'||shift(12)>upper.slice(0,7)" @click="month=shift(12)">»</button>
   </div>
   <div class="dates">
    <span v-for="w in '一二三四五六日'">{{w}}</span>
    <button v-for="d in days" :key="d.key" :style="{gridColumn:d.column}" :aria-label="d.key"
     :disabled="d.key<lower||d.key>upper" :aria-current="d.key===date()?'date':undefined"
     :aria-pressed="d.key===value" @click="choose(d.key)">{{d.day}}</button>
   </div>
  </template>
  <footer><template v-if="!options">
   <button v-for="n in [-1,0]" :disabled="date(n)<lower||date(n)>upper" @click="choose(date(n))">{{n?'昨天':'今天'}}</button>
  </template><button v-if="clearable" :disabled="!value" @click="choose('')">清除</button>
   <button @click="box?.close()">取消</button></footer>
 </section>
</dialog>
</Teleport>
</template>
<style>
.form .pick{margin:0;display:flex;align-items:center;justify-content:space-between;font-size:16px;min-height:46px}
.pick:after{content:'';width:7px;height:7px;border:solid #666;border-width:0 1.5px 1.5px 0;transform:translateY(-2px) rotate(45deg);margin-right:4px}
.picker{width:min(362px,96vw);max-width:96vw;max-height:92dvh;color:#191919}
.picker section{padding:16px 10px 4px}
.picker h2{margin:0 10px 10px}
.picker section>button{padding:0 10px;font-size:16px}
.picker section>button[aria-pressed=true]{background:#f2f2f2;font-weight:bold}
.picker section>button[aria-pressed=true]:after{content:'✓';float:right}
.months,.picker footer{display:flex;align-items:center;justify-content:space-between}
.months button,.dates button{text-align:center;min-height:44px}
.months button{width:44px;font-size:22px}
.dates{display:grid;grid-template-columns:repeat(7,1fr);text-align:center}
.dates span{color:#666;font-size:13px;line-height:32px}
.dates button[aria-current]{text-decoration:underline;text-underline-offset:4px}
.dates button[aria-pressed=true]{background:#191919;color:#fff}
.picker :disabled{color:#bbb;cursor:default}
.picker footer{border-top:1px solid #eee;margin-top:8px}
.picker footer button{width:auto;padding:0 12px}
.picker footer button:last-child{margin-left:auto}
</style>
