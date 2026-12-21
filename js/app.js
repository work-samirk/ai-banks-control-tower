'use strict';
const {agents, connectors, branches} = window.DB;
const day = 86400000, today = Date.UTC(2026, 11, 16, 18, 29, 59, 999);
const amlCaseId = 'FBC-1066';
const amlAgentId = 'a30';
const amlCaseOpened = today - 21 * 3600000;
const amlSources = [
  {
    id:'alerts', title:'Monitoring alert register', source:'Financial Crime Monitoring', connector:'c22',
    reference:'FCM-261216-1847', version:'1', at:amlCaseOpened, scope:'Monitoring alert record',
    fields:[
      ['Subject','Nair Home Supplies · A/C ••3814'],
      ['Grouped alerts','Elevated settlement credits and refund destination mismatch'],
      ['Review window','7 to 13 December 2026'],
      ['Source observation','Both alerts refer to the same merchant settlement account.']
    ]
  },
  {
    id:'transactions', title:'Settlement activity extract', source:'Settlement and refund ledger', connector:'c12',
    reference:'STL-3814-1213', version:'2', at:amlCaseOpened+4680000, scope:'Masked transaction record',
    credits:428000, differentRefunds:2,
    fields:[
      ['Account','A/C ••3814'], ['Review window','7 to 13 December 2026'],
      ['Settlement credits','₹4,28,000 across 18 settlements'],
      ['Refund activity','2 of 11 refunds used a different instrument from the original payment.'],
      ['Record coverage','Settlement and refund entries reconciled for the full review window.']
    ]
  },
  {
    id:'profile', title:'Merchant account profile', source:'Customer and account records', connector:'c02',
    reference:'MER-2840-V3', version:'3', at:amlCaseOpened, scope:'Masked customer record',
    weeklyCredits:161000,
    fields:[
      ['Merchant','Nair Home Supplies · MER ••2840'], ['Account','A/C ••3814'],
      ['Expected activity','Retail sales of home and kitchen goods'],
      ['Usual weekly settlements','₹1,61,000 across the preceding eight comparable weeks'],
      ['Profile coverage','Merchant and settlement account references agree with the alert register.']
    ]
  }
];
const amlClearingConfirmation = {
  id:'clearing-confirmation',title:'Refund clearing confirmation',source:'Payments Operations',connector:'c12',
  reference:'CLR-3814-1213',scope:'Masked clearing advice',
  fields:[
    ['Account','A/C ••3814'],
    ['Original payment references','PAY-••7821 and PAY-••9164'],
    ['Clearing record','Both refunds are linked to their original payments in the clearing ledger.'],
    ['Reviewer check','Compare the clearing references with the two refund rows in the settlement extract.']
  ]
};
const amlStageNames = [
  ['intake','Register alert'], ['sources','Load source records'], ['coverage','Check evidence coverage'],
  ['analyse','Analyse activity'], ['brief','Prepare review brief'], ['handoff','Queue for review']
];
const amlCase = {
  id:amlCaseId, agent:amlAgentId, branch:'governance', name:'Merchant settlement activity review', subject:'Nair Home Supplies',
  owner:'Financial Crime Operations', status:'Needs review', reviewRunId:'RUN-7402',
  summary:'Two related monitoring alerts require a review of settlement credits, refund activity and the merchant’s expected profile.',
  connector:'c22', category:'Financial crime and fraud', at:amlCaseOpened,
  deadline:today+6*3600000, channel:'Transaction monitoring', priority:'High', featured:true
};

function buildAmlRun({id, at, attempt, replayOfRunId, evidenceIds, receivedEvidence, requiresConfirmation=false, timings, queueReview=true}) {
  const stages = [];
  const required=requiresConfirmation?[...amlSources,amlClearingConfirmation]:amlSources;
  const wallStart = performance.now();
  let clock = at;
  function step(index, input, evaluate) {
    const [stageId,label] = amlStageNames[index];
    const startedAt = timings ? clock : at + performance.now() - wallStart;
    const record = evaluate();
    const finishedAt = timings ? startedAt + timings[index] : at + performance.now() - wallStart;
    clock = finishedAt;
    stages.push({id:stageId,label,status:'Completed',startedAt,finishedAt,input,...record});
  }
  function skip(index, reason) {
    const [stageId,label] = amlStageNames[index];
    stages.push({id:stageId,label,status:'Skipped',reason});
  }

  step(0, 'Monitoring alert group FCM-261216-1847', () => ({
    output:'Grouped the related alerts under case '+amlCaseId+'.', evidenceIds:['alerts'], connector:'c22'
  }));
  let evidence;
  step(1, 'Alert, settlement and merchant records in the investigation scope', () => {
    evidence = amlSources.filter(source => evidenceIds.includes(source.id));
    if(receivedEvidence)evidence.push(receivedEvidence);
    return {output:evidence.length+' of '+required.length+' source records loaded.',evidenceIds:evidence.map(source=>source.id)};
  });
  let missing;
  step(2, 'Expected records for the 7 to 13 December review window', () => {
    missing = required.filter(source => !evidence.some(record=>record.id===source.id));
    const ids = evidence.map(source=>source.id);
    if(missing.length) return {status:'Blocked',reason:missing.map(source=>source.title).join(', ')+' was unavailable.',evidenceIds:ids};
    return {output:'The reviewed records cover the full window and refer to the same account.',evidenceIds:ids};
  });

  const result = {dataWindow:'7 to 13 December 2026',requiredRecords:required.length,
    evidenceIds:evidence.map(source=>source.id),missing:missing.map(source=>source.title),findings:[]};
  if(missing.length){
    result.summary='The investigation could not proceed because a required source was unavailable.';
    result.recommendation='Request the '+missing.map(source=>source.title.toLowerCase()).join(' and ')+' before resuming the review.';
    for(let i=3;i<amlStageNames.length;i++) skip(i,'Waiting for the required source record.');
  }else{
    step(3, 'Settlement credits, refund destinations and expected merchant activity', () => {
      const transactions=evidence.find(source=>source.id==='transactions');
      const profile=evidence.find(source=>source.id==='profile');
      const multiple=(transactions.credits/profile.weeklyCredits).toFixed(1);
      result.findings=[
        {title:'Settlement credits above the merchant baseline',detail:'Credits of ₹'+transactions.credits.toLocaleString('en-IN')+' were '+multiple+' times the merchant’s usual weekly settlement value.',evidenceIds:['transactions','profile']},
        {title:'Different refund destinations',detail:transactions.differentRefunds+' refunds went to an instrument different from the original payment. '+
          (receivedEvidence?'The clearing confirmation identifies the original payment references.':'Confirm the merchant’s refund explanation against the ledger.'),
          evidenceIds:receivedEvidence?['transactions',receivedEvidence.id]:['alerts','transactions']}
      ];
      return {output:'Recorded '+result.findings.length+' findings for reviewer verification.',evidenceIds:result.evidenceIds};
    });
    step(4, 'Verified source coverage and case findings from this attempt', () => {
      result.summary='Settlement credits rose above the merchant’s usual range, and two refunds used a different destination from the original payment. '+
        (receivedEvidence?'Payments Operations supplied the original clearing references for reviewer verification.':'The supporting records are available for Financial Crime Operations to review.');
      result.recommendation='Verify the settlement and refund evidence, then record the investigation disposition or request more evidence.';
      result.brief=result.summary+' '+result.recommendation;
      return {output:'Prepared an investigation brief with the review window, findings and evidence references.',evidenceIds:result.evidenceIds,outputRef:id+'/brief'};
    });
    if(queueReview){
      step(5, 'Investigation brief and source references', () => ({
        output:'Review packet ready for Financial Crime Operations.',outputRef:id+'/brief'
      }));
    }else{
      skip(5,'The case keeps its existing disposition or evidence request.');
    }
  }
  const finishedAt=Math.ceil(clock);
  const cost=timings ? (missing.length ? 0.24 : 0.82) : 0;
  return {id,agent:amlAgentId,caseId:amlCaseId,at,finishedAt,attempt,replayOfRunId,workflowVersion:'AML investigation 1.0',
    status:missing.length?'Blocked':'Completed',ms:finishedAt-at,cost,
    connector:'c22',model:'Balanced model',stages,evidence,result};
}
const reportingZone='Asia/Kolkata';
const reportingDayFormat=new Intl.DateTimeFormat('en-GB',{timeZone:reportingZone,day:'numeric',month:'short',year:'numeric'});
const reportDayStart=date=>Date.parse(date+'T00:00:00+05:30');
const reportDate=timestamp=>new Date(timestamp+330*60000).toISOString().slice(0,10);
const regulatoryWorkflows=[
 {id:'regulatory-change',caseId:'FBC-1047',name:'Regulatory Change Monitoring',
  description:'Track publication changes, effective dates and internal obligations.',
  owner:'Service Compliance',action:'Record obligation',review:'Review obligation',version:'Monitoring 1.0'},
 {id:'policy-control',caseId:'FBC-1067',name:'Policy & Control Compliance Review',
  description:'Compare requirements with current policy and technology controls.',
  owner:'Grievance Platform Controls',action:'Assign remediation',review:'Review remediation',version:'Policy and control review 1.0'}
];
const regulatoryWorkflow=id=>regulatoryWorkflows.find(w=>w.id===id);
const isRegulatoryCase=id=>regulatoryWorkflows.some(w=>w.caseId===id);
const regulatoryPublication={
 id:'publication',title:'Complaint handling circular',source:'Regulatory publication register',
 reference:'REG-CM-26-04 §4.2',version:'1',at:Date.UTC(2026,11,11,9),scope:'Publication excerpt',
 publishedOn:'2026-12-11',effectiveDate:'2026-12-28',requiredFields:['original deadline','change reason','approving supervisor'],
 passage:'Keep the original complaint deadline and record the reason and authorising supervisor for each deadline change.',
 fields:[['Publication date','11 December 2026'],['Effective date','28 December 2026'],
  ['Affected processes','Complaints and related deadline changes']]
};
const regulatoryPolicy={
 id:'policy',title:'Customer complaints policy',source:'Controlled policy library',reference:'POL-CC-07 §6.3',
 version:'4',at:Date.UTC(2026,11,12,8),scope:'Current approved policy',recordedFields:['current deadline'],
 passage:'Complaints desk executives may revise the due date after a supervisor review. The current deadline is retained in the case register.',
 fields:[['Policy owner','Service Compliance'],['Approval state','Current version']]
};
const regulatoryControl={
 id:'control',title:'Grievance deadline audit control',source:'Technology control register',reference:'CTRL-CC-19',
 version:'2',at:Date.UTC(2026,11,12,11),scope:'Current technology control',recordedFields:['time','operator ID'],
 passage:'The case tool overwrites the deadline. The audit record captures time and operator ID. It has no original deadline, reason or supervisor fields.',
 fields:[['Control owner','Grievance Platform Controls'],['Mapped surface','Contact centre and digital grievance records']]
};
function buildRegulatoryRun(c,{id,at,attempt=1,replayOfRunId,sources,timings=[420,1160,690,260]}){
 const workflow=regulatoryWorkflow(c.workflowId), monitoring=workflow.id==='regulatory-change';
 const expected=monitoring?[regulatoryPublication]:[regulatoryPublication,regulatoryPolicy,regulatoryControl];
 const evidence=(sources||expected).map(source=>({...source,caseId:c.id,connector:'c23'}));
 const missing=expected.filter(required=>!evidence.some(source=>source.id===required.id&&
  source.version===required.version&&!source.superseded)).map(source=>source.title+' · current version required');
 const publication=evidence.find(source=>source.id==='publication');
 const effectiveDate=publication?.effectiveDate;
 if(monitoring&&publication&&!validReportDate(effectiveDate))missing.push('Unclear effective date · source confirmation required');
 const ready=!missing.length;
 const ids=evidence.map(source=>source.id), owner=workflow.owner;
 const missingFields=source=>publication.requiredFields.filter(field=>!source.recordedFields.includes(field));
 const comparisons=ready&&!monitoring?evidence.filter(source=>['policy','control'].includes(source.id)).map(source=>{
  const omissions=missingFields(source);
  return {title:(source.id==='policy'?'Policy':'Technology control')+(omissions.length?' gap':' aligned'),
   detail:omissions.length?source.reference+' omits '+omissions.join(', ')+'.':source.reference+' records the required audit fields.',
   evidenceIds:['publication',source.id],omissions};
 }):[];
 const gaps=[...new Set(comparisons.flatMap(item=>item.omissions))];
 const findings=ready?(monitoring?[
  {title:'Complaint deadline amendment',detail:publication.passage,evidenceIds:['publication']}
 ]:comparisons):[{title:'Source verification required',detail:missing.join('. '),evidenceIds:ids}];
 const summary=ready?(monitoring?'The publication adds an audit trail requirement for complaint deadline changes. Contact centre and digital grievance operations are in scope.':
  gaps.length?'The current complaints policy and technology control leave a gap in the complaint deadline audit trail.':
  'The current complaints policy and technology control record all fields required in the publication excerpt.'):
  'The source check is unresolved. Confirm the current publication or control record before accepting the proposed action.';
 const notice='Notify grievance teams to keep the original deadline and record the reason and authorising supervisor for revisions from '+(validReportDate(effectiveDate)?reportingDayFormat.format(reportDayStart(effectiveDate)):'the verified effective date')+'.';
 const next=monitoring?'Update the complaint handling checklist, confirm the receiving teams and assign the obligation.':
  gaps.length?'Update the policy and control to record '+gaps.join(', ')+'. Retain an acceptance-test record showing each required field.':'Record the alignment and retain the versioned policy and control evidence.';
 const outputs=ready?(monitoring?[
  ['Effective date',reportingDayFormat.format(reportDayStart(effectiveDate))],['Proposed scope','Contact centre and digital grievance operations'],
  ['Proposed owner',owner],['Draft internal notice',notice],['Follow-up task',next]
 ]:[
  ['Compared records',regulatoryPublication.reference+' · '+regulatoryPolicy.reference+' v4 · '+regulatoryControl.reference+' v2'],
  ['Proposed owner',owner],['Draft remediation',next],['Acceptance evidence','A date-change event retaining both deadlines, reason and supervisor approval.']
 ]):[];
 const recommendation=ready?next:'Request the missing source or confirmation and run the check again.';
 const result={requiredRecords:expected.length,evidenceIds:ids,dataWindow:'Records captured on 11 to 12 December 2026',
  summary,findings,missing,recommendation,outputs,brief:ready?(monitoring?notice+' '+next:next):'',ready};
 const stages=[
  ['retrieve','Retrieve source records','Versioned publication and linked bank records',ids,ids.length?'Captured '+ids.length+' source record(s).':'No sources were captured.'],
  ['assess',monitoring?'Identify obligation':'Compare policy and control',monitoring?'Publication passage, scope and effective date':'Publication, current policy and technology control',ids,ready?findings.map(item=>item.title).join(' · '):missing.join('. ')],
  ['packet',monitoring?'Draft notice and task':'Draft remediation','Cited agent findings',ids,ready?next:''],
  ['review','Prepare for review','Proposed action and assigned owner',[],ready?'Review packet prepared for '+owner+'.':'']
 ];
 let clock=at;
 const trace=stages.map(([step,label,input,evidenceIds,output],i)=>{
  const status=ready||i===0?'Completed':i===1?'Blocked':'Skipped';
  const startedAt=status==='Skipped'?null:clock;
  if(startedAt!==null)clock+=timings[i];
  return {id:step,label,input,evidenceIds,output,status,startedAt,finishedAt:startedAt===null?null:clock,
   connector:i===0?'c23':null,reason:status==='Blocked'?output:status==='Skipped'?'Resolve the source gap before generating a review packet.':null,
   outputRef:status==='Completed'&&i===2?id+'/brief':null};
 });
 return {id,agent:'a32',caseId:c.id,workflowId:workflow.id,workflowVersion:workflow.version,at,finishedAt:clock,
  ms:clock-at,cost:ready ? .66 : .22,attempt,replayOfRunId,status:ready?'Completed':'Blocked',connector:'c23',model:'Balanced model',stages:trace,evidence,result};
}
function regulatoryLinks(){
 return '<div class="regulatory-links">'+regulatoryWorkflows.map(workflow=>'<article><h3>'+
  link(esc(workflow.name),scopedUrl('cases/all',{agent:'a32',workflow:workflow.id}))+'</h3><p>'+esc(workflow.description)+'</p>'+
  link('Open '+esc(workflow.caseId),'case/'+workflow.caseId)+'</article>').join('')+'</div>';
}
const caseReportingTag=id=>({"FBC-1044":"RBI circular evidence","FBC-1047":"RBI circular","FBC-1050":"RBI incident reporting","FBC-1067":"RBI circular"})[id];
function caseHoldingPoint(c,run){
 if(c.status==='Resolved')return {label:'Outcome recorded',action:'View outcome',priority:0,tone:'good'};
 if(!c.owner||/^unassigned$/i.test(c.owner))return {label:'Unassigned owner',action:'Inspect ownership',priority:5,tone:'warn'};
 if(c.status==='Needs review')return {label:'Bank review',action:'Open review',priority:3,tone:'warn'};
 if(c.amlDecision?.action==='return'||c.regulatoryDecision?.action==='return'||['FBC-1044','FBC-1052','FBC-1053'].includes(c.id))
  return {label:'Missing bank evidence',action:'Inspect evidence',priority:4,tone:'warn'};
 if(c.decision==='Returned')return {label:'Returned by reviewer',action:'Inspect case',priority:4,tone:'warn'};
 if(acknowledgementCases.has(c.id))
  return {label:'Bank or provider acknowledgement',action:'Inspect handoff',priority:4,tone:'warn'};
 if(c.status==='Blocked'&&run?.connector&&isTechnicalException(run))
  return {label:run.status==='Failed'?'Execution failed':'Connector or source hold',action:'Inspect trace',priority:4,tone:'bad',trace:true};
 if(c.status==='Blocked')return {label:'Exception under review',action:'Inspect case',priority:4,tone:'warn'};
 if(run?.status==='Running')return {label:'Agent processing',action:'Inspect attempt',priority:0,tone:'violet',trace:true};
 return {label:'Open with owner',action:'Inspect case',priority:0,tone:'gray'};
}
const palette = ['#004cbe','#008e78','#377cdf','#ff9c00','#8055bf','#0278a5'];
const branchIcons=['ContactRound','WalletCards','Files','Sprout','ChartNoAxesCombined','Network','Landmark','ShieldCheck','Server','Building2'];
const scenarios=[
 ['FBC-1042','a20','Unmatched merchant settlement','Settlement Operations','Needs review','A settlement batch for Sharma Book Depot, Kochi differs from the bank ledger by ₹620. A partial refund explains the difference. Check the latest ledger evidence before recording the outcome.','c03','Merchant gateway'],
 ['FBC-1043','a21','Duplicate card debit dispute','Card Disputes','Needs review','A customer reports two debits for one purchase. The processor shows one capture and a subsequent reversal request. The bank posting is still under review.','c14','Card network'],
 ['FBC-1044','a01','Savings applicant address mismatch','Retail Onboarding','Open','The applicant’s verified address differs from their current application. The reviewer needs a fresh document before activation.','c07','Identity evidence'],
 ['FBC-1045','a07','Debit card replacement and controls','Card Servicing','Resolved','The customer confirmed a replacement and a separate online limit. The card processor confirmed the updated service state.','c04','Card controls'],
 ['FBC-1046','a09','Home loan file readiness','Loan Operations','Open','The offer is signed and property evidence is complete. A repayment mandate remains pending before the file can move to release review.','c05','Evidence complete'],
 ['FBC-1047','a32','Updated complaint handling obligation','Regulatory Change','Needs review','A new policy publication changes how complaint deadlines are recorded. Compare the source paragraph and the current policy before assigning an owner.','c23','Triage complete'],
 ['FBC-1048','a18','Insurance policy schedule request','Insurance Services','Open','The bank verified the referral and policy relationship. The insurer has acknowledged the request for a schedule copy.','c20','Same day'],
 ['FBC-1049','a17','Wealth holdings against risk range','Wealth Services','Resolved','Holdings have moved beyond the customer’s approved allocation range. The adviser has reviewed the valuation and recorded the next step.','c19','One business day'],
 ['FBC-1050','a42','Mobile banking incident recovery','Technology Operations','Blocked','Service availability recovered. The incident is waiting for the last recovery acknowledgement from an affected service owner.','c27','High'],
 ['FBC-1051','a27','Refund journal missing at close','Financial Control','Needs review','Payment records for merchant refunds differ from the general ledger close extract. The controller is reviewing the draft correction.','c11','Close'],
 ['FBC-1052','a45','Supplier recovery evidence has expired','Vendor Risk','Open','The renewal review shows expired continuity test evidence. The supplier has been asked to furnish the current test record.','c30','Supplier reviews'],
 ['FBC-1053','a05','Failed payment grievance','Grievance Desk','Open','The customer has a transaction reference but no refund posting. The grievance desk executive is waiting on dispute evidence and a customer-safe status.','c02','Service routing'],
 ['FBC-1054','a22','Payroll payout acknowledgement gap','Cash Management','Blocked','The payout interface accepted most items and returned no acknowledgement for one instruction. The team must check original status before retry.','c15','Bank transfers'],
 ['FBC-1055','a02','Business account mandate verification','Business Onboarding','Needs review','The company resolution requires two signers. The submitted instruction lists one. A bank reviewer must verify mandate evidence before activation.','c07','Identity evidence'],
 ['FBC-1056','a08','Cash machine replenishment variance','Branch Cash Control','Open','A cassette count differs from the previous loading report. Cash Control needs the device journal and the branch cash reconciliation.','c16','Cash review'],
 ['FBC-1057','a10','Credit file income evidence review','Credit Risk','Needs review','The application has conflicting income records. The bank reviewer must review the approved consent scope and current evidence before deciding.','c08','Evidence complete'],
 ['FBC-1058','a15','Trade document value discrepancy','Trade Services','Needs review','The invoice amount differs from the payment instruction. Trade Services is comparing the effective document version and the bank record.','c17','Two business days'],
 ['FBC-1059','a23','Partner permission review','Partner Operations','Open','A partner process changed its data access requirements. The bank must compare the new request with the accepted agreement.','c21','Bank transfers'],
 ['FBC-1060','a24','Funding variance against forecast','Treasury Desk','Needs review','The midday position moved below the funding threshold. Treasury must verify the latest balance and forecast assumptions.','c18','Midday'],
 ['FBC-1061','a28','Card usage alert linked to dispute','Fraud Operations','Open','An existing case contains an unusual card authorisation signal. The fraud team is reviewing linked evidence before deciding an intervention.','c04','Alert received'],
 ['FBC-1062','a38','Lending model evaluation exception','Model Risk','Needs review','A review found inconsistent outcomes in one borrower cohort. Model Risk must review the evaluation results before clearing the change.','c26','Reviewer decision'],
 ['FBC-1063','a43','Withdrawn data consent follow-up','Privacy Operations','Blocked','The customer withdrew consent. The bank recorded the request and is waiting for a processor acknowledgement.','c28','Moderate'],
 ['FBC-1064','a47','Duplicate invoice coding review','Finance Operations','Open','A submitted invoice matches a previously recorded expense. The finance team is checking the reference and document provenance.','c30','Expense exceptions'],
 ['FBC-1065','a48','Certification renewal evidence','People Operations','Resolved','The line manager confirmed a valid renewal and the learning system returned the accepted record.','c29','Certification checks']
];
const presenterPeople=Object.freeze({
 Leadership:{name:'Meera Nair',team:'Executive supervision',initials:'MN'},
 'Operations reviewer':{name:'Arjun Menon',team:'Settlement Operations',initials:'AM'},
 'Technology operator':{name:'Divya Pillai',team:'Technology Operations',initials:'DP'},
 'Bank admin':{name:'Rahul Varghese',team:'Access administration',initials:'RV'}
});
const specialistPresenters=Object.freeze({
 'retail-review':{name:'Kavya Iyer',team:'Retail Onboarding',initials:'KI',role:'Operations reviewer'},
 'aml-review':{name:'Faisal Rahman',team:'Financial Crime Operations',initials:'FR',role:'Operations reviewer'},
 'service-compliance':{name:'Nisha Rao',team:'Regulatory Change',initials:'NR',role:'Operations reviewer'},
 'compliance-assurance':{name:'Anjali Thomas',team:'Compliance Assurance',initials:'AT',role:'Operations reviewer'},
 'card-review':{name:'Rohan Shah',team:'Card Disputes',initials:'RS',role:'Operations reviewer'},
 'financial-control':{name:'Vikram Bhat',team:'Financial Control',initials:'VB',role:'Operations reviewer'}
});
const resolvePresenter=id=>Object.hasOwn(presenterPeople,id)?{...presenterPeople[id],role:id}:specialistPresenters[id];
function presenterPerson(role){return role?resolvePresenter(role)||resolvePresenter('Leadership'):
 resolvePresenter(state.presenterId)||resolvePresenter(state.role)||resolvePresenter('Leadership');}
