'use strict';
// Source tags identify one sentence and use the bibliography in the module.
const clinicalBranches={
 bladder:[
 ['Treatment','Pathology confirms non-muscle-invasive urothelial tumour','Muscle invasion or metastatic involvement documented','Discuss local resection and intravesical options according to the verified recurrence and progression risk.','Invasive findings change the treatment setting; refer for multidisciplinary staging and treatment review.'],
 ['Recurrence','Previously treated with bladder-preserving chemoradiation','Biopsy confirms residual or recurrent invasive cancer','Discuss salvage cystectomy assessment with the multidisciplinary team.','Verify cystoscopic and biopsy findings before assigning failure or discussing salvage surgery.'],
 ['Follow-up','Bladder retained after treatment for non-muscle-invasive disease','Clinician has verified the surveillance risk category','Discuss cystoscopic surveillance and use the independently selected risk-specific interval in the calendar.','Review pathology and recurrence history before scheduling risk-specific surveillance.']],
 renal:[
 ['Treatment','Clinically localized RCC suitable for surgical discussion','Nephron-sparing surgery judged technically feasible by the specialist','Discuss partial nephrectomy, incorporating renal function and oncologic feasibility.','Review radical nephrectomy and other appropriate options with the surgical team.'],
 ['Recurrence','Recurrence after nephrectomy documented on restaging','Solitary potentially resectable metastasis documented','Discuss metastasectomy in a multidisciplinary review of selected patients.','Review extent, histology and prior therapy in the advanced RCC team.'],
 ['Follow-up','Nephrectomy completed for localized RCC','New lesion on surveillance imaging','Review possible relapse with restaging before continuing routine surveillance.','Document specialist-selected imaging interval and renal function assessment.']],
 prostate:[
 ['Treatment','Biopsy-confirmed localized prostate adenocarcinoma','Low-risk disease and suitability for surveillance independently confirmed','Discuss active surveillance alongside local treatment options and record patient preferences.','Review surgery and radiation options in light of clinical risk, fitness and preferences.'],
 ['Recurrence','Previously received definitive external-beam radiotherapy','Post-treatment nadir and current PSA available','Apply the Phoenix worksheet to distinguish a biochemical threshold crossing from a smaller rise.','Retrieve the PSA nadir and dated measurements before classifying biochemical failure.'],
 ['Follow-up','Radical prostatectomy completed','Detectable or rising postoperative PSA documented','Review the PSA trajectory and salvage evaluation with the multidisciplinary team.','Document postoperative PSA surveillance at the specialist-selected interval.']],
 testis:[
 ['Treatment','Pure stage I seminoma after orchiectomy, staging and markers reconciled','Able to adhere to surveillance','Discuss surveillance and the trade-offs of adjuvant options.','Discuss feasibility and adjuvant options with the germ-cell tumour team.'],
 ['Recurrence','Previously treated germ-cell tumour with suspected relapse','Progression confirmed by review of markers or imaging','Refer for specialist salvage assessment with prior regimen and response history.','Reconcile marker trends and imaging before assigning relapse.'],
 ['Follow-up','Stage I seminoma after orchiectomy with no adjuvant therapy','Surveillance imaging plan and attendance feasible','Discuss imaging modality and planned surveillance visits in the setting studied by TRISST.','Review surveillance feasibility with the germ-cell tumour team before setting dates.']]
};
function branchResult(key,phase,scope,answer){
 const rule=clinicalBranches[key]?.find(x=>x[0]===phase);
 if(!rule)return {error:'Select a clinical question.'};
 if(scope==='No')return {error:'Outside this branch. Review the disease-specific source and use the multidisciplinary pathway for a different setting.'};
 if(scope!=='Yes'||!['Yes','No'].includes(answer))return {error:'Insufficient information · '+(scope!=='Yes'?rule[1]:rule[2])};
 const invert=key==='bladder'&&phase==='Treatment';
 return {text:rule[(answer==='Yes')!==invert?3:4],reason:rule[2]+' · '+answer};
}
if(typeof module==='object'&&module.exports)module.exports={clinicalBranches,branchResult};
