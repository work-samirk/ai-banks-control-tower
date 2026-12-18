(() => {
  const functionNav = [
    ['outcomes','Business performance'], ['performance','Agents & deployments'], ['queue','Cases & decisions'],
    ['dependencies','Systems & access'], ['controls','Controls & evidence']
  ];
  const domain = {
    customer:{owner:'Retail banking and service operations',objective:'Open and service accounts with verified identity and timely responses.',outcome:'Completed customer cases',group:'Customer service',cuts:'Onboarding evidence, contact channel and grievance ageing',decision:'Refer conflicting identity evidence or a complaint nearing its deadline to the responsible reviewer.', evidence:'Verified application, identity evidence and case disposition', primary:'a01'},
    accounts:{owner:'Deposit and card operations',objective:'Complete everyday account requests and reconcile cash movements.',outcome:'Confirmed servicing outcomes',group:'Customer service',cuts:'Card controls, statements, profile changes and branch cash',decision:'Confirm the account mandate before a card or profile change. Send cash discrepancies to a branch checker.',evidence:'Account mandate, card processor status or cash journal',primary:'a07'},
    lending:{owner:'Credit and loan operations',objective:'Validate loan files, route underwriting decisions and manage arrears.',outcome:'Lending cases completed',group:'Credit operations',cuts:'Application evidence, approval queue and recovery stage',decision:'Route the credit decision or provision to the bank’s authorised owner. Track payment and exception history.',evidence:'Loan application, repayment mandate and approved credit decision',primary:'a09'},
    development:{owner:'Development finance and programme operations',objective:'Scope eligibility, cooperative servicing and scheme reporting with a bank owner.',outcome:'Shortlisted opportunities',group:'Credit operations',cuts:'Eligibility, servicing and scheme reporting',decision:'Select the programme and confirm its rules, data owner and approval path.',evidence:'Programme rules, participant records and supervisory returns'},
    markets:{owner:'Trade, wealth and securities operations',objective:'Reconcile trade and custody records, support insured service and route investment review.',outcome:'Market and servicing cases completed',group:'Market operations',cuts:'Settlement ageing, portfolio review and insurer acknowledgements',decision:'Validate trade discrepancies and route advice or adjudication to the licensed owner.',evidence:'Trade reference, dated portfolio position or insurer receipt',primary:'a17'},
    partners:{owner:'Payments, acquiring and partner operations',objective:'Reconcile merchant settlements, manage payment disputes and track approved payouts.',outcome:'Confirmed payment and partner outcomes',group:'Payments operations',cuts:'Payment rail, partner, acknowledgement state and evidence breaks',decision:'Confirm whether the bank or processor acknowledged the action before a settlement correction or submission.',evidence:'Original payment, settlement batch, dispute case and bank ledger posting',primary:'a20'},
    treasury:{owner:'Treasury, finance and capital management',objective:'Close financial exceptions and monitor funding, concentration and capital.',outcome:'Finance and treasury cases completed',group:'Balance sheet',cuts:'Liquidity forecast, ledger differences and close milestones',decision:'Escalate an unexplained position or concentration issue to Treasury or Financial Control.',evidence:'Ledger control totals, valuation time, treasury scenario and reviewer sign-off',primary:'a27'},
    governance:{owner:'Risk, compliance and internal audit',objective:'Control financial crime exposure, implement obligations and retain decision evidence.',outcome:'Risk and control cases cleared',group:'Bank-wide controls',cuts:'Investigation workload, control findings and regulatory follow-up',decision:'Assign obligations by legal entity. Keep investigator disposition, filing and approvals distinct.',evidence:'Source obligation, controlled case evidence and signed disposition',primary:'a32'},
    technology:{owner:'Technology, security and privacy',objective:'Restore critical bank services and verify remediation and access controls.',outcome:'Technology and security cases completed',group:'Platform operations',cuts:'Incident impact, recovery timing and remediation severity',decision:'Verify recovery from the authoritative service record before closing an incident.',evidence:'Impact timeline, change record and recovery test evidence',primary:'a42'},
    corporate:{owner:'Procurement, people and corporate services',objective:'Follow up on supplier, staff, expense and records obligations.',outcome:'Corporate assurance cases completed',group:'Internal operations',cuts:'Supplier reviews, staff qualifications, expense coding and disposal controls',decision:'Verify independent approval on supplier or records actions. Hold records under legal retention.',evidence:'Supplier agreement, evidence expiry, expense approval or legal hold',primary:'a45'}
  };

  const running=a=>deployment(a.id)==='Active';
  const caseLink=c=>link(esc(c.name),'case/'+c.id);
  const agentLink=a=>link(esc(a.name),'agent/'+a.id);
  const queue=(cohort,scope={})=>scopedUrl('cases/all',{...scope,cohort});
  const allocation=scope=>Object.keys(scope).length?scopedUrl('operations/allocation',scope):'operations/allocation';
  const spendValue=paise=>paise===null?'Unavailable':rupee(paise/100);
  function spendSummary(scope={},period=reportingWindow()){
    const meter=window.aiOpsData;
    return meter.summarize(meter.filterRecords(meter.entries(state),{...scope,...period}));
  }
  function caseTime(rows){
    if(!rows.length)return 'Unavailable';
    const hours=rows.map(c=>(verifiedResolution(c)-c.at)/3600000).sort((a,b)=>a-b);
    const middle=Math.floor(hours.length/2);
    const median=hours.length%2?hours[middle]:(hours[middle-1]+hours[middle])/2;
    return median>=24?(median/24).toFixed(1)+' d':median.toFixed(1)+' h';
  }
  const unitHours=minutes=>number(Math.round(minutes/6)/10)+' h';
  function effortSummary(cases){
    const measured=cases.map(staffTime).filter(n=>n!==null);
    return {covered:measured.length,minutes:measured.length?measured.reduce((total,n)=>total+n,0):null};
  }
  function caseMetrics(cohorts,scope={}){
    const {open,concluded,deadlines,onTime}=cohorts;
    return metric('Cases in progress',open?number(open.length):'Unavailable',
     open?'Current snapshot · '+reportingDayFormat.format(reportingClock()):'Historical backlog unavailable',
     'Files',open?queue('in-progress',scope):'')+
     metric('Cases concluded',number(concluded.length),'Verified dispositions recorded in this period','CircleCheck',queue('concluded',scope),'teal')+
     metric('Cleared on time',pct(onTime.length,deadlines.length),number(onTime.length)+' of '+number(deadlines.length)+' with a known deadline',
      'Clock3',queue('deadline',scope),'plum');
  }
  const trendMeasures=[['spend','Spend'],['concluded','Cases concluded'],['hours','Hours saved']];
  function trends(cohorts,period){
    const key=trendMeasures.some(([id])=>id===params.get('trend'))?params.get('trend'):'spend';
    const [,label]=trendMeasures.find(([id])=>id===key);
    const rows=reportBuckets(period).map(bucket=>{
      const cases=cohorts.concluded.filter(c=>inReportingWindow(verifiedResolution(c),bucket));
      if(key==='concluded')return {...bucket,value:cases.length,display:number(cases.length),target:queue('concluded',{bucket:bucket.key})};
      if(key==='hours'){
        const effort=effortSummary(cases);
        return {...bucket,value:effort.minutes===null?null:effort.minutes/60,
          display:effort.minutes===null?'Unavailable':unitHours(effort.minutes)+' · '+effort.covered+' of '+cases.length+' cases',
          target:queue('hours',{bucket:bucket.key})};
      }
      const summary=spendSummary({},bucket);
      return {...bucket,value:summary.spendPaise===null?null:summary.spendPaise/100,display:spendValue(summary.spendPaise),
        target:scopedUrl('operations/records',{bucket:bucket.key})};
    });
    const nav='<nav class="tabs report-trends" aria-label="Trend measure">'+trendMeasures.map(([id,name])=>
      '<a class="tab-link '+(key===id?'selected':'')+'" href="#'+(id==='spend'?'overview':scopedUrl('overview',{trend:id}))+'"'+
      (id===key?' aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
    const copy={
      spend:'Model, tools and compute charges from the metering ledger.',
      concluded:'Unique cases grouped by the date their verified disposition was recorded.',
      hours:'Approved baseline minutes less recorded human review and rework minutes, across eligible cases.'
    };
    const sources={
      spend:actionLink('Open spend allocation','operations/allocation'),
      concluded:actionLink('View concluded cases',queue('concluded')),
      hours:actionLink('Inspect case coverage',queue('hours'))
    };
    const available=rows.some(row=>row.value!==null);
    const chart=available?plot([{name:label,values:rows.map(row=>row.value)}],rows.map(row=>row.label),190,false):
      empty(key==='hours'?'No validated handling-time baseline and recorded human time are available for the same cases.':'No priced meter records in this period.');
    const detail='<details class="report-data"><summary>View trend data</summary>'+table(['Period',label,'Source'],rows.map(row=>[
      esc(row.label),esc(row.display),link(key==='spend'?'Meter records':'Cases',row.target)
    ]))+'</details>';
    return section('Operating trends',nav+'<p class="reporting-note">'+copy[key]+'</p>'+chart+detail,'',sources[key]);
  }
  function operatingAgents(scope={},period=reportingWindow()){
    const active=agents.filter(a=>running(a)&&(!scope.branch||scope.branch===a.branch));
    const attempted=new Set(runsInWindow(period).map(r=>r.agent));
    return {active,observed:active.filter(a=>attempted.has(a.id)).length};
  }
  function functionScorecard(){
    const byAttention=branches.map(b=>[b,(caseCohorts().open||[]).filter(c=>c.branch===b.id&&(c.status==='Needs review'||c.status==='Blocked'||caseOverdue(c,reportingClock()))).length]).sort((a,b)=>b[1]-a[1]);
    const rows=byAttention.slice(0,5).map(([b])=>{
      const scope={branch:b.id}, cohorts=caseCohorts(reportingWindow(),scope), operating=operatingAgents(scope), spend=spendSummary(scope);
      return [link('<b>'+esc(b.id==='governance'?'Risk & Governance':b.short)+'</b>','function/'+b.id)+
       (b.id==='governance'?'<br><small>AML and Compliance</small>':b.id==='treasury'?'<br><small>Finance &amp; reconciliation</small>':''),
       link(number(operating.active.length),'function/'+b.id+'/performance'),
       cohorts.open?link(number(cohorts.open.length),queue('in-progress',scope)):'Unavailable',
       link(number(cohorts.concluded.length),queue('concluded',scope)),
       link(pct(cohorts.onTime.length,cohorts.deadlines.length),queue('deadline',scope)),
       link(caseTime(cohorts.concluded),queue('concluded',scope)),
       link(spendValue(spend.spendPaise),allocation(scope))];
    });
    return '<div id="brief-functions">'+section('Function scorecard',
      table(['Bank function','Operating agents','In progress','Concluded','On time','Median turnaround','Metered spend'],rows),
      'Five functions with the most open decisions, overdue work or blocks.',link('All 10 functions →','functions'))+'</div>';
  }
  function needsAttention(cohorts,scope={}){
    const open=cohorts.open;
    if(!open)return section('Needs attention',empty('A historical breakdown of holds and ownership is unavailable.'));
    const byCase=new Map();
    for(const run of allRuns())if(!byCase.has(run.caseId))byCase.set(run.caseId,run);
    const lateIds=new Set(cohorts.overdue.map(c=>c.id));
    const candidates=open.map(c=>({c,r:byCase.get(c.id),hold:caseHoldingPoint(c,byCase.get(c.id)),late:lateIds.has(c.id)}))
      .filter(x=>x.late||x.hold.priority)
      .sort((a,b)=>Number(b.c.featured)-Number(a.c.featured)||Number(b.late)-Number(a.late)||b.hold.priority-a.hold.priority)
      .slice(0,7);
    const overdueLabel=c=>{
      const days=Math.max(1,Math.ceil((reportingWindow().clock-c.deadline)/day));
      return days+(days===1?' day overdue':' days overdue');
    };
    const body=candidates.length?table(['Holding point','Case and function','Next step'],candidates.map(({c,r,hold,late})=>[
      badge(hold.label,hold.tone)+(late?'<br><small class="overdue-label">'+overdueLabel(c)+'</small>':''),
      caseLink(c)+'<br><small>'+esc(c.id+' · '+branch(c.branch).short+' · '+(c.owner||'Unassigned'))+'</small>',
      link(hold.action,hold.trace&&r?'run/'+r.id+'/trace':'case/'+c.id+(c.status==='Needs review'?'/approvals':''))
    ])):empty('No overdue or held cases need attention.');
    return section('Needs attention',body,number(cohorts.overdue.length)+' past deadline · '+number(open.filter(c=>c.status==='Blocked').length)+' blocked',
      link('Awaiting approval →',Object.keys(scope).length?scopedUrl('cases/approvals',scope):'cases/approvals'));
  }
  function decisionDesk(cohorts,period){
    const person=presenterPerson(), reviewer=state.role==='Operations reviewer';
    const open=cohorts.open;
    const queuePath=reviewer?'cases/mine':'cases/approvals';
    const action=reviewer?actionLink('Start review queue',queuePath,'primary'):link('View approval queue →',queuePath);
    const heading=reviewer?'Needs your decision':'Waiting on your teams';
    if(!open)return '<section class="review-desk" aria-labelledby="decision-desk-title"><div class="review-desk-head"><div><h2 id="decision-desk-title">'+heading+'</h2><p>Open the current period to view the pending queue.</p></div>'+action+'</div></section>';
    const pending=open.filter(c=>c.status==='Needs review'&&(!reviewer||c.owner===person.team));
    const late=[...(cohorts.overdue||[])].filter(c=>!reviewer||c.owner===person.team).sort((a,b)=>a.deadline-b.deadline)[0];
    const due=open.filter(c=>(!reviewer||c.owner===person.team)&&knownDeadline(c)&&c.deadline>period.clock&&c.deadline<=period.clock+day);
    const regulatory=window.regulatoryObligations?.().find(item=>item.due>period.clock);
    const overdueDays=late?Math.max(1,Math.ceil((period.clock-late.deadline)/day)):0;
    const item=(label,value,description,target,tone='')=>{
      const body='<span>'+label+'</span><strong>'+value+'</strong><small>'+esc(description)+'</small>';
      return target?'<a class="review-summary '+tone+'" href="#'+esc(target)+'">'+body+'</a>':'<div class="review-summary '+tone+'">'+body+'</div>';
    };
    return '<section class="review-desk" aria-labelledby="decision-desk-title"><div class="review-desk-head"><div><h2 id="decision-desk-title">'+heading+'</h2><p>'+
      (reviewer?esc(person.name+' · '+person.team):'Bank decisions, deadlines and follow-ups')+'</p></div>'+action+'</div><div class="review-summary-grid">'+
      item(reviewer?'Assigned to me':'Awaiting approval',number(pending.length),'Cases pending review',queuePath,'blue')+
      item('Oldest overdue item',late?overdueDays+(overdueDays===1?' day overdue':' days overdue'):'None',late?late.id+' · '+late.owner:'No open deadline breaches',late?'case/'+late.id:'',late?'risk':'')+
      item('Due in 24 hours',number(due.length),'Open cases with a recorded deadline',reviewer?scopedUrl('cases/due',{owner:person.team}):'cases/due')+
      item('Next regulatory deadline',regulatory?esc(reportingDayFormat.format(regulatory.due)):'None scheduled',regulatory?regulatory.title+' · '+regulatory.links.map(item=>item.id).join(', '):'No upcoming deadline in the reporting calendar',regulatory?'governance/regulatory?obligation='+regulatory.id:'')+
      '</div></section>';
  }
  function execBrief(){
    const period=reportingWindow(), cohorts=caseCohorts(period), effort=effortSummary(cohorts.concluded);
    const operating=operatingAgents(), spend=spendSummary(), attempts=runsInWindow(period);
    const priced=attempts.filter(r=>Number.isFinite(r.cost));
    const runCost=priced.reduce((total,r)=>total+Math.round(r.cost*100),0);
    const runSummary=number(attempts.length)+' attempts · '+(priced.length?rupee(runCost/100):'Cost unavailable');
    return '<div class="tower-review"><header class="control-page-head"><div><h1>Control Tower</h1><p>Bank decisions, agent activity and outcomes.</p></div>'+reportingControls()+'</header>'+
      decisionDesk(cohorts,period)+'<section aria-label="Operating metrics"><div class="grid tower-metrics">'+
      metric('Operating agents',number(operating.active.length),number(operating.observed)+' with recorded attempts','Blocks','functions')+
      caseMetrics(cohorts)+
      metric('All AI usage spend',spendValue(spend.spendPaise),spend.pricedRecords?'Models, tools and compute'+(spend.unpricedRecords?' · partial coverage':''):'No priced meter records','Wallet','operations/allocation')+
      metric('Estimated staff hours saved',effort.minutes===null?'Not measured yet':unitHours(effort.minutes),
       effort.minutes===null?'Needs validated time-per-case inputs':effort.covered+' of '+cohorts.concluded.length+' concluded cases with validated inputs','Activity',queue('hours'))+'</div>'+
      '<div class="tower-cost-foot"><strong>Case-linked agent run cost</strong><span>'+esc(runSummary)+'</span>'+link('View agent runs →','runs/all')+'</div></section>'+
      '<div class="tower-stack">'+needsAttention(cohorts)+trends(cohorts,period)+functionScorecard()+'</div></div>';
  }
  function directory(){
    return head('Bank Functions','Open a function to see business outcomes, deployed agents and decisions that need the bank’s attention.',actionLink('Function scorecard','overview/brief-functions'),'Function directory')+
      '<div class="directory-intro"><div>'+glyph('Landmark')+'<strong>'+number(branches.length)+' bank functions</strong><p>Each page ties outcomes, cases and agent activity to its operating area.</p></div><div>'+glyph('Blocks','teal')+'<strong>'+number(agents.length)+' mapped agents</strong><p>Find available agents and operating deployments by function.</p></div></div>'+
      '<div class="page-section grid grid-2">'+branches.map((b,i)=>{
       const d=domain[b.id],cs=caseCohorts(reportingWindow(),{branch:b.id}),as=agents.filter(a=>a.branch===b.id);
       return '<article class="panel directory-tile"><div class="between">'+glyph(branchIcons[i],['','teal','plum','amber'][i%4])+(as.length?badge(as.filter(running).length+' active · '+as.length+' mapped'):badge('Coverage gap: 20 candidate workflows, 0 agents mapped','warn'))+'</div><h2>'+link(esc(b.name),'function/'+b.id)+'</h2><p>'+esc(d.objective)+'</p>'+
        '<div class="directory-values"><div><small>Operating owner</small><b>'+esc(d.owner)+'</b></div><div><small>Cases concluded</small><b>'+number(cs.concluded.length)+'</b></div></div>'+
        '<div class="actions">'+actionLink('Open function →','function/'+b.id)+actionLink('View agents','marketplace/'+b.id,'ghost')+'</div></article>';
      }).join('')+'</div>';
  }
  function gapPage(active){
    const intro=section('Research coverage',empty('Coverage gap: 20 candidate workflows, 0 agents mapped.'),'Pine Labs discovery shortlist');
    const items=[
     ['Programme eligibility','Confirm the authoritative programme, applicant evidence and eligibility decision owner.'],
     ['Cooperative servicing','Identify the member and facility systems, allowed service changes and evidence of approval.'],
     ['Public programme reporting','Agree on the template, reporting calendar, reconciliation and submission owner.']
    ];
    if(active==='controls')return section('Bank validation needed',items.map(([n,d])=>'<div class="kv"><dt>'+esc(n)+'</dt><dd>'+esc(d)+'</dd></div>').join(''),'Control design before activation');
    if(active==='dependencies')return section('Interfaces to assess',table(['System to identify','Validation needed'],items.map(([a,b])=>[esc(a),esc(b)])),'Bank ownership and access are still to be confirmed');
    return '<div class="grid grid-2">'+intro+section('Opportunity inventory',items.map(([n,d])=>'<div class="kv"><dt>'+esc(n)+'</dt><dd>'+esc(d)+'</dd></div>').join(''),'Examples for discovery')+'</div>';
  }
  function agentScorecard(items,window){
    const attempts=runsInWindow(window);
    return table(['Agent','Deployment','Opened','In progress','Concluded','On time','Median turnaround','Attempts','Metered spend'],items.map(a=>{
      const scope={agent:a.id,branch:a.branch}, cohort=caseCohorts(window,scope), spend=spendSummary(scope,window);
      return [agentLink(a),badge(deployment(a.id)),link(number(cohort.opened.length),queue('opened',scope)),
       cohort.open?link(number(cohort.open.length),queue('in-progress',scope)):'Unavailable',
       link(number(cohort.concluded.length),queue('concluded',scope)),
       link(pct(cohort.onTime.length,cohort.deadlines.length),queue('deadline',scope)),
       link(caseTime(cohort.concluded),queue('concluded',scope)),
       link(number(count(attempts,r=>r.agent===a.id)),runsUrl('agent',a.id)),
       link(spendValue(spend.spendPaise),allocation(scope))];
    }));
  }
  function functionPage(){
    const b=branch(sub);if(!b)return directory();
    const d=domain[b.id],active=extra||'outcomes',as=agents.filter(a=>a.branch===b.id);
    const scope={branch:b.id}, window=reportingWindow(), cohorts=caseCohorts(window,scope);
    const rs=runsInWindow(window).filter(r=>agent(r.agent)?.branch===b.id);
    const deployment=operatingAgents(scope,window), spend=spendSummary(scope,window);
    const title=b.short;
    const banner='<div class="function-banner">'+glyph(branchIcons[branches.indexOf(b)])+'<div><h1>'+esc(title)+'</h1><p>'+
      esc(b.name===title?d.objective:b.name+' · '+d.objective)+'</p></div><div class="function-owner"><small>Operating owner</small><b>'+esc(d.owner)+'</b></div></div>';
    const menu=tabs(functionNav,active);
    if(!as.length)return banner+menu+gapPage(active);
    const compliance=b.id==='governance'?section('Compliance',regulatoryLinks(),'Review regulatory change and policy alignment.',
      actionLink('Regulatory agent','agent/a32')):'';
    const priority=b.id==='governance'?'<div class="page-section actions">'+actionLink('AML transaction monitoring','agent/'+amlAgentId,'primary')+'</div>':
      b.id==='customer'?'<div class="page-section actions">'+actionLink('Customer service cases',casesUrl('branch',b.id))+'</div>':
      b.id==='treasury'?'<div class="page-section actions">'+actionLink('Finance &amp; reconciliation agent','agent/a27')+'</div>':'';
    const scorecard=section('Agents behind this function',agentScorecard(as,window),'Case volumes and cost by deployment.',
      link('Browse Professional Agents →','marketplace/'+b.id));
    if(active==='performance')return banner+menu+scorecard+'<div class="page-section">'+
      section('Latest attempts',runRows(rs.slice(0,10)),'Technical attempts for this function',link('Inspect all attempts →',runsUrl('branch',b.id)))+'</div>';
    if(active==='queue')return banner+menu+'<div class="grid grid-3">'+caseMetrics(cohorts,scope)+'</div>'+
      '<div class="page-section tower-stack">'+needsAttention(cohorts,scope)+
      section('Where work waits',bars(['Open','Needs review','Blocked'].map(status=>[
       status,count(cohorts.open||[],c=>c.status===status),scopedUrl('cases/all',{branch:b.id,status,cohort:'in-progress'})
      ])),cohorts.open?'Current case state':'Historical backlog unavailable',link('Open case queue →',casesUrl('branch',b.id)))+'</div>';
    if(active==='dependencies'){
      const ids=[...new Set(as.flatMap(x=>x.dependencies))];
      return banner+menu+section('Bank systems and access',table(['Bank system','Connection state','Bank owner','Agents using this system'],ids.map(id=>{
       const c=connector(id),dep=as.filter(a=>a.dependencies.includes(id));return [link(esc(c.name),'connector/'+id),badge(c.health),esc(c.owner),'<div class="inline-deps">'+dep.map(agentLink).join('')+'</div>'];
      })),'Agent dependencies and connection status',link('Bank integrations →','integrations/systems'))+
      '<div class="page-section">'+section('What the bank must verify',kv([['Source of evidence',esc(d.evidence)],['Approval and exception',esc(d.decision)],['Dependencies',ids.length+' mapped bank interfaces'],['Connector permissions','Confirm the legal entity, source fields, retention and allowed writes against each connector contract.']]))+'</div>';
    }
    if(active==='controls'){
      return banner+menu+'<div class="grid grid-2">'+section('Decision guardrails',kv([['Decision boundary',esc(d.decision)],['Evidence required',esc(d.evidence)],['Approval queue',link('Review pending cases →',scopedUrl('cases/approvals',scope))],['Controls',link('Open governance policies →','governance/policies')]]))+
      section('Agent approval and hold rules',table(['Agent','Reviewing role','When to hold'],as.map(a=>[agentLink(a),'<span class="wrap-cell">'+esc(a.approval)+'</span>','<span class="wrap-cell">'+esc(a.exception)+'</span>'])),'Rules captured for each mapped workflow')+'</div>';
    }
    const failed=count(rs,isTechnicalException);
    return banner+menu+priority+
     '<div class="page-section grid tower-metrics">'+
      metric('Operating agents',number(deployment.active.length),deployment.observed+' with recorded attempts','Blocks','function/'+b.id+'/performance')+
      caseMetrics(cohorts,scope)+
      metric('Metered spend',spendValue(spend.spendPaise),spend.pricedRecords?'Charges attributed to this function':'No priced records mapped to the function','Wallet',allocation(scope),'amber')+
      metric('Median turnaround',caseTime(cohorts.concluded),'From case opening to verified disposition','Clock3',queue('concluded',scope),'teal')+'</div>'+
     '<div class="page-section tower-stack">'+compliance+scorecard+needsAttention(cohorts,scope)+
      section('Agent reliability',kv([
       ['Recorded attempts',link(number(rs.length),runsUrl('branch',b.id))],
       ['Technical completion',pct(count(rs,r=>technicalRunStatus(r)==='Completed'),rs.length)],
       ['Failed or blocked attempts',link(number(failed),scopedUrl('runs/all',{branch:b.id,outcome:'exception'}))]
      ]),'Run states come from Agent Runs. Bank review and evidence holds are listed with the cases.')+'</div>';
  }
  const channelItems = [
    ['Bank-provided assistant','The bank’s app, website or assisted channels authenticate the customer. Read account status or draft a request, then confirm it in the bank channel.','Landmark','integrations/lab','Open bank assistant lab'],
    ['Customer-selected assistant','Bank MCP tools expose permitted banking services. Check assistant trust, the record-specific grant, expiry and revocation on every lookup.','Cable','integrations/mcp','Open Bank MCP tools'],
    ['White-label merchant services','A bank can offer approved merchant workflows under its own brand. Settlement, payout and refund investigations use merchant-scoped evidence and bank approvals.','Store','function/partners','Open merchant operations']
  ];
  function channelCards(){
    return '<div class="grid grid-3">'+channelItems.map(([title,txt,i,r,label])=>'<article class="panel brief-lane">'+glyph(i,'teal')+'<h3>'+esc(title)+'</h3><p>'+esc(txt)+'</p>'+actionLink(esc(label),r)+'</article>').join('')+'</div>';
  }
  function channels(){
    return head('Bank & Merchant Channels','Bank assistant, third-party assistant access and merchant services.',actionLink('Back to bank systems','integrations/systems'),'Agentic banking')+
     channelCards()+'<div class="page-section">'+section('Where authority is checked',
     '<div class="brief-chain"><span>'+glyph('UserRound')+' Customer or merchant</span>'+icon('ChevronRight')+'<span>'+glyph('ShieldCheck','teal')+' Identity and scope</span>'+icon('ChevronRight')+'<span>'+glyph('Cable')+' Bank tool or connector</span>'+icon('ChevronRight')+'<span>'+glyph('ClipboardCheck','amber')+' Bank decision</span></div>'+
     table(['Path','Access boundary','Bank outcome','Open'],[
      ['Bank assistant','Authenticated bank customer session','Bank confirms the approved request and writes a case receipt.',link('Try the bank path','integrations/lab')],
      ['External assistant','Registered assistant and a revocable grant for a named bank record','Lookup returns a limited view. An action needs bank confirmation.',link('View trust and grants','governance/trust')],
      ['Merchant workflow','Bank-approved merchant scope and contracted evidence source','An authorised bank team confirms settlement, dispute or payout evidence.',link('View payment workflows','function/partners/performance')]
     ]),'Authorisation, evidence and bank completion each have their own record')+'</div>';
  }
  window.leadershipRework={overview:execBrief,functions:directory,functionDetail:functionPage,channels};

})();

(() => {
  const iconsByFunction = {
    customer: 'ContactRound',
    accounts: 'WalletCards',
    lending: 'Files',
    development: 'Sprout',
    markets: 'ChartNoAxesCombined',
    partners: 'Network',
    treasury: 'Landmark',
    governance: 'ShieldCheck',
    technology: 'Server',
    corporate: 'Building2',
  };
  const blockedStates = new Set(['Blocked', 'Pending', 'Degraded', 'Failed']);
  const systemsFor = entry => entry.dependencies.map(connector).filter(Boolean);
  const ref = (entry, page = '') => 'agent/' + entry.id + (page ? '/' + page : '');
  const catalogRef = id => 'marketplace' + (id === 'all' ? '' : '/' + id);
  const iconFor = id => iconsByFunction[id] || 'Blocks';
  const deploymentLabel = status => status === 'Proposed' ? 'Available' : status;

  function readiness(entry) {
    const systems = systemsFor(entry);
    const pending = systems.filter(system => system.health === 'Pending').length;
    const exception = systems.filter(system => blockedStates.has(system.health)).length;
    const ready = systems.length - exception;
    return {systems,pending,exception,ready};
  }
  function healthLabel(entry) {
    const {pending, exception} = readiness(entry);
    if (pending) return badge('Access pending', 'warn');
    if (exception) return badge('Connection needs review', 'warn');
    return badge('Connections healthy', 'good');
  }
  function labelCell(text, value) {
    return '<div class="mr-label-cell"><span>' + esc(text) + '</span><strong>' + value + '</strong></div>';
  }
  function miniStep(title, description, ico) {
    return '<div class="mr-step">' + glyph(ico) + '<div><strong>' + esc(title) + '</strong><p>' +
      esc(description) + '</p></div></div>';
  }
  function wrap(content) {
    return '<div class="mr-workspace">' + content + '</div>';
  }
  function catalogHeader() {
    const active = agents.filter(a => deployment(a.id) === 'Active').length;
    const configured = agents.filter(a => deployment(a.id) === 'Configured').length;
    const available = agents.filter(a => deployment(a.id) === 'Proposed').length;
    const covered = new Set(agents.map(a => a.branch)).size;
    const isDistribution = sub === 'distribution';
    const overview = [
      ['Catalogue agents', number(agents.length)],
      ['Active agents', number(active)],
      ['Configured', number(configured)],
      ['Available to deploy', number(available)],
      ['Functions covered', covered + ' of ' + branches.length],
    ];
    return '<header class="mr-catalog-heading"><div><h1>Professional Agents</h1>' +
      '<p>' + (isDistribution ? 'Review approved channels and their release requirements.' :
        'Find an agent by banking function and review its deployment readiness.') + '</p></div>' +
      actionLink(isDistribution ? 'Back to catalogue' : 'Distribution & publishing',
        isDistribution ? catalogRef('all') : 'marketplace/distribution') + '</header><div class="catalogue-period">' + reportingControls() + '</div>' +
      (isDistribution ? '' : '<dl class="mr-catalog-summary" aria-label="Catalogue totals">' +
        overview.map(([label,value])=>'<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>').join('') +
        '</dl>');
  }
  function branchNav(scope, totals) {
    const items = [{id:'all',name:'All banking functions',short:'All banking functions'}, ...branches];
    return '<nav class="mr-categories" aria-label="Agent catalogue categories"><h2>Banking functions</h2>' +
      items.map(b => {
        const count = b.id === 'all' ? agents.length : totals.get(b.id) || 0;
        const name = b.short || b.name;
        return '<a class="mr-category ' + (b.id === scope ? 'active' : '') + '" href="#' + catalogRef(b.id) +
          '" title="' + esc(b.name) + '"' + (b.id === scope ? ' aria-current="page"' : '') + '>' +
          icon(b.id === 'all' ? 'Blocks' : iconFor(b.id)) + '<span>' + esc(name) +
          '</span><small aria-label="' + count + ' agents">' + count + '</small></a>';
      }).join('') + '</nav>';
  }
  function outcomeMetrics() {
    const period = reportingWindow();
    const runsByCase = new Map();
    for (const run of allRuns()) {
      if (!runsByCase.has(run.caseId)) runsByCase.set(run.caseId, []);
      runsByCase.get(run.caseId).push(run);
    }
    const summary = new Map();
    for (const c of caseCohorts(period).concluded) {
      if (!summary.has(c.agent)) summary.set(c.agent, {outcomes:0, priced:0, cost:0});
      const value = summary.get(c.agent);
      value.outcomes += 1;
      const resolvedAt = verifiedResolution(c);
      const relevant = (runsByCase.get(c.id) || []).filter(r=>r.at <= resolvedAt);
      // Cohort costs apply only when every attempt is attributable, priced and in scope.
      if (relevant.length && relevant.every(r=>r.agent === c.agent && inReportingWindow(r.at,period) &&
          Number.isFinite(r.cost) && r.cost > 0)) {
        value.priced += 1;
        value.cost += relevant.reduce((sum,r)=>sum + r.cost,0);
      }
    }
    return summary;
  }
  function compactEntry(a, metrics) {
    const {systems, pending, exception} = readiness(a);
    const state = deployment(a.id);
    const stateStyle = {Active:'active',Configured:'configured',Paused:'paused',Proposed:'available'}[state] || 'available';
    const needsFix = exception > pending;
    const needsAccess = !systems.length || pending > 0;
    const signal = needsFix ? 'Needs connection fix' : needsAccess ? 'Needs access' : 'Ready';
    const outcomeCount = metrics?.outcomes || 0;
    const unitCost = outcomeCount && metrics.priced === outcomeCount ? rupee(metrics.cost / outcomeCount) : '';
    const outcomes = state === 'Active' ?
      '<dl class="mr-card-metrics"><div><dt>Outcomes in period</dt><dd>' + number(outcomeCount) + '</dd></div>' +
      (unitCost ? '<div><dt>Est. run cost per outcome</dt><dd>' + esc(unitCost) + '</dd></div>' : '') + '</dl>' : '';
    return '<article class="mr-agent-card" aria-labelledby="catalogue-title-' + esc(a.id) + '"><header><h3 id="catalogue-title-' +
      esc(a.id) + '">' + esc(a.name) + '</h3><span class="mr-deployment mr-deployment-' + stateStyle + '">' +
      esc(deploymentLabel(state)) + '</span></header><p>' + esc(a.summary) + '</p>' + outcomes +
      '<footer><span class="mr-readiness ' + (needsFix || needsAccess ? 'mr-readiness-warn' : 'mr-readiness-good') + '">' +
      icon(needsFix || needsAccess ? 'CircleAlert' : 'CircleCheck') + esc(signal) + '</span>' +
      '<a class="mr-open-agent" aria-label="View agent: ' + esc(a.name) + '" href="#' + ref(a) + '">View agent <span aria-hidden="true">→</span></a></footer></article>';
  }
  function categoryRows(scope, entries, metricsByAgent, totals) {
    const groups = scope === 'all' ? branches : branches.filter(b => b.id === scope);
    return groups.map(b => {
      const planned = totals.get(b.id) || 0;
      const matching = entries.filter(a => a.branch === b.id);
      if (!matching.length && (planned || (scope === 'all' && (agentQuery || filters.marketStatus)))) return '';
      const caption = scope === 'all' && planned ? link('View category →',catalogRef(b.id)) :
        link('Open function dashboard →','function/'+b.id);
      const coverage = b.id === 'development' ? 'Coverage gap: 20 candidate workflows, 0 agents mapped' : 'No agents mapped';
      const cards = matching.length ? '<div class="mr-agent-grid">' + matching.map(a=>compactEntry(a,metricsByAgent.get(a.id))).join('') + '</div>' :
        '<div class="mr-empty mr-coverage"><p>' + esc(coverage) + '</p></div>';
      return '<section class="mr-agent-group"><header><div><h2>' + esc(b.short || b.name) + '</h2>' +
        (planned ? '<p>' + esc(matching.length === planned ? planned + ' agents' : matching.length + ' of ' + planned + ' agents') + '</p>' : '') +
        '</div>' + caption + '</header>' + cards + '</section>';
    }).join('');
  }
  function distribution() {
    const channels = [
      ['Staff deployment','Bank employees','Internal account, loan, settlement and risk workflows. Bank-approved scopes and human decision rules apply.',
        catalogRef('all'),'Open bank catalogue'],
      ['Bank customer assistant','Bank’s own channels','Selected public help and customer-authorised actions. Uses bank-approved tools and the bank’s service or consent journey.',
        'integrations/lab','Open customer journey lab'],
      ['External assistant access','MCP','Customer-selected assistant can call approved tools after bank authentication and a customer grant for the requested resource.',
        'integrations/mcp','Inspect published tool catalogue'],
      ['White-label merchant distribution','Bank-designated merchant channel','Merchant commerce and servicing use a bank or partner’s release route. Merchant records stay under their own permissions.',
        'function/partners','Explore merchant and payment workflows'],
    ];
    const release = [
      ['Application details','Name the developer, target audience, workflow, version and bank sponsor.'],
      ['Access declaration','Review required connectors, fields, permissions, customer grants and action limits.'],
      ['Bank evaluation','Test against case evidence and record any fallback or access issues.'],
      ['Publish and monitor','Release to the authorised channel. Record publisher, version and entitlement. Review runs and costs after release.'],
    ];
    return wrap(catalogHeader()+
      '<div class="grid grid-2 mr-distribution">'+channels.map(([title,audience,detail,href,label])=>
        section(esc(title),'<div class="mr-distribution-body"><p>'+esc(detail)+'</p>'+actionLink(esc(label),href)+'</div>',esc(audience))).join('')+'</div>'+
      '<div class="grid wide-narrow">'+section('Governed developer publishing', '<div class="mr-workflow">'+release.map(([title,desc])=>
        miniStep(title,desc,'ClipboardList')).join('')+'</div>','Release requirements for bank and merchant channels.')+
      section('Release evidence',kv([
        ['Package','Agent version, named owner and target channel'],
        ['Permissions','Required bank systems, selected resources and approval boundary'],
        ['Evaluation','Scenario result, reviewer decision and rollback plan'],
        ['Distribution','Publish after channel approval']
      ])+ '<div class="mr-actions">'+link('Review evaluations →','governance/evaluations') +
      link('Review connection health →','integrations/health')+'</div>')+'</div>');
  }
  function list() {
    if (sub === 'distribution') return distribution();
    const scope = branches.some(b => b.id === sub) ? sub : 'all';
    const q = agentQuery.toLowerCase().trim();
    const status = filters.marketStatus || '';
    const totals = new Map();
    const metricsByAgent = outcomeMetrics();
    for (const a of agents) totals.set(a.branch, (totals.get(a.branch) || 0) + 1);
    const entries = agents.filter(a => (scope === 'all' || a.branch === scope) &&
      (!status || deployment(a.id) === status) &&
      (!q || [a.name,a.workflow,a.summary,a.example,branch(a.branch)?.name].join(' ').toLowerCase().includes(q)));
    const groups = categoryRows(scope, entries, metricsByAgent, totals);
    return wrap(catalogHeader() + '<div class="mr-catalog-layout">' + branchNav(scope, totals) +
      '<div class="mr-catalog-list"><div class="mr-toolbar"><label class="mr-search">' + icon('Search') +
      '<input type="search" data-search="agentQuery" aria-label="Search agents" placeholder="Search an agent, workflow or use case" value="' + esc(agentQuery) + '"></label>' +
      '<div class="mr-toolbar-select"><select aria-label="Filter by deployment" data-filter="marketStatus">' +
      opt([['','All deployment states'],'Active','Configured',['Proposed','Available'],'Paused'],status) + '</select></div>' +
      '<span class="muted" aria-live="polite">' + number(entries.length) + ' agents shown</span></div>' +
      (groups || '<div class="mr-empty"><strong>No agents match</strong><p>Try another function, deployment state or search term.</p></div>') +
      '</div></div>');
  }
  function lifecycle(a, systems, current, sample) {
    const checks = readiness(a);
    const setup = current === 'Proposed' ? 'Awaiting configuration' : 'Configuration saved';
    const setupOk = current !== 'Proposed';
    const cards = [
      ['Bank scope', 'Legal entity, approved use and responsible team', setup, setupOk],
      ['Bank interfaces', 'Read and write permissions per system', checks.ready + ' of ' + systems.length + ' healthy', checks.exception === 0],
      ['Execution test', 'Case, trace and expected result', sample ? 'Case available' : 'Test scenario available', Boolean(sample)],
      ['Deployment', 'Authorised role and decision boundary', deploymentLabel(current), current === 'Active'],
    ];
    return '<ol class="mr-lifecycle">' + cards.map(([title,detail,value,ok],i) =>
      '<li><span class="mr-mark ' + (ok?'ok':'') + '">' + (ok?icon('CircleCheck'):String(i+1)) + '</span><div><strong>' +
      esc(title) + '</strong><p>' + esc(detail) + '</p>' + badge(value,ok?'good':'gray') + '</div></li>').join('') + '</ol>';
  }
  function detailHeader(a, current, rs) {
    const b = branch(a.branch);
    const {systems, ready} = readiness(a);
    return '<div class="mr-crumb">' + link('Professional Agents','marketplace') + ' <span>›</span> ' + link(esc(b.name),catalogRef(b.id)) + '</div>' +
      '<header class="mr-detail-hero"><div class="mr-detail-intro"><div class="mr-detail-identity">' + glyph(iconFor(a.branch)) +
      '<div class="mr-eyebrow">Agent profile</div>' + badge(deploymentLabel(current)) + '</div><h1>' + esc(a.name) + '</h1><p>' + esc(a.summary) +
      '</p><div class="mr-actions">' + actionLink(current==='Active'?'View deployment':'Review setup',ref(a,'config'),'primary') +
      actionLink('Bank integrations',ref(a,'dependencies')) + '</div></div><div class="mr-detail-stats">' +
      labelCell('Bank connections', esc(ready + ' of ' + systems.length + ' healthy')) +
      labelCell('Execution attempts', esc(rs.length)) +
      labelCell('Bank approver', esc(a.approval)) + '</div></header>';
  }
  function caseExample(a, sample) {
    const story = sample && sample.summary ? sample.summary : a.example;
    return '<div class="mr-example"><div class="mr-example-top">' + glyph('Files','amber') +
      '<div><h3>' + esc(sample?.name || 'Test scenario') + '</h3><p>' + esc(sample ? sample.id + ' · ' + sample.owner : 'Agent catalogue') + '</p></div>' +
      (sample ? badge(sample.status) : badge('Scenario template','gray')) + '</div><p>' + esc(story) + '</p>' +
      '<div class="mr-actions">' + (sample ? actionLink('Open linked case', 'case/'+sample.id) : '') +
      '</div></div>';
  }
  function useCases(a, sample) {
    const systemLinks = systemsFor(a).map(c => '<li>' + link(esc(c.name),'connector/'+c.id) + badge(c.health) + '</li>').join('');
    const process = miniStep('Trigger',a.trigger,'Zap') +
      miniStep('Read from approved sources',a.sources,'Cable') +
      miniStep('Prepare the bank decision',a.workflow,'ClipboardList') +
      miniStep('Write back after approval',a.output,'CircleCheck');
    return '<div class="grid wide-narrow mr-detail-grid">' +
      section('How this agent works','<div class="mr-workflow">' + process + '</div>','Follow the trigger, source data, review and bank writeback.') +
      '<div class="stack">' + section('Bank scenario',caseExample(a,sample)) +
      section('Use cases','<ul class="mr-use-list">' + a.uses.map(text=>'<li>'+esc(text)+'</li>').join('') + '</ul>') +
      section('Bank systems needed','<ul class="mr-system-links">' + systemLinks + '</ul>','Required systems and connection status.',link('View data and writes →',ref(a,'dependencies'))) +
      section('Bank decision boundary',kv([
        ['Approver',esc(a.approval)],['Hold or escalate',esc(a.exception)]
      ])) + '</div></div>';
  }
  function dataConnections(a) {
    const {systems, ready, exception} = readiness(a);
    const cards = systems.map(c => '<article class="mr-connection"><div class="mr-connection-head">' +
      glyph('Cable') + '<div><h3>' + link(esc(c.name),'connector/'+c.id) + '</h3><p>' + esc(c.owner) + '</p></div>' + badge(c.health) + '</div>' +
      '<div class="mr-contract"><div><strong>Data available to read</strong><p>' + esc(c.read) + '</p></div><div><strong>Controlled writes</strong><p>' +
      esc(c.write) + '</p></div></div><div class="mr-actions">' +
      link('Connection profile →','connector/'+c.id) + link('View dependent agents →','connector/'+c.id+'/agents') + '</div></article>').join('');
    return '<div class="mr-data-contract"><div class="mr-data-overview">' +
      labelCell('Mapped systems',esc(systems.length)) + labelCell('Healthy connections',esc(ready)) +
      labelCell('Access or health to check',esc(exception)) +
      '<div class="mr-data-overview-action">' + healthLabel(a) + '</div></div>' +
      '<div class="grid wide-narrow mr-detail-grid">' + section('Bank interfaces','<div class="mr-connections">' + cards + '</div>',
        'Connector contracts. Effective agent access depends on the approved bank role and workload.') +
      '<div class="stack">'+ section('Agent integration contract',kv([
        ['Systems mentioned in the workflow',esc(a.systems)],['Where the data comes from',esc(a.sources)],
        ['How the agent connects',esc(a.connection)],['Potential providers',esc(a.provider)],['System writeback',esc(a.output)]
      ])) + section('Required approval',kv([['Bank reviewer',esc(a.approval)],['Hold condition',esc(a.exception)]])) + '</div></div></div>';
  }
  function agentRuns(a, rs, sample) {
    const history = rs.length ? runRows(rs.slice(0,14)) :
      '<div class="mr-empty"><strong>No recorded attempts in this period</strong><p>' +
      esc(sample?'Open the linked case or run a read-only check.':'Run a read-only check to see the first result.') + '</p></div>';
    return '<div class="grid grid-3 mr-run-counts">' + metric('Execution attempts',rs.length,'Selected reporting period','Activity') +
      metric('Technical completions',rs.filter(r=>r.status==='Completed').length,'Runs that completed technically','CircleCheck','','teal') +
      metric('Blocked or failed',rs.filter(r=>['Blocked','Failed'].includes(r.status)).length,'Inspect the trace for cause','CircleAlert','','amber') +
      '</div><div class="page-section">' + section('Execution history',history,'A completed execution and a bank-confirmed case outcome are tracked separately.',
        rs.length ? link('Open filtered Agent Runs →',runsUrl('agent',a.id))+' '+link('Stage performance →',scopedUrl('runs/performance',{agent:a.id})) : '') + '</div>';
  }
  function controls(a, current, sample) {
    return '<div class="grid wide-narrow mr-detail-grid">' + section('Deployment readiness',
      lifecycle(a,systemsFor(a),current,sample) +
      '<div class="mr-actions">' +
      btn(current==='Active'?'Pause deployment':current==='Configured'?'Activate agent':'Configure agent','agent-deploy',a.id,'primary') +
      btn(sample?'Run case check':'View test setup','agent-test',a.id) + '</div>',
      'Review bank scope, integration access and available test evidence before enabling activity.') +
      '<div class="stack">' +
      section('Access and human controls',kv([
        ['Bank reviewer',esc(a.approval)],['When to hold or escalate',esc(a.exception)],['Expected writeback',esc(a.output)]
      ]), 'Bank write access requires the listed reviewer.') +
      section('Test scenario',caseExample(a,sample)) + '</div></div>';
  }
  function agentCaseload(a,current){
    const scope={agent:a.id}, {open,concluded}=caseCohorts(reportingWindow(),scope);
    const full=casesUrl('agent',a.id);
    let content='';
    if(open===null)content+='<p class="reporting-note">Historical backlog unavailable. Concluded cases use their recorded disposition dates.</p>';
    if(!open?.length&&!concluded.length){
      content+='<div class="mr-empty"><strong>No cases in the selected period.</strong><p>'+
       (current==='Active'?'Incoming work will appear as cases are opened or routed to this agent.':
        current==='Paused'?'Review deployment settings to resume incoming work.':'Configure access and enable the agent to receive incoming work.')+
       '</p>'+(current==='Active'?'':actionLink(current==='Proposed'?'Set up agent':'Open deployment settings',ref(a,'config')))+
       '</div>';
    }else{
      const review=(open||[]).filter(c=>c.status==='Needs review');
      const work=(open||[]).filter(c=>c.status!=='Needs review');
      const groups=[
        ['Open work',work,full+'&cohort=work'],
        ['Review required',review,scopedUrl('cases/approvals',scope)],
        ['Recently concluded',[...concluded].sort((a,b)=>verifiedResolution(b)-verifiedResolution(a)),full+'&cohort=concluded']
      ];
      content+='<div class="case-preview-groups">'+groups.map(([label,rows,path])=>
       '<section class="case-preview"><div class="between"><h3>'+esc(label)+'</h3>'+link(number(rows.length),path)+'</div>'+
       (rows.length?'<ul>'+rows.slice(0,3).map(c=>'<li>'+link(esc(c.id+' · '+c.name),'case/'+c.id)+
        '<small>'+esc((c.owner||'Unassigned')+' · '+(knownDeadline(c)?'Due '+at(c.deadline)+' '+time(c.deadline)+' IST':'Deadline unavailable'))+
        '</small>'+badge(c.status)+'</li>').join('')+'</ul>':
        '<p class="muted">'+(open===null&&label!=='Recently concluded'?'Historical status unavailable.':'No matching cases.')+'</p>')+
       '</section>').join('')+'</div>';
    }
    return section('Caseload',content,'Unique cases for this agent in the selected scope.',actionLink('Open caseload',full));
  }
  function detail() {
    const a = agent(sub);
    if (!a) return list();
    const current = deployment(a.id);
    const rs = runsInWindow().filter(r => r.agent === a.id);
    const cases = allCases().filter(c => c.agent === a.id);
    const sample = a.id===amlAgentId ? caseById(amlCaseId) : cases.find(c=>c.featured) || cases[0];
    const active = ['profile','dependencies','runs','config'].includes(extra) ? extra : 'profile';
    const screens = {
      profile:()=>agentCaseload(a,current)+(a.id==='a32'?section('Compliance workflows',regulatoryLinks()):'')+useCases(a,sample), dependencies:()=>dataConnections(a),
      runs:()=>agentRuns(a,rs,sample), config:()=>controls(a,current,sample),
    };
    return wrap(detailHeader(a,current,rs) + tabs([
      ['profile','Use cases & workflow'],['dependencies','Bank integrations'],['runs','Runs & outcomes'],['config','Deployment & controls'],
    ],active) + screens[active]());
  }

  window.marketRework = {list,detail};
  window.marketReworkIcons = [...Object.values(iconsByFunction),'Blocks','Cable','Activity','CircleAlert','Search','CircleCheck','Zap','ClipboardList'];

})();

/* Shared banking records, case queues, and agent execution views. */
(() => {
  'use strict';

  const statusCopy = {
    Open: ['Collect evidence', 'Verify the source records and submit the action for review.'],
    'Needs review': ['Review the pending action', 'Compare the requested action with the case evidence.'],
    Blocked: ['Investigate the exception', 'Check the failing dependency or missing evidence before progressing the case.'],
    Resolved: ['Inspect the outcome', 'The case has a recorded outcome. Review the approval, evidence and receipt.']
  };
  const runCopy = {
    Completed: ['Output recorded', 'The attempt reached its technical endpoint. The linked case carries any separate bank decision.'],
    'Waiting review': ['Awaiting bank decision', 'The agent prepared its output. A bank reviewer determines whether the case may progress.'],
    Running: ['Processing evidence', 'The workflow remains in progress. A final output is not yet recorded.'],
    Failed: ['Connector timeout', 'The attempt stopped after an evidence request timed out. Check the linked system and later attempts.'],
    Blocked: ['Execution stopped', 'An exception needs review. Check the control or source state before attempting another action.']
  };

  const isOpen = c => c.status !== 'Resolved';
  const isLate = c => caseOverdue(c,reportingClock());
  const isRetry = r => r.attempt > 1 || String(r.id).startsWith('REPLAY-');
  const isInterrupted=isTechnicalException;
  const inDay = t => t >= reportingClock() - day;
  const cPath = (id, view = 'case') => 'case/' + id + '/' + view;
  const rPath = (id, view = 'trace') => 'run/' + id + '/' + view;
  const scopePath = (workspace, view, overrides = {}, carry = false) => {
    const q = new URLSearchParams(carry ? params : '');
    for (const [key, value] of Object.entries(overrides)) value ? q.set(key, value) : q.delete(key);
    return workspace + '/' + view + (q.size ? '?' + q : '');
  };
  const bankName = id => agent(id)?.name || 'Unassigned workflow';
  const systemName = id => connector(id)?.name || 'Bank system';
  const branchName = id => branch(id)?.short || 'Bank operations';
  const dateTime = t => at(t) + ' · ' + time(t);
  const amount = ms => durationLabel(ms);
  const numberOrDash = (rs, fmt) => rs.length ? fmt(rs) : 'Unavailable';
  const percentile = (rs, p) => {
    const values = rs.map(r => r.ms).filter(Number.isFinite).sort((a,b) => a-b);
    return values[Math.max(0, Math.ceil(values.length * p) - 1)] || 0;
  };
  const age = c => Math.floor(Math.max(0, reportingClock() - c.at) / day);
  const ageLabel = c => age(c) ? 'Opened '+number(age(c))+(age(c)===1?' day ago':' days ago') : 'Opened today';
  const deadlineLabel = c=>knownDeadline(c)?(isLate(c)?'Past deadline · ':'Due · ')+dateTime(c.deadline)+' IST':'Deadline unavailable';
  const placeholder = fallback => '<p class="ops-copy">' + esc(fallback) + '</p>';
  const pill = (value, tone, href) => href
    ? '<a class="ops-chip" href="#' + esc(href) + '">' + badge(value, tone) + '</a>'
    : badge(value, tone);
  const stacked = (primary, secondary) => '<div class="ops-stacked">' + primary + (secondary ? '<small>' + secondary + '</small>' : '') + '</div>';
  const sectionHeader = (title, label, controls = '') => '<div class="ops-section-head"><div><h2>' + title + '</h2><p>' + label + '</p></div>' + controls + '</div>';
  const wrap = body => '<div class="ops-workspace">' + body + '</div>';

  function header(kicker, title, description, links, mark) {
    const context=kicker.startsWith('FBC-')?'<div class="ops-record-context">'+esc(kicker)+'</div>':'';
    return '<header class="ops-intro"><div class="ops-intro-main">'+context+
      '<h1>'+esc(title)+'</h1><p>'+esc(description)+'</p></div><div class="ops-actions">'+links+'</div></header>';
  }

  function counters(cards) {
    return '<div class="ops-counters">' + cards.map(([name,value,description,,url]) => {
      const body = '<span class="ops-stat-top"><b>' + esc(name) + '</b></span><strong>' +
        esc(value) + '</strong><small>' + esc(description) + '</small>';
      return url ? '<a class="ops-counter" href="#' + esc(url) + '">' + body + '</a>' : '<div class="ops-counter">' + body + '</div>';
    }).join('') + '</div>';
  }

  function filterLabel(label, key, options, view) {
    return '<label class="ops-field"><span>' + label + '</span><select aria-label="Filter by ' + label.toLowerCase() +
      '" data-query="' + key + '" data-route="' + esc(view) + '">' + opt(options,params.get(key)||'') + '</select></label>';
  }

  function filterStrip(workspace, current, rows) {
    const caseMode = workspace === 'cases', base = workspace + '/' + current;
    const statuses = caseMode ? ['Open','Needs review','Blocked','Resolved','Unresolved'] : ['Completed','Waiting review','Running','Failed','Blocked'];
    const b = params.get('branch');
    const scopedAgents = [...agents.filter(a => !b || a.branch === b)];
    if (params.get('agent') && !scopedAgents.some(a => a.id === params.get('agent'))) {
      const selected = agent(params.get('agent'));
      if (selected) scopedAgents.unshift(selected);
    }
    const agentOptions = [['','All agents'], ...scopedAgents.map(a => [a.id,a.name])];
    const branchesOptions = [['','All functions'], ...branches.map(b => [b.id,b.short])];
    const suffix = caseMode
      ? filterLabel('Owner','owner',[['','All owners'], ...Array.from(new Set(rows.map(c => c.owner))).sort()],base) +
        filterLabel('Priority','priority',[['','All priorities'],'High','Standard'],base)
      : filterLabel('Bank system','connector',[['','All systems'], ...connectors.map(c => [c.id,c.name])],base) +
        filterLabel('Attempt','attempt',[['','All attempts'],['first','First attempt'],['retry','Retry or replay']],base);
    const queryKey = caseMode ? 'caseQuery' : 'runQuery';
    const search = '<label class="ops-field ops-search"><span>Search</span><input type="search" aria-label="Search ' +
      workspace + '" placeholder="' + (caseMode ? 'Case, owner or agent' : 'Run, case or agent') + '" data-search="' + queryKey +
      '" value="' + esc(params.get('search') || '') + '"></label>';
    return '<div class="ops-filter-main">' + search + filterLabel('Function','branch',branchesOptions,base) +
      filterLabel('Agent','agent',agentOptions,base) + filterLabel('Status','status',[['','All statuses'], ...statuses],base) +
      (caseMode&&params.get('agent')==='a32'?filterLabel('Workflow','workflow',[['','All workflows'],...regulatoryWorkflows.map(w=>[w.id,w.name])],base):'')+
      suffix + '</div><div class="ops-filter-meta"><small>Reporting window · ' + esc(reportingLabel(reportingWindow(params))) + '</small>' +
      (params.toString() ? link('Clear filters',base) : '') + '</div>';
  }

  function sameFilters(workspace,view) {
    return scopePath(workspace,view,{inspect:''},true);
  }
  function queueTabs(workspace, current, lists) {
    return '<nav class="ops-queue-tabs" aria-label="' + (workspace==='cases'?'Case queues':'Run views') + '">' +
      lists.map(([id,label,value]) => '<a class="' + (id===current?'is-current':'') + '" href="#' +
        esc(sameFilters(workspace,id)) + '" ' + (id===current?'aria-current="page"':'') + '>' + esc(label) +
        '<span>' + esc(value) + '</span></a>').join('') + '</nav>';
  }
  function sortCaseRows(rows) {
    const sort = params.get('sort') || 'priority';
    return [...rows].sort((a,b) => sort==='recent' ? b.at-a.at : sort==='oldest' ? a.at-b.at :
      Number(isOpen(b))-Number(isOpen(a)) || Number(isLate(b))-Number(isLate(a)) ||
      Number(b.priority==='High')-Number(a.priority==='High') || a.deadline-b.deadline || b.at-a.at);
  }
  function selectCases(rows, view, period) {
    const query = (params.get('search') || '').trim().toLowerCase();
    const filtered = rows.filter(c => {
      if (params.get('branch') && c.branch!==params.get('branch')) return false;
      if (params.get('agent') && c.agent!==params.get('agent')) return false;
      if (params.get('workflow') && c.workflowId!==params.get('workflow')) return false;
      if (params.get('owner') && c.owner!==params.get('owner')) return false;
      if (params.get('priority') && c.priority!==params.get('priority')) return false;
      const status=params.get('status');
      if (status==='Unresolved' && !isOpen(c) || status && status!=='Unresolved' && c.status!==status) return false;
      const category=params.get('category'), b=branch(c.branch);
      if (category && c.category!==category && !(category===b?.chartLabels[0] && !b.chartLabels.includes(c.category))) return false;
      if(params.get('due')==='24h'&&(!period.current||!isOpen(c)||!knownDeadline(c)||c.deadline<=period.clock||c.deadline>period.clock+day))return false;
      const ageRange=params.get('age'),days=age(c);
      if (ageRange && (!isOpen(c) || ageRange==='same-day'&&days!==0 || ageRange==='one-to-three'&&(days<1||days>3) || ageRange==='four-plus'&&days<4)) return false;
      const stage=params.get('stage');
      if (stage==='1' && c.status==='Blocked' || stage==='2' && !['Needs review','Resolved'].includes(c.status) || stage==='3' && c.status!=='Resolved') return false;
      if (view==='approvals' && c.status!=='Needs review' || view==='overdue' && (!period.current||!caseOverdue(c,endSnapshot(period))) ||
          view==='blocked' && c.status!=='Blocked' || view==='mine' && !isAssigned(c) || view==='due' && !isDueSoon(c,period)) return false;
      return !query || [c.name,c.id,c.owner,c.summary,bankName(c.agent),branchName(c.branch)].join(' ').toLowerCase().includes(query);
    });
    return sortCaseRows(filtered);
  }
  function selectRuns(rows, view, casesById) {
    const q=(params.get('search')||'').trim().toLowerCase();
    const sort=params.get('sort')||'recent';
    return rows.filter(r => {
      if (view==='failed' && r.status!=='Failed' || view==='review' && r.status!=='Waiting review' ||
          view==='blocked' && r.status!=='Blocked' || view==='retries' && !isRetry(r)) return false;
      if (params.get('outcome')==='exception'&&!isTechnicalException(r))return false;
      const status=params.get('status'), attempt=params.get('attempt'), bankFunction=params.get('branch');
      if (status && r.status!==status || params.get('agent') && r.agent!==params.get('agent') ||
          params.get('connector') && r.connector!==params.get('connector') ||
          bankFunction && agent(r.agent)?.branch!==bankFunction ||
          attempt==='retry' && !isRetry(r) || attempt==='first' && isRetry(r)) return false;
      return !q || [r.id,r.caseId,bankName(r.agent),systemName(r.connector),casesById.get(r.caseId)?.name].join(' ').toLowerCase().includes(q);
    }).sort((a,b) => sort==='slowest' ? b.ms-a.ms : sort==='highest-cost' ? b.cost-a.cost : b.at-a.at);
  }
  function pageSlice(rs, limit) {
    page=Math.min(Math.max(0,page),Math.max(0,Math.ceil(rs.length/limit)-1));
    return rs.slice(page*limit,(page+1)*limit);
  }
  function filterSort(workspace,view,choices) {
    return filterLabel('Order','sort',choices,workspace+'/'+view);
  }
  function scopedNotice(rows){
    const category=params.get('category'),stage=params.get('stage'),cohort=params.get('cohort');
    const workflow=regulatoryWorkflow(params.get('workflow')), scopedAgent=agent(params.get('agent')), bankFunction=branch(params.get('branch'));
    const names={opened:'Cases opened','in-progress':'Current backlog',work:'Open work',concluded:'Verified dispositions',
      deadline:'Concluded cases with a known deadline','on-time':'Cleared on time',hours:'Completed case effort coverage'};
    const dimensions=[
      bankFunction&&link(esc(bankFunction.short),'function/'+bankFunction.id),
      scopedAgent&&link(esc(scopedAgent.name),'agent/'+scopedAgent.id),
      workflow&&esc(workflow.name),cohort&&names[cohort],
      params.get('due')==='24h'?'Due in 24 hours':null,category&&esc(category),stage!==null?'Stage '+(Number(stage)+1):null
    ].filter(Boolean);
    return dimensions.length?'<div class="ops-inline-context">'+icon('Filter')+'<span>'+dimensions.join(' · ')+'</span><b>'+
      number(rows.length)+' matches</b></div>':'';
  }
  let filtersOpen = false;
  let explainerOpen;
  let selectedQueue = '';
  const selectedCases = new Set();
  const isReviewer = () => state.role !== 'Leadership';
  const canReturn = c => c.status==='Needs review' && !window.settlementReview.owns(c.id) &&
    c.id!==amlCaseId && !regulatoryWorkflow(c.workflowId) &&
    typeof canReviewGenericCase==='function' && canReviewGenericCase(c);
  const isAssigned = c => c.status==='Needs review' && (typeof assignedReviewerCanDecide==='function'
    ? assignedReviewerCanDecide(c)
    : canReturn(c)||Boolean(window.settlementReview.eligible(c)));
  const caseState = c => window.settlementReview.owns(c.id)?window.settlementReview.status(c):
    window.genericCaseReview?.owns(c)?window.genericCaseReview.status(c):badge(c.status);
  const caseReceipt = c => c.receipt||c.amlDecision?.receipt||c.regulatoryDecision?.receipt||
    (c.decision==='Approved for execution'?'Awaiting the bank receipt':
    c.decision==='Returned'||c.amlDecision?.action==='return'||c.regulatoryDecision?.action==='return'?
      'Returned to '+c.owner+' for further evidence':
    c.status==='Resolved'?'Disposition recorded · receipt reference unavailable':'Awaiting bank disposition');
  const isDueSoon = (c,period) => period.current && isOpen(c) && knownDeadline(c) &&
    c.deadline>period.clock && c.deadline<=period.clock+day;

  function searchableFilter(label,key,choices,base) {
    const selected=params.get(key)||'';
    const current=choices.find(([id])=>id===selected)?.[1]||choices[0][1];
    return '<div class="ops-field case-choice"><span>'+esc(label)+'</span>'+
      '<details><summary aria-label="Filter by '+esc(label.toLowerCase())+'">'+esc(current)+'</summary>'+
      '<label class="sr-only" for="queue-search-'+key+'">Find '+esc(label.toLowerCase())+'</label>'+
      '<input type="search" id="queue-search-'+key+'" data-case-option-search placeholder="Find '+esc(label.toLowerCase())+'">'+
      '<ul aria-label="'+esc(label)+' choices">'+choices.map(([id,name])=>
        '<li><a href="#'+esc(scopePath('cases',base,{[key]:id,...(key==='agent'&&id!=='a32'?{workflow:''}:{})},true))+
        '" '+(id===selected?'aria-current="true"':'')+'>'+esc(name)+'</a></li>'
      ).join('')+'</ul><small data-case-options-empty hidden>No matches</small></details></div>';
  }
  function caseFilters(current,rows) {
    const base='cases/'+current, b=params.get('branch'), a=params.get('agent');
    const names=[['','All agents'],...agents.filter(x=>!b||x.branch===b||x.id===a).map(x=>[x.id,x.name])];
    const owners=[['','All owners'],...[...new Set([...rows.map(c=>c.owner),params.get('owner')].filter(Boolean))].sort().map(o=>[o,o])];
    const keys=['branch','agent','workflow','status','owner','priority','sort'];
    const count=keys.filter(key=>params.has(key)).length;
    const clear=Object.fromEntries([...keys,'search','age','category','stage','cohort','due'].map(key=>[key,'']));
    return '<div class="case-queue-controls"><label class="ops-field case-queue-search"><span>Search cases</span>'+
      '<input type="search" data-search="caseQuery" placeholder="Case, owner or agent" value="'+esc(params.get('search')||'')+'"></label>'+
      '<details class="case-filter-toggle" '+(filtersOpen?'open':'')+'><summary>'+icon('Filter')+' Filters'+
      (count?' <span class="case-filter-count">'+number(count)+'</span>':'')+'</summary>'+
      '<div class="case-filter-grid">'+
      filterLabel('Function','branch',[['','All functions'],...branches.map(x=>[x.id,x.short])],base)+
      searchableFilter('Agent','agent',names,current)+
      filterLabel('Status','status',[['','All statuses'],'Open','Needs review','Blocked','Resolved','Unresolved'],base)+
      searchableFilter('Owner','owner',owners,current)+
      filterLabel('Priority','priority',[['','All priorities'],'High','Standard'],base)+
      filterSort('cases',current,[['','Priority & due date'],['recent','Newest first'],['oldest','Oldest first']])+
      (a==='a32'?filterLabel('Workflow','workflow',[['','All workflows'],...regulatoryWorkflows.map(w=>[w.id,w.name])],base):'')+
      '</div></details></div><div class="ops-filter-meta"><small>Reporting window · '+esc(reportingLabel(reportingWindow(params)))+
      '</small>'+([...keys,'search','age','category','stage','cohort','due'].some(key=>params.has(key))?
      link('Clear filters',scopePath('cases',current,clear,true)):'')+'</div>';
  }
  function caseExplainer() {
    if(explainerOpen===undefined) {
      explainerOpen=!state.caseExplainerSeen;
      if(explainerOpen)queueMicrotask(()=>{
        if(state.caseExplainerSeen)return;
        state.caseExplainerSeen=true;
        persist();
      });
    }
    return '<details class="case-explainer" '+(explainerOpen?'open':'')+'><summary>How cases work</summary>'+
      '<h3>What happens to a case</h3><ol><li>A request or an exception opens a case.</li>'+
      '<li>An agent reads the allowed records and prepares a draft. Each attempt appears in Agent Runs.</li>'+
      '<li>An assigned reviewer checks the evidence and approves or returns the action.</li>'+
      '<li>The case records the bank decision and the receipt when available.</li></ol></details>';
  }
  function caseSelection(rows) {
    const queue=currentHash()+'|'+page+'|'+state.role;
    if(selectedQueue!==queue)selectedCases.clear();
    selectedQueue=queue;
    const eligible=new Set(rows.filter(canReturn).map(c=>c.id));
    for(const id of selectedCases)if(!eligible.has(id))selectedCases.delete(id);
    if(!eligible.size)return '';
    return '<div class="case-selection"><button type="button" class="btn" data-case-bulk-return '+(selectedCases.size?'':'disabled')+
      '>Return selected</button><span aria-live="polite" data-case-selection-count>'+number(selectedCases.size)+' selected</span></div>';
  }
  const selectedOwner = () => selectedCases.size ? caseById(selectedCases.values().next().value)?.owner : null;
  function updateCaseSelection(queue) {
    const owner=selectedOwner();
    queue.querySelectorAll('[data-case-select]').forEach(control=>{
      const c=caseById(control.value);
      control.checked=selectedCases.has(control.value);
      control.disabled=Boolean(owner && c?.owner!==owner);
    });
    queue.querySelector('[data-case-bulk-return]').disabled=!selectedCases.size;
    queue.querySelector('[data-case-selection-count]').textContent=number(selectedCases.size)+' selected'+(owner?' · '+owner:'');
  }
  function returnableCases() {
    const records=[...selectedCases].map(caseById);
    return records.length&&records.every(c=>c&&canReturn(c)&&c.owner===records[0].owner)?records:[];
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-case-bulk-return]'))return;
    const records=returnableCases();
    if(!records.length)return;
    showDialog('Return '+number(records.length)+(records.length===1?' case':' cases'),'<form class="aml-review-form" data-return-case-selection>'+
      '<p>Send these cases to '+esc(records[0].owner)+' for updates. Each case records the same reason.</p>'+
      '<ul>'+records.map(c=>'<li>'+esc(c.id+' · '+c.name)+'</li>').join('')+'</ul>'+
      '<label class="aml-form-field">Reason for return<textarea autofocus name="reason" minlength="10" maxlength="500" required rows="4" aria-describedby="bulk-return-error"></textarea></label>'+
      '<p id="bulk-return-error" role="alert"></p><div class="actions"><button type="button" class="btn" data-act="close-dialog">Cancel</button>'+
      '<button class="btn primary" type="submit">Confirm return</button></div></form>');
  });
  document.addEventListener('submit',e=>{
    const f=e.target;
    if(!f.matches('[data-return-case-selection]'))return;
    e.preventDefault();
    const error=f.querySelector('#bulk-return-error');
    const reason=String(new FormData(f).get('reason')||'').trim();
    const records=returnableCases();
    if(!records.length){error.textContent='The selected cases or reviewer access changed. Close this dialog and check the queue.';return;}
    if(reason.length<10){error.textContent='Enter a reason with at least 10 characters.';return;}
    let returned=0;
    for(const c of records) {
      if(!recordGenericReturn(c,reason))break;
      selectedCases.delete(c.id);
      returned++;
    }
    if(!returned){error.textContent='The cases could not be saved. Try again.';return;}
    get('detail-dialog').close();
    render();
    (document.querySelector('[data-case-bulk-return]:enabled')||get('case-queue-title'))?.focus();
    toast(number(returned)+(returned===1?' case returned.':' cases returned.')+
      (returned<records.length?' The remaining cases are still in the queue.':''));
  });
  document.addEventListener('change',e=>{
    const input=e.target;
    if(!input.matches('[data-case-select]'))return;
    const c=caseById(input.value), owner=selectedOwner();
    if(c&&canReturn(c)&&(!owner||owner===c.owner)){
      if(input.checked)selectedCases.add(c.id);
      else selectedCases.delete(c.id);
    }
    updateCaseSelection(input.closest('#case-queue'));
  });
  document.addEventListener('input',e=>{
    const input=e.target;
    if(!input.matches('[data-case-option-search]'))return;
    const details=input.closest('details');
    const q=input.value.trim().toLowerCase();
    const choices=[...details.querySelectorAll('li')];
    choices.forEach(li=>{li.hidden=!li.textContent.toLowerCase().includes(q);});
    details.querySelector('[data-case-options-empty]').hidden=choices.some(li=>!li.hidden);
  });
  document.addEventListener('toggle',e=>{
    const details=e.target;
    if(details.matches?.('.case-filter-toggle'))filtersOpen=details.open;
    if(details.matches?.('.case-explainer'))explainerOpen=details.open;
  },true);
  document.addEventListener('keydown',e=>{
    const queue=get('case-queue'), target=e.target;
    if(!queue||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||
      target.closest?.('input, select, textarea, button, summary, [contenteditable="true"]'))return;
    const inPage=get('main-content');
    if(!inPage.contains(target)&&target!==document.body)return;
    if(e.key==='/') {
      e.preventDefault();
      queue.querySelector('[data-search="caseQuery"]')?.focus();
      return;
    }
    if(!['j','k'].includes(e.key))return;
    const items=[...queue.querySelectorAll('[data-case-queue-record]')];
    if(!items.length)return;
    e.preventDefault();
    const current=items.indexOf(target);
    const next=current<0?(e.key==='j'?0:items.length-1):Math.min(items.length-1,Math.max(0,current+(e.key==='j'?1:-1)));
    items[next].focus();
  });

  function queueRows(rows){
    const cohort=params.get('cohort'), decision=cohort==='deadline'||cohort==='on-time'||cohort==='concluded';
    const includeSelection=rows.some(canReturn), owner=selectedOwner();
    return table([...(includeSelection?['Select']:[]),'Business case','Opened','Owner & agent','Decision state','Deadline',...(decision?['Verified disposition']:[]),
      ...(cohort==='hours'?['Effort and validation']:[]),'Next action'],rows.map(c=>{
      const resolved=verifiedResolution(c), minutes=staffTime(c);
      const url=scopedUrl(cPath(c.id),{fromQueue:currentHash()});
      const outcome=resolved===null?'Unavailable':esc(dateTime(resolved)+' IST')+
       (knownDeadline(c)?'<br>'+badge(resolved<=c.deadline?'On time':'Late',resolved<=c.deadline?'good':'warn'):'');
      const effort=minutes===null?'Unavailable':
       esc(minutes+' min saved')+'<br><small>'+esc(c.manualBaseline.reference+' · '+c.manualBaseline.minutes+' min baseline · '+
       (c.humanEffort.reviewMinutes+c.humanEffort.reworkMinutes)+' min review and rework')+'</small>';
      return [
       ...(includeSelection?[canReturn(c)?'<label class="case-select-touch"><input type="checkbox" data-case-select value="'+esc(c.id)+
        '" aria-label="'+esc('Select '+c.id+' '+c.name)+'" '+(selectedCases.has(c.id)?'checked':'')+' '+
        (owner&&owner!==c.owner?'disabled':'')+'></label>':'']:[]),
       stacked('<a href="#'+esc(url)+'" data-case-queue-record><b>'+esc(c.name)+'</b></a>',esc(c.id+' · '+branchName(c.branch))),
       '<span title="'+esc(dateTime(c.at)+' IST')+'">'+esc(ageLabel(c))+'</span>',
       stacked(esc(c.owner||'Unassigned'),link(esc(bankName(c.agent)),'agent/'+c.agent)),
       stacked(caseState(c),c.priority==='High'?pill('High priority','warn'):''),
       '<span class="'+(isLate(c)?'ops-late':'')+'">'+esc(deadlineLabel(c))+'</span>',
       ...(decision?[outcome]:[]),...(cohort==='hours'?[effort]:[]),
       isAssigned(c)?btn('Review','review-case',c.id,'primary'):
        actionLink(c.status==='Resolved'?'View outcome':'Open case',url)
      ];
    }));
  }

  function approvalDrafts() {
    const d=state.staffAssistant?.drafts||[];
    if (!d.length) return '';
    return section('Employee assistant drafts',table(['Case','Bank owner','State','Action'],d.map(row=>[
      link(esc(row.caseId),cPath(row.caseId)),esc(row.owner||'Bank case owner'),
      badge(row.status||'Pending'),row.status==='Awaiting review'?btn('Review draft','review-draft',row.caseId):'Recorded'
    ])),'Employee requests await a bank decision in this queue.');
  }

  function cases(){
    const queues=['all','approvals','overdue','blocked','mine','due'];
    const current=queues.includes(sub)?sub:
      ((isReviewer()||compactLayout.matches)&&!params.has('due')&&!params.has('cohort')?'mine':'all');
    const scope={branch:params.get('branch'),agent:params.get('agent'),workflow:params.get('workflow')};
    const period=reportingWindow(params), cohorts=caseCohorts(period,scope);
    const scoped=casesInWindow(period).filter(c=>(!scope.branch||scope.branch===c.branch)&&
      (!scope.agent||scope.agent===c.agent)&&(!scope.workflow||scope.workflow===c.workflowId));
    const cohort=params.get('cohort'), selection={
      opened:cohorts.opened,'in-progress':cohorts.open||[],work:(cohorts.open||[]).filter(c=>c.status!=='Needs review'),
      concluded:cohorts.concluded,deadline:cohorts.deadlines,'on-time':cohorts.onTime,hours:cohorts.concluded
    };
    const all=Object.hasOwn(selection,cohort)?selection[cohort]:scoped;
    const available=[['mine','Assigned to me'],['due','Due in 24 hours'],
      ['approvals','Awaiting approval'],['overdue','Past deadline'],['blocked','Blocked'],['all','All cases']];
    const counts=available.map(([id,name])=>[id,name,selectCases(all,id,period).length]);
    const filtered=selectCases(all,current,period), visible=pageSlice(filtered,12);
    const selectionTools=caseSelection(visible);
    const titles={all:'Business case queue',approvals:'Awaiting approval',overdue:'Past deadline',blocked:'Blocked work',
      mine:'Assigned to '+presenterPerson().name,due:'Due in the next 24 hours'};
    const details={all:'Case status, owner and next action.',approvals:'Review pending actions against case evidence.',
      overdue:'Unresolved cases past their recorded deadline.',blocked:'Check the missing record or system exception.',
      mine:isReviewer()?'Open decisions you have permission to review.':'Your leadership role can monitor all queues.',due:'Unresolved cases with a recorded deadline in the next 24 hours.'};
    const focus=cohort==='deadline'||cohort==='on-time'?'<div class="ops-inline-context">'+icon('Clock3')+'<span>'+
      number(cohorts.onTime.length)+' of '+number(cohorts.deadlines.length)+' verified dispositions with a deadline were on time. '+
      number(cohorts.concluded.length-cohorts.deadlines.length)+' had no recorded deadline.</span>'+
      link(cohort==='on-time'?'All with deadlines':'On-time cases only',scopePath('cases','all',{cohort:cohort==='on-time'?'deadline':'on-time'},true))+'</div>':
      cohort==='hours'?'<div class="ops-inline-context">'+icon('Activity')+'<span>'+number(count(cohorts.concluded,c=>staffTime(c)!==null))+
      ' of '+number(cohorts.concluded.length)+' verified dispositions have a validated baseline and recorded review and rework time.</span></div>':'';
    return wrap('<div class="case-queue-review">'+header('Bank operations','Cases & Approvals',
      'Track each bank request, inspect evidence and record the required decision.',actionLink('View agent executions','runs/all'),'ClipboardList')+
      '<section class="ops-panel" id="case-queue" aria-labelledby="case-queue-title">'+
      '<div class="ops-section-head"><div><h2 id="case-queue-title" tabindex="-1">'+esc(titles[current])+'</h2><p>'+
      esc(details[current])+'</p></div></div>'+
      queueTabs('cases',current,counts)+caseFilters(current,scoped)+scopedNotice(filtered)+focus+caseExplainer()+
      '<div class="ops-result-count"><span>'+number(filtered.length)+' matching cases</span><span class="case-keyboard-hint">'+
      '<kbd>/</kbd> Search <kbd>j</kbd> <kbd>k</kbd> Move <kbd>Enter</kbd> Open</span></div>'+
      selectionTools+queueRows(visible)+pager(filtered.length,12)+'</section>'+
      (current==='approvals'&&!scope.agent&&!scope.branch?approvalDrafts():'')+'</div>');
  }

  function executionRows(rows,casesById) {
    return table(['Execution','Agent','Technical state','Bank system','Duration & cost',''],rows.map(r=>{
      const c=casesById.get(r.caseId);
      const detail=runCopy[r.status]?.[0]||'Recorded state';
      return [
        stacked(link('<b>'+esc(r.id)+'</b>',rPath(r.id)),link(esc(r.caseId),cPath(r.caseId))+' · '+esc(dateTime(r.at))),
        stacked(link(esc(bankName(r.agent)),'agent/'+r.agent),esc(branchName(c?.branch || agent(r.agent)?.branch))),
        stacked(badge(r.status),esc(detail)+' · '+esc(isRetry(r)?'Retry or replay':'First attempt')+
          (c?.status==='Open'&&c.decision==='Approved for execution'?'<br><span>Case approved · bank receipt pending</span>':'')),
        stacked(link(esc(systemName(r.connector)),'connector/'+r.connector),esc(r.model)),
        stacked('<b>'+esc(amount(r.ms))+'</b>',esc(rupee(r.cost))+' estimated'),
        actionLink('Inspect trace',rPath(r.id))
      ];
    }));
  }

  function workflowPerformance(){
    const groups=new Map(), period=reportingWindow();
    const traced=runsInWindow(period).filter(r=>Array.isArray(r.stages)&&
      (!params.get('agent')||r.agent===params.get('agent'))&&(!params.get('branch')||agent(r.agent)?.branch===params.get('branch')));
    for(const run of traced){
      for(const stage of run.stages){
        const measured=stageDuration(stage);
        if(stage.status!=='Completed'||measured===null||measured<0)continue;
        const key=[run.agent,run.workflowVersion,stage.id].join('|');
        if(!groups.has(key))groups.set(key,{run,stage,observations:[]});
        groups.get(key).observations.push(measured);
      }
    }
    const rows=[...groups.values()].map(({run,stage,observations})=>{
      const n=observations.length, sorted=[...observations].sort((a,b)=>a-b);
      return [link(esc(bankName(run.agent)),'agent/'+run.agent),esc(run.workflowVersion),esc(stage.label),number(n),
        n>1?durationLabel(sorted.reduce((total,value)=>total+value,0)/n):'Insufficient calls',
        n>=5?durationLabel(sorted[Math.ceil(n*.95)-1]):'Insufficient calls',
        link('View trace',scopedUrl(rPath(run.id),{stage:stage.id}))];
    });
    return wrap(header('Agent operations','Workflow performance',
      'Compare measured stages by agent and workflow version.',actionLink('Open Agent Runs',scopePath('runs','all',{},true)),'Activity')+
      section('Stage latency',table(['Agent','Workflow version','Stage','Measured calls','Average','P95','Source trace'],rows),
      'Recorded stage duration · '+esc(reportingLabel(period))+' · Average from 2 calls, P95 from 5 calls.')+
      '<p class="reporting-note">The cohort uses completed stages with recorded durations. Open the case for reviewer wait times.</p>');
  }

  function runs() {
    if(sub==='performance')return workflowPerformance();
    const current=['all','failed','review','blocked','retries'].includes(sub)?sub:'all';
    const all=runsInWindow(), casesById=new Map(allCases().map(c=>[c.id,c]));
    const filtered=selectRuns(all,current,casesById), visible=pageSlice(filtered,12);
    const runViews=[['all','All runs'],['failed','Failed attempts'],['review','Runs paused for review'],
      ['blocked','Blocked'],['retries','Retries & replays']];
    const viewCounts=runViews.map(([view,label])=>[view,label,selectRuns(all,view,casesById).length]);
    const groupCounts=['Completed','Waiting review','Running','Failed','Blocked'].map(s=>[s,count(filtered,r=>r.status===s),scopePath('runs','all',{status:s},true)]);
    const trend=sampleSeries(filtered,()=>true), disrupted=sampleSeries(filtered,isInterrupted);
    const completion=pct(count(filtered,r=>r.status==='Completed'),filtered.length);
    const sumCost=filtered.reduce((sum,r)=>sum+r.cost,0);
    const titles={all:'Execution ledger',failed:'Failed attempts',review:'Waiting for a bank decision',blocked:'Blocked attempts',retries:'Retries and read-only replays'};
    return wrap(
      header('Agent operations','Agent Runs',
        'A run is one execution attempt. Trace its inputs, permissions and connector calls, then open the linked case for the bank’s decision.',
        actionLink('Workflow performance',scopePath('runs','performance',{},true))+actionLink('Open business cases','cases/all'),'Activity')+
      counters([
        ['Attempts',number(filtered.length),'Within the selected filters','Activity','runs/all',''],
        ['Technical completion',completion,'Completed attempts in this view','CircleCheck',scopePath('runs','all',{status:'Completed'},true),'teal'],
        ['P95 time',numberOrDash(filtered,rs=>amount(percentile(rs,.95))),'Longest 5% exceed this boundary','Clock3','','plum'],
        ['Estimated execution cost',rupee(sumCost),'Includes retries','Wallet','infra/usage','amber']
      ])+
      '<div class="ops-split ops-queue-context">'+section('Execution activity',filtered.length?plot([
        {name:'All selected attempts',values:trend.values},{name:'Failed or blocked',values:disrupted.values}
      ],trend.labels,159):empty('No execution data matches these filters.'),'Attempts grouped by start date.')+
      section('Where executions stand',bars(groupCounts),'Select a status to inspect the exact attempts.')+'</div>'+
      '<section class="ops-panel" id="run-ledger">'+sectionHeader(titles[current],'Inspect evidence, stage timing and the linked bank case.',
        filterSort('runs',current,[['','Newest first'],['slowest','Slowest first'],['highest-cost','Highest estimated cost']]))+
      queueTabs('runs',current,viewCounts)+
      filterStrip('runs',current,all)+'<div class="ops-result-count">'+number(filtered.length)+' matching attempts</div>'+
      executionRows(visible,casesById)+pager(filtered.length,12)+'</section>'+
      section('Runs with source records', '<div class="ops-featured-traces">'+[
        ['RUN-5100','Merchant settlement', 'Follow a ledger difference from refund evidence to the bank decision.'],
        ['RUN-5106','Individual onboarding', 'Compare application and identity records, then open the draft evidence request.'],
        ['RUN-7402','AML investigation', 'Follow alert intake, source coverage, the investigation brief and reviewer handoff.']
      ].map(([id,title,detail])=>'<article><h3>'+esc(title)+'</h3><p>'+esc(detail)+'</p>'+
        actionLink('Open '+id,rPath(id))+'</article>').join('')+'</div>')
    );
  }

  function caseStages(c,runs) {
    const hasEvidence=runs.some(r=>['Completed','Waiting review'].includes(r.status));
    const decisionRecorded=!!c.decision||c.status==='Resolved';
    const steps=[
      ['Intake recorded',c.channel+' · '+dateTime(c.at),'done'],
      ['Evidence and policy',hasEvidence?'Trace or reviewer evidence available':'Check the source and linked execution attempts',hasEvidence?'done':'next'],
      ['Bank decision',decisionRecorded?(c.decision||'Decision recorded'):c.status==='Needs review'?'Reviewer action required':'Waiting for eligible evidence',decisionRecorded?'done':c.status==='Needs review'?'current':'next'],
      ['Outcome',c.status==='Resolved'?'Verified business outcome recorded':'Awaiting confirmed outcome',c.status==='Resolved'?'done':'next']
    ];
    return '<ol class="ops-stage-list">'+steps.map(([title,detail,tone])=>'<li class="'+tone+'"><span class="ops-stage-dot">'+icon(tone==='done'?'CircleCheck':tone==='current'?'ClipboardCheck':'Clock3')+'</span><div><strong>'+
      esc(title)+'</strong><small>'+esc(detail)+'</small></div></li>').join('')+'</ol>';
  }

  function durationLabel(ms) {
    if(!Number.isFinite(ms)||ms<0)return 'Unavailable';
    if(ms<1000)return number(Math.round(ms))+' ms';
    if(ms<60000)return (ms/1000).toFixed(1)+' s';
    const seconds=Math.round(ms/1000);
    return Math.floor(seconds/60)+' m '+seconds%60+' s';
  }

  const traceTime=new Intl.DateTimeFormat('en-IN',{
    day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',
    fractionalSecondDigits:3,hour12:false,timeZone:reportingZone,timeZoneName:'short'
  });

  function stageDuration(stage) {
    if(Number.isFinite(stage.startedAt)&&Number.isFinite(stage.finishedAt))return stage.finishedAt-stage.startedAt;
    return Number.isFinite(stage.ms)?stage.ms:null;
  }

  function stageTiming(stage) {
    const measured=stageDuration(stage);
    if(measured!==null)return durationLabel(measured);
    if(stage.status==='Running'&&Number.isFinite(stage.startedAt))
      return durationLabel(Math.max(0,Date.now()-stage.startedAt));
    return 'Unavailable';
  }

  const tracedElapsed=run=>durationLabel(Number.isFinite(run.finishedAt)?run.finishedAt-run.at:run.ms);

  function selectedStage(run) {
    return run.stages.find(s=>s.id===params.get('stage'))||
      run.stages.find(s=>s.status==='Blocked'||s.status==='Failed')||
      run.stages.find(s=>s.id==='analyse')||run.stages[0];
  }

  function stageRecords(run,ids=[]) {
    const records=(run.evidence||[]).filter(source=>ids.includes(source.id));
    return records.map(source=>traceEvidenceButton(source,run)).join('');
  }

  const sourceCoverage=run=>number(run.evidence.length)+' of '+number(run.result.requiredRecords||amlSources.length);

  function agentPipeline(run,items=[]) {
    const stage=selectedStage(run);
    const onCase=items.length>0;
    const trace=caseScopedUrl(rPath(run.id),{stage:stage.id});
    const stagePath=id=>onCase
      ?caseScopedUrl(cPath(run.caseId),{run:run.id,stage:id})
      :caseScopedUrl(rPath(run.id),{stage:id});
    const selector=onCase?'<label class="aml-attempt-selector"><span>Execution attempt</span>'+
      '<select data-pipeline-attempt>'+opt(items.map(r=>[r.id,'Attempt '+r.attempt+' · '+r.status+' · '+r.id]),run.id)+'</select></label>':'';
    const steps=run.stages.map((step,i)=>'<li><a class="aml-pipeline-step" data-pipeline-stage="'+esc(step.id)+
      '" href="#'+esc(stagePath(step.id))+'" aria-label="'+esc(step.label+' · '+step.status+' · '+(stageTiming(step)==='Unavailable'?'Timing unavailable':stageTiming(step)))+
      '" '+(step.id===stage.id?'aria-current="step"':'')+'><span class="aml-step-index">'+(i+1)+'</span>'+
      '<strong>'+esc(step.label)+'</strong><span class="aml-step-reading">'+badge(step.status)+'<span>'+esc(stageTiming(step))+
      '</span></span></a></li>');
    const sources=stageRecords(run,stage.evidenceIds);
    const details=kv([
      ['Started',stage.startedAt?esc(traceTime.format(stage.startedAt)):'Unavailable'],
      ['Finished',stage.finishedAt?esc(traceTime.format(stage.finishedAt)):'Unavailable'],
      ['Input',esc(stage.input||'Unavailable')],
      ...(stage.connector?[['Source',link(esc(systemName(stage.connector)),'connector/'+stage.connector)]]:[]),
      [stage.reason?'Reason':'Output',esc(stage.reason||stage.output||'Unavailable')],
      ...(stage.outputRef?[['Output reference',link(esc(stage.outputRef),caseScopedUrl(rPath(run.id,'io'),{stage:stage.id}))]]:[])
    ]);
    const controls=selector+(onCase?'<a class="btn" data-open-pipeline href="#'+esc(trace)+'">Open full trace</a>':'');
    return '<div class="aml-pipeline">'+section('Agent pipeline',
      '<ol class="aml-pipeline-steps" aria-label="Execution stages">'+steps.join('')+'</ol>'+
      '<article class="aml-stage-detail" id="pipeline-step-detail" tabindex="-1" aria-labelledby="pipeline-step-title">'+
       '<div class="between"><h3 id="pipeline-step-title">'+esc(stage.label)+'</h3>'+badge(stage.status)+'</div>'+
       details+(sources?'<div class="actions aml-record-links">'+sources+'</div>':'')+'</article>',
      esc(run.id+' · '+run.workflowVersion+' · '+run.status+' · '+tracedElapsed(run)+' elapsed'),
      controls?'<div class="actions aml-pipeline-actions">'+controls+'</div>':'')+'</div>';
  }

  function recordedFindings(run) {
    const ordered=run.result.findings.map(f=>'<article class="aml-finding"><h3>'+esc(f.title)+'</h3><p>'+esc(f.detail)+
      '</p><div class="actions aml-record-links">'+stageRecords(run,f.evidenceIds)+'</div></article>').join('');
    return '<div class="aml-findings">'+ordered+'</div>';
  }

  function amlCaseOverview(c,a,runs,selected) {
    const analysis=runs.find(run=>run.status==='Completed')||selected;
    const request=c.status==='Open'&&c.amlDecision?.action==='return'?c.amlDecision.note:'';
    const action=c.status==='Needs review'?btn('Review decision','review-case',c.id,'primary'):
      c.status==='Resolved'?actionLink('View decision receipt',cPath(c.id,'approvals'),'primary'):
      request?actionLink('Open evidence request',cPath(c.id,'approvals'),'primary'):'';
    return '<div class="ops-split aml-case-summary">'+section('AI case brief',
      '<div class="ops-brief"><p>'+esc(analysis.result.summary)+'</p>'+recordedFindings(analysis)+'</div>',
      'Findings from '+esc(analysis.id)+' · '+esc(analysis.result.dataWindow))+
      section('Review readiness','<div class="ops-brief">'+kv([
        ['Case owner',esc(c.owner)],['Assigned agent',link(esc(a.name),'agent/'+a.id)],
        ['Evidence coverage · '+esc(selected.id),sourceCoverage(selected)+' required records'],
        ['Opened',esc(dateTime(c.at))]
      ])+'<div class="ops-next">'+glyph('ClipboardCheck','amber')+'<div><h3>'+
        (request?'Evidence requested':c.status==='Resolved'?'Disposition recorded':'Recommended next action')+
        '</h3><p>'+esc(request||(c.status==='Resolved'?c.amlDecision?.note:analysis.result.recommendation))+'</p></div></div>'+
      '<div class="actions">'+action+actionLink('Open evidence',scopedUrl(cPath(c.id,'evidence'),caseLocation({run:selected.id})))+'</div></div>')+'</div>'+
      agentPipeline(selected,runs);
  }

  function amlCaseEvidence(c,runs) {
    const r=runs.find(run=>run.id===params.get('run'))||runs.find(run=>run.status==='Completed')||runs[0];
    return '<div class="ops-split">'+section('Evidence bundle','<div class="ops-evidence-list">'+
      r.evidence.map(item=>'<article>'+glyph('FileText')+'<div><strong>'+esc(item.title)+'</strong><p>'+esc(item.source)+
        '</p><small>'+esc(item.reference+' · version '+item.version)+'</small></div>'+traceEvidenceButton(item,r)+'</article>').join('')+
      '</div>','Records captured on '+esc(r.id),btn('Export evidence pack','audit-export-case',c.id))+
      section('Coverage and review brief',kv([
        ['Case',esc(c.id)],['Data window',esc(r.result.dataWindow)],
        ['Source coverage',sourceCoverage(r)+' records'],
        ['Missing evidence',esc(r.result.missing.join(', ')||'None flagged')],
        ['Review brief',esc(r.result.brief||r.result.summary)]
      ])+'<div class="actions page-section">'+actionLink('Open linked execution',rPath(r.id))+'</div>')+'</div>';
  }

  function amlCaseApproval(c,runs) {
    const decision=c.amlDecision;
    const returned=c.status==='Open'&&decision?.action==='return';
    const eligible=runs.find(run=>amlCanReviewRun(c,run));
    const r=returned?(eligible||runs[0]):(runs.find(run=>run.id===c.reviewRunId)||eligible);
    const received=amlReceivedConfirmation(c);
    let action='';
    if(c.status==='Needs review')action=btn('Review decision','review-case',c.id,'primary');
    else if(returned){
      if(eligible&&eligible.id!==decision.runId)action=btn('Queue for bank review','queue-case',c.id,'primary');
      else if(received)action=btn('Run evidence check','agent-run',amlAgentId,'primary');
      else action=btn('Review incoming evidence','aml-incoming-evidence','','primary');
    }
    const next=returned
      ?(received?'The clearing confirmation is attached. Include it in the review packet.':'Payments Operations owns the request for the clearing confirmation.')
      :'Review the source records and the generated brief.';
    return '<div class="ops-split">'+section('Decision packet',kv([
      ['Case state',badge(c.status)],['Review team',esc(c.owner)],
      ['Attempt',r?link(esc(r.id),rPath(r.id,'io')):'Unavailable'],
      ['Original review brief',esc(r?.result.brief||'Awaiting an investigation brief.')],
      ['Source records',r?link('Open evidence for '+esc(r.id),scopedUrl(cPath(c.id,'evidence'),caseLocation({run:r.id}))):'Unavailable'],
      ...(returned&&received?[['Incoming evidence',esc(received.title+' · '+received.reference+' · version '+received.version)]]:[])
    ])+(r?.result.findings.length?recordedFindings(r):'')+'<div class="actions page-section">'+action+'</div>',next)+
      section('Decision and receipt',decision?kv([
        ['Decision',badge(decision.action==='resolve'?'Approved':'Returned')],
        ['Reviewer',esc(decision.reviewer)],['Recorded',esc(dateTime(decision.at))],
        [decision.action==='return'?'Requested evidence':'Reviewer note',esc(decision.note)],
        ['Reviewed attempt',link(esc(decision.runId),rPath(decision.runId,'io'))],
        ...(decision.revision?[['Revised review brief',esc(decision.revision)]]:[]),
        ['Receipt',esc(decision.receipt||'Returned to '+c.owner)]
      ]):empty('The reviewer’s decision will appear here once recorded.'))+'</div>';
  }

  function amlCaseActivity(c,runs) {
    const events=[
      ...state.audit.filter(event=>event.target===c.id).map(event=>({
        time:Date.parse(event.at),event:event.action,actor:event.actor,detail:esc(event.detail)+
          (event.runId?' · '+link(esc(event.runId),rPath(event.runId,'io')):'')+
          (event.assignment?'<p>'+esc(event.assignment.id+' · '+event.assignment.owner+' · '+event.assignment.action)+'</p>':
           event.revision?'<p>Revised review brief: '+esc(event.revision)+'</p>':'')+
          (event.receipt?'<p>'+esc(event.receipt)+'</p>':'')
      })),
      ...runs.map(run=>({time:run.finishedAt,event:'Attempt '+run.attempt,actor:c.workflowId?regulatoryWorkflow(c.workflowId).name:'AML Monitoring',
        detail:link(esc(run.id),rPath(run.id))+' · '+esc(run.status)})),
      {time:c.at,event:c.workflowId?'Compliance case opened':'Alert group received',actor:c.channel,detail:esc(c.workflowId?regulatoryPublication.reference:amlSources[0].reference)}
    ].sort((a,b)=>b.time-a.time);
    return section('Activity history',table(['Event','Recorded at','Recorded by','Evidence or outcome'],
      events.map(event=>[esc(event.event),esc(dateTime(event.time)),esc(event.actor),event.detail])),
      'Case decisions and technical attempts.');
  }

  function caseEvidence(c,a,co) {
    return '<div class="ops-split">'+section('Evidence bundle',
      '<div class="ops-evidence-list">'+[
        ['Original request',c.channel,'request','What the bank received'],
        ['Bank record excerpt',co.name,'bank','Masked source evidence associated with the case'],
        ['Agent brief',a.name,'agent','Generated summary for reviewer verification']
      ].map(([name,source,kind,detail])=>'<article>'+glyph('FileText')+'<div><strong>'+esc(name)+'</strong><p>'+esc(detail)+'</p><small>'+esc(source)+'</small></div>'+
        btn('Open record','evidence',c.id+'|'+kind)+'</article>').join('')+'</div>')+
      section('Source boundaries',kv([['Primary sources',esc(a.sources)],['Current dependency',link(esc(co.name),'connector/'+co.id)],['Evidence exception',esc(a.exception)],['Writeback contract',esc(a.output)]]),
        'Check missing and conflicting records before approval.')+'</div>';
  }

  function caseApproval(c,a) {
    if(window.settlementReview.owns(c.id))return window.settlementReview.renderPage(c);
    if(window.genericCaseReview?.owns(c))return window.genericCaseReview.render(c);
    const action=c.status==='Needs review'?btn('Review action','review-case',c.id,'primary'):
      c.status==='Open'?btn('Queue for bank review','queue-case',c.id,'primary'):'';
    const recorded=c.decision?kv([['Recorded decision',badge(c.decision)],['Reviewer',esc(c.reviewer||'Bank reviewer')],['Outcome reference',esc(c.receipt||'Decision recorded')]]):
      c.status==='Resolved'?kv([['Recorded outcome',badge('Resolved')],['Evidence','Decision recorded on this case']]):empty('A bank decision has not been recorded.');
    return '<div class="ops-split">'+section('Decision packet',kv([
      ['Bank workflow',esc(a.workflow)],['Action awaiting approval',esc(a.output)],['Required bank approver',esc(a.approval)],
      ['Current case state',badge(c.status)],['Evidence',link('Review source records and agent brief',cPath(c.id,'evidence'))]
    ])+'<div class="actions page-section">'+action+'</div>','Approve or return the action with a recorded reason.')+
      section('Decision and receipt',recorded,'A technical completion and a bank decision are recorded independently.')+'</div>';
  }

  function caseActivity(c,runs) {
    const bankEvents=(state.audit||[]).filter(e => String(e.target||'').includes(c.id));
    return section('Activity history',table(['Event','Recorded by','Time (IST)','Evidence or outcome'],[
      ...bankEvents.map(e=>[esc(e.action),esc(e.actor||'Bank operator')+(e.role?'<br><small>'+esc(e.role)+'</small>':''),
        e.at&&Number.isFinite(Date.parse(e.at))?dateTime(Date.parse(e.at)):'Unavailable',esc(e.detail||e.target)+(e.reason?'<br><small>'+esc(e.reason)+'</small>':'')]),
      ...runs.map(r=>[link('Attempt '+esc(r.id),rPath(r.id)),link(esc(bankName(r.agent)),'agent/'+r.agent),dateTime(r.at),esc(r.status)]),
      ['Case created',esc(c.owner),dateTime(c.at),'Intake recorded']
    ]),'Case events and linked execution evidence.');
  }

  function regulatoryOverview(c,runs,selected){
    const workflow=regulatoryWorkflow(c.workflowId), review=regulatoryPacket(c);
    const next=c.status==='Resolved'?actionLink('View decision receipt',cPath(c.id,'approvals'),'primary'):
      c.status==='Needs review'?btn(workflow.review,'review-case',c.id,'primary'):
      actionLink('Open clarification request',cPath(c.id,'approvals'),'primary');
    const findings='<div class="ops-brief"><p>'+esc(selected.result.summary)+'</p>'+recordedFindings(selected)+'</div>';
    return '<div class="ops-split">'+section('AI case brief',findings,'Findings from '+esc(selected.id)+' · '+esc(workflow.name))+
      section('Proposed action',kv([
       ['Review attempt',link(esc(review.id),rPath(review.id,'io'))],
       ...selected.result.outputs.map(([label,value])=>[label,esc(value)]),
       ...(selected.result.missing.length?[['Source gap',esc(selected.result.missing.join(' · '))]]:[])
      ])+'<div class="actions page-section">'+next+
       actionLink('Open evidence',scopedUrl(cPath(c.id,'evidence'),caseLocation({run:selected.id})))+'</div>')+'</div>'+
      agentPipeline(selected,runs);
  }
  function regulatoryApproval(c,runs){
    const workflow=regulatoryWorkflow(c.workflowId), decision=c.regulatoryDecision, pending=c.status==='Needs review', newest=runs[0];
    const run=c.status==='Open'&&newest?.at>decision?.at?newest:regulatoryPacket(c);
    let action='';
    if(pending)action=btn(workflow.review,'review-case',c.id,'primary');
    else if(c.status==='Open')action=run.at>=decision?.at&&run.result.ready?btn('Queue for bank review','queue-case',c.id,'primary'):
      btn('Prepare a read-only replay','replay-info',run.id,'primary');
    const receipt=decision?kv([
      ['Decision',badge(c.status==='Resolved'?'Approved':'Returned')],['Reviewer',esc(decision.reviewer)],
      ['Recorded',decision.at===null?'Unavailable':esc(dateTime(decision.at)+' IST')],['Assigned to',esc(decision.owner)],
      [decision.action==='return'?'Requested clarification':'Reviewer note',esc(decision.note)],
      ['Reviewed attempt',decision.runId?link(esc(decision.runId),rPath(decision.runId,'io')):'Unavailable'],
      ...(decision.assignment?[[decision.assignment.kind,esc(decision.assignment.id)],['Assigned action',esc(decision.assignment.action)]]:[]),
      ['Receipt',esc(decision.receipt||'Sent to '+decision.owner)]
    ]):empty('A bank decision has not been recorded.');
    return '<div class="ops-split">'+section('Decision packet',kv([
      ['Workflow',esc(workflow.name)],['State',badge(c.status)],
      ['Original action',esc(run.result.brief||run.result.recommendation)],
      ['Evidence',link('Open evidence for '+esc(run.id),scopedUrl(cPath(c.id,'evidence'),caseLocation({run:run.id})))]
    ])+recordedFindings(run)+'<div class="actions page-section">'+action+'</div>')+
      section('Decision and receipt',receipt)+'</div>';
  }
  function caseDetail() {
    const c=allCases().find(x=>x.id===sub);
    if (!c) return cases();
    const a=agent(c.agent), co=connector(c.connector);
    if(!a || !co) return cases();
    const runs=allRuns().filter(r=>r.caseId===c.id), current=['case','evidence','execution','approvals','history'].includes(extra)?extra:'case';
    const next=statusCopy[c.status]||statusCopy.Open;
    const isAml=c.id===amlCaseId, workflow=regulatoryWorkflow(c.workflowId);
    const traced=runs.filter(r=>r.result&&r.stages?.length);
    const selected=traced.find(run=>run.id===params.get('run'))||traced[0];
    const scope=caseLocation(selected&&params.has('run')?{run:selected.id}:{});
    if(selected&&params.has('stage'))scope.stage=selectedStage(selected).id;
    const queueUrl=scope.fromQueue||(workflow?scopePath('cases','all',{agent:c.agent,workflow:workflow.id}):casesUrl('agent',c.agent));
    const back=actionLink('Back to cases',queueUrl);
    let content='';
    if(workflow&&selected&&current!=='execution'){
      if(current==='evidence')content=amlCaseEvidence(c,traced);
      else if(current==='approvals')content=regulatoryApproval(c,traced);
      else if(current==='history')content=amlCaseActivity(c,traced);
      else content=regulatoryOverview(c,traced,selected);
    }else if(isAml&&current!=='execution'){
      if(current==='evidence')content=amlCaseEvidence(c,runs);
      else if(current==='approvals')content=amlCaseApproval(c,runs);
      else if(current==='history')content=amlCaseActivity(c,runs);
      else content=amlCaseOverview(c,a,runs,selected);
    }else if (current==='evidence') content=selected&&window.workedBankTraces?.has(selected.id)?
      amlCaseEvidence(c,traced):caseEvidence(c,a,co);
    else if (current==='execution') content=section('Linked executions',executionRows(runs,new Map([[c.id,c]])),'Each execution attempt has its own technical result.');
    else if (current==='approvals') content=caseApproval(c,a);
    else if (current==='history') content=caseActivity(c,runs);
    else content='<div class="ops-split">'+section('Case brief','<div class="ops-brief"><p>'+esc(c.summary)+'</p>'+
      '<div class="ops-next"><div>'+glyph(c.status==='Blocked'?'CircleAlert':'ClipboardCheck',c.status==='Blocked'?'amber':'teal')+'</div><div><h3>'+esc(next[0])+'</h3><p>'+esc(next[1])+
      '</p></div></div><div class="actions">'+
      (window.settlementReview.owns(c.id)?window.settlementReview.nextAction(c):window.genericCaseReview?.owns(c)?
        window.genericCaseReview.nextAction(c):isAssigned(c)?btn('Review decision','review-case',c.id,'primary'):
        c.status==='Blocked'&&runs[0]?actionLink('Inspect latest attempt',rPath(runs[0].id),'primary'):'')+
      actionLink('Open evidence',cPath(c.id,'evidence'))+actionLink('Inspect linked runs',cPath(c.id,'execution'))+'</div></div>','Current bank record and next action')+
      section('Case details',kv([['Bank function',link(esc(branch(c.branch)?.name||'Bank function'),'function/'+c.branch)],['Owner',esc(c.owner)],['Channel',esc(c.channel)],
        ['Assigned agent',link(esc(a.name),'agent/'+a.id)],['Bank connector',link(esc(co.name),'connector/'+co.id)],['Opened',dateTime(c.at)]]))+'</div>'+
      (selected&&window.workedBankTraces?.has(selected.id)?workedCaseBrief(c,selected,traced):'')+
      section('Case progression',caseStages(c,runs),'Bank approval and outcome follow the evidence captured on this case.')+
      section('Recent execution attempts',executionRows(runs.slice(0,4),new Map([[c.id,c]])),'Technical traces linked to the business record.',link('View all →',cPath(c.id,'execution')));
    const decisionBar=isAssigned(c)?'<div class="case-mobile-decision"><span>'+esc(c.id)+'</span>'+
      btn('Approve','review-case',c.id,'primary')+btn('Return','review-case',c.id)+'</div>':'';
    return wrap(header(c.id+' · '+branchName(c.branch),c.name,(c.subject?c.subject+' · ':'')+'Assigned to '+c.owner+'. '+deadlineLabel(c)+'.',
      (isAml&&current==='case'?btn('View pipeline','aml-view-pipeline'):'')+back,'ClipboardList')+
      '<div class="ops-record-ribbon">'+caseState(c)+badge(c.priority+' priority',c.priority==='High'?'warn':'gray')+
      (caseReportingTag(c.id)?badge(caseReportingTag(c.id),'gray'):'')+
      '<span>'+icon('Files')+number(runs.length)+' linked '+(runs.length===1?'attempt':'attempts')+'</span>'+
      (c.receipt?'<span>'+icon('CircleCheck')+esc(c.receipt)+'</span>':'')+'</div>'+
      tabs([['case','Case overview'],['evidence','Evidence & records'],['execution','Runs'],['approvals','Approvals'],['history','Activity']],
        current,Object.keys(scope).length?{case:scope,evidence:scope,execution:scope,approvals:caseLocation(),history:caseLocation()}:{})+content+decisionBar);
  }

  function workedCaseBrief(c,selected,traced) {
    return '<div class="ops-split">'+section('Agent draft brief',
      '<div class="ops-brief"><p>'+esc(selected.result.brief||selected.result.summary)+'</p>'+
      recordedFindings(selected)+'</div>',esc(selected.id+' · '+selected.workflowVersion))+
      section('Evidence and bank outcome',kv([
        ['Source records',stageRecords(selected,selected.result.evidenceIds)||'No records captured'],
        ['Coverage gaps',esc(selected.result.missing.join(' · ')||'None flagged')],
        ['Next action',esc(selected.result.recommendation)],
        ['Case state',caseState(c)],['Bank outcome',esc(caseReceipt(c))]
      ]))+'</div>'+agentPipeline(selected,traced);
  }

  function runTrace(r,c,a,co,siblings) {
    const held=r.status==='Blocked',failed=r.status==='Failed',waiting=r.status==='Waiting review',finished=r.status==='Completed';
    const stages=[
      ['Run requested','Trigger linked to '+c.id+'. Started at '+time(r.at)+'.','Recorded','good',''],
      ['Scope and policy','Workflow permissions and approval requirements were checked.',held?'Review required':'Scope recorded',held?'warn':'good',''],
      ['Evidence retrieval',failed?'The evidence request timed out. Confirm the source state before retrying.':held?
        'An exception blocked progress. Inspect the connection and the case evidence.':co.name+' is the evidence dependency on this attempt.',
        failed?'Timed out':held?'Blocked':'Dependency linked',failed||held?'bad':'good','connector/'+co.id],
      ['Agent step',failed?'Review the source failure and the next attempt before proceeding.':held?
        'The execution remained held at the dependency.':a.summary,failed||held?'Held':waiting||finished?'Output recorded':'Running',
        failed||held?'warn':finished?'good':'violet','agent/'+a.id],
      ['Bank outcome',waiting?'A designated bank reviewer must decide whether the case may progress.':
        finished?'The technical output is recorded. Open the case to confirm the bank disposition.':'Inspect the linked case for its current operational status.',
        c.status==='Resolved'?'Case resolved':waiting?'Review pending':'Follow case',c.status==='Resolved'?'good':waiting?'warn':'gray',cPath(c.id,'approvals')]
    ];
    const entries='<ol class="ops-trace">'+stages.map(([title,description,label,tone,url],i)=>'<li><span class="ops-stage-dot '+tone+'">'+icon(i===2?'Cable':i===4?'ClipboardCheck':'Activity')+
      '</span><div><strong>'+esc(title)+'</strong><p>'+esc(description)+'</p></div><div>'+pill(label,tone,url)+'</div></li>').join('')+'</ol>';
    const traced=Array.isArray(r.stages)&&r.stages.length>0;
    const suggestion=traced
      ?[held?'Review the source hold':'Inspect the case',c.status==='Needs review'?'The assigned reviewer can inspect the current review packet.':
        'The case tracks the bank decision and any outstanding evidence or receipt.']
      :runCopy[r.status]||['Inspect the case','The linked case records its current bank status.'];
    let action=(failed||held)?btn('Prepare a read-only replay','replay-info',r.id,'primary'):
      waiting?actionLink('Inspect bank approval',cPath(c.id,'approvals'),'primary'):actionLink('Open related case',cPath(c.id),'primary');
    if(traced){
      const related=scopedUrl(cPath(c.id),caseLocation({run:r.id,stage:selectedStage(r).id}));
      action=(held||failed?'':actionLink('Open related case',related,'primary'))+
        btn('Prepare a read-only replay','replay-info',r.id,held||failed?'primary':'')+
        (held||failed?actionLink('Open related case',related):'')+
        (c.status==='Needs review'?actionLink('Inspect bank approval',cPath(c.id,'approvals')):'');
    }
    const handoff=section('Operator handoff','<div class="ops-next compact">'+glyph(failed||held?'CircleAlert':'ClipboardCheck',failed||held?'amber':'teal')+
        '<div><h3>'+esc(suggestion[0])+'</h3><p>'+esc(suggestion[1])+'</p></div></div>'+kv([
          ['Related case',link(esc(c.id+' · '+c.name),cPath(c.id))],['Current bank state',caseState(c)],
          ['Bank system',link(esc(co.name),'connector/'+co.id)],['Case owner',esc(c.owner)],
          ['Bank outcome or receipt',esc(caseReceipt(c))]
        ])+'<div class="actions page-section">'+action+'</div>','Review status and evidence before taking action.');
    const trace=traced?agentPipeline(r)+handoff:
      '<div class="ops-split">'+section('Execution timeline',entries,'Stage timings unavailable for this attempt. The recorded run duration is shown above.')+handoff+'</div>';
    const otherAttempts = siblings.filter(next=>next.id!==r.id);
    return trace+
      section('Other attempts on this case',otherAttempts.length
        ? executionRows(otherAttempts,new Map([[c.id,c]]))
        : empty('This is the only attempt on '+c.id+'.'),
        otherAttempts.length?'Retries remain visible as separate traces.':'');
  }

  function runDetail() {
    const r=allRuns().find(v=>v.id===sub);
    if (!r) return runs();
    const a=agent(r.agent), c=allCases().find(item=>item.id===r.caseId), co=connector(r.connector);
    if(!a || !c || !co) return runs();
    const current=['trace','io','cost'].includes(extra)?extra:'trace', siblings=allRuns().filter(v=>v.caseId===r.caseId);
    let body;
    if(current==='io'&&r.result)body='<div class="ops-split">'+section('Recorded inputs',kv([
      ['Case',link(esc(c.id+' · '+c.name),cPath(c.id))],['Data window',esc(r.result.dataWindow)],
      ['Evidence coverage',sourceCoverage(r)+' required records'],
      ['Source records',stageRecords(r,r.result.evidenceIds)]
    ]))+
      section(c.workflowId?'Workflow result':'Investigation result',kv([
        ['Attempt result',badge(r.status)],['Summary',esc(r.result.summary)],
        ['Coverage gap',esc(r.result.missing.join(', ')||'None flagged')],
        ['Recommended action',esc(r.result.recommendation)],
        ['Review brief',esc(r.result.brief||'Awaiting the missing source record.')],
        ...(r.result.brief?[['Brief reference',esc(r.id+'/brief')]]:[]),
        ...(r.result.outputs||[]).map(([label,value])=>[label,esc(value)]),
        ['Bank case state',caseState(c)],['Business receipt',esc(caseReceipt(c))]
      ])+(r.result.findings.length?recordedFindings(r):''))+'</div>';
    else if(current==='io') body='<div class="ops-split">'+section('Input and bank scope',kv([
        ['Case',link(esc(c.id+' · '+c.name),cPath(c.id))],['Trigger',esc(a.trigger)],
        ['Allowed records',esc(a.sources)],['Dependency',link(esc(co.name),'connector/'+co.id)]
      ]),'Record references and the data contract for this workflow.')+
      section('Output and receipt',kv([
        ['Planned output',esc(a.output)],['Attempt result',badge(r.status)],['Required bank approval',esc(a.approval)],
        ['Business receipt',esc(c.receipt||'Check the linked case for the confirmed bank outcome.')],
        ['Supporting evidence',link('Open case evidence',cPath(c.id,'evidence'))]
      ]),'Separate the agent output from any bank decision.')+'</div>';
    else if(current==='cost') body=counters([
      ['Estimated cost',rupee(r.cost),'Model and execution charges','Wallet','infra/usage','amber'],
      ['Elapsed',amount(r.ms),'Time recorded on this attempt','Clock3','','plum'],
      ['Attempt number',number(r.attempt),isRetry(r)?'Retry or replay':'First attempt','Activity','','']
    ])+section('Versions and controls',kv([
      ['Agent',link(esc(a.name),'agent/'+a.id)],['Model profile',esc(r.model)],['Model version',esc(r.modelVersion||'Version unavailable')],
      ['Agent release',esc(r.workflowVersion||'Release 2.0')],
      ['Policy profile','Bank workflow approval policy'],['Connector',link(esc(co.name),'connector/'+co.id)],['Case',link(esc(c.id),cPath(c.id))]
    ]),'Release, model and connector used by this run.');
    else body=runTrace(r,c,a,co,siblings);
    return wrap(header(r.id+' · '+(isRetry(r)?'Retry or replay':'First attempt'),'Execution '+r.id,
      a.name+' · '+c.name,actionLink('Open case',r.stages?scopedUrl(cPath(c.id),caseLocation({run:r.id})):cPath(c.id))+actionLink('All agent runs','runs/all'),'Activity')+
      '<div class="ops-record-ribbon">'+badge(r.status)+'<span>'+icon('Clock3')+esc(r.stages?tracedElapsed(r):amount(r.ms))+'</span><span>'+
      icon('Wallet')+esc(rupee(r.cost))+' estimated</span><span>'+icon('Files')+link(esc(c.id),cPath(c.id))+'</span>'+
      (r.modelVersion?'<span>'+icon('Cpu')+esc(r.model+' · '+r.modelVersion)+'</span>':'')+'</div>'+
      tabs([['trace','Execution trace'],['io','Inputs & outputs'],['cost','Cost & versions']],current,
        r.stages&&(params.has('stage')||params.has('fromQueue'))?Object.fromEntries(['trace','io','cost'].map(view=>[view,caseLocation({stage:selectedStage(r).id})])):{})+body);
  }

  window.opsRework={cases,runs,caseDetail,runDetail};

})();

