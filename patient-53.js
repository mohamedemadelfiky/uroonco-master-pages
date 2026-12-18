
'use strict';
const YES=['Yes','No','Unknown'];
const F=(id,label,opts)=>({id,label,opts});
const shared=[F('age','Age (years)'),F('ecog','ECOG performance status',['0','1','2','3','4','Unknown'])];
const specs={
bladder:{phases:['Initial / BCG-naive tumour','Recurrence after BCG','After radical cystectomy'],extra:[F('grade','Papillary histological grade',['Low grade','High grade','Not applicable — pure CIS','Unknown']),F('cis','Concomitant CIS',YES),F('size','Maximum papillary diameter (cm)'),F('multi','Multiple papillary tumours',YES),F('primary','First tumour presentation',YES),F('adverse','LVI, adverse variant or prostatic urethral CIS',YES),F('complete','Complete TURBT',YES),F('muscle','Detrusor muscle in specimen',YES),F('fit','Fit for radical cystectomy',YES),F('cisplatin','Cisplatin eligibility established',YES)]},
renal:{phases:['Before treatment','After curative nephrectomy','Metastatic disease before systemic therapy'],extra:[F('hist','Histology',['Clear-cell RCC','Non-clear-cell RCC','Unknown']),F('size','Maximum tumour diameter (cm)'),F('grade','Pathological nuclear grade',['1','2','3','4','Unknown']),F('nec','Histological necrosis',YES),F('egfr','eGFR (mL/min/1.73 m²)'),F('solitary','Solitary kidney',YES),F('partial','Partial nephrectomy technically feasible',YES),F('margin','Surgical margin',['Negative','Positive','Unknown','Not applicable']),F('modelok','Original postoperative model inputs verified',YES)]},
prostate:{phases:['New diagnosis, untreated','After radical prostatectomy','After definitive radiotherapy','Progression on androgen deprivation'],extra:[F('gg','Biopsy ISUP Grade Group',['1','2','3','4','5','Unknown']),F('psa','PSA (ng/mL)'),F('volume','Prostate volume (mL)'),F('le','Estimated life expectancy',['More than 10 years','10 years or less','Unknown']),F('adverse','Cribriform / intraductal carcinoma',YES),F('lowvolume','Low biopsy tumour volume confirmed',YES),F('testosterone','Testosterone (ng/dL)'),F('progression','Progression documented by serial PSA or imaging',YES),F('nadir','Post-radiotherapy PSA nadir (ng/mL)')]},
testis:{phases:['After radical inguinal orchiectomy','Before first-line metastatic chemotherapy','After curative chemotherapy','Relapse after cisplatin chemotherapy'],extra:[F('hist','Histology',['Pure seminoma','Nonseminoma or mixed','Unknown']),F('lvi','Lymphovascular invasion',YES),F('afp','AFP (ng/mL)'),F('afpu','AFP upper limit (ng/mL)'),F('hcg','hCG (IU/L)'),F('hcgu','hCG upper limit (IU/L)'),F('ldh','LDH (U/L)'),F('ldhu','LDH upper limit (U/L)'),F('markers','Marker timing and kinetics verified',YES),F('site','Primary site',['Testis','Retroperitoneum','Mediastinum','Other']),F('vis','Nonpulmonary visceral metastases',YES),F('adherence','Able to adhere to surveillance',YES)]}
};
const finite=v=>v!==''&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0;
const yn=v=>v==='Yes'||v==='No';
const has=(x,keys)=>keys.every(k=>x[k]!==''&&x[k]!==undefined&&x[k]!=='Unknown');
const stop=reason=>({error:reason});
const mk=(group,stage,reason,treatment,options,recurrence,extra='')=>({group,stage,reason,treatment,options,recurrence,extra});
const O=(name,fu=null,note='')=>({name,fu,note});
const nmFU=r=>r==='Low risk'?'Low risk, negative first cystoscopy':r==='Intermediate risk'?'Intermediate risk, low grade':'High / very high risk or intermediate high grade';
function integrate(k,x){
 if(!x.phase||!finite(x.age)||+x.age<18||+x.age>120||!has(x,['ecog','t','n','m']))return stop('Enter adult age, performance status and documented T, N and M categories.');
 let sc=k==='testis'?serumClass(x.afp,x.hcg,x.ldh,x.afpu,x.hcgu,x.ldhu):null;
 if(k==='testis'&&(!sc||x.markers!=='Yes'))return stop('Enter all serum marker values and local limits, and verify their timing and kinetics.');
 const sg=stageGroup(k,x.t,x.n,x.m,sc);if(!sg)return stop('Complete valid staging categories.');
 const stage=x.t+' '+x.n+' '+x.m+(sc?' '+sc:'')+' · '+sg[0];
 if(k==='bladder'){
  if(x.phase==='After radical cystectomy')return mk('Post-cystectomy assessment',stage,'Postoperative pathology and prior systemic treatment determine adjuvant eligibility.', 'Review pT/pN, margins, variant histology, prior neoadjuvant treatment, renal function and suitability for postoperative systemic therapy. This is not an NMIBC surveillance setting.',[O('Post-cystectomy surveillance',null,'Cross-sectional recurrence surveillance and diversion, metabolic and renal assessment; a complete schedule is not implemented.')],'Restage suspected pelvic or distant recurrence and review previous systemic exposure.');
  if(x.m!=='M0'||x.n!=='N0'||x.t==='T4b')return mk('Locally advanced / node-positive / metastatic urothelial carcinoma',stage,'Disease extent supersedes intravesical risk assessment.',BOOK.bladder.branches[4][3],[O('Systemic treatment',null,'Monitor radiological response and regimen-specific toxicity.' )],BOOK.bladder.branches[4][4]);
  if(!['Ta','Tis','T1'].includes(x.t))return mk('Nonmetastatic muscle-invasive bladder cancer',stage,'Detrusor invasion or extension beyond bladder; N0 M0.',BOOK.bladder.branches[3][3]+' Assess perioperative systemic treatment suitability and candidacy for trimodality treatment. Cisplatin eligibility and surgical fitness must be assessed separately.',[O('Radical cystectomy',null,'Postoperative pathological assessment and risk-adapted imaging, renal and diversion care.'),O('Trimodality bladder preservation',null,'Cystoscopy, cytology and imaging following treatment; salvage cystectomy assessment for invasive recurrence.')],BOOK.bladder.branches[3][4]);
  if(x.phase==='Recurrence after BCG'){
    if(!has(x,['recpath','bi','br','bm','first','last','event','recurrent','standard']))return stop('Complete BCG doses, pathology and dates of recurrence.');
    const b=Bladder.bcg({disease:x.recpath,induction:x.bi,reinduction:x.br,maintenance:x.bm,first:x.first,last:x.last,event:x.event,recurrent:x.recurrent,standard:x.standard});
    if(b.error)return stop(b.error);
    const positive=b.category==='Meets selected BCG-unresponsive research criterion';
    return mk(positive?'High-grade disease meeting selected BCG-unresponsive criteria':b.category,stage,b.reason,positive?'Review radical cystectomy as the definitive option in eligible patients. For those unfit or declining surgery, review bladder-preserving options, trial eligibility and regulatory availability.':'Reassess pathology, prior BCG adequacy and timing before selecting repeat intravesical or definitive therapy.',[O('Radical cystectomy',null,'Use the post-cystectomy pathway.'),O('Bladder-preserving salvage',null,'Close cystoscopy, cytology and response assessment specific to the salvage treatment.')],'Persistent or recurrent high-grade disease requires re-staging and specialist salvage review.');
  }
  if(!has(x,['grade','cis','adverse','primary','complete','muscle'])||!yn(x.cis)||!yn(x.adverse)||!yn(x.primary)||!yn(x.complete)||!yn(x.muscle))return stop('Complete pathology and TURBT quality findings.');
  if(x.t==='Tis'&&x.grade!=='Not applicable — pure CIS')return stop('For pure CIS select the corresponding histology; concomitant papillary disease should be entered as Ta or T1.');
  if(x.t!=='Tis'&&(!finite(x.size)||+x.size<=0||!yn(x.multi)))return stop('Enter papillary tumour diameter and multiplicity.');
  const r=nmRisk({t:x.t==='Tis'?'Pure CIS':x.t,g:x.grade==='Not applicable — pure CIS'?'Not applicable':x.grade,cis:x.cis,adverse:x.adverse,primary:x.primary,age:x.age,size:x.size,multi:x.multi});
  if(!r)return stop('Reconcile histology, CIS and tumour extent.');
  const repeat=x.complete==='No'||x.t==='T1'||(x.muscle==='No'&&!(x.t==='Ta'&&x.grade==='Low grade')&&x.t!=='Tis');
  const hg=x.grade==='High grade'||x.t==='Tis';
  const follow=r==='Intermediate risk'&&hg?'High / very high risk or intermediate high grade':nmFU(r);
  const opts=r==='Low risk'?[O('Complete TURBT / bladder surveillance',follow)]:r==='Intermediate risk'?[O('Intravesical chemotherapy',follow),O('BCG with maintenance',follow)]:[O('BCG-based bladder preservation',follow),O('Radical cystectomy',null,'Post-cystectomy surveillance is a separate clinical setting.')];
  const details=r==='Low risk'?'Discuss a single immediate chemotherapy instillation if safe.':r==='Intermediate risk'?'Consider intravesical chemotherapy for up to one year or a one-year BCG course according to the individual recurrence and progression profile.':r==='High risk'?'Discuss full-dose BCG induction and maintenance for 1–3 years, and the option of radical cystectomy.':'Discuss early radical cystectomy; BCG-based preservation may be considered when surgery is unsuitable or declined.';
  return mk(r+' NMIBC',stage,'Stage, grade, CIS, tumour burden, age and adverse pathology integrated. '+(x.primary==='No'?'Recurrent disease: progression estimates from primary cohorts do not directly apply. ':''), (repeat?'Repeat TURBT is indicated for the documented resection/staging features; usual timing is 2–6 weeks. ':'')+details+' '+NM_DETAIL[r][0],opts,'Reassess recurrence histology and depth; after BCG, use the recurrence assessment with actual doses and dates. Muscle invasion changes the treatment pathway.',NM_DETAIL[r][1]);
 }
 if(k==='renal'){
  if(x.m==='M1'||x.phase==='Metastatic disease before systemic therapy'){
   if(x.m!=='M1')return stop('Metastatic systemic treatment setting requires documented M1 disease.');
   const p=prognosis('renal',{cohort:x.cohort,units:x.units,...Object.fromEntries(models.renal.fields.map(([id])=>[id,x['p_'+id]]))});
   if(p.error)return stop(p.error);
   return mk(p.group+' metastatic RCC risk',stage,p.reason,BOOK.renal.branches[3][3]+' Histological subtype and prior therapy are essential before choosing a regimen.',[O('Systemic therapy',null,'Regimen-specific safety monitoring and serial imaging; do not use postoperative surveillance intervals.')],BOOK.renal.branches[3][4]);
  }
  if(x.phase==='After curative nephrectomy'){
   if(x.m!=='M0'||!has(x,['hist','grade','margin']))return stop('Confirm histology, grade and margin after curative surgery.');
   let r;
   if(x.hist==='Clear-cell RCC'){r=renalRec({scope:x.modelok,t:x.t.startsWith('T2')?'T2':x.t.startsWith('T3')?'T3':x.t,n:x.n,g:x.grade,size:x.size,nec:x.nec});if(!r)return stop('Verify eligible original postoperative model inputs, diameter and necrosis.');}
   else {if(x.n==='N1'||x.t.startsWith('T2')||x.t.startsWith('T3')||x.t==='T4')r={group:'High'};else if(['3','4'].includes(x.grade))r={group:'Intermediate'};else if(['1','2'].includes(x.grade))r={group:'Low'};else return stop('Complete pathology; unusual non-clear-cell subtypes need specialist risk review.');}
   return mk(r.group+' postoperative RCC recurrence risk',stage,'Postoperative histology, extent and grade'+(r.score!==undefined?' · risk score '+r.score:' · stage/grade surveillance profile'), 'Review margin, renal function and adjuvant treatment suitability. For clear-cell RCC with trial-defined increased recurrence risk, discuss adjuvant pembrolizumab when appropriate; the surveillance risk group alone does not establish eligibility.',[O('Surveillance after curative surgery',r.group+' recurrence risk after curative surgery')],'Suspected recurrence requires imaging and multidisciplinary assessment of local or systemic salvage.', 'Positive margins, symptoms and renal impairment may modify surveillance.');
  }
  if(x.n==='N1'||x.t.startsWith('T3')||x.t==='T4')return mk('Locally advanced nonmetastatic RCC',stage,'Extension or regional nodes requires specialist staging and resectability review.',BOOK.renal.branches[2][3],[O('Surgical treatment under MDT',null,'Enter postoperative pathology to calculate surveillance risk.')],BOOK.renal.branches[2][4]);
  if(!finite(x.size)||+x.size<=0||!finite(x.egfr)||!yn(x.solitary)||!yn(x.partial))return stop('Enter diameter, renal function, solitary kidney status and partial nephrectomy feasibility.');
  const sizeT=+x.size<=4?'T1a':+x.size<=7?'T1b':+x.size<=10?'T2a':'T2b';if(x.t!==sizeT)return stop('Diameter and kidney-confined T category disagree.');
  return mk('Localised RCC · '+x.t,stage,'Kidney-confined tumour; eGFR '+x.egfr+'; partial nephrectomy feasibility '+x.partial+'.', x.t.startsWith('T1')?'Prioritise nephron-sparing assessment for T1 disease where feasible. Discuss radical nephrectomy if partial resection is unsuitable. Selected small masses may be managed by active surveillance or ablation; review biopsy, competing risk and suitability.':BOOK.renal.branches[1][3],[O('Partial nephrectomy',null,'Enter final pathology after treatment to determine recurrence-risk surveillance.'),O('Radical nephrectomy',null,'Enter final pathology after treatment to determine recurrence-risk surveillance.'),...(x.t==='T1a'?[O('Active surveillance / ablation',null,'Needs a separate imaging protocol and, for ablation, pathology and response assessment.')]:[])], 'New growth, residual enhancement or recurrence requires reassessment of resectability and metastatic extent.');
 }
 if(k==='prostate'){
  if(!finite(x.psa))return stop('Enter the relevant PSA measurement.');
  if(x.phase==='After radical prostatectomy'||x.phase==='After definitive radiotherapy'){
   let reason='Review serial PSA measurements and pathology; a single PSA value does not establish all recurrence definitions.';
   if(x.phase==='After definitive radiotherapy'){if(!finite(x.nadir)||+x.psa<+x.nadir)return stop('Enter valid PSA nadir and current PSA.');reason=phoenix('Yes',x.nadir,x.psa).text==='Phoenix threshold reached at this assessment.'?'Current PSA reaches nadir + 2 ng/mL (Phoenix threshold).':'Phoenix threshold not reached; assess trend and symptoms.';}
   return mk('Post-definitive-treatment assessment',stage,reason,BOOK.prostate.branches[3][3],[O('Routine surveillance only if no evidence of recurrence','After radical prostatectomy or curative radiotherapy'),O('Suspected / established recurrence',null,'Review PSA kinetics, pathology and appropriate imaging before deciding salvage treatment.')],BOOK.prostate.branches[3][2]);
  }
  if(x.phase==='Progression on androgen deprivation'){
   if(!finite(x.testosterone)||!yn(x.progression))return stop('Enter testosterone and documented progression status.');
   if(+x.testosterone>=50||x.progression!=='Yes')return stop('Castration resistance not established. Verify castrate testosterone and formal progression criteria.');
   return mk(x.m==='M0'?'Nonmetastatic CRPC assessment':'Metastatic CRPC assessment',stage,'Castrate testosterone and reported progression. Verify formal PSA/imaging criteria.',BOOK.prostate.branches[5][3],[O('Continued ADT with specialist-directed therapy',null,'Treatment-specific safety and disease monitoring.')],BOOK.prostate.branches[5][4]);
  }
  if(!has(x,['gg','le'])||!['1','2','3','4','5'].includes(x.gg))return stop('Enter biopsy Grade Group and clinical life expectancy assessment.');
  const p=pcRisk(x.t.slice(0,2),x.n,x.m==='M0'?'M0':'M1',x.gg,x.psa);if(!p)return stop('Complete valid risk fields.');
  const branch=BOOK.prostate.branches[p[1]];
  const low=p[0]==='Low risk',fav=p[0]==='Favourable intermediate risk',localized=p[1]===0||p[1]===1;
  let opts=localized?[O('Radical prostatectomy','After radical prostatectomy or curative radiotherapy'),O('Definitive radiotherapy','After radical prostatectomy or curative radiotherapy')]:p[1]===4?[O('ADT-based systemic therapy',null,'Metastatic response and treatment toxicity monitoring.')]:[O('Radiotherapy with systemic hormonal treatment',null,'Combined treatment monitoring and subsequent local-treatment follow-up.')];
  if(low||fav&&x.gg==='2'&&x.adverse==='No'&&x.lowvolume==='Yes')opts.unshift(O('Active surveillance',null,'Serial PSA, MRI and repeat biopsy according to eligibility and the active surveillance protocol.'));
  if(x.le==='10 years or less'&&localized)opts.unshift(O('Watchful waiting',null,'Symptom-directed review, distinct from active surveillance.'));
  return mk(p[0],stage,'Clinical extent, PSA '+x.psa+' ng/mL, Grade Group '+x.gg+' and life expectancy '+x.le+'.',branch[3]+(localized&&x.le==='10 years or less'?' Limited life expectancy changes the balance toward symptom-directed management.':'')+(fav?' Selected Grade Group 2 cases require low tumour burden and absence of adverse histology before surveillance consideration.':''),opts,branch[4]);
 }
 if(!has(x,['hist','lvi'])||!yn(x.lvi))return stop('Enter confirmed germ-cell histology and LVI status.');
 if(x.hist==='Pure seminoma'&&+x.afp>+x.afpu)return stop('Elevated AFP is discordant with pure seminoma; reconcile before assigning a pathway.');
 if(x.phase==='After curative chemotherapy'||x.phase==='Relapse after cisplatin chemotherapy')return mk('Post-chemotherapy response assessment',stage,'Residual mass, marker trend and original prognosis determine follow-up.', 'Confirm remission versus residual disease. Residual nonseminoma and seminoma require distinct assessment; do not assume residual masses have identical significance.',[O('Specialist post-chemotherapy surveillance',null,'Requires original prognostic group, response status and treatment-specific schedule.')], 'Rising markers or progressive lesions require salvage evaluation.');
 if(x.n==='N0'&&x.m==='M0'&&sc==='S0'&&x.t!=='Tis'&&x.t!=='TX'){
  const semi=x.hist==='Pure seminoma',high=x.lvi==='Yes';
  return mk(semi?'Clinical stage I seminoma':'Clinical stage I nonseminoma · '+(high?'LVI present (higher relapse risk)':'LVI absent (lower relapse risk)'),stage,'No regional or distant disease; markers normalised; confirmed histology and LVI.',semi?'Surveillance is preferred when feasible. Discuss adjuvant carboplatin when surveillance is unsuitable or declined; radiotherapy is reserved for selected circumstances.':high?'Discuss one cycle of adjuvant BEP or surveillance after counselling regarding higher relapse risk. Selected patients may require specialised nerve-sparing RPLND.':'Surveillance is preferred if adherence is feasible; discuss one cycle of BEP or selected RPLND when appropriate.',semi?[O('Surveillance','Stage I seminoma: surveillance or adjuvant treatment'),O('Adjuvant carboplatin','Stage I seminoma: surveillance or adjuvant treatment')]:[O('Surveillance',high?null:'Stage I nonseminoma: surveillance without LVI',high?'Higher-risk surveillance needs an LVI-specific schedule.':''),O('Adjuvant BEP × 1',null,'Use post-adjuvant surveillance, not the untreated surveillance schedule.'),O('Selected RPLND',null,'Specialist postoperative follow-up.')],'Relapse requires repeat markers, imaging and risk-adapted salvage assessment.');
 }
 if(x.n==='N0'&&x.m==='M0'&&sc!=='S0')return mk('Persistent marker elevation — possible stage IS',stage,'Marker kinetics must establish tumour-related persistence after expected decline.',BOOK.testis.branches[2][3],[O('Specialist staging and systemic treatment assessment',null,'Serial markers and staging imaging.')],BOOK.testis.branches[2][4]);
 if(x.t==='Tis'||x.t==='TX')return stop('Primary pathology is incomplete or outside this treatment engine.');
 if(x.m==='M0'&&sc==='S0'&&x.n!=='N0')return mk('Clinical stage II marker-negative '+(x.hist==='Pure seminoma'?'seminoma':'nonseminoma'),stage,'Regional nodes with normal markers.',BOOK.testis.branches[3][3],[O('Specialist stage II management',null,'Surveillance follows confirmed treatment and response.')],BOOK.testis.branches[3][4]);
 if(x.phase!=='Before first-line metastatic chemotherapy')return stop('For systemic prognosis select the prechemotherapy setting and enter appropriately timed markers.');
 const ig=prognosis('testis',{cohort:'Yes',units:'Yes',hist:x.hist,site:x.site,vis:x.vis,afp:x.afp,afpu:x.afpu,hcg:x.hcg,hcgUnit:'IU/L',ldh:x.ldh,ldhu:x.ldhu});
 if(ig.error)return stop(ig.error);
 return mk(ig.group+' prognosis metastatic germ-cell tumour',stage,ig.reason,ig.group==='Good'?'Discuss BEP × 3; EP × 4 is an alternative when bleomycin is contraindicated.':'Discuss BEP × 4; VIP × 4 is an alternative in selected patients with bleomycin contraindication. Confirm organ function and specialist regimen eligibility.',[O('Cisplatin-based systemic therapy',null,'Serial tumour markers, imaging and regimen safety monitoring; choose post-treatment follow-up after response is established.')],BOOK.testis.branches[4][4]);
}

