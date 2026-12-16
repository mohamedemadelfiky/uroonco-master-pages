'use strict';
// Reviewed scientific methods, independently expressed for synthetic cases.
const models = {
  bladder: {
    title:'Bajorin · 1999 baseline risk count', pmid:'10506615',
    cohort:'Adult metastatic urothelial carcinoma at baseline for M-VAC chemotherapy',
    fields:[['kps','Clinician-assigned Karnofsky score (%)'],['spread','Confirmed lung, liver or bone metastasis',['Yes','No']]]
  },
  prostate: {
    title:"D'Amico · 1998 biochemical recurrence risk", pmid:'9749478',
    cohort:'Pretreatment clinically localized N0M0 prostate adenocarcinoma, with biopsy Gleason sum and verified historical clinical T category',
    fields:[['ct','Clinical T (1992 framework; independently assigned)',['cT1','cT2a','cT2b','cT2c']],
      ['gs','Documented biopsy Gleason sum'],['psaRisk','Pretreatment PSA (ng/mL)']]
  },
  renal: {
    title:'IMDC · Heng 2009', pmid:'19826129',
    cohort:'Adult metastatic RCC, baseline before first-line VEGF-targeted therapy',
    fields:[
      ['kps','Clinician-assigned Karnofsky score (%)'],
      ['months','Elapsed time from first RCC diagnosis (including localized disease) to therapy (months, unrounded)'],
      ['hb','Baseline hemoglobin (g/dL)'],['hbl','Hemoglobin lower limit (g/dL)'],
      ['ca','Lab-reported corrected calcium (mg/dL)'],['cau','Calcium upper limit (mg/dL)'],
      ['anc','Absolute neutrophil count (10⁹/L)'],['ancu','Neutrophil upper limit (10⁹/L)'],
      ['plt','Platelet count (10⁹/L)'],['pltu','Platelet upper limit (10⁹/L)']
    ]
  },
  testis: {
    title:'IGCCCG · original 1997 groups', pmid:'9053482',
    cohort:'Adult male with metastatic germ-cell cancer before first-line cisplatin-based chemotherapy, with verified prechemotherapy markers',
    fields:[
      ['hist','Verified histology',['Pure seminoma','Nonseminoma or mixed']],
      ['site','Primary site',['Testis','Retroperitoneum','Mediastinum','Other']],
      ['vis','Nonpulmonary visceral metastasis',['Yes','No']],
      ['afp','AFP (ng/mL)'],['afpu','AFP upper limit (ng/mL)'],
      ['hcg','Prechemotherapy hCG value'],['hcgUnit','Reported hCG unit',['IU/L','mIU/mL','Other or uncertain']],['ldh','LDH (U/L)'],['ldhu','LDH upper limit (U/L)']
    ]
  }
};
function prognosis(key, input) {
  if (!Object.hasOwn(models,key)||!input) return {error:'Unknown model or missing case.'};
  const model=models[key];
  if(input.cohort==='No')return {error:'Outside the original model population.'};
  if(input.cohort!=='Yes')return {error:'Insufficient information about population or timing.'};
  if(input.units!=='Yes')return {error:'Verify units and local assay reference limits.'};
  const n={};
  for(const [id,label,choices] of model.fields){
    const value=input[id];
    if(choices){
      if(!choices.includes(value))return {error:'Missing or invalid field · '+label};
    }else{
      if((typeof value!=='number' && !(typeof value==='string' && /^\d+(?:\.\d+)?$/.test(value))) ||
         !Number.isFinite(Number(value)) || Number(value)<0)
        return {error:'Missing or invalid measurement · '+label};
      n[id]=Number(value);
    }
  }
  if(key==='bladder'){
    if(n.kps<10||n.kps>100||n.kps%10!==0)return {error:'Invalid baseline Karnofsky category.'};
    const reasons=[];
    if(n.kps<80)reasons.push('baseline Karnofsky below 80%');
    if(input.spread==='Yes')reasons.push('lung, liver or bone metastasis');
    return {group:reasons.length+' of 2 adverse factors',reason:reasons.join(' and ')||'Neither adverse factor documented.'};
  }
  if(key==='prostate'){
    if(!Number.isInteger(n.gs)||n.gs<2||n.gs>10)return {error:'Invalid biopsy Gleason sum.'};
    const risks=[['Clinical T',input.ct==='cT2c'?2:input.ct==='cT2b'?1:0],
      ['Gleason sum',n.gs>=8?2:n.gs===7?1:0],['PSA',n.psaRisk>20?2:n.psaRisk>10?1:0]];
    const level=Math.max(...risks.map(([,v])=>v));
    return {group:['Low','Intermediate','High'][level],reason:'Pretreatment biochemical recurrence risk. '+(level?'Determining factors: '+risks.filter(([,v])=>v===level).map(([label])=>label).join(', '):'All three factors in the lower-risk range.')};
  }
  if(key==='renal'){
    if(n.kps>100||n.kps<10||n.kps%10!==0)return {error:'Invalid baseline Karnofsky category.'};
    if([n.hbl,n.cau,n.ancu,n.pltu,n.ca,n.hb].some(x=>x<=0))return {error:'Positive baseline hemoglobin, calcium and assay limits required.'};
    const flags=[
      [n.kps<80,'Karnofsky below 80%'],[n.months<12,'Interval below 12 months'],
      [n.hb<n.hbl,'Hemoglobin below local lower limit'],[n.ca>n.cau,'Corrected calcium above local upper limit'],
      [n.anc>n.ancu,'Neutrophils above local upper limit'],[n.plt>n.pltu,'Platelets above local upper limit']
    ].filter(([present])=>present).map(([,name])=>name);
    return {group:flags.length===0?'Favourable':flags.length<3?'Intermediate':'Poor',reason:flags.length+'/6 adverse factors. '+flags.join('. ')};
  }
  if(!['IU/L','mIU/mL'].includes(input.hcgUnit))return {error:'Unsupported hCG unit. Verify assay and units before classification.'};
  if(n.afpu<=0||n.ldhu<=0)return {error:'Both laboratory upper limits must be positive.'};
  if(input.hist==='Pure seminoma'){
    if(n.afp>n.afpu)return {error:'Discordance between elevated AFP and pure seminoma. Reconcile before classification.'};
    return {group:input.vis==='Yes'?'Intermediate':'Good',reason:'Normal AFP. Nonpulmonary visceral metastasis: '+input.vis+'.'};
  }
  if(input.site==='Other')return {error:'Primary site outside supported nonseminoma categories.'};
  const criteria=[
    ['Primary site',input.site==='Mediastinum'?2:0],['Nonpulmonary visceral disease',input.vis==='Yes'?2:0],
    ['AFP', n.afp>10000?2:n.afp>=1000?1:0],['hCG',n.hcg>50000?2:n.hcg>=5000?1:0],
    ['LDH / upper limit',n.ldh>10*n.ldhu?2:n.ldh>=1.5*n.ldhu?1:0]
  ];
  const worst=Math.max(...criteria.map(([,value])=>value));
  return {group:['Good','Intermediate','Poor'][worst],reason:worst?'Classification determined by '+criteria.filter(([,value])=>value===worst).map(([label])=>label).join(', ')+'.':'No adverse site or marker criterion present.'};
}
if(typeof module==='object'&&module.exports)module.exports={models,prognosis};

// Phoenix consensus 2006, PMID 16798415. Compare decimal assay values exactly.
function phoenix(scope,nadir,current) {
  if(scope!=='Yes')return {error:scope==='No'?'Outside definitive EBRT for localized prostate cancer.':'Confirm treatment setting, serial measurements and timing.'};
  const values=[nadir,current].map(v=>typeof v==='number'||typeof v==='string'?String(v):'');
  if(values.some(v=>!/^\d{1,8}(?:\.\d{1,8})?$/.test(v)))return {error:'Enter both PSA measurements in ng/mL, up to eight decimal places.'};
  const scaled=values.map(v=>{const [whole,frac='']=v.split('.');return BigInt(whole+frac.padEnd(8,'0'));});
  if(scaled[1]<scaled[0])return {error:'Current PSA is below the stated nadir. Reconcile the documented nadir.'};
  return {text:scaled[1]-scaled[0]>=200000000n?'Phoenix threshold reached at this assessment.':'Phoenix threshold not reached at this assessment.'};
}
if(typeof module==='object'&&module.exports)module.exports.phoenix=phoenix;