(() => {
  'use strict';

  const currentDate = '2026-12-16';
  const reportingDays = 16;
  const openingSandboxPaise = 129100;
  const beginning = '2026-12-01';
  const modelNames = [
    {id:'fast', name:'Fast model', input:80, cached:16, output:270},
    {id:'balanced', name:'Balanced model', input:135, cached:28, output:425},
    {id:'reasoning', name:'Reasoning model', input:210, cached:50, output:675}
  ];
  const regions = [
    {id:'south',name:'South'}, {id:'west',name:'West'}, {id:'north',name:'North'},
    {id:'east',name:'East'}, {id:'central',name:'Central'}
  ];
  const workspaces = [
    {id:'credit',name:'Credit and lending'}, {id:'service',name:'Customer operations'},
    {id:'payments',name:'Payments operations'}, {id:'risk',name:'Risk and compliance'},
    {id:'finance',name:'Finance and treasury'}, {id:'technology',name:'Technology operations'}
  ];
  const workflows = [
    {id:'credit-memo',name:'Credit memo preparation',workspace:'credit',outcome:'Memos ready for credit team review',rate:.78,agentId:'a10',caseId:'FBC-1057',checks:'Credit evidence verified',weight:11},
    {id:'loan-readiness',name:'Loan file readiness',workspace:'credit',outcome:'Files ready for funding review',rate:.86,agentId:'a09',caseId:'FBC-1046',checks:'File completeness checked',weight:7},
    {id:'account-opening',name:'Account opening review',workspace:'service',outcome:'Identity checks completed',rate:.91,agentId:'a01',caseId:'FBC-1044',checks:'Identity evidence verified',weight:12},
    {id:'customer-support',name:'Customer support resolution',workspace:'service',outcome:'Support requests resolved',rate:.81,agentId:'a04',caseId:'',checks:'Answer sources verified',weight:19},
    {id:'merchant-settlement',name:'Merchant settlement reconciliation',workspace:'payments',outcome:'Settlement exceptions reconciled',rate:.83,agentId:'a20',caseId:'FBC-1042',checks:'Batch totals reconciled',weight:14},
    {id:'payment-dispute',name:'Payment dispute review',workspace:'payments',outcome:'Dispute packs ready for review',rate:.76,agentId:'a21',caseId:'FBC-1043',checks:'Settlement evidence verified',weight:10},
    {id:'fraud-alert',name:'Fraud alert investigation',workspace:'risk',outcome:'Alerts triaged',rate:.87,agentId:'a28',caseId:'FBC-1061',checks:'Alert evidence verified',weight:11},
    {id:'regulatory-change',name:'Regulatory change assessment',workspace:'risk',outcome:'Obligations assigned to an owner',rate:.66,agentId:'a32',caseId:'FBC-1047',checks:'Source obligations verified',weight:4},
    {id:'gl-reconciliation',name:'Ledger close reconciliation',workspace:'finance',outcome:'Ledger breaks cleared',rate:.82,agentId:'a27',caseId:'FBC-1051',checks:'Ledger evidence verified',weight:7},
    {id:'incident-recovery',name:'Service recovery validation',workspace:'technology',outcome:'Recovery checklists completed',rate:.73,agentId:'a42',caseId:'FBC-1050',checks:'Recovery signals verified',weight:5}
  ];
  const modelById = Object.fromEntries(modelNames.map(model => [model.id, model]));
  const workflowById = Object.fromEntries(workflows.map(workflow => [workflow.id, workflow]));
  const tokenTypes = ['input','cached','output'];
  const chargeFields=['modelPaise','toolsPaise'];
  const recordCharges=record=>chargeFields.every(key=>Number.isSafeInteger(record[key])&&record[key]>=0)
    ?record.modelPaise+record.toolsPaise:null;
  const attributedAgent=row=>{
    const id=row.agentId||workflowById[row.workflow]?.agentId;
    return agent(id)?id:null;
  };
  const entries=state=>[...records,...(state.aiOperations?.events||[])];
  const totals = (items, field) => items.reduce((sum,item) => sum + item[field], 0);
  const moneyTargets = {model:6827000, tools:2612951};
  const openingTargets = {input:365900000, cached:105300000, output:56900000, completed:229271, incomplete:6248};
  const dateFor = day => '2026-12-' + String(day).padStart(2, '0');
  const fixedDay = 86400000;
  const daily = [];
  const individual = [];

  function meterCharge(record) {
    const model = modelById[record.model];
    if (!model) return 0;
    return Math.round(tokenTypes.reduce((sum,type) => sum + (record[type] || 0)*model[type], 0)/10000);
  }

  function apportion(total, rows, weightFor) {
    const sum = rows.reduce((value,row) => value + weightFor(row), 0);
    let share = 0;
    let assigned = 0;
    return rows.map(row => {
      share += weightFor(row);
      const next = Math.round(total * share / sum);
      const part = next - assigned;
      assigned = next;
      return part;
    });
  }

  function eventRecord(id, workflow, model, region, date, clock, index, extra={}) {
    const inputs = [1680,2750,4230,910,3200,2240,1590,4060];
    const cache = [360,640,180,110,280,970,730,560];
    const outputs = [465,596,960,280,720,508,340,685];
    const complete = index%11 !== 6;
    const record = {id, date, time:date+'T'+clock+'+05:30', region, workspace:workflow.workspace, workflow:workflow.id,
      model, input:inputs[index%inputs.length], cached:cache[index%cache.length], output:outputs[index%outputs.length],
      runs:1, completed:Number(complete), modelPaise:0, toolsPaise:[11,22,9,35,17][index%5], latency:760+(index*193)%1510,
      outcomes:0, checks:1, checksPassed:Number(complete), exceptions:Number(!complete), caseId:workflow.caseId,
      agentId:workflow.agentId, kind:'event', sandbox:false, ...extra};
    record.modelPaise = meterCharge(record);
    return record;
  }

  for (let i=0; i<28; i++) {
    const workflow = workflows[(i*7+3)%workflows.length];
    const model = modelNames[(i*5+1)%modelNames.length].id;
    const date = dateFor(reportingDays-Math.floor(i/3));
    const clock = String(17-(i%3)*3).padStart(2,'0')+':'+String(10+(i*13)%50).padStart(2,'0')+':00';
    individual.push(eventRecord('MTR-'+(6100-i), workflow, model, regions[(i*3+1)%regions.length].id, date, clock, i,
      {caseId:i%6===1?'':workflow.caseId}));
  }

  const workload = [0.71, 0.82, 0.92, 0.85, 0.92, 0.72, 0.89, 1.02, 1.08, 1.2, 1.09, 0.96, 0.86, 1.08, 1.23, 1.36];
  const mix = [.48,.38,.14];
  for (let day=1; day<=reportingDays; day++) {
    const date = dateFor(day);
    for (const [i,workflow] of workflows.entries()) {
      const region = regions[(day+i*2+(day%3)*i)%regions.length].id;
      for (const [tier,model] of modelNames.entries()) {
        const weight = workload[day-1]*workflow.weight*mix[tier]*(.9+((day*17+i*3+tier*11)%21)/100);
        daily.push({id:`DAY-${day}-${i}-${tier}`, date, time:date+'T00:00:00+05:30', region, workspace:workflow.workspace,
          workflow:workflow.id, model:model.id, weight, i, tier, kind:'daily', sandbox:false, agentId:workflow.agentId});
      }
    }
    const evalWorkflow = workflows[(day*3)%workflows.length];
    daily.push({id:`EVAL-DAY-${day}`, date, time:date+'T00:00:00+05:30', region:regions[(day+1)%regions.length].id,
      workspace:evalWorkflow.workspace, workflow:evalWorkflow.id, model:'balanced', weight:0.23+(day%6)/40,
      i:day, tier:1, kind:'daily', sandbox:true, agentId:evalWorkflow.agentId});
  }

  const dailyCounts = Object.fromEntries(Object.entries(openingTargets).map(([key,target]) => {
    const eventCount = key==='incomplete' ? totals(individual,'runs')-totals(individual,'completed') : totals(individual,key);
    const density = row => {
      if (key==='incomplete') return row.weight*(.8+((row.i*3+row.tier*2)%9)/10);
      if (key==='cached') return row.weight*(.68+((row.i*7+row.tier)%9)/12);
      if (key==='output') return row.weight*(.84+((row.i*3+row.tier*2)%7)/10);
      if (key==='input') return row.weight*(.91+((row.i+row.tier*3)%5)/22);
      return row.weight;
    };
    return [key,apportion(target-eventCount,daily,density)];
  }));
  for (const [index,record] of daily.entries()) {
    for (const key of tokenTypes) record[key]=dailyCounts[key][index];
    record.completed = dailyCounts.completed[index];
    record.runs = record.completed + dailyCounts.incomplete[index];
    record.outcomes = Math.floor(record.completed * workflowById[record.workflow].rate);
    record.checks = Math.floor(record.completed*(.14+record.i%4/35));
    record.checksPassed = Math.floor(record.checks*(.977+(record.i%7)/400));
    record.exceptions = !record.sandbox && (index%29===0 || index%83===0) ? 1 : 0;
    record.latency = 650+record.tier*345+(record.i*31+index*13)%420;
    record.modelPaise = meterCharge(record);
    record.toolsPaise = 0;
  }

  function adjustModelOpening() {
    const current = totals(daily,'modelPaise')+totals(individual,'modelPaise');
    const direction = Math.sign(moneyTargets.model-current);
    let remaining = Math.abs(moneyTargets.model-current);
    if (!remaining) return;
    const sourceId = direction>0 ? 'fast' : 'reasoning';
    const targetId = direction>0 ? 'reasoning' : 'fast';
    const positions = new Map(daily.filter(row=>!row.sandbox).map(row=>[row.date+'|'+row.workflow+'|'+row.model,row]));
    for (const source of daily.filter(row=>row.model===sourceId && !row.sandbox)) {
      const target = positions.get(source.date+'|'+source.workflow+'|'+targetId);
      const previous = source.modelPaise+target.modelPaise;
      const impact = count => direction*(meterCharge({...source,input:source.input-count})+meterCharge({...target,input:target.input+count})-previous);
      const allowance=Math.floor(source.input*.18);
      let transfer=allowance;
      if (impact(allowance)>remaining) {
        let lo=0,hi=allowance;
        while (hi-lo>1) {
          const mid=Math.floor((lo+hi)/2);
          if (impact(mid)<remaining) lo=mid; else hi=mid;
        }
        transfer=hi;
        // Per-record paise rounding can make adjacent token transfers differ by a paise.
        while (transfer>0 && impact(transfer)>remaining) transfer--;
      }
      if (transfer>0) {
        remaining-=impact(transfer);
        source.input-=transfer;
        target.input+=transfer;
        source.modelPaise=meterCharge(source);
        target.modelPaise=meterCharge(target);
      }
      if (!remaining) return;
    }
    throw new Error('December opening model charges could not be balanced.');
  }
  adjustModelOpening();

  const evalDays = daily.filter(row=>row.sandbox);
  const operatingDays = daily.filter(row=>!row.sandbox);
  const sandboxTools = openingSandboxPaise-totals(evalDays,'modelPaise');
  const operatingTools = moneyTargets.tools-sandboxTools-totals(individual,'toolsPaise');
  for (const [rows,target] of [[evalDays,sandboxTools],[operatingDays,operatingTools]]) {
    const amounts = apportion(target, rows, row=>row.runs*(.8+(row.i%5)/10));
    for (const [index,record] of rows.entries()) record.toolsPaise=amounts[index];
  }
  // Shared compute has a meter entry but no owning workflow. Keep that amount visible in allocation.
  const shared = operatingDays.filter(row=>[4,11,16].includes(Number(row.date.slice(-2)))&&row.i===0&&row.tier===0).map(row=>{
    const toolsPaise=Math.floor(row.toolsPaise/5);
    row.toolsPaise-=toolsPaise;
    return {id:'SHARED-'+row.date,date:row.date,time:row.time,kind:'platform',region:row.region,
      modelPaise:0,toolsPaise};
  });
  const records = [...daily,...individual];
  const latencyDelta = Math.round(1105-records.reduce((sum,row)=>sum+row.runs*row.latency,0)/totals(records,'runs'));
  for (const row of records) {
    row.latency += latencyDelta;
    Object.freeze(row);
  }
  // The rolling reporting window includes the two weeks before December.
  for (const [dayIndex, day] of Array.from({length:14},(_,i)=>i+17).entries()) {
    const date = '2026-11-'+day;
    const sourceDay = dateFor(dayIndex+1);
    for (const [index,source] of operatingDays.filter(row=>row.date===sourceDay).entries()) {
      const factor=.76+(dayIndex*7+index*11)%23/100;
      const scale=value=>Math.floor(value*factor);
      const completed=scale(source.completed);
      const row={...source,id:'NOV-'+day+'-'+index,date,time:date+'T00:00:00+05:30',
        input:scale(source.input),cached:scale(source.cached),output:scale(source.output),runs:scale(source.runs),completed,
        toolsPaise:scale(source.toolsPaise),checks:scale(source.checks),checksPassed:scale(source.checksPassed),
        outcomes:Math.floor(completed*workflowById[source.workflow].rate)};
      row.modelPaise=meterCharge(row);
      records.push(Object.freeze(row));
    }
    if(dayIndex%2===0){
      const workflow=workflows[dayIndex%workflows.length];
      const row=eventRecord('MTR-'+(5900-dayIndex),workflow,modelNames[dayIndex%modelNames.length].id,regions[dayIndex%regions.length].id,date,'15:40:00',dayIndex);
      records.push(Object.freeze(row));
    }
  }
  records.push(...shared.map(Object.freeze));
  Object.freeze(records);

  function filterRecords(items, scope={}) {
    const {period,region,workspace,workflow,model}=scope;
    const interval=Number(period);
    const first=interval>0?new Date(Date.parse(currentDate)-(interval-1)*fixedDay).toISOString().slice(0,10):beginning;
    const bounds=Number.isFinite(scope.start)&&Number.isFinite(scope.end)?scope:period
      ?{start:reportDayStart(first),end:reportDayStart(currentDate)+day}:reportingWindow();
    const matches=(value,picked)=>!picked||picked==='all'||value===picked;
    return items.filter(row=>{
      const id=attributedAgent(row), bankFunction=agent(id)?.branch||'unallocated';
      const timestamp=row.time?Date.parse(row.time):reportDayStart(row.date);
      return inReportingWindow(timestamp,bounds)&&matches(row.region,region)&&matches(row.workspace,workspace)&&
        matches(row.workflow,workflow)&&matches(row.model,model)&&matches(id,scope.agent)&&matches(bankFunction,scope.branch);
    });
  }

  function summarize(items) {
    const out={runs:0,completed:0,input:0,cached:0,output:0,modelPaise:0,toolsPaise:0,outcomes:0,checks:0,checksPassed:0,exceptions:0,
      sandboxPaise:0,pricedRecords:0,unpricedRecords:0};
    const fields=['runs','completed','input','cached','output','outcomes','checks','checksPassed','exceptions'];
    let latencySum=0;
    for(const row of items){
      for(const key of fields)out[key]+=row[key]||0;
      latencySum+=(row.latency||0)*(row.runs||0);
      const charge=recordCharges(row);
      if(charge===null){out.unpricedRecords++;continue;}
      out.pricedRecords++;
      out.modelPaise+=row.modelPaise;
      out.toolsPaise+=row.toolsPaise;
      if(row.sandbox)out.sandboxPaise+=charge;
    }
    out.tokens=out.input+out.cached+out.output;
    out.spendPaise=out.pricedRecords?out.modelPaise+out.toolsPaise:null;
    out.incomplete=out.runs-out.completed;
    out.meanLatency=out.runs?latencySum/out.runs:null;
    const completeCoverage=out.pricedRecords&&!out.unpricedRecords;
    out.costPerCompletedPaise=completeCoverage&&out.completed?out.spendPaise/out.completed:null;
    out.costPerOutcomePaise=completeCoverage&&out.outcomes?out.spendPaise/out.outcomes:null;
    return out;
  }

  function byField(items, field) {
    const grouped = new Map();
    for (const row of items) {
      const key = row[field];
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(row);
    }
    return Array.from(grouped, ([key,rows])=>({[field]:key,...summarize(rows)}));
  }

  function recordEvaluation(workflowId, sequence=0, scope={}) {
    const workflow = workflowById[workflowId] || workflows[0];
    const model = modelById[scope.model]?.id || 'balanced';
    const region = regions.find(item=>item.id===scope.region)?.id || 'south';
    const minutes = 18*60 + Math.max(0,Math.floor(sequence));
    const clock = `${String(Math.floor(minutes/60)%24).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}:00`;
    return eventRecord('EVAL-'+(7001+sequence),workflow,model,region,currentDate,clock,sequence,
      {input:236400,cached:64000,output:33600,toolsPaise:4900,latency:3400,completed:1,checks:3,checksPassed:3,exceptions:0,sandbox:true,caseId:''});
  }

  const byDay = items => byField(items,'date').sort((a,b)=>a.date.localeCompare(b.date));
  const byWorkflow = items => byField(items,'workflow').sort((a,b)=>b.spendPaise-a.spendPaise);
  window.aiOpsData = {records, models:modelNames, workflows, regions, workspaces, openingSandboxPaise, reportingDays, currentDate,
    entries, filterRecords, summarize, byDay, byWorkflow, meterCharge, recordCharges, attributedAgent, recordEvaluation};
})();