const FU_MIBC='https://uroweb.org/guidelines/muscle-invasive-and-metastatic-bladder-cancer/chapter/followup';
const FU_GCT='https://uroweb.org/guidelines/testicular-cancer/chapter/followup-after-curative-therapy';
FU.bladder['After radical cystectomy']={scope:'After curative radical cystectomy, without known active recurrence. Expert-opinion framework, adjusted for pathology and competing risks.',tests:[['CT chest/abdomen/pelvis',[6,12,18,24,30,36,48,60,72,84,96,108,120]]],later:'Continue annual imaging as appropriate beyond this display. Upper-tract surveillance is especially important for CIS, multifocal disease or positive ureteric margins. Assess renal function, electrolytes, diversion-related complications and annual vitamin B12 if bowel was used.',url:FU_MIBC};
FU.bladder['After trimodality therapy']={scope:'Following complete response to trimodality bladder preservation.',tests:[['Cystoscopy',[3,6,9,12,15,18,21,24,30,36,42,48,54,60,72,84,96,108,120]]],later:'Continue annual cystoscopy thereafter. Cytology and chest, abdominal and pelvic imaging every 6–12 months for the first 3–5 years, with exact dates individualised. Review bladder function and radiation toxicity. Muscle-invasive relapse requires salvage cystectomy assessment.',url:FU_MIBC};
FU.prostate['Active surveillance protocol']={scope:'Confirmed eligible prostate cancer on structured curative-intent monitoring.',tests:[['PSA',[6,12,18,24,30,36,42,48,54,60]],['Clinical review / DRE',[12,24,36,48,60]]],later:'Repeat biopsy generally every 2–3 years; individualise based on MRI, PSA density and biopsy history. Assess a rising PSA, especially rapid doubling, with MRI/biopsy. Continue monitoring beyond this display while curative treatment remains appropriate.',url:'https://uroweb.org/guidelines/prostate-cancer/chapter/treatment'};
FU.testis['Stage I nonseminoma: surveillance with LVI']={scope:'Stage I NSGCT with lymphovascular invasion on surveillance; normalised markers and no radiographic disease. Displayed months distribute usual visit counts.',tests:[['Clinical review + tumour markers',[3,6,9,12,15,18,21,24,30,36,48,60]],['Chest X-ray',[6,12,18,24,36,60]],['Abdominopelvic CT or MRI',[6,12,18,24,36,60]]],later:'Six marker visits during year one are an alternative supported by a minority of the consensus group; additional imaging at 18 months is favoured by most. Scans at 36 and 60 months are consensus-dependent. Survivorship review after year five.',url:FU_GCT};
FU.testis['After adjuvant treatment or good/intermediate prognosis complete remission']={scope:'After adjuvant therapy or remission following curative chemotherapy for good/intermediate prognosis disease. Excludes poor prognosis and non-remission; displayed dates illustrate visit frequencies.',tests:[['Clinical review + tumour markers',[3,6,9,12,15,18,21,24,30,36,48,60]],['Chest X-ray',[12,24,36,60]],['Abdominopelvic CT or MRI',[12,24,36,60]]],later:'First-year chest radiography and abdominopelvic imaging may be performed once or twice. If pulmonary metastases were present initially, arrange thoracic CT alongside relevant abdominal imaging. Specialist follow-up is required for residual teratoma, poor prognosis or incomplete response.',url:FU_GCT};
FU.testis['Stage I seminoma: surveillance or adjuvant treatment'].tests[0][1]=[6,12,18,24,30,36,60];
FU.testis['Stage I seminoma: surveillance or adjuvant treatment'].later='One marker/clinical assessment during years 4–5 (month 60 is an illustrative placement). After five years use a survivorship plan; new symptoms override routine timing.';
FU.renal['Low recurrence risk after curative surgery'].later='If continuing oncological imaging beyond three years, the reference proposes a two-year interval; consider stopping based on competing risks and patient preference. Functional review may continue independently.';
const NEW_FIELDS={
bladder:[F('urohist','Urothelial histology confirmed',YES),F('hydroneph','Tumour-related hydronephrosis',YES),F('immunofit','Checkpoint inhibitor suitability established',YES),F('priorchemo','Previous systemic therapy',['None','Platinum','Immunotherapy','Antibody-drug conjugate','Multiple / other','Unknown']),F('infection','UTI, visible haematuria or traumatic catheterisation',YES),F('perforation','Suspected perforation or bleeding requiring irrigation',YES),F('bcgheal','At least two weeks since TURBT and bladder healed',YES),F('returb','Repeat TURBT status',['Not performed','Completed — NMIBC confirmed','Completed — upstaged / changed pathology','Not indicated'])],
renal:[F('hereditary','Bilateral/multifocal tumours or relevant family history',YES),F('sarcomatoid','Sarcomatoid differentiation',YES),F('immunofit','Checkpoint inhibitor suitability established',YES),F('priorrenal','Previous systemic therapy',['None','VEGF-targeted','Checkpoint inhibitor','Multiple / other','Unknown'])],
prostate:[F('dre','DRE-based clinical T and conventional N/M confirmed',YES),F('pattern4','Pattern 4 (%)'),F('positivecores','Positive systematic biopsy cores'),F('coreextent','Maximum tumour involvement per core (%)'),F('mrireview','MRI and biopsy extent reviewed',YES),F('formalprogression','Formal progression criteria met',YES),F('priorpca','Previous androgen pathway / taxane exposure',['None','ARPI','Taxane','Both','Unknown']),F('psatrend','Confirmed rising serial PSA',YES)],
testis:[F('response','Treatment response',['Complete remission','Residual disease','Progression','Unknown']),F('originalrisk','Pretreatment prognostic group',['Good','Intermediate','Poor','Adjuvant therapy','Unknown']),F('teratoma','Teratoma in resected residual disease',YES),F('lung','Pulmonary metastases at diagnosis',YES),F('bleofit','Bleomycin suitability established',YES),F('nodes','Regional node interpretation',['Equivocal nodes below 2 cm','Unequivocal nodal metastases','Not established'])]
};
function addedFields(k,phase,t,n,m){if(k==='utuc')return [];const a=NEW_FIELDS[k];if(k==='bladder'){if(phase==='After radical cystectomy')return a.filter(f=>f.id==='priorchemo');if((m&&m!=='M0')||(n&&n!=='N0')||(t&&!['Ta','Tis','T1'].includes(t)))return a.filter(f=>['urohist','hydroneph','immunofit','priorchemo'].includes(f.id));return a.filter(f=>['urohist','infection','perforation','bcgheal','immunofit','returb'].includes(f.id))}
if(k==='renal'){if(phase==='After curative nephrectomy')return a.filter(f=>['sarcomatoid','immunofit'].includes(f.id));if(m==='M1'||phase==='Metastatic disease before systemic therapy')return a.filter(f=>['priorrenal','immunofit'].includes(f.id));return a.filter(f=>f.id==='hereditary')}
if(k==='prostate'){if(phase==='New diagnosis, untreated')return a.filter(f=>['dre','pattern4','positivecores','coreextent','mrireview'].includes(f.id));if(phase==='Progression on androgen deprivation')return a.filter(f=>['formalprogression','priorpca'].includes(f.id));return a.filter(f=>f.id==='psatrend')}
return phase==='After curative chemotherapy'?a.filter(f=>!['bleofit','nodes'].includes(f.id)):a.filter(f=>f.id==='bleofit'||(f.id==='nodes'&&m==='M0'&&n&&n!=='N0'))}

function refineSystemic(k,x,r){
 const m1=x.m!=='M0';
 if(k==='bladder'&&m1&&x.phase!=='After radical cystectomy'){
  if(!has(x,['priorchemo'])){r.treatment+=' Prior systemic exposure is missing; no line-specific regimen can be selected.';return}
  if(x.priorchemo==='None'){
   r.treatment+=' For treatment-naive advanced urothelial carcinoma, enfortumab vedotin plus pembrolizumab is a leading combination when eligible. If this combination is unavailable or unsuitable, platinum plus gemcitabine followed by avelumab maintenance in nonprogressing patients is an alternative pathway. Confirm eligibility for each component.';
   r.options=[O('Enfortumab vedotin plus pembrolizumab',null,'Regimen-specific safety and imaging response assessments.'),O('Platinum-based chemotherapy',null,'Review response before considering avelumab maintenance.')];
  }else {r.treatment+=' Subsequent therapy depends on prior exposure, response, actionable FGFR alterations, organ function and access; do not apply the first-line pathway automatically.';}
 }
 if(k==='renal'&&m1){
  if(x.hist!=='Clear-cell RCC'){r.treatment+=' Histology is non-clear-cell or uncertain; do not apply the clear-cell combination pathway.';return}
  if(x.priorrenal==='None'&&x.immunofit==='Yes'){
   const poor=r.group.startsWith('Intermediate')||r.group.startsWith('Poor');
   r.treatment+=' For treatment-naive clear-cell disease, discuss pembrolizumab plus axitinib, nivolumab plus cabozantinib, or lenvatinib plus pembrolizumab. '+(poor?'Nivolumab plus ipilimumab is also a standard option for this prognostic group.':'Dual checkpoint blockade may be considered with an individualised discussion of the evidence.');
   r.options=[O('Pembrolizumab plus axitinib'),O('Nivolumab plus cabozantinib'),O('Lenvatinib plus pembrolizumab'),O('Nivolumab plus ipilimumab',null,'Specialist regimen-specific response and immune toxicity monitoring.')];
  }else if(x.priorrenal==='None'&&x.immunofit==='No'){r.treatment+=' If checkpoint inhibition is unsuitable, discuss VEGF-targeted monotherapy.';r.options=[O('Sunitinib'),O('Pazopanib')];if(/^(Intermediate|Poor)/i.test(r.group))r.options.push(O('Cabozantinib'));}
  else if(x.priorrenal!=='None'){r.treatment+=' After immune-based treatment, assess an appropriate VEGF-directed agent and prior resistance rather than automatic checkpoint-inhibitor rechallenge.';}
 }
 if(k==='prostate'){
  if(x.phase==='New diagnosis, untreated'&&m1){r.treatment+=' Establish metastatic burden, symptoms and fitness. Discuss ADT plus androgen receptor pathway inhibition. Selected chemotherapy-fit patients may be candidates for triplet treatment; consider prostate radiotherapy in selected newly diagnosed low-volume metastatic disease.';}
  if(x.phase==='After radical prostatectomy'&&x.psatrend==='Yes'){r.treatment+=' Confirmed rising PSA after prostatectomy: review early salvage radiotherapy, with additional hormonal treatment in selected patients; do not wait for routine surveillance when salvage assessment is indicated.';r.options=r.options.filter(o=>!o.name.startsWith('Routine surveillance'));}
  if(x.phase==='After definitive radiotherapy'&&finite(x.nadir)&&finite(x.psa)){const q=phoenix('Yes',x.nadir,x.psa);if(q.text==='Phoenix threshold reached at this assessment.'){r.options=r.options.filter(o=>!o.name.startsWith('Routine surveillance'));r.treatment+=' Evaluate relapse site and suitability for biopsy-confirmed local salvage versus systemic management.';}}
 }
 if(k==='testis'&&x.phase==='After curative chemotherapy'){
  if(x.response==='Complete remission'&&serumClass(x.afp,x.hcg,x.ldh,x.afpu,x.hcgu,x.ldhu)!=='S0'){r.group='Discordant response assessment';r.treatment='Reported complete remission conflicts with abnormal current serum markers. Reconcile serial markers, benign explanations and imaging before assigning remission surveillance.';r.options=[O('Specialist response reassessment')];}
  if(x.response==='Residual disease'){r.treatment+=' For seminoma, a residual mass above 3 cm may warrant FDG-PET assessment at least two months after chemotherapy, in context. For NSGCT, a residual mass over 1 cm with normalised or normalising markers generally needs specialist resection assessment.';}
 }
}

