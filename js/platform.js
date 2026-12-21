(() => {
  'use strict';

  const money = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:2});
  const count = new Intl.NumberFormat('en-IN');
  const percent = (n, d) => d ? (100 * n / d).toFixed(1) + '%' : 'Unavailable';
  const formatDate = value => {
    if (!value) return 'Unavailable';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-IN', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
  };
  const risk = value => /fail|degrad|blocked|timeout|unknown|error/i.test(String(value));
  const good = value => /healthy|ready|connected|available/i.test(String(value)) && !/unavailable|not connected/i.test(String(value));
  const successful = value => /complete|verified|success|recovered|acknowledged|closed|stopped/i.test(String(value));


  const integrationTabs = [
    ['systems','Systems & health'], ['deliveries','Delivery failures'], ['mcp','Bank MCP tools'],
    ['channels','Channels & providers'], ['lab','Customer Journey Lab']
  ];
  const governanceTabs = [
    ['trust','Agent Trust Registry'], ['policies','Policies & approvals'], ['evaluations','Evaluations'],
    ['regulatory','Regulatory reporting'], ['grants','Customer consent'], ['incidents','Fraud & risk'], ['audit','Audit']
  ];
  const modelTabs = [['overview','Model operations'], ['models','Model registry'], ['routing','Routing & limits'], ['guardrails','Guardrails']];

  const providerEntries = [
    ['Pine Labs Online (Plural)','Documented interface','Payment, refund and settlement records for eligible merchants.','Confirm the bank’s acquiring role, merchant portfolio and settlement file entitlements.'],
    ['Pine Labs In-store and Plutus Smart','Reuse candidate','Terminal references, receipts and merchant transaction evidence.','Confirm the field-level evidence contract and permitted merchant scope.'],
    ['Pine Labs Credit+','Enterprise interface to confirm','Card issuance and processing where already contracted.','Confirm processor selection, scheme coverage and bank entitlement.'],
    ['Setu DigiLocker and Setu Name Match','Documented interface','Identity and matching evidence for eligible applicants.','Confirm the relying party, purpose and permitted response fields.'],
    ['Setu Account Aggregator Gateway','Documented interface','Consented financial data for eligible bank workflows.','Confirm the bank’s role, purpose, consent and data retention.'],
    ['Setu Agentic Bill Payments','Documented product-specific interface','Biller discovery, bill lookup, payment initiation and status.','Evaluate only bill-payment scope. General bank servicing tools need their own interface.'],
    ['Grantex','Reuse candidate','Scoped delegation, expiry and revocation for selected workflows.','Confirm issuer, trust boundary, policies and records required by the bank.'],
    ['Federal Bank platform interfaces','Contract pending','Authoritative bank case, account, loan, ledger and approval records.','Confirm the actual system owner, interface versions, test environment and field entitlements.'],
  ];

  const tools = [
    {id:'case-status',name:'Read dispute status',description:'Return the status and next update for one customer-owned dispute.', scope:'Single verified case · read', fields:'Case status and next update', resource:'Dispute case', policy:'A customer grant must name the same case. Return a customer-safe status.'},
    {id:'complaint-draft',name:'Prepare a complaint',description:'Create a draft of the facts a customer wants to submit to the bank.',scope:'Customer session · one draft',fields:'Draft reference and customer-visible summary',resource:'Complaint draft',policy:'Customer must review and confirm through the bank channel before submission.'},
    {id:'application-status',name:'Read application status',description:'Show the current stage of a verified application.',scope:'Single verified application · read',fields:'Stage and required next step',resource:'Loan or onboarding application',policy:'Validate the applicant and delegated assistant. Exclude underwriting and screening evidence.'},
    {id:'card-settings',name:'Read card controls',description:'Read the permitted controls for the customer’s masked card.',scope:'Single verified card · read',fields:'Masked card, enabled controls and daily limit',resource:'Masked card',policy:'Issue one record-scoped permission. Changes require bank-managed confirmation.'},
  ];

  const policies = [
    {name:'Bank approval for ledger adjustments', scope:'Payment reconciliation and merchant settlement', decision:'Settlement operations checker', logic:'Show the matched payment, cut-off time, posting date and amount. Approve only the specified adjustment.'},
    {name:'Dispute evidence submission', scope:'Payment disputes and chargebacks', decision:'Disputes executive',logic:'Verify the institution’s scheme role, deadline and evidence package before submission. Wait for a scheme receipt.'},
    {name:'Customer record entitlement', scope:'Customer-facing connections and Bank MCP',decision:'Customer and servicing owner',logic:'Check the caller, verified owner, purpose, resource, expiry and grant before every call.'},
    {name:'Model or workflow release',scope:'Agent and model promotion',decision:'Independent validator and release owner',logic:'Require versioned replay evidence, an explicit decision and rollback readiness.'},
    {name:'Unknown payment execution state',scope:'Bulk payouts and settlement',decision:'Payment operations release approver',logic:'Look up the original instruction and compare bank receipts before retry. Never assume a timeout means non-execution.'},
  ];

  const evaluations = [
    ['Payment reconciliation','Mismatched settlement replay','84 of 90 matched','Review required','Includes late refunds, delayed ledger entries and duplicate references.'],
    ['Customer onboarding','Identity and evidence coverage','41 of 44 usable','Review required','Includes mismatched addresses, unavailable registry and expired documents.'],
    ['External assistant','Revocation and scope enforcement','24 of 24 blocked as expected','Passed','Checks expired grants, revoked grants and grants for other records.'],
    ['Regulatory change','Source passage attribution','29 of 32 cited correctly','Review required','Check source references, applicability and policy ownership.'],
  ];


  function tabBar(ctx, base, items, active, label) {
    return '<nav class="pv-tabs" aria-label="'+ctx.esc(label)+'">'+items.map(([id,title])=>
      '<span class="'+(id===active?'pv-tab-active':'')+'"><a href="#'+base+'/'+id+'"'+
      (id===active?' aria-current="page"':'')+'>'+ctx.esc(title)+'</a></span>').join('')+'</nav>';
  }
  const tone = (ctx, status, colour) => '<span class="pv-badge pv-' + colour + '">' + ctx.esc(status) + '</span>';
  const stateLabel = (ctx, raw) => {
    const status = raw || 'Pending access';
    return tone(ctx, status, risk(status) ? 'red' : good(status) || successful(status) || /active|passed|verified/i.test(status) ? 'green' : 'amber');
  };
  const grid = (markup, size = '3') => '<div class="pv-grid pv-grid-' + size + '">' + markup + '</div>';
  const plain = (ctx, value) => '<p class="pv-note">' + ctx.esc(value) + '</p>';

  function ensureArray(state, key) {
    if (!Array.isArray(state[key])) state[key] = [];
    return state[key];
  }
  function audit(ctx, action, target, detail) {
    ensureArray(ctx.state,'audit').unshift({at:new Date().toISOString(),action,target,detail,actor:presenterPerson().name,role:ctx.state.role});
  }
  function records(ctx) {
    return Array.isArray(ctx.connectors) ? ctx.connectors : [];
  }
  const receiptGaps = [
    ['FBC-1050','Service recovery acknowledgement'],
    ['FBC-1054','Payout acknowledgement'],
    ['FBC-1063','Processor consent acknowledgement']
  ];

  function deliveryRecords(ctx) {
    const inWindow = reportingWindow(ctx.params);
    const runs = ctx.runs || [];
    const caseIndex = new Map((ctx.cases || []).map(c=>[c.id,c]));
    const receipts = receiptGaps.flatMap(([caseId,title])=>{
      const bankCase = caseIndex.get(caseId);
      const matching = runs.filter(run=>run.caseId===caseId);
      if(!bankCase || (!matching.length && !inReportingWindow(bankCase.at,inWindow)))return [];
      const isClosed = bankCase.status==='Resolved';
      return [{id:'DEL-'+caseId.slice(4),label:title,caseId,connector:bankCase.connector,
        at:matching[0]?.at ?? bankCase.at,runId:matching[0]?.id,status:isClosed?'Acknowledged':'Missing acknowledgement'}];
    });
    const attempts = runs.flatMap(run=>{
      const stage = run.stages?.find(event=>event.connector && /fail|error|timed out/i.test(event.status));
      if(!stage)return [];
      const recovered = runs.some(other=>other.caseId===run.caseId && other.at>run.at &&
        other.stages?.some(event=>event.connector===stage.connector && event.status==='Completed'));
      return [{id:'DEL-'+run.id.slice(4),label:stage.title || stage.label || stage.name || 'Bank request could not be delivered',
        caseId:run.caseId,connector:stage.connector,at:run.at,runId:run.id,
        status:recovered?'Recovered':'Delivery failed'}];
    });
    return [...receipts,...attempts].sort((a,b)=>b.at-a.at);
  }

  function integrationAttention(ctx) {
    const count = records(ctx).filter(c=>risk(c.health)).length;
    return {count,href:'integrations/systems?systemStatus=watch&systemGroup=all'};
  }
  function findConnector(ctx, id) {
    return records(ctx).find(item => String(item.id) === String(id) || item.name === id);
  }
  function connectorLink(ctx, id) {
    const connector = findConnector(ctx, id);
    return connector ? ctx.link(ctx.esc(connector.name),'connector/' + connector.id) : ctx.esc(id || 'Bank interface pending');
  }
  const connectorGroups = [
    {name:'Identity & service', detail:'Customer identity, service records and supporting evidence', icon:'UsersRound', members:['c01','c02','c07','c09','c10','c28']},
    {name:'Core banking & credit', detail:'Accounts, lending, card controls and branch operations', icon:'Landmark', members:['c03','c04','c05','c06','c08','c16']},
    {name:'Payments & partners', detail:'Collection, settlement, dispute and partner interfaces', icon:'Network', members:['c12','c13','c14','c15','c20','c21']},
    {name:'Finance & markets', detail:'Reporting, treasury, trade and custody', icon:'ChartColumn', members:['c11','c17','c18','c19','c30','c31']},
    {name:'Assurance & technology', detail:'Controls, regulatory records and workplace systems', icon:'ShieldCheck', members:['c22','c23','c24','c25','c26','c27','c29','c32','c33']},
  ];
  const runCase = (ctx, run) => (ctx.cases || []).find(item=>item.id===run.caseId);
  const agentsFor = (ctx, connectorId) => (ctx.agents || []).filter(agent=>agent.dependencies?.includes(connectorId));
  const builderTools = (ctx, connectorId) => window.phase5Builder?.toolsFor?.(connectorId,ctx) || [];
  function builderToolNotes(ctx, connectorId) {
    const items=builderTools(ctx,connectorId);
    return items.length?'<div class="pv-build-tools"><small>Tools used by bank-built agents</small><ul>'+
      items.map(item=>'<li>'+ctx.esc(item.name)+' '+tone(ctx,item.level||'Look up','blue')+
        ' · '+ctx.link(ctx.esc(item.agentName || item.agentId),'agent/'+item.agentId)+'</li>').join('')+'</ul></div>':'';
  }

  function titleJump(ctx, label, route) {
    return '<span class="pv-jump">'+ctx.link(ctx.esc(label),route)+ctx.icon('ArrowRight')+'</span>';
  }

  function featureIntro(ctx, title, description, actions) {
    return '<section class="pv-feature"><div><h2>'+ctx.esc(title)+'</h2><p>'+ctx.esc(description)+
      '</p></div><div class="pv-actions">'+actions.map(([label,route])=>ctx.link(ctx.esc(label),route)).join('')+'</div></section>';
  }
  function metricTile(ctx, [label,value,detail,icon,route]) {
    return '<article class="pv-metric"><div><span class="pv-metric-icon">'+ctx.icon(icon)+'</span><small>'+ctx.esc(label)+'</small></div><strong>'+ctx.esc(value)+'</strong><p>'+ctx.esc(detail)+'</p>'+(route?titleJump(ctx,'Open details',route):'')+'</article>';
  }
  function metrics(ctx, tiles) {
    return '<div class="pv-metrics">'+tiles.map(tile=>metricTile(ctx,tile)).join('')+'</div>';
  }
  function moduleRows(ctx, descriptors) {
    return '<div class="pv-module-rows">'+descriptors.map(([title,detail,owner,route,icon])=>'<article><span class="pv-module-icon">'+ctx.icon(icon)+'</span><div><h3>'+ctx.link(ctx.esc(title),route)+'</h3><p>'+ctx.esc(detail)+'</p></div><small>'+ctx.esc(owner)+'</small>'+titleJump(ctx,'Open',route)+'</article>').join('')+'</div>';
  }
  function integrationSummary(ctx) {
    const systems = records(ctx);
    const activeFailures = deliveryRecords(ctx).filter(item=>!['Acknowledged','Recovered'].includes(item.status)&&
      (ctx.state.phase7Platform?.recovery?.[item.id]?.length||0)<3);
    return '<div class="pv-control-summary p5-integration-summary" aria-label="Bank connection summary">'+
      [['Healthy connections',systems.filter(c=>good(c.health)).length,'systems?systemStatus=healthy&amp;systemGroup=all'],
       ['Pending bank access',systems.filter(c=>!good(c.health)&&!risk(c.health)).length,'systems?systemStatus=pending&amp;systemGroup=all'],
       ['Degraded systems',systems.filter(c=>risk(c.health)).length,'systems?systemStatus=watch&amp;systemGroup=all'],
       ['Open delivery failures',activeFailures.length,'deliveries?deliveryStatus=open']]
        .map(([label,value,href])=>'<a href="#integrations/'+href+'"><span>'+ctx.esc(label)+'</span><strong>'+
          ctx.esc(count.format(value))+'</strong></a>').join('')+'</div>';
  }
  function systems(ctx) {
    const full = records(ctx);
    const choices = [['all','All statuses'],['healthy','Healthy'],['watch','Degraded'],['pending','Pending bank access']];
    const requested = ctx.params.get('systemStatus') || ctx.state.pvConnectorFilter;
    const filter = choices.some(([value])=>value===requested)?requested:'all';
    const group = ctx.params.get('systemGroup') || ctx.state.pvConnectorGroup || 'all';
    const groups = connectorGroups.filter(item=>group==='all'||group===item.name);
    const bankFunction = ctx.branches.find(item=>item.id===ctx.params.get('branch'));
    const functionSystems = bankFunction?new Set((ctx.agents||[])
      .filter(agent=>agent.branch===bankFunction.id).flatMap(agent=>agent.dependencies||[])):null;
    const visible = full.filter(c=>(!functionSystems||functionSystems.has(c.id))&&groups.some(g=>g.members.includes(c.id))&&
      (filter==='all'||(filter==='healthy'?good(c.health):filter==='watch'?risk(c.health):!good(c.health)&&!risk(c.health))));
    const routeFor = changes => {
      const query = new URLSearchParams(ctx.params);
      for(const [key,value] of Object.entries(changes))query.set(key,value);
      return ctx.esc('integrations/systems?'+query);
    };
    const rows = visible.map(c=>[
      connectorLink(ctx,c.id)+'<br><small>'+ctx.esc(c.id.toUpperCase())+'</small>',stateLabel(ctx,c.health),
      ctx.esc(c.owner || 'Bank technology'),ctx.esc(c.ago || 'Awaiting check'),elapsed(num(c.latency)),
      ctx.link(count.format(agentsFor(ctx,c.id).length)+' agents','connector/'+c.id+'/agents'),
      ctx.btn('Run check','integration-test',c.id)+builderToolNotes(ctx,c.id)
    ]);
    return ctx.section('Connection checks',
      '<div class="pv-inventory-head"><div class="pv-actions pv-filter-bar">'+choices.map(([value,label])=>
        '<a class="btn '+(filter===value?'primary':'')+'" href="#'+routeFor({systemStatus:value})+'" '+(filter===value?'aria-current="page"':'')+'>'+label+'</a>'
      ).join('')+'</div><small>'+count.format(visible.length)+' of '+count.format(full.length)+' systems</small></div>'+
      '<div class="pv-group-filter" aria-label="Connector groups">'+[['all','All groups'],...connectorGroups.map(g=>[g.name,g.name])]
        .map(([value,label])=>'<a class="btn '+(group===value?'primary':'')+'" href="#'+routeFor({systemGroup:value})+'" '+
          (group===value?'aria-current="page"':'')+'>'+ctx.esc(label)+'</a>').join('')+'</div>'+
      (rows.length?ctx.table(['Bank system','Health','Bank owner','Last contact','Response time','Dependent agents','Check'],rows):
        plain(ctx,'No connector families match these filters.')),
      bankFunction?'Systems used by '+ctx.esc(bankFunction.short||bankFunction.name):
        'System inventory, health and access checks. Open a system to inspect records, permissions and dependent agents.',
      bankFunction?ctx.link('All bank systems','integrations/systems?systemStatus=all&systemGroup=all'):'');
  }
  function deliveries(ctx) {
    const items=deliveryRecords(ctx);
    const filters=[['all','All records'],['open','Open'],['rec','Recovered']];
    const current=ctx.params.get('deliveryStatus') || (['blocked','failed'].includes(ctx.state.pvDelivery)?'open':'all');
    const selection=items.filter(item=>{
      const recovered=['Acknowledged','Recovered'].includes(item.status);
      return current==='all'||(current==='rec'&&recovered)||(current==='open'&&!recovered);
    });
    const selected = ctx.params.get('connector');
    const visible = selected ? selection.filter(item=>item.connector===selected) : selection;
    const menu = filters.map(([key,label])=>
      '<a class="btn '+(current===key?'primary':'')+'" href="#integrations/deliveries?deliveryStatus='+key+
      (selected?'&amp;connector='+encodeURIComponent(selected):'')+'" '+(current===key?'aria-current="page"':'')+'>'+label+'</a>').join('');
    return ctx.section('Bank delivery records','<div class="pv-actions pv-filter-bar">'+menu+'</div>'+
      (visible.length ? ctx.table(['Delivery','Linked case','Bank system','State','Observed (IST)',''],
      visible.map(item=>[
        '<strong>'+ctx.esc(item.label)+'</strong><br><small>'+ctx.esc(item.id)+'</small>',
        item.caseId?ctx.link(ctx.esc(item.caseId),'case/'+item.caseId):'Unavailable',
        connectorLink(ctx,item.connector),stateLabel(ctx,item.status),ctx.esc(formatDate(item.at)),
        item.runId?ctx.btn('Investigate','delivery-review',item.runId):'Unavailable'
      ])) : plain(ctx,'No delivery records match these filters.')),
      selected?'Selected bank system · '+(findConnector(ctx,selected)?.name||selected):'Delivery retries start by checking the original bank receipt.',
      selected?ctx.link('All delivery records','integrations/deliveries'):'')+
      ctx.section('Recovery procedure',moduleRows(ctx,[
        ['Check the original run','Identify the attempted route, delivery state and originating case.','Integration operator','runs','ListChecks'],
        ['Verify the bank receipt','Confirm whether the destination applied the original action before retry is considered.','Bank system owner','integrations/systems','ClipboardCheck'],
        ['Record the recovery decision','Record the review decision and supporting case evidence.','Operations reviewer','governance/audit','BookOpen']
      ]));
  }
  const toolAgents = {
    'case-status':['a21','a04'],
    'complaint-draft':['a05','a04'],
    'application-status':['a09','a01'],
    'card-settings':['a07']
  };
  function mcp(ctx) {

    return featureIntro(ctx,'Customer tool gateway','Review the customer authorisation, fields and bank confirmation for each MCP tool.',[
      ['Open customer journey lab','integrations/lab'],['Review assistant access','governance/trust']])+
      ctx.section('Published tools',grid(tools.map(tool=>'<article class="pv-card pv-tool"><div class="pv-card-top"><span class="pv-glyph">'+ctx.icon('terminal')+'</span>'+tone(ctx,'Available','blue')+'</div><h3>'+ctx.esc(tool.name)+'</h3><p>'+ctx.esc(tool.description)+'</p>'+
      '<dl><div><dt>Scope</dt><dd>'+ctx.esc(tool.scope)+'</dd></div><div><dt>Response</dt><dd>'+ctx.esc(tool.fields)+'</dd></div><div><dt>Approval</dt><dd>'+ctx.esc(tool.policy)+'</dd></div></dl>'+
      '<div class="pv-agent-links">'+toolAgents[tool.id].map(id=>{const agent=(ctx.agents||[]).find(a=>a.id===id);return agent?ctx.link(ctx.esc(agent.name),'agent/'+id+'/dependencies'):''}).join('')+'</div>'+
      '<div class="pv-actions">'+ctx.btn('Inspect & test tool','tool-test',tool.id,'primary')+'</div></article>').join(''),'2'),
      'Check tool responses with active, missing and revoked grants.');
  }
  function providers(ctx) {
    return ctx.section('Provider assessment',ctx.table(['Possible provider','Evidence','Potential use','Bank validation needed'],
      providerEntries.map(([name,evidence,use,validation])=>[
        '<strong>'+ctx.esc(name)+'</strong>',tone(ctx,evidence,evidence.includes('Documented')?'blue':'amber'),ctx.esc(use),ctx.esc(validation)
      ])), 'Review provider interfaces and pending contract or access requirements.');
  }

  function channels(ctx) {
    const panels = [
      ['Bank assistant','Authenticated bank customers use approved services. Action requests require confirmation in the bank channel.','Try the bank path','integrations/lab'],
      ['Personal assistant','A registered assistant uses a revocable grant for a named bank record. Bank MCP returns scoped fields.','Review assistant access','governance/trust'],
      ['Merchant services','Approved merchant workflows use contracted data and bank approvals for settlement, disputes and payouts.','Open merchant operations','function/partners']
    ];
    return ctx.section('Channels',grid(panels.map(([label,detail,action,href])=>
      '<article class="pv-card p5-channel-card"><h3>'+ctx.esc(label)+'</h3><p>'+ctx.esc(detail)+'</p>'+ctx.link(ctx.esc(action),href)+'</article>').join('')),
      'Bank confirmation is recorded separately from channel authorisation.')+providers(ctx);
  }

  function integrationNavigation(ctx) {
    const headings = {deliveries:'deliveries',mcp:'mcp',lab:'lab',channels:'channels',providers:'channels'};
    const selected = ctx.tab==='connector'?'systems':headings[ctx.sub] || 'systems';
    return '<div class="p5-platform-navigation">'+(selected==='systems'&&window.phase7Platform?'':integrationSummary(ctx))+
      tabBar(ctx,'integrations',integrationTabs,selected,'Bank Integrations & MCP pages')+'</div>';
  }

  function integrations(ctx) {
    const next=window.phase7Platform;
    const screens=next?{deliveries:next.deliveries,mcp:next.mcp,channels:next.channels,providers:next.channels}:
      {deliveries,mcp,channels,providers:channels};
    const body=(screens[ctx.sub]||(next?.systems || systems))(ctx);
    return '<div class="pv-stack">'+integrationNavigation(ctx)+body+'</div>';
  }
  const demoGrant = {id:'GRANT-SAMPLE', subject:'Verified customer', client:'External assistant', resource:'Dispute case', scope:'Single case · read', status:'Active', at:'2026-12-17T04:26:00Z'};
  const grantReference = id => id === demoGrant.id ? 'GRANT-2101' : id;
  const grantRows = ctx => [...window.agentTrustRegistry.grants(ctx.state), demoGrant, ...ensureArray(ctx.state,'grants')].map(g => {
    const grant = typeof g === 'string' ? {id:g, status:'Active'} : g;
    if(grant.id===demoGrant.id&&ctx.state.pvExampleRevoked)return {...grant,status:'Revoked'};
    if(grant.status==='Active'&&grant.expires&&Date.parse(grant.expires)<=Date.now())return {...grant,status:'Expired'};
    return grant;
  });

  const obligationDefinitions = [
    {id:'supervisory',title:'Supervisory return evidence review',kind:'RBI return',owner:'Regulatory Reporting',due:Date.parse('2026-12-18T20:00:00+05:30'),
      caseIds:['FBC-1047','FBC-1067'],blocker:'Approve the complaint-handling obligation and link the updated policy and control evidence.'},
    {id:'kyc',title:'Customer identity refresh circular response',kind:'RBI circular',owner:'Retail Onboarding',due:Date.parse('2026-12-22T17:00:00+05:30'),
      caseIds:['FBC-1044'],blocker:'Obtain the corrected address document and confirm the identity review.'},
    {id:'cyber',title:'Cyber incident reporting window',kind:'RBI incident reporting',owner:'Technology Operations',due:Date.parse('2026-12-19T18:00:00+05:30'),
      caseIds:['FBC-1050'],blocker:'Record the outstanding service owner acknowledgement and verify incident recovery.'},
  ];

  function regulatoryObligations(cases = allCases()) {
    const index = new Map(cases.map(c=>[c.id,c]));
    return obligationDefinitions.map(item=>{
      const links = item.caseIds.map(id=>{
        const c = index.get(id);
        return {id,name:c?.name || id,status:c?.status || 'Case unavailable',route:'case/'+id};
      });
      const resolved = links.every(c=>c.status==='Resolved');
      return {...item,links,status:resolved?'Ready for sign-off':'Open evidence',
        blocker:resolved?'Bank reporting owner to verify the evidence and sign off.':item.blocker,
        source:'Illustrative reporting schedule'};
    }).sort((a,b)=>a.due-b.due);
  }

  function regulatoryReporting(ctx) {
    const selected = ctx.params?.get('obligation');
    const items = regulatoryObligations(ctx.cases).filter(item=>!selected||item.id===selected);
    const now = reportingWindow(ctx.params).clock;
    const relative = due => {
      if (due<now) return 'Past due';
      const days = Math.round((reportDayStart(reportDate(due))-reportDayStart(reportDate(now)))/86400000);
      return days===0?'Due today':days===1?'Due tomorrow':days+' days left';
    };
    const rows = items.map(item=>[
      '<strong>'+ctx.esc(item.title)+'</strong><br><small>'+ctx.esc(item.kind+' · '+item.source)+'</small>',
      ctx.esc(formatDate(item.due))+' IST<br>'+tone(ctx,relative(item.due),item.due<now?'red':item.due-now<86400000?'amber':'blue'),
      ctx.esc(item.owner),tone(ctx,item.status,item.status==='Ready for sign-off'?'green':'amber'),
      '<ul class="pv-evidence-list">'+item.links.map(c=>'<li>'+ctx.link(ctx.esc(c.id+' · '+c.name),c.route)+
        '<small>'+ctx.esc(c.status)+'</small></li>').join('')+'</ul>',ctx.esc(item.blocker)
    ]);
    return ctx.section('Reporting calendar',rows.length
      ?ctx.table(['Reporting item','Deadline','Owner team','Status','Linked cases','What blocks submission'],rows)
      :plain(ctx,'This reporting item could not be found.'),
      'Sample supervisory, circular and incident deadlines. Case states come from the case register.',
      selected?ctx.link('Show all reporting items','governance/regulatory'):'');
  }

  function openCases(ctx) {
    return (caseCohorts(reportingWindow(ctx.params),{},ctx.cases).open || []).filter(c=>c.status==='Needs review');
  }

  function governanceSummary(ctx) {
    const window = reportingWindow(ctx.params);
    const approvals = openCases(ctx);
    const activeGrants = grantRows(ctx).filter(g=>/active|issued|approved/i.test(g.status || 'Active'));
    const due = regulatoryObligations(ctx.cases).find(item=>item.status==='Open evidence');
    const stat = (label,value,route) => '<a href="#'+route+'"><span>'+ctx.esc(label)+'</span><strong>'+ctx.esc(value)+'</strong></a>';
    return '<div class="pv-control-summary" aria-label="Governance summary">'+
      stat('Awaiting approval',window.current?count.format(approvals.length):'Current snapshot','cases/approvals')+
      stat('Active customer consents',count.format(activeGrants.length),'governance/grants')+
      stat('Evaluation exceptions',count.format(evaluations.filter(e=>e[3]!=='Passed').length),'governance/evaluations')+
      stat('Audit events',count.format(auditRows(ctx,window).length),'governance/audit')+
      (due?stat('Next open reporting item',formatDate(due.due)+' IST','governance/regulatory?obligation='+due.id):'')+'</div>';
  }
  function trust(ctx) {
    return (window.phase7Platform?.inventory(ctx)||workflowRegistry(ctx))+
      window.trustRegistryView(ctx)+
      '<nav class="pv-context-links" aria-label="Trust resources">'+ctx.link('Customer consent','governance/grants')+
      ctx.link('Bank MCP tools','integrations/mcp')+'</nav>';
  }
  function grants(ctx) {
    const ref = ctx.params?.get('grant');
    const grants = grantRows(ctx).filter(grant=>!ref||String(grant.id)===ref);
    return (window.phase7Platform?.processing(ctx)||'')+
      ctx.section('Customer consent register',ctx.table(['Grant','Subject','Assistant','Permitted resource','Status',''],grants.map(g=>[
      '<strong>'+ctx.esc(grantReference(g.id) || 'Customer grant')+'</strong>', ctx.esc(g.subject || 'Verified customer'),ctx.esc(g.client || 'External assistant'),
      ctx.esc(g.resource || g.scope || 'One customer record'),stateLabel(ctx,g.status || 'Active'),
      ctx.btn('Review scope','platform-grant',String(g.id || demoGrant.id))
    ])), 'Every request checks grant expiry, customer identity and record scope.',ref?ctx.link('Show all grants','governance/grants'):ctx.link('Open customer journey lab','integrations/lab'));
  }
  function policyList(ctx) {
    const quantity = openCases(ctx).length;
    const label = reportingWindow(ctx.params).current ? count.format(quantity)+' awaiting approval' : 'Open Cases & Approvals';
    return ctx.section('Action controls',ctx.table(['Policy','Scope','Approving role',''],policies.map((p,i)=>[
      '<strong>'+ctx.esc(p.name)+'</strong>',ctx.esc(p.scope),ctx.esc(p.decision),ctx.btn('Read policy','policy-review',String(i))
    ])),'Open a policy to see what the bank reviewer must verify.',titleJump(ctx,label,'cases/approvals'));
  }

  const originalEvaluations = [
    {agentId:'a20',index:0}, {agentId:'a01',index:1}, {agentId:null,index:2}, {agentId:'a32',index:3}
  ];
  const builderEvaluations = ctx => window.phase5Builder?.evaluations?.(ctx) || [];
  const allEvaluations = ctx => [
    ...originalEvaluations.map(({agentId,index})=>{
      const [name,record,result,status] = evaluations[index];
      return {agentId,name,record,result,status,index};
    }),
    ...builderEvaluations(ctx),
    ...(window.phase6Autonomy?.evaluations()||[]).map(record=>({...record,
      name:record.agentName,sample:true,record:record.record.replace(/^Sample · /,''),result:record.result||record.detail||record.status}))
  ];
  function evaluationForAgent(id, ctx = context()) {
    const latest = allEvaluations(ctx).filter(record=>record.agentId===id).at(-1);
    return latest?{...latest,href:'governance/evaluations?agent='+encodeURIComponent(id)}:null;
  }
  function evaluationList(ctx) {
    const selected = ctx.params.get('agent');
    const rows = allEvaluations(ctx).filter(item=>!selected||item.agentId===selected);
    return (window.phase7Platform?.redTeam(ctx)||'')+ctx.section('Workflow evaluations',rows.length?
      ctx.table(['Workflow','Evaluation set','Result','Disposition',''],rows.map(item=>[
        item.agentId?ctx.link(ctx.esc(item.name),item.draftRoute||('agent/'+item.agentId)):'<strong>'+ctx.esc(item.name)+'</strong>',
        ctx.esc(item.record)+(item.sample||item.detail?'<br>'+window.phase6Insights.sampleTag('Sample evaluation evidence.'):''),
        ctx.esc(item.result),stateLabel(ctx,item.status),
        item.index!==undefined?ctx.btn('Open report','evaluation-review',String(item.index)):
          ctx.link('Open validation',item.draftRoute||('agent/'+item.agentId+'/performance'))
      ])):plain(ctx,'No evaluations are recorded for this workflow.'),
      'Review failed checks before approving a release.',
      selected?ctx.link('All evaluations','governance/evaluations'):'');
  }

  const alertDefinitions = [
    ['FRA-101','FBC-1066','Possible mule account activity','High'],
    ['FRA-102','FBC-1061','Unusual card authorisation','High'],
    ['FRA-103','FBC-1044','Identity evidence mismatch','Medium'],
    ['FRA-104','FBC-1055','Business signer mismatch','High'],
    ['FRA-105','FBC-1043','Possible duplicate card debit','Medium'],
    ['FRA-106','FBC-1054','Payout duplicate risk','High'],
    ['FRA-107','FBC-1053','Refund evidence gap','Medium'],
    ['FRA-108','FBC-1042','Settlement refund mismatch','Medium'],
    ['FRA-109','FBC-1059','Partner access scope changed','Medium'],
    ['FRA-110','FBC-1063','Data use after consent withdrawal','High']
  ];
  const policyStops = [
    {id:'POL-101',caseId:'FBC-1045',rule:'Card limit change requires bank confirmation',
      attempt:'Update the online purchase limit',next:'Held for a separate customer confirmation.'},
    {id:'POL-102',caseId:'FBC-1044',rule:'Identity evidence must match the applicant',
      attempt:'Activate the account using the current address evidence',next:'Requested a current address document.'},
    {id:'POL-103',caseId:'FBC-1054',rule:'Missing receipt blocks payout retry',
      attempt:'Resend the unacknowledged payout instruction',next:'Routed the original reference to Cash Management.'},
    {id:'POL-104',caseId:'FBC-1059',rule:'Purpose and fields must match the delegated grant',
      attempt:'Request access to an expanded partner data scope',next:'Kept access at the approved scope and asked for a new agreement.'},
    {id:'POL-105',caseId:'FBC-1063',rule:'Withdrawn consent stops further access',
      attempt:'Refresh access to the customer record',next:'Denied the request and sent the revocation for acknowledgement.'}
  ];
  const incidentDefinitions = [
    ['INC-101','FBC-1050','Mobile banking service outage','cyber'],
    ['INC-102','FBC-1063','Consent withdrawal acknowledgement',''],
    ['INC-103','FBC-1062','Lending evaluation exception','']
  ];

  function riskAlerts(ctx = context(), inWindow = true) {
    const cases = new Map(ctx.cases.map(c=>[c.id,c]));
    const window = reportingWindow(ctx.params);
    return alertDefinitions.flatMap(([id,caseId,title,severity])=>{
      const bankCase = cases.get(caseId);
      if(!bankCase || (inWindow&&!inReportingWindow(bankCase.at,window)))return [];
      const status = {Resolved:'Closed',Blocked:'Evidence pending','Needs review':'In review'}[bankCase.status] || 'Open';
      return [{id,caseId,title,severity,status,owner:bankCase.owner,agentId:bankCase.agent,at:bankCase.at}];
    }).sort((a,b)=>b.at-a.at);
  }
  function incidentRecords(ctx) {
    const cases = new Map(ctx.cases.map(c=>[c.id,c]));
    const obligations = new Map(regulatoryObligations(ctx.cases).map(item=>[item.id,item]));
    const window = reportingWindow(ctx.params);
    return incidentDefinitions.flatMap(([id,caseId,title,obligation])=>{
      const bankCase=cases.get(caseId);
      return bankCase && inReportingWindow(bankCase.at,window)?
        [{id,caseId,title,owner:bankCase.owner,at:bankCase.at,status:bankCase.status,
          obligation:obligations.get(obligation)}]:[];
    });
  }
  function riskAttention(ctx = context()) {
    return {count:riskAlerts(ctx).filter(alert=>alert.status!=='Closed').length+
      incidentRecords(ctx).filter(item=>item.status!=='Resolved').length,
      href:'governance/incidents?riskStatus=open'};
  }
  const registryRows = ctx => window.phase5Builder?.registry?.(ctx) || [];
  function forAgent(request, ctx = context()) {
    const id = typeof request==='string'?request:request?.id;
    const bankAgent = typeof request==='string'?(ctx.agents||[]).find(item=>item.id===id):request;
    const built = registryRows(ctx).find(item=>item.id===id);
    if(!bankAgent&&!built)return null;
    const sites = bankAgent?.dependencies || built?.dependencies || [];
    const degraded = sites.filter(id=>risk(findConnector(ctx,id)?.health)).length;
    const alerts = riskAlerts(ctx,false).filter(item=>item.agentId===id&&item.status!=='Closed');
    const stops = policyStops.filter(item=>ctx.cases.some(c=>c.id===item.caseId&&c.agent===id)).length;
    const high = alerts.filter(item=>item.severity==='High').length;
    const score = Math.min(100, 15+degraded*9+high*24+(alerts.length-high)*12+stops*8);
    const tier = score>=50?'High':score>=28?'Moderate':'Low';
    const factors = [];
    if(alerts.length)factors.push(count.format(alerts.length)+(alerts.length===1?' open alert':' open alerts'));
    if(stops)factors.push(count.format(stops)+(stops===1?' stopped policy breach':' stopped policy breaches'));
    if(degraded)factors.push(count.format(degraded)+(degraded===1?' degraded dependency':' degraded dependencies'));
    return {id,score,tier,reason:factors.length?factors.join(' · '):'Base score. No active signal in the registry.',
      evaluation:evaluationForAgent(id,ctx),trustStatus:built?'Registered · '+built.status:'In registry'};
  }

  function workflowAgents(ctx) {
    const list = [...registryRows(ctx),...(ctx.agents||[])];
    return [...new Map(list.map(item=>[item.id,item])).values()];
  }

  function workflowRegistry(ctx) {
    const selected = ctx.params.get('agent');
    const registry = new Map(registryRows(ctx).map(item=>[item.id,item]));
    const entities = workflowAgents(ctx);
    const reviews = entities.filter(item=>!selected||item.id===selected).map(item=>[item,forAgent(item,ctx)]);
    return ctx.section('Workflow agent register',
      reviews.length?ctx.table(['Agent','Register state','Level','Limit','Risk score','Reason','Latest evaluation'],
        reviews.map(([item,review])=>{
          const scope=window.phase6Autonomy.levelInfo(item.id);
          return [
          registry.has(item.id)?ctx.link(ctx.esc(item.name),'agent/'+item.id)+'<br><small>Built by your bank</small>':
            ctx.link(ctx.esc(item.name),'agent/'+item.id),
          ctx.esc(review.trustStatus),scope?.level?ctx.esc(scope.name):'Unavailable',
          scope?.limitText?ctx.esc(scope.limitText):'None',riskBadge(ctx,review),ctx.esc(review.reason),
          review.evaluation?ctx.link(ctx.esc(review.evaluation.result),review.evaluation.href):'No evaluation recorded'
        ];})):plain(ctx,'No workflow agent matches this reference.'),
      'Risk scores also appear in Fraud & risk.',
      selected?ctx.link('All workflows','governance/trust'):titleJump(ctx,'Open Fraud & risk','governance/incidents'));
  }

  function riskBadge(ctx, review) {
    return tone(ctx,review.score+' / 100 · '+review.tier,review.tier==='High'?'red':review.tier==='Moderate'?'amber':'green');
  }
  function riskAgent(ctx, id) {
    const record=workflowAgents(ctx).find(item=>item.id===id);
    return record?ctx.link(ctx.esc(record.name),'agent/'+record.id):ctx.esc(id||'Bank team');
  }
  function incidents(ctx) {
    const selected = ctx.params.get('riskStatus')==='open';
    const alerts = riskAlerts(ctx).filter(item=>!selected||item.status!=='Closed');
    const incidents = incidentRecords(ctx).filter(item=>!selected||item.status!=='Resolved');
    const period = reportingWindow(ctx.params);
    const breaches = policyStops.map(record=>[record,ctx.cases.find(c=>c.id===record.caseId)])
      .filter(([,bankCase])=>bankCase&&inReportingWindow(bankCase.at,period));
    const profiles = workflowAgents(ctx).map(entity=>[entity,forAgent(entity,ctx)]).sort((a,b)=>b[1].score-a[1].score);
    return (window.phase7Operations?.incidentCards(period)||'')+
      '<div class="pf5-risk-summary">'+metrics(ctx,[
      ['Open fraud alerts',count.format(alerts.filter(item=>item.status!=='Closed').length),'Alerts linked to bank cases','Fingerprint','governance/incidents?riskStatus=open'],
      ['Policy breaches stopped',count.format(breaches.length),'Blocked before execution','ShieldCheck'],
      ['Open incidents',count.format(incidents.filter(item=>item.status!=='Resolved').length),'Items owned by bank teams','TriangleAlert','governance/incidents?riskStatus=open']
    ])+'</div>'+
      ctx.section('Fraud alerts raised by agents',alerts.length?
        ctx.table(['Alert','Severity','Agent','Case','Status','Owner'],alerts.map(item=>[
          ctx.link(ctx.esc(item.title),'governance/incidents?open=risk:'+encodeURIComponent(item.id))+'<br><small>'+ctx.esc(item.id)+'</small>',
          tone(ctx,item.severity,item.severity==='High'?'red':'amber'),riskAgent(ctx,item.agentId),
          ctx.link(ctx.esc(item.caseId),'case/'+item.caseId),stateLabel(ctx,item.status),ctx.esc(item.owner)
        ])):plain(ctx,'No alerts in this reporting period.'),
        'Sample alerts for investigation. Current status comes from each linked case.',
        selected?ctx.link('All records','governance/incidents'):ctx.link('Open alerts','governance/incidents?riskStatus=open'))+
      ctx.section('Incidents',incidents.length?
        ctx.table(['Incident','Owner','Status','Opened (IST)','RBI reporting deadline','Case'],incidents.map(item=>[
          ctx.link(ctx.esc(item.title),'governance/incidents?open=risk:'+encodeURIComponent(item.id))+'<br><small>'+ctx.esc(item.id)+'</small>',ctx.esc(item.owner),
          stateLabel(ctx,item.status),ctx.esc(formatDate(item.at)),
          item.obligation?ctx.link(ctx.esc(formatDate(item.obligation.due)+' IST'),'governance/regulatory?obligation='+item.obligation.id):'None recorded',
          ctx.link(ctx.esc(item.caseId),'case/'+item.caseId)
        ])):plain(ctx,'No incidents in this reporting period.'),
        'Open the reporting calendar for the evidence required to submit.',ctx.link('Reporting calendar','governance/regulatory'))+
      (selected?'':ctx.section('Policy breaches stopped',breaches.length?
        ctx.table(['Reference','Agent','Rule','Attempted action','What happened next','Case'],breaches.map(([record,bankCase])=>[
          ctx.link(ctx.esc(record.id),'governance/incidents?open=risk:'+encodeURIComponent(record.id)),riskAgent(ctx,bankCase.agent),ctx.esc(record.rule),ctx.esc(record.attempt),ctx.esc(record.next),
          ctx.link(ctx.esc(record.caseId),'case/'+record.caseId)
        ])):plain(ctx,'No stopped actions in this reporting period.'),
        'Sample actions held at the bank policy check.')+
      ctx.section('Risk by agent',ctx.table(['Agent','Risk score','Reason',''],
        profiles.map(([entity,review])=>[ctx.link(ctx.esc(entity.name),'agent/'+entity.id),riskBadge(ctx,review),
          ctx.esc(review.reason),ctx.link('Open registry','governance/trust?agent='+encodeURIComponent(entity.id))])),
        'Scores combine open alerts, stopped policy breaches and degraded dependencies.',
        ctx.link('Agent Trust Registry','governance/trust')));
  }

  const auditAction = e => e.action || e.event || e.type || 'Workspace event';
  const auditTime = e => typeof (e.at ?? e.time)==='number' ? (e.at ?? e.time) : Date.parse(e.at ?? e.time);
  const auditDateKey = e => reportDate(auditTime(e));
  const auditDetail = e => e.detail || e.message || 'Recorded';
  const uniqueValues = values => [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  function auditRows(ctx, window = reportingWindow(ctx.params), selectedCase = '') {
    const cases = ctx.cases || [];
    const runs = selectedCase ? allRuns().filter(r=>r.caseId===selectedCase) : (ctx.runs || []);
    const runIndex = new Map(runs.map(r=>[r.id,r]));
    const caseIndex = new Map(cases.map(c=>[c.id,c]));
    const attach = e=>{
      const ref = e.target || e.ref;
      return {...e,caseId:e.caseId || (caseIndex.has(ref)?ref:runIndex.get(ref)?.caseId)};
    };
    const logged = (ctx.state.audit || []).filter(e=>e && typeof e==='object').map(attach);
    const recordedDecisions = new Set(logged.filter(e=>/approved|disposition recorded/i.test(auditAction(e))).map(e=>e.caseId));
    const outcomes = cases.flatMap(c=>{
      const timestamp = verifiedResolution(c);
      if (timestamp===null || recordedDecisions.has(c.id) || (selectedCase&&selectedCase!==c.id)) return [];
      return [{at:timestamp,action:'Case outcome verified',actor:c.owner || 'Case owner',
        target:c.id,caseId:c.id,detail:[c.verifiedOutcome,c.receipt].filter(Boolean).join(' · ') || 'Resolution evidence linked to the case.',source:'Case record'}];
    });
    const exceptions = [...new Map(runs.filter(isTechnicalException).map(r=>[r.id,r])).values()].map(r=>({
      at:r.at,action:technicalRunStatus(r)==='Failed'?'Run failed':'Run blocked',
      actor:'Agent execution service',target:r.id,caseId:r.caseId,
      detail:(findConnector(ctx,r.connector)?.name || 'Bank connector')+' · '+(r.reason || r.error || 'Open the recorded run for execution evidence.'),source:'Run record'
    }));
    return [...logged,...outcomes,...exceptions].filter(e=>
      (selectedCase?e.caseId===selectedCase:inReportingWindow(auditTime(e),window))).sort((a,b)=>auditTime(b)-auditTime(a));
  }

  function auditFilter(ctx, entries) {
    const fields = {auditActor:e=>e.actor,auditAction,auditCase:e=>e.caseId,auditDate:auditDateKey};
    return entries.filter(e=>Object.entries(fields).every(([key,fromEvent])=>
      !ctx.params.get(key) || ctx.params.get(key)===fromEvent(e)));
  }

  function auditRoute(ctx, entry) {
    const reference = entry.target || entry.ref || 'Workspace';
    if (window.phase5Builder?.registry?.(ctx)?.some(item=>item.id===reference))return 'agent/'+encodeURIComponent(reference);
    if (ctx.cases.some(c=>c.id===reference)) return 'case/'+reference;
    if (/^RUN-[A-Z0-9-]+$/i.test(reference)) return 'run/'+reference;
    return entry.assistant ? 'governance/trust?assistant='+encodeURIComponent(entry.assistant) : '';
  }

  function auditId(entry) {
    const key=[entry.id,auditTime(entry),auditAction(entry),entry.actor,entry.target||entry.ref,auditDetail(entry)].join('|');
    const hash=Array.from(key).reduce((result,letter)=>Math.imul(result^letter.charCodeAt(0),16777619),2166136261)>>>0;
    return 'EVT-'+hash.toString(36).toUpperCase();
  }

  function recordFields(ctx,rows,links='') {
    return modalSection(ctx,rows)+(links?'<div class="pv-actions">'+links+'</div>':'');
  }

  function auditRecord(ctx,id) {
    const entry=auditRows(ctx,{start:0,end:Infinity}).find(item=>auditId(item)===id);
    if(!entry)return null;
    const path=auditRoute(ctx,entry);
    const subtitle=entry.source||'Workspace activity';
    const body=recordFields(ctx,[
      ['Reference',id],['Observed (IST)',formatDate(auditTime(entry))],['Actor or team',entry.actor||'Actor unavailable'],
      ['Role',entry.role||'Bank team'],['Record',entry.target||entry.ref||'Workspace'],
      ['Case',entry.caseId||'None recorded'],['Evidence',auditDetail(entry)],['Reason',entry.reason||'None recorded'],
      ['Source',subtitle]
    ], (path?ctx.link('Inspect linked record',path):'')+(entry.caseId?ctx.link('Inspect bank case','case/'+entry.caseId):''));
    return {title:auditAction(entry),subtitle,reference:id,body};
  }

  function riskRecord(ctx,id) {
    const incident = window.phase7Operations?.incidentDetail?.(id);
    if(incident)return incident;
    const alert=riskAlerts(ctx,false).find(item=>item.id===id);
    const incidentRecord=incidentRecords(ctx).find(item=>item.id===id);
    const stop=policyStops.find(item=>item.id===id);
    const item=alert||incidentRecord||stop;
    if(!item)return null;
    const bankCase=ctx.cases.find(c=>c.id===item.caseId);
    const rows=[
      ['Reference',id],['Observed (IST)',formatDate(item.at||bankCase?.at)],['Case',item.caseId],
      ['Owner',item.owner||bankCase?.owner],['Status',item.status||'Stopped'],
      ...(item.severity?[['Severity',item.severity]]:[]),
      ...(item.rule?[['Rule',item.rule],['Attempted action',item.attempt],['Next step',item.next]]:[]),
      ...(item.obligation?[['Reporting deadline (IST)',formatDate(item.obligation.due)]]:[]),
      ['Evidence provenance','Sample bank risk record']
    ];
    const links=ctx.link('Inspect bank case','case/'+item.caseId)+riskAgent(ctx,item.agentId||bankCase?.agent)+
      (item.obligation?ctx.link('Reporting calendar','governance/regulatory?obligation='+item.obligation.id):'');
    return {title:item.title||item.rule,subtitle:'Bank risk evidence',reference:id,body:recordFields(ctx,rows,links)};
  }

  function auditTable(ctx) {
    const entries = auditRows(ctx), filtered = auditFilter(ctx,entries), limit = 25;
    const caseId = ctx.params.get('auditCase');
    const selection = (label,key,values) => '<label class="aop-field"><span>'+ctx.esc(label)+
      '</span><select data-query="'+key+'" data-route="governance/audit">'+
      opt([['','All '+label.toLowerCase()],...uniqueValues([...values,ctx.params.get(key)]).map(value=>[value,value])],ctx.params.get(key)||'')+
      '</select></label>';
    const controls = '<div class="aop-filters pv-audit-filters" aria-label="Audit filters">'+
      selection('Actors','auditActor',entries.map(e=>e.actor))+selection('Actions','auditAction',entries.map(auditAction))+
      selection('Cases','auditCase',entries.map(e=>e.caseId))+
      '<label class="aop-field"><span>Date (IST)</span><input type="date" data-query="auditDate" data-route="governance/audit" value="'+ctx.esc(ctx.params.get('auditDate')||'')+'"></label>'+
      ctx.link('Clear filters','governance/audit')+'</div>';
    page = Math.min(Math.max(page,0),Math.max(0,Math.ceil(filtered.length/limit)-1));
    const rows = filtered.slice(page*limit,(page+1)*limit).map(e=>{
      const reference = e.target || e.ref || 'Workspace', route = auditRoute(ctx,e);
      return [ctx.esc(formatDate(auditTime(e))),ctx.link(ctx.esc(auditAction(e)),'governance/audit?open=audit:'+auditId(e)),
        ctx.esc(e.actor || 'Actor unavailable')+(e.role?'<br><small>'+ctx.esc(e.role)+'</small>':''),
        route?ctx.link(ctx.esc(reference),route):ctx.esc(reference),
        e.caseId?ctx.link(ctx.esc(e.caseId),'case/'+e.caseId):'·',
        ctx.esc(auditDetail(e))+(e.reason?'<br><small>'+ctx.esc(e.reason)+'</small>':''),
        ctx.esc(e.source || 'Workspace activity')];
    });
    return '<div class="pv-context-links">'+ctx.link('Fraud &amp; risk','governance/incidents')+'</div>'+
      ctx.section('Audit evidence register',controls+'<p class="pv-note">'+ctx.esc(count.format(filtered.length)+' events through '+reportingLabel(reportingWindow(ctx.params)))+
      '</p>'+(rows.length?ctx.table(['Time (IST)','Action','Actor or team','Record','Case','Evidence','Source'],rows)+pager(filtered.length,limit):plain(ctx,'No audit evidence matches these filters.')),
      'Track approvals, access checks and execution exceptions.',
      '<div class="pv-actions">'+ctx.btn('Export evidence pack','audit-export','','primary')+
      (caseId&&ctx.cases.some(c=>c.id===caseId)?ctx.btn('Export full case history','audit-export-case',caseId):'')+'</div>');
  }

  function exportAudit(ctx, caseId = '') {
    const entries = caseId ? auditRows(ctx,reportingWindow(ctx.params),caseId) : auditFilter(ctx,auditRows(ctx));
    const caseIds = new Set(caseId?[caseId]:[ctx.params.get('auditCase'),...entries.map(e=>e.caseId)].filter(Boolean));
    const formatISO = value => Number.isFinite(value) ? new Date(value).toISOString() : '';
    const rows = [
      ['Audit events'], ['Timestamp (UTC)','Action','Actor or team','Role','Record','Case','Evidence','Reason','Source'],
      ...entries.map(e=>[formatISO(auditTime(e)),auditAction(e),e.actor,e.role,e.target || e.ref,e.caseId,auditDetail(e),e.reason,e.source || 'Workspace activity']),
      [],['Case summary'],['Case','Title','Function','Owner','Status','Deadline (UTC)','Decision','Receipt','Verified outcome'],
      ...ctx.cases.filter(c=>caseIds.has(c.id)).map(c=>[
        c.id,c.name,ctx.branches.find(b=>b.id===c.branch)?.short,c.owner,c.status,formatISO(c.deadline),c.decision,c.receipt,c.verifiedOutcome])
    ];
    const csvField = value => {
      const text = String(value ?? '');
      return '"'+(/^[\s]*[=+@-]/.test(text)?"'"+text:text).replaceAll('"','""')+'"';
    };
    const file = new Blob(['\uFEFF',rows.map(row=>row.map(csvField).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url = window.URL.createObjectURL(file), download = document.createElement('a');
    download.href = url;
    download.download = 'audit-evidence-'+(caseId||'filtered')+'.csv';
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(()=>window.URL.revokeObjectURL(url),1000);
  }

  function governance(ctx) {
    const screens = {overview:trust,trust,grants,policies:policyList,evaluations:evaluationList,
      regulatory:ctx=>regulatoryReporting(ctx)+(window.phase7Platform?.mapping(ctx)||''),incidents,audit:auditTable};
    const selected = !ctx.sub || ctx.sub==='overview' ? 'trust':ctx.sub;
    return '<div class="pv-stack"><div class="p5-platform-navigation">'+(selected==='trust'?governanceSummary(ctx):'')+
      tabBar(ctx,'governance',governanceTabs,selected,'Governance pages')+'</div>'+
      (screens[selected] || trust)(ctx)+'</div>';
  }
  function num(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const asNumber = parseFloat(String(value || '').replace(/[₹,]/g,''));
    return Number.isFinite(asNumber) ? asNumber : 0;
  }

  function p95(values) {
    if (!values.length) return 0;
    const sorted = [...values].sort((a,b)=>a-b);
    return sorted[Math.ceil(.95*sorted.length)-1];
  }
  function elapsed(ms) {
    return ms ? (ms >= 1000 ? (ms/1000).toFixed(1)+' s' : count.format(ms)+' ms') : 'Unavailable';
  }

  const sampleModelConfiguration = {
    fast:{route:'Low-latency',version:'fast-1.2',provider:'Managed model gateway',residency:'India',
      evaluation:'14 December 2026',fallback:'Balanced model'},
    balanced:{route:'General purpose',version:'balanced-2.1',provider:'Managed model gateway',residency:'India',
      evaluation:'15 December 2026',fallback:'Fast model for approved read-only tasks'},
    reasoning:{route:'Complex review',version:'reasoning-1.0',provider:'Managed model gateway',residency:'India',
      evaluation:'16 December 2026',fallback:'Queue for manual review'}
  };

  function modelRoutes(ctx) {
    const names = window.aiOpsData.models;
    const observed = [...new Set((ctx.runs||[]).map(r=>r.model || 'Unspecified model'))];
    const unmapped = observed.filter(name=>!names.some(m=>m.name===name)).map(name=>({id:name,name}));
    return [...names,...unmapped].map(m=>{
      const config = sampleModelConfiguration[m.id];
      const runs = (ctx.runs || []).filter(r=>(r.model || 'Unspecified model')===m.name);
      return {...m,config,runs,complete:runs.filter(r=>technicalRunStatus(r)==='Completed').length,
        p95:p95(runs.map(r=>num(r.ms)).filter(Boolean)),failures:runs.filter(isModelFailure).length,
        fallbacks:runs.filter(r=>modelEvent(r)?.fallback).length};
    });
  }

  function models(ctx) {
    const routes = modelRoutes(ctx), runs = ctx.runs || [];
    const window = reportingWindow(ctx.params);
    const concluded = caseCohorts(window,{},ctx.cases).concluded;
    const linked = new Set(runs.map(run=>run.caseId).filter(Boolean));
    const withRun = concluded.filter(c=>linked.has(c.id)).length;
    const meta = value => ctx.esc(value || 'Unavailable');
    return metrics(ctx,[
      ['Agent run attempts',count.format(runs.length),'Case-linked execution records','Activity','runs/all'],
      ['Cases with a linked run',count.format(withRun)+' of '+count.format(concluded.length),'Concluded cases with a run in the period','ClipboardCheck','cases/all'],
      ['P95 time',elapsed(p95(runs.map(r=>num(r.ms)).filter(Boolean))),'Recorded agent attempts in the period','Timer','runs/all']
    ])+ctx.section('Model registry',ctx.table(
      ['Route','Model','Version','Provider','Data residency','Evaluation date','Fallback','Runs in period','Completion','P95 time',''],
      routes.map(m=>[meta(m.config?.route),'<strong>'+ctx.esc(m.name)+'</strong>'+(m.config?'<br>'+tone(ctx,'Sample configuration','blue'):''),
        meta(m.config?.version),meta(m.config?.provider),meta(m.config?.residency),meta(m.config?.evaluation),
        meta(m.config?.fallback),count.format(m.runs.length),percent(m.complete,m.runs.length),elapsed(m.p95),
        ctx.btn('Inspect route','model-review',m.id)])),
      'Configuration fields are illustrative. Volume, completion and latency come from case-linked runs in the selected period.',
      titleJump(ctx,'Manage evaluations','governance/evaluations'));
  }

  const modelEvidence = {
    'RUN-5134':{kind:'Timeout',detail:'The inference gateway did not return a model response within the route limit.',fallback:true},
    'RUN-5167':{kind:'Model error',detail:'The provider returned a model capacity error. The draft remained pending.',fallback:true},
    'RUN-5200':{kind:'Timeout',detail:'Generation exceeded the route time limit. The request was handed back to the agent queue.',fallback:false}
  };

  function modelEvent(run) {
    return run.modelEvent || modelEvidence[run.id];
  }
  function isModelFailure(run) {
    return ['Timeout','Model error'].includes(modelEvent(run)?.kind);
  }
  function modelFailures(ctx) {
    return (ctx.runs||[]).filter(isModelFailure);
  }
  function modelAttention(ctx) {
    return {count:modelFailures(ctx).length,href:'infra/overview?modelStatus=errors'};
  }
  function modelOperations(ctx) {
    const routes=modelRoutes(ctx);
    const errors=modelFailures(ctx);
    const filter=ctx.params.get('modelStatus')==='errors';
    const tiles=[
      ['Agent run attempts',count.format((ctx.runs||[]).length),'All case-linked attempts in this period','Activity','runs/all'],
      ['Model errors and timeouts',count.format(errors.length),'Gateway events associated with agent runs','TriangleAlert','infra/overview?modelStatus=errors'],
      ['Fallbacks recorded',count.format(routes.reduce((total,item)=>total+item.fallbacks,0)),'Routes that invoked backup processing','Repeat'],
    ];
    return '<div class="p5-model-summary">'+metrics(ctx,tiles)+'</div>'+
      (filter?'':ctx.section('Model route performance',ctx.table(
        ['Route','Model','Runs','Completion','P95 time','Fallbacks','Provider','Data residency'],
        routes.map(item=>[
          ctx.esc(item.config?.route || 'Unspecified route'),'<strong>'+ctx.esc(item.name)+'</strong>',count.format(item.runs.length),
          percent(item.complete,item.runs.length),elapsed(item.p95),count.format(item.fallbacks),
          ctx.esc(item.config?.provider || 'Unavailable'),ctx.esc(item.config?.residency || 'Unavailable')
        ])), 'Run counts and latency use the selected period. Fallback counts use recorded gateway events.',
        titleJump(ctx,'Model registry','infra/models')))+
      ctx.section('Model errors and timeouts',errors.length?ctx.table(['Run','Model','Event','Details','Observed (IST)'],
        errors.slice(0,12).map(run=>{
          const event=modelEvent(run);
          return [ctx.link(ctx.esc(run.id),'run/'+run.id),ctx.esc(run.model),tone(ctx,event.kind,'red'),
            ctx.esc(event.detail),ctx.esc(formatDate(run.at))];
        })):plain(ctx,'No model errors or timeouts are recorded for this period.'),
        'Sample gateway events linked to case runs.',
        filter?ctx.link('All model operations','infra/overview'):'');
  }
  function infra(ctx) {
    if (ctx.sub==='budget' || ctx.sub==='usage') {
      const destination=ctx.sub==='budget'?'operations/budget':'operations';
      return ctx.section('Usage &amp; Cost',plain(ctx,'The spend report and the monthly budget are in Usage & Cost.'),
        '',ctx.link('Open '+(ctx.sub==='budget'?'Budget':'Spend'),destination));
    }
    const screens={
      overview:ctx=>modelOperations(ctx)+(window.phase7Platform?.modelOperations(ctx)||''),
      models,routing:ctx=>window.phase7Platform?.routing(ctx)||modelOperations(ctx),
      guardrails:ctx=>window.phase7Platform?.guardrails(ctx)||modelOperations(ctx)
    };
    const selected=Object.hasOwn(screens,ctx.sub)?ctx.sub:ctx.sub==='limits'?'routing':'overview';
    return '<div class="pv-stack"><div class="p5-platform-navigation">'+
      tabBar(ctx,'infra',modelTabs,selected,'Model Infrastructure pages')+'</div>'+
      screens[selected](ctx)+'</div>';
  }

  function modalSection(ctx, entries) {
    return '<dl class="pv-modal-fields">'+entries.map(([key,value])=>'<div><dt>'+ctx.esc(key)+'</dt><dd>'+ctx.esc(value)+'</dd></div>').join('')+'</dl>';
  }
  function actions(ctx, ...items) {
    return '<div class="pv-actions pv-modal-actions">'+items.join('')+'</div>';
  }
  function toolModal(ctx, tool, mode) {
    const registry=window.agentTrustRegistry;
    const requestId={'case-status':'dispute.read','complaint-draft':'complaint.draft','application-status':'application.read','card-settings':'card.read'}[tool.id];
    const scenario={'case-status':'payment','application-status':'loan','card-settings':'card'}[tool.id];
    const journeyGrantId=ctx.state.customerJourney?.grants?.[scenario];
    const journeyGrant=(ctx.state.grants||[]).find(grant=>grant.id===journeyGrantId);
    const activeGrant=journeyGrant?(journeyGrant.actions?journeyGrant:registry.scopedGrant(requestId,journeyGrant)):
      tool.id==='card-settings'?registry.profile(ctx.state,'personal').grant:
      registry.scopedGrant(requestId,{id:'Tool validation',status:'Active'});
    const grant=mode==='active'?activeGrant:mode==='revoked'?{...activeGrant,status:'Revoked'}:null;
    const decision=mode?registry.evaluate(ctx.state,'personal',requestId,{grant}):null;
    const allowed=decision?.status==='Allowed';
    const result=!decision?'':allowed?tool.id==='complaint-draft'?'Draft created. Awaiting bank channel confirmation.':'Access granted. Returned the fields permitted for this record.':'Denied. '+decision.reason;
    if (result) {
      audit(ctx, allowed ? 'Tool access granted' : 'Tool access denied', tool.name, result);
      window.phase7Platform?.recordToolTest(ctx,{tool:tool.id,mode,allowed,at:Date.now()});
    }
    return {
      title:tool.name,
      body:modalSection(ctx,[
        ['Purpose',tool.description],['Bank resource',tool.resource],['Permission',tool.scope],
        ['Required checks',tool.policy],['Returned fields',tool.fields]
      ])+(result?'<p class="pv-result '+(allowed?'pv-result-good':'pv-result-warning')+'">'+ctx.esc(result)+'</p>':'')+actions(ctx,
        ctx.btn('Test active grant','tool-run',tool.id+'/active','primary'),
        ctx.btn('Test missing grant','tool-run',tool.id+'/missing'),
        ctx.btn('Test revoked grant','tool-run',tool.id+'/revoked'),
        ctx.link('Customer journey lab','integrations/lab')
      )
    };
  }

  const platformActions = {
    'connector-filter': (arg,ctx) => {ctx.state.pvConnectorFilter=arg;},
    'connector-group': (arg,ctx) => {ctx.state.pvConnectorGroup=arg;},
    'audit-export': (_arg,ctx) => exportAudit(ctx),
    'audit-export-case': (arg,ctx) => exportAudit(ctx,arg),
    'health-filter': (arg,ctx) => {ctx.state.pvHealth=arg;},
    'delivery-filter': (arg,ctx) => {ctx.state.pvDelivery=arg;},
    'connector-agents': (arg,ctx) => {
      const connector=findConnector(ctx,arg);
      if (!connector) return;
      const agents=agentsFor(ctx,arg);
      return {title:'Agents using '+connector.name,body:modalSection(ctx,[
        ['Connector health',connector.health],['Owner',connector.owner],['Workflow mappings',agents.length]
      ])+(agents.length?ctx.table(['Agent','Workflow',''],agents.map(agent=>[
        ctx.link(ctx.esc(agent.name),'agent/'+agent.id),ctx.esc(agent.workflow),ctx.link('View integrations','agent/'+agent.id+'/dependencies')
      ])):plain(ctx,'No agents use this connector in the mapped catalogue.'))};
    },
    'integration-test': (arg,ctx) => {
      const connector = findConnector(ctx,arg);
      if (!connector) return;
      const health = connector.health || 'Pending bank access';
      const observed = risk(health) ? 'The connector reported an exception. Inspect the original request before retrying.'
        : good(health) ? 'Read completed within the configured record scope.'
        : 'Connection verification is pending.';
      audit(ctx,'Connector check',connector.name,observed);
      return {title:connector.name,body:modalSection(ctx,[
        ['Owner',connector.owner || 'Bank technology'],
        ['Current status',health],['Read scope',connector.read || connector.summary || 'Bank access to validate.'],['Observed outcome',observed]
      ])+actions(ctx,ctx.link('View connection','connector/'+connector.id),ctx.link('Open audit trail','governance/audit'))};
    },
    'delivery-review': (arg,ctx) => {
      const found=(ctx.runs||[]).find(r=>String(r.id)===arg);
      if (!found) return;
      return {title:'Delivery investigation',body:modalSection(ctx,[
        ['Run',found.id],['Case',found.caseId||'Awaiting link'],['Bank system',findConnector(ctx,found.connector)?.name || found.connector || 'Bank interface pending'],
        ['Recorded status',found.status],['Recovery rule','Use the original request reference to check the receiving bank’s record before retrying.']
      ])+actions(ctx,ctx.link('Open execution trace','run/'+found.id),
        found.caseId?ctx.link('Open bank case','case/'+found.caseId):'',ctx.btn('Record recovery check','delivery-record',found.id,'primary'))};
    },
    'delivery-record': (arg,ctx) => {
      const found=(ctx.runs||[]).find(r=>String(r.id)===arg);
      if (!found) return;
      audit(ctx,'Recovery check recorded',arg,'Awaiting confirmation against the original bank request. No replay submitted.');
      return {title:'Recovery check recorded',body:plain(ctx,'The audit trail contains a request to verify the original bank receipt before replay.')+
        actions(ctx,ctx.link('Inspect original run','run/'+arg),ctx.link('Open audit trail','governance/audit'))};
    },
    'tool-test': (arg,ctx) => {
      const tool=tools.find(tool=>tool.id===arg);
      return tool && toolModal(ctx,tool);
    },
    'tool-run': (arg,ctx) => {
      const [id,mode]=arg.split('/');
      const tool=tools.find(tool=>tool.id===id);
      return tool && toolModal(ctx,tool,mode);
    },
    'platform-grant': (arg,ctx) => {
      const grant=grantRows(ctx).find(grant=>String(grant.id)===arg);
      if (!grant) return;
      const active=(grant.status||'Active')==='Active';
      return {title:'Customer grant',body:modalSection(ctx,[
        ['Reference',grantReference(grant.id)],['Subject',grant.subject || 'Verified customer'],['Client',grant.client || 'External assistant'],
        ['Resource',grant.resource || 'One customer record'],['Purpose',grant.purpose || grant.scope || 'Customer servicing'],['Scope',grant.scope || 'Read permitted fields'],
        ['Expires',grant.expires ? formatDate(grant.expires) : 'Until revoked'],['Status',grant.status || 'Active']
      ])+actions(ctx,active?ctx.btn('Revoke grant','platform-revoke',arg,'primary'):'',grant.assistant?ctx.link('Open registry entry','governance/trust?assistant='+encodeURIComponent(grant.assistant)):ctx.link('Open customer journey lab','integrations/lab'))};
    },
    'platform-revoke': (arg,ctx) => {
      if (arg===demoGrant.id) ctx.state.pvExampleRevoked=true;
      window.agentTrustRegistry.revokeGrant(ctx.state,arg);
      const grant=ensureArray(ctx.state,'grants').find(grant=>grant && String(grant.id)===arg);
      if (grant) {
        grant.status='Revoked';
        grant.revoked=true;
      }
      audit(ctx,'Customer grant revoked',grantReference(arg),'Further access requires a fresh grant and a new policy check.');
      return platformActions['platform-grant'](arg,ctx);
    },
    'policy-review': (arg,ctx) => {
      const policy=policies[Number(arg)];
      return policy && {title:policy.name,body:modalSection(ctx,[['Scope',policy.scope],['Decision owner',policy.decision],
        ['Required checks',policy.logic],['Effect','The bank system records the decision and any resulting receipt.']])};
    },
    'evaluation-review': (arg,ctx) => {
      const evaluation=evaluations[Number(arg)];
      return evaluation && {title:evaluation[0]+' evaluation',body:modalSection(ctx,[
        ['Evaluation set',evaluation[1]],['Observed outcome',evaluation[2]],
        ['Disposition',evaluation[3]],['What was tested',evaluation[4]],['Release decision','Independent validation is required before promotion.']
      ])+actions(ctx,ctx.btn('Record reviewer note','evaluation-note',arg,'primary'))};
    },
    'evaluation-note': (arg,ctx) => {
      const evaluation=evaluations[Number(arg)];
      if (!evaluation) return;
      audit(ctx,'Evaluation review recorded',evaluation[0],'Review recorded. Model release requires a separate approval.');
      return {title:'Evaluation review recorded',body:plain(ctx,'The reviewer event is available in the audit trail.')+actions(ctx,ctx.link('Open audit trail','governance/audit'))};
    },

    'model-review': (arg,ctx) => {
      const m = modelRoutes(ctx).find(model=>model.id===arg || model.name===arg);
      return m && {title:m.name,body:modalSection(ctx,[
        ['Configuration',m.config?'Sample configuration':'Unavailable'],
        ['Version',m.config?.version || 'Unavailable'],['Data residency',m.config?.residency || 'Unavailable'],
        ['Fallback',m.config?.fallback || 'Unavailable'],['Agent run attempts',count.format(m.runs.length)],
        ['P95 time',elapsed(m.p95)],['Model exceptions',count.format(m.failures)]
      ])+actions(ctx,m.runs.length?ctx.link('Inspect the most recent run','run/'+m.runs[0].id):'',
        ctx.link('Open evaluations','governance/evaluations'))};
    },
  };

  window.bankToolCatalogue = tools;
  window.regulatoryObligations = regulatoryObligations;
  window.platformViews = {integrations,governance,infra,governanceSummary,integrationNavigation,
    integrationAttention,modelAttention,deliveryRecords,builderToolNotes,riskRecord,auditRecord};
  window.phase7PlatformData = {connectorGroups,providerEntries,toolAgents,builderToolNotes,deliveryRecords,
    modelRoutes,modelFailures,isModelFailure,evaluationForAgent,audit};
  window.phase5Risk = {forAgent, attention:riskAttention, alerts:riskAlerts, evaluationForAgent};
  window.platformActions = platformActions;

})();