(() => {
 'use strict';
 const INR = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR',maximumFractionDigits:2});
 const INR_WHOLE = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR',maximumFractionDigits:0});
 const NUM = new Intl.NumberFormat('en-IN');
 const DEC = new Intl.NumberFormat('en-IN', {maximumFractionDigits:1});
 const TOKEN_DEC = new Intl.NumberFormat('en-IN',{maximumFractionDigits:2});
 const DATE = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',timeZone:'Asia/Kolkata'});
 const DATETIME = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Kolkata'});
 const getData = () => window.aiOpsData;
 const n = value => NUM.format(value ?? 0);
 const money = (paise,exact = false) => paise == null ? 'Unavailable' : (exact ? INR : INR_WHOLE).format(paise/100);
 const compactTokens = value => value>=10000000 ? TOKEN_DEC.format(value/10000000)+' Cr' : value>=100000 ? TOKEN_DEC.format(value/100000)+' L' : n(value);
 const date = day => DATE.format(new Date(day+'T12:00:00+05:30'));
 const numberField = (label,id,value,min,max,step) => '<label class="aop-field"><span>'+esc(label)+'</span><input id="'+id+'" type="number" inputmode="decimal" value="'+esc(value)+'" min="'+min+'" '+(max===null?'':'max="'+max+'" ')+'step="'+step+'"></label>';
 const choose = (id,value,choices) => choices.find(entry=>entry.id===id)?.name || value;
 const chartKey = p => p.get('chart')==='tokens'?'tokens':'spend';
 const tabs = [['','Usage overview'],['budget','Budget'],['workflows','Workflow usage'],['outcomes','Operating outcomes'],['model','Model Infrastructure']];
 const commonScopes = ['branch','agent','workflow','region','workspace','model'];
 const budgetWindow = () => {
  const through = getData().currentDate, from = through.slice(0,7)+'-01';
  const start = reportDayStart(from), end = reportDayStart(through)+86400000;
  const nextMonth = reportDate(start+32*86400000).slice(0,7)+'-01';
  const monthDays = (reportDayStart(nextMonth)-start)/86400000;
  return {from,through,start,end,monthDays,observedDays:(end-start)/86400000};
 };
 const budgetMonthLabel = () => new Intl.DateTimeFormat('en-IN',{
  month:'long',year:'numeric',timeZone:'Asia/Kolkata'
 }).format(new Date(getData().currentDate+'T12:00:00+05:30'));
 const budgetScopeLabel = () => 'Organisation-wide · '+budgetMonthLabel()+' through '+date(getData().currentDate);
 const estimatedRunScope = p => {
  const scope = readScope(p);
  const rows = runsInWindow(scope).filter(r=>r.caseId&&(!scope.agent||r.agent===scope.agent)&&
    (!scope.branch||agent(r.agent)?.branch===scope.branch)&&Number.isFinite(r.cost));
  return {rows,cost:rows.reduce((total,r)=>total+Math.round(r.cost*100),0)};
 };
 const readScope = p => ({...reportingWindow(p),...Object.fromEntries(commonScopes.map(key=>[key,p.get(key)||'']))});
 const getState = state => state.aiOperations || {};
 const getEntries = state => getData().entries(state);
 const getBudget = state => ({cap:17500000,alert:80,allowance:500000,...getState(state).budget});
 const getScope = (entries,p) => getData().filterRecords(entries,readScope(p));
 const getModelName = id => choose(id,id,getData().models);
 const getWorkflowName = id => choose(id,id,getData().workflows);
 const getRegionName = id => choose(id,id,getData().regions);
 const getWorkspaceName = id => choose(id,id,getData().workspaces);
 const URL = (view,params,changes = {}) => {
  const next = new URLSearchParams(params);
  for (const [key,value] of Object.entries(changes)) {
   if (value) next.set(key,value);
   else next.delete(key);
  }
  const qs = next.toString();
  return 'operations'+(view?'/'+view:'')+(qs?'?'+qs:'');
 };
 function stateOrCreate(state){ return state.aiOperations ||= {}; }
 function budgetDetail(entries,state){
  const data = getData(), bounds = budgetWindow(), month = data.filterRecords(entries,bounds), totals = data.summarize(month), limits = getBudget(state);
  const evaluationSpend = totals.sandboxPaise;
  const utilisation = 100*totals.spendPaise/limits.cap;
  const forecast = Math.round(totals.spendPaise*bounds.monthDays/bounds.observedDays);
  const variance = forecast-limits.cap;
  return {limits,totals,utilisation,forecast,variance,evaluationSpend,bounds,remaining:Math.max(0,limits.allowance-evaluationSpend),review:utilisation>=limits.alert||variance>0};
 }
 const pill = (text,tone) => '<span class="aop-pill '+tone+'">'+esc(text)+'</span>';
 const cardHeader = (text,actions='') => '<header class="aop-card-head"><h2>'+esc(text)+'</h2>'+actions+'</header>';
 const card = (text,body,actions='',classes='') => '<section class="aop-card '+classes+'">'+cardHeader(text,actions)+body+'</section>';
 const fact = (label,value) => '<div><dt>'+esc(label)+'</dt><dd>'+value+'</dd></div>';
 const facts = entries => '<dl class="aop-facts">'+entries.map(([label,value])=>fact(label,value)).join('')+'</dl>';
 const iconBox = (name,tone='') => '<span class="aop-icon '+tone+'">'+icon(name)+'</span>';
 function tiles(values){
  return '<div class="aop-metrics">'+values.map(([label,value,detail,ico,tone,target])=>{
   const content = iconBox(ico,tone)+'<span class="aop-metric-name">'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(detail)+'</small>'+(target?'<span class="aop-metric-arrow">'+icon('ChevronRight')+'</span>':'');
   return target?'<a class="aop-metric" href="#'+esc(target)+'">'+content+'</a>':'<article class="aop-metric">'+content+'</article>';
  }).join('')+'</div>';
 }

 function viewTabs(view,p = new URLSearchParams()){
  const active=tabs.some(([key])=>key===view)?view:'';
  const period=new URLSearchParams([...p].filter(([key])=>['period','from','through','bucket'].includes(key)));
  return '<nav class="aop-tabs" aria-label="Usage &amp; Cost reports">'+tabs.map(([key,label])=>{
   const target=key==='model'?'infra/models'+(period.size?'?'+period:''):URL(key,p);
   return '<a href="#'+esc(target)+'" '+(key===active?'aria-current="page"':'')+'>'+esc(label)+'</a>';
  }).join('')+'</nav>';
 }
 function meterLinks(view,p){
  const periods=new URLSearchParams([...p].filter(([key])=>['period','from','through','bucket','branch','agent'].includes(key)));
  return '<nav class="aop-related" aria-label="Usage records">'+[
    ['','Usage overview'],['allocation','Spend allocation'],['records','Meter records'],['history','Metered activity']
  ].filter(([key])=>key!==view).map(([key,label])=>link(label,URL(key,p))).join('')+
    link('Agent Runs','runs/all'+(periods.size?'?'+periods:''))+'</nav>';
 }
 function filters(view,p){
  const data = getData(), scoped = readScope(p);
  const entries = {
   branch:[['','All functions'],...branches.map(b=>[b.id,b.short]),['unallocated','Unallocated']],
   agent:[['','All agents'],...agents.filter(a=>!scoped.branch||a.branch===scoped.branch).map(a=>[a.id,a.name])],
   region:[['','All regions'],...data.regions.map(x=>[x.id,x.name])],
   workspace:[['','All workspaces'],...data.workspaces.map(x=>[x.id,x.name])],
   workflow:[['','All workflows'],...data.workflows.map(x=>[x.id,x.name])],
   model:[['','All models'],...data.models.map(x=>[x.id,x.name])]
  };
  const names = {branch:'Function',agent:'Agent',region:'Region',workspace:'Workspace',workflow:'Workflow',model:'Model'};
  const activeScopes = commonScopes;
  const hasFilters = activeScopes.some(key=>Boolean(scoped[key]))||p.has('bucket');
  return '<div class="aop-filters" aria-label="Report scope">'+activeScopes.map(key=>'<label class="aop-field"><span>'+names[key]+'</span><select aria-label="'+esc(names[key])+'" data-query="'+key+'" data-route="operations'+(view?'/'+view:'')+'">'+opt(entries[key],scoped[key]||(key==='period'?'mtd':''))+'</select></label>').join('')+(hasFilters?'<a class="aop-reset" href="#operations'+(view?'/'+view:'')+'">Reset filters</a>':'')+'</div>';
 }
 function dailyChart(rows,p){
  if(!rows.length)return empty('No usage matches these filters.');
  const mode=chartKey(p), spend=mode==='spend', data=getData().byDay(rows);
  const chartVal = day => spend?day.spendPaise:day.tokens;
  const human = value => spend?(value===null?'Unavailable':money(value,true)):compactTokens(value);
  const maxValue=Math.max(1,...data.map(chartVal).filter(Number.isFinite)), rawStep=maxValue/3, scale=10**Math.floor(Math.log10(rawStep));
  const step=Math.ceil(rawStep/scale)*scale, top=step*3;
  const ticks=[top,step*2,step,0];
  const tickInterval=Math.ceil(data.length/6);
  const dayLabel=(item,i)=>data.length<=7||i===0||i===data.length-1||(i%tickInterval===0&&data.length-1-i>=2)?String(Number(item.date.slice(-2))):'';
  return '<div class="aop-chart" role="img" aria-label="'+(spend?'Daily metered spend':'Daily token volume')+'. Exact values are in Daily details below."><div class="aop-scale" aria-hidden="true">'+ticks.map(value=>'<span>'+esc(human(value))+'</span>').join('')+'</div><div class="aop-plot" aria-hidden="true"><div class="aop-chart-guides"><i></i><i></i><i></i><i></i></div><div class="aop-bars" style="--days:'+data.length+'">'+data.map((item,i)=>'<div class="aop-column"><div class="aop-bar-track"><span title="'+esc(date(item.date)+' · '+human(chartVal(item)))+'" style="--height:'+(chartVal(item)*100/top).toFixed(3)+'%"></span></div><span class="aop-day">'+dayLabel(item,i)+'</span></div>').join('')+'</div></div></div>'+
   '<details class="aop-details"><summary>Daily details</summary>'+table(['Date','Runs','Completed','Tokens','Model charges','Tools and compute','Total spend'],data.map(x=>[esc(date(x.date)),n(x.runs),n(x.completed),n(x.tokens),money(x.modelPaise,true),money(x.toolsPaise,true),money(x.spendPaise,true)]))+'</details>';
 }
 function usage(entries,p){
  const rows=getScope(entries,p), s=getData().summarize(rows), mode=chartKey(p);
  const controls='<div class="aop-chart-switch" aria-label="Chart measure">'+[['spend','Spend'],['tokens','Tokens']].map(([key,txt])=>'<a href="#'+esc(URL('',p,{chart:key==='tokens'?key:null}))+'" '+(key===mode?'aria-current="true"':'')+'>'+txt+'</a>').join('')+'</div>';
  const estimate=estimatedRunScope(p);
  const extraScopes=['workflow','model','region','workspace'].some(key=>p.get(key));
  return filters('',p)+tiles([
   ['All AI usage spend',money(s.spendPaise,true),s.pricedRecords?money(s.modelPaise,true)+' model · '+money(s.toolsPaise,true)+' tools and compute':'No priced records in scope','Wallet','','operations/allocation'+(p.size?'?'+p:'')],
   ['Tokens processed',compactTokens(s.tokens),compactTokens(s.cached)+' cached input','Cpu',''],
   ['All AI requests',n(s.runs),n(s.completed)+' completed · '+n(s.incomplete)+' incomplete','Activity','mint'],
   ['Cost per completed run',money(s.costPerCompletedPaise,true),s.unpricedRecords?'Some run charges are unavailable':s.runs?n(Math.round(s.meanLatency))+' ms mean latency':'No recorded runs','BarChart3','amber']])+
   '<aside class="aop-run-estimate"><div><span>Case-linked agent run cost</span><strong>'+
    (estimate.rows.length?money(estimate.cost,true):'Unavailable')+'</strong></div><p>'+
    n(estimate.rows.length)+' priced attempts. Estimates use separate run records.'+
    (extraScopes?' Period, function and agent filters apply to the estimate.':'')+'</p>'+
    actionLink('Inspect Agent Runs','runs/all'+(p.size?'?'+p:''))+'</aside>'+
   card(mode==='spend'?'Daily AI spend':'Daily tokens processed',dailyChart(rows,p),controls+btn(icon('Download')+' Export usage CSV','aiops-csv','','aop-secondary'))+
   meterLinks('',p);
 }

 function budget(entries,state,p){
  const b=budgetDetail(entries,state), status=b.review?pill('Review','amber'):pill('Within limits','mint');
  const month=budgetMonthLabel(), period=reportingWindow(p);
  const selected=getData().summarize(getData().filterRecords(entries,period));
  const comparison=URL('',new URLSearchParams(),{from:b.bounds.from,through:b.bounds.through});
  const evaluationButton=btn(icon('FlaskConical')+' Record evaluation','aiops-evaluate','','primary');
  const reason=b.variance>0?money(b.variance)+' projected overage':money(Math.abs(b.variance))+' projected headroom';
  return '<p class="aop-caption">'+esc(budgetScopeLabel())+'</p>'+tiles([
   ['Monthly cap',money(b.limits.cap),'Organisation-wide · alert at '+n(b.limits.alert)+'%','Wallet',''],
   ['Spend to date',money(b.totals.spendPaise,true),DEC.format(b.utilisation)+'% of monthly cap','Activity',''],
   ['Month-end forecast',money(b.forecast),reason,'ChartNoAxesCombined',b.variance>0?'amber':'mint'],
   ['Evaluation spend',money(b.evaluationSpend,true),money(b.remaining,true)+' of '+money(b.limits.allowance)+' remaining','FlaskConical','mint']])+
   '<aside class="aop-run-estimate"><div><span>Metered spend for selected dates</span><strong>'+
    money(selected.spendPaise,true)+'</strong></div><p>Organisation-wide · '+esc(reportingLabel(period))+
    '</p>'+actionLink('Compare month-to-date usage',comparison)+'</aside>'+
   '<div class="aop-two">'+card(month+' budget','<div class="aop-progress-label"><span>Budget utilised</span><strong>'+DEC.format(b.utilisation)+'%</strong></div><progress aria-label="Budget utilised" value="'+Math.min(100,b.utilisation)+'" max="100" class="'+(b.review?'review':'')+'"></progress>'+facts([
    ['Spend alert',DEC.format(b.limits.alert)+'%'],['Forecast variance',money(b.variance)],
    ['Forecast basis',n(b.bounds.observedDays)+' observed days of '+n(b.bounds.monthDays)+' calendar days']
   ])+btn('Edit budget controls','aiops-budget','','aop-secondary'),status)+card('Evaluation allowance',facts([
    ['Monthly allowance',money(b.limits.allowance)],['Spend to date',money(b.evaluationSpend,true)],['Available to spend',money(b.remaining,true)]
   ])+evaluationButton)+'</div>';
 }
 function workflowUsage(entries,p){
  const groups=getData().byWorkflow(getScope(entries,p).filter(row=>row.workflow));
  const rows=groups.map(x=>[link(esc(getWorkflowName(x.workflow)),URL('workflows',p,{workflow:x.workflow})),esc(getWorkspaceName(getData().workflows.find(w=>w.id===x.workflow)?.workspace)),n(x.runs),n(x.input),n(x.cached),n(x.output),money(x.spendPaise,true),link('Meter records',URL('records',p,{workflow:x.workflow}))]);
  const modelRows=getData().models.map(m=>[esc(m.name),money(m.input*100,true),money(m.cached*100,true),money(m.output*100,true)]);
  return filters('workflows',p)+card('Usage by workflow',table(['Workflow','Workspace','Runs','Uncached input','Cached input','Output','Metered spend','Source'],rows))+
   card('Model rates',table(['Model','Uncached input / 1M','Cached input / 1M','Output / 1M'],modelRows));
 }
 function outcomes(entries,p){
  const data=getData(), groups=data.byWorkflow(getScope(entries,p).filter(row=>row.workflow));
  return filters('outcomes',p)+card('Results by workflow',table(['Workflow','Business outcome','Outcomes','Metered spend','Cost per outcome'],groups.map(x=>[
   link(esc(getWorkflowName(x.workflow)),URL('workflows',p,{workflow:x.workflow})),esc(data.workflows.find(w=>w.id===x.workflow)?.outcome||'Workflow completed'),n(x.outcomes),money(x.spendPaise,true),money(x.costPerOutcomePaise,true)
  ])));
 }
 function history(entries,p){
  const rows=getScope(entries,p).filter(x=>x.kind==='event').sort((a,b)=>Date.parse(b.time||b.date)-Date.parse(a.time||a.date));
  const reference=x=>x.caseId?link(esc(x.caseId),'case/'+x.caseId):x.agentId?link('Open agent','agent/'+x.agentId):'Unavailable';
  const activityLabel=x=>x.agentId&&typeof agent==='function'&&agent(x.agentId)?.name||getWorkflowName(x.workflow);
  return meterLinks('history',p)+filters('history',p)+card('Metered activity',table(['Agent or workflow','Recorded time · IST','Region','Model','Metered charge','Tokens','Reference'],rows.map(x=>[
   esc(activityLabel(x)),esc(DATETIME.format(new Date(x.time||x.date))),esc(getRegionName(x.region)),esc(getModelName(x.model)),money(getData().recordCharges(x),true),n(x.input+x.cached+x.output),reference(x)
   ])),actionLink('View all meter records',URL('records',p))+pill(n(rows.length)+' event records','quiet'));
 }
 function exceptions(entries,state,p){
  const budgetRisk=budgetDetail(entries,state), data=getData(), scope=getScope(entries,p), s=data.summarize(scope);
  const groups=data.byWorkflow(scope).filter(group=>group.exceptions).sort((a,b)=>b.exceptions-a.exceptions);
  return '<p class="aop-caption">'+esc(reportingLabel(reportingWindow(p)))+'</p>'+tiles([
   ['Exceptions',n(s.exceptions),'Across all workflows','TriangleAlert','amber'],
   ['Quality checks passed',n(s.checksPassed),'of '+n(s.checks)+' checks','ShieldCheck','mint'],
   ['Monthly budget status',budgetRisk.review?'Review':'Within limits',budgetMonthLabel()+' · '+money(budgetRisk.forecast)+' forecast','Wallet',budgetRisk.review?'amber':'mint','operations/budget']
  ])+card('Exceptions by workflow',table(['Workflow','Exceptions','Incomplete runs','Quality checks passed'],groups.map(group=>[
   link(esc(getWorkflowName(group.workflow)),URL('workflows','',{workflow:group.workflow})),n(group.exceptions),n(group.incomplete),n(group.checksPassed)+' of '+n(group.checks)
  ])),actionLink('Open evaluations','governance/evaluations'));
 }
 function quality(entries,p){
  const data=getData(), rows=getScope(entries,p), s=data.summarize(rows);
  const rate=(pass,total)=>total?DEC.format(100*pass/total)+'%':'Unavailable';
  return '<p class="aop-caption">'+esc(reportingLabel(reportingWindow(p)))+'</p>'+tiles([
   ['Passed checks',n(s.checksPassed),'of '+n(s.checks)+' checks','ShieldCheck','mint'],
   ['Pass rate',rate(s.checksPassed,s.checks),'Across all workflows','Activity',''],
   ['Checks requiring follow-up',n(s.checks-s.checksPassed),'Across all workflows','TriangleAlert','amber','operations/exceptions']
  ])+card('Quality checks by workflow',table(['Workflow','Check','Passed','Checks','Pass rate'],data.byWorkflow(rows).map(x=>[
   link(esc(getWorkflowName(x.workflow)),URL('workflows','',{workflow:x.workflow})),esc(data.workflows.find(w=>w.id===x.workflow)?.checks),n(x.checksPassed),n(x.checks),rate(x.checksPassed,x.checks)
  ])),actionLink('Manage evaluations','governance/evaluations'));
 }
 function allocation(entries,p){
  const data=getData(), scope=readScope(p), rows=getScope(entries,p);
  const total=data.summarize(rows);
  const selected=Boolean(scope.branch||scope.agent||scope.workflow);
  const groups=new Map();
  for(const row of rows){
   const agentId=data.attributedAgent(row);
   const key=selected?(agentId||'unallocated'):(agent(agentId)?.branch||'unallocated');
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  const breakdown=Array.from(groups,([id,items])=>{
   const name=(selected?agent(id)?.name:branch(id)?.short)||'Unallocated';
   const target=id==='unallocated'?{branch:'unallocated',agent:null}:selected?{agent:id}:{branch:id};
   const s=data.summarize(items);
   return [link(esc(name),URL(selected?'records':'allocation',p,target)),n(s.runs),n(s.completed),money(s.spendPaise,true),n(s.pricedRecords)];
  });
  return meterLinks('allocation',p)+filters('allocation',p)+card(selected?'Agent spend':'Spend by function',
   table([selected?'Agent':'Function','Metered runs','Completed runs','Metered spend','Priced records'],breakdown)+
   '<p class="reporting-note">'+(total.spendPaise===null?'No priced records in this scope.':'Total metered spend '+money(total.spendPaise,true)+
    ' · '+(total.unpricedRecords?n(total.unpricedRecords)+' records without complete charges.':'Includes all priced records shown above.'))+'</p>',
   actionLink('View meter records',URL('records',p)));
 }
 function meterRecords(entries,p){
  const data=getData(), rows=getScope(entries,p).sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
  const limit=20;
  page=Math.min(Math.max(0,page),Math.max(0,Math.ceil(rows.length/limit)-1));
  const visible=rows.slice(page*limit,(page+1)*limit);
  const total=data.summarize(rows);
  const heading=p.get('bucket')?'Meter records · '+reportingLabel(reportingWindow(p)):'Meter records';
  return meterLinks('records',p)+filters('records',p)+card(heading,
   '<p class="reporting-note">'+n(rows.length)+' records · '+money(total.spendPaise,true)+' in priced charges'+
    (total.unpricedRecords?' · '+n(total.unpricedRecords)+' missing complete charges':'')+'</p>'+
    table(['Meter record','Recorded · IST','Workflow / agent','Model charge','Tools & compute','Total','Case'],visible.map(row=>{
     const a=agent(data.attributedAgent(row));
     return [esc(row.id)+'<br><small>'+esc({daily:'Daily aggregate',event:'Meter event',platform:'Shared platform'}[row.kind]||'Meter entry')+'</small>',
      esc(DATETIME.format(new Date(row.time))),esc(getWorkflowName(row.workflow)||'Shared platform')+
      (a?'<br>'+link(esc(a.name),'agent/'+a.id):''),
      money(row.modelPaise,true),money(row.toolsPaise,true),money(data.recordCharges(row),true),
      row.caseId?link(esc(row.caseId),'case/'+row.caseId):'Unavailable'];
    }))+pager(rows.length,limit),btn(icon('Download')+' Export CSV','aiops-csv','','aop-secondary'));
 }

 function render({sub,params,state}){
  const entries=getEntries(state), p=params||new URLSearchParams();
  const view=['budget','workflows','outcomes','history','exceptions','quality','allocation','records'].includes(sub)?sub:'';
  const total=getData().summarize(getScope(entries,p));
  const exceptionAction='<a class="btn aop-exceptions" href="#'+esc(URL(view==='exceptions'?'':'exceptions',p))+'">'+
   icon(view==='exceptions'?'ChevronLeft':'TriangleAlert')+(view==='exceptions'?'Usage overview':'Exceptions <span>'+n(total.exceptions)+'</span>')+'</a>';
  const bodies={budget:()=>budget(entries,state,p),workflows:()=>workflowUsage(entries,p),outcomes:()=>outcomes(entries,p),
   history:()=>history(entries,p),exceptions:()=>exceptions(entries,state,p),quality:()=>quality(entries,p),
   allocation:()=>allocation(entries,p),records:()=>meterRecords(entries,p),'':()=>usage(entries,p)};
  return '<div class="aop-workspace"><header class="aop-header"><h1>Usage &amp; Cost</h1><div class="aop-header-actions">'+
   actionLink('Open Governance','governance/trust')+exceptionAction+'</div></header>'+viewTabs(view,p)+bodies[view]()+'</div>';
 }
 function csv(ctx){
  const rows=getScope(getEntries(ctx.state),ctx.params||new URLSearchParams());
  const cols=['Date','Recorded time','Record ID','Record type','Region','Workspace','Workflow','Model','Runs','Completed runs','Uncached input tokens','Cached input tokens','Output tokens','Model charge INR','Tools and compute INR','Total charge INR','Mean latency ms','Outcomes','Case reference','Agent reference'];
  const values=x=>[x.date,x.time,x.id,x.kind,getRegionName(x.region),getWorkspaceName(x.workspace),getWorkflowName(x.workflow),getModelName(x.model),x.runs,x.completed,x.input,x.cached,x.output,Number.isFinite(x.modelPaise)?(x.modelPaise/100).toFixed(2):'',Number.isFinite(x.toolsPaise)?(x.toolsPaise/100).toFixed(2):'',getData().recordCharges(x)===null?'':(getData().recordCharges(x)/100).toFixed(2),x.latency,x.outcomes,x.caseId,x.agentId];
  const csvRows=[cols,...rows.map(values)].map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=window.URL.createObjectURL(new Blob(['\uFEFF',csvRows],{type:'text/csv;charset=utf-8'}));
  const download=document.createElement('a');
  download.href=url;download.download='ai-operations-usage.csv';document.body.append(download);download.click();download.remove();
  setTimeout(()=>window.URL.revokeObjectURL(url),1000);
 }
 function editBudget(ctx){
  const b=getBudget(ctx.state);
  return {title:'Edit budget controls',body:'<div class="aop-editor">'+numberField('Monthly cap · ₹','aop-cap',b.cap/100,1,null,.01)+numberField('Spend alert · %','aop-alert',b.alert,1,100,1)+numberField('Evaluation allowance · ₹','aop-allowance',b.allowance/100,0,null,.01)+'<p class="aop-error" id="aop-error" role="alert"></p><div class="actions">'+btn('Save budget','aiops-save-budget','','primary')+btn('Cancel','close-dialog')+'</div></div>'};
 }
 function setError(message){document.getElementById('aop-error').textContent=message;}
 function closeWith(message){document.getElementById('detail-dialog').close();toast(message);}
 function saveBudget(ctx){
  const [cap,alert,allowance]=['aop-cap','aop-alert','aop-allowance'].map(id=>document.getElementById(id));
  if(![cap,alert,allowance].every(el=>el&&el.validity.valid&&el.value.trim()!=='')) {
   setError('Enter a positive cap, an alert from 1% to 100%, and an allowance of zero or more.');return;
  }
  const capPaise=Math.round(cap.valueAsNumber*100), allowancePaise=Math.round(allowance.valueAsNumber*100);
  if(!Number.isSafeInteger(capPaise)||!Number.isSafeInteger(allowancePaise)){setError('Enter a smaller cap or allowance.');return;}
  stateOrCreate(ctx.state).budget={cap:capPaise,alert:alert.valueAsNumber,allowance:allowancePaise};
  closeWith('Budget controls saved.');
 }
 function evaluationDialog(ctx){
  const b=budgetDetail(getEntries(ctx.state),ctx.state);
  return {title:'Record an evaluation',body:'<div class="aop-editor"><label class="aop-field"><span>Workflow</span><select id="aop-eval-workflow">'+getData().workflows.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select></label><p>'+money(b.remaining,true)+' available in the monthly evaluation allowance.</p><p class="aop-error" id="aop-error" role="alert"></p><div class="actions">'+btn('Record evaluation','aiops-record-evaluation','','primary')+btn('Cancel','close-dialog')+'</div></div>'};
 }
 function recordEvaluation(ctx){
  const data=getData(), state=getState(ctx.state), workflow=document.getElementById('aop-eval-workflow')?.value;
  const event=data.recordEvaluation(workflow,state.events?.length||0);
  if(!event){setError('Choose a workflow.');return;}
  const cost=event.modelPaise+event.toolsPaise;
  const budget=budgetDetail(getEntries(ctx.state),ctx.state);
  if(cost>budget.remaining){setError('This evaluation costs '+money(cost,true)+'. Only '+money(budget.remaining,true)+' is available.');return;}
  (stateOrCreate(ctx.state).events ||= []).push(event);
  closeWith('Evaluation recorded.');
 }
 window.usageNavigation=viewTabs;
 window.aiOpsViews={render};
 window.aiOpsActions={
  'aiops-csv':(_,ctx)=>csv(ctx),
  'aiops-budget':(_,ctx)=>editBudget(ctx),
  'aiops-save-budget':(_,ctx)=>saveBudget(ctx),
  'aiops-evaluate':(_,ctx)=>evaluationDialog(ctx),
  'aiops-record-evaluation':(_,ctx)=>recordEvaluation(ctx)
 };
})();

(() => {
 'use strict';
 const definitions=[
  {id:'bank',reference:'ATR-781',name:'Federal Bank Assistant',type:'Bank-owned assistant',issuer:'Federal Bank Digital Banking',channels:'Bank app · Web · WhatsApp',owner:'Digital Banking',base:'Verified',requestIds:['account.read','card.read','support.read','application.read','wealth.read','insurance.read','dispute.read','card.write'],defaultRequest:'account.read',
   grant:{id:'FB-SESSION',purpose:'Service the authenticated customer',resource:'Customer’s eligible records',scope:'Read within the customer session',actions:['account.read','card.read','support.read','application.read','wealth.read','insurance.read','dispute.read'],resourceKey:'session',cap:null,expires:null,status:'Active'}},
  {id:'personal',reference:'ATR-942',name:'Personal assistant connector',type:'Third-party assistant',issuer:'Registered assistant issuer',channels:'Customer assistant · Bank MCP',owner:'Digital Servicing',base:'Verified',requestIds:['card.read','card.write','card.other','dispute.read'],defaultRequest:'card.read',
   grant:{id:'GX-459',purpose:'Retrieve card information for the customer',resource:'Card ending 7914',scope:'Read card status only',actions:['card.read'],resourceKey:'card-7914',cap:null,expires:'2026-12-31T23:59:59+05:30',status:'Active',customer:true}},
  {id:'merchant',reference:'ATR-618',name:'Merchant checkout assistant',type:'Merchant assistant',issuer:'Merchant checkout integration',channels:'Merchant storefront · Checkout',owner:'Merchant Acquiring',base:'Verified',requestIds:['merchant.order','merchant.pay','merchant.over'],defaultRequest:'merchant.order',
   grant:{id:'GX-618',purpose:'Read an order and prepare checkout',resource:'Order FB-6021',scope:'Read order status or prepare checkout for confirmation',actions:['merchant.order','merchant.pay'],resourceKey:'FB-6021',cap:5000,expires:'2026-12-31T23:59:59+05:30',status:'Active',customer:true}},
  {id:'partner',reference:'ATR-961',name:'New partner assistant',type:'Third-party assistant',issuer:'Partner issuer under review',channels:'Partner assistant · Bank MCP',owner:'Partner Risk',base:'Review required',requestIds:['application.read','card.read'],defaultRequest:'application.read',
   grant:{id:null,purpose:'Review an application when access is granted',resource:'No authorised record',scope:'No customer grant on file',actions:[],resourceKey:null,cap:null,expires:null,status:'Not granted',customer:true}}
 ];
 const requests=[
  {id:'account.read',label:'Read account application status',resource:'Savings application',resourceKey:'FBC-1044',action:'account.read'},
  {id:'card.read',label:'Read card status',resource:'Card ending 7914',resourceKey:'card-7914',action:'card.read'},
  {id:'card.write',label:'Change card limit',resource:'Card ending 7914',resourceKey:'card-7914',action:'card.write'},
  {id:'card.other',label:'Read a different card',resource:'Card ending 4382',resourceKey:'card-4382',action:'card.read'},
  {id:'support.read',label:'Read support ticket status',resource:'Customer support ticket',resourceKey:'FBC-1053',action:'support.read'},
  {id:'application.read',label:'Read loan application status',resource:'Home loan application',resourceKey:'FBC-1046',action:'application.read'},
  {id:'wealth.read',label:'Read portfolio review status',resource:'Adviser appointment',resourceKey:'FBC-1049',action:'wealth.read'},
  {id:'insurance.read',label:'Read insurance request status',resource:'Policy service request',resourceKey:'FBC-1048',action:'insurance.read'},
  {id:'dispute.read',label:'Read dispute status',resource:'Dispute FBC-1043',resourceKey:'FBC-1043',action:'dispute.read'},
  {id:'refund.read',label:'Read refund status',resource:'Merchant refund',resourceKey:'FBC-1042',action:'refund.read'},
  {id:'complaint.draft',label:'Prepare a complaint',resource:'Complaint draft',resourceKey:'complaint',action:'complaint.draft'},
  {id:'merchant.order',label:'Read order status',resource:'Order FB-6021',resourceKey:'FB-6021',action:'merchant.order'},
  {id:'merchant.pay',label:'Prepare ₹2,500 checkout',resource:'Order FB-6021',resourceKey:'FB-6021',action:'merchant.pay',amount:2500},
  {id:'merchant.over',label:'Prepare ₹7,500 checkout',resource:'Order FB-6021',resourceKey:'FB-6021',action:'merchant.pay',amount:7500}
 ];
 const profileById=Object.fromEntries(definitions.map(item=>[item.id,item]));
 const requestById=Object.fromEntries(requests.map(item=>[item.id,item]));
 const scenarioRequests={payment:'dispute.read',onboarding:'account.read',card:'card.read',loan:'application.read',wealth:'wealth.read',insurance:'insurance.read',refund:'refund.read'};
 const readState=state=>state.trustRegistry||{};
 const writeState=state=>(state.trustRegistry??={});
 const keyFor=(id,request)=>id+'|'+request;
 const grantStatus=grant=>grant.status==='Active'&&grant.expires&&(!Number.isFinite(Date.parse(grant.expires))||Date.parse(grant.expires)<=Date.now())?'Expired':grant.status;
 function profile(state,id){
  const definition=profileById[id];
  if(!definition)return undefined;
  const store=readState(state), override=store.identities?.[id];
  const status=override?.status||(id==='personal'&&state.trusted===false?'Suspended':definition.base);
  const grant={...definition.grant};
  if(store.revoked?.[grant.id])grant.status='Revoked';
  grant.status=grantStatus(grant);
  return {...definition,status,grant};
 }
 const profiles=state=>definitions.map(item=>profile(state,item.id));
 const isVerified=(state,id)=>profile(state,id)?.status==='Verified';
 const history=(state,id)=>(readState(state).events||[]).filter(event=>!id||event.assistant===id);
 const assessment=(state,id,requestId)=>readState(state).decisions?.[keyFor(id,requestId)];
 function grants(state){
  return profiles(state).filter(p=>p.grant.id&&p.grant.customer).map(p=>{
   const {id,resource,scope,expires,status,purpose}=p.grant;
   return {id,subject:p.id==='merchant'?'Checkout customer':'Cardholder',client:p.name,resource,scope,expires,status,purpose,assistant:p.id,at:'2026-12-17T04:26:00Z'};
  });
 }
 function revokeGrant(state,id){
  if(!grants(state).some(grant=>grant.id===id&&grant.status==='Active'))return false;
  const store=writeState(state);
  (store.revoked??={})[id]=new Date().toISOString();
  return true;
 }
 function scopedGrant(requestId,grant){
  const request=requestById[requestId];
  if(!request||!grant)return undefined;
  return {...grant,actions:[request.action],resourceKey:request.resourceKey};
 }
 function evaluate(state,id,requestId,options={}){
  const assistant=profile(state,id), request=requestById[requestId];
  if(!assistant||!request)return undefined;
  const grant='grant' in options?options.grant:assistant.grant;
  const checks=[];
  function check(label,status,detail){checks.push({label,status,detail})}
  function result(status,reason){return {status,reason,checks,request:request.label,requestId,reference:assistant.reference,grant:grant?.id||null};}
  if(assistant.status==='Review required'){
   check('Agent identity','Review required','Issuer review must be completed before the assistant can call bank tools.');
   return result('Review required','Access blocked pending issuer verification.');
  }
  if(assistant.status!=='Verified'){
   check('Agent identity','Failed','This registry entry is suspended.');
   return result('Denied','Assistant access is suspended.');
  }
  check('Agent identity','Passed','Issuer and assistant are verified.');
  if(!grant?.id||grant.status==='Not granted'){
   check('Grant validity','Failed','No customer grant is available for this request.');
   return result('Denied','A customer grant is required for this record.');
  }
  const status=grantStatus(grant);
  if(status!=='Active'){
   check('Grant validity','Failed','The grant is '+status.toLowerCase()+'.');
   return result('Denied',status==='Revoked'?'This grant was revoked.':'A current grant is required for this record.');
  }
  check('Grant validity','Passed',grant.expires?'Grant is active and within its validity period.':'Scope comes from the active bank session.');
  if(!grant.actions.includes(request.action)){
   check('Action scope','Failed','The grant does not permit '+request.label.toLowerCase()+'.');
   return result('Denied','The action is outside the grant scope.');
  }
  check('Action scope','Passed','The requested action is permitted.');
  if(grant.resourceKey!=='session'&&grant.resourceKey!==request.resourceKey){
   check('Record scope','Failed','The grant names a different record.');
   return result('Denied','The requested record is outside the grant scope.');
  }
  check('Record scope','Passed','The request matches the authorised record.');
  if(request.amount!=null){
   if(grant.cap==null||request.amount>grant.cap){
    check('Payment ceiling','Failed','The requested amount exceeds the permitted ceiling.');
    return result('Denied','The amount exceeds the payment ceiling.');
   }
   check('Payment ceiling','Passed','The amount is within the delegated ceiling.');
   return result('Allowed','Checkout may be prepared. Payment still requires customer confirmation.');
  }
  return result('Allowed',request.action==='complaint.draft'?'The complaint can be drafted for confirmation.':'Only the fields covered by the grant may be returned.');
 }
 function record(ctx,id,action,detail){
  const store=writeState(ctx.state), events=store.events??=[];
  const event={id:'ATR-EVT-'+Date.now().toString(36)+'-'+events.length,assistant:id,action,detail,at:new Date().toISOString(),actor:ctx.state.role};
  events.unshift(event);
  (ctx.state.audit??=[]).unshift({...event,target:profileById[id].reference});
  return event;
 }
 function decide(arg,ctx){
  const [id,requestId]=arg.split('/');
  const outcome=evaluate(ctx.state,id,requestId);
  if(!outcome)return;
  const event=record(ctx,id,'Trust request '+outcome.status.toLowerCase(),outcome.request+' · '+outcome.reason);
  const store=writeState(ctx.state);
  (store.decisions??={})[keyFor(id,requestId)]={...outcome,id:event.id,at:event.at};
 }
 function confirmation(id,ctx,verify=false){
  const assistant=profile(ctx.state,id);
  if(!assistant||(verify&&assistant.status!=='Review required')||(!verify&&assistant.status==='Review required'))return;
  const restoring=assistant.status==='Suspended', label=verify?'Verify identity':restoring?'Restore access':'Suspend assistant access';
  const description=verify?'Confirm the issuer and assistant identity. The assistant still needs a separate customer grant for each record.':restoring?'The identity can call bank tools again with a valid grant. Revoked or expired grants remain unavailable.':'Bank tools will deny this identity immediately, including requests backed by an active grant.';
  return {title:label,body:kv([['Assistant',ctx.esc(assistant.name)],['Registry entry',ctx.esc(assistant.reference)],['Effect',ctx.esc(description)]])+
   '<div class="actions page-section">'+ctx.btn(label,verify?'trust-apply-verify':restoring?'trust-restore':'trust-suspend',id,restoring||verify?'primary':'danger')+ctx.btn('Cancel','close-dialog')+'</div>'};
 }
 function setIdentity(id,ctx,target,required){
  if(profile(ctx.state,id)?.status!==required)return {close:true};
  const store=writeState(ctx.state);
  (store.identities??={})[id]={status:target,changedAt:new Date().toISOString()};
  if(id==='personal')ctx.state.trusted=target==='Verified';
  const action=target==='Suspended'?'Trust identity suspended':required==='Review required'?'Trust identity verified':'Trust identity restored';
  const detail=target==='Suspended'?'All requests from this identity are blocked.':required==='Review required'?'Issuer review recorded. Customer grants are still required.':'Access still requires an active grant.';
  record(ctx,id,action,detail);
  return {close:true,toast:action};
 }
 window.agentTrustRegistry={profile,profiles,isVerified,requests,scenarioRequests,scopedGrant,evaluate,assessment,history,grants,revokeGrant};
 window.trustActions={
  'trust-evaluate':decide,
  'trust-status-confirm':(id,ctx)=>confirmation(id,ctx),
  'trust-verify-confirm':(id,ctx)=>confirmation(id,ctx,true),
  'trust-suspend':(id,ctx)=>setIdentity(id,ctx,'Suspended','Verified'),
  'trust-restore':(id,ctx)=>setIdentity(id,ctx,'Verified','Suspended'),
  'trust-apply-verify':(id,ctx)=>setIdentity(id,ctx,'Verified','Review required')
 };
})();

(() => {
  'use strict';

  const registryRoute = 'governance/trust';
  const filters = [
    {id:'verified',label:'Verified',tone:'trust-green'},
    {id:'review',label:'Review required',tone:'trust-amber'},
    {id:'suspended',label:'Suspended',tone:'trust-red'}
  ];
  const profileIcons = {bank:'Landmark',personal:'ShieldCheck',merchant:'Store',partner:'Handshake'};
  const serviceRows = [
    ['Accounts','Account opening and application status','Verified identity and human KYC review','onboarding','Landmark'],
    ['Cards','Card status and servicing controls','Record-level read scope. Changes require bank confirmation.','card','WalletCards'],
    ['Support','Dispute and service case status','Customer-owned case and customer-safe response fields','payment','ContactRound'],
    ['Credit','Loan application and checklist','Permitted application data. The credit team manager decides.','loan','FileText'],
    ['Wealth','Portfolio and adviser review status','Customer consent and adviser handoff','wealth','ChartNoAxesCombined'],
    ['Insurance','Policy servicing and referrals','Customer consent and carrier review','insurance','Shield']
  ];
  const expiryFormat = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
  const timeFormat = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Kolkata'});
  const amountFormat = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});

  function route(params, changes={}) {
    const next = new URLSearchParams(params);
    for (const [key,value] of Object.entries(changes)) {
      if (value) next.set(key,value);
      else next.delete(key);
    }
    return registryRoute+(next.size?'?'+next.toString():'');
  }

  function dateText(value,formatter=expiryFormat) {
    if (!value) return 'Unavailable';
    const parsed = new Date(value);
    return Number.isNaN(parsed.valueOf()) ? String(value) : formatter.format(parsed);
  }

  function tone(value) {
    if (/^(verified|active|allowed|passed|pass|valid|checked|permit|ok)$/i.test(value)) return 'trust-green';
    if (/suspend|revok|expir|denied|block|fail/i.test(value)) return 'trust-red';
    if (/review|pending|required|hold/i.test(value)) return 'trust-amber';
    return '';
  }

  function chip(ctx,status) {
    return '<span class="trust-chip '+tone(status)+'">'+ctx.esc(status)+'</span>';
  }

  function namedSelect(ctx,label,parameter,choices,value) {
    return '<label class="trust-select"><span>'+ctx.esc(label)+'</span><select aria-label="'+ctx.esc(label)+'" data-query="'+parameter+'" data-route="'+registryRoute+'">'+choices.map(([id,text])=>
      '<option value="'+ctx.esc(id)+'"'+(id===value?' selected':'')+'>'+ctx.esc(text)+'</option>').join('')+'</select></label>';
  }

  function buttonLink(ctx,label,destination,iconName='') {
    return '<a class="btn" href="#'+ctx.esc(destination)+'">'+(iconName?ctx.icon(iconName):'')+ctx.esc(label)+'</a>';
  }

  function stats(ctx,profiles,filter) {
    return '<nav class="trust-stats" aria-label="Registry status">'+filters.map(({id,label,tone})=>{
      const selected = filter===id;
      const destination = route(ctx.params,{'trust-status':selected?'':id});
      return '<a class="trust-stat" href="#'+ctx.esc(destination)+'"'+(selected?' aria-current="true"':'')+'><span>'+ctx.esc(label)+'</span><strong class="'+tone+'">'+profiles.filter(p=>p.status===label).length+'</strong></a>';
    }).join('')+'</nav>';
  }

  function identityList(ctx,profiles,selected,filter) {
    const rows = profiles.map(profile=>{
      const active = selected?.id===profile.id;
      return '<li><a class="trust-identity-link" href="#'+ctx.esc(route(ctx.params,{assistant:profile.id,request:''}))+'"'+(active?' aria-current="true"':'')+'><span class="trust-identity-icon">'+ctx.icon(profileIcons[profile.id]||'UserRound')+'</span><span class="trust-identity-name"><b>'+ctx.esc(profile.name)+'</b><small>'+ctx.esc([profile.reference,profile.channels].filter(Boolean).join(' · '))+'</small></span>'+chip(ctx,profile.status)+ctx.icon('ChevronRight')+'</a></li>';
    });
    return '<section class="trust-card" aria-labelledby="trust-list-title"><header class="trust-card-head"><div><h2 id="trust-list-title">Registered assistants</h2><p>Identity and issuer are checked before access is evaluated.</p></div></header><div class="trust-list-filter">'+
      namedSelect(ctx,'Assistant status','trust-status',[['','All statuses'],...filters.map(f=>[f.id,f.label])],filter)+
      '</div>'+(rows.length?'<ul class="trust-identity-list">'+rows.join('')+'</ul>':'<p class="trust-empty">No assistants with this status.</p>')+'</section>';
  }

  function grantFacts(ctx,profile) {
    const grant = profile.grant;
    const esc = ctx.esc;
    const allowance = grant?.cap>0 ? amountFormat.format(grant.cap)+' per transaction' : 'No payment authority';
    const reference = grant?.id ? (grant.customer ? ctx.link(esc(grant.id),'governance/grants?grant='+encodeURIComponent(grant.id)) : esc(grant.id)) : 'No grant issued';
    const grantRows = grant ? [
      ['Purpose',esc(grant.purpose||'Unavailable')],['Permitted resource',esc(grant.resource||'Unavailable')],
      ['Permitted actions',esc(Array.isArray(grant.scope)?grant.scope.join(', '):grant.scope||'Unavailable')],
      ['Payment ceiling',esc(allowance)],['Expires',esc(grant.expires?dateText(grant.expires):grant.customer?'Unavailable':'At session end')],['Grant status',chip(ctx,grant.status||'Active')]
    ] : [];
    return '<dl class="trust-facts">'+[
      ['Registry entry',esc(profile.reference)],['Issuer',esc(profile.issuer)],['Channels',esc(profile.channels)],['Owner',esc(profile.owner)],
      [grant&&!grant.customer?'Bank session reference':'GrantEx reference',reference],...grantRows
    ].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
  }

  function evaluationReceipt(ctx,model,profile,request,receipt) {
    if (!receipt) return '';
    const checks = (receipt.checks||[]).map(check=>'<li>'+ctx.icon(tone(check.status)==='trust-red'?'CircleAlert':'ListChecks')+'<span><strong>'+ctx.esc(check.label)+'</strong>'+(check.status?' · '+ctx.esc(check.status):'')+(check.detail?'. '+ctx.esc(check.detail):'')+'</span></li>').join('');
    const current = model.evaluate(ctx.state,profile.id,request.id);
    const update = current?.status!==receipt.status||current?.reason!==receipt.reason ? '<p><strong>Access has changed. Evaluate again for the current decision.</strong></p>' : '';
    return '<section class="trust-evaluation '+tone(receipt.status)+'" aria-label="Last request decision" aria-live="polite" tabindex="-1"><header class="trust-evaluation-head"><strong>Last request decision</strong>'+chip(ctx,receipt.status)+'</header>'+update+'<p>'+ctx.esc(receipt.reason)+'</p>'+(checks?'<ul class="trust-checks">'+checks+'</ul>':'')+(receipt.at?'<small class="trust-decision-time">'+ctx.esc(dateText(receipt.at,timeFormat))+' IST</small>':'')+'</section>';
  }

  function inspector(ctx,model,profile) {
    if (!profile) return '';
    const options = profile.requestIds.map(id=>model.requests.find(request=>request.id===id)).filter(Boolean);
    const picked = ctx.params.get('request');
    const request = options.find(option=>option.id===picked)||options[0];
    const eligible = profile.status!=='Review required';
    const stateButton = eligible ? ctx.btn(profile.status==='Suspended'?'Restore assistant access':'Suspend assistant access','trust-status-confirm',profile.id) :
      ctx.btn('Review verification','trust-verify-confirm',profile.id);
    const evaluate = request ? ctx.btn(ctx.icon('ShieldCheck')+'Evaluate request','trust-evaluate',profile.id+'/'+request.id,'primary') : '';
    const select = request ? namedSelect(ctx,'Assistant request','request',options.map(o=>[o.id,o.label]),request.id) : '';
    const receipt = request ? model.assessment(ctx.state,profile.id,request.id) : undefined;
    return '<section id="trust-profile" class="trust-card trust-profile" tabindex="-1" aria-labelledby="trust-profile-title"><header class="trust-card-head"><div><h2 id="trust-profile-title">'+ctx.esc(profile.name)+'</h2><p>'+ctx.esc(profile.type)+'</p></div>'+chip(ctx,profile.status)+'</header>'+grantFacts(ctx,profile)+
      '<div class="trust-request">'+select+'<div class="trust-action-row">'+evaluate+stateButton+'</div></div>'+evaluationReceipt(ctx,model,profile,request,receipt)+'</section>';
  }

  function serviceConnectors(ctx) {
    return '<section class="trust-card" aria-labelledby="trust-services-title"><header class="trust-card-head"><div><h2 id="trust-services-title">Banking assistant &amp; service connectors</h2><p>Service journeys and the controls applied at the bank.</p></div>'+buttonLink(ctx,'Bank MCP tools','integrations/mcp','Cable')+'</header>'+
      '<div class="trust-connector-table" role="table" aria-label="Bank services and access controls"><div class="trust-service-head" role="row"><span role="columnheader">Bank service</span><span role="columnheader">Assistant journey</span><span role="columnheader">Controls</span></div>'+
      serviceRows.map(([title,journey,controls,scenario,iconName])=>'<div class="trust-service-row" role="row"><div role="cell"><a class="trust-service-link" href="#integrations/lab?scenario='+scenario+'">'+ctx.icon(iconName)+ctx.esc(title)+'</a></div><span role="cell">'+ctx.esc(journey)+'</span><span role="cell">'+ctx.esc(controls)+'</span></div>').join('')+'</div>'+
      '<details class="trust-risk"><summary>Identity and transaction risk</summary><ul class="trust-risk-list"><li><strong>Identity</strong>Verify the issuer and check for suspension.</li><li><strong>Access</strong>Match the request, owner, and record against an active grant.</li><li><strong>Transactions</strong>Check the payment ceiling and bank approval before release.</li></ul>'+buttonLink(ctx,'Open fraud, risk & incidents','governance/incidents','TriangleAlert')+'</details></section>';
  }

  function activity(ctx,items) {
    if (!items.length) return '';
    return '<section class="trust-card" aria-labelledby="trust-activity-title"><header class="trust-card-head"><h2 id="trust-activity-title">Recent assistant activity</h2>'+buttonLink(ctx,'Open audit trail','governance/audit','BookOpen')+'</header><ul class="trust-activity">'+items.slice(0,5).map(entry=>
      '<li><div><strong>'+ctx.esc(entry.action)+'</strong><p>'+ctx.esc(entry.detail)+'</p></div><small>'+ctx.esc(dateText(entry.at,timeFormat))+(entry.actor?' · '+ctx.esc(entry.actor):'')+'</small></li>').join('')+'</ul></section>';
  }

  window.trustRegistryView = ctx => {
    const model = window.agentTrustRegistry;
    const profiles = model.profiles(ctx.state);
    const group = filters.find(filter=>filter.id===ctx.params.get('trust-status'));
    const matches = group ? profiles.filter(profile=>profile.status===group.label) : profiles;
    const selected = matches.find(profile=>profile.id===ctx.params.get('assistant'))||matches.find(profile=>profile.id==='personal')||matches[0];
    return '<div class="trust-registry"><header class="trust-page-head"><div><h1>Agent Trust Registry</h1><p>Know Your Agent identity checks, delegated access, and request decisions.</p></div><div class="trust-head-links">'+buttonLink(ctx,'Customer grants','governance/grants','KeyRound')+buttonLink(ctx,'Audit trail','governance/audit','BookOpen')+'</div></header>'+
      stats(ctx,profiles,group?.id||'')+'<div class="trust-grid">'+identityList(ctx,matches,selected,group?.id||'')+inspector(ctx,model,selected)+'</div>'+serviceConnectors(ctx)+(selected?activity(ctx,model.history(ctx.state,selected.id)): '')+'</div>';
  };

  if (typeof document !== 'undefined') {
    let jumpToProfile = false;
    function focusProfile() {
      const profile = document.getElementById('trust-profile');
      if (!profile) return;
      profile.focus({preventScroll:true});
      profile.scrollIntoView({block:'start'});
    }
    document.addEventListener('click',event=>{
      if (event.target.closest('[data-act="trust-evaluate"]')) window.requestAnimationFrame(()=>{
        const receipt = document.querySelector('.trust-evaluation');
        receipt?.focus({preventScroll:true});
        receipt?.scrollIntoView({block:'nearest'});
      });
      const anchor = event.target.closest('.trust-identity-link');
      if (!anchor || !window.matchMedia('(max-width:767px)').matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (anchor.hash===window.location.hash) {
        event.preventDefault();
        focusProfile();
      } else jumpToProfile = true;
    });
    window.addEventListener('hashchange',()=>{
      if (!jumpToProfile) return;
      jumpToProfile = false;
      window.requestAnimationFrame(focusProfile);
    });
  }
})();

/* Enhance the existing workspace markup for phone layouts. */
(() => {
  'use strict';

  const mobile = matchMedia('(max-width: 767px)');
  const recordsWorkspaces = new Set(['overview','cases', 'case', 'runs', 'run', 'marketplace', 'agent', 'integrations', 'connector', 'governance', 'infra']);
  const expandedFilters = new Set();
  let categoriesExpanded = false;

  function disclosure(label, expanded, target, visualDetail, onToggle) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'mobile-workspace-disclosure';
    control.setAttribute('aria-expanded', String(expanded));
    control.setAttribute('aria-controls', target.id);
    control.innerHTML = icon('SlidersHorizontal') + '<span>' + esc(label) + '</span>' +
      (visualDetail ? '<small>' + esc(visualDetail) + '</small>' : '') + icon('ChevronDown');
    target.classList.toggle('mobile-workspace-collapsed', !expanded);
    control.addEventListener('click', () => {
      const next = control.getAttribute('aria-expanded') === 'false';
      control.setAttribute('aria-expanded', String(next));
      target.classList.toggle('mobile-workspace-collapsed', !next);
      onToggle(next);
    });
    return control;
  }

  function recordCards(root) {
    for (const table of root.querySelectorAll('.table-wrap > table')) {
      const columns = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
      if (columns.length < 3 || !table.tBodies.length) continue;
      table.parentElement.classList.add('mobile-record-wrap');
      table.classList.add('mobile-record-table');
      table.setAttribute('role', 'table');
      for (const group of [table.tHead, ...table.tBodies]) group.setAttribute('role', 'rowgroup');
      for (const heading of table.querySelectorAll('thead th')) heading.setAttribute('role', 'columnheader');
      for (const row of table.rows) row.setAttribute('role', 'row');
      for (const row of table.querySelectorAll('tbody tr')) {
        for (const [index, cell] of [...row.cells].entries()) {
          cell.setAttribute('role', 'cell');
          const column = columns[index];
          cell.dataset.label = column || '';
          if (index === 0) cell.classList.add('mobile-record-title');
          if (index > 0 && (!column || (column === 'Action' && cell.querySelector('a, button')))) cell.classList.add('mobile-record-action');
          if (!column) continue;
          const label = document.createElement('span');
          label.className = 'mobile-record-label';
          label.setAttribute('aria-hidden', 'true');
          label.textContent = column;
          cell.prepend(label);
        }
      }
    }
  }

  function queueControls(root, workspace) {
    const panel = root.querySelector('#case-queue, #run-ledger');
    const filters = panel?.querySelector('.ops-filter-main');
    if (!filters) return;
    const advanced = document.createElement('div');
    advanced.id = 'mobile-advanced-filters';
    advanced.className = 'mobile-advanced-filters';
    const advancedFields = [...filters.querySelectorAll('.ops-field:not(.ops-search)')];
    const chosen = advancedFields.filter(field => field.querySelector('select').value).length;
    advanced.append(...advancedFields);
    const toggle = disclosure('Filters', expandedFilters.has(workspace), advanced,
      chosen ? String(chosen) : '', open => {
        if (open) expandedFilters.add(workspace);
        else expandedFilters.delete(workspace);
      });
    filters.append(toggle, advanced);

    const actions = root.querySelector('.ops-intro .ops-actions');
    if (!actions) return;
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.className = 'btn mobile-queue-jump';
    jump.innerHTML = icon('ChevronDown') + (workspace === 'cases' ? 'Go to case queue' : 'Go to execution ledger');
    jump.setAttribute('aria-controls', panel.id);
    jump.addEventListener('click', () => {
      panel.tabIndex = -1;
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    });
    actions.prepend(jump);
  }

  function catalogueCategories(root) {
    const nav = root.querySelector('.mr-categories');
    if (!nav) return;
    nav.id = 'mobile-catalogue-categories';
    const active = nav.querySelector('[aria-current="page"] > span')?.textContent.trim() || 'All banking functions';
    const control = disclosure('Banking functions', categoriesExpanded, nav,
      active, open => { categoriesExpanded = open; });
    control.classList.add('mobile-catalogue-disclosure');
    nav.before(control);
    nav.addEventListener('click', event => {
      if (mobile.matches && event.target.closest('.mr-category')) categoriesExpanded = false;
    });
  }

  function showSelectedTab(root) {
    if (!mobile.matches) return;
    for (const strip of root.querySelectorAll('.ops-queue-tabs, .pv-tabs, .aop-tabs, .ops-workspace .tabs, .mr-workspace .tabs')) {
      const selected = strip.querySelector('[aria-current="page"], .pv-tab-active');
      if (!selected || strip.scrollWidth <= strip.clientWidth) continue;
      const bounds = strip.getBoundingClientRect();
      const current = selected.getBoundingClientRect();
      if (current.right > bounds.right || current.left < bounds.left) {
        strip.scrollLeft += current.left - bounds.left - 12;
      }
    }
  }

  window.enhanceMobileWorkspaces = (root, workspace = root?.dataset.workspace || location.hash.slice(1).split(/[/?]/)[0]) => {
    if (!root) return;
    root.classList.toggle('mobile-structured-records', recordsWorkspaces.has(workspace));
    recordCards(root);
    if (workspace === 'cases' || workspace === 'runs') queueControls(root, workspace);
    if (workspace === 'marketplace') catalogueCategories(root);
    showSelectedTab(root);
  };
})();