function reviewedIntegrate(k,x){if(k==='utuc')return utucIntegrate(x);
 if(k==='bladder'&&x.returb==='Completed — upstaged / changed pathology')return stop('Enter the updated stage and histology before generating treatment.');
 if(k==='prostate'&&x.phase==='New diagnosis, untreated'){x={...x,lowvolume:x.mrireview==='Yes'&&finite(x.positivecores)&&+x.positivecores<=3&&finite(x.coreextent)&&+x.coreextent<=50?'Yes':'Unknown'};}
 if(!['0','1','2','3','4'].includes(x.ecog))return stop('Document ECOG performance status.');
 if(k==='bladder'&&x.phase!=='After radical cystectomy'&&x.urohist!=='Yes')return stop('Confirm urothelial histology. Non-urothelial tumours require separate disease-specific assessment.');
 if(k==='bladder'&&['Ta','Tis'].includes(x.t)&&x.n!=='N0'&&x.m==='M0')return stop('Discordant superficial primary and regional nodal disease: reassess staging before assigning a treatment pathway.');
 if(k==='renal'&&x.phase==='After curative nephrectomy'&&x.hist!=='Clear-cell RCC')return stop('A subtype-appropriate postoperative risk model is required for non-clear-cell RCC. Automatic calculation for this group is not yet validated here.');
 if(k==='prostate'&&x.phase==='New diagnosis, untreated'&&x.dre!=='Yes')return stop('Verify DRE-based clinical stage and conventional N/M status. MRI or PSMA findings are documented separately.');
 if(k==='prostate'&&x.phase==='Progression on androgen deprivation'&&x.formalprogression!=='Yes')return stop('Confirm formal progression criteria before assigning castration resistance.');
 if(k==='testis'&&x.phase==='After curative chemotherapy'&&!has(x,['response','originalrisk','teratoma','lung']))return stop('Complete treatment response, original prognosis and residual pathology history.');
 const r=integrate(k,x);if(r.error)return r;
 if(k==='bladder'){
  if(x.phase==='After radical cystectomy'&&x.m==='M0')r.options=[O('Post-cystectomy surveillance','After radical cystectomy')];
  else if(r.group==='Nonmetastatic muscle-invasive bladder cancer'){
   r.treatment+=' In operable disease, assess the 2026 perioperative cisplatin/gemcitabine and durvalumab option when cisplatin and immunotherapy suitability are confirmed. Enfortumab vedotin plus pembrolizumab is a separate perioperative option in selected cisplatin-ineligible patients; confirm applicability and local approval.';
   if(x.fit!=='Yes')r.treatment+=' Surgical fitness has not been established.';
   if(x.hydroneph==='Yes')r.treatment+=' Hydronephrosis affects suitability for bladder preservation.';
   r.options=r.options.map(o=>o.name==='Radical cystectomy'?O(o.name,'After radical cystectomy'):o.name==='Trimodality bladder preservation'?O(o.name,'After trimodality therapy'):o);
  }
  if(r.group.includes('NMIBC')){
   if(x.perforation!=='No')r.treatment+=' Immediate intravesical chemotherapy safety has not been established; exclude perforation and significant bleeding.';
   if(x.infection!=='No'||x.bcgheal!=='Yes')r.treatment+=' BCG safety has not been established: verify absence of infection, visible haematuria, traumatic catheterisation and inadequate healing.';
   if(r.group.startsWith('High')||r.group.startsWith('Very high'))r.treatment+=' Selected BCG-naive patients may also warrant discussion of sasanlimab or durvalumab added to maintenance BCG, considering immune toxicity, evidence and availability.';
  }
  r.options=r.options.map(o=>o.name==='Radical cystectomy'?O(o.name,'After radical cystectomy'):o);
 }
 if(k==='renal'&&x.phase==='Before treatment'&&(x.hereditary==='Yes'||+x.age<=46))r.extra+=' Consider hereditary RCC assessment and genetic counselling.';
 if(k==='renal'&&x.phase==='Before treatment'&&x.partial==='No')r.options=r.options.filter(o=>o.name!=='Partial nephrectomy');
 if(k==='prostate'&&x.phase==='New diagnosis, untreated'){
  const confirmed=x.adverse==='No'&&x.mrireview==='Yes'&&x.le==='More than 10 years';
  const selected=r.group==='Favourable intermediate risk'&&x.gg==='2'&&finite(x.psa)&&+x.psa<10&&finite(x.pattern4)&&+x.pattern4<10&&finite(x.positivecores)&&+x.positivecores<=3&&finite(x.coreextent)&&+x.coreextent<=50&&x.lowvolume==='Yes'&&['T1a','T1b','T1c','T2a'].includes(x.t);
  r.options=r.options.filter(o=>o.name!=='Active surveillance'||confirmed&&(r.group==='Low risk'||selected)).map(o=>o.name==='Active surveillance'?O(o.name,'Active surveillance protocol'):o);
  if(!confirmed)r.treatment+=' Active surveillance eligibility requires confirmed suitable histology, MRI/biopsy extent and life expectancy.';
  if(x.le==='10 years or less'&&(r.group==='Low risk'||r.group==='Favourable intermediate risk'))r.options=r.options.filter(o=>!['Radical prostatectomy','Definitive radiotherapy','Active surveillance'].includes(o.name));
 }
 if(k==='testis'){
  if(r.group.startsWith('Clinical stage I nonseminoma'))r.options=r.options.map(o=>o.name==='Surveillance'&&x.lvi==='Yes'?O(o.name,'Stage I nonseminoma: surveillance with LVI'):o.name==='Adjuvant BEP × 1'?O(o.name,'After adjuvant treatment or good/intermediate prognosis complete remission'):o);
  if(x.phase==='After curative chemotherapy'){
   if(x.response==='Complete remission'&&['Good','Intermediate','Adjuvant therapy'].includes(x.originalrisk)&&x.teratoma==='No'){r.group='Complete remission after curative treatment';r.options=[O('Post-treatment surveillance','After adjuvant treatment or good/intermediate prognosis complete remission',x.lung==='Yes'?'Pulmonary metastases at diagnosis: individualise additional thoracic CT.':'')]}
   else {r.treatment+=' Specialist residual-disease or poor-prognosis surveillance is required; do not use a standard complete-remission calendar.';r.options=[O('Specialist post-chemotherapy assessment',null,'Individualised by response, residual pathology and original prognosis.')]}
  }
  if(x.phase==='Before first-line metastatic chemotherapy'&&x.bleofit!=='Yes')r.treatment+=' Bleomycin suitability has not been confirmed; review appropriate alternatives with the treating oncology team before choosing BEP.';
 }
 refineSystemic(k,x,r);const advancedResult=complexPath(k,x,r);if(advancedResult.error)return advancedResult;if(!r.options.length)r.options=[O('Specialist assessment',null,'No routine management schedule can be assigned from these findings.')];return finalAudit(k,x,r);
}


const ADV_REF={p:'https://uroweb.org/guidelines/prostate-cancer/chapter/treatment',r:'https://uroweb.org/guidelines/renal-cell-carcinoma/chapter/disease-management',t:'https://uroweb.org/guidelines/testicular-cancer/chapter/disease-management',b:'https://uroweb.org/guidelines/non-muscle-invasive-bladder-cancer/chapter/disease-management'};
function doublingTime(data){
 const v=data.map(([d,p])=>[Date.parse(d),Number(p)]).sort((a,b)=>a[0]-b[0]);
 if(v.length<3||v.some(([d,p])=>!Number.isFinite(d)||!Number.isFinite(p)||p<=0)||v.some((a,i)=>i&&a[0]-v[i-1][0]<28*86400000)||v[v.length-1][0]-v[0][0]>366*86400000)return null;
 const t=v.map(([d])=>(d-v[0][0])/86400000/30.4375), y=v.map(([,p])=>Math.log(p)),mt=t.reduce((a,b)=>a+b)/t.length,my=y.reduce((a,b)=>a+b)/y.length;
 const slope=t.reduce((a,b,i)=>a+(b-mt)*(y[i]-my),0)/t.reduce((a,b)=>a+(b-mt)**2,0);
 return slope>0?Math.log(2)/slope:Infinity;
}
function recurrenceRisk(phase,gg,dt,interval){
 if(!['1','2','3','4','5'].includes(String(gg)))return null;
 if(Number(gg)>=4)return 'High risk';
 if(phase==='After radical prostatectomy'&&finite(dt)&&Number(dt)>0)return Number(dt)<=12?'High risk':'Low risk';
 if(phase==='After definitive radiotherapy'&&finite(interval))return Number(interval)<=18?'High risk':'Low risk';
 return null;
}
const advancedFields={
prostate:[F('bcrgrade','Original pathological (RP) or biopsy (RT) grade group',['1','2','3','4','5','Unknown']),F('psadt','PSA doubling time (months; from ≥3 dated values)'),F('bcrinterval','Months from radiotherapy to biochemical failure'),F('salvagefit','Local salvage candidacy',['Potentially suitable after specialist review','Unsuitable','Not assessed']),F('previousrt','Previous postoperative radiotherapy',['Not received','Received','Unknown']),F('psmastore','PSMA imaging findings',['No detectable disease','Local / prostate bed disease','Regional nodes','Distant disease','Not performed']),F('priorarpi','Previous androgen receptor pathway inhibitor',['None','Abiraterone','Enzalutamide','Apalutamide','Darolutamide','Other / multiple','Unknown']),F('taxane','Previous taxane',['None','Docetaxel','Cabazitaxel','Both','Unknown']),F('hr','Tumour / germline genomic testing',['BRCA1/2 alteration','Other HRR alteration','No actionable HRR alteration','Not tested']),F('visceral','Metastatic distribution',['Bone only','Nodal / soft tissue','Visceral involvement','Unknown'])],
renal:[F('subtype','Confirmed renal histological subtype',['Papillary RCC','Chromophobe RCC','Unclassified RCC','Collecting duct / medullary carcinoma','Other rare subtype','Not established']),F('prioradjuvant','Adjuvant pembrolizumab history',['None','Relapse during or within 6 months of treatment','Relapse more than 6 months after treatment','Unknown'])],
testis:[F('relapsetime','Interval after completion of first-line chemotherapy',['During treatment / refractory','Within 2 years','More than 2 years','Unknown']),F('priorregimen','Previous systemic treatment',['Cisplatin-based first line','Previous salvage treatment','High-dose chemotherapy','Unknown']),F('resectability','Residual or recurrent disease resectability',['Potentially completely resectable','Not completely resectable','Not assessed']),F('residcm','Largest residual lesion (cm)')],
bladder:[F('bcgexposed','Failure pattern after expert review',['BCG-unresponsive high-grade disease','Delayed high-grade relapse outside unresponsive window','Low-grade recurrence','BCG intolerance / incomplete therapy','Not established']),F('fgfr','FGFR alteration assessment',['Susceptible FGFR3 alteration documented','No susceptible alteration','Not tested'])]
};
function moreAdvanced(k,phase,t,n,m,hist){if(k==='utuc')return [];
 const a=advancedFields[k];
 if(k==='prostate'){if(phase==='Progression on androgen deprivation')return a.filter(f=>['psadt','priorarpi','taxane','hr','visceral','psmastore'].includes(f.id));if(phase==='After radical prostatectomy'||phase==='After definitive radiotherapy')return a.filter(f=>['bcrgrade','psadt','salvagefit','psmastore',phase==='After definitive radiotherapy'?'bcrinterval':'previousrt'].includes(f.id));return []}
 if(k==='renal')return a.filter(f=>f.id==='subtype'?hist==='Non-clear-cell RCC':m==='M1');
 if(k==='testis')return phase==='After curative chemotherapy'||phase==='Relapse after cisplatin chemotherapy'?a:[];
 return phase==='Recurrence after BCG'?a.filter(f=>f.id==='bcgexposed'):m&&m!=='M0'?a.filter(f=>f.id==='fgfr'):[];
}
function complexPath(k,x,r){
 const add=(t)=>{r.treatment+=' '+t};
 if(k==='prostate'&&['After radical prostatectomy','After definitive radiotherapy'].includes(x.phase)){
 const rt=x.phase==='After definitive radiotherapy',ph=rt?phoenix('Yes',x.nadir,x.psa):null;
 const recurrence=rt?ph?.text==='Phoenix threshold reached at this assessment.':x.psatrend==='Yes';
 if(recurrence){
 const group=recurrenceRisk(x.phase,x.bcrgrade,x.psadt,x.bcrinterval);
 r.group=(group||'Risk not fully established')+' biochemical recurrence assessment';
 r.options=[O('Early specialist salvage assessment',null,'Do not apply a disease-free surveillance calendar. Obtain serial PSA, assess symptoms and image when findings will change management.')];
 if(group==='Low risk')r.options.unshift(O('Risk-adapted PSA monitoring',null,'Review PSA kinetics and clinical status; reconsider salvage with progression. No fixed disease-free schedule applies.'));
 if(!rt&&x.previousrt==='Not received'&&x.salvagefit==='Potentially suitable after specialist review')r.options.push(O('Salvage radiotherapy',null,'Post-salvage PSA surveillance and treatment-toxicity assessment after completion.'));
 if(rt&&x.salvagefit==='Potentially suitable after specialist review')add('For potentially curative local salvage after radiotherapy, obtain local imaging and histological proof of recurrence; consider specialist salvage surgery or selected re-irradiation approaches.');
 if(x.m==='M0'&&finite(x.psadt)&&+x.psadt>12)add('EAU advises against ADT for M0 recurrence with a doubling time beyond 12 months (strong).');
 if(x.m==='M0'&&finite(x.psadt)&&+x.psadt<=9&&+x.psadt>0&&(rt?+x.psa-+x.nadir>=2:+x.psa>=1))add('Assess EMBARK-like eligibility for enzalutamide combined with ADT after staging and specialist review (strong in the defined population).');
 }
 }
 if(k==='prostate'&&x.phase==='Progression on androgen deprivation'&&x.m==='M0'){
 if(finite(x.psadt)&&+x.psadt>0&&+x.psadt<10){r.group='Nonmetastatic CRPC — high metastatic progression risk';r.options=['Apalutamide plus continued ADT','Darolutamide plus continued ADT','Enzalutamide plus continued ADT'].map(n=>O(n,null,'Review PSA, testosterone, symptoms, adverse effects and repeat staging according to kinetics and clinical findings.'));add('Short PSA doubling time supports AR pathway intensification in conventionally staged M0 CRPC (strong).');}
 else add('An automatic high-risk nmCRPC intensification decision requires a valid short PSA doubling time. Continue castration and reassess imaging and PSA trend.');
 }
 if(k==='prostate'&&x.phase==='Progression on androgen deprivation'&&x.m!=='M0'){
 add('Assess actionable genomic alterations and prior AR pathway/taxane exposure before sequencing. Maintain castration. Docetaxel, cabazitaxel, selected PARP-directed treatments, radioligand therapy and selected bone-targeted radionuclide treatment have distinct eligibility and monitoring requirements.');
 if(x.priorarpi&& !['None','Unknown'].includes(x.priorarpi)&&['Docetaxel','Both'].includes(x.taxane))add('After ARPI and docetaxel exposure, assess cabazitaxel if appropriate; PSMA-targeted radioligand therapy requires suitable PSMA imaging and exclusion of relevant non-avid disease.');
 }
 if(k==='renal'&&x.m==='M1'){
 if(x.hist==='Non-clear-cell RCC'&&x.subtype==='Papillary RCC'&&x.priorrenal==='None'){
 r.group='Metastatic papillary RCC';r.options=[O('Cabozantinib',null,'Review BP, proteinuria, hepatic function and gastrointestinal toxicity, with serial response imaging.')];
 if(x.immunofit==='Yes')r.options.push(O('Lenvatinib plus pembrolizumab'),O('Nivolumab plus cabozantinib'));
 add('Subtype-specific options have weak EAU recommendation strength; cabozantinib has randomised phase II evidence. Immune/TKI combinations are supported by smaller studies. Consider clinical trials.');
 }else if(x.hist==='Non-clear-cell RCC'&&['Chromophobe RCC','Unclassified RCC'].includes(x.subtype)&&x.priorrenal==='None'){
 r.group='Metastatic '+x.subtype;r.options=[O('Sunitinib')];if(x.immunofit==='Yes'){r.options.push(O('Lenvatinib plus pembrolizumab'),O('Nivolumab plus ipilimumab'));if(x.subtype!=='Chromophobe RCC')r.options.push(O('Nivolumab plus cabozantinib'))}add('Evidence is limited and histology-specific (weak recommendations); clinical trial assessment is important. Chromophobe disease was excluded from the supporting nivolumab/cabozantinib study.');
 }else if(x.hist==='Non-clear-cell RCC'&&x.subtype==='Collecting duct / medullary carcinoma'){r.options=[O('Rare renal tumour expert MDT',null,'Review expert pathology, molecular work-up and platinum-based chemotherapy suitability; use a subtype-specific protocol.')];add('These entities must not be treated as routine clear-cell RCC. Platinum-based chemotherapy may be appropriate in this particular setting.');}
 if(x.hist==='Clear-cell RCC'&&x.prioradjuvant==='Relapse during or within 6 months of treatment'){
 r.options=[O('VEGF-directed systemic treatment assessment',null,'Select agent based on prior therapy, organ function and toxicity; serial imaging and safety review.')];add('Avoid checkpoint inhibitor rechallenge during or within six months after adjuvant pembrolizumab (EAU weak recommendation).');
 }
 }
 if(k==='testis'&&x.phase==='Relapse after cisplatin chemotherapy'){
 if(!has(x,['relapsetime','priorregimen','resectability']))return stop('Document prior treatment, relapse interval and resectability.');
 r.group='Relapsed / refractory germ-cell tumour';
 r.treatment='Refer to a high-volume germ-cell centre. Establish current markers, histology, sites, response to initial treatment and salvage prognostic profile. Conventional cisplatin/ifosfamide-based salvage and high-dose treatment with stem-cell support are distinct strategies; selection is specialist-led.';
 r.options=[O('Specialist salvage chemotherapy assessment',null,'Regimen-specific marrow, renal, electrolyte, neurological and infection monitoring; serial tumour markers and imaging.')];
 if(x.priorregimen==='Cisplatin-based first line')add('Conventional salvage options include four cycles of TIP, VIP or selected GIP under experienced oncology supervision with growth-factor support. The available regimens have not been directly compared in a randomised trial.');
 if(x.relapsetime==='More than 2 years'){add('Late relapse warrants histological reassessment; complete surgical resection is particularly important in resectable late-relapsing nonseminoma.');if(x.resectability==='Potentially completely resectable')r.options.unshift(O('Expert complete resection assessment',null,'Follow pathology, markers and imaging in a specialist centre.'));}
 r.recurrence='Reassess response after salvage; residual disease may still contain viable malignancy or teratoma. Do not use routine first-line remission calendars.';
 }
 if(k==='bladder'&&x.phase==='Recurrence after BCG'){
 if(x.bcgexposed==='BCG-unresponsive high-grade disease'&&!r.group.includes('BCG-unresponsive'))add('The documented failure phenotype and computed exposure criteria are discordant; reconcile BCG doses, timing and histology before using an unresponsive pathway.');
 if(x.bcgexposed==='Delayed high-grade relapse outside unresponsive window')add('Selected delayed relapse may permit repeat BCG; distinguish it from truly unresponsive disease and reassess progression risk.');
 if(x.bcgexposed==='BCG intolerance / incomplete therapy')add('Intolerance is not equivalent to adequate-exposure BCG-unresponsive disease. Review alternative intravesical therapy or surgery according to progression risk.');
 }
 if(k==='bladder'&&x.m!=='M0'&&x.fgfr==='Susceptible FGFR3 alteration documented')add('Consider FGFR-directed therapy in an evidence-defined previously treated setting, after reviewing prior systemic exposure and the local indication. Requires phosphate and ophthalmological monitoring.');
 return r;
}


