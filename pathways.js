'use strict';
// Each item is an original prompt for specialist discussion using the linked NCI review.
const pathways={
  bladder:[
    'Review cystoscopy and resection pathology for histology, invasion and adequacy of muscle sampling.',
    'For muscle-invasive disease, discuss cystectomy-based and bladder-preserving approaches in light of extent and fitness.',
    'Document pathology at recurrence, prior intravesical therapy and timing. Reassess the extent before choosing a discussion pathway.',
    'Review endoscopic surveillance for a retained bladder. Record the independently verified risk group before scheduling.'
  ],
  renal:[
    'Review renal imaging, distribution of disease, histology when available, and baseline renal function.',
    'For localized RCC, discuss nephron-sparing or radical surgery in the context of anatomy and renal reserve.',
    'Document site, interval since surgery and prior systemic treatment. Discuss local and systemic options according to the extent of recurrence.',
    'Record nephrectomy type, pathology and independent recurrence assessment before planning imaging and renal-function review.'
  ],
  prostate:[
    'Review diagnostic biopsy, Gleason patterns, PSA and clinical extent together before assigning a risk category.',
    'For localized disease, review monitoring, surgery and radiation in the context of tumour features, life expectancy and preferences.',
    'Document the primary treatment and PSA course. Interpret a PSA rise in the context of surgery or radiation before discussing salvage options.',
    'Record treatment modality, serial PSA and treatment effects. Enter the follow-up interval agreed during review.'
  ],
  testis:[
    'Review ultrasound, orchiectomy pathology, serial AFP, hCG and LDH, and imaging for disease extent.',
    'For stage I seminoma after orchiectomy, discuss surveillance and adjuvant options with attention to follow-up feasibility.',
    'Reconcile marker kinetics, imaging and prior chemotherapy before discussing salvage options.',
    'Document histology, original extent and treatment. Review surveillance imaging and the role of serum markers for this setting.'
  ]
};
const situations=['Diagnosis','Treatment discussion','Suspected recurrence','Follow-up'];
const treatmentContexts={bladder:'Confirmed muscle-invasive bladder cancer',renal:'Confirmed localized renal cell carcinoma',prostate:'Confirmed localized prostate cancer',testis:'Confirmed stage I seminoma after orchiectomy'};
function pathway(key, situation, scope){
  if(!Object.hasOwn(pathways,key)||!situations.includes(situation))return {error:'Select a review question.'};
  if(scope==='No')return {error:'Outside selected pathway. Review the full disease-specific reference.'};
  if(scope!=='Yes')return {error:'Insufficient information to establish the selected context.'};
  return {text:pathways[key][situations.indexOf(situation)]};
}
if(typeof module==='object'&&module.exports)module.exports={pathway,situations};
