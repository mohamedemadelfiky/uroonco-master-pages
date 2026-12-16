// Original bibliographic filters. These checks locate a paper for review.
const studies = {
  bladder: {
    title: 'SWOG S0337 (2018)', pmid: '29801011',
    fields: ['Suspected low-grade non-muscle-invasive bladder tumour', 'Resection setting'],
    question: 'Recurrence after immediate intravesical gemcitabine versus saline after resection.'
  },
  renal: {
    title: 'KEYNOTE-564 survival analysis (2024)', pmid: '38631003',
    fields: ['Clear-cell renal cell carcinoma', 'Surgery completed', 'Increased recurrence risk independently verified against the trial protocol'],
    question: 'Overall survival with adjuvant pembrolizumab versus placebo.'
  },
  prostate: {
    title: 'ProtecT at 15 years (2023)', pmid: '36912538',
    fields: ['PSA-detected localized prostate cancer', 'Age at detection within the 50–69 year recruitment range'],
    question: 'Long-term outcomes after trial-era active monitoring, prostatectomy or radiotherapy.'
  },
  testis: {
    title: 'TRISST (2022)', pmid: '35298280',
    fields: ['Stage I seminoma', 'Orchiectomy completed', 'Surveillance with no adjuvant treatment planned'],
    question: 'Advanced relapse during surveillance with different imaging modalities and schedules.'
  }
};
function assessStudy(moduleName, answers) {
  const study = Object.hasOwn(studies, moduleName) && studies[moduleName];
  if (!study || !Array.isArray(answers) || answers.length !== study.fields.length ||
      Array.from(answers).some(a => !['Yes','No','Unknown',''].includes(a))) {
    return {error:'Invalid study or input set.'};
  }
  const reason = status => study.fields.filter((field, i) => status.includes(answers[i])).join(' · ');
  if (answers.includes('No')) return {status:'Outside selected study descriptors', reason:reason(['No'])};
  if (answers.some(a => !a || a === 'Unknown')) return {status:'Insufficient information', reason:reason(['','Unknown'])};
  return {status:'Source relevant for specialist review', reason:study.question+' Check full eligibility and endpoint definitions in the paper.'};
}
if (typeof module === 'object' && typeof module.exports === 'object') module.exports = {studies, assessStudy};