const REGIMENS=[
{match:/^BEP × [34]$/,k:'testis',name:'BEP — five-day metastatic regimen',items:['Bleomycin 30,000 IU on days 1, 8 and 15.','Etoposide 100 mg/m² IV and cisplatin 20 mg/m² IV daily on days 1–5.','Repeat every 21 days; three or four cycles according to confirmed prognostic group.','Verify pulmonary fitness, renal clearance, hearing, hydration, antiemetics and supportive treatment.'],url:'https://www.eviq.org.au/medical-oncology/urogenital/testicular/320-testicular-germ-cell-metastatic-bep-bleomycin'},
{match:/^VIP × 4$/,k:'testis',name:'VIP — metastatic regimen',items:['Etoposide 75 mg/m², ifosfamide 1,200 mg/m² and cisplatin 20 mg/m² IV on each of days 1–5.','Four cycles at 21-day intervals in the applicable first-line metastatic setting.','Mesna uroprotection and growth-factor support are integral; obtain their exact schedule from the complete order set.'],url:'https://www.eviq.org.au/medical-oncology/urogenital/testicular/318-testicular-germ-cell-metastatic-vip-etoposide'},
{match:/adjuvant carboplatin/i,k:'testis',name:'Adjuvant carboplatin — stage I seminoma',items:['One IV cycle targeting AUC 7.','Direct measurement of GFR is preferred when feasible. Verify dose calculation with oncology pharmacy.','Not a replacement for cisplatin-based metastatic therapy.'],url:'https://www.eviq.org.au/medical-oncology/urogenital/testicular/325-testicular-germ-cell-seminoma-adjuvant-carbopl'},
{match:/enfortumab vedotin plus pembrolizumab/i,k:'bladder',name:'Enfortumab vedotin + pembrolizumab — advanced disease',items:['Enfortumab vedotin 1.25 mg/kg IV on days 1 and 8 (initial maximum 125 mg per dose).','Pembrolizumab 200 mg IV on day 1; repeat at 21-day intervals.','This schedule is for advanced disease, not perioperative therapy. Verify indication, duration and toxicity holds in the approved protocol.'],url:'https://www.eviq.org.au/medical-oncology/urogenital/bladder-and-urothelial/4427-bladder-urothelial-locally-advanced-or-metast'}
];
function drugProtocol(o,k,x){return REGIMENS.filter(p=>p.k===k&&p.match.test(o.name)&&(k!=='bladder'||x.m!=='M0')).map(p=>'<details class="deep-card"><summary>Regimen reference · '+escapeHTML(p.name)+'</summary><p class="sub">Adult regimen reference, not a patient-specific prescription. Confirm full order set, organ function, administration, dose modifications and supportive medication.</p><ul>'+p.items.map(t=>'<li>'+explainText(t)+'</li>').join('')+'</ul><a href="'+p.url+'">Full clinician protocol (eviQ)</a></details>').join('')}
function finalAudit(k,x,r){
 if(k==='testis'&&!['After curative chemotherapy','Relapse after cisplatin chemotherapy'].includes(x.phase)){
 const sc=serumClass(x.afp,x.hcg,x.ldh,x.afpu,x.hcgu,x.ldhu);
 if(x.t==='T1'&&x.lvi==='Yes')return stop('pT1 conflicts with reported lymphovascular invasion. Reconcile pathological T category before proceeding.');
 if(x.t==='Tis')return stop('GCNIS is not invasive germ-cell cancer. Review a dedicated GCNIS pathway.');
 if(x.m==='M0'&&x.n!=='N0'&&sc==='S0'){
 if(x.nodes==='Equivocal nodes below 2 cm'){r.group='Equivocal regional nodes with normal markers';r.treatment='Repeat staging at approximately six weeks (six to eight weeks for seminoma); do not start definitive metastatic therapy unless disease is established by progression, biopsy or marker rise.';r.options=[O('Repeat staging and marker assessment',null,'Compare node size, number and tumour markers before definitive treatment.')];return r;}
 if(x.nodes!=='Unequivocal nodal metastases')return stop('Clarify whether nodal metastases are unequivocal.');
 if(x.hist==='Pure seminoma'&&['N1','N2'].includes(x.n)){r.group='Stage II'+(x.n==='N1'?'A':'B')+' seminoma — marker normal';r.treatment='Chemotherapy and radiotherapy are established options in limited regional seminoma. Discuss nodal burden and long-term toxicities; neither has universal superiority.';r.options=[O('BEP × 3',null,'Assess response after systemic therapy, before applying a remission schedule.'),O('EP × 4 if bleomycin unsuitable',null,'Cisplatin/etoposide protocol and response review.'),O('Definitive radiotherapy · '+(x.n==='N1'?'30 Gy':'36 Gy'),null,'Specialist radiotherapy planning and response assessment.')];if(x.bleofit!=='Yes')r.options=r.options.filter(o=>o.name!=='BEP × 3');return r;}
 if(x.hist==='Nonseminoma or mixed'&&x.n==='N1'){r.group='Clinical stage IIA NSGCT — marker negative';r.treatment='Nerve-sparing RPLND by an experienced surgeon in a specialised centre is the guideline-supported initial option. Final nodal pathology determines surveillance or selected adjuvant BEP/EP, maximum two cycles. Discuss relapse and overtreatment risk.';r.options=[O('Specialist nerve-sparing RPLND',null,'Postoperative pathology, markers and imaging determine subsequent care.')];return r;}
 }
 if(r.group.includes('prognosis metastatic germ-cell tumour')){const good=r.group.startsWith('Good');r.options=x.bleofit==='Yes'?[O(good?'BEP × 3':'BEP × 4',null,'Serial markers, each-cycle safety and post-treatment response assessment.')]:x.bleofit==='No'?[O(good?'EP × 4':'VIP × 4',null,'Confirm protocol suitability and supportive care.')]:[O('Confirm bleomycin suitability before regimen selection')];}
 }
 if(k==='bladder'&&r.group.includes('NMIBC')&&x.phase==='Initial / BCG-naive tumour'){
 if(x.complete!=='Yes'||(x.t==='T1'&&x.returb!=='Completed — NMIBC confirmed')||(x.muscle==='No'&&x.t!=='Tis'&&!(x.t==='Ta'&&x.grade==='Low grade')&&x.returb!=='Completed — NMIBC confirmed')){r.treatment='Complete indicated repeat TURBT and review updated pathology before selecting definitive intravesical therapy. '+r.treatment;r.options=[O('Repeat TURBT and updated pathology assessment',null,'Re-evaluate stage, grade and completeness before selecting treatment.')];}
 }
 return r;
}

const drafts={};let patientKey='bladder';

const FINDINGS={
adverse:['Adverse histology / invasion present','No adverse histology / invasion reported'],
dre:['DRE-based cT; conventional N/M staging established','Stage based on MRI/PSMA only or conventional stage not established'],
mrireview:['MRI and biopsy reviewed: low extent / concordant findings','Extensive or discordant disease on MRI or biopsy'],
lowvolume:['Low-volume biopsy disease documented','Higher-volume biopsy disease'],
urohist:['Urothelial carcinoma','Other or mixed non-urothelial histology'],
complete:['All visible tumour resected','Residual tumour / incomplete resection'],
muscle:['Detrusor present in specimen','Detrusor absent from specimen'],
cis:['CIS present','CIS absent'],multi:['Multiple tumours','Single tumour'],primary:['First presentation','Recurrent tumour'],
fit:['Suitable for major surgery after assessment','Unfit for major surgery'],
cisplatin:['Eligible after renal, hearing, neurological and cardiac assessment','Ineligible for cisplatin'],
hydroneph:['Tumour-related hydronephrosis present','No tumour-related hydronephrosis'],
immunofit:['Suitable for checkpoint inhibition after assessment','Contraindication / unsuitable for checkpoint inhibition'],
infection:['Symptomatic infection, visible bleeding or traumatic catheterisation','None of these findings'],
perforation:['Perforation suspected or bleeding requires irrigation','No suspected perforation or significant bleeding'],
bcgheal:['Healed bladder; at least two weeks after resection','Not healed or less than two weeks after resection'],
nec:['Necrosis reported','No necrosis reported'],solitary:['Solitary functioning kidney','Two functioning kidneys'],
partial:['Nephron-sparing resection feasible','Nephron-sparing resection not feasible'],
modelok:['Eligible resected clear-cell M0 pathology; model inputs available','Outside model population or inputs incomplete'],
hereditary:['Bilateral/multifocal disease or relevant family history','Neither finding'],
sarcomatoid:['Sarcomatoid component present','No sarcomatoid component'],
cohort:['Pretreatment metastatic RCC; first-line model applicable','Different treatment setting'],
units:['Values and laboratory limits in matching units','Units / laboratory limits uncertain'],
progression:['Progression documented on serial PSA or imaging','No documented progression'],
formalprogression:['Formal biochemical or radiological progression criteria fulfilled','Criteria not fulfilled'],
psatrend:['Confirmed serial PSA rise','Stable or falling PSA'],
lvi:['Lymphovascular invasion present','Lymphovascular invasion absent'],
markers:['Correctly timed markers and expected kinetics reviewed','Timing or marker kinetics unresolved'],
vis:['Nonpulmonary visceral metastasis present','No nonpulmonary visceral metastasis'],
adherence:['Reliable access and adherence to surveillance','Surveillance adherence not feasible'],
teratoma:['Teratoma in resected residual tumour','No teratoma in resected residual tumour'],
lung:['Pulmonary metastases at diagnosis','No pulmonary metastases at diagnosis'],
bleofit:['Suitable after pulmonary and general assessment','Bleomycin unsuitable'],
first:['First assessment after BCG induction','Later assessment'],recurrent:['Recurrent papillary tumour documented','No recurrent papillary tumour documented'],
standard:['Supported BCG strain and full doses documented','Different or uncertain BCG exposure']
};
const GG_LABELS=['GG 1 — Gleason 3+3=6','GG 2 — Gleason 3+4=7','GG 3 — Gleason 4+3=7','GG 4 — Gleason 8 (4+4, 3+5, 5+3)','GG 5 — Gleason 9–10'];
const HELP={adverse:'In prostate biopsy, look for cribriform architecture or intraductal carcinoma. In bladder pathology, review LVI, adverse subtype or prostatic urethral CIS.',dre:'Clinical T for prostate risk grouping is based on DRE, not MRI. Imaging findings are recorded separately.',mrireview:'Low extent means concordant limited disease on imaging and biopsy; select not available if the reports are missing.',pattern4:'Enter the reported percentage of Gleason pattern 4, not the percentage of the core occupied by cancer.',positivecores:'Enter the count of positive systematic biopsy cores relevant to the Grade Group 2 assessment.',coreextent:'Maximum percentage of an individual systematic core occupied by cancer.',le:'Estimate using age, comorbidity and functional status; do not infer from age alone.',ecog:'0 fully active; 1 restricted strenuous activity; 2 ambulatory and self-caring; 3 limited self-care; 4 completely disabled.',modelok:'Post-nephrectomy recurrence risk needs eligible histology, pathological extent, grade, size and necrosis.',formalprogression:'Castration resistance requires castrate testosterone and defined biochemical or radiological progression.',markers:'Use appropriately timed post-orchiectomy values for S stage and pretreatment values for metastatic prognosis.'};

const DX_URL={bladder:'https://uroweb.org/guidelines/non-muscle-invasive-bladder-cancer/chapter/diagnosis',renal:'https://uroweb.org/guidelines/renal-cell-carcinoma/chapter/diagnostic-evaluation',utuc:'https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma/chapter/diagnosis',prostate:'https://uroweb.org/guidelines/prostate-cancer/chapter/diagnostic-evaluation',testis:'https://uroweb.org/guidelines/testicular-cancer/chapter/diagnostic-evaluation'};
const WORKUP={
bladder:['Cystoscopy / TURBT report and histopathology: size, number, depth, grade, CIS, muscle and resection completeness.','CT urography in selected NMIBC; confirmed MIBC: contrast CT chest, abdomen and pelvis including urographic phases. Local MRI when indicated, ideally before TURBT. Bone/brain imaging only when specifically indicated.','Creatinine/eGFR, CBC, clinical fitness; assess hearing, neuropathy and cardiac status if cisplatin considered. Check infection/healing before intravesical treatment.'],
renal:['Multiphasic contrast CT abdomen and chest; selected incidental cT1a may omit chest CT. MRI for venous thrombus, indeterminate lesions or contrast limitations. No routine bone scan/FDG-PET for primary staging. Targeted imaging if indicated.','Final surgical pathology or core biopsy when indicated (before ablation or systemic treatment without prior pathology). Creatinine/eGFR; split renal function when needed.','Metastatic prognosis: Karnofsky, diagnosis-to-treatment interval, CBC/differential, platelets and corrected calcium, with laboratory reference limits. Consider brain imaging in selected metastatic cases.'],
utuc:['CT urography (MR urography if CT contraindicated), cystoscopy and urinary cytology. Diagnostic ureteroscopy/biopsy when imaging and cytology cannot establish diagnosis or risk.','Chest CT for high-risk tumours. Document grade, CT invasion, size, multifocality, hydronephrosis, renal reserve and prior bladder cancer.','Post-treatment: surgical pathology, margins/nodes, clearance and response imaging; prior drugs, eligibility and molecular tests as relevant.'],
prostate:['DRE for clinical T; serum PSA, prebiopsy MRI and biopsy pathology (ISUP grade, pattern 4, core involvement, adverse histology).','No additional staging imaging for low-risk or favourable intermediate-risk localised disease. Unfavourable intermediate/high-risk or locally advanced: PSMA PET/CT where available, or abdominopelvic imaging and bone scan. Strength differs by risk.','After treatment: serial PSA and dates, original pathology, PSA nadir after RT, testosterone on ADT; imaging if management changes. Review systemic exposure and indicated molecular testing.'],
testis:['Bilateral testicular ultrasound; AFP, beta-hCG, LDH before orchidectomy and repeat afterwards. Orchidectomy pathology for T, histology and LVI.','Contrast CT chest, abdomen and pelvis; abdominal/pelvic MRI if CT contrast unsuitable. Brain MRI for selected high-risk findings (multiple lung metastases, high hCG, poor prognosis or neurological symptoms).','Correctly timed post-orchidectomy markers for S stage and prechemotherapy markers for IGCCCG. Review pulmonary, renal and hearing fitness; response imaging and residual pathology as indicated.']};
const SOURCE={};
function hint(ids,s){for(const id of ids.split(' '))SOURCE[id]=s}
hint('phase age','Clinical history and medical record; establish the actual treatment setting.');
hint('ecog p_kps le adherence uaccept','Clinical assessment, functional status, comorbidity and informed patient discussion; do not infer from age alone.');
hint('grade hist urohist nec adverse cis muscle margin sarcomatoid lvi teratoma subtype recpath ugrade usub umargin bcrgrade gg pattern4 positivecores coreextent','Histopathology report from the appropriate biopsy/resection; use the documented grade, subtype, invasion or margin.');
hint('size multi complete primary returb recurrent','Cystoscopy/TURBT operative findings and pathology; previous reports where relevant.');
hint('fit ufit salvagefit resectability ukss partial','Surgical/MDT assessment of imaging, anatomy, comorbidity, organ function and technical feasibility.');
hint('egfr uegfr','Serum creatinine and laboratory eGFR; assess split renal function when indicated.');
hint('solitary urenal hereditary','Clinical/family history, imaging of both kidneys and renal function; genetics or functional testing if indicated.');
hint('cisplatin uplat','Renal clearance, ECOG, hearing, neuropathy and cardiac assessment; eGFR alone is insufficient.');
hint('immunofit uio uev','Oncology fitness assessment: autoimmune disease, transplant, prior immune toxicity and organ tests; for EV also neuropathy, skin and glucose.');
hint('priorchemo priorrenal priorpca priorarpi taxane priorregimen prioradjuvant uprior previousrt','Prior oncology/operative record: treatment agents, dates, response and toxicity.');
hint('infection perforation bcgheal','Symptoms, urine studies when indicated, operative findings, catheterisation and TURBT date.');
hint('bi br bm first standard bcgexposed','BCG administration dates/doses, formulation and recurrence histopathology.');
hint('modelok cohort units','Verify original model eligibility, timing, pathology and laboratory units/reference limits.');
hint('psa nadir psatrend psadt bcrinterval','Dated serial serum PSA results and relevant treatment dates; use lowest post-RT PSA for nadir.');
hint('testosterone formalprogression progression','Serum testosterone on ADT, serial PSA and comparative imaging when indicated.');
hint('volume','Prostate MRI or TRUS volume.');
hint('dre','Digital rectal examination for cT; record MRI separately; N/M imaging is risk-adapted.');
hint('lowvolume mrireview','Biopsy systematic core count, involvement and prostate MRI extent.');
hint('psmastore','PSMA PET/CT report if clinically indicated.');
hint('hr fgfr ufgfr updl','Validated tumour/germline molecular or PD-L1 assay as appropriate to the field and indication.');
hint('afp afpu hcg hcgu ldh ldhu markers','Dated serum tumour marker results, assay units/upper limits, orchidectomy date and treatment timing.');
hint('site vis lung visceral nodes residcm','Stage/response CT chest, abdomen and pelvis or appropriate MRI; targeted imaging when indicated.');
hint('response uresponse uprogress','Comparative imaging, clinical assessment and treatment response record; for UTUC include second-look URS/pathology if indicated.');
hint('originalrisk','Pretreatment IGCCCG calculation and oncology record.');
hint('bleofit','Pulmonary history/examination, renal function and pulmonary testing as indicated; oncology assessment.');
hint('relapsetime','First-line treatment completion and confirmed relapse dates.');
hint('p_months','Date of first RCC diagnosis and planned first systemic treatment date.');
hint('p_hb p_hbl p_anc p_ancu p_plt p_pltu','CBC with differential and original laboratory reference limits.');
hint('p_ca p_cau','Laboratory-reported corrected calcium and upper reference limit.');
hint('uloc uinv ufocal usize uhydro hydroneph','CT urography (MR urography if contraindicated); URS mapping or ultrasound as appropriate.');
hint('ucyt','Voided urine cytology; selective upper-tract cytology where indicated.');
hint('ubc','Previous cystoscopy, bladder pathology and treatment record.');
hint('urisk','Updated grade, stage, imaging and treatment pathology; verify EAU risk criteria.');
const STAGE_HINT={
bladder:['TURBT pathology (cystectomy pathology after surgery). CT/MRI for extravesical extent.','CT/MRI abdomen and pelvis when staging indicated; nodal pathology after LND.','Confirmed MIBC: CT chest/abdomen/pelvis with urographic phases. NMIBC stage selectively.'],
renal:['Multiphasic CT abdomen; MRI for thrombus or indeterminate extent; final pathology for pT.','Contrast CT/MRI abdomen; nodal pathology if sampled.','Chest/abdominal CT; selected cT1a may omit chest CT. Bone scan not routine; image symptoms or specific findings.'],
utuc:['CTU/MRU plus biopsy where indicated; final resection pathology for pT. TX if uncertain.','CT urography/abdominopelvic imaging; nodal pathology if sampled.','Chest CT for high-risk disease, CTU for abdomen/pelvis; further imaging if indicated.'],
prostate:['DRE-based clinical T; prebiopsy MRI separately; relevant surgical pathology after RP.','Risk-adapted PSMA PET/CT or abdominopelvic imaging; nodal pathology if sampled.','Low/favourable intermediate localised: no additional staging imaging. Unfavourable intermediate/high-risk: PSMA PET/CT or abdominopelvic imaging plus bone scan.'],
testis:['Radical inguinal orchidectomy pathology: local extension and LVI.','Contrast CT abdomen/pelvis or MRI if contrast contraindicated.','Contrast CT chest/abdomen/pelvis; brain MRI in selected high-risk cases.']};
function findingSource(k,id){
 if(['t','n','m'].includes(id))return STAGE_HINT[k][['t','n','m'].indexOf(id)];
 if(id==='size'&&k==='renal')return 'Multiphasic CT/MRI abdomen or final surgical pathology.';
 if(id==='adverse'&&k==='prostate')return 'Biopsy pathology: cribriform or intraductal carcinoma.';
 if(id==='uresponse')return 'Second-look URS/pathology when indicated, operative clearance, CTU and cytology as appropriate.';
 return SOURCE[id]||'Document the actual clinical finding using the relevant report; do not guess.';
}
function sourceHint(id){return '<p class="finding-source"><b>Obtain from:</b> '+escapeHTML(findingSource(current,id))+'</p>'}
function workupHTML(k){return '<details class="workup" open><summary>Investigations needed</summary><p class="sub">Risk- and setting-specific guidance, not a universal order set.</p><ul>'+WORKUP[k].map(t=>'<li>'+escapeHTML(t)+'</li>').join('')+'</ul><a href="'+DX_URL[k]+'" target="_blank" rel="noopener">EAU diagnostic recommendations</a>'+(k==='bladder'?' · <a href="https://uroweb.org/guidelines/muscle-invasive-and-metastatic-bladder-cancer/chapter/diagnostic-evaluation" target="_blank" rel="noopener">MIBC staging</a>':'')+'</details>'}