const reviewerForCase=c=>[...Object.keys(presenterPeople),...Object.keys(specialistPresenters)].map(resolvePresenter).find(p=>p.role!=='Leadership'&&p.team===c?.owner);
function assignedReviewerCanDecide(c){
 if(window.phase7Operations?.ownsCase(c))return window.phase7Operations.canDecide(c);
 if(window.phase7Budgets?.ownsCase(c))return window.phase7Budgets.canDecide(c);
 if(window.phase6Autonomy?.ownsCase(c))return window.phase6Autonomy.canDecide(c);
 if(window.phase5Builder?.ownsCase(c))return window.phase5Builder.canDecide(c);
 return state.role!=='Leadership'&&Boolean(c?.owner)&&presenterPerson().team===c.owner;
}
const stateKey='federal-control-tower-v2-demo-r2';
const amlStateKey='federal-control-tower-aml-v1';
const defaults = {range:30,role:'Leadership',presenterId:'',assistantOpen:false,overrides:{},deploy:{},audit:[],grants:[],trusted:true,runUpdates:{},extraRuns:[],createdCases:[],savedScopes:{},functionsExpanded:false};
let state={...defaults};
try {state={...defaults,...JSON.parse(localStorage.getItem(stateKey)||'{}'),assistantOpen:false}} catch {}
function persist(){
 window.phase7Budgets?.reconcileMeter();
 const regulatoryStored=Boolean(readRegulatoryState());
 const overrides={...state.overrides};
 delete overrides[amlCaseId];
 if(regulatoryStored)for(const workflow of regulatoryWorkflows)delete overrides[workflow.caseId];
 const otherRuns=state.extraRuns.filter(run=>run.caseId!==amlCaseId&&(!regulatoryStored||!isRegulatoryCase(run.caseId)));
 const otherEvents=state.audit.filter(event=>event.target!==amlCaseId&&(!regulatoryStored||!isRegulatoryCase(event.target)));
 try{localStorage.setItem(stateKey,JSON.stringify({...state,overrides,extraRuns:otherRuns,audit:otherEvents}));}catch{}
}
// Adapt previously stored receipts and audit descriptions to the current UI vocabulary.
const displayLabels=Object.freeze({Proposed:'Available',Simulated:'Tested'});
const displayStatus=label=>displayLabels[label]||label;
function refreshStoredText(text){
 if(typeof text!=='string')return text;
 return text.replace(/the sandbox recorded the receipt/gi,'recorded the receipt')
  .replace(/Sandbox bank receipt/g,'Bank receipt')
  .replace(/sandbox release 2\.0/gi,'Deployment updated')
  .replace(/internal sandbox queue/gi,'internal review queue')
  .replace(/Sandbox sample · /g,'').replace(/Agent sandbox/g,'Agent test')
  .replace(/sandbox replay/gi,'replay').replace(/sandbox request/gi,'bank request')
  .replace(/sandbox case/gi,'case').replace(/Agent sample case/gi,'Agent test case')
  .replace(/proposed outcome/gi,'outcome').replace(/candidate provider/gi,'integration provider');
}
for(const item of [...Object.values(state.overrides),...state.audit,...state.createdCases]){
 for(const key of ['action','detail','receipt','summary','name','channel'])if(item?.[key])item[key]=refreshStoredText(item[key]);
}
function catalogueAgents(){return [...agents,...(window.phase5Builder?.catalogue()||[])];}
function agent(id){return agents.find(a=>a.id===id)||window.phase5Builder?.lookupAgent(id);}
function branch(id){return branches.find(b=>b.id===id)}
function connector(id){return connectors.find(c=>c.id===id)}
const fixtureAgents=new Set(scenarios.map(x=>x[1]));
const acknowledgementCases=new Set(['FBC-1050','FBC-1054','FBC-1063']);
const deploymentStates=Object.freeze({Active:'Live',Configured:'Approval',Proposed:'Not deployed',Available:'Not deployed',Stopped:'Paused'});
const normalizeDeployment=value=>deploymentStates[value]||value;
function baseDeployment(id){
 const stateValue=window.phase5Builder?.lookupAgent(id)?.lifecycle||state.deploy[id];
 return stateValue?normalizeDeployment(stateValue):fixtureAgents.has(id)?'Live':'Not deployed';
}
function deployment(id){
 const base=baseDeployment(id);
 return ['Live','Shadow'].includes(base)&&window.phase7Operations?.holdsAgent(id)?'Paused':base;
}
function deploymentChip(id){
 const current=deployment(id);
 return current==='Not deployed'?'<span class="p6-not-deployed">Not deployed</span>':badge(current,
  ({Live:'good',Shadow:'violet',Approval:'warn',Paused:'warn',Draft:'gray'})[current]||'gray');
}
function agentPauseRecord(id){
 return window.phase7Operations?.pauseRecord?.(id)||window.phase5Builder?.lookupAgent(id)?.pauseRecord||state.pausedAgents?.[id]||null;
}
function pauseCopy(id){
 const pause=agentPauseRecord(id);
 return pause?'<small class="p6-pause-note">'+esc((pause.by||'Bank staff')+' · '+(pause.reason||'Paused by the bank'))+'</small>':'';
}
const caseBase=scenarios.map(([id,agentId,name,owner,status,summary,conn,category],i)=>({
 id,agent:agentId,name,owner,status,summary,connector:conn,category,branch:agent(agentId).branch,at:today-(1+i%5)*day-(i+1)*1200000,
 ...(status==='Resolved'?{resolvedAt:today-(i%5)*day-(i+1)*1200000-1800000,verifiedOutcome:true}:{}),
 deadline:today+(i%4-1)*day+3600000, channel:['Bank app','Operations','Branch','Contact centre'][i%4],priority:i%4===0?'High':'Standard',featured:true
}));
for(const [i,a] of agents.entries()){
  if(!fixtureAgents.has(a.id)) continue;
  const b=branch(a.branch);
  for(let n=0;n<23;n++){
    const v=i*113+n*17, offset=(n*7+i)%30;
    const status=v%13===0?'Blocked':v%9===0?'Needs review':v%7===0?'Open':'Resolved';
    const opened=today-offset*day-(v%560+30)*60000;
    const proposedResolution=opened+((v%40)+2)*1800000;
    const resolvedAt=proposedResolution<=today?proposedResolution:null;
    caseBase.push({id:'FBC-'+String(1200+i*27+n),agent:a.id,branch:a.branch,name:a.workflow,owner:scenarios.find(x=>x[1]===a.id)[3],status,
      summary:a.example,connector:a.dependencies[(n+i)%a.dependencies.length],category:b.chartLabels[(n+i)%b.chartLabels.length],
      at:opened, ...(status==='Resolved'?{resolvedAt,verifiedOutcome:true}:{}),deadline:v%17===0?null:opened+(v%6+1)*4*3600000,channel:['Bank app','Operations','Branch','Contact centre'][v%4],priority:v%8===0?'High':'Standard',featured:false
    });
  }
}
const runBase=caseBase.flatMap((c,i)=>{
 const a=agent(c.agent), at=c.at+120000;
 const primaryStatus=c.status==='Resolved'?'Completed':c.status==='Needs review'?'Waiting review':c.status==='Blocked'?'Blocked':'Running';
 const main={id:'RUN-'+String(5100+i*3),agent:c.agent,caseId:c.id,status:primaryStatus,cost: Number((.42 + i%17*.19).toFixed(2)),ms:650+(i*83)%9500,at,connector:c.connector,model:i%4?'Balanced model':'Fast model',attempt:1,bankHold:acknowledgementCases.has(c.id)};
 if(c.id==='FBC-1042'||i%11===0) return [{...main,id:'RUN-'+String(5101+i*3),status:'Failed',attempt:1,at:at-60000,ms:8000,cost:.19},{...main,attempt:2}];
 return [main];
});
caseBase.push(amlCase);
fixtureAgents.add(amlAgentId);
runBase.push(
 buildAmlRun({id:'RUN-7401',at:amlCaseOpened+240000,attempt:1,evidenceIds:['alerts','profile'],timings:[280,2120,555]}),
 buildAmlRun({id:'RUN-7402',at:amlCaseOpened+4800000,attempt:2,replayOfRunId:'RUN-7401',evidenceIds:['alerts','transactions','profile'],timings:[300,2380,510,4260,1530,320]})
);
const monitoringCase=caseBase.find(c=>c.id==='FBC-1047');
Object.assign(monitoringCase,{workflowId:'regulatory-change',category:'Regulatory monitoring',reviewRunId:'RUN-7411',
 summary:'A versioned complaint handling publication adds a deadline-change audit requirement. Review the clause, effective date and internal follow-up.'});
