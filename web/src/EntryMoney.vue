<script setup lang="ts">
import {ref,computed} from 'vue'
import {money,cents} from './book'
const props=defineProps<{title:string,value:string,hint?:string,heavy?:boolean,percent?:boolean,required?:boolean}>()
const emit=defineEmits<{input:[raw:string]}>()
const input=ref<HTMLInputElement>()
const display=computed(()=>{
 if(props.percent||!props.value)return ''
 try{return money(cents(props.value))}catch{return props.value}
})
</script>
<template>
<div class="ls-group">
 <div class="ls-title" @click="input?.focus()"><span>{{title}}</span><span v-if="hint" class="ls-tag">{{hint}}</span></div>
 <div class="ls-money" :class="{'ls-heavy':heavy}" @click.self="input?.focus()">
  <span v-if="!percent&&value" class="ls-unit">¥</span>
  <span v-if="display" aria-hidden="true" class="money-readout">{{display}}</span>
  <input ref="input" :aria-label="title" :aria-required="required" inputmode="decimal" enterkeyhint="done" autocomplete="off"
   :placeholder="required?'输入本金':percent?'%':'¥'" :value="value"
   @keydown.enter.prevent="input?.blur()"
   @input="emit('input',($event.target as HTMLInputElement).value)">
  <span v-if="percent&&value&&!value.endsWith('%')" class="ls-unit">%</span>
 </div>
</div>
</template>
<style scoped>
/* 保持原始输入值和光标位置，千分位只用于未聚焦时展示。 */
.money-readout{pointer-events:none}
.ls-money:focus-within .money-readout{display:none}
.ls-money:not(:focus-within) .money-readout+input{opacity:0}
</style>
