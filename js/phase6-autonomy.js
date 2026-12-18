/* Sample reviewer evidence, autonomy gates and bank approval workflow. */
(() => {
 'use strict';

 const levels = Object.freeze([
  {name:'Assist',description:'Prepares drafts and summaries for staff. A person makes the decision.'},
  {name:'Recommend',description:'Recommends a decision for a person to verify and record.'},
  {name:'Act with approval',description:'Carries out the action after a person approves the case.'},
  {name:'Act within limits',description:'Acts inside the approved limit. A person reviews exceptions and a weekly sample.'}
 ]);
 const bands = [
  ['a08','a17','a18','a24','a43','a45'],
  ['a01','a02','a05','a09','a10','a15','a21','a30','a32','a38'],
  ['a07','a20','a22','a23','a27','a28','a42'],
  ['a47','a48']
 ];
 const initialLevels = Object.fromEntries(bands.flatMap((ids,index)=>ids.map(id=>[id,index+1])));
 const volumeLimit = {a47:100,a48:50};
 const initialPasses = {a20:'Settlement receipt and threshold checks',a01:'KYC recommendation and evidence checks'};
 const reviewerByFunction = {customer:'retail-review',accounts:'card-review',lending:'financial-control',development:'financial-control',
  markets:'financial-control',partners:'Operations reviewer',treasury:'financial-control',governance:'aml-review',technology:'Technology operator',corporate:'Bank admin'};
 const complianceReviewer = 'compliance-assurance';
 const stepCapitalLimit = 50000;
 const lowAgreementThreshold = 90;
 const requiredAgreement = 97;
 const requiredDecisions = 200;
 const reasonNames = Object.freeze({evidence:'Evidence older than 90 days',limit:'Amount above the agent’s limit',contact:'Customer contact needed'});
 const reasonKeys = Object.keys(reasonNames);
 const sampleEnd = reportDayStart(reportDate(today+2*day))+day;
 const sampleStart = sampleEnd-30*day;
 const sampleLabel = '<span class="p6a-sample" title="This figure uses the local sample reviewer ledger.">Sample</span>';
 const percent = value=>value===null?'Unavailable':number(Math.round(value*10)/10)+'%';
 const formatCount = value=>value===null?'Unavailable':number(Math.round(value));
 const currency = value=>value===null?'Unavailable':'₹'+number(Math.round(value));
 const nameFor = level=>levels[level-1]?.name||'No autonomy level';
 const atDay = timestamp=>reportingDayFormat.format(timestamp)+' IST';
 const historyCache = new Map();
 const ledger = ()=>state.phase6Autonomy||{requests:[],changes:{}};
 const writes = ()=>state.phase6Autonomy||={requests:[],changes:{}};
 const deployed = id=>['Active','Live'].includes(deployment(id));
 const currentReviewerKey = ()=>state.presenterId||state.role;
 const reviewerForAgent = id=>reviewerByFunction[agent(id)?.branch]||'Bank admin';

 function amountText(limit) {
  if(!limit)return 'Approval rules apply';
  return limit.unit==='INR'?currency(limit.amount)+' per action':number(limit.amount)+' records per day';
 }

 function levelInfo(id) {
  const status=deployment(id), change=ledger().changes[id];
  const hasLevel=deployed(id)||status==='Shadow'||status==='Paused';
  const initialLevel=status==='Shadow'?1:initialLevels[id]||1;
  const rollback=window.phase7Operations?.rolledBackAutonomy(id);
  const configuredLevel=hasLevel?(rollback?.level||change?.level||initialLevel):0;
  const configuredLimit=configuredLevel===4?(rollback?.limit||change?.limit||{unit:'volume',amount:volumeLimit[id]||50}):null;
  const level=window.phase7Operations?.holdLevel(id,configuredLevel)??configuredLevel;
  const limit=level===4?configuredLimit:null;
  return {level,name:nameFor(level),limit,limitText:amountText(limit),change,initialLevel,configuredLevel,configuredLimit,configuredLimitText:amountText(configuredLimit)};
 }

 function sampleProfile(id) {
  if(id==='a20')return {size:244,mismatches:[30,89,150,215]};
  if(id==='a01')return {size:226,mismatches:[15,48,100,156,208]};
  if(id==='a05')return {size:100,mismatches:[3,11,19,28,36,44,52,60,68,76,84,92]};
  const index=Number(id.match(/\d+$/)?.[0]||7), size=66+index%32;
  const expectedMismatch=Math.max(1,Math.round(size*(.01+(index%7)*.01)));
  const mismatches=Array.from({length:expectedMismatch},(_,i)=>Math.floor((i+.5)*size/expectedMismatch));
  return {size,mismatches};
 }

 function seedHistory(id) {
  if(historyCache.has(id))return historyCache.get(id);
  const referenceCases=caseBase.filter(c=>c.agent===id).sort((a,b)=>a.id.localeCompare(b.id));
  const modelTimes=runBase.filter(r=>r.agent===id&&Number.isFinite(r.ms)).map(r=>r.ms);
  const profile=sampleProfile(id);
  const hour=3_600_000;
  const rows=Array.from({length:profile.size},(_,index)=>{
   const reason=profile.mismatches.indexOf(index);
   const reference=referenceCases[(reason>=0?reason:index)%(referenceCases.length||1)];
   const date=Math.floor(index*30/profile.size);
   const decisionAt=sampleStart+date*day+(1+index%10)*hour;
   const agentMs=modelTimes[index%(modelTimes.length||1)]||5000+(index%12)*580;
   const editing=reason>=0, escalated=index%9===0;
   return {
    id:'RVW-'+id.toUpperCase()+'-'+String(index+1).padStart(3,'0'),agentId:id,
    at:decisionAt-(agentMs+((editing?8:2)+index%4)*60_000),decisionAt,
    caseId:reference?.id||null,recommendation:editing?'Continue with the evidence provided':'Continue under the recorded rules',
    bankDecision:editing?'Request updated evidence':'Continue under the recorded rules',
    matched:!editing,override:editing,reasonKey:editing?reasonKeys[reason%reasonKeys.length]:null,escalated,agentMs,
    humanReviewMs:initialLevels[id]===4&&!editing&&!escalated&&index%7!==0?0:((editing?8:2)+index%4)*60_000
   };
  });
  historyCache.set(id,rows);
  return rows;
 }

 function history(id, period = reportingWindow()) {
  if(!agent(id)||!levelInfo(id).level)return [];
  return seedHistory(id).filter(row=>inReportingWindow(row.decisionAt,period));
 }

 function ratio(count,total) {
  return total?100*count/total:null;
 }

 function agreement(id, period = reportingWindow()) {
  const rows=history(id,period);
  return ratio(rows.filter(row=>row.matched).length,rows.length);
 }

 function disagreement(id, period = reportingWindow()) {
  const counts={};
  for(const row of history(id,period))if(row.reasonKey)counts[row.reasonKey]=(counts[row.reasonKey]||0)+1;
  return Object.entries(counts).map(([key,count])=>({key,label:reasonNames[key],count})).sort((a,b)=>b.count-a.count);
 }

 function hasReason(c,key,period = reportingWindow()) {
  return Boolean(c&&Object.hasOwn(reasonNames,key)&&history(c.agent,period).some(row=>row.caseId===c.id&&row.reasonKey===key));
 }

 function meteredRows(id,period) {
  const meter=window.aiOpsData;
  return meter?.filterRecords(meter.entries(state),{agent:id,...period})||[];
 }

 function measure(rows,metered,level) {
  const count=rows.length;
  const total=window.aiOpsData?.summarize(metered);
  return {
   agreement:ratio(rows.filter(row=>row.matched).length,count),
   override:ratio(rows.filter(row=>row.override).length,count),
   straight:level===4?ratio(rows.filter(row=>row.humanReviewMs===0).length,count):null,
   escalation:ratio(rows.filter(row=>row.escalated).length,count),
   handling:count?rows.reduce((sum,row)=>sum+row.agentMs+row.humanReviewMs,0)/count/60_000:null,
   cost:count&&Number.isFinite(total?.spendPaise)?total.spendPaise/100/count:null
  };
 }

 function recentWindow(length) {
  const clock=reportingClock(), end=reportDayStart(reportDate(clock))+day;
  return {start:end-length*day,end};
 }

 const passedEvaluations=()=>Object.entries(initialPasses).map(([id,record])=>{
  const name=agent(id)?.name||id, at=sampleEnd-2*day;
  return {agentId:id,agentName:name,name,record:'Sample · '+record,status:'Passed',at,
   result:'Passed on '+atDay(at),detail:'Control checks passed in the sample evaluation ledger.'};
 });

 function evaluations() {
  const scheduled=ledger().requests.filter(request=>request.status==='approved'&&request.to===4).map(request=>{
   const name=agent(request.agentId)?.name||request.agentId;
   return {agentId:request.agentId,agentName:name,name,record:'Sample · Weekly check of actions within limits',
    status:'Scheduled',at:request.decidedAt,result:'Due '+atDay(request.decidedAt+7*day),
    detail:'Review below-limit decisions and return exceptions to the bank manager.'};
  });
  return [...passedEvaluations(),...scheduled];
 }

 function highSeverityCount(id, period) {
  const alerts=window.phase5Risk?.alerts(context(),false)||[];
  const caused=alerts.filter(alert=>alert.agentId===id&&alert.causedByAgent===true&&alert.severity==='High'&&inReportingWindow(alert.at,period));
  const incidents=allCases().filter(c=>c.autonomyIncident?.agentId===id&&c.autonomyIncident?.severity==='High'&&inReportingWindow(c.at,period));
  return caused.length+incidents.length;
 }

 function rules(id) {
  const period=recentWindow(30), changed=levelInfo(id).change;
  const decisions=history(id,period).filter(row=>!changed||row.decisionAt>=changed.at);
  const currentAgreement=ratio(decisions.filter(row=>row.matched).length,decisions.length);
  const high=highSeverityCount(id,period);
  const evaluation=passedEvaluations().find(row=>row.agentId===id&&inReportingWindow(row.at,period)&&(!changed||row.at>=changed.at));
  return [
   {label:'Bank decisions',value:formatCount(decisions.length)+' · target 200',met:decisions.length>=requiredDecisions},
   {label:'Agreement',value:percent(currentAgreement)+' · target 97%',met:currentAgreement!==null&&currentAgreement>=requiredAgreement},
   {label:'High-severity incidents caused by the agent',value:formatCount(high)+' · target 0',met:high===0},
   {label:'Governance evaluation in 30 days',value:evaluation?'Passed '+atDay(evaluation.at):'No current pass recorded',met:Boolean(evaluation)}
  ];
 }

 function recommendation(id) {
  if(!deployed(id))return null;
  const pending=ledger().requests.find(request=>request.agentId===id&&request.status==='pending');
  if(pending)return {direction:pending.direction,level:pending.to,pending:true,caseId:pending.id};
  const current=levelInfo(id).configuredLevel;
  const recent=agreement(id,recentWindow(14));
  const incident=highSeverityCount(id,recentWindow(30));
  if(current>1&&(incident>0||(recent!==null&&recent<lowAgreementThreshold))){
   return {direction:'down',level:current-1,reason:incident>0?'A high-severity incident was caused by this agent.':
    'Agreement was '+percent(recent)+' over the last 14 days. The threshold is 90%.'};
  }
  const next=current+1;
  const effectiveNext=window.phase7Operations?.holdLevel(id,next)??next;
  if(current<4&&next===effectiveNext&&rules(id).every(rule=>rule.met))return {direction:'up',level:next};
  return null;
 }

 function proofList(items) {
  return '<ul class="p6a-rules">'+items.map(item=>'<li><span class="p6a-rule-mark '+(item.met?'is-met':'is-unmet')+
   '" title="'+(item.met?'Met':'Missing')+'">'+icon(item.met?'Check':'X')+'<span class="sr-only">'+(item.met?'Met':'Missing')+
   '</span></span><span><b>'+esc(item.label)+'</b><small>'+esc(item.value)+'</small></span></li>').join('')+'</ul>';
 }

 function stepAction(id) {
  const next=recommendation(id);
  if(!next||next.pending||currentReviewerKey()!==reviewerForAgent(id))return '';
  return btn(next.direction==='up'?'Request step up':'Request step down','autonomy-request-open',id,'primary');
 }

 function about(id) {
  const info=levelInfo(id);
  if(!info.level)return '';
  const next=recommendation(id), canRequest=currentReviewerKey()===reviewerForAgent(id);
  const ladder='<ol class="p6a-ladder">'+levels.map((item,index)=>{
   const active=index+1===info.level;
   return '<li'+(active?' class="is-current" aria-current="step"':'')+'><span class="p6a-step-number">'+(index+1)+'</span>'+
    '<div><b>'+esc(item.name)+'</b>'+(active?'<span class="p6a-current">Current level</span>':'')+
    '<p>'+esc(item.description)+'</p></div></li>';
  }).join('')+'</ol>';
  const change=info.change?'<p class="p6a-change">Changed on '+esc(atDay(info.change.at))+' by '+
   esc(info.change.approvers.join(' and '))+'. '+link(esc(info.change.caseId),'case/'+info.change.caseId+'/approvals')+'</p>':'';
  const policy=info.limit?'<p class="p6a-change"><b>Current limit</b> '+esc(info.limitText)+' '+sampleLabel+'</p>':'';
  let action='';
  if(next?.pending)action='<p class="p6a-note">Autonomy change is awaiting a bank decision. '+link('Open '+esc(next.caseId),'case/'+next.caseId+'/approvals')+'</p>';
  else if(next){
   const direction=next.direction==='up';
   const caption=direction?'Ready to move to '+nameFor(next.level):'Step down to '+nameFor(next.level)+' suggested';
   const explanation=next.reason||(next.level===4?'Suggested limit '+currency(stepCapitalLimit)+' per action.':'A bank manager reviews the evidence.');
   action='<div class="p6a-recommendation"><div><h3>'+esc(caption)+' '+sampleLabel+'</h3><p>'+esc(explanation)+'</p></div>'+
    (canRequest?stepAction(id):'<span class="p6a-owner">Request owner<br><b>'+
     esc(resolvePresenter(reviewerForAgent(id))?.name||'Bank manager')+'</b></span>')+'</div>';
  }
  return section('Autonomy',ladder+policy+change+'<div class="p6a-evidence"><div><h3>Step-up evidence '+sampleLabel+'</h3>'+
   '<p>Uses sample review decisions and governance evaluations from the last 30 days.</p></div>'+proofList(rules(id))+'</div>'+action,
   'Bank-approved authority and the evidence needed to change it.');
 }

 function scorecard(id, period = reportingWindow()) {
  if(!deployed(id)&&deployment(id)!=='Shadow')return '';
  const level=levelInfo(id).level, rows=history(id,period), current=measure(rows,meteredRows(id,period),level);
  const latest=recentWindow(30), historyRows=history(id,latest), chargeRows=meteredRows(id,latest);
  const trend=Array.from({length:30},(_,i)=>{
   const range={start:latest.start+i*day,end:latest.start+(i+1)*day};
   return measure(historyRows.filter(row=>inReportingWindow(row.decisionAt,range)),chargeRows.filter(row=>
    inReportingWindow(reportDayStart(row.date),range)),level);
  });
  const metrics=[
   ['agreement','Agreement with reviewers',percent,'95% or higher'],
   ['override','Override rate',percent,'Under 5%'],
   ['straight','Straight-through rate',percent,'85% or higher'],
   ['escalation','Escalation rate',percent,'Under 15%'],
   ['handling','Average handling time',value=>value===null?'Unavailable':number(Math.round(value*10)/10)+' min','20 min or less'],
   ['cost','Cost per case',value=>value===null?'Unavailable':rupee(value),'₹200 or less']
  ];
  const cards=metrics.map(([key,label,format,target])=>{
   const applicable=key!=='straight'||level===4;
   const values=trend.map(item=>item[key]);
   const measured=values.filter(value=>value!==null);
   const chart=applicable&&measured.length?'<div role="img" aria-label="'+
    esc('30-day trend ranged from '+format(Math.min(...measured))+' to '+format(Math.max(...measured)))+'">'+spark(values)+'</div>':
    '<span class="p6a-spark-empty" aria-hidden="true"></span>';
   return '<article class="p6a-metric"><div><h3>'+esc(label)+'</h3>'+sampleLabel+'</div><strong>'+
    esc(applicable?format(current[key]):'Not applicable')+'</strong><small>'+
    esc(applicable?'Target '+target:'For Act within limits')+'</small>'+chart+'</article>';
  }).join('');
  const reasons=disagreement(id,period).slice(0,3);
  const reasonTable=reasons.length?table(['Reason','Sample decisions','Representative cases'],reasons.map(row=>[
   esc(row.label),formatCount(row.count),
   link('View linked cases',scopedUrl('cases/all',{agent:id,reason:row.key,from:reportDate(period.start),through:reportDate(period.end-day)}))
  ])):empty('No disagreements are recorded in the selected sample period.');
  const source='<p class="p6a-caption">Sample reviewer ledger · '+formatCount(rows.length)+
   ' decisions in this period. Each trend covers the latest 30 days. Cost uses metered spend and the sample cases handled. Links open representative records in the case queue.</p>';
  return section('Agent scorecard','<div class="p6a-scorecard">'+cards+'</div>'+source+
   '<h3 class="p6a-subtitle">Where reviewers disagreed</h3>'+reasonTable,
   'Reviewer agreement, decisions and handling evidence.');
 }

 function summary() {
  const live=catalogueAgents().filter(item=>deployed(item.id));
  const counts=levels.map((item,index)=>live.filter(a=>levelInfo(a.id).level===index+1).length);
  const decisions=live.map(a=>recommendation(a.id)).filter(Boolean);
  const up=decisions.filter(item=>item.direction==='up').length, down=decisions.length-up;
  const cards=levels.map((item,index)=>'<article class="p6a-level-card"><span class="p6a-step-number">'+(index+1)+
   '</span><div><span>'+esc(item.name)+'</span><b>'+formatCount(counts[index])+'</b></div></article>').join('');
  const label=decisions.length===1?'1 agent needs a decision':formatCount(decisions.length)+' agents need a decision';
  const body='<div class="p6a-level-grid">'+cards+'</div><div class="p6a-decision-callout"><div><b>'+esc(label)+'</b> '+sampleLabel+
   '<div><span>'+formatCount(up)+' step '+(up===1?'up':'ups')+'</span><span>'+formatCount(down)+' step '+(down===1?'down':'downs')+
   '</span></div></div>'+actionLink('Review autonomy decisions','marketplace?autonomy=decision')+'</div>';
  return section('Autonomy',body,'Authority levels for Live agents and suggested changes.');
 }

 function ownsCase(c) {
  return Boolean(c?.autonomyRequestId);
 }

 function reviewRecord(c) {
  return ownsCase(c)?ledger().requests.find(request=>request.id===c.autonomyRequestId):null;
 }

 function reviewCases() {
  return ledger().requests.map(request=>{
   const reviewer=resolvePresenter(request.approvers[request.decisions.length]||request.approvers.at(-1));
   const a=agent(request.agentId), completed=request.status!=='pending';
   return {
    id:request.id,autonomyRequestId:request.id,agent:request.agentId,branch:a?.branch,connector:a?.dependencies[0],
    name:'Autonomy change · '+(a?.name||request.agentId),subject:'Autonomy change',owner:reviewer?.team||'Bank review',
    assignedName:reviewer?.name,status:completed?'Resolved':'Needs review',decision:completed?(request.status==='approved'?'Approved':'Returned'):null,
    at:request.at,deadline:request.at+2*day,resolvedAt:completed?request.decidedAt:null,verifiedOutcome:completed,
    decisionAt:request.decidedAt||null,decidedBy:completed?request.decisions.at(-1)?.name:null,receipt:completed?'AUTO-'+request.id:null,
    approvalHistory:request.decisions,openApprovalAt:request.decisions.at(-1)?.at||request.at,
    category:'Autonomy change',channel:'Professional Agents',priority:request.to===4?'High':'Standard',
    featured:true,summary:'Bank review for a step '+request.direction+' from '+nameFor(request.from)+' to '+nameFor(request.to)+'. '+request.reason
   };
  });
 }

 function canDecide(c) {
  const request=reviewRecord(c);
  return Boolean(request?.status==='pending'&&request.approvers[request.decisions.length]===currentReviewerKey());
 }

 function requestFacts(request) {
  return kv([
   ['Current level',esc(nameFor(request.from))],['Requested level',esc(nameFor(request.to))],
   ...(request.limit?[['Requested limit',esc(amountText(request.limit))+' '+sampleLabel]]:[]),
   ['Request reason',esc(request.reason)],['Requested by',esc(request.requestedBy)]
  ]);
 }

 function approvalView(c) {
  const request=reviewRecord(c);
  if(!request)return empty('This autonomy request is unavailable.');
  const sequence=request.approvers.map((key,index)=>{
   const decision=request.decisions[index];
   return '<li><b>'+esc(resolvePresenter(key)?.name||'Bank manager')+'</b><span>'+
    esc(decision?(decision.outcome==='approve'?'Approved':'Returned'):index===request.decisions.length&&request.status==='pending'?
       'Awaiting decision':request.status==='returned'?'Closed':'Waiting for prior approval')+'</span>'+
    (decision?'<small>'+esc(atDay(decision.at)+' · '+decision.reason)+'</small>':'')+'</li>';
  }).join('');
  return '<div class="p6a-case-review"><h3>Autonomy change</h3>'+requestFacts(request)+
   '<h3 class="p6a-subtitle">Approval sequence</h3><ol class="p6a-approval-sequence">'+sequence+'</ol>'+
   '<h3 class="p6a-subtitle">Evidence at submission '+sampleLabel+'</h3>'+proofList(request.evidence)+
   (canDecide(c)?'<div class="actions p6a-actions">'+btn('Approve','autonomy-review-open',c.id,'primary')+
    btn('Return','autonomy-review-open',c.id+'|return')+'</div>':request.status==='pending'?
    '<p class="p6a-caption">Only the assigned bank approver can record this decision.</p>':'')+'</div>';
 }

 function openRequest(id) {
  const suggested=recommendation(id), info=levelInfo(id);
  if(!suggested||suggested.pending||currentReviewerKey()!==reviewerForAgent(id))return {toast:'Open the agent as the assigned manager to request a change.'};
  const change=suggested.direction==='up'?'Request step up':'Request step down';
  const historyValues=Array.from({length:30},(_,index)=>{
   const latest=recentWindow(30);
   return agreement(id,{start:latest.start+index*day,end:latest.start+(index+1)*day});
  });
  return {title:change,body:'<form data-p6a-request="'+esc(id)+'" class="p6a-form">'+
   kv([['Agent',esc(agent(id)?.name||id)],['Current level',esc(info.name)],['Requested level',esc(nameFor(suggested.level))]])+
   (suggested.level===4?'<div class="p6a-field"><label for="p6a-limit">Proposed limit (₹ per action)</label>'+
    '<input id="p6a-limit" name="limit" type="number" min="1" max="'+stepCapitalLimit+'" step="1" required value="'+stepCapitalLimit+
    '"><small>Sample approval cap '+currency(stepCapitalLimit)+'. Compliance Assurance also reviews this request.</small></div>':'')+
   '<div class="p6a-dialog-proof"><h3>Step-up evidence '+sampleLabel+'</h3>'+proofList(rules(id))+
    '<div class="p6a-evidence-chart"><b>Agreement trend · 30 days</b>'+spark(historyValues)+'</div>'+
    (suggested.reason?'<p>'+esc(suggested.reason)+'</p>':'')+'</div>'+
   '<div class="p6a-field"><label for="p6a-request-reason">Reason for the change</label>'+
    '<textarea id="p6a-request-reason" name="reason" required minlength="10" maxlength="500" rows="3"></textarea></div>'+
   '<p class="p6a-form-error" role="alert" hidden></p><div class="actions">'+
   '<button class="btn primary" type="submit">Send for approval</button>'+btn('Cancel','close-dialog')+'</div></form>'};
 }

 function openDecision(arg) {
  const [id,intent]=arg.split('|'), c=caseById(id);
  const request=reviewRecord(c);
  if(!request||!canDecide(c))return {toast:'Only the assigned bank approver can record this decision.'};
  const returning=intent==='return';
  return {title:returning?'Return autonomy request':'Approve autonomy change',body:'<form class="p6a-form" data-p6a-decision="'+esc(id)+
   '" data-autonomy-intent="'+(returning?'return':'approve')+'">'+requestFacts(request)+
   '<div class="p6a-field"><label for="p6a-review-reason">Decision reason</label><textarea id="p6a-review-reason" name="reason" '+
   'required minlength="10" maxlength="500" rows="3"></textarea></div>'+
   '<p class="p6a-form-error" role="alert" hidden></p><div class="actions"><button class="btn primary" type="submit">'+
   (returning?'Return for changes':'Confirm approval')+'</button>'+btn('Cancel','close-dialog')+'</div></form>'};
 }

 function formError(form,message) {
  const element=form.querySelector('.p6a-form-error');
  element.hidden=false;
  element.textContent=message;
 }

 function log(action,target,detail,reason) {
  audit(action,target,detail);
  if(reason)state.audit[0].reason=reason;
 }

 function submitRequest(form,fields,reason) {
  const id=form.dataset.p6aRequest, suggestion=recommendation(id);
  const ownerKey=reviewerForAgent(id);
  if(!suggestion||suggestion.pending||currentReviewerKey()!==ownerKey)return formError(form,'The assigned manager can submit a current recommendation.');
  const amount=Number(fields.get('limit'));
  if(suggestion.level===4&&(!Number.isInteger(amount)||amount<1||amount>stepCapitalLimit)){
   return formError(form,'Enter a whole rupee limit within the sample approval cap.');
  }
  const draft=writes();
  const approvers=[ownerKey];
  if(suggestion.level===4)approvers.push(complianceReviewer);
  const request={id:'FBC-A'+(201+draft.requests.length),agentId:id,from:levelInfo(id).configuredLevel,to:suggestion.level,direction:suggestion.direction,
   limit:suggestion.level===4?{unit:'INR',amount}:null,at:Date.now(),requestedBy:presenterPerson().name,
   status:'pending',reason,approvers,evidence:rules(id),decisions:[]};
  draft.requests.push(request);
  log('Autonomy change requested',request.id,'Requested '+nameFor(request.to)+' for '+agent(id).name+'.',reason);
  window.phase7Operations?.notify({id:'autonomy-open-'+request.id,type:'autonomy',recipient:approvers[0],
   title:'Review autonomy change',detail:agent(id).name,target:{kind:'case',id:request.id},at:request.at});
  persist();
  get('detail-dialog').close();
  render();
  toast('Autonomy change sent for approval · '+request.id);
 }

 function submitDecision(form,reason) {
  const c=caseById(form.dataset.p6aDecision), request=reviewRecord(c);
  if(!canDecide(c))return formError(form,'Refresh the case and use the assigned reviewer.');
  const approve=form.dataset.autonomyIntent==='approve', actor=presenterPerson().name, at=Date.now();
  const effectiveTarget=window.phase7Operations?.holdLevel(request.agentId,request.to)??request.to;
  if(approve&&request.direction==='up'&&effectiveTarget!==request.to){
   return formError(form,'An emergency control holds agents at Recommend. Review the request when the control is released.');
  }
  if(approve&&(!deployed(request.agentId)||levelInfo(request.agentId).configuredLevel!==request.from)){
   return formError(form,'This agent’s deployment or autonomy level has changed. Return the request for a fresh review.');
  }
  if(approve&&request.direction==='up'&&!rules(request.agentId).every(rule=>rule.met)){
   return formError(form,'Step-up evidence no longer meets the policy. Return the request for a fresh review.');
  }
  request.decisions.push({name:actor,at,reason,outcome:approve?'approve':'return'});
  log(approve?'Autonomy change approved':'Autonomy change returned',request.id,
   actor+(approve?' approved ':' returned ')+nameFor(request.to)+' for '+agent(request.agentId).name+'.',reason);
  if(!approve){
   request.status='returned';
   request.decidedAt=at;
  } else if(request.decisions.length===request.approvers.length){
   request.status='approved';
   request.decidedAt=at;
   writes().changes[request.agentId]={level:request.to,limit:request.limit,at,approvers:request.decisions.map(row=>row.name),caseId:request.id};
   window.phase7Operations?.onAutonomyChanged(request.agentId,writes().changes[request.agentId]);
   log('Autonomy level changed',request.agentId,nameFor(request.from)+' to '+nameFor(request.to)+' · '+request.id,reason);
   if(request.to===4)log('Weekly sample check scheduled',request.agentId,'Due '+atDay(at+7*day)+' · '+request.id);
  } else {
   window.phase7Operations?.notify({id:'autonomy-next-'+request.id,type:'autonomy',recipient:request.approvers[request.decisions.length],
    title:'Review autonomy change',detail:agent(request.agentId).name,target:{kind:'case',id:request.id},at});
  }
  persist();
  get('detail-dialog').close();
  render();
  toast(!approve?'Autonomy change returned.':request.status==='approved'?'Autonomy level updated.':'Approval recorded. Sent to Compliance Assurance.');
 }

 document.addEventListener('submit',event=>{
  const form=event.target;
  if(!form.matches?.('[data-p6a-request],[data-p6a-decision]'))return;
  event.preventDefault();
  const fields=new FormData(form), reason=String(fields.get('reason')||'').trim();
  if(reason.length<10||reason.length>500)return formError(form,'Enter a reason between 10 and 500 characters.');
  if(form.hasAttribute('data-p6a-request'))submitRequest(form,fields,reason);
  else submitDecision(form,reason);
 });

 window.phase6Autonomy=Object.freeze({levelInfo,agreement,disagreement,hasReason,reasonNames,about,stepAction,scorecard,summary,
  recommendation,reviewCases,ownsCase,canDecide,approvalView,evaluations,history,
  actions:{'autonomy-request-open':openRequest,'autonomy-review-open':openDecision}});
})();