const complianceCase={...monitoringCase,id:'FBC-1067',name:'Complaint deadline policy and control gap',
 workflowId:'policy-control',category:'Policy and control review',reviewRunId:'RUN-7413',owner:'Compliance Assurance',
 at:Date.UTC(2026,11,13,6),deadline:Date.UTC(2026,11,17,10),
 summary:'Compare the publication with the current complaints policy and technology control, then verify and assign the remediation.'};
caseBase.push(complianceCase);
runBase.push(
 buildRegulatoryRun(monitoringCase,{id:'RUN-7411',at:monitoringCase.at+180000,attempt:2,replayOfRunId:'RUN-5115'}),
 buildRegulatoryRun(complianceCase,{id:'RUN-7412',at:complianceCase.at+180000,attempt:1,
  sources:[regulatoryPublication,regulatoryPolicy,{...regulatoryControl,version:'1',superseded:true}]}),
 buildRegulatoryRun(complianceCase,{id:'RUN-7413',at:complianceCase.at+3600000,attempt:2,replayOfRunId:'RUN-7412',
  timings:[510,2180,960,310]})
);
window.phase6Data.updateConnectors(connectors);
window.phase6Data.rebalanceCases(caseBase,agents,connectors);
window.phase6Data.rebalanceRuns(runBase,caseBase);
function allCases(){
 const unique=new Map([...caseBase,...state.createdCases,...(window.phase5Builder?.approvalCases()||[]),...(window.phase6Autonomy?.reviewCases()||[]),
  ...(window.phase7Operations?.approvalCases()||[]),...(window.phase7Budgets?.approvalCases()||[])].map(c=>[c.id,{...c,...state.overrides[c.id]}]));
 const rows=[...unique.values()].sort((a,b)=>b.at-a.at);
 return window.phase7Operations?.pinVersions(rows)||rows;
}
function allRuns(){
 return [...runBase,...state.extraRuns,...(window.phase5Builder?.runs()||[])].map(run=>{
  const update=state.runUpdates[run.id];
  if(!update)return run;
  // Legacy case decisions updated the displayed run state. Preserve the underlying technical state for reporting.
  return {...run,...update,technicalStatus:run.status==='Waiting review'?run.status:update.status||run.status};
 }).map(run=>window.workedBankTraces?.enrich(run)||run).sort((a,b)=>b.at-a.at);
}
const technicalRunStatus=run=>run.technicalStatus||run.status;
const isTechnicalException=run=>technicalRunStatus(run)==='Failed'||
 technicalRunStatus(run)==='Blocked'&&!run.bankHold;

const initialReportingCutoff=Date.parse('2026-12-18T23:59:59.999+05:30');
const reportPresets=[['7','Last 7 days'],['30','Last 30 days'],['mtd','Month to date'],['custom','Custom dates']];
function validReportDate(value){
 return /^\d{4}-\d{2}-\d{2}$/.test(value||'')&&Number.isFinite(reportDayStart(value))&&reportDate(reportDayStart(value))===value;
}
function validReportDates(from,through){return validReportDate(from)&&validReportDate(through)&&from<=through;}
function reportingClock(){return initialReportingCutoff;}
function reportingSelection(){
 const saved=state.reporting||{period:String(state.range)=== '7'?'7':'30'};
 if(saved.period==='custom'&&validReportDates(saved.from,saved.through))return saved;
 return {period:reportPresets.slice(0,3).some(([id])=>id===saved.period)?saved.period:'30'};
}
function reportingWindow(query){
 const {period,from,through}=reportingSelection(), clock=reportingClock();
 const last=reportDate(clock), lastStart=reportDayStart(last);
 const first=period==='mtd'?reportDayStart(last.slice(0,7)+'-01'):lastStart-(Number(period)-1)*day;
 const start=period==='custom'?reportDayStart(from):first;
 const end=period==='custom'?reportDayStart(through)+day:lastStart+day;
 const bucket=query?.get('bucket');
 let lower=start,upper=end;
 if(validReportDate(bucket)){
  lower=Math.max(start,reportDayStart(bucket));
  upper=Math.min(end,reportDayStart(bucket)+day);
 }else if(/^\d{4}-\d{2}$/.test(bucket||'')&&validReportDate(bucket+'-01')){
  const month=reportDayStart(bucket+'-01');
  lower=Math.max(start,month);
  upper=Math.min(end,reportDayStart(reportDate(month+32*day).slice(0,7)+'-01'));
 }
 return {start:lower,end:upper,clock,current:lower<=clock&&upper>clock,
  includeReviewActivity:period!=='custom'&&!bucket&&upper>clock,from:reportDate(start),through:reportDate(end-day),period};
}
const inReportingWindow=(time,window)=>Number.isFinite(time)&&time>=window.start&&
 (time<window.end||window.includeReviewActivity&&time>initialReportingCutoff);
function reportingLabel(window=reportingWindow()){
 if(window.start>=window.end)return 'Outside the selected dates';
 return (window.end-window.start===day
  ?reportingDayFormat.format(window.start)
  :reportingDayFormat.formatRange(new Date(window.start),new Date(window.end-1)).replace(/\s*[\u2013\u2014]\s*/u,' to '))+' IST';
}
function verifiedResolution(c){
 if(c.status!=='Resolved')return null;
 if(Number.isFinite(c.resolvedAt)&&c.resolvedAt>=c.at&&(c.verifiedOutcome||c.decision==='Approved'&&c.receipt))return c.resolvedAt;
 if(c.decision!=='Approved'||!c.receipt)return null;
 const legacy=state.audit.find(e=>e.target===c.id&&e.action==='Bank outcome approved'&&e.detail===c.receipt);
 const recorded=Date.parse(legacy?.at);
 return Number.isFinite(recorded)&&recorded>=c.at?recorded:null;
}
const knownDeadline=c=>Number.isFinite(c.deadline);
const endSnapshot=window=>Math.min(window.clock,window.end-1);
const caseOverdue=(c,clock)=>c.status!=='Resolved'&&knownDeadline(c)&&c.deadline<clock;
function caseCohorts(window=reportingWindow(),scope={},source=allCases()){
 const records=source.filter(c=>(!scope.branch||scope.branch===c.branch)&&(!scope.agent||scope.agent===c.agent)&&(!scope.workflow||scope.workflow===c.workflowId));
 const opened=records.filter(c=>inReportingWindow(c.at,window));
 const concluded=records.filter(c=>inReportingWindow(verifiedResolution(c),window));
 const deadlines=concluded.filter(knownDeadline);
 const open=window.current?records.filter(c=>c.status!=='Resolved'&&
  (c.at<=endSnapshot(window)||window.includeReviewActivity&&c.at>initialReportingCutoff)):null;
 return {opened,concluded,deadlines,onTime:deadlines.filter(c=>verifiedResolution(c)<=c.deadline),open,
  overdue:open?.filter(c=>caseOverdue(c,endSnapshot(window)))??null};
}
function casesInWindow(window=reportingWindow()){
 const cohorts=caseCohorts(window);
 return Array.from(new Map([...cohorts.opened,...cohorts.concluded,...(cohorts.open||[])].map(c=>[c.id,c])).values());
}
function runsInWindow(window=reportingWindow()){
 return allRuns().filter(r=>inReportingWindow(r.at,window));
}
function reportBuckets(window){
 const monthly=(window.end-window.start)/day>35;
 const buckets=[];
 for(let start=window.start;start<window.end;){
  const date=reportDate(start);
  const nextMonth=reportDayStart(reportDate(reportDayStart(date.slice(0,7)+'-01')+32*day).slice(0,7)+'-01');
  const end=Math.min(window.end,monthly?nextMonth:start+day);
  buckets.push({start,end,key:monthly?date.slice(0,7):date,label:new Intl.DateTimeFormat('en-IN',{
   timeZone:reportingZone,month:'short',...(monthly?{year:'2-digit'}:{day:'numeric'})
  }).format(start)});
  start=end;
 }
 return buckets;
}
function staffTime(c){
 const effort=c.humanEffort, baseline=c.manualBaseline;
 if(verifiedResolution(c)===null||!baseline?.approvedBy||!baseline.reference||!baseline.workflowVersion||
    baseline.workflowVersion!==effort?.workflowVersion||
    ![baseline.minutes,effort.reviewMinutes,effort.reworkMinutes].every(n=>Number.isFinite(n)&&n>=0))return null;
 return baseline.minutes-effort.reviewMinutes-effort.reworkMinutes;
}
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const notificationBell='<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21a2 2 0 0 0 4 0"/>';
const icon=n=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+
 (n==='Bell'?notificationBell:ASSETS.icons[n]||ASSETS.icons.Activity)+'</svg>';
