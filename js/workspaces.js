(() => {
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

  const running=a=>deployment(a.id)==='Live';
  const caseLink=c=>link(esc(c.name),'case/'+c.id);
  const agentLink=a=>link(esc(a.name),'agent/'+a.id);
  const queue=(cohort,scope={})=>scopedUrl('cases/all',{...scope,cohort});
  const allocation=scope=>Object.keys(scope).length?scopedUrl('operations/allocation',scope):'operations/allocation';
  function spendSummary(scope={},period=reportingWindow()){
    const meter=window.aiOpsData;
    return meter.summarize(meter.filterRecords(meter.entries(state),{...scope,...period}));
  }
  function caseTime(rows){
    if(!rows.length)return 'Unavailable';
    const median=window.phase6Value.medianCaseHours(rows);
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
    const rows=key==='hours'?window.phase6Value.weeklyHours(period):reportBuckets(period).map(bucket=>{
      const cases=cohorts.concluded.filter(c=>inReportingWindow(verifiedResolution(c),bucket));
      if(key==='concluded')return {...bucket,value:cases.length,display:number(cases.length),target:queue('concluded',{bucket:bucket.key})};
      const summary=spendSummary({},bucket);
      return {...bucket,value:summary.spendPaise===null?null:summary.spendPaise/100,display:summary.spendPaise===null?'Unavailable':rupee(summary.spendPaise/100),
        target:scopedUrl('operations/records',{bucket:bucket.key})};
    });
    const nav='<nav class="tabs report-trends" aria-label="Trend measure">'+trendMeasures.map(([id,name])=>
      '<a class="tab-link '+(key===id?'selected':'')+'" href="#'+(id==='spend'?'overview':scopedUrl('overview',{trend:id}))+'"'+
      (id===key?' aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
    const copy={
      spend:'Model, tools and compute charges from the metering ledger.',
      concluded:'Unique cases grouped by the date their verified disposition was recorded.',
      hours:'Sample weekly staff hours from metered workflow outcomes and the bank’s value assumptions.'
    };
    const sources={
      spend:actionLink('Open spend allocation','operations/allocation'),
      concluded:actionLink('View concluded cases',queue('concluded')),
      hours:actionLink('Open Value','operations/value')
    };
    const available=rows.some(row=>row.value!==null);
    const chart=available?plot([{name:label,values:rows.map(row=>row.value)}],rows.map(row=>row.label),190,false):
      empty(key==='hours'?'No outcomes with value assumptions in this period.':'No priced meter records in this period.');
    const detail='<details class="report-data"><summary>View trend data</summary>'+table(['Period',label,'Source'],rows.map(row=>[
      esc(row.label),esc(key==='hours'?row.display.replace(/ · Sample$/,''):row.display)+(key==='hours'&&row.value!==null?' '+window.phase6Insights.sampleTag('Based on the bank’s value assumptions.'):'') ,link(key==='spend'?'Open Usage &amp; Cost':key==='hours'?'Open Value':'Cases',row.target||(key==='hours'?'operations/value':'overview'))
    ]))+'</details>';
    return section('Operating trends',nav+'<p class="reporting-note">'+copy[key]+'</p>'+chart+detail,'',sources[key]);
  }
  function operatingAgents(scope={},period=reportingWindow()){
    const active=catalogueAgents().filter(a=>running(a)&&(!scope.branch||scope.branch===a.branch));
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
       link(meteredSpendValue(spend.spendPaise),allocation(scope))];
    });
    return '<div id="brief-functions">'+section('Function scorecard',
      table(['Bank function','Operating agents','In progress','Concluded','On time','Median turnaround','Metered spend'],rows),
      'Five functions with the most open decisions, overdue work or blocks.',link('All 10 functions →','functions'))+'</div>';
  }
  function needsAttention(cohorts){
    const ctx=context();
    const approvals=cohorts.open?.filter(c=>c.status==='Needs review').length;
    const runCount=ctx.runs.filter(window.opsRework.needsRunAttention).length;
    const integrations=window.platformViews.integrationAttention?.(ctx);
    const models=window.platformViews.modelAttention?.(ctx);
    const risk=window.phase5Risk?.attention(ctx);
    const rows=[
      ['Cases & Approvals',approvals,'Cases awaiting a bank decision','cases/approvals'],
      ['Agent Runs',runCount,'Failed, paused, blocked or retried attempts','runs/attention'],
      ['Bank Integrations & MCP',integrations?.count,'Degraded bank connections',integrations?.href||'integrations/deliveries'],
      ['Model Infrastructure',models?.count,'Model errors and timeouts',models?.href||'infra/overview'],
      ['Fraud & risk',risk?.count,'Open alerts and incidents',risk?.href||'governance/incidents']
    ];
    const markup=rows.map(([label,count,reason,href])=>[esc(label),count===undefined?'Unavailable':number(count),esc(reason),
      link('Open '+esc(label)+' →',href)]);
    const settlement=caseById('FBC-1042'), core=connector('c03'), budget=window.aiOpsViews.budgetSummary(state);
    const spotlight=[
      settlement?.status==='Needs review'?link('Settlement review · ₹620','case/FBC-1042/approvals'):'',
      core?.health==='Degraded'?link('Core banking · '+number(core.latency)+' ms','connector/c03'):'',
      budget.variance>0?link('December budget forecast · '+rupee(Math.round(budget.variance)).replace(/\.00$/,'')+' over','operations/budget'):''
    ].filter(Boolean);
    const newIncidents=window.phase7Operations?.openIncidents()||[];
    const version=window.phase7Operations?.versionAttention();
    const incidentLinks=newIncidents.length?'<div class="p7o-tower-incidents">'+newIncidents.map(incident=>
      link(esc(incident.title),'governance/incidents?open=incident:'+incident.id)).join('')+'</div>':'';
    if(version)spotlight.push(link(esc(version.label),version.route));
    return section('Needs attention',incidentLinks+table(['Workspace','Items','What needs attention','Open queue'],markup)+
      (spotlight.length?'<div class="p6-spotlight">'+spotlight.join('')+'</div>':''),
      'Each count opens the workspace that owns the next action.');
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
    const period=reportingWindow(), cohorts=caseCohorts(period);
    const operating=operatingAgents(), spend=spendSummary(), attempts=runsInWindow(period);
    const priced=attempts.filter(r=>Number.isFinite(r.cost));
    const runCost=priced.reduce((total,r)=>total+Math.round(r.cost*100),0);
    const runSummary=number(attempts.length)+' attempts · '+(priced.length?rupee(runCost/100):'Cost unavailable');
    return '<div class="tower-review"><header class="control-page-head"><div><h1>Control Tower</h1><p>Bank decisions, agent activity and outcomes.</p></div>'+reportingControls()+
      '<div class="p7o-header-actions">'+(window.phase7Operations?.emergencyButton()||'')+'</div></header>'+
      decisionDesk(cohorts,period)+window.phase6Value.impact(period)+'<section aria-label="Operating metrics"><div class="grid tower-metrics">'+
      metric('Operating agents',number(operating.active.length),number(operating.observed)+' with recorded attempts','Blocks','functions')+
      caseMetrics(cohorts)+
      metric('All AI usage spend',meteredSpendValue(spend.spendPaise),spend.pricedRecords?'Models, tools and compute'+(spend.unpricedRecords?' · partial coverage':''):'No priced meter records','Wallet','operations/allocation')+
      window.phase6Value.staffMetric(period)+'</div>'+window.phase6Value.layers(period)+
      '<div class="tower-cost-foot"><strong>Case-linked agent run cost</strong><span>'+esc(runSummary)+'</span>'+link('View agent runs →','runs/all')+'</div></section>'+
      '<div class="tower-stack">'+needsAttention(cohorts)+window.phase6Autonomy.summary()+trends(cohorts,period)+functionScorecard()+'</div></div>';
  }
  const functionPath = id => id ? 'function/'+id : 'functions';
  const functionSystems = items => [...new Set(items.flatMap(a=>a.dependencies))].map(connector).filter(Boolean);
  const developmentCandidates = 20;

  function functionWorkspace(selected, content) {
    const options = [['', 'All functions', 'LayoutDashboard'],
      ...branches.map((b,i)=>[b.id,b.short,branchIcons[i]])];
    const pane = '<nav class="bank-function-pane" aria-label="Banking functions"><h2>Banking functions</h2>'+
      options.map(([id,label,ico])=>
        '<a href="#'+functionPath(id)+'"'+(id===selected?' aria-current="page"':'')+
        '>'+icon(ico)+'<span>'+esc(label)+'</span></a>').join('')+'</nav>';
    const picker = '<label class="bank-function-picker"><span>Banking function</span>'+
      '<select data-bank-function-picker>'+opt(options.map(([id,label])=>[functionPath(id),label]),functionPath(selected))+
      '</select></label>';
    return '<div class="bank-functions-workspace"><div class="bank-functions-layout">'+pane+picker+
      '<div class="bank-functions-main">'+content+'</div></div></div>';
  }
  document.addEventListener('change',event=>{
    if(event.target.matches('[data-bank-function-picker]'))go(event.target.value);
  });

  function systemHealth(systems) {
    const degraded=systems.filter(system=>system.health==='Degraded').length;
    const pending=systems.filter(system=>system.health==='Pending').length;
    const issues=[[degraded,'degraded'],[pending,'pending access']].filter(([count])=>count);
    if(issues.length){
      return {label:issues.map(([count,label])=>number(count)+' '+label).join(' · '),tone:degraded?'degraded':'pending'};
    }
    return systems.length ? {label:number(systems.length)+' healthy',tone:'healthy'} :
      {label:'No systems mapped',tone:'unmapped'};
  }
  function directory(){
    const period=reportingWindow(), cases=allCases(), catalogue=catalogueAgents();
    const rows=branches.map((b,i)=>{
      const agents=catalogue.filter(a=>a.branch===b.id), live=agents.filter(running).length;
      const {open,concluded}=caseCohorts(period,{branch:b.id},cases);
      const awaiting=open?number(open.filter(c=>c.status==='Needs review').length):'Unavailable';
      const health=systemHealth(functionSystems(agents));
      const gap=!agents.length&&b.id==='development';
      const coverage=gap?'<small class="bank-function-gap">Coverage gap · '+number(developmentCandidates)+' candidate workflows</small>':'';
      const liveLabel=number(live)+' of '+number(agents.length)+' live';
      const mobileSummary=liveLabel+(health.tone==='unmapped'?'':' · '+health.label);
      return '<tr><th scope="row"><a class="bank-function-row-link" href="#'+functionPath(b.id)+'">'+icon(branchIcons[i])+
        '<span>'+esc(b.short)+'</span>'+icon('ChevronRight')+'</a>'+coverage+
        '<small class="bank-function-mobile-metrics">'+esc(mobileSummary)+'</small></th>'+
        '<td class="bank-function-score-wide">'+number(live)+' <small>of '+number(agents.length)+'</small></td>'+
        '<td>'+number(concluded.length)+'</td><td>'+awaiting+'</td>'+
        '<td class="bank-function-score-wide"><span class="bank-function-health '+health.tone+'">'+esc(health.label)+'</span></td></tr>';
    }).join('');
    const scorecard='<section class="panel bank-function-scorecard" aria-labelledby="bank-functions-scorecard-title">'+
      '<header class="panel-head"><div><h2 id="bank-functions-scorecard-title">All functions scorecard</h2><p>'+
      number(branches.length)+' bank functions · '+number(catalogue.length)+' mapped agents</p></div></header>'+
      '<table><thead><tr><th scope="col">Bank function</th><th scope="col" class="bank-function-score-wide">Live agents</th>'+
      '<th scope="col">Cases concluded</th><th scope="col">Awaiting approval</th>'+
      '<th scope="col" class="bank-function-score-wide">System health</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
    return head('Bank Functions','Compare agent coverage, case outcomes and system health across the bank.')+
      functionWorkspace('',scorecard);
  }

  function functionSections(id) {
    const items=Object.entries(functionSectionNames), active=functionSectionNames[extra]?extra:items[0][0];
    return '<nav class="tabs bank-function-sections" aria-label="Function sections">'+
      items.map(([key,label])=>'<a class="tab-link'+(key===active?' selected':'')+'" href="#'+functionPath(id)+'/'+key+
        '"'+(key===active?' aria-current="page"':'')+'>'+esc(label)+'</a>').join('')+'</nav>';
  }
  function scorecardRows(items,period){
    const attempts=runsInWindow(period);
    return table(['Agent','Deployment','Open cases','Concluded','Runs','Spend','Review agreement'],items.map(a=>{
      const scope={agent:a.id,branch:a.branch}, cohort=caseCohorts(period,scope), spend=spendSummary(scope,period);
      const agreement=window.phase6Autonomy.agreement(a.id,period);
      return [agentLink(a),deploymentChip(a.id),cohort.open?number(cohort.open.length):'Unavailable',
       number(cohort.concluded.length),link(number(count(attempts,r=>r.agent===a.id)),runsUrl('agent',a.id)),meteredSpendValue(spend.spendPaise),
       agreement===null?'Unavailable':link(esc(agreement.toFixed(1)+'%'),'agent/'+a.id+'/performance')+
        ' '+window.phase6Insights.sampleTag('Based on sample review history.')];
    }));
  }
  function functionPage(){
    const b=branch(sub);
    if(!b)return directory();
    const d=domain[b.id], scope={branch:b.id}, period=reportingWindow();
    const as=catalogueAgents().filter(a=>a.branch===b.id);
    const cohorts=caseCohorts(period,scope), spend=spendSummary(scope,period);
    const runs=runsInWindow(period).filter(r=>agent(r.agent)?.branch===b.id);
    const live=as.filter(running);
    const systems=functionSystems(as);
    const caseItems=(cohorts.open||[]).slice().sort((a,b)=>Number(caseOverdue(b,period.clock))-Number(caseOverdue(a,period.clock))
      || Number(b.priority==='High')-Number(a.priority==='High')||b.at-a.at).slice(0,5);
    const scopeHref=(path,arg={})=>scopedUrl(path,{...scope,...arg});
    const agentsHref='marketplace/'+b.id, casesHref=scopeHref('cases/all',{cohort:'in-progress'});
    const flowCounts=new Map();
    for(const c of cohorts.opened)flowCounts.set(c.agent,(flowCounts.get(c.agent)||0)+1);
    const topAgents=as.slice().sort((x,y)=>(flowCounts.get(y.id)||0)-(flowCounts.get(x.id)||0)).slice(0,5);
    const part=(id,contents)=>'<div class="p5-detail-section" id="function-'+id+'">'+contents+'</div>';
    const chooseLabel=(count,single,plural)=>number(count)+' '+(count===1?single:plural);
    const banner='<div class="function-banner">'+glyph(branchIcons[branches.indexOf(b)])+
      '<div class="bank-function-title"><h1>'+esc(b.name)+'</h1><p>'+esc(d.objective)+'</p></div>'+
      '<div class="function-owner"><small>Operating owner</small><b>'+esc(d.owner)+'</b></div></div>';
    const snapshots='<div class="grid tower-metrics">'+
      metric('Operating agents',number(live.length),number(live.length)+' live of '+number(as.length)+' in the catalogue','Blocks',agentsHref)+
      caseMetrics(cohorts,scope)+
      metric('Metered spend',meteredSpendValue(spend.spendPaise),spend.pricedRecords?'Charges attributed to this function':'No priced records mapped to this function','Wallet',scopeHref('operations/spend'),'amber')+
      metric('Recorded attempts',number(runs.length),'Technical activity in the selected period','Activity',scopeHref('runs/all'))+'</div>';
    const research=!as.length?'<div class="page-section">'+section('Candidate workflows',kv([
      ['Programme eligibility','Confirm the programme rules and applicant evidence.'],
      ['Cooperative servicing','Identify the member system and approved service changes.'],
      ['Public programme reporting','Agree the reporting calendar and submission owner.']
    ]),'Discovery shortlist · '+number(developmentCandidates)+' candidate workflows · 0 agents mapped')+'</div>':'';
    const agentsBlock=section('Top agents',topAgents.length?scorecardRows(topAgents,period):empty('No agents are mapped to this function.'),
      'Ranked by cases opened in the selected period.',link('All '+chooseLabel(as.length,'agent','agents')+' in Professional Agents',agentsHref));
    const casesBlock=section('Open cases',caseItems.length?table(['Case','Owner','State','Opened'],caseItems.map(c=>[
      link(esc(c.id+' · '+c.name),'case/'+c.id),esc(c.owner||'Unassigned'),badge(c.status),esc(at(c.at))
    ])):empty(cohorts.open?'No open cases in this function.':'Historical backlog is unavailable.'),
    'Priority work and overdue cases.',link(cohorts.open?'All '+chooseLabel(cohorts.open.length,'open case','open cases')+' in Cases & Approvals':'Open Cases & Approvals',casesHref));
    const systemsBlock=section('Systems and their health',systems.length?table(['Bank system','Connection','Bank owner','Agents using this system'],systems.map(c=>[
      link(esc(c.name),'connector/'+c.id),badge(c.health),esc(c.owner||'Unassigned'),number(as.filter(a=>a.dependencies.includes(c.id)).length)
    ])):empty('Identify bank systems before mapping an agent.'),
    'Connections used by the agents in this function.',link('All '+chooseLabel(systems.length,'system','systems')+' in Bank Integrations & MCP',scopeHref('integrations/systems')));
    const costBlock=section('AI spend',kv([
      ['Metered spend',meteredSpendValue(spend.spendPaise)],['Priced usage records',number(spend.pricedRecords)],
      ['Case-linked estimated run cost',runs.length?rupee(runs.reduce((total,r)=>total+(Number.isFinite(r.cost)?r.cost:0),0)):'Unavailable']
    ]),'Metered charges and case-linked estimates for this reporting period.',link('Review function spend in Usage & Cost',scopeHref('operations/spend')));
    const controls=section('Controls and evidence',kv([
      ['Decision boundary',esc(d.decision)],['Evidence required',esc(d.evidence)]
    ]),d.owner,link('Review policies in Governance','governance/policies'));
    return banner+functionWorkspace(b.id,functionSections(b.id)+'<div class="p5-detail-stack">'+
      part('outcomes',snapshots+research)+part('performance',agentsBlock)+part('queue',casesBlock)+
      part('dependencies',systemsBlock)+part('spend',costBlock)+part('controls',controls)+'</div>');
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
  const catalogRef = id => 'marketplace' + (id === 'all' ? '' : '/' + id);
  const iconFor = id => iconsByFunction[id] || 'Blocks';
  const catalogueStatus=()=>normalizeDeployment(params.get('status')||filters.marketStatus||'');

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
    const records=catalogueAgents();
    const live=records.filter(a=>deployment(a.id)==='Live').length;
    const approval=records.filter(a=>deployment(a.id)==='Approval').length;
    const notDeployed=records.filter(a=>deployment(a.id)==='Not deployed').length;
    const isDistribution=sub==='distribution', covered=new Set(records.map(a=>a.branch)).size;
    const overview=[
      ['Catalogue agents',number(records.length)],['Live agents',number(live)],['In approval',number(approval)],
      ['Not deployed',number(notDeployed)],['Functions covered',covered+' of '+branches.length]
    ];
    const menu='<nav class="tabs p5-page-tabs" aria-label="Professional Agents views">'+[
      ['Catalogue',catalogRef('all'),!isDistribution],['Where agents are available','marketplace/distribution',isDistribution]
    ].map(([label,url,selected])=>'<a class="tab-link'+(selected?' selected':'')+'" href="#'+url+'"'+
      (selected?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
    return '<header class="mr-catalog-heading"><div><h1>Professional Agents</h1><p>'+
      (isDistribution?'Review approved channels and their release requirements.':'Choose and deploy agents by banking function.')+
      '</p></div></header><div class="catalogue-period">'+reportingControls()+'</div>'+menu+
      (isDistribution?'':'<dl class="mr-catalog-summary" aria-label="Catalogue totals">'+
        overview.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>');
  }
  function categoryHref(id,{clearAutonomy=false}={}){
    const query=new URLSearchParams(params);
    for(const key of ['open','recordSection','recordRun','recordStage'])query.delete(key);
    if(clearAutonomy)query.delete('autonomy');
    return catalogRef(id)+(query.size?'?'+query:'');
  }
  function branchNav(scope,totals,total){
    const items=[{id:'all',name:'All banking functions'},...branches];
    const count=id=>number(id==='all'?total:totals.get(id)||0);
    const shortcuts=items.map(b=>'<a class="mr-category'+(b.id===scope?' active':'')+'" href="#'+esc(categoryHref(b.id))+
      '" title="'+esc(b.name)+'"'+(b.id===scope?' aria-current="page"':'')+'>'+icon(iconFor(b.id))+'<span>'+esc(b.short||b.name)+
      '</span><small aria-label="'+count(b.id)+' agents">'+count(b.id)+'</small></a>').join('');
    const options=items.map(b=>[b.id,(b.short||b.name)+' ('+count(b.id)+')']);
    return '<nav class="mr-categories" aria-labelledby="catalogue-functions"><h2 id="catalogue-functions">Banking functions</h2>'+
      shortcuts+'</nav><label class="mr-catalogue-phone-filter"><span>Banking functions</span>'+
      '<select data-catalogue-function>'+opt(options,scope)+'</select></label>';
  }
  document.addEventListener('change',event=>{
    const picker=event.target.closest('[data-catalogue-function]');
    if(!picker)return;
    go(categoryHref(picker.value));
  });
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
  function compactEntry(a, metrics, catalogueRoute) {
    const agentPage=scopedUrl('agent/'+a.id,{returnTo:catalogueRoute});
    const {systems,pending}=readiness(a), status=deployment(a.id);
    const needsFix=window.phase6Data.connectionFix(a,caseCohorts().open||[],connector,deployment);
    const needsAccess=!systems.length||pending>0;
    const signal=needsFix?'Needs connection fix':needsAccess?'Needs access':'Ready';
    const outcomeCount=metrics?.outcomes||0;
    const unitCost=outcomeCount&&metrics.priced===outcomeCount?rupee(metrics.cost/outcomeCount):'';
    const agreement=window.phase6Autonomy.agreement(a.id);
    const level=status==='Live'?window.phase6Autonomy.levelInfo(a.id):null;
    const showAgreement=['Live','Shadow'].includes(status)&&agreement!==null;
    const outcomes=status==='Live'?'<dl class="mr-card-metrics"><div><dt>Outcomes in period</dt><dd>'+number(outcomeCount)+'</dd></div>'+
      (unitCost?'<div><dt>Est. run cost per outcome</dt><dd>'+esc(unitCost)+'</dd></div>':'')+'</dl>':'';
    return '<article class="mr-agent-card" aria-labelledby="catalogue-title-'+esc(a.id)+'"><header><h3 id="catalogue-title-'+
      esc(a.id)+'">'+esc(a.name)+'</h3>'+deploymentChip(a.id)+'</header>'+
      (a.builtByBank?badge('Built by your bank','violet'):'')+pauseCopy(a.id)+'<p>'+esc(a.summary)+'</p>'+
      (level||showAgreement?'<div class="p6-agent-signals">'+
        (level?'<small>'+esc(level.name)+'</small>':'')+
        (showAgreement?'<small>Review agreement <b>'+esc(agreement.toFixed(1))+'%</b> '+
          window.phase6Insights.sampleTag('Based on sample review history.')+'</small>':'')+'</div>':'')+outcomes+
      '<footer><span class="mr-readiness '+(needsFix||needsAccess?'mr-readiness-warn':'mr-readiness-good')+'">'+
        icon(needsFix||needsAccess?'CircleAlert':'CircleCheck')+esc(signal)+'</span><div class="p6-catalogue-actions">'+
        (status==='Not deployed'?btn('Deploy','agent-deploy',a.id,''):'')+
        '<a class="mr-open-agent" data-open-full aria-label="View agent: '+esc(a.name)+'" href="#'+esc(agentPage)+'">View agent <span aria-hidden="true">→</span></a></div></footer></article>';
  }
  function categoryRows(scope, entries, metricsByAgent, totals) {
    const groups = scope === 'all' ? branches : branches.filter(b => b.id === scope);
    const catalogueRoute=categoryHref(scope);
    return groups.map(b => {
      const planned = totals.get(b.id) || 0;
      const matching = entries.filter(a => a.branch === b.id);
      if (!matching.length && (planned || (scope === 'all' && (params.has('search')||catalogueStatus()||params.has('level')||params.has('autonomy'))))) return '';
      const caption = scope === 'all' && planned ? link('View category →',categoryHref(b.id)) :
        link('Open function dashboard →','function/'+b.id);
      const coverage = b.id === 'development' ? 'Coverage gap: 20 candidate workflows, 0 agents mapped' : 'No agents mapped';
      const cards = matching.length ? '<div class="mr-agent-grid">' + matching.map(a=>compactEntry(a,metricsByAgent.get(a.id),catalogueRoute)).join('') + '</div>' :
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
    const search = params.get('search') || '';
    const q = search.toLowerCase().trim();
    const status=catalogueStatus(), level=params.get('level')||'', autonomy=params.get('autonomy')||'';
    const target='marketplace'+(scope==='all'?'':'/'+scope);
    const totals = new Map();
    const metricsByAgent = outcomeMetrics();
    const records = catalogueAgents();
    for (const a of records) totals.set(a.branch, (totals.get(a.branch) || 0) + 1);
    const matchingFilters = records.filter(a => (!status||deployment(a.id)===status)&&
      (!level||(deployment(a.id)==='Live'&&String(window.phase6Autonomy.levelInfo(a.id)?.level)===level))&&
      (!autonomy||Boolean(window.phase6Autonomy.recommendation(a.id)))&&
      (!q || [a.name,a.workflow,a.summary,a.example,branch(a.branch)?.name].join(' ').toLowerCase().includes(q)));
    const matchingTotals=new Map();
    for(const a of matchingFilters)matchingTotals.set(a.branch,(matchingTotals.get(a.branch)||0)+1);
    const entries=scope==='all'?matchingFilters:matchingFilters.filter(a=>a.branch===scope);
    const groups = categoryRows(scope, entries, metricsByAgent, totals);
    return wrap(catalogHeader() + '<div class="mr-catalog-layout p7-catalog-layout">' + branchNav(scope, matchingTotals, matchingFilters.length) +
      '<div class="mr-catalog-list"><div class="mr-toolbar"><label class="mr-search">' + icon('Search') +
      '<input type="search" data-search="agentQuery" aria-label="Search agents" placeholder="Search an agent, workflow or use case" value="' + esc(search) + '"></label>' +
      '<div class="mr-toolbar-select"><select aria-label="Filter by deployment" data-query="status" data-route="'+esc(target)+'">'+
      opt([['','All deployment states'],'Live','Shadow','Approval','Paused','Not deployed'],status)+'</select></div>'+
      '<div class="mr-toolbar-select"><select aria-label="Filter by autonomy level" data-query="level" data-route="'+esc(target)+'">'+
      opt([['','All autonomy levels'],['1','Assist'],['2','Recommend'],['3','Act with approval'],['4','Act within limits']],level)+'</select></div>'+
      (autonomy?'<div class="p6-autonomy-filter">'+badge('Needs autonomy decision','warn')+
        link('Clear',categoryHref(scope,{clearAutonomy:true}))+'</div>':'')+
      '<span class="muted" aria-live="polite">' + number(entries.length) + ' agents shown</span></div>' +
      (groups || '<div class="mr-empty"><strong>No agents match</strong><p>Try another function, deployment state or search term.</p></div>') +
      '</div></div>');
  }
  function detailHeader(a,current,rs){
    const b=branch(a.branch), meta=window.phase5Builder?.lookupAgent?.(a.id);
    const {systems,ready}=readiness(a);
    const actionName=current==='Live'?'Pause':current==='Paused'?'Resume':current==='Approval'?'Review deployment':'Deploy';
    const supportedScenario=window.agentScenarios.definitions.find(item=>item.agentId===a.id);
    const runAction=supportedScenario?actionLink(icon('ClipboardList')+' Open workflow case','case/'+supportedScenario.caseId,'primary'):'';
    const actions=meta?actionLink('Open builder',a.draftRoute||meta.draftRoute||'agent-builder/drafts','primary'):
      runAction+(state.role!=='Leadership'||current==='Not deployed'?btn(actionName,'agent-deploy',a.id,runAction?'':'primary'):'')+
      btn('Test','agent-test',a.id);
    return '<header class="mr-detail-hero"><div class="mr-detail-intro"><div class="mr-detail-identity">'+glyph(iconFor(a.branch))+
      deploymentChip(a.id)+(meta?badge('Built by your bank','violet'):'')+pauseCopy(a.id)+'</div><h1>'+esc(a.name)+'</h1><p>'+esc(a.summary)+
      '</p><div class="mr-actions">'+actions+detailBackLink(catalogRef(b?.id||'all'),'Professional Agents')+
      '</div></div><div class="mr-detail-stats">'+labelCell('Bank connections',esc(ready+' of '+systems.length+' healthy'))+
      labelCell('Execution attempts',number(rs.length))+labelCell('Bank approver',esc(a.approval))+'</div></header>';
  }
  function caseExample(a,sample){
    return '<div class="mr-example"><div class="mr-example-top">'+glyph('Files','amber')+
      '<div><h3>'+esc(sample?.name||'Test scenario')+'</h3><p>'+esc(sample?sample.id+' · '+sample.owner:'Agent catalogue')+
      '</p></div>'+(sample?badge(sample.status):'')+'</div><p>'+esc(sample?.summary||a.example)+'</p>'+
      (sample?'<div class="mr-actions">'+actionLink('Open linked case','case/'+sample.id)+'</div>':'')+'</div>';
  }
  function about(a,sample){
    const systems=systemsFor(a), risk=window.phase5Risk?.forAgent(a.id,context());
    const governanceHref='governance/trust?agent='+encodeURIComponent(a.id);
    const evaluation=risk?.evaluation;
    const process=miniStep('Trigger',a.trigger,'Zap')+miniStep('Read approved records',a.sources,'Cable')+
      miniStep('Prepare a bank decision',a.workflow,'ClipboardList')+miniStep('Write after approval',a.output,'CircleCheck');
    const limits=kv([['Bank approver',esc(a.approval)],['Hold or escalate',esc(a.exception)],['Allowed writeback',esc(a.output)]]);
    const trust=kv([
      ['Registry status',link(esc(risk?.trustStatus||'View registry'),governanceHref)],
      ['Risk',risk?esc(risk.tier+' · '+risk.score+'/100'):'Unavailable'],
      ...(risk?.reason?[['Reason',esc(risk.reason)]]:[]),
      ['Latest evaluation',evaluation?link(esc(evaluation.name),evaluation.href||'governance/evaluations'):'No evaluation recorded'],
      ...(evaluation?[['Result',esc(evaluation.result||evaluation.status||'Unavailable')]]:[])
    ]);
    return '<div class="p5-detail-stack">'+window.phase6Autonomy.about(a.id)+'<div class="grid wide-narrow mr-detail-grid">'+
      section('How this agent works','<div class="mr-workflow">'+process+'</div>','Trigger, records, review and writeback')+
      '<div class="stack">'+section('Use cases','<ul class="mr-use-list">'+(a.uses||[]).map(text=>'<li>'+esc(text)+'</li>').join('')+'</ul>')+
      section('Bank scenario',caseExample(a,sample))+'</div></div>'+
      section('Bank systems',systems.length?table(['Connection','Health','Authorised data','Controlled writes'],systems.map(c=>[
        link(esc(c.name),'connector/'+c.id),badge(c.health),'<span class="wrap-cell">'+esc(c.read)+'</span>',
        '<span class="wrap-cell">'+esc(c.write)+'</span>'
      ])):empty('No bank systems mapped.'),'Connector permissions apply to the approved bank role.',
      link('Open Bank Integrations & MCP','integrations/systems'))+
      '<div class="grid grid-2">'+section('Decision limits',limits,a.systems||'')+section('Trust and evaluation',trust,'',link('Open Agent Trust Registry',governanceHref))+'</div>'+
      (a.id==='a32'?section('Compliance workflows',regulatoryLinks()):'')+'</div>';
  }
  function performance(a,rs){
    const scope={agent:a.id}, period=reportingWindow();
    const {open,concluded}=caseCohorts(period,scope);
    const casePath=casesUrl('agent',a.id), runPath=runsUrl('agent',a.id), spendPath=scopedUrl('operations',scope);
    const meter=window.aiOpsData, spend=meter.summarize(meter.filterRecords(meter.entries(state),{...scope,...period}));
    const attemptsCost=rs.reduce((sum,r)=>sum+Math.round((Number.isFinite(r.cost)?r.cost:0)*100),0);
    const caseRows=[...(open||[]),...concluded].slice(0,8);
    const ledger=caseRows.length?table(['Case','State','Owner'],caseRows.map(c=>[
      link(esc(c.id+' · '+c.name),'case/'+c.id),badge(c.status),esc(c.owner||'Unassigned')
    ])):empty('No cases in the selected period.');
    const statuses=['Completed','Waiting review','Running','Failed','Blocked'];
    return '<div class="p5-detail-stack">'+window.phase6Autonomy.scorecard(a.id)+'<div class="grid grid-4">'+
      metric('Open cases',open?number(open.length):'Unavailable','Current snapshot','Files',scopedUrl('cases/all',{...scope,cohort:'in-progress'}))+
      metric('Concluded',number(concluded.length),'Verified dispositions','CircleCheck',scopedUrl('cases/all',{...scope,cohort:'concluded'}))+
      metric('Execution attempts',number(rs.length),'Selected reporting period','Activity',runPath)+
      metric('Metered spend',meteredSpendValue(spend.spendPaise),'Attributed to this agent','Wallet',spendPath)+'</div>'+
      '<div class="grid wide-narrow">'+section('Caseload',ledger,'Unique bank cases in the selected period.',link('Open agent cases',casePath))+
      '<div class="stack">'+section('Runs',kv(statuses.map(status=>[
        status==='Waiting review'?'Runs paused for review':status,link(number(rs.filter(r=>technicalRunStatus(r)===status).length),scopedUrl('runs/all',{...scope,status}))
      ])),'',link('Open Agent Runs',runPath))+section('Cost',kv([
        ['Estimated run cost',rs.length?rupee(attemptsCost/100):'Unavailable'],
        ['Metered usage records',number(spend.pricedRecords)]
      ]),'',link('Open Usage & Cost',spendPath))+'</div></div></div>';
  }
  function record(id,{panel=false}={}){
    const a=agent(id);
    if(!a)return null;
    const current=deployment(a.id), rs=runsInWindow().filter(r=>r.agent===a.id);
    const cases=allCases().filter(c=>c.agent===a.id);
    const sample=a.id===amlAgentId?caseById(amlCaseId):cases.find(c=>c.featured)||cases[0];
    const active=['runs','performance'].includes(extra)?'performance':extra==='versions'?'versions':'about';
    const sections=[['about','About'],['performance','Performance'],['versions','Versions']];
    const versions=()=>window.phase7Operations?.versionView(a)||empty('There are no recorded versions.');
    const content={about:()=>about(a,sample),performance:()=>performance(a,rs),versions};
    if(!panel){
      const returnTo=safeOrigin(params.get('returnTo'));
      const tabScopes=returnTo?Object.fromEntries(sections.map(([key])=>[key,{returnTo}])):{};
      return {body:wrap(detailHeader(a,current,rs)+tabs(sections,active,tabScopes)+content[active]())};
    }
    const header='<div class="ops-record-ribbon">'+deploymentChip(id)+pauseCopy(id)+'</div><p class="p7-record-description">'+esc(a.summary)+'</p>';
    const sectionsNav='<nav class="p5-section-nav" aria-label="Agent sections">'+
      sections.map(([key,label])=>link(label,'agent/'+id+'/'+key)).join('')+'</nav>';
    const body=wrap(header+sectionsNav+sections.map(([key])=>'<div id="agent-'+key+'" class="p5-detail-section">'+content[key]()+'</div>').join(''));
    const actions=(current==='Live'&&state.role!=='Leadership'&&!a.builtByBank?btn('Pause','agent-deploy',id):'')+
      (window.phase6Autonomy?.stepAction?.(id)||'');
    return {title:a.name,reference:id,body,actions};
  }
  function detail(){return record(sub)?.body||list();}

  window.marketRework = {list,detail,record};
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
  const isRetry = r => r.builderDraftId ? Boolean(r.replayOfRunId) : r.attempt > 1 || String(r.id).startsWith('REPLAY-');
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

  function filterLabel(label,key,options,view,selected=params.get(key)||''){
    return '<label class="ops-field"><span>'+label+'</span><select aria-label="Filter by '+label.toLowerCase()+
      '" data-query="'+key+'" data-route="'+esc(view)+'">'+opt(options,selected)+'</select></label>';
  }

  const needsRunAttention=r=>['Failed','Waiting review','Blocked'].includes(technicalRunStatus(r))||isRetry(r);
  const runStatusOptions=[
    ['Failed','Failed'],['Waiting review','Runs paused for review'],['Blocked','Blocked'],['Retried','Retried or replayed']
  ];
  const legacyRunFilter={failed:'Failed',review:'Waiting review',blocked:'Blocked',retries:'Retried'};
  const activeRunStatus=()=>params.has('status') ? params.get('status') : legacyRunFilter[sub]||'';
  function filterStrip(current){
    const b=params.get('branch'), base='runs/'+(legacyRunFilter[sub]?sub:current);
    const models=(window.aiOpsData?.models||[]).map(model=>[model.id,model.name]);
    const scopedAgents=catalogueAgents().filter(a=>!b||a.branch===b);
    if(params.get('agent')&&!scopedAgents.some(a=>a.id===params.get('agent'))){
      const selected=agent(params.get('agent'));
      if(selected)scopedAgents.unshift(selected);
    }
    const search='<label class="ops-field ops-search"><span>Search</span><input type="search" aria-label="Search runs" '+
      'placeholder="Run, case or agent" data-search="runQuery" value="'+esc(params.get('search')||'')+'"></label>';
    const statuses=current==='all'?[...runStatusOptions,['Completed','Completed'],['Running','Running']]:runStatusOptions;
    return '<div class="ops-filter-main">'+search+
      filterLabel('Function','branch',[['','All functions'],...branches.map(x=>[x.id,x.short])],base)+
      window.renderAgentPicker(scopedAgents,params.get('agent')||'',base)+
      filterLabel('Status','status',[['','All statuses'],...statuses],'runs/'+current,activeRunStatus())+
      filterLabel('Model','model',[['','All models'],...models],base)+
      filterLabel('Bank system','connector',[['','All systems'],...connectors.map(c=>[c.id,c.name])],base)+
      filterLabel('Run stage','runStage',[['','All stages'],['Test','Test'],['Shadow','Shadow'],['Live','Live']],base)+
      '</div><div class="ops-filter-meta"><small>Reporting window · '+esc(reportingLabel(reportingWindow(params)))+'</small>'+
      (params.toString()||legacyRunFilter[sub]?link('Clear filters','runs/'+current):'')+'</div>';
  }

  function sameFilters(workspace,view) {
    return scopePath(workspace,view,{inspect:''},true);
  }
  function queueTabs(workspace, current, lists) {
    return '<nav class="ops-queue-tabs" aria-label="' + (workspace==='cases'?'Case queues':'Run views') + '">' +
      lists.map(([id,label,value]) => '<a class="' + (id===current?'is-current':'') + '" href="#' +
        esc(sameFilters(workspace,id)) + '" ' + (id===current?'aria-current="page"':'') + '>' + esc(label) +
        (value===null?'':'<span>'+esc(value)+'</span>')+'</a>').join('')+'</nav>';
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
      if(params.get('execution')==='available'&&!caseExecutionDefinition(c.id))return false;
      if (params.get('branch') && c.branch!==params.get('branch')) return false;
      if (params.get('agent') && c.agent!==params.get('agent')) return false;
      if (params.get('workflow') && c.workflowId!==params.get('workflow')) return false;
      if (params.get('owner') && c.owner!==params.get('owner')) return false;
      if(params.get('reviewer')&&!window.phase6Insights.matchesReviewer(c,params.get('reviewer'),period,params.get('cohort')==='concluded'))return false;
      if(params.get('reason')&&!window.phase6Autonomy.hasReason(c,params.get('reason'),period))return false;
      if(params.get('ageBand')&&(!isOpen(c)||window.phase6Insights.orderBand(c,period)!==params.get('ageBand')))return false;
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
  function selectRuns(rows,view,casesById){
    const q=(params.get('search')||'').trim().toLowerCase(), sort=params.get('sort')||'recent';
    const status=activeRunStatus(), attempt=params.get('attempt'), bankFunction=params.get('branch');
    const model=params.get('model'), modelName=(window.aiOpsData?.models||[]).find(item=>item.id===model)?.name;
    return rows.filter(r=>{
      if(view==='attention'&&!needsRunAttention(r))return false;
      if(params.get('outcome')==='exception'&&!isTechnicalException(r))return false;
      if(status&&(status==='Retried'?!isRetry(r):technicalRunStatus(r)!==status))return false;
      if(model&&r.modelId!==model&&r.model!==modelName&&r.model!==model)return false;
      if(params.get('agent')&&r.agent!==params.get('agent')||params.get('connector')&&r.connector!==params.get('connector')||
        bankFunction&&agent(r.agent)?.branch!==bankFunction||params.get('runStage')&&(r.stageLabel||'Live')!==params.get('runStage')||
        attempt==='retry'&&!isRetry(r)||attempt==='first'&&isRetry(r))return false;
      return !q||[r.id,r.caseId,bankName(r.agent),systemName(r.connector),casesById.get(r.caseId)?.name].join(' ').toLowerCase().includes(q);
    }).sort((a,b)=>sort==='slowest'?b.ms-a.ms:sort==='highest-cost'?b.cost-a.cost:b.at-a.at);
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
      params.get('due')==='24h'?'Due in 24 hours':null,category&&esc(category),stage!==null?'Stage '+(Number(stage)+1):null,
      params.get('reviewer')&&esc(params.get('reviewer')),
      params.get('reason')&&esc(window.phase6Autonomy.reasonNames[params.get('reason')]||'Disagreement reason'),
      params.get('ageBand')&&esc(({'under-one':'Under 1 day','one-to-three':'1 to 3 days','three-to-seven':'3 to 7 days','over-seven':'Over 7 days'})[params.get('ageBand')]||'Case age')
    ].filter(Boolean);
    return dimensions.length?'<div class="ops-inline-context">'+icon('Filter')+'<span>'+dimensions.join(' · ')+'</span><b>'+
      number(rows.length)+' matches</b></div>':'';
  }
  let filtersOpen = false;
  let explainerOpen;
  let selectedQueue = '';
  const selectedCases = new Set();
  const isReviewer = () => state.role !== 'Leadership';
  const canReturn = c => c.status==='Needs review' && !caseExecutionSession(c.id) && !window.settlementReview.owns(c.id) && !window.phase5Builder?.ownsCase(c) && !window.phase6Autonomy.ownsCase(c) &&
    c.id!==amlCaseId && !regulatoryWorkflow(c.workflowId) &&
    typeof canReviewGenericCase==='function' && canReviewGenericCase(c);
  const isAssigned = c => c.status==='Needs review' && (typeof assignedReviewerCanDecide==='function'
    ? assignedReviewerCanDecide(c)
    : canReturn(c)||Boolean(window.settlementReview.eligible(c)));
  const caseState = c => (caseExecutionSession(c.id)?badge(c.status):window.settlementReview.owns(c.id)?window.settlementReview.status(c):
    window.genericCaseReview?.owns(c)?window.genericCaseReview.status(c):badge(c.status))+
    (window.phase7Operations?.manualLabel(c)?badge('Manual while paused','warn'):'');
  const caseReceipt = c => c.receipt||c.reviewReceipt||c.amlDecision?.receipt||c.regulatoryDecision?.receipt||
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
    const names=[['','All agents'],...catalogueAgents().filter(x=>!b||x.branch===b||x.id===a).map(x=>[x.id,x.name])];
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
       stacked('<a href="#'+esc(url)+'" data-case-queue-record><b>'+esc(c.id+' · '+c.name)+'</b></a>',esc(branchName(c.branch))),
       '<span title="'+esc(dateTime(c.at)+' IST')+'">'+esc(ageLabel(c))+'</span>',
       stacked(esc(c.owner||'Unassigned'),link(esc(bankName(c.agent)),'agent/'+c.agent)),
       stacked(caseState(c),c.priority==='High'?pill('High priority','warn'):''),
       '<span class="'+(isLate(c)?'ops-late':'')+'">'+esc(deadlineLabel(c))+'</span>',
       ...(decision?[outcome]:[]),...(cohort==='hours'?[effort]:[]),
       isAssigned(c)&&!caseExecutionDefinition(c.id)?btn('Review','review-case',c.id,'primary'):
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
    const all=(Object.hasOwn(selection,cohort)?selection[cohort]:scoped).map(caseWithExecution);
    const available=[['mine','Assigned to me'],['due','Due in 24 hours'],
      ['approvals','Awaiting approval'],['overdue','Past deadline'],['blocked','Blocked'],['all','All cases']];
    const counts=[...available.map(([id,name])=>[id,name,selectCases(all,id,period).length]),['insights','Insights',null]];
    if(sub==='insights')return wrap(header('Bank operations','Cases & Approvals',
      'Track decisions, reviewer workload and approval timing.',actionLink('Open all cases','cases/all'),'ClipboardList')+
      queueTabs('cases','insights',counts)+window.phase6Insights.render(period));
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
    const executionFilter=params.get('execution')==='available';
    const executionAction=executionFilter?actionLink('Show all cases',scopePath('cases','all',{execution:''},true)):
      actionLink('Cases with runnable agents','cases/all?execution=available','primary');
    return wrap('<div class="case-queue-review">'+header('Bank operations','Cases & Approvals',
      'Track each bank request, inspect evidence and record the required decision.',executionAction+actionLink('View agent executions','runs/all'),'ClipboardList')+
      '<section class="ops-panel" id="case-queue" aria-labelledby="case-queue-title">'+
      '<div class="ops-section-head"><div><h2 id="case-queue-title" tabindex="-1">'+esc(titles[current])+'</h2><p>'+
      esc(executionFilter?'Cases linked to the settlement, financial crime and certification workflows.':details[current])+'</p></div></div>'+
      queueTabs('cases',current,counts)+caseFilters(current,scoped)+scopedNotice(filtered)+focus+caseExplainer()+
      '<div class="ops-result-count"><span>'+number(filtered.length)+' matching cases</span><span class="case-keyboard-hint">'+
      '<kbd>/</kbd> Search <kbd>j</kbd> <kbd>k</kbd> Move <kbd>Enter</kbd> Open</span></div>'+
      selectionTools+queueRows(visible)+pager(filtered.length,12)+'</section>'+
      (current==='approvals'&&!scope.agent&&!scope.branch?approvalDrafts():'')+'</div>');
  }

  function runState(r){return technicalRunStatus(r)==='Waiting review'?badge('Runs paused for review','warn'):badge(technicalRunStatus(r));}
  function executionRows(rows,casesById){
    return table(['Execution','Agent','Status','Bank system','Duration & cost','Action'],rows.map(r=>{
      const c=casesById.get(r.caseId), status=technicalRunStatus(r), detail=runCopy[status]?.[0]||'Recorded state';
      return [
        stacked(link('<b>'+esc(r.id)+'</b>',rPath(r.id)),(c?link(esc(c.id),cPath(c.id))+' · ':'')+esc(dateTime(r.at))),
        stacked(link(esc(bankName(r.agent)),'agent/'+r.agent),esc(branchName(c?.branch||agent(r.agent)?.branch))),
        stacked(runState(r),(r.stageLabel?badge(r.stageLabel,'gray')+' ':'')+esc(detail)+' · '+esc(isRetry(r)?'Retry or replay':'First attempt')+
          (c?.status==='Open'&&c.decision==='Approved for execution'?'<br><span>Case approved · bank receipt pending</span>':'')),
        stacked(r.connector?link(esc(systemName(r.connector)),'connector/'+r.connector):'Unavailable',esc(r.model)),
        stacked('<b>'+esc(amount(r.ms))+'</b>',Number.isFinite(r.cost)?esc(rupee(r.cost))+' estimated':'Unavailable'),
        actionLink('View run',rPath(r.id))
      ];
    }));
  }
  function runNav(current){
    return '<nav class="tabs p5-page-tabs" aria-label="Agent Runs views">'+[
      ['attention','Needs attention'],['all','All runs'],['performance','Performance']
    ].map(([id,label])=>'<a class="tab-link'+(id===current?' selected':'')+'" href="#'+
      esc(scopePath('runs',id,{status:'',attempt:'',outcome:'',inspect:''},true))+'"'+
      (id===current?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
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
    return wrap(header('Agent operations','Agent Runs','Compare the measured stages of agent workflows.',actionLink('Open cases for execution','cases/all?execution=available','primary'),'Activity')+
      runNav('performance')+section('Workflow performance',table(['Agent','Workflow version','Stage latency','Measured calls','Average','P95','Source trace'],rows),
      'Recorded stage duration · '+esc(reportingLabel(period))+' · Average from 2 calls, P95 from 5 calls.')+
      '<p class="reporting-note">Completed stages with recorded durations are eligible. Review wait times are on the case.</p>');
  }

  function runs(){
    if(sub==='performance')return workflowPerformance();
    const current=sub==='all'?'all':'attention';
    const all=runsInWindow(), casesById=new Map(allCases().map(c=>[c.id,c]));
    const filtered=selectRuns(all,current,casesById), visible=pageSlice(filtered,12);
    const trend=sampleSeries(filtered,()=>true), disruption=sampleSeries(filtered,isInterrupted);
    const sumCost=filtered.reduce((sum,r)=>sum+(Number.isFinite(r.cost)?r.cost:0),0);
    const tiles=current==='attention'?[
      ['Failed attempts',number(all.filter(r=>technicalRunStatus(r)==='Failed').length),'Technical failures','CircleAlert','runs/failed'],
      ['Runs paused for review',number(all.filter(r=>technicalRunStatus(r)==='Waiting review').length),'Waiting for a bank decision','Clock3','runs/review'],
      ['Blocked attempts',number(all.filter(r=>technicalRunStatus(r)==='Blocked').length),'Source or policy holds','ShieldCheck','runs/blocked'],
      ['Retried or replayed',number(all.filter(isRetry).length),'Repeated execution attempts','RefreshCw','runs/retries']
    ]:[
      ['Attempts',number(filtered.length),'Within the selected filters','Activity','runs/all'],
      ['Technical completion',pct(count(filtered,r=>technicalRunStatus(r)==='Completed'),filtered.length),'Completed attempts in this view','CircleCheck',scopePath('runs','all',{status:'Completed'},true)],
      ['P95 time',numberOrDash(filtered,rs=>amount(percentile(rs,.95))),'Longest 5% exceed this boundary','Clock3',''],
      ['Estimated execution cost',rupee(sumCost),'Includes retries','Wallet','operations']
    ];
    const chart=current==='all'&&filtered.length?section('Execution activity',plot([
      {name:'All selected attempts',values:trend.values},{name:'Failed or blocked',values:disruption.values}
    ],trend.labels,159),'Attempts by start date.'):'';
    const title=current==='attention'?'Runs needing attention':'Run ledger';
    const linked=window.scenarioRunViews?.linkedAttempts({view:current,query:params,status:activeRunStatus()})||'';
    return wrap(header('Agent operations','Agent Runs','Inspect attempts, review exceptions and replay with read-only access.',
      actionLink('Open cases for execution','cases/all?execution=available','primary')+actionLink('Open related cases','cases/all'),'Activity')+runNav(current)+counters(tiles)+
      '<section class="ops-panel" id="run-ledger">'+sectionHeader(title,
        current==='attention'?'Failed, paused, blocked and retried attempts.':'Technical activity for all attempts.',
        filterSort('runs',current,[['','Newest first'],['slowest','Slowest first'],['highest-cost','Highest estimated cost']]))+
      filterStrip(current)+linked+'<div class="ops-result-count">'+number(filtered.length)+' matching recorded attempts</div>'+
      executionRows(visible,casesById)+pager(filtered.length,12)+'</section><div class="p5-ledger-chart">'+chart+'</div>'+
      (current==='all'?section('Worked examples','<div class="ops-featured-traces">'+[
        ['RUN-5100','Merchant settlement','Ledger difference and refund evidence.'],
        ['RUN-5106','Individual onboarding','Compare application and identity records.'],
        ['RUN-7402','AML investigation','Trace alert intake, source coverage and the review brief.']
      ].map(([id,label,description])=>'<article><h3>'+esc(label)+'</h3><p>'+esc(description)+'</p>'+
        actionLink('Open '+id,rPath(id))+'</article>').join('')+'</div>'):''));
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
    const action=c.status==='Needs review'&&isAssigned(c)?btn('Review action','review-case',c.id,'primary'):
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
  const detailBlock=(id,contents)=>'<div class="p5-detail-section" id="'+id+'">'+contents+'</div>';
  function detailSectionUrl(path,keys){
    const values=new URLSearchParams(keys.filter(key=>params.has(key)).map(key=>[key,params.get(key)]));
    return values.size?path+'?'+values:path;
  }
  const previewLink=(label,href)=>'<a class="text-link" data-record-preview href="#'+esc(href)+'">'+esc(label)+'</a>';
  function caseNextAction(c,runs){
    if(window.phase7Operations?.ownsCase(c)||window.phase7Budgets.ownsCase(c)||window.phase5Builder?.ownsCase(c)||window.phase6Autonomy.ownsCase(c))return '';
    if(window.settlementReview.owns(c.id))return window.settlementReview.nextAction(c);
    if(window.genericCaseReview?.owns(c))return window.genericCaseReview.nextAction(c);
    if(isAssigned(c))return btn('Review decision','review-case',c.id,'primary');
    if(c.status==='Blocked'&&runs[0])return actionLink('Inspect latest attempt',rPath(runs[0].id),'primary');
    return '';
  }

  function caseExecutionAction(c,session){
    if(session){
      const review=['review','waiting-evidence','ready-to-rerun','blocked'].includes(session.status);
      return actionLink(review?'Open case actions':session.status==='completed'?'View completed execution':'Follow execution',
        detailSectionUrl(cPath(c.id,review?'approvals':'execution'),['fromQueue','returnTo']),'primary');
    }
    if(!canStartCaseExecution(c))return '';
    const label=({settlement:'Run settlement check',aml:'Run investigation',training:'Verify certification'})[caseExecutionDefinition(c.id).key];
    return btn(icon('Activity')+' '+label,'case-run-agent',c.id,'primary');
  }

  function runTimeline(runs){
    if(!runs.length)return empty('This case has no linked attempts.');
    return '<ol class="p5-run-timeline">'+runs.map((r,i)=>{
      const label=r.stageLabel|| (isRetry(r)?'Retry or replay':'Execution');
      const trace=previewLink(r.id,caseScopedUrl(rPath(r.id)));
      return '<li><div class="p5-timeline-marker" aria-hidden="true">'+number(r.attempt||runs.length-i)+'</div>'+
        '<div><div class="p5-timeline-title">'+trace+runState(r)+'</div><p>'+esc(label+' · '+dateTime(r.at)+' IST')+'</p>'+
        '<small>'+esc(systemName(r.connector)+' · '+amount(r.ms))+'</small></div>'+
        '<div class="p5-timeline-action">'+previewLink('Preview run',caseScopedUrl(rPath(r.id)))+'</div></li>';
    }).join('')+'</ol>';
  }

  function caseRecord(id,{panel=false}={}){
    const original=caseById(id);
    if(!original)return null;
    const session=caseExecutionSession(id), c=caseWithExecution(original);
    const workflowControls=session?window.scenarioCaseViews.inline(session,{panel}):null;
    const start=caseExecutionAction(c,session);
    const a=agent(c.agent), co=c.connector?connector(c.connector):null;
    const runs=allRuns().filter(r=>r.caseId===c.id), next=c.decision==='Rejected'?
      ['Case rejected','The case has a recorded rejection. Review the reason and the case evidence.']:statusCopy[c.status]||statusCopy.Open;
    const built=window.phase5Builder?.ownsCase(c), autonomy=window.phase6Autonomy.ownsCase(c), isAml=c.id===amlCaseId, workflow=regulatoryWorkflow(c.workflowId);
    const analysisUrl=isAml?detailSectionUrl(cPath(c.id,'analysis'),['run','fromQueue','returnTo']):'';
    const analysis=isAml?window.amlAnalysisView.render(window.amlCaseAnalysis.model(session,params.get('run')),{panel}):'';
    const traced=runs.filter(r=>r.result&&r.stages?.length);
    const selected=traced.find(run=>run.id===params.get('run'))||traced[0];
    const scope=caseLocation();
    const queueUrl=scope.fromQueue||(workflow?scopePath('cases','all',{agent:c.agent,workflow:workflow.id}):casesUrl('agent',c.agent));
    const caseHeader=header(c.id+' · '+branchName(c.branch),c.name,(c.subject?c.subject+' · ':'')+
      'Assigned to '+(c.assignedName?c.assignedName+' · ':'')+c.owner+'. '+deadlineLabel(c)+'.',
      detailBackLink(queueUrl,'Cases & Approvals'),'ClipboardList');
    const sectionNav='<nav class="p5-section-nav" aria-label="Case sections">'+[
      ['case','Summary'],...(isAml?[['analysis','Investigation']]:[]),['approvals','Approvals'],['evidence','Evidence & records'],['execution','What the agents did'],['history','Activity']
    ].map(([id,label])=>'<a class="text-link" '+(extra===id?'aria-current="location" ':'')+'href="#'+
      esc(detailSectionUrl(cPath(c.id,id),id==='analysis'?['run','fromQueue','returnTo']:['run','stage','fromQueue','returnTo']))+'">'+esc(label)+'</a>').join('')+'</nav>';
    const ribbon='<div class="ops-record-ribbon">'+caseState(c)+badge(c.priority+' priority',c.priority==='High'?'warn':'gray')+
      (caseReportingTag(c.id)?badge(caseReportingTag(c.id),'gray'):'')+
      '<span>'+icon('Files')+number(runs.length+(session?.runs.length||0))+' linked '+(runs.length+(session?.runs.length||0)===1?'attempt':'attempts')+'</span>'+
      (c.receipt?'<span>'+icon('CircleCheck')+esc(c.receipt)+'</span>':'')+'</div>';
    const summary='<div class="ops-split">'+section('Case brief','<div class="ops-brief"><p>'+esc(c.summary)+'</p>'+
      '<div class="ops-next"><div>'+glyph(c.status==='Blocked'?'CircleAlert':'ClipboardCheck',c.status==='Blocked'?'amber':'teal')+
      '</div><div><h3>'+esc(next[0])+'</h3><p>'+esc(next[1])+'</p></div></div><div class="actions">'+(start||caseNextAction(c,runs))+
      (analysisUrl?actionLink('Open investigation',analysisUrl):actionLink('Open evidence',caseScopedUrl(cPath(c.id,'evidence'))))+
      actionLink('View linked runs',caseScopedUrl(cPath(c.id,'execution')))+'</div></div>','Current bank record and next action')+
      section('Case details',kv([
        ['Bank function',link(esc(branch(c.branch)?.name||'Bank function'),'function/'+c.branch)],['Owner',esc(c.owner)],
        ['Channel',esc(c.channel)],['Assigned agent',a?link(esc(a.name),'agent/'+a.id):'Unavailable'],
        ['Bank connector',co?link(esc(co.name),'connector/'+co.id):'Unavailable'],['Opened',dateTime(c.at)+' IST'],
        ...(c.versionRef?[['Agent version',esc(c.versionRef)]]:[]),
        ...(window.phase7Operations?.manualLabel(c)?[['Operating mode',esc(window.phase7Operations.manualLabel(c))]]:[])
      ]))+'</div>';
    const operationReview=window.phase7Operations?.ownsCase(c);
    const controlled=operationReview||window.phase7Budgets.ownsCase(c);
    const controlView=()=>window.phase7Operations?.ownsCase(c)?window.phase7Operations.approvalView(c):window.phase7Budgets.approvalView(c);
    const legacyDecision=()=>controlled?controlView():autonomy?window.phase6Autonomy.approvalView(c):built?window.phase5Builder.approvalView(c):workflow&&selected?regulatoryApproval(c,traced):isAml&&runs.length?
      amlCaseApproval(c,runs):a?caseApproval(c,a):section('Decision and receipt',empty('The workflow decision is unavailable.'));
    const decision=workflowControls?.decision||(start?section('Agent execution','<div class="actions">'+start+'</div>','Refresh the case evidence and follow the agent through its checks.'):'')+legacyDecision();
    const priorEvidence=controlled?section('Evidence & records',kv([['Request',esc(c.summary)],['Owner',esc(c.owner)]])):autonomy?section('Evidence & records',kv([['Request',esc(c.summary)],['Agent scorecard',link('View sample review evidence','agent/'+c.agent+'/performance')]])):built?section('Evidence & records',kv([['Submission',esc(c.summary)],
      ['Agent setup',a?.draftRoute?link('Open builder record',a.draftRoute):'Unavailable'],
      ['Approval outcome',esc(caseReceipt(c))]
    ]),'Review the test and release evidence with the proposed workflow.'):
      selected?amlCaseEvidence(c,traced):a&&co?caseEvidence(c,a,co):section('Evidence & records',empty('No source records are linked.'));
    const evidence=(workflowControls?.evidence||'')+priorEvidence;
    const execution=(session?window.scenarioRunViews.inline(session):'')+
      section(session?'Earlier attempts':'What the agents did',runTimeline(runs),'Each attempt has its own technical result.')+
      (selected?agentPipeline(selected,traced):'');
    const action=(label,kind,variant,caseId)=>(built||autonomy)
      ?btn(label,autonomy?'autonomy-review-open':'p5b-review-open',caseId+(kind==='return'?'|return':''),variant)
      :'<button class="btn '+variant+'" type="button" data-act="review-case" data-arg="'+
        esc(caseId)+'" data-p5-review="'+kind+'">'+label+'</button>';
    const fixedActions=!session&&isAssigned(c)?(
      window.phase7Operations?.ownsCase(c)?btn('Approve','ops-review-open',c.id,'primary')+
        btn('Return','ops-review-open',c.id+'|return'):
      window.phase7Budgets.ownsCase(c)?btn('Review decision','review-case',c.id,'primary'):
        action('Approve','approve','primary',c.id)+action('Return','return','',c.id)+
        (window.recordPreview?.canReject(c)?btn('Reject','reject-record-open',c.id,'danger'):'')
    ):'';
    const decisionBar=fixedActions?'<div class="p5-case-decision" aria-label="Case decision"><div><b>'+esc(c.id)+'</b><small>'+
      esc(c.owner)+'</small></div>'+fixedActions+'</div>':'';
    const content=ribbon+sectionNav+'<div class="p5-detail-stack">'+detailBlock('case-summary',summary)+
      (analysis?detailBlock('case-analysis',analysis):'')+detailBlock('case-approvals',decision)+detailBlock('case-evidence',evidence)+detailBlock('case-execution',execution)+
      detailBlock('case-history',(workflowControls?.activity||'')+(isAml||workflow?amlCaseActivity(c,runs):caseActivity(c,runs)))+'</div>';
    return {title:c.name,reference:c.id,subtitle:branchName(c.branch),
      body:wrap(panel?content:caseHeader+content+decisionBar),actions:fixedActions};
  }
  function caseDetail(){return caseRecord(sub)?.body||cases();}

  document.addEventListener('click',event=>{
    const intent=event.target.closest('[data-p5-review]')?.dataset.p5Review;
    if(!intent)return;
    requestAnimationFrame(()=>{
      const dialog=get('detail-dialog');
      if(!dialog.open)return;
      const buttons=Array.from(dialog.querySelectorAll('button'));
      const selected=buttons.find(button=>intent==='return'?/^(return|request clarification)/i.test(button.textContent.trim())
        :/^(approve|confirm|record disposition|assign)/i.test(button.textContent.trim()));
      selected?.focus();
    });
  });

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

  function runHeader(r,a,c,{panel=false}={}){
    const back=detailBackLink('runs/'+(needsRunAttention(r)?'attention':'all'),'Agent Runs');
    const actions=(c?.id===amlCaseId&&r.result?actionLink('Open investigation',scopedUrl(cPath(c.id,'analysis'),caseLocation({run:r.id}))):'')+
      (c?actionLink('Open case',r.stages?scopedUrl(cPath(c.id),caseLocation({run:r.id})):cPath(c.id)):'')+back;
    const ribbon='<div class="ops-record-ribbon">'+runState(r)+(r.stageLabel?badge(r.stageLabel,'gray'):'')+
      '<span>'+icon('Clock3')+esc(r.stages?tracedElapsed(r):amount(r.ms))+'</span>'+
      '<span>'+icon('Wallet')+esc(Number.isFinite(r.cost)?rupee(r.cost)+' estimated':'Cost unavailable')+'</span>'+
      (c?'<span>'+icon('Files')+link(esc(c.id),cPath(c.id))+'</span>':'')+
      (r.modelVersion?'<span>'+icon('Cpu')+esc(r.model+' · '+r.modelVersion)+'</span>':'')+'</div>';
    const menu='<nav class="p5-section-nav" aria-label="Run sections">'+[
      ['trace','Trace'],['io','Inputs & outputs'],['cost','Cost & versions']
    ].map(([id,label])=>link(label,detailSectionUrl(rPath(r.id,id),['stage','fromQueue','returnTo']))).join('')+'</nav>';
    const intro=header(r.id+' · '+(isRetry(r)?'Retry or replay':'First attempt'),'Execution '+r.id,
      [a?.name,c?.name].filter(Boolean).join(' · ')||'Agent run',actions,'Activity');
    return (panel?'':intro)+ribbon+menu;
  }
  function runCosts(r,a,c,co){
    return counters([
      ['Estimated cost',Number.isFinite(r.cost)?rupee(r.cost):'Unavailable','Model and execution charges','Wallet','operations','amber'],
      ['Elapsed',amount(r.ms),'Time recorded on this attempt','Clock3','','plum'],
      ['Attempt number',number(r.attempt||1),isRetry(r)?'Retry or replay':'First attempt','Activity','','']
    ])+section('Versions and controls',kv([
      ['Agent',a?link(esc(a.name),'agent/'+a.id):'Unavailable'],['Model profile',esc(r.model||'Unavailable')],
      ['Model version',esc(r.modelVersion||'Version unavailable')],['Agent release',esc(r.workflowVersion||(r.builderDraftId?'Bank draft':'Release 2.0'))],
      ['Policy profile',r.builderDraftId?'Builder test and release policy':'Bank workflow approval policy'],
      ['Connector',co?link(esc(co.name),'connector/'+co.id):'Unavailable'],
      ['Case',c?link(esc(c.id),cPath(c.id)):'No linked case']
    ]),'Release, model and connector used by this run.');
  }
  function runInputsOutputs(r,a,c,co){
    if(r.builderDraftId)return '<div class="ops-split">'+section('Inputs',kv([
      ['Stage',esc(r.stageLabel)],['Record',c?link(esc(c.id),cPath(c.id)):'Sample case'],
      ['Source system',co?link(esc(co.name),'connector/'+co.id):'Unavailable'],
      ['Expected outcome',esc(r.expected||'Unavailable')]
    ]))+section('Outputs',kv([
      ['Scenario',esc(r.resultLabel||'Unavailable')],['Result',runState(r)],
      ['Actual outcome',esc(r.reason||'Recorded by the builder')],
      ...(r.reviewCase?[['Approval case',link(esc(r.reviewCase),cPath(r.reviewCase))]]:[])
    ]))+'</div>';
    if(r.result)return '<div class="ops-split">'+section('Recorded inputs',kv([
      ['Case',link(esc(c.id+' · '+c.name),cPath(c.id))],['Data window',esc(r.result.dataWindow)],
      ['Evidence coverage',sourceCoverage(r)+' required records'],['Source records',stageRecords(r,r.result.evidenceIds)]
    ]))+section(c.workflowId?'Workflow result':'Investigation result',kv([
      ['Attempt result',badge(r.status)],['Summary',esc(r.result.summary)],
      ['Coverage gap',esc(r.result.missing.join(', ')||'None flagged')],
      ['Recommended action',esc(r.result.recommendation)],['Review brief',esc(r.result.brief||'Awaiting the missing source record.')],
      ...(r.result.brief?[['Brief reference',esc(r.id+'/brief')]]:[]),
      ...(r.result.outputs||[]).map(([label,value])=>[label,esc(value)]),
      ['Bank case state',caseState(c)],['Business receipt',esc(caseReceipt(c))]
    ])+(r.result.findings.length?recordedFindings(r):''))+'</div>';
    return '<div class="ops-split">'+section('Input and bank scope',kv([
      ['Case',c?link(esc(c.id+' · '+c.name),cPath(c.id)):'No linked case'],['Trigger',esc(a?.trigger||'Unavailable')],
      ['Allowed records',esc(a?.sources||'Unavailable')],['Dependency',co?link(esc(co.name),'connector/'+co.id):'Unavailable']
    ]),'Record references and the data contract for this workflow.')+
    section('Output and receipt',kv([
      ['Planned output',esc(a?.output||'Unavailable')],['Attempt result',runState(r)],['Required bank approval',esc(a?.approval||'Unavailable')],
      ['Business receipt',esc(c?.receipt||'Check the linked case for the confirmed bank outcome.')],
      ['Supporting evidence',c?link('Open case evidence',cPath(c.id,'evidence')):'Unavailable']
    ]),'Review technical outputs and the recorded bank decision.')+'</div>';
  }
  function runRecord(id,{panel=false}={}){
    const r=allRuns().find(v=>v.id===id);
    if(!r)return null;
    const a=agent(r.agent), c=r.caseId?caseById(r.caseId):null, co=r.connector?connector(r.connector):null;
    const siblings=r.caseId?allRuns().filter(v=>v.caseId===r.caseId):[];
    const trace=r.builderDraftId?section('Execution timeline',r.builderTrace?.length?
      '<ol class="ops-trace">'+r.builderTrace.map(([title,detail],index)=>'<li><span class="ops-stage-dot teal">'+(index+1)+
        '</span><div><strong>'+esc(title)+'</strong><p>'+esc(detail)+'</p></div></li>').join('')+'</ol>':
        empty('No steps are recorded for this run.'),'Recorded '+esc(r.stageLabel||'builder')+' execution'):
      a&&c&&co?runTrace(r,c,a,co,siblings):section('Execution trace',empty('The source record for this run is unavailable.'));
    const canReplay=Boolean(a&&c&&co&&!r.builderDraftId&&(r.stages?.length||['Failed','Blocked'].includes(technicalRunStatus(r))));
    const replay=canReplay?btn(r.stages?.length?'Replay':'Retry','replay-info',r.id,'primary'):'';
    return {title:a?.name||'Agent run',reference:r.id,subtitle:c?.name,
      body:wrap(runHeader(r,a,c,{panel})+'<div class="p5-detail-stack">'+detailBlock('run-trace',trace)+
        detailBlock('run-io',runInputsOutputs(r,a,c,co))+detailBlock('run-cost',runCosts(r,a,c,co))+'</div>'),actions:replay};
  }
  function runDetail(){return runRecord(sub)?.body||runs();}

  window.opsRework={cases,runs,caseDetail,runDetail,caseRecord,runRecord,needsRunAttention};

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
    {id:'customer-support',name:'Customer support resolution',workspace:'service',outcome:'Support requests resolved',rate:.81,agentId:'a05',caseId:'',checks:'Answer sources verified',weight:19},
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
  const entries=state=>[...records,...(state.aiOperations?.events||[]),...(window.phase5Builder?.measurements()||[])];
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
  const seedRecords = [...daily,...individual];
  const latencyDelta = Math.round(1105-seedRecords.reduce((sum,row)=>sum+row.runs*row.latency,0)/totals(seedRecords,'runs'));
  for (const row of seedRecords) {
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
      seedRecords.push(Object.freeze(row));
    }
    if(dayIndex%2===0){
      const workflow=workflows[dayIndex%workflows.length];
      const row=eventRecord('MTR-'+(5900-dayIndex),workflow,modelNames[dayIndex%modelNames.length].id,regions[dayIndex%regions.length].id,date,'15:40:00',dayIndex);
      seedRecords.push(Object.freeze(row));
    }
  }
  seedRecords.push(...shared.map(Object.freeze));
  const records=Object.freeze(window.phase7Budgets.withRetryCharges(window.phase6Data.rebalanceMeter(seedRecords),attributedAgent));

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
 const tabs = [['value','Value'],['spend','Spend'],['budget','Budget'],['workflows','Workflow usage'],['outcomes','Operating outcomes']];
 const commonScopes = ['branch','agent','workflow','region','workspace','model'];
 const budgetWindow = entries => {
  const month=getData().currentDate.slice(0,7);
  const through=entries.reduce((latest,row)=>row.date?.startsWith(month)&&row.date>latest?row.date:latest,getData().currentDate);
  const from=month+'-01';
  const start = reportDayStart(from), end = reportDayStart(through)+86400000;
  const nextMonth = reportDate(start+32*86400000).slice(0,7)+'-01';
  const monthDays = (reportDayStart(nextMonth)-start)/86400000;
  return {from,through,start,end,monthDays,observedDays:(end-start)/86400000};
 };
 const budgetMonthLabel = () => new Intl.DateTimeFormat('en-IN',{
  month:'long',year:'numeric',timeZone:'Asia/Kolkata'
 }).format(new Date(getData().currentDate+'T12:00:00+05:30'));
 const budgetScopeLabel = through => 'Organisation-wide · '+budgetMonthLabel()+' through '+date(through);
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
 const getWorkflowName = id => agent(id)?.builtByBank?agent(id).name:choose(id,id,getData().workflows);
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
  const data = getData(), bounds = budgetWindow(entries), month = data.filterRecords(entries,bounds), totals = data.summarize(month), limits = getBudget(state);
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

 function viewTabs(view,p){
  return '<nav class="aop-tabs" aria-label="Usage &amp; Cost reports">'+tabs.map(([key,label])=>
   '<a href="#'+esc(URL(key,p))+'" '+(key===view?'aria-current="page"':'')+'>'+esc(label)+'</a>').join('')+'</nav>';
 }
 const usageRunPath = p=>{
  const query=new URLSearchParams([...p].filter(([key])=>['period','from','through','bucket','branch','agent','model'].includes(key)));
  if(query.has('model'))query.set('model',getModelName(query.get('model')));
  return 'runs/all'+(query.size?'?'+query:'');
 };
 function meterAgents(){
  const unique=new Map(catalogueAgents().map(a=>[a.id,a]));
  for(const row of (window.phase5Builder?.measurements()||[])){
   const a=agent(row.agentId);
   if(a)unique.set(a.id,a);
  }
  return [...unique.values()];
 }
 function filters(view,p){
  const data = getData(), scoped = readScope(p);
  const entries = {
   branch:[['','All functions'],...branches.map(b=>[b.id,b.short]),['unallocated','Unallocated']],
   agent:[['','All agents'],...meterAgents().filter(a=>!scoped.branch||a.branch===scoped.branch).map(a=>[a.id,a.name])],
   region:[['','All regions'],...data.regions.map(x=>[x.id,x.name])],
   workspace:[['','All workspaces'],...data.workspaces.map(x=>[x.id,x.name])],
   workflow:[['','All workflows'],...data.workflows.map(x=>[x.id,x.name]),...meterAgents().filter(a=>a.builtByBank).map(a=>[a.id,a.name])],
   model:[['','All models'],...data.models.map(x=>[x.id,x.name])]
  };
  const names = {branch:'Function',agent:'Agent',region:'Region',workspace:'Workspace',workflow:'Workflow',model:'Model'};
  const activeScopes = commonScopes;
  const hasFilters = activeScopes.some(key=>Boolean(scoped[key]))||p.has('bucket');
  const route='operations/'+view;
  return '<div class="aop-filters" aria-label="Report scope">'+activeScopes.map(key=>key==='agent'?
   window.renderAgentPicker(meterAgents().filter(a=>!scoped.branch||a.branch===scoped.branch||a.id===scoped.agent),scoped.agent,route):
   '<label class="aop-field"><span>'+names[key]+'</span><select aria-label="'+esc(names[key])+'" data-query="'+key+
    '" data-route="'+route+'">'+opt(entries[key],scoped[key]||'')+'</select></label>').join('')+
   (hasFilters?link('Reset filters',route):'')+'</div>';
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
 function usage(entries,state,p){
  const rows=getScope(entries,p), s=getData().summarize(rows), mode=chartKey(p);
  const controls='<div class="aop-chart-switch" aria-label="Chart measure">'+[['spend','Spend'],['tokens','Tokens']].map(([key,txt])=>'<a href="#'+esc(URL('spend',p,{chart:key==='tokens'?key:null}))+'" '+(key===mode?'aria-current="true"':'')+'>'+txt+'</a>').join('')+'</div>';
  const estimate=estimatedRunScope(p);
  const extraScopes=['workflow','model','region','workspace'].some(key=>p.get(key));
  return window.phase6Value.layers(reportingWindow(p),readScope(p))+filters('spend',p)+tiles([
   ['All AI usage spend',money(s.spendPaise,true),s.pricedRecords?money(s.modelPaise,true)+' model · '+money(s.toolsPaise,true)+' tools and compute':'No priced records in scope','Wallet','','operations/allocation'+(p.size?'?'+p:'')],
   ['Tokens processed',compactTokens(s.tokens),compactTokens(s.cached)+' cached input','Cpu',''],
   ['All AI requests',n(s.runs),n(s.completed)+' completed · '+n(s.incomplete)+' incomplete','Activity','mint'],
   ['Cost per completed run',money(s.costPerCompletedPaise,true),s.unpricedRecords?'Some run charges are unavailable':s.runs?n(Math.round(s.meanLatency))+' ms mean latency':'No recorded runs','BarChart3','amber']])+
   '<aside class="aop-run-estimate"><div><span>Case-linked agent run cost</span><strong>'+
    (estimate.rows.length?money(estimate.cost,true):'Unavailable')+'</strong></div><p>'+
    n(estimate.rows.length)+' priced attempts. Estimates use separate run records.'+
    (extraScopes?' Period, function and agent filters apply to the estimate.':'')+'</p>'+
    actionLink('Inspect Agent Runs',usageRunPath(p))+'</aside>'+
   card(mode==='spend'?'Daily AI spend':'Daily tokens processed',dailyChart(rows,p),controls+btn(icon('Download')+' Export usage CSV','aiops-csv','','aop-secondary'))+
   spendBreakdown(rows,p)+window.phase7Budgets.chargebackView(entries)+
   '<div id="spend-exceptions">'+exceptions(entries,state,p)+'</div>'+
   '<div id="spend-record-source">'+card('Run and charge records','<p>Open Agent Runs to inspect execution activity for this period. The usage CSV includes charge records and their accounting scope.</p>',
      actionLink('Open Agent Runs',usageRunPath(p))+btn(icon('Download')+' Export usage CSV','aiops-csv','','aop-secondary'))+'</div>';
 }

 function budget(entries,state,p){
  const b=budgetDetail(entries,state), status=b.review?pill('Review','amber'):pill('Within limits','mint');
  const month=budgetMonthLabel(), period=reportingWindow(p);
  const selected=getData().summarize(getData().filterRecords(entries,period));
  const comparison=URL('spend',new URLSearchParams(),{from:b.bounds.from,through:b.bounds.through});
  const evaluationButton=btn(icon('FlaskConical')+' Record evaluation','aiops-evaluate','','primary');
  const reason=b.variance>0?money(b.variance)+' projected overage':money(Math.abs(b.variance))+' projected headroom';
  return '<p class="aop-caption">'+esc(budgetScopeLabel(b.bounds.through))+'</p>'+tiles([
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
   ])+(presenterPerson().role==='Bank admin'?btn('Edit budget controls','aiops-budget','','aop-secondary'):''),status)+card('Evaluation allowance',facts([
    ['Monthly allowance',money(b.limits.allowance)],['Spend to date',money(b.evaluationSpend,true)],['Available to spend',money(b.remaining,true)]
   ])+evaluationButton)+'</div>'+window.phase7Budgets.budgetView(entries,p);
 }
 function workflowUsage(entries,p){
  const groups=getData().byWorkflow(getScope(entries,p).filter(row=>row.workflow));
  const rows=groups.map(x=>{
   const workflow=getData().workflows.find(w=>w.id===x.workflow);
   const a=meterAgents().find(a=>a.id===x.workflow);
   const query=new URLSearchParams(p);
   if(workflow?.agentId||a)query.set('agent',workflow?.agentId||a.id);
   return [link(esc(a?.name||getWorkflowName(x.workflow)),URL('workflows',p,{workflow:x.workflow})),
    esc(workflow?getWorkspaceName(workflow.workspace):'Bank-built agents'),n(x.runs),n(x.input),n(x.cached),n(x.output),money(x.spendPaise,true),
    link('Open Agent Runs',usageRunPath(query))];
  });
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
 function exceptions(entries,state,p){
  const budgetRisk=budgetDetail(entries,state), data=getData(), scope=getScope(entries,p), s=data.summarize(scope);
  const groups=data.byWorkflow(scope).filter(group=>group.exceptions).sort((a,b)=>b.exceptions-a.exceptions);
  return '<p class="aop-caption">'+esc(reportingLabel(reportingWindow(p)))+'</p>'+tiles([
   ['Metered exceptions',n(s.exceptions),'Meter records in the selected scope','TriangleAlert','amber'],
   ['Quality checks passed',n(s.checksPassed),'of '+n(s.checks)+' checks','ShieldCheck','mint'],
   ['Monthly budget status',budgetRisk.review?'Review':'Within limits',budgetMonthLabel()+' · '+money(budgetRisk.forecast)+' forecast','Wallet',budgetRisk.review?'amber':'mint','operations/budget']
  ])+card('Metered exceptions by workflow',table(['Workflow','Exceptions','Incomplete runs','Quality checks passed'],groups.map(group=>[
   link(esc(agent(group.workflow)?.name||getWorkflowName(group.workflow)),URL('workflows',p,{workflow:group.workflow})),n(group.exceptions),n(group.incomplete),n(group.checksPassed)+' of '+n(group.checks)
  ])),actionLink('Open evaluations','governance/evaluations'));
 }
 function spendBreakdown(rows,p){
  const data=getData();
  const groups=[
   ['Function',row=>agent(data.attributedAgent(row))?.branch||'unallocated',
    id=>branch(id)?.short||'Unallocated','branch'],
   ['Agent',row=>data.attributedAgent(row)||'unallocated',
    id=>agent(id)?.name||'Unallocated','agent'],
   ['Model',row=>row.model||'unallocated',
    id=>getModelName(id)==='unallocated'?'Unallocated':getModelName(id),'model']
  ];
  const parts=groups.map(([label,keyOf,labelOf,filter])=>{
   const partition=new Map();
   for(const row of rows){
    const key=keyOf(row);
    if(!partition.has(key))partition.set(key,[]);
    partition.get(key).push(row);
   }
   const totals=[...partition].map(([id,items])=>[id,data.summarize(items)])
    .sort((a,b)=>(b[1].spendPaise||0)-(a[1].spendPaise||0));
   const values=totals.map(([id,result])=>{
    const changes=id==='unallocated'&&filter==='agent'?{branch:'unallocated',agent:null}:{[filter]:id};
    if(filter==='branch')changes.agent=null;
    return [link(esc(labelOf(id)),URL('spend',p,changes)),n(result.runs),money(result.spendPaise,true)];
   });
   const columns=[label,'Requests','Metered spend'];
   return card('Spend by '+label.toLowerCase(),
     table(columns,values.slice(0,7))+(values.length>7?'<details class="aop-details"><summary>Show all '+values.length+
       ' entries</summary>'+table(columns,values.slice(7))+'</details>':''));
  });
  return '<div id="spend-breakdown" class="phase5-spend-grid">'+parts.join('')+'</div>';
 }
 function render({sub,params,state}){
  const entries=getEntries(state), p=params||new URLSearchParams();
  const value=window.phase6Value;
  const scope=readScope(p), reportPeriod=reportingWindow(p);
  const view=sub===''?(value.summary(reportPeriod,scope).hasData?'value':'spend'):
   ['value','budget','workflows','outcomes'].includes(sub)?sub:'spend';
  const total=getData().summarize(getScope(entries,p));
  const exceptionAction=view==='spend'?actionLink(n(total.exceptions)+' metered exceptions',URL('exceptions',p)):'';
  const bodies={value:()=>filters('value',p)+value.render(reportPeriod,scope),budget:()=>budget(entries,state,p),
   workflows:()=>workflowUsage(entries,p),outcomes:()=>outcomes(entries,p),spend:()=>usage(entries,state,p)};
  return '<div class="aop-workspace"><header class="aop-header"><h1>Usage &amp; Cost</h1><div class="aop-header-actions">'+
   actionLink('Open Agent Runs',usageRunPath(p))+exceptionAction+'</div></header>'+viewTabs(view,p)+bodies[view]()+'</div>';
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
  if(presenterPerson().role!=='Bank admin')return {toast:'Only the bank admin can edit budget caps.'};
  const b=getBudget(ctx.state);
  return {title:'Edit budget controls',body:'<div class="aop-editor">'+numberField('Monthly cap · ₹','aop-cap',b.cap/100,1,null,.01)+numberField('Spend alert · %','aop-alert',b.alert,1,100,1)+numberField('Evaluation allowance · ₹','aop-allowance',b.allowance/100,0,null,.01)+'<p class="aop-error" id="aop-error" role="alert"></p><div class="actions">'+btn('Save budget','aiops-save-budget','','primary')+btn('Cancel','close-dialog')+'</div></div>'};
 }
 function setError(message){document.getElementById('aop-error').textContent=message;}
 function closeWith(message){document.getElementById('detail-dialog').close();toast(message);}
 function saveBudget(ctx){
  if(presenterPerson().role!=='Bank admin')return {close:true,toast:'Only the bank admin can edit budget caps.'};
  const [cap,alert,allowance]=['aop-cap','aop-alert','aop-allowance'].map(id=>document.getElementById(id));
  if(![cap,alert,allowance].every(el=>el&&el.validity.valid&&el.value.trim()!=='')) {
   setError('Enter a positive cap, an alert from 1% to 100%, and an allowance of zero or more.');return;
  }
  const capPaise=Math.round(cap.valueAsNumber*100), allowancePaise=Math.round(allowance.valueAsNumber*100);
  if(!Number.isSafeInteger(capPaise)||!Number.isSafeInteger(allowancePaise)){setError('Enter a smaller cap or allowance.');return;}
  stateOrCreate(ctx.state).budget={cap:capPaise,alert:alert.valueAsNumber,allowance:allowancePaise};
  audit('Bank budget updated','Usage & Cost',money(capPaise,true)+' cap · '+n(alert.valueAsNumber)+'% alert · '+money(allowancePaise,true)+' evaluation allowance.');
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
 window.aiOpsViews={render,budgetSummary:state=>budgetDetail(getEntries(state),state)};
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
  if(id!=='bank'&&window.phase7Operations?.holdsMcp()){
   check('Customer MCP access','Failed','Customer MCP tools are stopped by an emergency control.');
   return result('Denied','Customer MCP tools are stopped.');
  }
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
  const recordsWorkspaces = new Set(['overview','cases', 'case', 'runs', 'run', 'marketplace', 'agent', 'integrations', 'connector', 'governance', 'infra', 'operations', 'function']);
  const expandedFilters = new Set();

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

  function showSelectedTab(root) {
    if (!mobile.matches) return;
    for (const strip of root.querySelectorAll('.ops-queue-tabs, .pv-tabs, .aop-tabs, .bank-function-sections, .ops-workspace .tabs, .mr-workspace .tabs')) {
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
    showSelectedTab(root);
  };
})();

window.startControlTower();