function field(f){
 if(!f.opts)return '<div class="finding">'+number(f.id,f.label)+sourceHint(f.id)+(HELP[f.id]?'<p class="field-help">'+escapeHTML(HELP[f.id])+'</p>':'')+'</div>';
 const custom=FINDINGS[f.id];let opts=f.opts.map(v=>[v,v]);
 if(custom&&f.opts.includes('Yes'))opts=[['Yes',custom[0]],['No',custom[1]],['Unknown','Not assessed / not available']];
 if(f.id==='gg')opts=f.opts.map(v=>[v,GG_LABELS[Number(v)-1]||'Not reported']);
 if(['t','n','m'].includes(f.id)){const cl=CLASSIFICATION[current],arr=cl[f.id];opts=f.opts.map((v,i)=>[v,f.id==='t'?v+' — '+(cl.defs[i]||''):v==='N0'?'N0 — No regional nodal metastasis':v==='M0'?'M0 — No distant metastases':v==='M1'?'M1 — Distant metastases':v==='N1'&&current==='prostate'?'N1 — Regional nodal metastasis':v]);}
 if(f.id==='ecog')opts=f.opts.map((v,i)=>[v,['0 — Fully active','1 — Restricted strenuous activity','2 — Ambulatory, capable of self-care','3 — Limited self-care','4 — Completely disabled','Not assessed'][i]||v]);
 return '<div class="finding"><label>'+escapeHTML(f.label)+'<select id="'+f.id+'"><option value="">Select finding…</option>'+opts.map(([v,l])=>'<option value="'+escapeHTML(v)+'">'+escapeHTML(l)+'</option>').join('')+'</select></label>'+sourceHint(f.id)+(HELP[f.id]?'<p class="field-help">'+escapeHTML(HELP[f.id])+'</p>':'')+'</div>'
}
const fields=a=>'<div class="fields">'+a.map(field).join('')+'</div>';
const modelFields=k=>models[k].fields.map(([id,l,opts])=>F('p_'+id,l,opts));
const bcgFields=[F('recpath','Recurrence pathology',['Ta HG','T1 HG','CIS ± papillary tumour','Low-grade recurrence','No tumour','Muscle-invasive / nodal / distant disease']),F('bi','Initial induction doses (0–6)'),F('br','Second induction doses (0–6)'),F('bm','Maintenance doses (0–3)'),F('first','First assessment after induction?',YES),F('recurrent','Confirmed recurrent papillary disease?',YES),F('standard','Full doses, supported BCG strain verified?',YES)];
function snapshot(){return Object.fromEntries([...document.querySelectorAll('#patient input,#patient select')].map(e=>[e.id,e.value]))}
function restore(x){for(const [id,v] of Object.entries(x||{}))if($(id))$(id).value=v}
function relevant(k,phase,t,n,m,hist){if(k==='utuc')return utucFields(phase,t,n,m);
 const all=specs[k].extra;
 if(k==='bladder'){if(phase==='After radical cystectomy'||(m&&m!=='M0')||(n&&n!=='N0')||(t&&!['Ta','Tis','T1'].includes(t)))return all.filter(f=>['fit','cisplatin'].includes(f.id));if(phase==='Recurrence after BCG')return bcgFields;return all.filter(f=>!['cisplatin'].includes(f.id))}
 if(k==='renal'){if(m==='M1'||phase==='Metastatic disease before systemic therapy')return [all[0],F('cohort','First-line metastatic model population confirmed?',YES),F('units','Lab units and local reference limits verified?',YES),...modelFields('renal')];if(phase==='After curative nephrectomy')return all.filter(f=>['hist','size','grade','nec','margin','modelok','egfr'].includes(f.id));return all.filter(f=>['hist','size','egfr','solitary','partial'].includes(f.id))}
 if(k==='prostate'){if(phase==='After radical prostatectomy')return all.filter(f=>f.id==='psa');if(phase==='After definitive radiotherapy')return all.filter(f=>['psa','nadir'].includes(f.id));if(phase==='Progression on androgen deprivation')return all.filter(f=>['psa','testosterone','progression'].includes(f.id));return all.filter(f=>['gg','psa','volume','le','adverse'].includes(f.id))}
 return all.filter(f=>!['site','vis'].includes(f.id)||phase==='Before first-line metastatic chemotherapy');
}
function patientRender(k){
 if($('patient'))drafts[patientKey]=snapshot();patientKey=k;current=k;
 const d=BOOK[k],spec=specs[k],cl=CLASSIFICATION[k];document.querySelectorAll('#nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.key===k)));
 $('chapter').innerHTML='<section class="panel"><div class="eyebrow">Patient navigator</div><h2>'+d.name+'</h2><p>Enter the case findings once. The clinical group, management discussion and follow-up appear together below.</p><details><summary>Diagnostic evaluation & background</summary><p>'+d.diagnosis+'</p></details></section><section id="patient" class="panel"><h3>1 · Clinical findings</h3>'+workupHTML(k)+field(F('phase','Clinical setting',spec.phases))+fields(shared)+'<h3 class="step">Tumour extent</h3>'+fields([F('t',k==='testis'?'Pathological T':'Documented T category',cl.t),F('n','Regional nodes (N)',cl.n),F('m','Distant metastases (M)',cl.m)])+'<p id="definition" class="sub"></p><div id="extra"></div><button class="primary" id="integrate" style="width:100%;text-align:center">Generate clinical pathway</button><button id="clearcase" style="margin-top:9px">Clear case</button></section><div id="caseout" aria-live="polite"></div><details class="panel"><summary>Read the clinical chapter</summary>'+d.branches.map(branchHTML).join('')+'</details><details class="panel sources"><summary>References & scope</summary><p>Independent educational implementation; not a clinically validated EAU product. Unimplemented or uncertain decisions require specialist review. No patient data saved or uploaded.</p><a href="https://uroweb.org/guidelines/'+d.eau+'">EAU guideline chapter</a>'+(k==='bladder'?'<a href="https://uroweb.org/guidelines/muscle-invasive-and-metastatic-bladder-cancer">Muscle-invasive disease</a>':'')+'<a href="'+cl.source+'">Staging reference</a></details>';
 if(k==='utuc')$('chapter').insertAdjacentHTML('beforeend',"<section class=\"panel\"><a class=\"original-eau\" href=\"original-53.html#term-61\" target=\"_blank\" rel=\"noopener\">Open Original EAU Guidelines · Complete UTUC Chapter</a><a class=\"ref-jump\" href=\"original-53.html#term-52\" target=\"_blank\" rel=\"noopener\">UTUC diagnostic evaluation</a><a class=\"ref-jump\" href=\"original-53.html#term-53\" target=\"_blank\" rel=\"noopener\">UTUC risk stratification</a><a class=\"ref-jump\" href=\"original-53.html#term-54\" target=\"_blank\" rel=\"noopener\">Kidney-sparing management</a><a class=\"ref-jump\" href=\"original-53.html#term-55\" target=\"_blank\" rel=\"noopener\">Radical nephroureterectomy</a><a class=\"ref-jump\" href=\"original-53.html#term-56\" target=\"_blank\" rel=\"noopener\">Distal ureterectomy</a><a class=\"ref-jump\" href=\"original-53.html#term-57\" target=\"_blank\" rel=\"noopener\">Upper tract chemoablation</a><a class=\"ref-jump\" href=\"original-53.html#term-58\" target=\"_blank\" rel=\"noopener\">Perioperative treatment for UTUC</a><a class=\"ref-jump\" href=\"original-53.html#term-59\" target=\"_blank\" rel=\"noopener\">Advanced UTUC systemic therapy</a><a class=\"ref-jump\" href=\"original-53.html#term-60\" target=\"_blank\" rel=\"noopener\">UTUC surveillance</a><a class=\"ref-jump\" href=\"original-53.html#term-61\" target=\"_blank\" rel=\"noopener\">Complete original UTUC chapter</a></section>");
 restore(drafts[k]);if(!$('phase').value)$('phase').value=spec.phases[0];
 function refresh(){const old={...(drafts[k]||{}),...snapshot()};$('extra').innerHTML='<h3 class="step">Additional clinical and pathological findings</h3>'+fields([...relevant(k,$('phase').value,$('t').value,$('n').value,$('m').value,old.hist),...addedFields(k,$('phase').value,$('t').value,$('n').value,$('m').value),...moreAdvanced(k,$('phase').value,$('t').value,$('n').value,$('m').value,old.hist)].filter(f=>k!=='prostate'||!['pattern4','positivecores','coreextent'].includes(f.id)||old.gg==='2'))+(k==='bladder'&&$('phase').value==='Recurrence after BCG'?'<div class="fields"><label>Last BCG dose<input type="date" id="last"></label><label>Recurrence pathology date<input type="date" id="event"></label></div>':'');restore(old);if(k==='prostate'&&$('psadt')){$('extra').insertAdjacentHTML('beforeend',psadtUI());restore(old);bindDT()}$('definition').textContent=cl.defs[cl.t.indexOf($('t').value)]||'';drafts[k]=old}
 refresh();
 $('patient').addEventListener('input',e=>{if(['phase','t','n','m','gg','hist'].includes(e.target.id)){refresh()}$('caseout').innerHTML='';drafts[k]={...(drafts[k]||{}),...snapshot()};});
 $('clearcase').onclick=()=>{delete drafts[k];$('patient').remove();patientRender(k)};
 $('integrate').onclick=()=>{const x=snapshot();const r=reviewedIntegrate(k,x);showCase(r,x);$('caseout').scrollIntoView({behavior:'smooth',block:'start'})};
}

const EAU_REF={b:'https://uroweb.org/guidelines/non-muscle-invasive-bladder-cancer/chapter/disease-management',m:'https://uroweb.org/guidelines/muscle-invasive-and-metastatic-bladder-cancer/chapter/disease-management',r:'https://uroweb.org/guidelines/renal-cell-carcinoma/chapter/disease-management',p:'https://uroweb.org/guidelines/prostate-cancer/chapter/treatment',t:'https://uroweb.org/guidelines/testicular-cancer/chapter/disease-management'};
const D=(title,points,ref,grade='Clinical interpretation')=>({title,points,ref,grade});
function detailCards(k,x,r){
const a=[],g=r.group,ref=EAU_REF[k==='bladder'&&!g.includes('NMIBC')?'m':k==='bladder'?'b':k==='renal'?'r':k==='prostate'?'p':'t'];
const add=(t,p,grade='Clinical interpretation')=>a.push(D(t,p,ref,grade));
if(k==='bladder'){
if(g.includes('NMIBC')){
add('Resection and pathology before adjuvant treatment',[
'Confirm that the most recent specimen adequately represents the tumour. Document the deepest invasion, grade, muscle sampling, associated CIS, LVI and relevant subtype. An incomplete resection is not the same as a complete resection with a positive risk factor.',
x.t==='T1'||x.complete==='No'||(x.muscle==='No'&&x.t!=='Tis'&&!(x.t==='Ta'&&x.grade==='Low grade'))?'A second TURBT is required in the usual 2–6 week window for the recorded findings. Reassign the clinical group if the second specimen changes stage.':'No automatic second-resection indication is established by the entered fields. Review operative quality and any unresolved pathology discrepancy.',
'Do not confuse intravesical recurrence prevention with treatment of muscle-invasive disease.'], 'EAU §7; diagnosis chapter for repeat resection');
if(g.startsWith('Low')){
add('Adjuvant treatment and de-intensification',['An appropriate low-risk case is generally managed by complete TURBT with a single postoperative intravesical instillation, provided it is safe.','For an isolated small late low-grade recurrence, consider the burden of repeated anaesthesia and whether office treatment or carefully selected observation is reasonable.','New high-grade pathology, frequent recurrences, increased size or multifocality requires renewed risk assessment.'],'Strong for immediate instillation in eligible low-risk disease; selective de-intensification');
}else if(g.startsWith('Intermediate')){
add('Choose intravesical chemotherapy versus BCG',['Use recurrence frequency, previous response, tumour burden and grade to guide the discussion. Intravesical chemotherapy is a reasonable initial strategy for many cases; the optimal schedule is uncertain.','A full-dose BCG course lasting one year is an alternative: induction followed by maintenance at months 3, 6 and 12.','High-grade intermediate-risk disease needs more intensive surveillance. Document intolerance or prior treatment failure rather than automatically repeating the same treatment.'],'EAU §7.11 — risk-adapted selection');
}else{
add('Definitive treatment decision',['Discuss the possibility of early cystectomy versus full-dose BCG for 1–3 years. The balance shifts toward early definitive surgery with adverse pathology and a substantial progression risk.','Before BCG, verify healing, no visible haematuria, no symptomatic urinary infection and an atraumatic catheterisation. A delay for safety is different from failure of therapy.','If selected for bladder preservation, define a response assessment and a salvage plan. Do not continue ineffective BCG indefinitely.','A checkpoint inhibitor added to BCG is a separate selection decision; discuss patient suitability and local regulatory status.'],'Strong for risk-adapted BCG/cystectomy discussion');
}
}
if(x.phase==='Recurrence after BCG'){
add('Failure phenotype and salvage selection',['Determine whether the disease is refractory, an early relapse, a later relapse, low-grade recurrence, or intolerance. These are not interchangeable.','Further BCG alone is not the preferred approach for genuinely unresponsive high-grade disease. For a later relapse or BCG-exposed tumour, repeat BCG can still be appropriate in selected cases.','When cystectomy is unsuitable or declined, discuss trials and locally available options, such as sequential intravesical chemotherapy, gene-based or device-delivered therapy and selected immune therapy. Do not assume equal oncological efficacy.','CIS-containing and papillary-only recurrence have different evidence and regulatory indications. A new muscle-invasive finding requires restaging and a different pathway.'],'EAU §7.8.2; strong for cystectomy in BCG-unresponsive disease');
}
if(g.toLowerCase().includes('muscle-invasive')||g.includes('metastatic')||x.phase==='After radical cystectomy'){
add('Local versus systemic treatment selection',['Confirm cT/pT basis, regional and distant disease, previous treatment and pathology. Review resectability, performance status, renal clearance, hearing, neuropathy, cardiac status and immune contraindications before selecting a regimen.','For operable invasive disease, perioperative therapy and definitive surgery require a coordinated plan. A bladder-preserving approach is not simply radiotherapy alone: assess resection completeness, bladder function, hydronephrosis and CIS.','After cystectomy, evaluate final pathology and previous systemic exposure before discussing adjuvant options. A routine surveillance plan is not appropriate for active residual or progressive disease.','Advanced disease requires line-specific treatment assessment and explicit toxicity monitoring rather than a generic postoperative follow-up calendar.'],'EAU MIBC disease management — setting-specific eligibility');
}
}
if(k==='renal'){
if(x.m==='M0'&&x.phase==='Before treatment'){
add('Choose nephron preservation versus radical surgery',['For T1 lesions, partial nephrectomy is preferred when oncologically and technically feasible. For T2, nephron preservation is particularly relevant with CKD or a solitary kidney, if feasible.','If partial nephrectomy is not feasible, consider radical surgery after assessing the contralateral kidney and anticipated postoperative renal function. Avoid routine adrenal removal in the absence of suspected invasion.','Review venous extension, suspicious nodes and hereditary features before the operation. A thrombus case may require specialised multidisciplinary planning.','For selected small masses, discuss surveillance, ablation or symptom-directed care. Obtain tissue before ablation; distinguish surveillance for delayed treatment from watchful waiting.'],'EAU §7.2 — strong for PN in T1; selected T2 PN weak');
}
if(x.phase==='After curative nephrectomy'){
const t=x.t,eligible=x.hist==='Clear-cell RCC'&&x.m==='M0'&&(x.n==='N1'||t.startsWith('T3')||t==='T4'||t.startsWith('T2')&&(x.grade==='4'||x.sarcomatoid==='Yes'));
add('Adjuvant treatment: separate from recurrence surveillance',[
eligible?'The entered pathological stage/grade features are compatible with an increased-risk adjuvant pembrolizumab discussion. Confirm complete resection, restaging, recovery and immune fitness; ideally assess within 12–16 weeks of surgery.':'The entered M0 pathology does not establish trial-defined adjuvant eligibility. Recheck grade, sarcomatoid differentiation and nodal status. A high surveillance score alone is not an indication.',
'Discuss the survival evidence, overtreatment of patients already cured surgically, and immune toxicity. The established trial course lasted one year; the treating oncology protocol determines dosing and monitoring.',
x.margin==='Positive'?'Positive surgical margin: review pathology and recurrence risk, intensify follow-up where appropriate; microscopic positivity alone does not mandate completion nephrectomy.':'Review margin and pathological findings in the postoperative visit.',
'An M1 NED case after complete metastasectomy is a separate eligibility scenario; it is not automatically covered by the M0 result.'],'EAU §7.3.5 — strong for eligible adjuvant pembrolizumab');
}
if(x.m==='M1')add('Treatment sequencing',['Select a regimen according to confirmed histology, performance, metastatic burden and previous drugs. Assess the individual evidence for immune/VEGF combinations versus dual checkpoint therapy.','Do not reuse a first-line regimen automatically after progression. Recurrence during or soon after adjuvant pembrolizumab requires particular caution with immune rechallenge.','Consider local treatment only after assessing systemic disease tempo, symptom burden and resectability. Monitor for regimen-specific vascular, renal, hepatic and immune toxicity.'],'EAU §7.4 — regimen-specific review');
}
if(k==='prostate'){
if(x.phase==='New diagnosis, untreated'&&x.m==='M0'){
if(g==='Low risk')add('Curative-intent surveillance versus symptom-directed care',['For a patient expected to live more than ten years, active surveillance is the principal strategy when the biopsy and imaging are suitable.','Limited life expectancy favours watchful waiting in an asymptomatic patient. This is symptom-led care, not the active surveillance biopsy protocol.','Confirm grade, biopsy volume, MRI findings and adverse architecture. Address discordant high PSA density or suspected undersampling before selecting surveillance.'],'EAU §6.3.1 — strong');
else if(g.includes('intermediate')){
add('Definitive local treatment',[
'Radical prostatectomy is a standard option in appropriate fit patients with sufficient life expectancy. Consider side-specific extracapsular risk when planning nerve preservation.',
'For external-beam radiotherapy, established fractionation options include 76–78 Gy conventional treatment, 60 Gy in 20 fractions or 70 Gy in 28 fractions, with short-term ADT of 4–6 months in the relevant setting. The radiation oncologist must establish the actual plan.',
'Brachytherapy selection depends on urinary function and the appropriate favourable/unfavourable risk definition; a boost is a separate discussion. Selected favourable cases may be eligible for stereotactic schedules.',
'Active surveillance is restricted to carefully selected low-volume cases; Grade Group 3 is excluded. Do not use ADT monotherapy routinely as a substitute for definitive treatment.'],'EAU §6.3.2 — strong for RP/appropriate EBRT; selected AS weak');
}else{
add('High-risk and locally advanced disease',['For selected high-risk localised patients, surgery may be a component of multimodal care. If lymphadenectomy is undertaken, assess an extended template. Do not use neoadjuvant ADT routinely before prostatectomy.','For definitive external-beam treatment, discuss long-term ADT (2–3 years) with risk-appropriate radiation. Brachytherapy boost may be appropriate with good urinary function.','For conventional cN1M0 disease, or cN0M0 with at least two of cT3–4, Gleason ≥8 and PSA ≥40, assess eligibility for abiraterone intensification for two years alongside local radiotherapy and long-term ADT.','Focal ablation is not standard high-risk treatment. Limited life expectancy and symptoms materially affect the management objective.'],'EAU §6.3.3–6.3.4 — strong for specified combination approaches');
}
}
if(x.phase==='After radical prostatectomy'||x.phase==='After definitive radiotherapy')add('Relapse assessment and salvage',['Document whether PSA is persistent, newly rising or fluctuating after treatment. Review the original pathology and treatment, dated PSA values and prior radiation.','After prostatectomy, rising PSA warrants early salvage discussion where appropriate; after radiotherapy, establish local recurrence and exclude distant disease before invasive salvage.','PSMA PET/CT can alter management but a negative scan does not exclude microscopic recurrence. Consider additional hormonal therapy in the appropriate salvage setting.','Risk and PSA doubling time matter; do not place confirmed recurrence on a routine surveillance calendar.'],'EAU §6.3.6, §6.4');
if(x.m!=='M0'||x.phase==='Progression on androgen deprivation')add('Advanced disease: select treatment by state and exposure',['Distinguish metastatic hormone-sensitive disease from formal castration-resistant disease, using testosterone, imaging and documented progression.','Record conventional metastatic burden, symptoms and prior ARPI, taxane and radiotherapy exposure. For newly diagnosed hormone-sensitive disease, consider ADT intensification and, in appropriate settings, prostate-directed radiotherapy or triplet therapy.','For CRPC, assess actionable molecular findings, previous resistance and suitability for chemotherapy, radioligand or targeted treatment. Avoid reflexive sequencing of similar androgen-directed drugs.','Monitor metabolic, skeletal and cardiovascular health as well as tumour response. New neurological symptoms, bone pain or urinary obstruction require prompt assessment.'],'EAU §6.6–6.7');
}
if(k==='testis'){
if(/\bstage I\b/i.test(g)){
if(x.hist==='Pure seminoma')add('Stage I seminoma decision',['Discuss surveillance first when reliable follow-up is feasible. Adjuvant carboplatin, when chosen, is a single AUC 7 course under oncology supervision.','Tumour diameter and rete testis invasion correlate with relapse, but do not automatically dictate adjuvant treatment. Review them with pathology and patient preference.','Routine adjuvant radiotherapy is avoided; reserve it for highly selected circumstances. Explain the difference between reducing relapse and improving survival.'],'EAU §6.1.2');
else add('Stage I nonseminoma decision',['With no vascular invasion and reliable adherence, surveillance is a standard option. With LVI, counsel about substantially higher relapse risk and the alternative of one BEP cycle.','Adjuvant treatment reduces relapse but adds immediate and potential late toxicity. Assess fertility, pulmonary and renal suitability before choosing chemotherapy.','Primary nerve-sparing RPLND is a highly selected specialist option, not equivalent to routine surveillance.'],'EAU §6.1.3 — strong for risk-adapted treatment');
}
if(/\bstage IS\b/i.test(g))add('Persistent markers after orchiectomy',['Repeat marker measurements weekly when persistence is suspected. Interpret the expected decline and exclude a contralateral lesion or nonmalignant explanation.','Unequivocally rising tumour-related markers require systemic assessment. Stable slight elevation may justify repeat staging after 4–6 weeks rather than immediate treatment.'],'EAU §6.2.1');
if(g.includes('stage II')||g.includes('metastatic'))add('Systemic and regional treatment',['Small equivocal retroperitoneal nodes with normal markers may need repeat imaging before metastatic treatment. Histology, node extent and marker status determine the next step.','For metastatic disease, select BEP/EP/VIP based on verified prognostic category and organ fitness; evaluate marker decline after the first cycle in poor-risk disease.','Do not substitute a routine first-line regimen for relapse after cisplatin. Refer complex salvage, residual teratoma and brain metastases to an experienced germ-cell centre.'],'EAU §6.2–6.3');
if(x.phase==='After curative chemotherapy')add('Response and residual lesions',['Review pre-treatment prognosis, current markers, imaging and residual pathology. In seminoma, selective delayed FDG-PET assessment is relevant for larger residual lesions; avoid acting on an isolated positive scan without corroboration.','For NSGCT, a residual mass above 1 cm with normal or normalising markers warrants specialist surgical assessment. Persistently rising markers require a salvage discussion.','A complete-remission surveillance schedule must not be applied to known residual/progressive disease or unreviewed poor-risk cases.'],'EAU §6.3 and §7');
}
return a;
}
const CARD_REF_INDEX={"Resection and pathology before adjuvant treatment":[0,1],"Adjuvant treatment and de-intensification":[2],"Choose intravesical chemotherapy versus BCG":[3,4],"Definitive treatment decision":[4,6,49],"Failure phenotype and salvage selection":[5],"Local versus systemic treatment selection":[6,7,8,10],"Choose nephron preservation versus radical surgery":[14,15,17],"Adjuvant treatment: separate from recurrence surveillance":[18],"Treatment sequencing":[19],"Curative-intent surveillance versus symptom-directed care":[21,22],"Definitive local treatment":[23,24,25],"High-risk and locally advanced disease":[23,24,25,26],"Relapse assessment and salvage":[27,28,31],"Advanced disease: select treatment by state and exposure":[25,26,29,51],"Stage I seminoma decision":[35],"Stage I nonseminoma decision":[33,36,39],"Persistent markers after orchiectomy":[34],"Systemic and regional treatment":[36,37,38,39],"Response and residual lesions":[40,50]};
function cardSource(c){const ids=CARD_REF_INDEX[c.title]||[];if(!ids.length)return '<a target="_blank" rel="noopener" href="'+escapeHTML(c.ref)+'">Original source chapter (no local topic mapped)</a>';return '<div class="ref-list">'+ids.map(i=>{const t=MED_TERMS[i];return '<a class="ref-jump" target="_blank" rel="noopener" href="original-53.html#'+t.id+'">Reference · '+escapeHTML(t.title)+'</a>'}).join('')+'</div>'}
function deepHTML(k,x,r){if(k==='utuc')return "<details class=\"deep-card\" open><summary>Original UTUC clinical sections</summary><a class=\"ref-jump\" href=\"original-53.html#term-52\" target=\"_blank\" rel=\"noopener\">UTUC diagnostic evaluation</a><a class=\"ref-jump\" href=\"original-53.html#term-53\" target=\"_blank\" rel=\"noopener\">UTUC risk stratification</a><a class=\"ref-jump\" href=\"original-53.html#term-54\" target=\"_blank\" rel=\"noopener\">Kidney-sparing management</a><a class=\"ref-jump\" href=\"original-53.html#term-55\" target=\"_blank\" rel=\"noopener\">Radical nephroureterectomy</a><a class=\"ref-jump\" href=\"original-53.html#term-56\" target=\"_blank\" rel=\"noopener\">Distal ureterectomy</a><a class=\"ref-jump\" href=\"original-53.html#term-57\" target=\"_blank\" rel=\"noopener\">Upper tract chemoablation</a><a class=\"ref-jump\" href=\"original-53.html#term-58\" target=\"_blank\" rel=\"noopener\">Perioperative treatment for UTUC</a><a class=\"ref-jump\" href=\"original-53.html#term-59\" target=\"_blank\" rel=\"noopener\">Advanced UTUC systemic therapy</a><a class=\"ref-jump\" href=\"original-53.html#term-60\" target=\"_blank\" rel=\"noopener\">UTUC surveillance</a><a class=\"ref-jump\" href=\"original-53.html#term-61\" target=\"_blank\" rel=\"noopener\">Complete original UTUC chapter</a></details>";return detailCards(k,x,r).map(c=>'<details class="deep-card" open><summary>'+escapeHTML(c.title)+'</summary><div class="deep-body"><p class="sub">'+escapeHTML(c.grade)+'</p><ul>'+c.points.map(t=>'<li>'+explainText(t)+'</li>').join('')+'</ul><p class="sub">'+cardSource(c)+'</p></div></details>').join('')}
function followDetails(k,o,x){let a=[];
if(k==='bladder'&&o.fu&&o.fu.includes('risk'))a=['Anchor timing to TURBT or the relevant post-treatment assessment. The first surveillance cystoscopy is important for both recurrence detection and subsequent risk reassessment.','Negative cystoscopy does not negate positive cytology in a high-risk case. Investigate occult CIS, upper tract and prostatic urethral disease as appropriate.','New high-grade pathology, worsening symptoms or invasive progression overrides the routine calendar. Cytology and imaging are selected by risk, not performed uniformly.'];
if(k==='renal'&&o.fu)a=['Imaging is of the chest and abdomen. Abdominal MRI may substitute for CT where appropriate. Check renal function and contrast risk separately.','Record blood pressure, renal function trend and cardiovascular risks. Consider nephrology input in significant CKD.','The imaging schedule is an expert-opinion framework, not a proven universal survival-improving protocol. Adapt to margins, competing risks and symptoms.'];
if(k==='utuc'&&o.fu)a=['Review renal function and contrast suitability at follow-up. New haematuria, positive cytology, obstruction or new lesions require earlier investigation.','After kidney-sparing treatment, confirm adequate clearance before routine surveillance and review ipsilateral imaging and URS individually.','EAU follow-up recommendations are weak; calendar dates illustrate the intervals, not an absolute schedule.'];
if(k==='prostate'&&o.fu)a=o.fu==='Active surveillance protocol'?['PSA at least every six months and regular clinical review; repeat biopsy is usually scheduled every 2–3 years. Use MRI and biopsy to investigate concerning changes.','Do not switch to radical therapy on PSA or MRI alone without appropriate clinical/pathological reassessment. Review candidacy if life expectancy declines.']:['After radical treatment, review disease-specific history and PSA. Expected PSA behaviour differs between surgery and radiation.','Stable asymptomatic disease generally does not require routine imaging; investigate when it could alter treatment. Assess continence, sexual function and treatment toxicity.'];
if(k==='testis'&&o.fu)a=['The calendar displays one possible placement of visits where the source gives annual frequencies rather than exact months. Confirm actual appointment timing with the specialist team.','Check serum markers and relevant imaging together. In post-chemotherapy follow-up, previous pulmonary metastases alter thoracic imaging needs.','Beyond routine surveillance, provide a survivorship plan and assess cardiovascular, endocrine, fertility and treatment-related effects. New symptoms or marker rise override the calendar.'];
if(k==='bladder'&&o.fu==='After radical cystectomy')a=['Review ureteroenteric obstruction, stones, infection, renal impairment and metabolic complications in addition to cancer surveillance.','If bowel was used for diversion, assess vitamin B12 annually. Review stoma or neobladder function and continence.','Adapt upper-tract and urethral surveillance to the pathological risk and diversion type.'];
return a.length?'<details class="deep-card" open><summary>How to interpret this follow-up protocol</summary><ul>'+a.map(t=>'<li>'+explainText(t)+'</li>').join('')+'</ul></details>':''
}


function priorityOptions(k,x,r){if(k==='utuc')return r.options;
 const g=r.group;const a=r.options.map(o=>({...o,priority:'Conditional option',why:'Use when the treatment-specific eligibility criteria are met.'}));
 const set=(predicate,priority,why)=>a.filter(predicate).forEach(o=>{o.priority=priority;o.why=why});
 const named=(re)=>o=>re.test(o.name);
 if(k==='renal'&&x.m==='M1'&&x.hist==='Clear-cell RCC'&&x.priorrenal==='None'&&x.immunofit==='Yes'){const fav=/^Favourable|^Favorable|^Good/i.test(g);set(named(/Pembrolizumab plus axitinib|Nivolumab plus cabozantinib|Lenvatinib plus pembrolizumab|Nivolumab plus ipilimumab/),fav?'Standard discussion · Weak EAU recommendation':'Standard option · Strong EAU recommendation','Confirm IMDC group and agent-specific suitability. Favourable-risk options have weaker recommendation strength than intermediate/poor-risk combinations.');}
 if(k==='prostate'&&x.phase==='New diagnosis, untreated'&&x.m==='M0'){
  if(x.le==='10 years or less'){set(named(/Watchful waiting/),'Preferred if asymptomatic','Limited estimated survival favours symptom-directed care rather than routine curative treatment.');}
  else if(g==='Low risk'){set(named(/Active surveillance/),'Preferred when eligible','Avoid immediate radical treatment in suitable low-risk disease.');set(named(/Radical prostatectomy|Definitive radiotherapy/),'Alternative','Consider if surveillance is inappropriate or declined.');}
  else if(g.includes('intermediate')){set(named(/Radical prostatectomy|Definitive radiotherapy/),'Standard definitive option','Both are guideline-supported; no universal superiority. Choose using surgical fitness, urinary/bowel function and informed preference.');set(named(/Active surveillance/),'Selected option','Consider only after confirming limited tumour burden and suitable histology; counsel about progression risk.');}
  else{set(named(/Radiotherapy/),'Standard multimodal option','Review hormonal treatment duration and intensification eligibility.');set(named(/Radical prostatectomy/),'Selected option','Surgery may require additional treatment; assess fitness and extent.');}
 }
 if(k==='bladder'&&g.includes('NMIBC')){
  if(g.startsWith('Low'))set(named(/TURBT/),'Preferred approach','Complete resection and recurrence prevention when safe.');
  if(g.startsWith('Intermediate'))set(named(/Intravesical chemotherapy|BCG/),'Standard risk-adapted option','Choice depends on recurrence burden, grade, previous treatment and adverse effects.');
  if(g.startsWith('High')){set(named(/BCG/),'Standard bladder-preserving approach','Use only when safe and after adequate staging.');set(named(/Radical cystectomy/),'Discuss definitive alternative','Consider progression risk, fitness and informed preference.');}
  if(g.startsWith('Very high')){set(named(/Radical cystectomy/),'Priority definitive discussion','Early cystectomy is an important option for fit patients.');set(named(/BCG/),'Alternative if surgery declined / unsuitable','Requires close surveillance and predefined salvage plan.');}
 }
 if(k==='bladder'&&g.includes('BCG-unresponsive'))set(named(/Radical cystectomy/),'Preferred when fit','Definitive treatment for eligible high-grade unresponsive disease.');
 if(k==='bladder'&&g.toLowerCase().includes('muscle-invasive'))set(named(/Radical cystectomy|Trimodality/),'Standard definitive option','Assess eligibility for the selected approach, including perioperative systemic therapy or bladder preservation criteria.');
 if(k==='renal'&&g.startsWith('Localised RCC')&&x.partial==='Yes'&&(x.t.startsWith('T1')||x.solitary==='Yes')){set(named(/Partial nephrectomy/),'Preferred if feasible','Preserve renal parenchyma when oncologically safe.');set(named(/Radical nephrectomy/),'Alternative','Use if nephron preservation is unsuitable.');}
 if(k==='testis'&&g.startsWith('Clinical stage I')){
  if(x.adherence==='Yes'&&(x.hist==='Pure seminoma'||x.lvi==='No'))set(named(/^Surveillance$/),'Preferred when feasible','Avoid unnecessary adjuvant toxicity while preserving high cure rates.');
  if(x.hist==='Nonseminoma or mixed'&&x.lvi==='Yes')set(named(/Surveillance|Adjuvant BEP/),'Risk-adapted standard option','Discuss relapse risk, adherence and chemotherapy toxicity.');
  if(x.adherence==='No')set(named(/Adjuvant/),'Priority discussion','Reliable surveillance is not feasible; assess adjuvant suitability.');
 }
 if(k==='prostate'&&g.includes('high metastatic progression risk'))set(named(/Apalutamide|Darolutamide|Enzalutamide/),'Standard evidence-based option','EAU strong recommendation in appropriately staged high-risk nmCRPC.');
 if(k==='renal'&&g==='Metastatic papillary RCC')set(named(/Cabozantinib/),'Evidence-supported option','EAU weak recommendation; randomized phase II evidence for monotherapy, smaller studies for combinations.');
 if(k==='testis'&&g==='Relapsed / refractory germ-cell tumour')set(named(/Expert complete resection/),'Priority specialist assessment','Resectable late recurrence requires experienced surgical assessment.');
 if(k==='bladder'&&x.fit!=='Yes')set(named(/Radical cystectomy/),'Eligibility not established','Confirm surgical fitness before treating this as a preferred intervention.');
 if(a.length===1&&a[0].priority==='Conditional option'){a[0].priority='Clinical next step';a[0].why='The available findings lead to this assessment or management pathway; confirm eligibility before intervention.';}
 const weight=p=>/Preferred|Priority/.test(p)?0:/Standard|Clinical next step/.test(p)?1:/Selected|Discuss/.test(p)?2:3;
 return a.sort((u,v)=>weight(u.priority)-weight(v.priority));
}

function monitoringPlan(k,o,x){
 const name=o.name.toLowerCase(),a=[];
 const add=(title,points)=>a.push({title,points});
 if(/pembrolizumab|nivolumab|ipilimumab|durvalumab|avelumab|checkpoint/.test(name)){
 add('Before checkpoint inhibition',['Review autoimmune disease, transplantation, immunosuppression, previous immune toxicity, performance and organ function. Baseline CBC, renal and liver profile, glucose and thyroid function; additional tests when indicated.']);
 add('During treatment',['At each assessment review respiratory, gastrointestinal, skin, endocrine, neurological and cardiac symptoms and relevant safety laboratories. Immune adverse effects can occur after discontinuation.','Suspected significant immune toxicity requires prompt specialist evaluation and protocol-directed treatment interruption or management.']);
 }
 if(/axitinib|cabozantinib|lenvatinib|sunitinib|pazopanib|vegf/.test(name))add('VEGF-directed treatment',['Review blood pressure, renal function, proteinuria, liver profile, thyroid function and cardiovascular risk. Review interactions and planned procedures.','Assess mucositis, hand-foot toxicity, diarrhoea, weight and oral intake. Use agent-specific toxicity management.']);
 if(/enfortumab/.test(name))add('Antibody–drug conjugate monitoring',['Review skin, glucose, neuropathy, ocular symptoms and hepatic status. Severe rash, hyperglycaemia or progressive neuropathy requires prompt assessment.']);
 if(/platinum|cisplatin|chemotherapy|bep|vip|tip|carboplatin|systemic salvage/.test(name)){
 add('Chemotherapy readiness and each-cycle review',['Check CBC, renal function, electrolytes, hepatic profile, hydration, infection risk and drug-specific hearing, neurological and cardiac status. Recheck relevant tests before each cycle.','Arrange supportive care and febrile neutropenia instructions. Fever during myelosuppressive chemotherapy requires urgent assessment.']);
 if(k==='testis')add('Germ-cell response',['Record dated serum tumour markers before and during chemotherapy. Review poor-risk marker decline after the first cycle.','Assess residual disease after treatment before using a remission calendar. Discuss fertility and late toxicity.']);
 }
 if(/adt|androgen|enzalutamide|darolutamide|apalutamide|abiraterone/.test(name))add('Hormonal therapy monitoring',['Review clinical symptoms, PSA and testosterone. Uncomplicated ADT monitoring commonly occurs every 3–6 months; intensified treatment requires additional agent-specific reviews.','Assess cardiovascular and metabolic risk, blood pressure, glucose/HbA1c, lipids, renal function, haemoglobin and bone health as appropriate.','Review agent-specific safety: potassium, BP and liver profile for abiraterone; falls and interactions for AR inhibitors. New neurological symptoms or bone pain need timely assessment.']);
 if(/salvage radiotherapy|salvage assessment|risk-adapted psa/.test(name))add('PSA relapse follow-up',['Serial PSA under consistent assay conditions. Review PSA doubling time, pathology and imaging when findings may alter salvage treatment.','After salvage, assess PSA, urinary/bowel function and hormonal effects. Do not use routine remission schedules during active recurrence.']);
 if(/watchful waiting/.test(name))add('Symptom-directed care',['Review pain, obstruction, haematuria, constitutional symptoms and functional status. Tailor intervals to symptoms and competing risks.','Investigate impending complications rather than using curative-intent repeat biopsy surveillance.']);
 if(k==='renal'&&/nephrectomy|surgical treatment/.test(name))add('Postoperative reassessment',['Review final pathology, extent, grade, necrosis, margin and subtype. Calculate postoperative recurrence risk rather than using pretreatment size alone.','Assess recovery, renal function and blood pressure.']);
 if(k==='renal'&&/active surveillance|ablation/.test(name))add('Imaging response',['Obtain baseline imaging and histology when indicated; biopsy before ablation.','Monitor growth, morphology and post-ablation enhancement. Reassess residual viable disease or progression; exact intervals depend on procedure and risk.']);
 if(/systemic|chemotherapy|pembrolizumab|nivolumab|ipilimumab|cabozantinib|sunitinib|axitinib|lenvatinib|enfortumab/.test(name))add('Response and progression',['Document measurable disease, sites and symptoms before treatment. Plan imaging with oncology according to regimen and disease tempo.','New symptoms or organ deterioration override routine timing; reassess prior exposure and resistance at progression.']);
 if(k==='bladder'&&/bladder-preserving salvage/.test(name))add('Bladder-sparing salvage assessment',['Use cystoscopy, cytology and indicated biopsy to assess response. Persistent high-grade or invasive disease requires restaging and definitive treatment assessment.']);
 return a.length?'<div class="step"><h3>Clinical monitoring & safety</h3>'+a.map(g=>'<details class="deep-card" open><summary>'+escapeHTML(g.title)+'</summary><ul>'+g.points.map(p=>'<li>'+explainText(p)+'</li>').join('')+'</ul></details>').join('')+'<p class="sub">Monitoring framework, not a prescribing order set; confirm agent-specific laboratory and imaging intervals.</p></div>':'';
}
function psadtUI(){return '<details class="deep-card"><summary>Calculate PSA doubling time from three dated results</summary><p class="sub">Use positive values within 12 months, at least 28 days apart, in a consistent assay and treatment setting.</p>'+[1,2,3].map(i=>'<div class="fields"><label>PSA date '+i+'<input type="date" id="dt'+i+'"></label><label>PSA '+i+' (ng/mL)<input type="number" min="0" step="any" id="pv'+i+'"></label></div>').join('')+'<button type="button" id="dtcalc">Calculate and use result</button><p id="dtresult" aria-live="polite"></p></details>'}
function bindDT(){if(!$('dtcalc'))return;$('dtcalc').onclick=()=>{if([1,2,3].some(i=>!$('dt'+i).value||!$('pv'+i).value)){$('dtresult').textContent='Enter all dates and values.';return}const v=doublingTime([1,2,3].map(i=>[$('dt'+i).value,$('pv'+i).value]));if(v===null||!Number.isFinite(v)){$('dtresult').textContent=v===Infinity?'No positive exponential PSA doubling time.':'Check dates, intervals and positive values.';return}$('psadt').value=String(Number(v.toPrecision(12)));$('psadt').dispatchEvent(new Event('input',{bubbles:true}));$('dtresult').textContent='PSA doubling time: '+v.toFixed(2)+' months'}}

function exactSource(url,phrase){return url+'#:~:text='+encodeURIComponent(phrase).replace(/-/g,'%2D')}
const LOCAL_FU_IDS={"bladder|Low risk, negative first cystoscopy":"fu-bladder-0","bladder|Intermediate risk, low grade":"fu-bladder-1","bladder|High / very high risk or intermediate high grade":"fu-bladder-2","bladder|After radical cystectomy":"fu-bladder-3","bladder|After trimodality therapy":"fu-bladder-4","renal|Low recurrence risk after curative surgery":"fu-renal-0","renal|Intermediate recurrence risk after curative surgery":"fu-renal-1","renal|High recurrence risk after curative surgery":"fu-renal-2","prostate|After radical prostatectomy or curative radiotherapy":"fu-prostate-0","prostate|Receiving androgen deprivation therapy":"fu-prostate-1","prostate|Active surveillance protocol":"fu-prostate-2","testis|Stage I seminoma: surveillance or adjuvant treatment":"fu-testis-0","testis|Stage I nonseminoma: surveillance without LVI":"fu-testis-1","testis|Stage I nonseminoma: surveillance with LVI":"fu-testis-2","testis|After adjuvant treatment or good/intermediate prognosis complete remission":"fu-testis-3"};
function followSource(k,o,a){const id=LOCAL_FU_IDS[k+'|'+o.fu];return id?'<a class="ref-jump" target="_blank" rel="noopener" href="original-53.html#'+id+'">Reference · this follow-up protocol</a>':'<a target="_blank" rel="noopener" href="'+escapeHTML(a.url)+'">Original source chapter</a>'}
function protocolHTML(k,o,x){
 if(!o.fu||!FU[k][o.fu])return '<p>'+explainText(o.note||'A fixed disease-free surveillance calendar is not appropriate here. Review treatment-specific monitoring.')+'</p>'+monitoringPlan(k,o,x);
 const a=FU[k][o.fu];const rows=a.tests.flatMap(([test,months])=>months.map(month=>({test,month}))).sort((a,b)=>a.month-b.month);
 return '<p>'+explainText(a.scope)+'</p>'+(o.note?'<p>'+explainText(o.note)+'</p>':'')+'<p class="sub">Proposed intervals from the appropriate treatment reference date. Apply only if the stated clinical scope is fulfilled.</p><div style="overflow:auto"><table class="fu-table"><thead><tr><th>Investigation</th><th>Months</th></tr></thead><tbody>'+a.tests.map(([test,months])=>'<tr><td>'+explainText(test)+'</td><td>'+months.join(', ')+'</td></tr>').join('')+'</tbody></table></div><p>'+explainText(a.later)+'</p>'+followDetails(k,o,x)+monitoringPlan(k,o,x)+'<p class="sub">'+followSource(k,o,a)+'</p>';
}

function bulletText(t){return String(t||'').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean)}
function clinicalBullets(t){const a=Array.isArray(t)?t:bulletText(t);return a.length?'<ul class="clinical-bullets">'+a.map(v=>'<li>'+explainText(v)+'</li>').join('')+'</ul>':''}
function optionTopic(k,o){
 const rules={
 bladder:[[/repeat turbt/,0],[/turbt/,1],[/sasanlimab|durvalumab.*bcg/,49],[/bcg/,4],[/intravesical/,3],[/cystectomy/,6],[/trimodality/,10],[/enfortumab/,9],[/avelumab/,43],[/platinum|cisplatin|gemcitabine/,44],[/chemoimmunotherapy/,8],[/salvage/,5]],
 renal:[[/pembrolizumab plus axitinib/,45],[/nivolumab plus cabozantinib/,46],[/lenvatinib plus pembrolizumab/,47],[/nivolumab plus ipilimumab/,48],[/adjuvant.*pembrolizumab/,18],[/partial nephrectomy/,14],[/radical nephrectomy/,15],[/biopsy/,16],[/active surveillance|ablation/,17],[/systemic|cabozantinib|sunitinib|pazopanib/,19],[/surveillance/,20]],
 utuc:[[/distal ureterectomy/,56],[/nephroureterectomy|rnu/,55],[/kidney-sparing|second-look/,54],[/adjuvant|postoperative/,58],[/systemic|platinum|enfortumab|pembrolizumab|avelumab|nivolumab|erdafitinib/,59],[/surveillance/,60],[/restag|assessment/,52]],
 prostate:[[/salvage radiotherapy/,28],[/salvage|recurrence|relapse/,27],[/active surveillance/,21],[/watchful waiting/,22],[/radical prostatectomy/,23],[/radiotherapy/,24],[/apalutamide|darolutamide|enzalutamide|abiraterone/,26],[/crpc/,29],[/adt|androgen|hormonal/,25],[/surveillance/,27]],
 testis:[[/carboplatin/,35],[/bep/,36],[/\bep\b/,37],[/\bvip\b|salvage chemotherapy/,38],[/rplnd/,39],[/residual|resection/,40],[/marker|staging/,34],[/surveillance/,41]]};
 return (rules[k]||[]).find(([re])=>re.test(o.name.toLowerCase()))?.[1]
}
function relatedReference(k,o){
 const i=optionTopic(k,o);
 if(i===undefined)return '<a class="ref-jump" href="'+DX_URL[k]+'" target="_blank" rel="noopener">EAU assessment reference</a>';
 return '<a class="original-eau" href="original-53.html#term-'+i+'" target="_blank" rel="noopener">Open Original EAU Guidelines · '+escapeHTML(MED_TERMS[i].title)+'</a>'
}
function strengthLabel(k,o,x,r){
 const p=o.priority||'',n=o.name,g=r.group;
 // Preserve explicitly labelled strengths. Do not equate display priority with guideline strength.
 if(/\bWeak\b/i.test(p)||/EAU weak recommendation/i.test(o.why||''))return 'Weak';
 if(/\bStrong\b/i.test(p)||/EAU strong recommendation/i.test(o.why||''))return 'Strong';
 if(k==='renal'&&x.m==='M0'&&/^Localised RCC/.test(g)&&x.t.startsWith('T1')&&x.partial==='Yes'&&n==='Partial nephrectomy')return 'Strong';
 if(k==='prostate'&&x.phase==='New diagnosis, untreated'&&x.m==='M0'&&x.le==='More than 10 years'){
  if(g==='Low risk'&&n==='Active surveillance')return 'Strong';
  if(/intermediate/i.test(g)&&n==='Active surveillance')return 'Weak';
  if(/intermediate/i.test(g)&&n==='Radical prostatectomy')return 'Strong';
 }
 return ''
}
function clinicalPriority(k,o,x,r){const st=strengthLabel(k,o,x,r),p=(o.priority||'Clinical option').replace(/\s*·\s*(?:Strong|Weak)(?: EAU recommendation| discussion)?\s*$/i,'');return '<div class="choice-meta"><span class="choice-priority">'+escapeHTML(p)+'</span>'+(st?'<span class="strength '+st.toLowerCase()+'">EAU '+st+'</span>':'<span class="strength ungraded">EAU strength not separately verified</span>')+'</div>'}
function scheduleHTML(k,o,x){
 const a=o.fu&&FU[k]?.[o.fu];
 if(!a)return '<div class="follow-simple"><h4>Follow-up / monitoring</h4>'+clinicalBullets(o.note||'No fixed disease-free surveillance calendar applies. Confirm treatment-specific monitoring.')+monitoringPlan(k,o,x)+'</div>';
 return '<div class="follow-simple"><h4>Follow-up</h4><p class="sub">'+escapeHTML(a.scope)+'</p><ul class="follow-list">'+a.tests.map(([test,months])=>'<li><strong>'+explainText(test)+'</strong><span>Months: '+months.join(', ')+'</span></li>').join('')+'</ul>'+clinicalBullets(a.later)+'<p class="sub">Intervals from the appropriate treatment reference date; confirm eligibility and timing.</p>'+followSource(k,o,a)+'<details class="support-detail"><summary>Monitoring and exceptions</summary>'+followDetails(k,o,x)+monitoringPlan(k,o,x)+'</details></div>'
}
function choiceHTML(k,o,x,r){
 return '<li class="choice"><details class="choice-treatment"><summary><span class="choice-icon" aria-hidden="true">+</span><span>'+escapeHTML(o.name)+'</span></summary><div class="choice-detail">'+relatedReference(k,o)+clinicalBullets([o.why,o.note].filter(Boolean))+drugProtocol(o,k,x)+'</div></details>'+clinicalPriority(k,o,x,r)+clinicalBullets(o.why||'')+scheduleHTML(k,o,x)+'</li>'
}
function showCase(r,x){
 const out=$('caseout');if(r.error){out.innerHTML='<section class="panel" role="alert"><h3>Additional information required</h3>'+clinicalBullets(r.error)+'<p class="sub">Use the investigation hints above. Do not guess missing results.</p></section>';return}
 const opts=priorityOptions(patientKey,x,r);
 out.innerHTML='<section class="panel"><div class="eyebrow">Integrated clinical group</div><h2>'+escapeHTML(r.group)+'</h2><p class="sub">'+escapeHTML(r.stage)+'</p>'+clinicalBullets(r.reason)+'</section><section class="panel"><h3>Treatment & follow-up</h3><p class="sub">Options in clinical presentation order, not mandatory sequential treatments. Equal priorities are alternatives. EAU strength is displayed only where separately identified.</p><ol class="clinical-choices">'+opts.map(o=>choiceHTML(patientKey,o,x,r)).join('')+'</ol><div class="plan-summary"><h4>Management plan</h4>'+clinicalBullets(r.treatment)+'</div><details class="support-detail"><summary>Clinical rationale & detailed reference</summary>'+deepHTML(patientKey,x,r)+'</details><details class="support-detail"><summary>Recurrence / progression</summary>'+clinicalBullets(r.recurrence)+clinicalBullets(r.extra)+'</details><button id="printcase">Print / save PDF</button></section>';
 $('printcase').onclick=()=>window.print()
}