const rupee=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const meteredSpendValue=paise=>paise===null?'<span title="No metered charges were recorded for this selection.">Unavailable</span>':rupee(paise/100);
const number=n=>Number(n).toLocaleString('en-IN');
const at=t=>new Date(t).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:reportingZone});
const time=t=>new Date(t).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:reportingZone});
const pct=(n,total)=>total?Math.round(100*n/total)+'%':'Unavailable';
const count=(rows,test)=>rows.filter(test).length;
const get=id=>document.getElementById(id);
const head=(title,detail,actions='',eyebrow='')=>'<div class="page-head"><div class="page-intro">'+(eyebrow?'<div class="eyebrow">'+eyebrow+'</div>':'')+'<h1>'+title+'</h1><p>'+detail+'</p></div><div class="actions">'+actions+'</div></div>';
const link=(label,route)=>'<a class="text-link" href="#'+esc(route)+'">'+label+'</a>';
const btn=(label,action,arg='',variant='')=>'<button type="button" class="btn '+esc(variant)+'" data-act="'+esc(action)+'" data-arg="'+esc(arg)+'">'+label+'</button>';
const badge=(label,tone='')=>{
 const colors={Healthy:'good',Resolved:'good',Completed:'good',Active:'good',Verified:'good',Approved:'good',Connected:'good','Needs review':'warn','Waiting review':'warn',Pending:'warn',Degraded:'warn',Open:'gray',Failed:'bad',Blocked:'bad',Denied:'bad',Revoked:'bad',Suspended:'bad',Proposed:'gray',Paused:'warn',Running:'violet',Simulated:'violet'};
 return '<span class="badge '+esc(tone||colors[label]||'')+'">'+esc(displayStatus(label))+'</span>';
};
const section=(title,body,detail='',action='')=>'<section class="panel"><div class="panel-head"><div><h2>'+title+'</h2>'+(detail?'<p>'+detail+'</p>':'')+'</div>'+action+'</div>'+body+'</section>';
const empty=(msg)=>'<div class="empty">'+esc(msg)+'</div>';
const table=(headers,rows)=>rows.length?'<div class="table-wrap" tabindex="0"><table><thead><tr>'+headers.map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty('No records match these filters.');
const opt=(values,select)=>values.map(v=>{const [k,l]=Array.isArray(v)?v:[v,v];return '<option value="'+esc(k)+'" '+(String(k)===String(select)?'selected':'')+'>'+esc(l)+'</option>'}).join('');
const select=(name,values,value)=>'<select aria-label="'+esc(name)+'" data-filter="'+esc(name)+'">'+opt(values,value)+'</select>';
const glyph=(n,tone='')=>'<span class="glyph '+tone+'">'+icon(n)+'</span>';
const kv=(records)=>'<dl>'+records.map(([k,v])=>'<div class="kv"><dt>'+esc(k)+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
const actionLink=(name,route,variant='')=>'<a class="btn '+variant+'" href="#'+esc(route)+'">'+name+'</a>';
function metric(label,value,description,ico,route='',tone=''){
 const body='<div class="between"><span class="kpi-label">'+label+'</span>'+glyph(ico,tone)+'</div><span class="kpi-value">'+value+'</span><small>'+description+'</small>';
 return route?'<a class="kpi" href="#'+esc(route)+'">'+body+'</a>':'<div class="kpi">'+body+'</div>';
}
const chartDb=[];
function plot(series,labels,height=185,hasFallback=true){
 const ix=chartDb.push({series,labels})-1;
 const key=series.map((a,i)=>'<span><i style="background:'+palette[i]+'"></i>'+esc(a.name)+'</span>').join('');
 const description=labels.map((v,i)=>v+' · '+series.map(s=>s.name+' '+(s.values[i]===null?'Unavailable':number(s.values[i]||0))).join(', ')).join('<br>');
 return '<div class="chart-area"><canvas class="chart-box" style="height:'+height+'px" data-chart="'+ix+'" aria-label="'+esc(series.map(s=>s.name).join(' and ')+' by period')+'" role="img"></canvas><div class="legend">'+key+'</div>'+(hasFallback?'<details class="chart-fallback"><summary>Chart data</summary><p>'+description+'</p></details>':'')+'</div>';
}
function spark(values,color='#004cbe'){
 const v=values.length?values:[0,0], max=Math.max(1,...v), ix=chartDb.push({series:[{name:'Trend',values:v}],labels:[],mini:true,color,max})-1;
 return '<canvas class="spark" data-chart="'+ix+'" aria-hidden="true"></canvas>';
}
function drawCharts(){
 document.querySelectorAll('canvas[data-chart]').forEach(canvas=>{
  const config=chartDb[Number(canvas.dataset.chart)], w=canvas.clientWidth,h=canvas.clientHeight;if(!config||!w||!h)return;
  const {series,labels,mini,color}=config, d=Math.min(devicePixelRatio||1,2), c=canvas.getContext('2d');
  canvas.width=w*d;canvas.height=h*d;c.scale(d,d);
  const r=w-(mini?3:26),t=mini?2:11,b=h-(mini?3:21),len=series[0].values.length;
  const dataValues=series.flatMap(item=>item.values).filter(Number.isFinite);
  const min=Math.min(0,...dataValues);
  const step=Math.max(.01,Math.ceil((Math.max(1,...dataValues)-min)*25)/100);
  c.font='10px system-ui'; c.fillStyle='#566b85';c.strokeStyle='#e0e9f4';
  const tickLabel=j=>number(Math.round((min+j*step)*100)/100);
  const l=mini?3:Math.ceil(Math.max(...[0,1,2,3,4].map(j=>c.measureText(tickLabel(j)).width)))+8;
  const x=i=>len===1?(l+r)/2:l+(r-l)*i/(len-1),y=v=>b-(b-t)*(v-min)/(step*4);
  if(!mini)for(let j=0;j<=4;j++){const value=min+j*step,p=y(value);c.beginPath();c.moveTo(l,p);c.lineTo(r,p);c.stroke();c.fillText(tickLabel(j),1,p+3)}
  series.forEach(({values},si)=>{
   c.beginPath();
   values.forEach((v,i)=>{
    if(v===null)return;
    if(i===0||values[i-1]===null)c.moveTo(x(i),y(v));else c.lineTo(x(i),y(v));
   });
   c.strokeStyle=color||palette[si];c.lineWidth=mini?1.6:2.5;c.stroke();
   if(si===0&&!mini&&!values.includes(null)){
    c.lineTo(x(values.length-1),y(0));c.lineTo(x(0),y(0));c.closePath();
    const g=c.createLinearGradient(0,t,0,b);g.addColorStop(0,'#3987ee38');g.addColorStop(1,'#3987ee05');c.fillStyle=g;c.fill();
   }
   if(!mini)values.forEach((v,i)=>{if(v!==null){c.beginPath();c.arc(x(i),y(v),2.9,0,2*Math.PI);c.fillStyle=palette[si];c.fill();}});
  });
  if(!mini){
   c.fillStyle='#536a84';c.textAlign='center';
   const tickWidth=Math.max(42,...labels.map(label=>c.measureText(label).width+10));
   const divisions=Math.min(len-1,Math.max(1,Math.floor((r-l)/tickWidth)));
   const indices=new Set(Array.from({length:divisions+1},(_,i)=>Math.round(i*(len-1)/Math.max(1,divisions))));
   indices.forEach(i=>{if(labels[i])c.fillText(labels[i],x(i),h-4)});
  }
 });
}
function bars(items){
 const max=Math.max(1,...items.map(x=>x[1]));
 return '<div class="bars">'+items.map(([label,value,route],i)=>{
  const inner='<div class="between"><span>'+esc(label)+'</span><b>'+number(value)+'</b></div><div class="track"><i style="width:'+100*value/max+'%;background:'+palette[i%palette.length]+'"></i></div>';
  return route?'<a class="bar-row" href="#'+esc(route)+'">'+inner+'</a>':'<div class="bar-row">'+inner+'</div>';
 }).join('')+'</div>';
}
let route='overview',tab='overview',sub='',extra='',params=new URLSearchParams();
let page=0;
const compactLayout=matchMedia('(max-width: 767px)');
const phoneTabs=[['overview','Control Tower','LayoutDashboard'],['functions','Functions','Landmark'],['cases','Cases','ClipboardList'],['marketplace','Professional Agents','Blocks'],['more','More','Ellipsis']];
const phoneTabMemory=new Map();
let restoreTabPosition=null, restoreFilter=null;
const currentHash=()=>route+(params.size?'?'+params.toString():'');
const phoneSection=()=>phoneTabs.some(([id])=>id===homeWorkspace(tab))?homeWorkspace(tab):'more';
function reportingControls(){
 const window=reportingWindow();
 return '<form class="reporting-scope" aria-label="Reporting dates" data-report-scope>'+
  '<label><span>Period</span><select data-report-period>'+opt(reportPresets,window.period)+'</select></label>'+
  '<div class="reporting-dates"'+(window.period==='custom'?'':' hidden')+'>'+
  '<label><span>From</span><input type="date" name="from" value="'+esc(window.from)+'"></label>'+
  '<label><span>Through</span><input type="date" name="through" value="'+esc(window.through)+'"></label>'+
  '<button type="submit" class="btn">Apply dates</button></div>'+
  '<span class="reporting-window">'+esc(reportingLabel(window))+'</span><span class="reporting-refresh">Bank snapshot '+esc(reportingDayFormat.format(reportingClock()))+' IST</span><span class="reporting-error" role="alert"></span></form>';
}
function saveReportSelection(selection){
 state.reporting=selection;
 const dateKeys=['period','from','through','bucket'];
 for(const key of dateKeys)params.delete(key);
 const previousQueue=params.get('fromQueue');
 if(previousQueue?.startsWith('cases/')){
  const [path,query]=previousQueue.split('?'), saved=new URLSearchParams(query);
  for(const key of dateKeys)saved.delete(key);
  params.set('fromQueue',saved.size?path+'?'+saved:path);
 }
 history.replaceState(history.state,'','#'+currentHash());
 persist();page=0;
 const scroll=scrollY;
 render();
 document.querySelector('[data-report-period]')?.focus({preventScroll:true});
 window.scrollTo(0,scroll);
}
function readReportBookmark(query){
 const period=query.get('period'), from=query.get('from'), through=query.get('through');
 const selection=validReportDates(from,through)?{period:'custom',from,through}:['mtd','7','30'].includes(period)?{period}:null;
 if(!selection)return;
 state.reporting=selection;
 persist();
}
const filters={};
function readRoute(){
 const requested=location.hash.slice(1)||'overview';
 const agentPage=window.recordPreview?.catalogueAgentPage(requested);
 if(agentPage)history.replaceState(history.state,'','#'+agentPage);
 const [p,q]=(agentPage||requested).split('?');[tab,sub='',extra='']=p.split('/');params=new URLSearchParams(q||'');
 if(tab==='infra'&&['usage','budget'].includes(sub)){
  tab='operations';sub=sub==='budget'?'budget':'';extra='';
  history.replaceState(null,'','#'+[tab,sub].filter(Boolean).join('/')+(params.size?'?'+params:''));
 }
 route=[tab,sub,extra].filter(Boolean).join('/');page=0;
 readReportBookmark(params);
}
function caseLocation(values={}){
 const fromQueue=params.get('fromQueue');
 return fromQueue&&/^cases\/(all|approvals|overdue|blocked|mine|due)(\?|$)/.test(fromQueue)?{...values,fromQueue}:values;
}
function caseScopedUrl(path,values={}){
 const scope=caseLocation(values);
 return Object.keys(scope).length?scopedUrl(path,scope):path;
}
function caseReviewRoute(id){
 const fromQueue=tab==='cases'?currentHash():params.get('fromQueue');
 return fromQueue?scopedUrl('case/'+id+'/approvals',{fromQueue}):'case/'+id+'/approvals';
}
function go(next){
 const value=next.startsWith('#')?next.slice(1):next;
 if(window.recordPreview?.follow(value))return;
 if(location.hash==='#'+value){readRoute();render();scrollLegacySection();}
 else location.hash=value;
}
function navGroup(current){
 return ({function:'functions',case:'cases',run:'runs',agent:'marketplace',connector:'integrations'})[current]||current;
}
function tabs(items,active,scopes={}){
 const stem=['function','case','run','agent','connector'].includes(tab)?tab+'/'+sub:tab;
 return '<nav class="tabs" aria-label="Workspace sections">'+items.map(([id,name])=>{
  const path=scopes[id]?scopedUrl(stem+'/'+id,scopes[id]):stem+'/'+id;
  return '<a href="#'+esc(path)+'" class="tab-link '+(active===id?'selected':'')+'" '+(active===id?'aria-current="page"':'')+'>'+esc(name)+'</a>';
 }).join('')+'</nav>';
}
function sampleSeries(records,check,field='at'){
 const buckets=reportBuckets(reportingWindow());
 return {labels:buckets.map(bucket=>bucket.label),
  values:buckets.map(bucket=>count(records,r=>check(r)&&inReportingWindow(r[field],bucket)))};
}
function casesUrl(key,value){return 'cases/all?'+new URLSearchParams({[key]:value})}
function runsUrl(key,value){return 'runs/all?'+new URLSearchParams({[key]:value})}
function scopedUrl(view,scope){return view+'?'+new URLSearchParams(scope)}
function caseRows(rows){
 return table(['Case','Function','Status','Owner','Opened'],rows.map(c=>[link('<b>'+esc(c.id)+'</b> · '+esc(c.name),'case/'+c.id),esc(branch(c.branch).short),badge(c.status),esc(c.owner),at(c.at)]));
}
function runRows(rows){
 return table(['Run','Agent','Status','Connector','Execution','Cost'],rows.map(r=>[link(r.id,'run/'+r.id),link(esc(agent(r.agent).name),'agent/'+r.agent),badge(r.status),link(esc(connector(r.connector).name),'connector/'+r.connector),esc((r.ms/1000).toFixed(1))+' s',rupee(r.cost)]));
}
function pager(total,limit){
 const pages=Math.max(1,Math.ceil(total/limit));return pages===1?'':'<div class="actions pagination">'+(page>0?btn('Previous','page',-1):'')+'<output>Page '+(page+1)+' of '+pages+'</output>'+(page+1<pages?btn('Next','page',1):'')+'</div>';
}
function connectorRecord(id){
 const updated=window.phase7Surfaces?.record('connector',id,{panel:true});
 if(updated)return updated;
 const c=connector(id);if(!c)return null;
 const related=catalogueAgents().filter(a=>a.dependencies.includes(c.id));
 const scope=reportingWindow(), rs=runsInWindow(scope).filter(r=>r.connector===c.id);
 const systems=related.map(a=>[link(esc(a.name),'agent/'+a.id),esc(branch(a.branch).short),deploymentChip(a.id),
  link('Read and action limits','agent/'+a.id+'/dependencies')]);
 const profile='<div id="connector-profile" class="phase5-anchored grid grid-2">'+
  section('Connection profile',kv([['Health',badge(c.health)],['Bank owner',esc(c.owner)],['Provider',esc(c.provider)],
   ['Last reported event',esc(c.ago)],['Typical elapsed time',c.latency?number(c.latency)+' ms':'Awaiting setup']]))+
  section('Evidence and actions',kv([['Permitted evidence',esc(c.read)],['Controlled actions and receipt',esc(c.write)],
   ['Integration requirements',esc(c.summary)]]))+'</div>';
 const ctx=context();
 const deliveries=window.platformViews.deliveryRecords(ctx).filter(item=>item.connector===c.id);
 const history='<div id="connector-activity" class="phase5-anchored">'+
  section('Connection activity',kv([['Calls in period',number(rs.length)],['Last reported event',esc(c.ago)],
   ['Recorded delivery items',number(deliveries.length)],['Open items',number(deliveries.filter(item=>!['Acknowledged','Recovered'].includes(item.status)).length)]]),'',
   link('Delivery failures →',scopedUrl('integrations/deliveries',{connector:c.id})))+'</div>';
 const selection='<div id="connector-agents" class="phase5-anchored">'+section('Agent dependencies',
  (systems.length?table(['Agent','Function','Deployment','Access'],systems):empty('This connection has no mapped agents.'))+
   window.platformViews.builderToolNotes(ctx,c.id),number(related.length)+' catalogue agents require this system.')+'</div>';
 return {title:c.name,reference:c.id,subtitle:c.summary,body:'<div class="phase5-record-stack">'+profile+history+selection+'</div>',
  actions:btn('Run check','integration-test',c.id,'primary')};
}
function connectorDetail(){
 const record=connectorRecord(sub);
 if(!record)return window.platformViews.integrations(context());
 return head(esc(record.title),esc(record.subtitle||''),detailBackLink('integrations/systems','Bank Integrations & MCP')+(record.actions||''))+record.body;
}

function context(){
 return {route,tab,sub,params,agents:catalogueAgents(),branches,connectors,runs:runsInWindow(),cases:allCases(),state,esc,icon,badge,link,btn,table,spark,section,tabs};
}
function phoneParent(){
 if(scenarioWorkspace()){
  if(sub==='scenario')return [tab+'/scenarios',tab==='runs'?'Scenarios':'Scenario cases'];
  return [tab,tab==='runs'?'Agent Runs':'Cases'];
 }
 if(tab==='function')return ['functions','Functions'];
 const origin=recordOrigin();
 if(Object.hasOwn(entityRoute,tab)&&origin)return [origin,readableRoute(origin)];
 const queue=caseLocation().fromQueue;
 if(queue&&tab==='case')return [queue,'Cases'];
 if(queue&&tab==='run'){
  const run=allRuns().find(r=>r.id===sub);
  if(run)return [caseScopedUrl('case/'+run.caseId+'/case',run.stages?{run:run.id}:{}),'Case'];
 }
 const parents={case:['cases','Cases'],run:['runs','Runs'],agent:['marketplace','Professional Agents'],connector:['integrations/systems','Systems'],risk:['governance/incidents','Fraud & risk'],incident:['governance/incidents','Fraud & risk'],audit:['governance/audit','Audit']};
 if(parents[tab])return parents[tab];
 if(tab==='integrations'&&sub==='lab')return ['integrations/channels','Channels'];
 if(tab==='integrations'&&sub)return ['integrations','Integrations'];
 if(['runs','operations','agent-builder','integrations','governance','infra'].includes(tab))return ['more','More'];
 return null;
}
const bankWordmark='<img src="'+ASSETS.logo+'" width="934" height="155" alt="Federal Bank">';
function phoneHeader(bell){
 const parent=phoneParent();
 const identity='<a class="phone-identity" href="#overview" aria-label="Federal Bank overview">'+bankWordmark+'</a>';
 const leading=parent?'<a class="phone-back" href="#'+esc(parent[0])+'" aria-label="Back to '+esc(parent[1])+'">'+icon('ChevronLeft')+'<span>'+esc(parent[1])+'</span></a>':identity;
 const middle=parent?identity:'<span class="phone-title">Professional Agents</span>';
 return '<div class="phone-header">'+leading+middle+'<div class="phone-tools">'+btn(icon('Search')+'<span class="staff-sr">Search</span>','search','','icon-only')+(bell||'')+btn(icon('MessageCircle')+'<span class="staff-sr">Assistant</span>','assistant-toggle','','phone-assistant icon-only')+'</div></div>';
}
function shell(){
 const active=homeWorkspace(tab), bell=window.phase7Operations?.notificationsButton()||'';
 get('sidebar').innerHTML='<a class="brand" href="#overview"><span class="logo-wrap">'+bankWordmark+'</span><span class="product-name">Professional Agents</span></a><nav aria-label="Control Tower workspaces">'+
  sidebarLinks(active)+
  '</nav><button type="button" class="aside-bottom presenter-trigger" data-act="role" aria-haspopup="dialog" aria-label="Presenter menu"><span class="avatar">'+esc(presenterPerson().initials)+'</span><span><strong>'+esc(presenterPerson().name)+'</strong><small>Presenter menu</small></span>'+icon('ChevronDown')+'</button>';
 get('topbar').innerHTML=breadcrumbMarkup()+'<div class="top-controls">'+btn(icon('Search')+'<span class="role-label">Search</span>','search','','top-search')+bell+'</div>'+phoneHeader(bell);
 const selected=phoneSection();
 get('phone-tabbar').innerHTML=phoneTabs.map(([id,label,ico])=>{
  const target=selected===id?id:phoneTabMemory.get(id)?.hash||id;
  return '<a class="phone-tab" data-phone-tab="'+id+'" href="#'+esc(target)+'" '+(selected===id?'aria-current="location"':'')+'><span class="phone-tab-icon">'+icon(ico)+'</span><span>'+label+'</span></a>';
 }).join('');
 get('assistant-launcher').innerHTML=state.assistantOpen?'':btn(icon('MessageCircle')+' Assistant','assistant-toggle','','primary');
}
function moreWorkspaces(){
 const description={
  runs:'Trace work and review failed attempts',operations:'Track spend and budget',
  'agent-builder':'Draft, test and submit an agent',integrations:'Review systems, deliveries and Bank MCP',
  governance:'Review trust, policy and audit evidence',infra:'Track model routes, latency and failures'
 };
 const items=primaryNav.filter(([id])=>!phoneTabs.some(([phoneId])=>phoneId===id));
 const row=([id,title,ico,href])=>'<a class="phone-workspace-row" href="#'+href+'">'+glyph(ico)+
  '<span><strong>'+title+'</strong><small>'+description[id]+'</small></span>'+icon('ChevronRight')+'</a>';
 return head('More','Bank operations, platform controls and workspace settings')+
  '<div class="phone-more-grid"><section class="panel phone-directory"><h2>Workspaces</h2>'+items.map(row).join('')+'</section>'+
  '<section class="panel phone-directory"><h2>Settings</h2>'+reportingControls()+
  '<button type="button" class="phone-workspace-row" data-act="role">'+glyph('UserRound')+'<span><strong>Presenter menu</strong><small>'+
  esc(presenterPerson().name+' · '+state.role)+'</small></span>'+icon('ChevronRight')+'</button>'+
  '<button class="phone-workspace-row" data-act="presenter-reset" type="button">'+glyph('RotateCcw')+
  '<span><strong>Reset demo data</strong><small>Clear this browser’s decisions and drafts</small></span>'+icon('ChevronRight')+'</button></section></div>';
}

function updatePhoneViewport(){
 const vp=window.visualViewport;
 const keyboard=compactLayout.matches&&vp&&vp.scale===1&&innerHeight-vp.height>120;
 document.body.toggleAttribute('data-phone-keyboard',Boolean(keyboard));
 if(keyboard){
  document.documentElement.style.setProperty('--phone-visible-height',vp.height+'px');
  document.documentElement.style.setProperty('--phone-visible-top',vp.offsetTop+'px');
 }else{
  document.documentElement.style.removeProperty('--phone-visible-height');
  document.documentElement.style.removeProperty('--phone-visible-top');
 }
}
function syncPhoneAssistant(){
 const overlay=compactLayout.matches&&state.assistantOpen;
 const panel=get('assistant-panel');
 if(overlay){panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');}
 else{panel.removeAttribute('role');panel.removeAttribute('aria-modal');}
 for(const id of ['topbar','main-content','phone-tabbar'])get(id).inert=overlay;
}
function scenarioWorkspace(){
 return (tab==='runs'||tab==='cases')&&(sub==='scenarios'||sub==='scenario');
}
function caseExecutionDefinition(id){
 return window.agentScenarios?.definitions.find(definition=>definition.caseId===id);
}
function caseExecutionSession(id){
 const session=caseExecutionDefinition(id)&&window.agentScenarios.get(id);
 return session?.sourceCaseId===id?session:null;
}
function canStartCaseExecution(c){
 return Boolean(c&&caseExecutionDefinition(c.id)&&c.status===(c.agent==='a48'?'Open':'Needs review')&&
  !c.decision&&!c.amlDecision&&!c.settlementDecision);
}
function caseWithExecution(c){
 const session=caseExecutionSession(c.id);
 if(!session)return c;
 return {...c,status:session.caseStatus,receipt:session.receipt?.value||null,
  resolvedAt:session.status==='completed'?session.updatedAt:null,
  verifiedOutcome:session.status==='completed'};
}
function scenarioView(){
 const view=tab==='runs'?window.scenarioRunViews:window.scenarioCaseViews;
 return sub==='scenario'?view.detail(extra):view.list();
}
function scenarioViewState(){
 const scenarios=window.agentScenarios;
 if(scenarioWorkspace())return JSON.stringify(sub==='scenario'?scenarios.get(extra):scenarios.list());
 if(tab==='runs'||tab==='cases')return JSON.stringify(scenarios.list().filter(record=>record.sourceCaseId));
 if(tab==='case'&&caseExecutionDefinition(sub))return JSON.stringify(caseExecutionSession(sub));
 return '';
}
function refreshScenarioView(){
 if(!scenarioViewState())return;
 const drawer=get('record-preview-dialog');
 const surface=drawer.open?drawer:get('main-content'), top=window.scrollY;
 const form=surface.querySelector('[data-scenario-case]');
 const reason=form?.elements.namedItem('reason');
 const focused=document.activeElement;
 const note=reason?.value, caret=reason===focused?[reason.selectionStart,reason.selectionEnd]:null;
 const activeDisclosure=focused?.closest('details[data-scenario-preserve]')?.dataset.scenarioPreserve;
 const disclosures=[...surface.querySelectorAll('details[open][data-scenario-preserve]')].map(el=>el.dataset.scenarioPreserve);
 render();
 const next=surface.querySelector('[data-scenario-case]')?.elements.namedItem('reason');
 if(next&&note!==undefined){
  next.value=note;
  if(caret){next.focus({preventScroll:true});next.setSelectionRange(...caret);}
 }
 for(const el of surface.querySelectorAll('details[data-scenario-preserve]')){
  if(disclosures.includes(el.dataset.scenarioPreserve))el.open=true;
  if(activeDisclosure===el.dataset.scenarioPreserve)el.querySelector('summary').focus({preventScroll:true});
 }
 window.scrollTo(0,top);
}
let scenarioTimer;
function scheduleScenarioTick(){
 clearTimeout(scenarioTimer);
 const due=window.agentScenarios?.nextTick();
 if(!Number.isFinite(due))return;
 scenarioTimer=setTimeout(async()=>{
  const before=scenarioViewState();
  const changed=await window.agentScenarios.tick();
  if(changed&&before!==scenarioViewState())refreshScenarioView();
  scheduleScenarioTick();
 },Math.max(50,due-Date.now()));
}
async function startScenario(key){
 const result=await window.agentScenarios.start(key);
 if(!result.id){toast(result.message||'Could not start the scenario.');return;}
 scheduleScenarioTick();
 go('runs/scenario/'+result.id);
}
function openCaseExecution(id, section='execution'){
 const from=params.get('returnTo')||params.get('fromQueue')||'cases/all?execution=available';
 const url=scopedUrl('case/'+id+'/'+section,{returnTo:from});
 if(location.hash==='#'+url){render();scrollLegacySection();}
 else location.hash=url;
}
function startCaseExecution(id){
 const definition=caseExecutionDefinition(id);
 if(!definition||(!caseExecutionSession(id)&&!canStartCaseExecution(caseById(id)))){
  toast('This case already has a recorded decision. Open its history to review the outcome.');return;
 }
 const session=window.agentScenarios.start(definition.key,{caseId:id});
 if(!session.id){toast(session.message||'Could not start the agent.');return;}
 scheduleScenarioTick();
 openCaseExecution(id,session.status==='review'?'approvals':'execution');
}
async function recordScenarioAction(id,action,reason='',form){
 const destination=route;
 const session=window.agentScenarios.get(id);
 const result=await window.agentScenarios.act(id,action,reason);
 if(!result.ok){
  const error=(form?.isConnected?form:get('main-content')).querySelector('[data-scenario-error]');
  if(error&&destination===route)error.textContent=result.message;
  else toast(result.message);
  return;
 }
 scheduleScenarioTick();
 if(destination===route){
  if(action==='rerun'||action==='resume'||action==='approve'){
   if(session?.sourceCaseId)openCaseExecution(session.sourceCaseId);
   else go('runs/scenario/'+id);
  }
  else refreshScenarioView();
 }
 if(result.message)toast(result.message);
}
function render(){
 syncAmlReviewState();
 syncRegulatoryState();
 chartDb.length=0;
 shell();
 document.body.classList.toggle('assistant-open',state.assistantOpen);
 const lead=window.leadershipRework,market=window.marketRework,ops=window.opsRework,platform=window.platformViews;
 const views={overview:lead.overview,functions:lead.functions,function:lead.functionDetail,cases:ops.cases,case:ops.caseDetail,runs:ops.runs,run:ops.runDetail,marketplace:market.list,agent:market.detail,connector:connectorDetail,
  risk:()=>window.recordPreview.fullPage('risk',sub),audit:()=>window.recordPreview.fullPage('audit',sub),incident:()=>window.recordPreview.fullPage('incident',sub),
  integrations:()=>sub==='lab'?head('Customer Journey Lab','Review bank and third-party assistant access to customer records.',actionLink('Bank MCP tools','integrations/mcp'))+platform.integrationNavigation(context())+window.customerLab(context()):platform.integrations(context()),
  governance:()=>platform.governance(context()),infra:()=>platform.infra(context()),operations:()=>window.aiOpsViews.render(context()),
  'agent-builder':()=>window.phase5Builder.render(),notifications:()=>window.phase7Operations.dailySummary(),more:moreWorkspaces};
 const main=get('main-content');
 main.dataset.workspace=tab;
 const reportingPages=['functions','function','agent','cases','case','runs','run','integrations','infra'];
 const scoped=!scenarioWorkspace()&&reportingPages.includes(tab)||(tab==='operations'&&sub!=='budget')||
  (tab==='governance'&&['incidents','audit'].includes(sub));
 const found=Object.hasOwn(views,tab)&&recordRouteExists();
 const period=scoped?reportingControls():'';
 main.innerHTML=found?period+(scenarioWorkspace()?scenarioView():views[tab]()):pageNotFound();
 renderHeading(main,found);
 renderWorkspaceBanner(main,found);
 const controls=window.phase7Operations?.controlBanner();
 if(controls)main.insertAdjacentHTML('afterbegin',controls);
 window.enhanceMobileWorkspaces?.(main,tab);
 annotateWorkspaceData(main);
 get('assistant-panel').hidden=!state.assistantOpen;
 get('assistant-panel').innerHTML=state.assistantOpen?window.assistantPanel(context()):'';
 syncPhoneAssistant();
 window.recordPreview?.sync();
 requestAnimationFrame(drawCharts);
}
function toast(message){
 get('toast').textContent=message;
 clearTimeout(toast.timer);
 toast.timer=setTimeout(()=>get('toast').textContent='',2700);
}
function audit(action,target,detail){
 state.audit.unshift({action,target,detail,actor:presenterPerson().name,role:state.role,at:new Date().toISOString()});
}
function presenterMenu(){
 const assignments=[...Object.keys(presenterPeople),...Object.keys(specialistPresenters)].map(role=>{
  const person=resolvePresenter(role),selected=presenterPerson().name===person.name;
  return '<button class="presenter-option" type="button" data-act="set-role" data-arg="'+esc(role)+'" aria-pressed="'+selected+'"><span class="avatar">'+esc(person.initials)+'</span><span><strong>'+esc(person.name)+'</strong><small>'+esc(person.role+' · '+person.team)+'</small></span>'+(selected?badge('Current','good'):icon('ChevronRight'))+'</button>';
 }).join('');
 showDialog('Presenter menu','<div class="presenter-options">'+assignments+'</div><div class="presenter-reset">'+(window.phase7Operations?.settingsButton()||'')+btn('Reset demo data','presenter-reset','','danger')+'</div>');
}
function showDialog(title,body){
 const d=get('detail-dialog');
 d.innerHTML='<div class="dialog-head between"><h2 id="dialog-title">'+esc(title)+'</h2><button class="btn icon-only" type="button" aria-label="Close dialog" data-act="close-dialog">'+icon('X')+'</button></div><div class="dialog-body">'+body+'</div>';
 if(!d.open)d.showModal();
 window.recordPreview?.rewriteLinks(d);
}
function amlReviewSnapshot(){
 return {override:state.overrides[amlCaseId]||{},runs:state.extraRuns.filter(run=>run.caseId===amlCaseId),
  events:state.audit.filter(event=>event.target===amlCaseId)};
}
function restoreAmlReviewState(snapshot){
 state.overrides[amlCaseId]=snapshot.override;
 state.extraRuns=state.extraRuns.filter(run=>run.caseId!==amlCaseId).concat(snapshot.runs);
 state.audit=state.audit.filter(event=>event.target!==amlCaseId).concat(snapshot.events)
  .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
function syncAmlReviewState(){
 try {
  const saved=JSON.parse(localStorage.getItem(amlStateKey));
  if(saved)restoreAmlReviewState(saved);
 } catch {}
}
function updateAmlCase(update){
 const apply=()=>{
  syncAmlReviewState();
  const previous=amlReviewSnapshot();
  const save=()=>{
   try {
    localStorage.setItem(amlStateKey,JSON.stringify(amlReviewSnapshot()));
    return true;
   } catch {
    restoreAmlReviewState(previous);
    toast('The browser could not save the investigation. Try again.');
    return false;
   }
  };
  update(caseById(amlCaseId),save);
 };
 if(navigator.locks)navigator.locks.request('federal-aml-review',apply);
 else apply();
}
const regulatoryStateKey='federal-control-tower-regulatory-v1';
const regulatoryRuns=c=>allRuns().filter(r=>r.caseId===c.id&&r.workflowId===c.workflowId&&r.result);
function regulatorySnapshot(){
 return {
  overrides:Object.fromEntries(Object.entries(state.overrides).filter(([id])=>isRegulatoryCase(id))),
  runs:state.extraRuns.filter(run=>isRegulatoryCase(run.caseId)),
  events:state.audit.filter(event=>isRegulatoryCase(event.target))
 };
}
function restoreRegulatoryState(snapshot){
 for(const workflow of regulatoryWorkflows)delete state.overrides[workflow.caseId];
 Object.assign(state.overrides,snapshot.overrides);
 state.extraRuns=state.extraRuns.filter(r=>!isRegulatoryCase(r.caseId)).concat(snapshot.runs);
 state.audit=state.audit.filter(e=>!isRegulatoryCase(e.target)).concat(snapshot.events)
  .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
function readRegulatoryState(){
 try{
  const saved=localStorage.getItem(regulatoryStateKey);
  if(saved)return JSON.parse(saved);
  const snapshot=regulatorySnapshot();
  for(const [id,record] of Object.entries(snapshot.overrides)){
   if(record.regulatoryDecision||!['Approved','Returned'].includes(record.decision))continue;
   const closed=record.decision==='Approved';
   const previous=snapshot.events.find(e=>e.target===id&&e.action===(closed?'Bank outcome approved':'Case returned'));
   const timestamp=Date.parse(previous?.at);
   record.regulatoryDecision={action:closed?'resolve':'return',owner:record.owner||caseBase.find(c=>c.id===id)?.owner,
    note:closed?'Outcome approved in the case register.':'Returned to the case owner.',
    at:Number.isFinite(timestamp)?timestamp:null,reviewer:record.reviewer||previous?.actor||'Bank reviewer',
    runId:null,evidenceIds:[],receipt:closed?record.receipt:null};
  }
  if(Object.keys(snapshot.overrides).length||snapshot.runs.length||snapshot.events.length)
   localStorage.setItem(regulatoryStateKey,JSON.stringify(snapshot));
  return snapshot;
 }catch{return null;}
}
function syncRegulatoryState(){
 const saved=readRegulatoryState();
 if(saved)restoreRegulatoryState(saved);
}
function updateRegulatoryCase(id,change){
 const apply=()=>{
  syncRegulatoryState();
  const previous=regulatorySnapshot();
  const finish=change(caseById(id));
  if(!finish)return;
  try{localStorage.setItem(regulatoryStateKey,JSON.stringify(regulatorySnapshot()));}
  catch{
   restoreRegulatoryState(previous);
   toast('The browser could not save the compliance case. Try again.');
   return;
  }
  finish();
 };
 if(navigator.locks)navigator.locks.request('federal-regulatory-review',apply);
 else apply();
}
function regulatoryPacket(c){
 const runs=regulatoryRuns(c);
 return runs.find(r=>r.id===c.reviewRunId)||runs[0];
}
function showRegulatoryReview(c){
 const workflow=regulatoryWorkflow(c.workflowId), run=regulatoryPacket(c);
 if(c.status!=='Needs review'||!run){toast('This case has no pending review packet.');return;}
 const packet=kv([
  ['Case',esc(c.id+' · '+c.name)],['Reviewed attempt',link(esc(run.id),'run/'+run.id+'/io')],
  ['Source records',link('Inspect cited records',scopedUrl('case/'+c.id+'/evidence',{run:run.id}))],
  ['Action awaiting review',esc(run.result.recommendation)]
 ]);
 if(!assignedReviewerCanDecide(c)){
  showDialog(workflow.review,packet+'<div class="actions page-section">'+'<p class="pa-approval-notice">Choose the reviewer for this team in the Presenter menu to record a decision.</p></div>');
  return;
 }
 showDialog(workflow.review,packet+'<form class="aml-review-form" data-regulatory-review="'+esc(c.id)+'" data-review-run="'+esc(run.id)+'">'+
  '<label class="aml-form-field"><strong>Assignee</strong><input name="owner" maxlength="100" required value="'+esc(workflow.owner)+'"></label>'+
  '<label class="aml-form-field"><strong>Reviewer note</strong><small>Confirm the proposed action or identify the missing evidence and next step.</small>'+
   '<textarea name="note" rows="3" maxlength="800" required></textarea></label>'+
  (run.result.ready?'<label class="regulatory-confirm"><input type="checkbox" name="verified"> I verified the cited records, scope and assignee.</label>'+
   '<details class="aml-review-edit"><summary>Revise proposed action</summary><label class="aml-form-field"><span>Revised text</span>'+
   '<textarea name="brief" rows="4" maxlength="2000">'+esc(run.result.brief)+'</textarea></label></details>':
   '<p class="micro">'+esc(run.result.missing.join(' · '))+'</p>')+
  '<div class="actions">'+(run.result.ready?'<button type="submit" class="btn primary" value="resolve">'+esc(workflow.action)+'</button>':'')+
  '<button type="submit" class="btn" value="return">Request clarification</button></div></form>');
}
function recordRegulatoryDecision(form,action){
 const fields=new FormData(form), id=form.dataset.regulatoryReview;
 const note=String(fields.get('note')||'').trim(), owner=String(fields.get('owner')||'').trim(), brief=String(fields.get('brief')||'').trim();
 if(!note||!owner||!['resolve','return'].includes(action)){toast('Enter an assignee and a reviewer note.');return;}
 updateRegulatoryCase(id,c=>{
  const run=regulatoryPacket(c);
  if(!assignedReviewerCanDecide(c)||c.status!=='Needs review'||run?.id!==form.dataset.reviewRun){
   get('detail-dialog').close();render();toast('Open the current review packet to record a decision.');return;
  }
  const closed=action==='resolve';
  if(closed&&(!run.result.ready||!fields.has('verified'))){toast('Verify the cited records, scope and assignee before recording.');return;}
  const decidedAt=Date.now(), receipt=closed?'Compliance receipt · '+c.id:null;
  const workflow=regulatoryWorkflow(c.workflowId);
  const revision=closed&&brief&&brief!==run.result.brief?brief:null;
  const assignment=closed?{id:'CMP-'+c.id,owner,action:revision||run.result.recommendation,
   kind:workflow.id==='regulatory-change'?'Regulatory obligation':'Control remediation'}:null;
  const decision={action,owner,note,at:decidedAt,reviewer:presenterPerson().name,role:state.role,runId:run.id,evidenceIds:run.result.evidenceIds,
   revision,receipt,assignment};
  state.overrides[id]={...state.overrides[id],owner,status:closed?'Resolved':'Open',decision:closed?'Approved':'Returned',
   regulatoryDecision:decision,verifiedOutcome:closed,resolvedAt:closed?decidedAt:null,receipt};
  state.audit.unshift({...decision,action:closed?workflow.action:'Clarification requested',
   target:id,detail:note,actor:presenterPerson().name,role:state.role,at:new Date(decidedAt).toISOString()});
  return ()=>{
   get('detail-dialog').close();go(caseReviewRoute(id));
   toast(closed?'Compliance disposition recorded':'Clarification sent to '+owner);
  };
 });
}
function amlCaseRuns(){
 return allRuns().filter(r=>r.caseId===amlCaseId&&r.agent===amlAgentId&&r.result);
}
function amlReceivedConfirmation(c){
 const evidence=c.amlReceivedEvidence;
 return evidence&&(c.amlDecision?.action!=='return'||evidence.at>=c.amlDecision.at)?evidence:null;
}
function amlCanReviewRun(c,run){
 if(!run||run.status!=='Completed')return false;
 const request=c.amlDecision;
 return request?.action!=='return'||run.evidence.some(item=>item.id===request.requestedEvidenceId&&item.at>=request.at);
}
function showAmlIncomingEvidence(){
 syncAmlReviewState();
 const c=caseById(amlCaseId);
 if(c.status!=='Open'||c.amlDecision?.action!=='return'||amlReceivedConfirmation(c)){
  toast('There is no outstanding clearing confirmation to attach.');return;
 }
 showDialog('Incoming refund clearing confirmation','<article class="doc-sheet"><div class="micro">'+esc(amlClearingConfirmation.source)+
  '</div><h3>'+esc(amlClearingConfirmation.reference)+'</h3>'+kv([
   ['Requested evidence',esc(c.amlDecision.note)],...amlClearingConfirmation.fields.map(([key,value])=>[key,esc(value)])
  ])+'<div class="actions page-section">'+btn('Attach evidence record','aml-attach-evidence',String(c.amlDecision.at),'primary')+'</div></article>');
}
function traceEvidenceButton(item,run){
 return btn('View '+item.title.toLowerCase(),'evidence',run.caseId+'|'+item.id+'|'+run.id);
}
function showTraceEvidence(caseId,evidenceId,runId){
 const r=allRuns().find(run=>run.id===runId&&run.caseId===caseId&&run.evidence);
 const item=r?.evidence.find(source=>source.id===evidenceId);
 if(!item){toast('This record is unavailable on the selected attempt.');return;}
 showDialog(item.title,'<article class="doc-sheet"><div class="micro">'+esc(item.scope)+'</div><h3>'+esc(item.reference)+'</h3>'+
  kv([['Source',esc(item.source)],['Version',esc(item.version)],['Captured',at(item.at)+' · '+time(item.at)],
   ['Case',link(esc(r.caseId),'case/'+r.caseId)],['Evidence in',link(esc(r.id),'run/'+r.id+'/trace')],
   ...(item.passage?[['Cited passage',esc(item.passage)]]:[]),
   ...(item.superseded?[['Record state','Superseded']]:[]),
   ...item.fields.map(([key,value])=>[key,esc(value)])])+'</article>');
}
function showAmlAnalysisSource(attemptId,sourceId){
 const execution=caseExecutionSession(amlCaseId);
 const model=window.amlCaseAnalysis.model(execution,attemptId);
 const source=model?.selectedAttemptId===attemptId&&model.sources.find(record=>record.id===sourceId);
 if(!source){toast('This source is unavailable on the selected attempt.');return;}
 const runUrl=execution?.runs.some(run=>run.id===attemptId)?window.agentScenarios.runPath(execution,attemptId):'run/'+attemptId+'/trace';
 showDialog(source.title,'<article class="doc-sheet"><h3>'+esc(source.reference)+'</h3>'+kv([
  ['System',esc(source.source)],['Case',esc(amlCaseId)],
  ...(source.version?[['Record version',esc(source.version)]]:[]),
  ...(Number.isFinite(source.at)?[['Captured',esc(at(source.at)+' · '+time(source.at)+' IST')]]:[]),
  ['Investigation attempt',link(esc(attemptId),runUrl)],
  ...source.fields.map(({label,value})=>[label,esc(value)])
 ])+'</article>');
}
function showAmlReview(c){
 const run=amlCaseRuns().find(r=>r.id===c.reviewRunId);
 if(c.status!=='Needs review'||!run){toast('This case has no pending review packet.');return;}
 const packet=kv([
  ['Case',esc(c.id+' · '+c.name)],['Review packet',link(esc(run.id),'run/'+run.id+'/io')],
  ['Review team',esc(c.owner)],['Recommended action',esc(run.result.recommendation)]
 ]);
 if(!assignedReviewerCanDecide(c)){
  showDialog('Review decision',packet+'<div class="actions page-section">'+
   '<p class="pa-approval-notice">Choose the reviewer for this team in the Presenter menu to record a decision.</p></div>');
  return;
 }
 showDialog('Review decision',packet+
  '<form class="aml-review-form" data-aml-review="'+esc(run.id)+'">'+
   '<label class="aml-form-field"><strong>Reviewer note</strong><small>Record the reason for the disposition or identify the evidence to request.</small>'+
   '<textarea name="note" rows="3" maxlength="800" required></textarea></label>'+
   '<p class="micro">Return for evidence requests the refund clearing confirmation from Payments Operations.</p>'+
   '<details class="aml-review-edit"><summary>Revise review brief</summary>'+
   '<label class="aml-form-field"><span>Review brief</span><textarea name="brief" rows="4" maxlength="2000">'+esc(run.result.brief||run.result.summary)+'</textarea></label></details>'+
   '<div class="actions"><button type="submit" class="btn primary" value="resolve">Record disposition</button>'+
   '<button type="submit" class="btn" value="return">Return for evidence</button></div></form>');
}
function recordAmlDecision(runId,action,note,brief){
 if(!note||!['resolve','return'].includes(action)){toast('Enter a reviewer note and select a decision.');return;}
 updateAmlCase((c,save)=>{
  const run=amlCaseRuns().find(r=>r.id===runId);
  if(!assignedReviewerCanDecide(c)||c.status!=='Needs review'||!run||c.reviewRunId!==run.id){
   get('detail-dialog').close();
   render();
   toast('Open the current review packet to record a decision.');
   return;
  }
  const closed=action==='resolve';
  if(closed&&!amlCanReviewRun(c,run)){
   toast('Return the case for the missing evidence first.');
   return;
  }
  const decidedAt=Date.now();
  const receipt=closed?'AML receipt · '+c.id:null;
  const original=run.result.brief||run.result.summary;
  const decision={action,note,at:decidedAt,reviewer:presenterPerson().name,role:state.role,runId:run.id,evidenceIds:run.result.evidenceIds,
   revision:brief&&brief!==original?brief:null,receipt,requestedEvidenceId:closed?null:amlClearingConfirmation.id};
  state.overrides[c.id]={...state.overrides[c.id],status:closed?'Resolved':'Open',decision:closed?'Approved':'Returned',
   amlDecision:decision,resolvedAt:closed?decidedAt:null,receipt};
  state.audit.unshift({...decision,decision:action,action:closed?'AML disposition recorded':'AML evidence requested',
   target:c.id,detail:note,reason:note,actor:presenterPerson().name,role:state.role,at:new Date(decidedAt).toISOString()});
  if(!save())return;
  get('detail-dialog').close();
  go(caseReviewRoute(c.id));
  toast(closed?'Investigation disposition recorded':'Evidence request returned to '+c.owner);
 });
}
function searchResults(q){
 const needle=q.toLowerCase().trim();
 const match=(a,fields)=>fields.some(k=>String(a[k]||'').toLowerCase().includes(needle));
 if(!needle)return '<p>Search by agent, case, run or bank system.</p>';
 return [
  ['Agents',catalogueAgents().filter(a=>match(a,['name','workflow'])).slice(0,5).map(a=>[a.name,'agent/'+a.id])],
  ['Cases',allCases().filter(c=>match(c,['id','name'])).slice(0,5).map(c=>[c.id+' · '+c.name,'case/'+c.id])],
  ['Runs',allRuns().filter(r=>match(r,['id','caseId'])).slice(0,5).map(r=>[r.id+' · '+agent(r.agent).name,'run/'+r.id])],
  ['Connectors',connectors.filter(c=>match(c,['name'])).slice(0,5).map(c=>[c.name,'connector/'+c.id])]
 ].filter(x=>x[1].length).map(([l,items])=>'<div class="kv"><dt>'+l+'</dt><dd class="stack">'+items.map(([label,route])=>link(esc(label),route)).join('')+'</dd></div>').join('')||empty('No matching records.');
}
function addReplay(r,c,a){
 if(!c||!a)return;
 if(caseExecutionSession(c.id)){openCaseExecution(c.id,'approvals');return;}
 const block=runControlReason(a.id,c.priority==='High');
 if(block){toast(block);return;}
 if(c?.id===amlCaseId){
  updateAmlCase((current,save)=>{
   const runs=amlCaseRuns();
   const attempt=Math.max(...runs.map(run=>run.attempt))+1;
   const at=Math.max(Date.now(),runs[0].at+1);
   const queueReview=current.status==='Needs review';
   const receivedEvidence=amlReceivedConfirmation(current);
   const replay=buildAmlRun({id:'REPLAY-AML-'+attempt,at,attempt,queueReview,
    replayOfRunId:r?.id,evidenceIds:amlSources.map(source=>source.id),receivedEvidence,
    requiresConfirmation:Boolean(receivedEvidence||current.amlDecision?.action==='return')});
   state.extraRuns.push(replay);
   if(queueReview&&amlCanReviewRun(current,replay))
    state.overrides[current.id]={...state.overrides[current.id],reviewRunId:replay.id};
   audit('AML evidence check',current.id,'Execution '+replay.id+' recorded'+(r?' from '+r.id:'.'));
   if(!save())return;
   get('detail-dialog').close();
   go(caseScopedUrl('run/'+replay.id+'/trace'));
  });
  return;
 }
 if(c?.workflowId){
  updateRegulatoryCase(c.id,current=>{
   const attempts=regulatoryRuns(current), last=attempts[0];
   const attempt=Math.max(...attempts.map(run=>run.attempt))+1;
   const replay=buildRegulatoryRun(current,{id:'REPLAY-COMP-'+current.id+'-'+attempt,attempt,
    at:Math.max(Date.now(),last.at+1),replayOfRunId:r?.id||last.id});
   state.extraRuns.push(replay);
   if(current.status==='Needs review')
    state.overrides[current.id]={...state.overrides[current.id],reviewRunId:replay.id};
   audit('Compliance source check',current.id,'Execution '+replay.id+' recorded.');
   return ()=>{get('detail-dialog').close();go(caseScopedUrl('run/'+replay.id+'/trace'));};
  });
  return;
 }
 const id='REPLAY-'+(state.extraRuns.length+1);
 state.extraRuns.push({id,agent:a.id,caseId:c.id,status:'Completed',cost:.42,ms:1080,at:Date.now(),replayOfRunId:r?.id,connector:r?.connector||c.connector,model:'Fast model',attempt:(r?.attempt||0)+1});
 audit('Read-only replay',id,'Evidence lookup for '+c.id+'. No bank write.');
 persist();get('detail-dialog').close();go('run/'+id);
}
function caseById(id){return allCases().find(c=>c.id===id)}
const journeyAgents={payment:'a21',onboarding:'a01',card:'a07',loan:'a09',wealth:'a17',insurance:'a18',refund:'a20'};
function runControlReason(agentId,urgent=false){
 if(window.phase7Operations?.holdsAgent(agentId))return 'This agent is paused. Handle the case manually while the control is active.';
 return window.phase7Budgets?.holdFor(agentId,{urgent})||null;
}
function acceptJourneyRequest(){
 const scenario=state.customerJourney.scenario;
 if(state.createdCases.some(c=>c.journeyScenario===scenario))return;
 const source=caseBase.find(c=>c.featured&&c.agent===journeyAgents[scenario]);if(!source)return;
 const id='FBC-J'+(100+state.createdCases.length);
 const newCase={...source,id,journeyScenario:scenario,name:'Customer request · '+agent(source.agent).workflow,
  status:'Needs review',resolvedAt:null,verifiedOutcome:false,channel:'Bank assistant',at:Date.now(),deadline:Date.now()+day,featured:true};
 state.createdCases.push(newCase);
 state.extraRuns.push({id:'RUN-J'+(100+state.createdCases.length),caseId:id,agent:source.agent,status:'Waiting review',cost:.71,ms:1240,at:newCase.at,connector:source.connector,model:'Balanced model',attempt:1});
 audit('Customer request queued',id,'Bank channel confirmation created a case and approval request.');
}
function dispatch(action,arg=''){
 const linkedActionId=action==='aml-attach-evidence'||action==='aml-incoming-evidence'?amlCaseId:arg;
 if((action.startsWith('settlement-')||['review-case','queue-case','aml-attach-evidence','aml-incoming-evidence'].includes(action))&&caseExecutionSession(linkedActionId)){
  openCaseExecution(linkedActionId,'approvals');return;
 }
 if(window.settlementReview?.dispatch(action,arg)||window.genericCaseReview?.dispatch(action,arg)||window.caseQueueActions?.dispatch?.(action,arg))return;
 const confirmed=action==='journey-confirm'&&state.customerJourney?.channel==='bank'&&state.customerJourney?.request&&window.agentTrustRegistry.isVerified(state,'bank');
 if(confirmed){const block=runControlReason(journeyAgents[state.customerJourney.scenario]);if(block){toast(block);return;}}
 const external=window.phase7Operations?.actions?.[action]||window.phase7Budgets?.actions?.[action]||window.phase6Autonomy?.actions?.[action]||window.phase6Value?.actions?.[action]||window.phase5Builder?.actions[action]||window.trustActions?.[action]||window.aiOpsActions?.[action]||window.assistantActions?.[action]||window.platformActions?.[action];
 if(external){
  const result=external(arg,context());
  if(confirmed)acceptJourneyRequest();
  if(result?.keepOpen)return;
  if(result?.close)get('detail-dialog').close();
  persist();render();
  if(result?.title)showDialog(result.title,result.body);
  if(result?.toast)toast(result.toast);
  return;
 }
 switch(action){
  case 'aml-analysis-source':{
   const [attemptId,sourceId]=arg.split('|');showAmlAnalysisSource(attemptId,sourceId);return;
  }
  case 'aml-analysis-ask':{
   const drawer=get('record-preview-dialog');
   const surface=drawer.open?drawer:get('main-content');
   const chat=surface.querySelector('#case-analysis .aml-chat');
   chat?.scrollIntoView({block:'start'});
   chat?.querySelector('textarea:not(:disabled)')?.focus({preventScroll:true});return;
  }
  case 'case-run-agent':startCaseExecution(arg);return;
  case 'scenario-start':startScenario(arg);return;
  case 'scenario-act':{
   const [id,decision]=arg.split('|');
   recordScenarioAction(id,decision);return;
  }
  case 'assistant-toggle':{
   state.assistantOpen=!state.assistantOpen;
   persist();render();
   const target=state.assistantOpen?(compactLayout.matches?document.querySelector('.staff-close'):get('staffQuestion')):
    (compactLayout.matches?document.querySelector('.phone-assistant'):get('assistant-launcher').querySelector('button'));
   target?.focus({preventScroll:true});
   return;
  }
  case 'skip-main':get('main-content').focus();return;
  case 'menu':get('sidebar').classList.toggle('open');return;
  case 'brief-jump':get('brief-'+arg)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});return;
  case 'close-dialog':get('detail-dialog').close();return;
  case 'page':{
   page+=Number(arg);render();
   if(compactLayout.matches)document.querySelector('.mobile-record-wrap')?.scrollIntoView({block:'start'});
   return;
  }
  case 'search':showDialog('Search Professional Agents','<input id="global-search" type="search" aria-label="Search Professional Agents" placeholder="Agent, case, run or bank system"><div id="search-results" class="section">'+searchResults('')+'</div>');get('global-search').focus();return;
  case 'role':presenterMenu();return;
  case 'set-role':{
   const next=resolvePresenter(arg);
   if(!next)return;
   if(presenterPerson().name!==next.name){
    audit('Presenter role switched',next.role,presenterPerson().name+' switched to '+next.name+', '+next.role+'.');
    state.audit[0].reason='Changed presenter assignment.';
    state.role=next.role;state.presenterId=arg;persist();
   }
   get('detail-dialog').close();render();toast('Switched to '+presenterPerson().name);
   document.querySelector(compactLayout.matches?'#main-content [data-act="role"]':'.presenter-trigger')?.focus({preventScroll:true});return;
  }
  case 'presenter-reset':showDialog('Reset demo data',
   '<p>Clear saved decisions, settings, grants and drafts for this prototype in this browser.</p><div class="actions page-section">'+
   btn('Reset demo data','presenter-reset-confirm','','danger')+btn('Back to Presenter menu','role')+'</div>');return;
  case 'presenter-reset-confirm':{
   try{
    for(const key of [amlStateKey,regulatoryStateKey,stateKey,window.agentScenarios.storageKey])localStorage.removeItem(key);
    sessionStorage.setItem('professional-agents-reset-notice','1');
   }catch{toast('Browser storage is unavailable.');return;}
   history.replaceState(null,'','#overview');location.reload();return;
  }
  case 'review-case':{
   if(arg===amlCaseId){syncAmlReviewState();showAmlReview(caseById(arg));return;}
   const c=caseById(arg);if(!c)return;
   if(window.phase7Operations?.ownsCase(c)){dispatch('ops-review-open',c.id);return;}
   if(window.phase7Budgets?.ownsCase(c)){dispatch('p7-budget-review',c.id);return;}
   if(window.phase6Autonomy?.ownsCase(c)){dispatch('autonomy-review-open',c.id);return;}
   if(window.phase5Builder?.ownsCase(c)){dispatch('p5b-review-open',c.id);return;}
   if(c.workflowId){syncRegulatoryState();showRegulatoryReview(caseById(arg));return;}
   if(window.settlementReview.open(c))return;
   window.genericCaseReview.open(c);return;
  }
  case 'review-draft':{
   const d=state.staffAssistant?.drafts.find(d=>d.caseId===arg&&d.status==='Awaiting review');if(!d)return;
   showDialog('Review internal follow-up',kv([['Linked case',link(esc(arg),'case/'+arg)],['Owner',esc(d.owner)],['Draft','Ask the case owner to confirm missing evidence and provide the next update.']])+
   '<div class="actions page-section">'+(assignedReviewerCanDecide(caseById(arg))?btn('Approve follow-up','approve-draft',arg,'primary')+btn('Return draft','decline-draft',arg):'<p class="pa-approval-notice">Choose the reviewer for this team in the Presenter menu to review the follow-up.</p>')+'</div>');return;
  }
  case 'approve-draft':
  case 'decline-draft':{
   const draft=state.staffAssistant?.drafts.find(d=>d.caseId===arg&&d.status==='Awaiting review');
   if(!draft||!assignedReviewerCanDecide(caseById(arg)))return;
   draft.status=action==='approve-draft'?'Approved':'Returned';
   audit('Assistant follow-up '+draft.status.toLowerCase(),arg,'Added to the internal review queue.');
   get('detail-dialog').close();persist();render();toast('Draft '+draft.status.toLowerCase());return;
  }
  case 'queue-case':{
   if(window.settlementReview.owns(arg))return dispatch('settlement-reopen',arg);
   if(window.genericCaseReview.owns(caseById(arg)))return dispatch('generic-reopen',arg);
   if(arg===amlCaseId){
    updateAmlCase((c,save)=>{
     const run=amlCaseRuns().find(run=>amlCanReviewRun(c,run));
     if(c.status!=='Open'||!run||run.id===c.amlDecision?.runId){
      toast('Attach the requested evidence and run a fresh check before re-submitting.');
      return;
     }
     state.overrides[c.id]={...state.overrides[c.id],status:'Needs review',reviewRunId:run.id};
     audit('AML review packet queued',c.id,'Execution '+run.id+' is ready for review.');
     if(!save())return;
     render();
     toast('Case sent to the review queue');
    });
    return;
   }
   if(isRegulatoryCase(arg)){
    updateRegulatoryCase(arg,c=>{
     const run=regulatoryRuns(c)[0];
     if(c.status!=='Open'||!run?.result.ready||run.at<c.regulatoryDecision?.at){
      toast('Run a fresh check with current records before resubmitting.');return;
     }
     state.overrides[arg]={...state.overrides[arg],status:'Needs review',reviewRunId:run.id};
     audit('Compliance review requeued',arg,run.id+' is ready for review.');
     return ()=>{render();toast('Case sent to the review queue');};
    });
    return;
   }
   const c=caseById(arg);if(!c||c.status!=='Open') {toast('Resolve the current exception before requesting review.');return}
   state.overrides[arg]={...state.overrides[arg],status:'Needs review'};audit('Queued for review',arg,'The approval queue now includes the case.');
   persist();render();toast('Case sent to the review queue');return;
  }
  case 'aml-incoming-evidence':showAmlIncomingEvidence();return;
  case 'aml-view-pipeline':{
   const panel=get('pipeline-step-detail')?.closest('.aml-pipeline');
   panel?.querySelector('[aria-current="step"]')?.focus({preventScroll:true});
   panel?.scrollIntoView({block:'start'});
   return;
  }
  case 'aml-attach-evidence':{
   updateAmlCase((c,save)=>{
    if(c.status!=='Open'||c.amlDecision?.action!=='return'||String(c.amlDecision.at)!==arg||amlReceivedConfirmation(c)){
     toast('Open the current evidence request before attaching a record.');return;
    }
    const version=String(Number(c.amlReceivedEvidence?.version||0)+1);
    const received={...amlClearingConfirmation,at:Date.now(),version};
    state.overrides[c.id]={...state.overrides[c.id],amlReceivedEvidence:received};
    audit('AML evidence received',c.id,received.title+' · '+received.reference+' · version '+version);
    if(!save())return;
    get('detail-dialog').close();
    go(caseReviewRoute(c.id));
    toast('Clearing confirmation attached');
   });
   return;
  }
  case 'evidence':{
   const [id,type,runId]=arg.split('|'),c=caseById(id);if(!c)return;
   if((id===amlCaseId||isRegulatoryCase(id)||window.workedBankTraces?.has(runId))&&runId){showTraceEvidence(id,type,runId);return;}
   const a=agent(c.agent),title=type==='request'?'Original request':type==='bank'?'Bank record excerpt':'Agent evidence summary';
   showDialog(title,'<article class="doc-sheet"><div class="micro">Federal Bank · Case evidence</div><h3>'+esc(c.name)+'</h3>'+
    kv([['Reference',esc(c.id)],['Recorded',at(c.at)+' · '+time(c.at)],['Source',esc(type==='request'?c.channel:type==='bank'?connector(c.connector).name:a.name)],['Observation',esc(type==='agent'?a.summary:c.originalSummary||c.summary)],['Scope','Masked bank record']])+'</article>');return;
  }
  case 'replay-info':{
   const r=allRuns().find(x=>x.id===arg);if(!r)return;
   showDialog('Prepare read-only replay',kv([['Original run',esc(r.id)],['Case',link(esc(r.caseId),'case/'+r.caseId)],['Operation','Retrieve a fresh evidence snapshot. A bank write is outside this replay.']])+'<div class="actions page-section">'+btn('Run check','replay',r.id,'primary')+'</div>');return;
  }
  case 'replay':{const r=allRuns().find(x=>x.id===arg);if(r)addReplay(r,caseById(r.caseId),agent(r.agent));return;}
  case 'agent-deploy':{
   const a=agent(arg);if(!a)return;
   if(window.phase7Operations?.holdsAgent(arg)){toast('Release the emergency control before resuming this agent.');return;}
   if(a.builtByBank&&a.draftRoute){go(a.draftRoute);return;}
   const current=deployment(arg);
   const next=({Live:'Paused',Approval:'Live',Paused:'Live','Not deployed':'Approval'})[current];
   if(!next)return;
   const title=next==='Paused'?'Pause agent':current==='Paused'?'Resume agent':next==='Live'?'Approve deployment':'Prepare deployment';
   const approval=state.role==='Leadership';
   const systems=table(['Bank system','Connection','Authority'],a.dependencies.flatMap(id=>{
    const c=connector(id);
    return c?[[link(esc(c.name),'connector/'+id),badge(c.health),esc(c.owner)]]:[];
   }));
   const reason=next==='Paused'?'<label for="p6-pause-reason"><strong>Reason for pause</strong></label>'+
    '<textarea id="p6-pause-reason" rows="3" maxlength="500" required placeholder="Explain why the bank is pausing the agent"></textarea>'+
    '<p id="p6-pause-error" role="alert"></p>':'';
   showDialog(title,kv([['Agent',esc(a.name)],['Deployment change',esc(current+' → '+next)],['Bank approval owner',esc(a.approval)]])+
    '<div class="page-section">'+(next==='Paused'?reason:systems)+'</div><div class="actions page-section">'+
    (approval?'<p>Switch to an assigned operations role to change deployment.</p>':
     btn(title,'confirm-deploy',arg+'|'+next,'primary'))+link('Open bank systems','agent/'+arg+'/dependencies')+'</div>');
   get('p6-pause-reason')?.focus();
   return;
  }
  case 'confirm-deploy':{
   const [id,next]=arg.split('|'), a=agent(id);
   const current=deployment(id);
   if(!a||a.builtByBank||state.role==='Leadership'||window.phase7Operations?.holdsAgent(id)||
     ({Live:'Paused',Approval:'Live',Paused:'Live','Not deployed':'Approval'})[current]!==next)return;
   if(next==='Paused'){
    const reason=get('p6-pause-reason')?.value.trim()||'';
    if(reason.length<3){
     const error=get('p6-pause-error');if(error)error.textContent='Enter a reason for pausing the agent.';
     get('p6-pause-reason')?.focus();return;
    }
    (state.pausedAgents ||= {})[id]={by:presenterPerson().name,reason,at:Date.now()};
   }
   state.deploy[id]=next;
   audit(next==='Paused'?'Agent paused':next==='Live'?'Agent deployed':'Agent deployment sent for approval',id,
    next==='Paused'?state.pausedAgents[id].reason:a.name+' · '+next);
   persist();get('detail-dialog').close();render();toast(a.name+' · '+next);return;
  }
  case 'agent-test':{
   const a=agent(arg);if(!a)return;
   if(a.builtByBank&&a.draftRoute){go(a.draftRoute);return;}
   const c=arg===amlAgentId?caseById(amlCaseId):allCases().find(x=>x.agent===arg&&x.featured);
   const primary=connector(c?.connector||a.dependencies.find(x=>x!=='c01')||'c01');
   showDialog('Test · '+a.name,kv([['Trigger',esc(a.trigger)],['Case scenario',esc(a.example)],['Source interface',link(esc(primary.name),'connector/'+primary.id)],['Bank boundary',esc(a.approval)],['Test result','The read-only check will be linked to the case. Changes require separate approval.']])+
    '<div class="actions page-section">'+btn('Run read-only check','agent-run',arg,'primary')+'</div>');return;
  }
  case 'agent-run':{
   const a=agent(arg);if(!a)return;
   const block=runControlReason(arg);if(block){toast(block);return;}
   let c=arg===amlAgentId?caseById(amlCaseId):allCases().find(x=>x.agent===arg&&x.featured);
   if(!c){
    const id='FBC-T'+(100+state.createdCases.length);
    c={id,agent:a.id,branch:a.branch,name:''+a.workflow,owner:a.approval,status:'Open',summary:a.example,
     connector:a.dependencies.find(x=>x!=='c01')||'c01',at:Date.now(),deadline:Date.now()+day,channel:'Agent test',category:branch(a.branch).chartLabels[0],priority:'Standard',featured:true};
    state.createdCases.push(c);
    audit('Agent test case created',id,a.name);
   }
   addReplay(null,c,a);return;
  }
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(b){if(b.dataset.act==='skip-main')e.preventDefault();dispatch(b.dataset.act,b.dataset.arg||'');return}
 const d=get('detail-dialog'),anchor=e.target.closest('a[href^="#"]');
 if(anchor&&d.open)d.close();
 if(!anchor||!compactLayout.matches||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 const nextTab=anchor.dataset.phoneTab;
 if(!nextTab)return;
 const active=phoneSection();
 if(active!==nextTab){
  phoneTabMemory.set(active,{hash:currentHash(),scroll:window.scrollY});
  restoreTabPosition=phoneTabMemory.get(nextTab);
 }else if(currentHash()===nextTab){
  e.preventDefault();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.matches('[data-report-period]')){
  const dates=el.form.querySelector('.reporting-dates');
  dates.hidden=el.value!=='custom';
  el.form.querySelector('.reporting-error').textContent='';
  if(el.value==='custom'){el.form.elements.from.focus();return;}
  saveReportSelection({period:el.value});return;
 }
 if(el.dataset.query){if(compactLayout.matches)restoreFilter=el.dataset.query;const p=new URLSearchParams(params);if(el.value)p.set(el.dataset.query,el.value);else p.delete(el.dataset.query);if(el.dataset.query==='branch'&&el.value&&agent(p.get('agent'))?.branch!==el.value){p.delete('agent');p.delete('workflow');}if(el.dataset.query==='agent'&&el.value!=='a32'&&tab==='cases')p.delete('workflow');go(el.dataset.route+(p.size?'?'+p:''));return;}
 if(el.matches('[data-pipeline-attempt]')){
  restoreFilter='pipeline-attempt';
  go(scopedUrl('case/'+sub+'/case',{run:el.value,...(params.has('fromQueue')?{fromQueue:params.get('fromQueue')}:{})}));
  return;
 }
 const key=el.dataset.filter;if(!key)return;
 if(key==='marketBranch'){go('marketplace/'+el.value);return}
 filters[key]=el.value;
 page=0;render();
});
document.addEventListener('input',e=>{
 const el=e.target;if(el.id==='global-search'){get('search-results').innerHTML=searchResults(el.value);return}
 const key=el.dataset.search;if(!key)return;
 const value=el.value,pos=el.selectionStart;
 if(['agentQuery','caseQuery','runQuery'].includes(key)){
  if(value)params.set('search',value);else params.delete('search');
  history.replaceState(history.state,'','#'+currentHash());
 }
 else filters[key]=value;
 page=0;render();const target=document.querySelector('[data-search="'+key+'"]');target?.focus();target?.setSelectionRange(pos,pos);
});
document.addEventListener('submit',e=>{
 const f=e.target;
 const nativeCase=f.dataset.settlementReview||f.dataset.settlementReceipt||(f.matches('[data-aml-review]')?amlCaseId:'');
 if(nativeCase&&caseExecutionSession(nativeCase)){
  e.preventDefault();get('detail-dialog').close();openCaseExecution(nativeCase,'approvals');return;
 }
 if(window.settlementReview?.submit(e)||window.genericCaseReview?.submit(e)||window.caseQueueActions?.submit?.(e))return;
 if(f.matches('form[data-scenario-case]')){
  e.preventDefault();
  recordScenarioAction(f.dataset.scenarioCase,e.submitter?.value,String(new FormData(f).get('reason')||'').trim(),f);
  return;
 }
 if(f.matches('[data-report-scope]')){
  e.preventDefault();
  const fields=new FormData(f),from=fields.get('from'),through=fields.get('through');
  if(!validReportDates(from,through)){
   f.querySelector('.reporting-error').textContent='Choose a start date on or before the end date.';return;
  }
  saveReportSelection({period:'custom',from,through});return;
 }
 if(f.matches('[data-regulatory-review]')){
  e.preventDefault();recordRegulatoryDecision(f,e.submitter?.value);return;
 }
 if(f.matches('[data-aml-review]')){
  e.preventDefault();
  const fields=new FormData(f);
  recordAmlDecision(f.dataset.amlReview,e.submitter?.value,String(fields.get('note')||'').trim(),String(fields.get('brief')||'').trim());
  return;
 }
 if(!f.matches('[data-assistant-form]'))return;e.preventDefault();
 const text=String(new FormData(f).get('message')||'').trim();if(text){dispatch(f.dataset.command||'assistant-message',text);get('staffQuestion')?.focus()}
});
function renderRoute(){
 const oldRoute=route,previous=currentHash(),oldScroll=window.scrollY;
 if(window.recordPreview?.sameWorkspaceChange(previous)){
  params=new URLSearchParams(location.hash.split('?')[1]||'');
  window.recordPreview.sync();
  return;
 }
 state.assistantOpen=false;
 const activatingTab=document.activeElement?.closest('.ab-stages a, .ab-next, .aop-tabs a, .report-trends a, .bank-function-sections a')?.hash===location.hash;
 const activatingStage=document.activeElement?.closest('[data-pipeline-stage], [data-open-pipeline]')?.hash===location.hash;
 readRoute();
 if(Object.hasOwn(entityRoute,tab)&&sub&&oldRoute.split('/').slice(0,2).join('/')!==tab+'/'+sub){
  const origin=safeOrigin(params.get('returnTo')||params.get('fromQueue')||(document.querySelector('main h1')?previous:''));
  if(origin&&!detailOrigins.has(tab+'/'+sub))detailOrigins.set(tab+'/'+sub,origin);
 }
 if(tab==='integrations'&&sub==='lab'){
  const scenario=params.get('scenario'), channel=params.get('channel');
  if(window.agentTrustRegistry.scenarioRequests[scenario]||channel==='bank'||channel==='external'){
   const journey=state.customerJourney??={scenario:'payment',channel:'bank',grants:{},events:[],request:false};
   if(window.agentTrustRegistry.scenarioRequests[scenario])journey.scenario=scenario;
   if(channel==='bank'||channel==='external')journey.channel=channel;
   journey.request=false;
  }
 }
 render();
 get('sidebar').classList.remove('open');
 const restored=restoreTabPosition?.hash===currentHash()?restoreTabPosition.scroll:null;
 const filter=restoreFilter;
 restoreTabPosition=null;restoreFilter=null;
 if(filter==='pipeline-attempt'){
  document.querySelector('[data-pipeline-attempt]')?.focus({preventScroll:true});
  window.scrollTo(0,oldScroll);
 }else if(activatingStage){
  const stage=get('pipeline-step-detail');
  stage?.focus({preventScroll:true});
  stage?.scrollIntoView({block:'nearest'});
 }else if(filter&&oldRoute===route){
  document.querySelector('[data-query="'+CSS.escape(filter)+'"]')?.focus({preventScroll:true});
  window.scrollTo(0,oldScroll);
 }else if(restored!==null)window.scrollTo(0,restored);
 else if(scrollLegacySection()){}
 else if(tab==='overview'&&sub.startsWith('brief-'))requestAnimationFrame(()=>get(sub)?.scrollIntoView());
 else window.scrollTo(0,0);
 if(activatingTab){
  if(tab==='overview')window.scrollTo(0,oldScroll);
  const target=tab==='agent-builder'?'.ab-editor h2[tabindex="-1"]':tab==='overview'?'.report-trends [aria-current="page"]':tab==='function'?'.bank-function-sections [aria-current="page"]':'.aop-tabs [aria-current="page"]';
  get('main-content').querySelector(target)?.focus({preventScroll:true});
 }else if(oldRoute!==route&&restored===null&&!activatingStage&&!state.assistantOpen){
  const heading=get('main-content').querySelector('h1');
  if(heading){heading.focus({preventScroll:true});get('route-announcement').textContent=heading.textContent.trim();}
 }
}
window.addEventListener('hashchange',renderRoute);
window.addEventListener('storage',event=>{
 if(event.key===window.agentScenarios?.storageKey){
  refreshScenarioView();scheduleScenarioTick();return;
 }
 if([amlStateKey,regulatoryStateKey,stateKey].includes(event.key)&&event.newValue===null&&event.oldValue!==null){location.reload();return;}
 if([amlStateKey,regulatoryStateKey].includes(event.key)&&!get('detail-dialog').open)render();
});
window.addEventListener('resize',()=>requestAnimationFrame(drawCharts));
compactLayout.addEventListener('change',()=>{syncPhoneAssistant();updatePhoneViewport()});
window.visualViewport?.addEventListener('resize',updatePhoneViewport);
window.visualViewport?.addEventListener('scroll',updatePhoneViewport);
document.addEventListener('keydown',e=>{
 const panel=get('assistant-panel');
 if(!state.assistantOpen||!compactLayout.matches||get('detail-dialog').open)return;
 if(e.key==='Escape'){e.preventDefault();dispatch('assistant-toggle');return}
 if(e.key!=='Tab')return;
 const focusable=[...panel.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)')].filter(el=>el.getClientRects().length);
 const first=focusable[0],last=focusable.at(-1);
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
 else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
});
window.startControlTower=()=>{
 renderRoute();
 scheduleScenarioTick();
 try{
  if(sessionStorage.getItem('professional-agents-reset-notice')){
   sessionStorage.removeItem('professional-agents-reset-notice');toast('Demo data reset');
  }
 }catch{}
};
