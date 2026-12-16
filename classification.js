'use strict';
const gradeSystems={
  renal:['WHO/ISUP','Fuhrman','Other reported system','Not applicable'],
  bladder:['WHO 1973','WHO low/high grade system','Other reported system','Not applicable'],
  prostate:['Gleason score','ISUP Grade Group','Other reported system','Not applicable'],
  testis:['Other reported system','Not applicable']
};
const componentSyntax={t:/^T(?:is|a|X|[0-4](?:[a-d][1-2]?)?)$/,n:/^N(?:X|[0-3][a-c]?)$/,m:/^M(?:0|1[a-c]?)$/,s:/^S(?:X|[0-3])$/};
function stageRecord(key,r){
  if(!Object.hasOwn(gradeSystems,key)||!r||!['AJCC','UICC'].includes(r.system)||!/^([1-9][0-9]?)(?:\.[0-9]{1,2})?$/.test(r.edition)||!['c','p','yp'].includes(r.basis))return {error:'Specify one source system, numeric edition/version and assessment basis.'};
  if(r.confirm!=='Yes')return {error:'Verify that every category was transcribed from the same edition and assessment.'};
  for(const part of ['t','n','m',...(key==='testis'?['s']:[])]){
    if(!componentSyntax[part].test(r[part]))return {error:'Missing or unsupported '+part.toUpperCase()+' syntax. Verify the original report.'};
  }
  if(!['c','p','yc','yp'].includes(r.mBasis) || (r.basis==='c'&&r.mBasis!=='c') || (r.basis==='p'&&!['c','p'].includes(r.mBasis)) || (r.basis==='yp'&&!['yc','yp'].includes(r.mBasis)))return {error:'Reconcile M evidence and assessment timing. Enter separate records for different time points.'};
  if(r.mBasis.endsWith('p')&&r.m==='M0')return {error:'Pathological M0 is unsupported. Record the documented clinical M basis separately.'};
  return {text:r.system+' '+r.edition+' · '+r.basis+r.t+' '+r.basis+r.n+' '+r.mBasis+r.m+(key==='testis'?' '+r.s:'')+' · Transcription checked for syntax only. Site-specific validity and grouping require independent review.'};
}
function gradeRecord(key,r){
  if(!r||!gradeSystems[key]?.includes(r.system))return {error:'Select the system reported by pathology.'};
  if(!r.value?.trim())return {error:'Enter the reported grade, or the reason grading is inapplicable.'};
  if(r.system==='Not applicable')return {text:'Grading inapplicable · '+r.value.trim()};
  if(!r.edition?.trim())return {error:'Document the grading system edition/year from the report.'};
  return {text:[r.system,r.edition.trim(),r.value.trim()].join(' · ')+' · As reported; no conversion applied.'};
}
if(typeof module==='object'&&module.exports)module.exports={stageRecord,gradeRecord};
