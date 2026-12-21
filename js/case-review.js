'use strict';

function isDedicatedPhase7Case(c){
 return Boolean(window.phase7Operations?.ownsCase?.(c)||window.phase7Budgets?.ownsCase?.(c));
}
function canReviewGenericCase(c){
 return Boolean(c)&&!isDedicatedPhase7Case(c)&&!window.phase6Autonomy?.ownsCase(c)&&!window.phase5Builder?.ownsCase(c)&&c.id!=='FBC-1042'&&c.id!==amlCaseId&&!c.workflowId&&assignedReviewerCanDecide(c);
}
function recordGenericReturn(c,reason){return window.genericCaseReview.returnCase(c,reason);}

(() => {
 const impactAgents=new Set(['a07','a20','a22','a27','a32','a35','a42']);
 const reasonText=value=>String(value||'').trim();
 const validReason=value=>value.length>=10&&value.length<=500;
 const awaiting=c=>c?.genericDecision?.stage==='awaiting-receipt';
 const returned=c=>c?.status==='Open'&&(c?.genericDecision?.stage==='returned'||c?.decision==='Returned');
 const owns=c=>Boolean(c)&&!isDedicatedPhase7Case(c)&&!window.phase6Autonomy?.ownsCase(c)&&!window.phase5Builder?.ownsCase(c)&&c.id!=='FBC-1042'&&c.id!==amlCaseId&&!c.workflowId;
 let confirmation=null;
 const latestAttempts=c=>allRuns().filter(r=>r.caseId===c.id);
 const checkResults=(c,runs)=>[
  ['Assigned bank team',Boolean(c.owner)],['Source system linked',Boolean(connector(c.connector))],['Attempt available for review',runs.some(r=>['Waiting review','Completed'].includes(technicalRunStatus(r)))],
 ];
 const title=c=>esc(c.id+' · '+c.name);
 function deadline(c){
  if(!knownDeadline(c))return 'No deadline recorded';
  const elapsed=c.deadline-Date.now(), hours=Math.max(1,Math.ceil(Math.abs(elapsed)/3600000));
  const days=Math.floor(hours/24), units=days?days+' day'+(days===1?'':'s'):hours+' hour'+(hours===1?'':'s');
  return (elapsed<0?units+' overdue':'Due in '+units)+' · '+at(c.deadline)+' '+time(c.deadline)+' IST';
 }
 function impact(c){return Number.isFinite(c.amount)?rupee(c.amount):Number.isFinite(c.customerCount)?number(c.customerCount)+' customers':'Amount or affected customers requires review';}
 function packet(c){
  const attempts=latestAttempts(c), checks=checkResults(c,attempts), owner=reviewerForCase(c);
  return '<div class="pa-approval-packet"><p class="pa-approval-outcome">'+esc(agent(c.agent)?.output||c.summary)+'</p><dl class="pa-approval-facts">'+[
   ['Case',title(c)],['Impact',esc(impact(c))],['Assigned to',esc(owner?owner.name+' · '+owner.team:c.owner||'Bank team to assign')],
   ['Deadline',esc(deadline(c))],['Evidence',link('Open case evidence →',caseScopedUrl('case/'+c.id+'/evidence'))],
   ['Execution attempts',attempts.slice(0,5).map(r=>link(esc(r.id),caseScopedUrl('run/'+r.id+'/trace'))).join(' · ')||'No linked attempts']
  ].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl><details class="pa-approval-checks"><summary>'+
  checks.filter(([,pass])=>pass).length+' of '+checks.length+' packet checks passed</summary><ul>'+checks.map(([label,pass])=>'<li>'+icon(pass?'CircleCheck':'CircleAlert')+esc(label)+'</li>').join('')+'</ul></details></div>';
 }
 function placeDialog(title,body){
  showDialog(title,body);
  const el=get('dialog-title');el.tabIndex=-1;el.focus({preventScroll:true});
 }
 function open(c,restored=''){
  if(!owns(c))return false;
  confirmation=null;
  if(awaiting(c)&&canReviewGenericCase(c)){receiptDialog(c);return true;}
  const canDecide=canReviewGenericCase(c)&&c.status==='Needs review';
  const assigned=reviewerForCase(c), recipient=assigned?.name||c.owner||'the bank team';
  let controls='';
  if(canDecide){
   controls='<form data-generic-case="'+esc(c.id)+'" novalidate><label class="pa-approval-field" for="generic-reason"><span>Decision reason</span>'+
    '<textarea id="generic-reason" minlength="10" maxlength="500" rows="3" aria-describedby="generic-error" required>'+esc(restored)+'</textarea></label>'+errorLine()+
    '<div class="actions page-section"><button class="btn primary" name="decision" value="approve">Approve outcome</button>'+
    '<button class="btn" name="decision" value="return">Return for review</button></div></form>';
  }else if(c.status==='Needs review'){
   controls='<p class="pa-approval-notice">Approval is assigned to '+esc(recipient)+'.</p><div class="actions page-section">'+
    (c.approvalRequestedAt?'<p role="status">Approval requested from '+esc(recipient)+'.</p>':btn('Request approval','generic-request',c.id,'primary'))+'</div>';
  }else controls='<p class="pa-approval-notice">'+(awaiting(c)?'The bank receipt is pending.':'There is no pending decision for this case.')+'</p>';
  placeDialog('Review decision',packet(c)+controls);return true;
 }
 const errorLine=()=>'<p id="generic-error" class="pa-approval-error" role="alert"></p>';
 function fieldError(text,field){const error=get('generic-error');if(error)error.textContent=text;field?.setAttribute('aria-invalid','true');field?.focus();}
 function save(c,delta,action,detail,reason){
  const previous=state.overrides[c.id], at=new Date().toISOString();
  try{
   const saved=JSON.parse(localStorage.getItem(stateKey)||'{}').overrides?.[c.id];
   if((saved?.genericDecision?.changedAt??null)!==(previous?.genericDecision?.changedAt??null)||
      (saved?.approvalRequestedAt??null)!==(previous?.approvalRequestedAt??null)){
    toast('This case changed in another tab. Reload before reviewing.');return false;
   }
  }catch{toast('Browser storage is unavailable.');return false;}
  state.overrides[c.id]={...previous,...delta};
  const event={action,target:c.id,detail,reason,actor:presenterPerson().name,role:state.role,at};
  state.audit.unshift(event);
  try{
   persist();
   const stored=JSON.parse(localStorage.getItem(stateKey)||'{}');
   if(stored.audit?.[0]?.at!==at||stored.audit[0].target!==c.id)throw new Error('Decision was not saved');
   return true;
  }catch{
   if(previous)state.overrides[c.id]=previous;else delete state.overrides[c.id];state.audit.shift();
   toast('Could not save the decision. Check browser storage and retry.');return false;
  }
 }
 function closeCase(c){get('detail-dialog').close();go(caseReviewRoute(c.id));}
 function returnCase(c,reason){
  const current=caseById(c?.id);reason=reasonText(reason);
  if(!current||!canReviewGenericCase(current)||current.status!=='Needs review'||!validReason(reason))return false;
  return save(current,{status:'Open',decision:'Returned',reviewer:presenterPerson().name,decisionReason:reason,receipt:null,resolvedAt:null,verifiedOutcome:false,
   genericDecision:{stage:'returned',changedAt:Date.now()}},'Case returned for review','Returned to '+current.owner+'.',reason);
 }
 function confirmDialog(c,reason){
  confirmation={id:c.id,reason,reviewer:presenterPerson().name,attempts:latestAttempts(c).map(r=>r.id).join('|')};
  placeDialog('Confirm bank approval','<div class="pa-approval-confirm"><strong>'+esc(impact(c))+'</strong><p>'+esc(agent(c.agent)?.output||c.summary)+'</p>'+
   '<p>The case remains open until a bank receipt is recorded.</p></div>'+kv([['Decision reason',esc(reason)]])+
   '<div class="actions page-section">'+btn('Confirm approval','generic-confirm',c.id,'primary')+btn('Back','generic-back',c.id)+'</div>');
 }
 function approve(c,reason,needsReceipt){
  if(!canReviewGenericCase(c)||c?.status!=='Needs review'||!validReason(reason))return;
  if(!checkResults(c,latestAttempts(c)).every(([,pass])=>pass)){toast('Required evidence is unavailable. Return the case for review.');return;}
  const at=Date.now(), reviewer=presenterPerson().name, stateBefore=state.overrides[c.id]||null;
  const update={status:needsReceipt?'Open':'Resolved',decision:needsReceipt?'Approved for execution':'Approved',reviewer,decisionReason:reason,
   resolvedAt:needsReceipt?null:at,verifiedOutcome:!needsReceipt,receipt:needsReceipt?null:'Decision record · '+c.id,
   genericDecision:{stage:needsReceipt?'awaiting-receipt':'closed',changedAt:at,previous:stateBefore,undoUntil:at+10000}};
  if(!save(c,update,'Outcome approved',needsReceipt?'Approved with bank receipt pending.':'Decision recorded and case concluded.',reason))return;
  confirmation=null;closeCase(c);toast('Outcome approved for '+c.id);
  clearTimeout(toast.timer);get('toast').insertAdjacentHTML('beforeend',btn('Undo','generic-undo',c.id,'pa-approval-undo'));
  toast.timer=setTimeout(()=>get('toast').replaceChildren(),Math.max(0,update.genericDecision.undoUntil-Date.now()));
 }
 function undo(c){
  if(!canReviewGenericCase(c)||!['awaiting-receipt','closed'].includes(c.genericDecision?.stage)||c.reviewer!==presenterPerson().name||!c.genericDecision.undoUntil||Date.now()>=c.genericDecision.undoUntil){toast('The approval can no longer be withdrawn with Undo.');return;}
  const previous=c.genericDecision.previous||{};
  const delta={status:'Needs review',decision:null,reviewer:null,decisionReason:null,receipt:null,resolvedAt:null,verifiedOutcome:false,...previous,
   genericDecision:{stage:'withdrawn',changedAt:Date.now()}};
  if(save(c,delta,'Approval withdrawn','Returned to the approval queue.','Reviewer withdrew approval.')){render();toast('Approval withdrawn for '+c.id);}
 }
 function receiptDialog(c){
  if(!canReviewGenericCase(c)||!awaiting(c))return;
  placeDialog('Record bank receipt','<p>'+esc(c.id)+' remains open until a bank receipt is recorded.</p>'+
   '<form data-generic-receipt="'+esc(c.id)+'" novalidate><label class="pa-approval-field" for="generic-receipt"><span>Bank receipt reference</span>'+
   '<input id="generic-receipt" aria-describedby="generic-error" maxlength="64" required></label>'+errorLine()+
   '<div class="actions page-section"><button class="btn primary">Record receipt</button></div></form>');
 }
 function receipt(c,input){
  if(!canReviewGenericCase(c)||!awaiting(c))return;
  const reference=reasonText(input.value);
  if(!/^[A-Za-z0-9][A-Za-z0-9/._-]{3,63}$/.test(reference)){fieldError('Enter a bank reference of at least 4 characters.',input);return;}
  const at=Date.now();
  if(save(c,{status:'Resolved',decision:'Approved',receipt:reference,resolvedAt:at,verifiedOutcome:true,genericDecision:{stage:'closed',changedAt:at}},
   'Bank receipt recorded','Receipt '+reference+'. Case concluded.','Recorded bank reference.')){closeCase(c);toast('Receipt recorded for '+c.id);}
 }
 function status(c){return awaiting(c)?badge('Awaiting bank receipt','warn'):badge(c.status);}
 function nextAction(c){
  if(!owns(c))return '';
  if(c.status==='Needs review')return btn('Review decision','review-case',c.id,canReviewGenericCase(c)?'primary':'');
  if(canReviewGenericCase(c)&&awaiting(c))return btn('Record bank receipt','generic-open-receipt',c.id,'primary');
  if(canReviewGenericCase(c)&&returned(c))return btn('Send for review','generic-reopen',c.id,'primary');
  return '';
 }
 function page(c){
  const details=c.decision?kv([['Decision',badge(c.decision,c.decision==='Rejected'?'bad':c.decision==='Returned'?'warn':'good')],['Recorded by',esc(c.reviewer||'Bank reviewer')],
   ...(c.decisionReason?[['Decision reason',esc(c.decisionReason)]]:[]),...(c.receipt?[['Bank receipt',esc(c.receipt)]]:[])]):empty('A bank decision has not been recorded.');
  return '<div class="ops-split pa-approval-page">'+section('Decision packet',packet(c)+'<div class="actions page-section">'+nextAction(c)+'</div>')+
   section('Decision and receipt',details,awaiting(c)?'Approval recorded. Bank receipt pending.':'',link('View activity →',caseScopedUrl('case/'+c.id+'/history')))+'</div>';
 }
 const actions={
  'generic-confirm':c=>{
   const saved=confirmation;
   if(!get('detail-dialog').open||!get('detail-dialog').querySelector('[data-act="generic-confirm"]')||saved?.id!==c.id||saved.reviewer!==presenterPerson().name||
      saved.attempts!==latestAttempts(c).map(r=>r.id).join('|')){toast('Open the current decision packet to confirm approval.');return;}
   approve(c,saved.reason,true);
  },
  'generic-back':c=>open(c,confirmation?.reason),
  'generic-request':c=>{
   if(!owns(c)||c.status!=='Needs review'||canReviewGenericCase(c)||c.approvalRequestedAt)return;
   const recipient=reviewerForCase(c)?.name||c.owner||'the bank team';
   const at=Date.now();if(save(c,{approvalRequestedAt:at},'Approval requested','Routed to '+recipient+'.','Requested the assigned team’s decision.')){
    open(caseById(c.id));toast('Approval requested from '+recipient);
   }
  },
  'generic-undo':undo,'generic-open-receipt':receiptDialog,
  'generic-reopen':c=>{
   if(!canReviewGenericCase(c)||!returned(c))return;
   if(save(c,{status:'Needs review',decision:null,reviewer:null,decisionReason:null,approvalRequestedAt:null,genericDecision:{stage:'reopened',changedAt:Date.now()}},
    'Case sent for review','Returned to '+c.owner+' for a decision.','Reopened after follow-up.')){render();toast('Case '+c.id+' sent for review');}
  }
 };
 window.genericCaseReview={owns,open,render:page,nextAction,status,returnCase,
  dispatch(action,id){if(!Object.hasOwn(actions,action))return false;const c=caseById(id);if(c)actions[action](c);return true;},
  submit(e){
   const f=e.target;if(!f.matches('[data-generic-case],[data-generic-receipt]'))return false;e.preventDefault();
   if(f.dataset.genericReceipt){receipt(caseById(f.dataset.genericReceipt),get('generic-receipt'));return true;}
   const c=caseById(f.dataset.genericCase), input=get('generic-reason'), reason=reasonText(input?.value), decision=e.submitter?.value;
   if(!canReviewGenericCase(c)||c.status!=='Needs review')return true;
   if(!validReason(reason)){fieldError('Enter a reason of 10 to 500 characters.',input);return true;}
   if(decision==='return'){if(returnCase(c,reason)){closeCase(c);toast('Case '+c.id+' returned for review');}}
   else if(decision==='approve'){if(impactAgents.has(c.agent))confirmDialog(c,reason);else approve(c,reason,false);}
   return true;
  }
 };
})();