const UF=(id,label,opts)=>F(id,label,opts);
const UD={
 loc:['Renal pelvis / calyces','Proximal / middle ureter','Distal ureter','Multiple sites','Unknown'],
 grade:['Low grade','High grade / CIS','Unknown'],
 cyt:['Negative for high grade','High grade','Unknown / suspicious'],
 inv:['No invasion on imaging','Invasive imaging findings','Unknown'],
 subtype:['Conventional urothelial carcinoma','Adverse histological subtype','Unknown'],
 focal:['Unifocal','Multifocal','Unknown'],hydro:['Absent','Present','Unknown'],
 renal:['No imperative indication','Solitary kidney / bilateral UTUC / severe CKD','Major comorbidity limiting RNU','Unknown'],
 fit:['Fit for RNU','Unfit for RNU','Unknown'],kss:['Complete treatment and follow-up feasible','Not feasible','Unknown'],
 bc:['Prior NMIBC','No prior bladder cancer','Other bladder cancer history','Unknown'],
 plat:['Cisplatin eligible','Carboplatin eligible only','Platinum ineligible','Unknown'],
 ev:['Eligible for EV plus pembrolizumab','Unsuitable for EV plus pembrolizumab','Unknown'],
 io:['Eligible for checkpoint inhibitor','Unsuitable for checkpoint inhibitor','Unknown'],
 prior:['None','Neoadjuvant platinum','EV plus pembrolizumab','Platinum without checkpoint inhibitor','Platinum plus checkpoint inhibitor','Other / multiple','Unknown'],
 pdl:['PD-L1 positive for local indication','Negative','Unknown'],
 fgfr:['Actionable alteration confirmed','No actionable alteration','Unknown'],
 margin:['Negative','Positive','Unknown'],response:['Complete clearance / negative second look if indicated','Residual / recurrence','Second look pending / unknown'],
 risk:['Low-risk confirmed','High-risk confirmed','Unknown'],accept:['Accepts platinum','Declines platinum','Unknown'],
 progress:['Progression documented','Nonprogressing on current regimen','Unknown']
};
specs.utuc={phases:['Initial localised UTUC','After radical nephroureterectomy','After kidney-sparing management','Advanced / recurrent UTUC'],extra:[
UF('uloc','Tumour site',UD.loc),UF('ugrade','Biopsy or final pathology grade',UD.grade),UF('ucyt','Urinary cytology',UD.cyt),UF('uinv','CT / MR urography',UD.inv),UF('usub','Histological subtype',UD.subtype),UF('ufocal','Multiplicity',UD.focal),UF('usize','Largest diameter (cm)'),UF('uhydro','Tumour-related hydronephrosis',UD.hydro),UF('urenal','Imperative renal preservation',UD.renal),UF('uegfr','eGFR (mL/min/1.73 m²)'),UF('ufit','Surgical fitness',UD.fit),UF('ukss','Kidney-sparing suitability',UD.kss),UF('ubc','Bladder cancer history',UD.bc),UF('uplat','Platinum suitability (renal, hearing, neuropathy, cardiac, ECOG)',UD.plat),UF('uev','EV / pembrolizumab suitability',UD.ev),UF('uio','Checkpoint inhibitor suitability',UD.io),UF('uprior','Prior systemic treatment',UD.prior),UF('updl','PD-L1 result',UD.pdl),UF('ufgfr','FGFR assessment',UD.fgfr),UF('umargin','Final margin',UD.margin),UF('uresponse','Treatment clearance / second-look assessment',UD.response),UF('urisk','Confirmed final risk',UD.risk),UF('uaccept','Adjuvant treatment preference',UD.accept),UF('uprogress','Current systemic response',UD.progress)]};
CLASSIFICATION.utuc={t:['TX','T0','Ta','Tis','T1','T2','T3','T4'],n:['NX','N0','N1','N2'],m:['M0','M1'],defs:['Primary cannot be assessed','No evidence of primary','Non-invasive papillary tumour','Carcinoma in situ','Subepithelial connective tissue invasion','Muscularis invasion','Renal pelvis: peripelvic fat or renal parenchyma; ureter: periureteric fat','Adjacent organs or through kidney into perinephric fat'],source:'https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma'};
BOOK.utuc={name:'Upper tract urothelial carcinoma',short:'UTUC',eau:'upper-urinary-tract-urothelial-cell-carcinoma',diagnosis:'CT urography (MR if contraindicated), cystoscopy and cytology. URS if needed for diagnosis or risk. Chest CT for high-risk disease. Review Lynch syndrome, renal function and pathology at MDT.',branches:[
['Low-risk UTUC','Localised','Confirm all low-risk features.','Prefer kidney-sparing management; distal ureterectomy for distal disease.','Second-look URS and risk-specific surveillance.'],
['High-risk UTUC','Localised','Strong criteria: high grade, invasive imaging, adverse subtype. Weak criteria alone need individualisation.','RNU, bladder cuff and template LND discussion; selected renal preservation.','Final pathology guides adjuvant therapy and follow-up.'],
['Advanced UTUC','Systemic therapy','Assess prior exposure, organ function and biomarkers.','EV plus pembrolizumab or platinum-based treatment when appropriate; specialist sequencing.','Response and toxicity monitoring.']
]};
Object.assign(HELP,{ugrade:'Unknown grade does not establish low risk.',uinv:'Imaging cannot reliably distinguish Ta, T1 and T2; TX is allowed before definitive pathology.',usize:'2 cm is a weak risk criterion when grade is low.',uplat:'Use original Table 2; eGFR alone is insufficient.'});
const uKnown=v=>!!v&&!/^Unknown/.test(v);
function utucFields(phase,t,n,m){const adv=m==='M1'||(['N1','N2'].includes(n)&&phase!=='After radical nephroureterectomy')||phase==='Advanced / recurrent UTUC';const ids=adv?'uloc ugrade uegfr uprior uplat uev uio updl ufgfr uprogress':phase==='After radical nephroureterectomy'?'ugrade urisk umargin ubc uegfr uprior uplat uaccept uio updl uresponse':phase==='After kidney-sparing management'?'urisk ubc uresponse uegfr':'uloc ugrade ucyt uinv usub ufocal usize uhydro urenal uegfr ufit ukss ubc uplat';return specs.utuc.extra.filter(f=>ids.split(' ').includes(f.id))}
function utucRisk(x){if(x.ugrade===UD.grade[1]||x.ucyt===UD.cyt[1]||x.uinv===UD.inv[1]||x.usub===UD.subtype[1]||['Tis','T2','T3','T4'].includes(x.t))return 'Strong high-risk UTUC';if(x.ugrade!==UD.grade[0]||x.ucyt!==UD.cyt[0]||x.uinv!==UD.inv[0]||x.usub!==UD.subtype[0]||!uKnown(x.ufocal)||!uKnown(x.uhydro)||!finite(x.usize)||+x.usize<=0)return null;return x.ufocal==='Unifocal'&&+x.usize<2&&x.uhydro==='Absent'?'Low-risk UTUC':'Low-grade UTUC with weak high-risk features'}
function uOpt(name,fu,note,priority='Standard option'){return {...O(name,fu,note),priority,why:'Verify documented eligibility and individual factors in MDT.'}}
function uFU(kss,low,bc){const pre=kss?'Kidney-sparing':'RNU';return low?pre+' — low risk':bc==='Prior NMIBC'?pre+' — high risk, prior NMIBC':bc==='No prior bladder cancer'?pre+' — high risk, no prior NMIBC':null}
function utucIntegrate(x){
 if(!x.phase||!finite(x.age)||+x.age<18||+x.age>120||!['0','1','2','3','4'].includes(x.ecog)||!CLASSIFICATION.utuc.t.includes(x.t)||!CLASSIFICATION.utuc.n.includes(x.n)||!CLASSIFICATION.utuc.m.includes(x.m))return stop('Enter documented age, ECOG and TNM extent.');
 const stage=x.t+' '+x.n+' '+x.m+' · EAU UTUC TNM';
 const result=(g,why,t,opts,rec)=>mk(g,stage,why,t,opts,rec);
 const cis=x.uplat===UD.plat[0],carbo=x.uplat===UD.plat[1],plat=cis||carbo,immune=x.uio===UD.io[0],opts=[];
 const advanced=x.m==='M1'||(['N1','N2'].includes(x.n)&&x.phase!=='After radical nephroureterectomy')||x.phase==='Advanced / recurrent UTUC';
 if(advanced){
 if(x.m==='M0'&&!['N1','N2'].includes(x.n))return stop('Re-stage local recurrence or unresolved nodal extent before systemic selection.');
 if(!uKnown(x.uprior))return stop('Document previous systemic exposure.');
 const note='Treatment-specific labs, toxicity monitoring and serial response imaging. No fixed disease-free schedule.';
 if(x.uprior==='None'){
 if(x.uev===UD.ev[0])opts.push(uOpt('Enfortumab vedotin plus pembrolizumab',null,note,'Preferred first line · Strong'));
 else if(x.uev===UD.ev[1]){
 if(plat){opts.push(uOpt(cis?'Gemcitabine plus cisplatin / HD-MVAC':'Gemcitabine plus carboplatin',null,note+' If nonprogressing after 4–6 cycles, assess avelumab maintenance.','Standard alternative · Strong'));if(cis&&immune)opts.push(uOpt('Gemcitabine-cisplatin plus nivolumab',null,note,'Selected · Weak'))}
 else if(x.uplat===UD.plat[2]&&immune&&x.updl===UD.pdl[0])opts.push(uOpt('Pembrolizumab or atezolizumab assessment',null,note+' Confirm local indication.','Selected · Weak'));
 }
 }else if(x.uprogress===UD.progress[0]){
 if(x.uprior===UD.prior[2]&&plat)opts.push(uOpt(cis?'Cisplatin combination chemotherapy':'Carboplatin combination chemotherapy',null,note,'Subsequent line · Strong'));
 if(x.uprior===UD.prior[3]&&immune)opts.push(uOpt('Pembrolizumab after platinum progression',null,note,'Standard · Strong'));
 if(x.uprior===UD.prior[4]){opts.push(uOpt('Enfortumab vedotin eligibility assessment',null,note,'Standard · Strong'));if(x.ufgfr===UD.fgfr[0])opts.push(uOpt('Erdafitinib eligibility assessment',null,note+' Phosphate and ophthalmic monitoring.','Alternative · Strong'))}
 }else if(x.uprior===UD.prior[3]&&x.uprogress===UD.progress[1]&&immune)opts.push(uOpt('Avelumab maintenance assessment',null,note+' Confirm no progression after 4–6 platinum cycles.','Standard · Strong'));
 if(!opts.length)opts.push(uOpt('Specialist systemic eligibility / response assessment',null,note,'Priority assessment'));
 return result(x.m==='M1'?'Metastatic UTUC':'Regional node-positive UTUC','Extent, fitness, treatment exposure and response determine selection.','Advanced UTUC systemic therapy. '+(x.m==='M0'?'Induction systemic therapy for resectable regional nodes; consider consolidative RNU/LND only after response in MDT. ':'')+'Test FGFR in metastatic disease. Review local indication and sequencing after EV/pembrolizumab.',opts,'Re-stage progression and review prior exposure; consider clinical trials and palliative care.');
 }
 if(x.phase==='After radical nephroureterectomy'||x.phase==='After kidney-sparing management'){
 const kss=x.phase==='After kidney-sparing management';
 if(x.uresponse!==UD.response[0])return result('Post-treatment reassessment','Clearance not documented.','Second-look ureteroscopy within eight weeks after endoscopic therapy, or re-stage residual / recurrent disease.',[uOpt('Repeat assessment / restaging',null,'No disease-free calendar until clearance confirmed.','Priority')],'Reassign risk on updated findings.');
 if(!uKnown(x.urisk)||!['N0','NX','N1','N2'].includes(x.n)||x.t==='TX'&&!kss)return stop('Document final risk and pathology.');
 const low=x.urisk===UD.risk[0];if(low&&(['Tis','T2','T3','T4'].includes(x.t)||['N1','N2'].includes(x.n)||x.ugrade===UD.grade[1]))return stop('Low-risk assignment conflicts with entered pathology.');
 const follow=uFU(kss,low,x.ubc);if(!follow)return stop('Document prior NMIBC history; other bladder cancer history requires individualised follow-up.');
 if(!kss){
 if(!uKnown(x.umargin)||!uKnown(x.uprior)||x.t==='TX'||!uKnown(x.ugrade)&&x.t!=='T0')return stop('Complete final pathological extent, margin and prior treatment.');
 const p2=['T2','T3','T4'].includes(x.t)||['N1','N2'].includes(x.n),p3=['T3','T4'].includes(x.t)||['N1','N2'].includes(x.n),nac=x.uprior==='Neoadjuvant platinum',no=x.uplat===UD.plat[2]||x.uaccept==='Declines platinum';
 if(p2&&x.uprior==='None'&&plat&&x.uaccept==='Accepts platinum')opts.push(uOpt(cis?'Adjuvant platinum — gemcitabine/cisplatin':'Adjuvant platinum — gemcitabine/carboplatin',follow,'POUT: 4 cycles initiated within 90 days after RNU; monitor toxicity before surveillance.','Preferred · Strong'));
 if((nac?p2:p3)&&no&&immune&&x.updl===UD.pdl[0])opts.push(uOpt('Discuss adjuvant nivolumab',follow,'Check local PD-L1 indication and eligibility; UTUC subgroup benefit uncertain.','Selected · Weak'));
 if(((nac?p2:p3)||x.umargin==='Positive')&&no&&immune)opts.push(uOpt('Discuss adjuvant pembrolizumab',follow,'Check indication; UTUC subgroup benefit uncertain.','Selected · Weak'));
 if((p2||x.umargin==='Positive')&&!opts.length)opts.push(uOpt('Postoperative adjuvant MDT assessment',null,'Resolve platinum suitability, prior neoadjuvant therapy and margin before surveillance alone.','Priority'));
 }
 opts.push(uOpt('UTUC surveillance',follow,'After completion of indicated treatment and negative assessment. This is not a recommendation to omit indicated adjuvant therapy. Review eGFR.','Surveillance'));
 return result((low?'Low-risk':'High-risk')+' UTUC after '+(kss?'kidney-sparing':'RNU'),'Final pathology and bladder cancer history govern follow-up.','UTUC surveillance. '+(!kss?'Review perioperative treatment for UTUC and postoperative bladder instillation where safe and without prior bladder cancer.':''),opts,'Investigate intravesical recurrence separately; re-stage ipsilateral or distant recurrence.');
 }
 if(x.n!=='N0')return stop('Establish regional staging.');
 if(x.t==='T0')return stop('No primary tumour documented. Reconcile diagnostic evidence before treatment.');
 const risk=utucRisk(x);if(!risk)return stop('Complete all low-risk findings or document a strong high-risk criterion.');
 if(!uKnown(x.uloc)||!uKnown(x.ufit)||!uKnown(x.ukss)||!uKnown(x.urenal))return stop('Document location, surgery fitness, kidney-sparing feasibility and imperative indication.');
 const low=risk==='Low-risk UTUC',weak=risk.includes('weak high-risk'),fit=x.ufit===UD.fit[0],ks=x.ukss===UD.kss[0],dist=x.uloc==='Distal ureter',imp=x.urenal!==UD.renal[0],kfu=uFU(true,low,x.ubc),rfu=uFU(false,low,x.ubc);
 if((low||weak)&&ks)opts.push(uOpt('Kidney-sparing management — endoscopic ablation',kfu,'Second-look ureteroscopy within eight weeks; if negative, risk-adapted surveillance.',low?'Preferred · Strong':'Selected favourable high-risk option'));
 if(dist&&ks&&(low||weak||fit||imp))opts.push(uOpt('Distal ureterectomy',kfu,'Confirm adequate margins and final risk.',low?'Standard · Strong':'Selected · Weak'));
 if(!low&&fit)opts.unshift(uOpt('Radical nephroureterectomy with bladder cuff excision',rfu,'Discuss template-based lymphadenectomy, perioperative treatment, renal function and final pathology.',weak?'Standard definitive option':'Preferred · Strong'));
 if(low&&!ks&&fit)opts.push(uOpt('Radical nephroureterectomy assessment',rfu,'Consider why renal preservation is not feasible.','Alternative'));
 if(!low&&imp&&ks&&!opts.some(o=>o.name.includes('Kidney-sparing')))opts.push(uOpt('Imperative kidney-sparing management discussion',kfu,'Higher progression risk; prolonged ipsilateral follow-up.','Selected imperative option'));
 if(!opts.length)opts.push(uOpt('Specialist MDT treatment feasibility assessment',null,'Avoid automatic treatment without suitable eligibility.','Priority'));
 return result(risk,'EAU Figure 6.1 integrates strong and weak criteria.','UTUC risk stratification. '+(low?'Kidney-sparing management preferred. ':weak?'Weak criteria alone do not mandate RNU in low-grade disease. Discuss both approaches. ':'RNU standard if fit. ')+'For high-risk disease consider neoadjuvant cisplatin before loss of renal function in suitable MDT-selected cases. '+(!kfu||!rfu?'Confirm bladder cancer history for high-risk follow-up.':''),opts,'Reassess grade and stage at recurrence; invasive progression changes management.');
}

