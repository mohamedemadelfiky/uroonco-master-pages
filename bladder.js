(function(root){'use strict';
const E=typeof module==='object'&&module.exports?require('./engine.js'):root.Engine;
const allowed=(x,a)=>a.includes(x), fail=error=>({error});
function dateOK(x){try{return /^\d{4}-\d{2}-\d{2}$/.test(x)&&!E.follow(x,0).error}catch{return false}}
function count(x,max){return (typeof x==='number'||(typeof x==='string'&&/^\d+$/.test(x)))&&Number.isInteger(Number(x))&&+x>=0&&+x<=max}
function exposure(i,r,m){if(!count(i,6)||!count(r,6)||!count(m,3))return fail('Enter all dose counts (0–6, 0–6, 0–3).');i=+i;r=+r;m=+m;if(i===0&&(r||m))return fail('Additional BCG without documented initial induction: reconcile history.');return {adequate:i>=5&&(r>=2||m>=2),induction:i>=5}}
function bcg(x){
 if(!x||!allowed(x.disease,['Ta HG','T1 HG','CIS ± papillary tumour','Low-grade recurrence','No tumour','Muscle-invasive / nodal / distant disease']))return fail('Select documented recurrence pathology.');
 if(x.disease==='Muscle-invasive / nodal / distant disease')return {category:'Outside NMIBC assessment',reason:'Restage and review the invasive or metastatic pathway.'};
 if(x.standard!=='Yes')return fail('Outside supported exposure or insufficient information: verify full doses and a US-approved BCG substrain.');
 const exp=exposure(x.induction,x.reinduction,x.maintenance);if(exp.error)return exp;
 if(x.disease==='No tumour')return {category:'No documented recurrence',reason:'This does not establish durable response.',...exp};
 if(x.disease==='Low-grade recurrence')return {category:'Low-grade recurrence',reason:'Not sufficient for the high-grade BCG-unresponsive research definition.',...exp};
 if(+x.induction===0)return {category:'No documented initial BCG',reason:'BCG-unresponsive definition not applicable.',...exp};
 if(!dateOK(x.last)||!dateOK(x.event)||x.event<x.last)return fail('Valid last BCG dose and pathology date required; recurrence cannot precede the dose.');
 if(!allowed(x.first,['Yes','No']))return fail('Specify whether this is the first evaluation following induction.');
 if(x.first==='Yes'&&(+x.reinduction>0||+x.maintenance>0))return fail('First post-induction evaluation conflicts with additional BCG exposure.');
 if(x.disease==='Ta HG'||x.disease==='T1 HG'){if(x.first!=='Yes'&&x.recurrent!=='Yes')return fail('Recurrent papillary disease must be established for the recurrence branch.');}
 const window=x.disease==='CIS ± papillary tumour'?12:6, limit=E.follow(x.last,window).date;
 if(x.disease==='T1 HG'&&x.first==='Yes'&&exp.induction)return {category:'Meets selected BCG-unresponsive research criterion',reason:'High-grade T1 at the initial assessment after induction.',...exp,limit:null};
 if(!limit)return fail('Unsupported calendar boundary.');
 if(exp.adequate&&x.event<=limit)return {category:'Meets selected BCG-unresponsive research criterion',reason:'Documented high-grade disease within the relevant '+window+'-month calendar window after the last BCG dose.',...exp,limit};
 return {category:'Selected criteria not established',reason:'This does not exclude other failure patterns; reconcile pathology, treatment chronology, refractory disease and the applicable regulatory definition.',...exp,limit};
}
function quality(x){if(!x||!allowed(x.stage,['Ta','Tis','T1','T2 or higher','Unknown'])||!allowed(x.grade,['Low grade','High grade','Not applicable / unknown'])||!allowed(x.complete,['Yes','No','Uncertain'])||!allowed(x.muscle,['Present','Absent','Unknown']))return fail('Complete all four pathology / operative fields.');const flags=[];if(x.complete!=='Yes')flags.push('Completeness not established.');if(x.muscle!=='Present')flags.push('Detrusor sampling not documented as present.');if(x.stage==='T1')flags.push('Lamina propria invasion documented.');if(x.grade==='High grade')flags.push('High-grade disease documented.');if(x.stage==='Unknown'||x.grade==='Not applicable / unknown')flags.push('Pathology classification incomplete or not applicable.');if(x.stage==='T2 or higher')flags.push('Muscle-invasive extent reported; review separate staging pathway.');return {flags,conclusion:'Observations for clinician review, not an automatic repeat-TURBT indication.'}}
function schedule(start,intervals){if(!dateOK(start)||typeof intervals!=='string')return fail('Enter valid reference date and clinician-selected intervals.');const a=intervals.split(',').map(x=>x.trim());if(!a.length||a.length>60||a.some(x=>!/^\d+$/.test(x)||+x>600))return fail('Enter 1–60 whole-month offsets separated by commas (0–600).');if(a.some(month=>E.follow(start,month).error))return fail("Date beyond supported range.");return {dates:[...new Set(a.map(Number))].sort((a,b)=>a-b).map(month=>({month,date:E.follow(start,month).date}))}}
const api={bcg,exposure,quality,schedule};if(typeof module==='object'&&module.exports)module.exports=api;else root.Bladder=api;
})(typeof globalThis==='object'?globalThis:this);
