/* Arithmetic for specialist review. */
(function(root){
'use strict';
function num(value) {
  const validType = typeof value === 'number' || (typeof value === 'string' && /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim()));
  return validType && Number.isFinite(Number(value)) && Number(value) >= 0;
}
const fail=reason=>({error:reason});
function density(psa,vol){return num(psa)&&num(vol)&&+vol>0?{density:+psa/+vol}:fail('Enter PSA and positive prostate volume.');}
function follow(date,months){if(!/^\d{4}-\d\d-\d\d$/.test(date)||!num(months)||!Number.isInteger(+months)||+months>600)return fail('Valid date and interval in whole months required.');let [y,m,d]=date.split('-').map(Number);let v=new Date(Date.UTC(y,m-1,d));if(v.toISOString().slice(0,10)!==date)return fail('Invalid date.');let next=new Date(Date.UTC(y,m-1+Number(months),1));let last=new Date(Date.UTC(next.getUTCFullYear(),next.getUTCMonth()+1,0)).getUTCDate();next.setUTCDate(Math.min(d,last));if(next.getUTCFullYear()>9999)return fail("Date beyond supported range.");return {date:next.toISOString().slice(0,10)};}
const api={density,follow};if(typeof module==='object'&&module.exports)module.exports=api;else root.Engine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