FU.utuc=Object.fromEntries([{"id":"fu-utuc-0","k":"utuc","name":"RNU — low risk","scope":"EAU §8.1: negative post-treatment assessment; weak recommendation. Months illustrate source intervals, not fixed appointment dates.","tests":[["Cystoscopy",[3,12,24,36,48,60]]],"later":"After negative 3-month cystoscopy repeat at 12 months, then annually through year five; routine metastasis screening not mandatory. Discuss contralateral imaging individually.","url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma"},{"id":"fu-utuc-1","k":"utuc","name":"RNU — high risk, prior NMIBC","scope":"EAU §8.1: negative post-treatment assessment; weak recommendation. Months illustrate source intervals, not fixed appointment dates.","tests":[["Cystoscopy and voided cytology",[3,6,9,12,15,18,21,24,30,36,42,48,54,60]],["CT urography and chest CT",[6,12,18,24,36,48,60]]],"later":"Annual cystoscopy after year five; annual imaging after year two, individualise later duration.","url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma"},{"id":"fu-utuc-2","k":"utuc","name":"RNU — high risk, no prior NMIBC","scope":"EAU §8.1: negative post-treatment assessment; weak recommendation. Months illustrate source intervals, not fixed appointment dates.","tests":[["Cystoscopy and voided cytology",[3,9,15,21,36,48,60]],["CT urography and chest CT",[6,12,18,24,36,48,60]]],"later":"After negative month-three cystoscopy, repeat six-monthly during first two years and annually until year five. Imaging every six months for two years then annually.","url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma"},{"id":"fu-utuc-3","k":"utuc","name":"Kidney-sparing — low risk","scope":"EAU §8.1: negative post-treatment assessment; weak recommendation. Months illustrate source intervals, not fixed appointment dates.","tests":[["Cystoscopy",[3,6,12,24,36,48,60]],["CT urography (± URS)",[3,6,12,24,36,48,60]]],"later":"Second-look URS within eight weeks after endoscopic treatment; this schedule assumes negative second look or adequate segmental resection pathology. Review beyond five years.","url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma"},{"id":"fu-utuc-4","k":"utuc","name":"Kidney-sparing — high risk, prior NMIBC","scope":"EAU §8.1: negative post-treatment assessment; weak recommendation. Months illustrate source intervals, not fixed appointment dates.","tests":[["Cystoscopy and voided cytology",[3,6,9,12,15,18,21,24,30,36,42,48,54,60,66,72,78,84]],["CT urography",[3,6,12,18,24,36,48,60,72,84]],["URS",[3,6]]],"later":"Illustrative placement: cystoscopy/cytology every three months in the initial two years, then every six months for five years and annually thereafter. After negative second look, CT urography and URS at months 3 and 6, then CT urography six-monthly during the first two years and annually for five years, with or without URS. Review exact timing, recurrence risk and surveillance beyond five years with the treating team.","url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma"},{"id":"fu-utuc-5","k":"utuc","name":"Kidney-sparing — high risk, no prior NMIBC","scope":"EAU §8.1: negative post-treatment assessment; weak recommendation. Months illustrate source intervals, not fixed appointment dates.","tests":[["Cystoscopy and voided cytology",[3,9,15,21,36,48,60]],["CT urography",[3,6,12,18,24,36,48,60,72,84]],["URS",[3,6]]],"later":"After negative second look, CT urography and URS at months 3 and 6, then CT urography six-monthly during the first two years and annually for five years, with or without URS. Cystoscopy/cytology follow the no-prior-NMIBC high-risk schedule. Individualise longer ipsilateral surveillance. Calendar dates are illustrative.","url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma"}].map(z=>[z.name,z]));
Object.assign(LOCAL_FU_IDS,{"utuc|RNU — low risk":"fu-utuc-0","utuc|RNU — high risk, prior NMIBC":"fu-utuc-1","utuc|RNU — high risk, no prior NMIBC":"fu-utuc-2","utuc|Kidney-sparing — low risk":"fu-utuc-3","utuc|Kidney-sparing — high risk, prior NMIBC":"fu-utuc-4","utuc|Kidney-sparing — high risk, no prior NMIBC":"fu-utuc-5"});
['bladder','renal','utuc','prostate','testis'].map(k=>[k,BOOK[k]]).forEach(([k,d])=>{const b=document.createElement('button');b.dataset.key=k;b.textContent=d.short;b.onclick=()=>patientRender(k);$('nav').append(b)});patientRender('bladder');if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