/* Agent builder workspace */
(() => {
  'use strict';

  const root = 'agent-builder';
  const stages = [
    ['', 'Configure', 'SlidersHorizontal'],
    ['validate', 'Validate', 'FlaskConical'],
    ['review', 'Review', 'ClipboardCheck']
  ];
  const resourceTypes = [
    ['tools', 'Tools', 'Blocks'],
    ['connectors', 'Connectors', 'Cable'],
    ['datasets', 'Datasets', 'Database']
  ];
  const triggers = [
    ['manual', 'On demand'],
    ['case-opened', 'When a case opens'],
    ['case-updated', 'When a case status changes']
  ];
  const toolSpecs = {
    'case-status': {mode:'Read', requires:['c14']},
    'complaint-draft': {mode:'Draft', requires:['c02']},
    'application-status': {mode:'Read', requires:['c05']},
    'card-settings': {mode:'Read', requires:['c04']}
  };
  const tools = [
    {id:'case-evidence', name:'Read case evidence', description:'Look up the case, its owner, status and supporting record.', mode:'Read', requires:['c02']},
    {id:'settlement-check', name:'Check settlement records', description:'Inspect processor and ledger references for a settlement exception.', mode:'Read', requires:['c13','c11']},
    {id:'review-brief', name:'Prepare a review brief', description:'Assemble findings, evidence references and the next step for a reviewer.', mode:'Draft', requires:[]},
    {id:'identity-record', name:'Read identity verification evidence', description:'Inspect verified attributes and source-document references.', mode:'Read', requires:['c07']},
    {id:'servicing-record', name:'Read loan servicing and contact permissions', description:'Inspect loan status, collections restrictions and customer consent.', mode:'Read', requires:['c06','c28']},
    {id:'outreach-draft', name:'Draft a collections follow-up', description:'Prepare a servicing note for an authorised collections reviewer.', mode:'Draft', requires:['c06','c28']},
    {id:'settlement-write', name:'Post settlement adjustment', description:'Prepare a posting request for bank approval.', mode:'Write', requires:['c11','c13'], role:'Settlement Operations approver'},
    {id:'card-limit-write', name:'Update card limit', description:'Prepare a card-control change for bank approval.', mode:'Write', requires:['c04'], role:'Card Servicing approver'},
    ...window.bankToolCatalogue.filter(tool => Object.hasOwn(toolSpecs, tool.id))
      .map(tool => ({...tool, ...toolSpecs[tool.id]}))
  ];
  const datasets = [
    {id:'case-records', name:'Case and evidence records', description:'Case references, owners, status and evidence summaries by bank function.', href:'cases/all', source:'Cases & Approvals'},
    {id:'execution-records', name:'Agent execution records', description:'Attempt identifiers, outcomes, connector context and linked cases.', href:'runs/all', source:'Agent Runs'},
    {id:'system-records', name:'Bank system inventory', description:'Connector ownership, health and permitted read scope.', href:'integrations/systems', source:'Bank Integrations'},
    {id:'collections-example', name:'Collections validation record', description:'Use the payment-before-outreach record in the collections agent profile.', href:'agent/a14', source:'Professional Agents'}
  ];

  const toolGroups = [['Read','Read'], ['Draft','Draft'], ['Write','Write with approval']];
  const templates = [
    {id:'settlement', name:'Settlement exception reviewer', team:'partners', record:'FBC-1042',
      tools:['case-evidence','settlement-check','review-brief'],
      objective:'Match the processor batch to the bank ledger. Summarise any difference and tell Settlement Operations which posting evidence to verify.'},
    {id:'kyc', name:'KYC refresh reviewer', team:'customer', record:'FBC-1044',
      tools:['case-evidence','identity-record','review-brief'],
      objective:'Compare the verified identity attributes with the application, identify missing evidence and prepare an onboarding review brief.'},
    {id:'dispute', name:'Dispute review', team:'partners', record:'FBC-1043',
      tools:['case-evidence','case-status','review-brief'],
      objective:'Compare card events and bank posting status. Draft the remaining evidence checks for the card disputes reviewer.'},
    {id:'collections', name:'Collections outreach', team:'lending', agent:'a14',
      tools:['case-evidence','servicing-record','outreach-draft'],
      objective:'Check recent payments, disputes, hardship and contact permission. Draft the next permitted step for Collections Operations.'}
  ];
  const inr = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:2});
  const submissionOwner = entry => entry.validation?.recordOwner || ((branch(entry.team)?.short || 'Bank function') + ' lead');
  const selectedWrites = entry => entry.tools.map(toolById).filter(tool => tool?.mode === 'Write');
  const writePolicy = (entry, tool) => entry.writePolicies?.[tool.id] || {};
  const writePolicyReady = (entry, tool) => {
    const {role, limit} = writePolicy(entry, tool);
    return role === tool.role && Number.isFinite(Number(limit)) && Number(limit) > 0 && Number(limit) <= 1000000000;
  };

  let resourceType = 'tools';
  let resourceQuery = '';

  function store() {
    return state.agentBuilder ||= {drafts:[], activeId:'', sequence:0};
  }

  function createDraft() {
    const records = store();
    const entry = {
      id:'AGB-' + (1001 + records.sequence++),
      name:'', objective:'', team:'', trigger:'manual', model:'balanced',
      tools:[], connectors:[], dataset:'', recordId:'', writePolicies:{},
      savedAt:null, validation:null, submittedAt:null
    };
    records.drafts.unshift(entry);
    records.activeId = entry.id;
    return entry;
  }

  function currentDraft() {
    const records = store();
    return records.drafts.find(entry => entry.id === records.activeId) || createDraft();
  }

  const toolById = id => tools.find(tool => tool.id === id);
  const datasetById = id => datasets.find(dataset => dataset.id === id);
  const draftName = entry => entry.name.trim() || 'Untitled agent';
  const triggerName = entry => triggers.find(([id]) => id === entry.trigger)?.[1] || triggers[0][1];
  const modelName = entry => window.aiOpsData.models.find(model => model.id === entry.model)?.name || 'Balanced model';
  const teamName = entry => branch(entry.team)?.short || 'Assign a bank function';

  function requiredConnectors(entry) {
    const ids = entry.tools.flatMap(id => toolById(id)?.requires || []);
    return [...new Set(ids)].filter(id => !entry.connectors.includes(id));
  }

  function testRecords(entry) {
    if (entry.dataset === 'case-records') {
      const available = allCases().filter(item => item.branch === entry.team);
      const primary = available.find(item => item.id === entry.recordId);
      const rest = available.filter(item => item.id !== primary?.id);
      return [...(primary ? [primary] : []), ...rest.filter(item => item.featured), ...rest.filter(item => !item.featured)]
        .slice(0, 30).map(item => ({
          id:item.id, name:item.name, detail:item.originalSummary || item.summary,
          status:item.status, owner:item.owner, href:'case/' + item.id
        }));
    }
    if (entry.dataset === 'collections-example' && entry.team === 'lending') {
      const workflow = agent('a14');
      if (!workflow) return [];
      return [{id:'COL-VAL-101', name:'Payment before scheduled outreach', detail:workflow.example,
        status:'Payment recorded', owner:'Collections supervisor', href:'agent/a14', sourceLabel:'Open source agent profile',
        next:'Suppress the scheduled reminder and document the ledger check'}];
    }
    if (entry.dataset === 'execution-records') {
      return allRuns().filter(item => agent(item.agent)?.branch === entry.team).slice(0, 30).map(item => ({
        id:item.id, name:agent(item.agent)?.name || item.id,
        detail:(connector(item.connector)?.name || 'Bank system') + ' · ' + item.model + ' · Attempt ' + item.attempt,
        status:item.status, owner:branch(entry.team)?.short, href:'run/' + item.id
      }));
    }
    if (entry.dataset === 'system-records') {
      return connectors.map(item => ({
        id:item.id, name:item.name, detail:item.read, status:item.health, owner:item.owner,
        href:'connector/' + item.id
      }));
    }
    return [];
  }

  function checklist(entry, missing = requiredConnectors(entry)) {
    return [
      ['Agent definition', Boolean(entry.name.trim() && entry.objective.trim()), 'Add an agent name and instructions.'],
      ['Owning bank function', Boolean(branch(entry.team)), 'Assign a bank function.'],
      ['Tool selection', entry.tools.length > 0, 'Select at least one tool.'],
      ['Required connectors', entry.tools.length > 0 && missing.length === 0,
        missing.length ? 'Connect ' + missing.map(id => connector(id).name).join(', ') + '.' : ''],
      ['Validation record', Boolean(datasetById(entry.dataset) && testRecords(entry).length), 'Select a dataset with records for this function.'],
      ...selectedWrites(entry).map(tool => [tool.name + ' approval', writePolicyReady(entry, tool),
        'Choose an approval role and a positive rupee limit for ' + tool.name.toLowerCase() + '.'])
    ];
  }

  function clearValidation(entry) {
    entry.validation = null;
  }

  function recordTime(value) {
    return new Intl.DateTimeFormat('en-IN', {day:'numeric', month:'short', hour:'2-digit',
      minute:'2-digit', hour12:false, timeZone:'Asia/Kolkata'}).format(new Date(value)) + ' IST';
  }

  function statusTag(entry) {
    return entry.submittedAt ? badge('In review', 'warn') : entry.validation ? badge('Validated', 'good') : badge('Draft', 'gray');
  }

  function mayContinue(entry, view) {
    return Boolean(entry.submittedAt || (checklist(entry).every(([, ready]) => ready) &&
      (view !== 'validate' || entry.validation?.actual)));
  }

  function stageBar(entry, view) {
    return '<nav class="ab-stages" id="ab-stages" aria-label="Agent builder stages">' +
      stages.map(([id, label, ico]) => {
        const inner = icon(ico) + '<span>' + label + '</span>';
        const current = view === id ? ' aria-current="page"' : '';
        if (id && view !== id && !mayContinue(entry, id === 'review' ? 'validate' : '')) {
          return '<span class="ab-stage-unavailable" aria-disabled="true">' + inner + '</span>';
        }
        return '<a href="#' + root + (id ? '/' + id : '') + '"' + current + '>' + inner + '</a>';
      }).join('') + '</nav>';
  }

  function setupHints(entry) {
    return '<p class="ab-field-feedback" id="ab-setup-feedback" aria-live="polite">' +
      (entry.name.trim() && branch(entry.team) && entry.objective.trim() ?
        'Agent definition complete.' : 'Enter a name, choose a bank function and add instructions.') + '</p>';
  }

  function optionField(entry, field, label, choices) {
    const id = 'ab-field-' + field;
    return '<div class="ab-field"><label for="' + id + '">' + label + '</label>' +
      '<select id="' + id + '" data-ab-field="' + field + '">' + opt(choices, entry[field]) + '</select></div>';
  }

  function setupPanel(entry) {
    const models = window.aiOpsData.models.map(model => [model.id, model.name]);
    const functions = [['', 'Select a function'], ...branches.map(item => [item.id, item.short])];
    return '<section class="ab-panel" aria-labelledby="ab-setup-title">' +
      '<div class="ab-panel-head"><div><h2 id="ab-setup-title" tabindex="-1">Agent definition</h2>' +
      '<p>Give the agent a job and an accountable bank function.</p></div>' +
      '</div>' + (!entry.submittedAt ? '<div class="ab-template-picker"><strong>Start with a template</strong><div>' +
        templates.map(template => btn(esc(template.name), 'ab-template', template.id, 'ab-secondary')).join('') +
        '</div></div>' : '') +
      '<fieldset class="ab-form"' + (entry.submittedAt ? ' disabled' : '') + '>' +
      '<div class="ab-two"><div class="ab-field"><label for="ab-field-name">Agent name</label>' +
      '<input id="ab-field-name" type="text" data-ab-field="name" required aria-describedby="ab-setup-feedback" maxlength="90" value="' +
      esc(entry.name) + '" placeholder="e.g. Settlement exception reviewer"></div>' +
      optionField(entry, 'team', 'Owning bank function', functions) + '</div>' +
      '<div class="ab-field"><label for="ab-field-objective">Instructions</label>' +
      '<textarea id="ab-field-objective" data-ab-field="objective" required aria-describedby="ab-setup-feedback" maxlength="1400" rows="3" ' +
      'placeholder="Describe what the agent should check and what it should return.">' + esc(entry.objective) + '</textarea></div>' +
      '<div class="ab-two">' + optionField(entry, 'trigger', 'Trigger', triggers) +
      optionField(entry, 'model', 'Model route', models) + '</div>' + setupHints(entry) + '</fieldset></section>';
  }

  function selectedResources(entry, type) {
    if (type === 'datasets') return entry.dataset ? [entry.dataset] : [];
    return entry[type];
  }

  function catalogue(type) {
    if (type === 'connectors') return connectors;
    if (type === 'datasets') return datasets;
    return tools;
  }

  function resourceRows(entry) {
    const query = resourceQuery.trim().toLowerCase();
    const picked = selectedResources(entry, resourceType);
    const [, , resourceIcon] = resourceTypes.find(([id]) => id === resourceType);
    const rows = catalogue(resourceType).filter(item => {
      const details = [item.name, item.description, item.owner, item.health, item.mode, item.source];
      return !query || details.join(' ').toLowerCase().includes(query);
    });
    if (!rows.length) return '<p class="ab-empty">No resources match your search.</p>';
    const renderRow = item => {
      const checked = picked.includes(item.id);
      const health = resourceType === 'connectors' ? badge(item.health) : '';
      const mode = resourceType === 'tools' ? '<span class="ab-resource-mode">' + esc(item.mode) + '</span>' : '';
      const description = resourceType === 'connectors' ? item.owner : item.description;
      return '<button type="button" class="ab-resource" data-act="ab-resource" data-arg="' +
        esc(resourceType + '/' + item.id) + '" aria-pressed="' + checked + '"' +
        (entry.submittedAt ? ' disabled' : '') + '><span class="ab-resource-icon">' +
        icon(resourceIcon) + '</span><span class="ab-resource-copy"><strong>' + esc(item.name) +
        '</strong><small>' + esc(description) + '</small></span><span class="ab-resource-end">' + health + mode +
        '<span class="ab-check" aria-hidden="true">' + (checked ? icon('CircleCheck') : '') +
        '</span></span></button>';
    };
    if (resourceType !== 'tools') return rows.map(renderRow).join('');
    return toolGroups.map(([mode, heading]) => {
      const members = rows.filter(item => item.mode === mode);
      return members.length ? '<section class="ab-resource-group" aria-label="' + heading +
        '"><h3>' + heading + '</h3>' + members.map(renderRow).join('') + '</section>' : '';
    }).join('');
  }

  function approvalPanel(entry) {
    const items = selectedWrites(entry);
    if (!items.length) return '';
    return '<section class="ab-panel ab-approval-panel" aria-labelledby="ab-approval-title">' +
      '<div class="ab-panel-head"><div><h2 id="ab-approval-title">Write approval</h2>' +
      '<p>Assign an approver and a per-action ceiling for each write tool.</p></div></div>' +
      items.map(tool => {
        const id = 'ab-policy-' + tool.id;
        const {role,limit} = writePolicy(entry,tool);
        const disabled = entry.submittedAt ? ' disabled' : '';
        return '<fieldset class="ab-policy" aria-describedby="' + id + '-hint"' + disabled + '><legend>' + esc(tool.name) +
          '</legend><div class="ab-two"><div class="ab-field"><label for="' + id + '-role">Bank approver role</label>' +
          '<select id="' + id + '-role" data-ab-policy="' + tool.id + '" data-ab-policy-key="role" required>' +
          opt([['','Select an approver'],[tool.role,tool.role]],role || '') + '</select></div>' +
          '<div class="ab-field"><label for="' + id + '-limit">Per-action limit (₹)</label><input id="' + id + '-limit" ' +
          'data-ab-policy="' + tool.id + '" data-ab-policy-key="limit" type="number" inputmode="decimal" ' +
          'min="0.01" max="1000000000" step="0.01" required value="' + esc(limit || '') + '"></div></div>' +
          policyHint(entry,tool) + '</fieldset>';
      }).join('') + '</section>';
  }

  function policyHint(entry, tool) {
    return '<p class="ab-field-feedback" aria-live="polite" id="ab-policy-' + tool.id + '-hint">' +
      (writePolicyReady(entry, tool) ? 'Approval controls complete.' : 'Select the approver and enter a positive rupee limit.') + '</p>';
  }

  function resourcesPanel(entry) {
    const label = resourceTypes.find(([id]) => id === resourceType)[1];
    return '<section class="ab-panel ab-resources" aria-labelledby="ab-resources-title">' +
      '<div class="ab-panel-head"><div><h2 id="ab-resources-title">Resources</h2>' +
      '<p>Choose the actions, source systems and dataset this agent can use.</p></div></div>' +
      '<div class="ab-resource-types" role="group" aria-label="Resource type">' +
      resourceTypes.map(([id, name, ico]) => '<button type="button" data-act="ab-resource-type" data-arg="' + id +
        '" aria-pressed="' + (id === resourceType) + '">' + icon(ico) + '<span>' + name + '</span><span class="ab-count">' +
        selectedResources(entry,id).length + '</span></button>').join('') + '</div>' +
      '<label class="ab-search">' + icon('Search') + '<input type="search" data-ab-query value="' +
      esc(resourceQuery) + '" aria-label="Search ' + label.toLowerCase() + '" placeholder="Search ' + label.toLowerCase() + '"></label>' +
      '<div class="ab-resource-list" id="ab-resource-list" role="group" aria-label="' + label + ' catalogue">' +
      resourceRows(entry) + '</div></section>';
  }

  function flowNode(ico, title, summary, tone = '') {
    return '<li class="' + tone + '"><span class="ab-node-icon">' + icon(ico) +
      '</span><div><strong>' + esc(title) + '</strong><p>' + esc(summary) + '</p></div></li>';
  }

  function nextControls(entry, view) {
    if (view === 'review') return '';
    const title = view === 'validate' ? 'Continue to review ' : 'Continue to validation ';
    if (!mayContinue(entry, view)) return '<button type="button" class="btn primary ab-next" disabled>' +
      title + icon('ArrowRight') + '</button>';
    return actionLink(title + icon('ArrowRight'), root + (view === 'validate' ? '/review' : '/validate'), 'primary ab-next');
  }

  function workflowBody(entry, view) {
    const selected = entry.tools.map(toolById).filter(Boolean);
    const sources = entry.connectors.map(connector).filter(Boolean);
    const dataset = datasetById(entry.dataset);
    const missing = requiredConnectors(entry);
    const checks = checklist(entry, missing);
    const name = entry.name.trim();
    const toolLine = selected.length ? selected.map(tool => tool.name).join(' · ') : 'Select the actions the agent can perform';
    const connectorLine = sources.length ? sources.length + ' selected · ' + sources.filter(item => item.health === 'Healthy').length +
      ' marked healthy' : 'Select the tools’ source systems';
    const sourceLine = dataset ? dataset.name : 'Choose a dataset for validation';
    return '<div class="ab-preview-head"><span class="ab-preview-mark">' + icon('Workflow') +
      '</span><div><h2>Workflow preview</h2><p>' + esc(name || 'Your configuration appears here') + '</p></div></div>' +
      '<ol class="ab-flow" aria-label="Agent workflow">' +
      flowNode('Zap', 'Trigger', triggerName(entry), 'ab-flow-start') +
      flowNode('Blocks', 'Tools', toolLine) +
      flowNode('Cable', 'Source connectors', connectorLine) +
      flowNode('Database', 'Dataset', sourceLine) +
      flowNode('ClipboardCheck', 'Review handoff', 'Route the validation receipt to ' +
        (branch(entry.team) ? teamName(entry) : 'the owning bank function'), entry.submittedAt ? 'ab-flow-finish' : '') +
      '</ol>' +
      (missing.length ? '<div class="ab-dependencies"><strong>Required connectors</strong><p>' +
        esc(missing.map(id => connector(id).name).join(' · ')) + '</p>' +
        (!entry.submittedAt ? btn('Add required connectors', 'ab-add-connectors', '', 'ab-secondary') : '') +
        '</div>' : '') +
      '<div class="ab-readiness"><h3>Validation checklist</h3><ul>' +
      checks.map(([label, ready, hint]) => '<li class="' + (ready ? 'ab-ready' : '') + '">' +
        icon(ready ? 'CircleCheck' : 'CircleHelp') + '<div><span>' + esc(label) + '</span>' +
        (!ready && hint ? '<small>' + esc(hint) + '</small>' : '') + '</div></li>').join('') +
      '</ul></div>' + nextControls(entry, view);
  }

  function workflowPreview(entry, view) {
    return '<aside class="ab-preview" id="ab-preview" aria-label="Workflow preview">' + workflowBody(entry, view) + '</aside>';
  }

  function validationReceipt(receipt) {
    return '<section class="ab-panel ab-receipt" aria-labelledby="ab-receipt-title"><div class="ab-panel-head">' +
      '<div><h2 id="ab-receipt-title">Validation receipt</h2><p>' + esc(recordTime(receipt.at)) + '</p></div>' +
      badge(receipt.connectionNotes.length ? 'Connection review' : 'Passed', receipt.connectionNotes.length ? 'warn' : 'good') +
      '</div><ul class="ab-receipt-checks">' +
      receipt.checks.map(([label, value]) => '<li>' + icon('CircleCheck') + '<div><strong>' + esc(label) +
        '</strong><small>' + esc(value) + '</small></div></li>').join('') + '</ul>' +
      (receipt.connectionNotes.length ? '<div class="ab-notice">' + icon('TriangleAlert') + '<p>' +
        esc(receipt.connectionNotes.join(' · ')) + '</p></div>' : '') +
      '<dl class="ab-facts"><div><dt>Record</dt><dd>' + link(esc(receipt.recordId + ' · ' + receipt.recordName), receipt.recordHref) +
      '</dd></div><div><dt>Record status</dt><dd>' + esc(receipt.recordStatus) + '</dd></div></dl>' +
      (receipt.actual ? '<div class="ab-comparison"><section><h3>Expected outcome</h3><ul>' +
        receipt.expected.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul></section>' +
        '<section><h3>Actual draft output</h3><ul>' +
        receipt.actual.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul></section></div>' :
        '<p class="ab-record-detail">' + esc(receipt.recordDetail) + '</p>') + '</section>';
  }

  function validationOutput(entry, record, selected) {
    const expected = ['Read the selected record within the configured source scope.'];
    const actual = [record.id + ' · ' + record.name + ' · ' + record.status + '.'];
    if (record.detail) actual.push(record.detail);
    if (record.owner) actual.push('Recorded owner ' + record.owner + '.');
    for (const tool of selected) {
      if (tool.mode === 'Draft') {
        expected.push(tool.name + ' with the evidence and next step for review.');
        const sourceCase = entry.dataset === 'case-records' ? allCases().find(item => item.id === record.id) : null;
        const run = sourceCase && allRuns().find(item => item.caseId === sourceCase.id);
        const next = record.next || (sourceCase ? caseHoldingPoint(sourceCase, run).action : 'Inspect source record');
        actual.push(tool.name + ' for ' + (record.owner || teamName(entry)) + '. Reviewer action is to ' + next.toLowerCase() + '.');
      }
      if (tool.mode === 'Write') {
        const policy = writePolicy(entry,tool);
        expected.push(tool.name + ' requires ' + policy.role + ' and stays within ' + inr.format(Number(policy.limit)) + ' per action.');
        const difference = tool.id === 'settlement-write' && record.id === 'FBC-1042' ?
          Number(record.detail.match(/₹([\d,]+(?:\.\d+)?)/)?.[1].replaceAll(',', '')) : NaN;
        actual.push(Number.isFinite(difference) ?
          inr.format(difference) + ' settlement variance recorded. ' + (difference > Number(policy.limit) ?
            'Above the approved ceiling. Request blocked.' : 'Within the configured ceiling. Bank reviewer must verify the adjustment amount.') :
          'The selected record gives no verified amount for ' + tool.name.toLowerCase() + '. Request blocked.');
      }
    }
    return {expected, actual: [...actual, 'Validation read the record and saved a receipt. Bank systems received no write request.']};
  }

  function validationPage(entry) {
    const dataset = datasetById(entry.dataset);
    const rows = testRecords(entry);
    const picked = rows.find(item => item.id === entry.recordId) || rows[0];
    const missing = checklist(entry).filter(([, good, hint]) => !good && hint).map(([, , hint]) => hint);
    return '<div class="ab-editor"><section class="ab-panel" aria-labelledby="ab-validation-title"><div class="ab-panel-head">' +
      '<div><h2 id="ab-validation-title" tabindex="-1">Validate against a record</h2><p>Check configuration, source dependencies and the selected record.</p></div>' +
      '</div>' + (missing.length ? '<div class="ab-notice">' + icon('TriangleAlert') + '<div><strong>Finish configuration</strong><ul>' +
        missing.map(hint => '<li>' + esc(hint) + '</li>').join('') + '</ul></div></div>' : '') +
      (picked ? '<div class="ab-field ab-record-picker"><label for="ab-validation-record">Validation record</label>' +
        '<select id="ab-validation-record" data-ab-record' +
        (entry.submittedAt ? ' disabled' : '') + '>' + opt(rows.map(item => [item.id, item.id + ' · ' + item.name]), picked.id) +
        '</select></div><div class="ab-record-meta"><span>' + esc(dataset.name) + '</span>' +
        link((picked.sourceLabel || 'Open source record') + ' ' + icon('ArrowRight'), picked.href) + '</div>' : '') +
      '<div class="ab-actions">' + (missing.length ? actionLink('Back to configuration', root, 'ab-secondary') : '') +
      '<button type="button" class="btn primary" data-act="ab-validate"' +
      (missing.length || entry.submittedAt ? ' disabled' : '') + '>' + icon('FlaskConical') + ' Run validation</button></div></section>' +
      (entry.validation ? validationReceipt(entry.validation) : '') + '</div>';
  }

  function reviewPage(entry) {
    const selected = entry.tools.map(toolById).filter(Boolean);
    const linked = entry.connectors.map(connector).filter(Boolean);
    const evidence = datasetById(entry.dataset);
    const canSubmit = Boolean(entry.validation?.actual && checklist(entry).every(([, ready]) => ready));
    return '<div class="ab-editor"><section class="ab-panel" aria-labelledby="ab-review-title"><div class="ab-panel-head">' +
      '<div><h2 id="ab-review-title" tabindex="-1">Review package</h2><p>Send the configuration and validation receipt to the owning bank function.</p></div></div>' +
      (entry.submittedAt ? '<div class="ab-notice ab-notice-good" role="status">' + icon('CircleCheck') +
        '<p>Submitted to ' + esc(entry.reviewOwner || submissionOwner(entry)) + ' · ' + esc(entry.id) +
          ' · ' + esc(recordTime(entry.submittedAt)) + '</p></div>' : '') +
      '<dl class="ab-facts"><div><dt>Agent</dt><dd>' + esc(draftName(entry)) + '</dd></div><div><dt>Owner</dt><dd>' +
      esc(entry.reviewOwner || submissionOwner(entry)) + '</dd></div><div><dt>Owning function</dt><dd>' +
      esc(teamName(entry)) + '</dd></div><div><dt>Trigger</dt><dd>' + esc(triggerName(entry)) +
      '</dd></div><div><dt>Model route</dt><dd>' + esc(modelName(entry)) + '</dd></div>' +
      '<div><dt>Tools</dt><dd>' + esc(selected.map(tool => tool.name + ' (' + tool.mode.toLowerCase() + ')').join(', ') || 'Choose tools') +
      '</dd></div><div><dt>Connectors</dt><dd>' + esc(linked.map(item => item.name).join(', ') || 'No connectors selected') +
      '</dd></div><div><dt>Dataset</dt><dd>' + (evidence ? link(esc(evidence.name), evidence.href) : 'Choose a dataset') +
      '</dd></div><div><dt>Bank action</dt><dd>Agent outputs go to a bank reviewer for a decision.</dd></div></dl>' +
      (entry.objective.trim() ? '<p class="ab-record-detail">' + esc(entry.objective) + '</p>' : '') +
      '<div class="ab-actions">' + (entry.submittedAt ? btn('Return to draft', 'ab-reopen', '', 'ab-secondary') :
        (canSubmit ? btn('Submit for review', 'ab-submit', '', 'primary') : actionLink('Validate configuration', root + (mayContinue(entry, '') ? '/validate' : ''), 'primary'))) +
      (entry.submittedAt ? link('Open audit trail ' + icon('ArrowRight'), 'governance/audit') : '') +
      '</div></section>' + (entry.validation ? validationReceipt(entry.validation) : '') + '</div>';
  }

  function draftLibrary() {
    const records = store().drafts.filter(entry => entry.savedAt || entry.name.trim());
    return '<section class="ab-panel ab-library" aria-labelledby="ab-library-title"><div class="ab-panel-head"><div><h2 id="ab-library-title">Agent drafts</h2>' +
      '<p>Resume a configuration or open its review package.</p></div>' + btn(icon('Blocks') + ' New agent', 'ab-new', '', 'primary') + '</div>' +
      (records.length ? '<div class="ab-library-list">' + records.map(entry => '<article><div><strong>' + esc(draftName(entry)) +
        '</strong><small>' + esc(teamName(entry)) + (entry.savedAt ? ' · Saved ' + esc(recordTime(entry.savedAt)) : '') +
        '</small></div>' + statusTag(entry) + btn('Open', 'ab-open', entry.id, 'ab-secondary') + '</article>').join('') + '</div>' :
        '<div class="ab-empty"><p>Your saved configurations will appear here.</p>' +
        actionLink('Open the builder', root, 'ab-secondary') + '</div>') + '</section>';
  }

  function renderBuilder() {
    const view = ['validate','review','drafts'].includes(sub) ? sub : '';
    const entry = view === 'drafts' ? null : currentDraft();
    const title = '<header class="ab-header"><div><h1>Create Your Own Agents</h1>' +
      '<p>Configure a banking agent, choose its resources and validate it before requesting review.</p></div><div class="ab-header-actions">' +
      (entry ? statusTag(entry) + actionLink(icon('FolderOpen') + ' My drafts', root + '/drafts', 'ab-secondary') +
        (!entry.submittedAt ? btn('Save draft', 'ab-save', '', 'primary') : '') : actionLink('Back to builder', root, 'ab-secondary')) +
      '</div></header>';
    if (!entry) return '<div class="ab-workspace">' + title + draftLibrary() + '</div>';
    const contents = view === 'validate' ? validationPage(entry) : view === 'review' ? reviewPage(entry) :
      '<div class="ab-editor">' + setupPanel(entry) + resourcesPanel(entry) + approvalPanel(entry) + '</div>';
    return '<div class="ab-workspace">' + title + stageBar(entry, view) + '<div class="ab-layout">' + contents +
      workflowPreview(entry, view) + '</div></div>';
  }

  function focusAction(action, argument = '', reveal = false) {
    requestAnimationFrame(() => {
      const target = document.querySelector('[data-act="' + action + '"][data-arg="' + CSS.escape(argument) + '"]');
      target?.focus({preventScroll:true});
      if (reveal) target?.scrollIntoView({block:'nearest'});
    });
  }

  function resetResourcePanel() {
    resourceType = 'tools';
    resourceQuery = '';
  }

  function openDraft(entry) {
    store().activeId = entry.id;
    resetResourcePanel();
    persist();
    go(root + (entry.submittedAt ? '/review' : ''));
    return {keepOpen:true};
  }

  const actions = {
    'ab-new': () => openDraft(createDraft()),
    'ab-open': id => {
      const entry = store().drafts.find(item => item.id === id);
      if (entry) return openDraft(entry);
    },
    'ab-save': () => {
      const entry = currentDraft();
      if (entry.submittedAt) return;
      if (!entry.name.trim()) {
        document.querySelector('[data-ab-field="name"]')?.focus();
        toast('Enter a name to save this draft.');
        return {keepOpen:true};
      }
      entry.savedAt = new Date().toISOString();
      focusAction('ab-save');
      return {toast:'Draft saved.'};
    },
    'ab-template': id => {
      const template = templates.find(item => item.id === id);
      if (!template) return;
      let entry = currentDraft();
      if (entry.name || entry.objective || entry.tools.length || entry.connectors.length || entry.dataset || entry.submittedAt) {
        entry = createDraft();
      }
      const recordId = template.record || allCases().find(item => item.agent === template.agent)?.id;
      Object.assign(entry, {
        name:template.name, objective:template.objective, team:template.team,
        tools:[...template.tools], connectors:[...new Set(template.tools.flatMap(id => toolById(id).requires))],
        dataset:recordId ? 'case-records' : 'collections-example',
        recordId:recordId || 'COL-VAL-101'
      });
      resetResourcePanel();
      focusAction('ab-template', id);
      return {toast:template.name + ' template loaded.'};
    },
    'ab-resource-type': type => {
      if (!resourceTypes.some(([id]) => id === type)) return;
      resourceType = type;
      resourceQuery = '';
      focusAction('ab-resource-type', type);
    },
    'ab-resource': selection => {
      const [type, id] = selection.split('/');
      const entry = currentDraft();
      if (entry.submittedAt || type !== resourceType || !catalogue(type).some(item => item.id === id)) return;
      if (type === 'datasets') {
        entry.dataset = entry.dataset === id ? '' : id;
        entry.recordId = '';
      } else {
        entry[type] = entry[type].includes(id) ? entry[type].filter(item => item !== id) : [...entry[type], id];
      }
      clearValidation(entry);
      focusAction('ab-resource', selection, true);
    },
    'ab-add-connectors': () => {
      const entry = currentDraft();
      if (entry.submittedAt) return;
      entry.connectors.push(...requiredConnectors(entry));
      clearValidation(entry);
      resourceType = 'connectors';
      resourceQuery = '';
      if (sub === 'validate') focusAction('ab-validate');
      else focusAction('ab-resource-type', 'connectors');
      return {toast:'Required source connectors added.'};
    },
    'ab-validate': () => {
      const entry = currentDraft();
      if (entry.submittedAt || checklist(entry).some(([, ready]) => !ready)) return;
      const rows = testRecords(entry);
      const record = rows.find(item => item.id === entry.recordId) || rows[0];
      if (!record) return;
      const selected = entry.tools.map(toolById).filter(Boolean);
      const connectionNotes = entry.connectors.map(connector).filter(item => item && item.health !== 'Healthy')
        .map(item => item.name + ' · ' + item.health.toLowerCase());
      entry.recordId = record.id;
      entry.validation = {
        at:new Date().toISOString(), recordId:record.id, recordName:record.name, recordStatus:record.status,
        recordHref:record.href, recordDetail:record.detail, recordOwner:record.owner, connectionNotes,
        ...validationOutput(entry, record, selected),
        checks:[
          ['Configuration', triggerName(entry) + ' · ' + modelName(entry)],
          ['Tool scope', selected.map(tool => tool.name + ' (' + tool.mode.toLowerCase() + ')').join(', ')],
          ['Source dependencies', entry.connectors.length + ' selected source connections'],
          ['Review handoff', teamName(entry) + ' owns the review']
        ]
      };
      focusAction('ab-validate');
      return {toast:'Validation recorded.'};
    },
    'ab-submit': () => {
      const entry = currentDraft();
      if (entry.submittedAt || !entry.validation?.actual || checklist(entry).some(([, ready]) => !ready)) return;
      entry.submittedAt = new Date().toISOString();
      entry.savedAt = entry.submittedAt;
      entry.reviewOwner = submissionOwner(entry);
      audit('Agent submitted for review', entry.id, draftName(entry) + ' · ' + entry.reviewOwner + ' · Validation record ' + entry.validation.recordId);
      focusAction('ab-reopen');
      return {toast:'Submitted for bank review.'};
    },
    'ab-reopen': () => {
      const entry = currentDraft();
      if (!entry.submittedAt) return;
      entry.submittedAt = null;
      entry.reviewOwner = null;
      audit('Agent draft reopened', entry.id, draftName(entry));
      focusAction('ab-submit');
      return {toast:'Agent returned to draft.'};
    }
  };

  document.addEventListener('input', event => {
    const field = event.target.closest('[data-ab-field], [data-ab-query], [data-ab-policy]');
    if (!field || tab !== root) return;
    const entry = currentDraft();
    if (field.hasAttribute('data-ab-query')) {
      resourceQuery = field.value;
      get('ab-resource-list').innerHTML = resourceRows(entry);
      return;
    }
    if (entry.submittedAt) return;
    if (field.hasAttribute('data-ab-policy')) {
      const tool = toolById(field.dataset.abPolicy);
      if (!selectedWrites(entry).includes(tool) || !['role','limit'].includes(field.dataset.abPolicyKey)) return;
      const policies = entry.writePolicies ||= {};
      (policies[tool.id] ||= {})[field.dataset.abPolicyKey] = field.value;
      const hint = get('ab-policy-' + tool.id + '-hint');
      const nextHint = writePolicyReady(entry, tool) ? 'Approval controls complete.' : 'Select the approver and enter a positive rupee limit.';
      if (hint.textContent !== nextHint) hint.textContent = nextHint;
    } else {
      const key = field.dataset.abField;
      if (!['name','objective','team','trigger','model'].includes(key) || entry[key] === field.value) return;
      entry[key] = field.value;
      if (key === 'team') entry.recordId = '';
      const hint = get('ab-setup-feedback');
      const nextHint = entry.name.trim() && branch(entry.team) && entry.objective.trim() ?
        'Agent definition complete.' : 'Enter a name, choose a bank function and add instructions.';
      if (hint.textContent !== nextHint) hint.textContent = nextHint;
    }
    clearValidation(entry);
    get('ab-preview').innerHTML = workflowBody(entry, '');
    get('ab-stages').outerHTML = stageBar(entry, '');
    const tag = document.querySelector('.ab-header-actions .badge');
    if (tag) tag.outerHTML = statusTag(entry);
    persist();
  });

  document.addEventListener('change', event => {
    const field = event.target.closest('[data-ab-record]');
    if (!field || tab !== root) return;
    const entry = currentDraft();
    if (entry.submittedAt) return;
    entry.recordId = field.value;
    clearValidation(entry);
    persist();
    render();
    document.querySelector('[data-ab-record]')?.focus({preventScroll:true});
  });

  window.agentBuilder = {render:renderBuilder, actions};
})();


window.startControlTower();