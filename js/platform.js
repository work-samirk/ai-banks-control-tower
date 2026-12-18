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
  const successful = value => /complete|verified|success/i.test(String(value));


  const integrationTabs = [
    ['health','Health'], ['systems','Systems'], ['deliveries','Delivery queue'], ['mcp','Bank MCP tools']
  ];
  const systemPages = {
    systems:'System inventory', channels:'Bank & merchant channels', providers:'Provider assessment'
  };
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
    ensureArray(ctx.state,'audit').unshift({at:new Date().toISOString(),action,target,detail,actor:presenterPerson(ctx.state.role).name,role:ctx.state.role});
  }
  function records(ctx) {
    return Array.isArray(ctx.connectors) ? ctx.connectors : [];
  }
  function delays(ctx) {
    const exceptions = (ctx.runs || []).filter(isTechnicalException);
    return [...new Map(exceptions.map(run=>[run.id,run])).values()];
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
  function listItem(ctx, title, detail, label, route, icon) {
    return '<article class="pv-signal"><span class="pv-signal-icon">'+ctx.icon(icon)+'</span><div>'+ctx.link(ctx.esc(title),route)+'<small>'+ctx.esc(detail)+'</small></div><div class="pv-signal-status">'+stateLabel(ctx,label)+'</div></article>';
  }
  function moduleRows(ctx, descriptors) {
    return '<div class="pv-module-rows">'+descriptors.map(([title,detail,owner,route,icon])=>'<article><span class="pv-module-icon">'+ctx.icon(icon)+'</span><div><h3>'+ctx.link(ctx.esc(title),route)+'</h3><p>'+ctx.esc(detail)+'</p></div><small>'+ctx.esc(owner)+'</small>'+titleJump(ctx,'Open',route)+'</article>').join('')+'</div>';
  }
  function connectedSystemRow(ctx, c) {
    const dependencies = agentsFor(ctx,c.id);
    return '<article class="pv-system"><div class="pv-system-main"><span class="pv-system-icon">'+ctx.icon(/core|customer|ledger/i.test(c.name)?'Landmark':'Database')+'</span><div><h3>'+connectorLink(ctx,c.id)+'</h3><p>'+ctx.esc(c.summary || 'Bank system contract to validate.')+'</p></div>'+stateLabel(ctx,c.health)+'</div>'+
      '<dl><div><dt>Owner</dt><dd>'+ctx.esc(c.owner || 'Bank technology')+'</dd></div><div><dt>Data scope</dt><dd>'+ctx.esc(c.read || 'To confirm')+'</dd></div><div><dt>Write boundary</dt><dd>'+ctx.esc(c.write || 'To confirm')+'</dd></div></dl>'+
      '<div class="pv-system-foot"><div class="pv-agent-links">'+dependencies.slice(0,2).map(agent=>ctx.link(ctx.esc(agent.name),'agent/'+agent.id)).join('')+'</div><div class="pv-actions">'+
      ctx.btn(dependencies.length+' dependent agents','connector-agents',c.id)+ctx.btn('Test connection','integration-test',c.id)+'</div></div></article>';
  }
  function integrationOverview(ctx) {
    const systems = records(ctx);
    const degraded = systems.filter(c=>risk(c.health));
    const pending = systems.filter(c=>!good(c.health)&&!risk(c.health));
    const connected = systems.filter(c=>good(c.health)).length;
    const affected = new Set(degraded.flatMap(c=>agentsFor(ctx,c.id).map(agent=>agent.id))).size;
    const issueRuns = delays(ctx).filter(r=>r.connector);

    return featureIntro(ctx,'Connection overview','Review the bank records each agent reads, actions it can request and the receipts that confirm an outcome.',[
      ['Browse bank systems','integrations/systems'],['Open Bank MCP tools','integrations/mcp']])+
      metrics(ctx,[
        ['Connector families',count.format(systems.length),'Mapped to the 49-agent catalogue','Database','integrations/systems'],
        ['Healthy connections',count.format(connected),'Passed the latest connection check','CircleCheck','integrations/health'],
        ['Pending bank access',count.format(pending.length),'Connector scopes still to validate','KeyRound','integrations/systems'],
        ['Degraded dependencies',count.format(affected)+' agents',count.format(degraded.length)+' affected connector families','TriangleAlert','integrations/deliveries'],
      ])+
      grid(
        ctx.section('Connection attention queue','<div class="pv-signals">'+degraded.map(c=>listItem(ctx,c.name,agentsFor(ctx,c.id).length+' dependent agents · '+(c.owner || 'Bank technology'),c.health,'connector/'+c.id,'Activity')).join('')+
        issueRuns.slice(0,3).map(r=>listItem(ctx,runCase(ctx,r)?.name || r.id,r.id+' · '+(findConnector(ctx,r.connector)?.name || 'Bank interface'),r.status,'run/'+r.id,'ListChecks')).join('')+
        (!degraded.length && !issueRuns.length?plain(ctx,'No connection exceptions.'):'' )+'</div>',
        'Degraded systems and recent runs with delivery evidence',titleJump(ctx,'Delivery queue','integrations/deliveries'))+
        ctx.section('Connection coverage','<div class="pv-coverage">'+connectorGroups.map(group=>{
          const rows=systems.filter(c=>group.members.includes(c.id));
          const healthy=rows.filter(c=>good(c.health)).length;
          return '<div><div><strong>'+ctx.esc(group.name)+'</strong><small>'+healthy+' of '+rows.length+' healthy</small></div><div class="pv-bar-rail"><i style="width:'+percent(healthy,rows.length)+'"></i></div></div>';
        }).join('')+'</div>','Health by connector family',titleJump(ctx,'All systems','integrations/systems')), '2')+
      ctx.section('Connection workspaces',moduleRows(ctx,[
        ['Bank systems','Review source records, write scope and every dependent agent.','Bank engineering','integrations/systems','Database'],
        ['Connection health','Inspect test latency, the bank owner and recent system status.','Integration operations','integrations/health','Activity'],
        ['Bank MCP','Compare internal tools with customer-scoped tools that require a valid grant.','Digital banking','integrations/mcp','PlugZap'],
        ['Provider assessment','Review whether each provider interface is documented, a reuse candidate or pending bank access.','Partner engineering','integrations/providers','Handshake']
      ]));
  }
  function systems(ctx) {
    const full = records(ctx);
    const filter = ctx.state.pvConnectorFilter || 'all';
    const group = ctx.state.pvConnectorGroup || 'all';
    const choices = [['all','All statuses'],['healthy','Healthy'],['watch','Needs attention'],['pending','Pending bank access']];
    const shown = full.filter(c=>filter==='all'||(filter==='healthy'?good(c.health):filter==='watch'?risk(c.health):!good(c.health)&&!risk(c.health)));
    const selectedGroups = connectorGroups.filter(g=>group==='all'||group===g.name);
    const countShown = shown.filter(c=>selectedGroups.some(g=>g.members.includes(c.id))).length;
    return ctx.section('System inventory',
      '<div class="pv-inventory-head"><div class="pv-actions pv-filter-bar">'+choices.map(([key,label])=>ctx.btn(label,'connector-filter',key,filter===key?'primary':'')).join('')+'</div><small>'+countShown+' systems shown</small></div>'+
      '<div class="pv-group-filter" aria-label="Connector groups">'+[['all','All groups'],...connectorGroups.map(g=>[g.name,g.name])].map(([value,label])=>ctx.btn(ctx.esc(label),'connector-group',value,group===value?'primary':'')).join('')+'</div>'+
      (countShown?selectedGroups.map(g=>{
        const items=shown.filter(c=>g.members.includes(c.id));
        return items.length?'<section class="pv-system-group"><header><span class="pv-system-icon">'+ctx.icon(g.icon)+'</span><div><h3>'+ctx.esc(g.name)+'</h3><p>'+ctx.esc(g.detail)+'</p></div><span>'+items.length+' systems</span></header><div class="pv-system-list">'+items.map(c=>connectedSystemRow(ctx,c)).join('')+'</div></section>':'';
      }).join(''):plain(ctx,'No connector families match the selected filters.')),
      'Select a connection to inspect bank records, allowed writes and dependent workflows.');
  }
  function connectionHealth(ctx) {
    const connectors = records(ctx);
    const current = ctx.state.pvHealth || 'all';
    const labels = [['all','All connectors'],['watch','Degraded'],['pending','Pending access'],['healthy','Healthy']];
    const visible = connectors.filter(c=>current==='all'||(current==='watch'?risk(c.health):current==='pending'?!good(c.health)&&!risk(c.health):good(c.health)));
    const lines = visible.map(c=>{
      const recent=(ctx.runs||[]).filter(r=>r.connector===c.id);
      return [connectorLink(ctx,c.id),stateLabel(ctx,c.health),ctx.esc(c.owner || 'Bank technology'),ctx.esc(c.ago || 'Awaiting test'),
        elapsed(num(c.latency)),recent.length?ctx.link(count.format(recent.length)+' linked runs','connector/'+c.id+'/activity'):'Unavailable',
        ctx.btn('Test connection','integration-test',c.id)];
    });
    return metrics(ctx,[
      ['Healthy connections',count.format(connectors.filter(c=>good(c.health)).length),'Passed the latest read check','CircleCheck','integrations/systems'],
      ['Degraded connections',count.format(connectors.filter(c=>risk(c.health)).length),'Review linked runs for recovery context','Activity','integrations/deliveries'],
      ['Pending bank access',count.format(connectors.filter(c=>!risk(c.health)&&!good(c.health)).length),'Bank owner must confirm scope','KeyRound','integrations/systems'],
      ['Delivery evidence',count.format(delays(ctx).length),'Failed or blocked runs in the window','ClipboardList','integrations/deliveries'],
    ])+ctx.section('Connection checks','<div class="pv-actions pv-filter-bar">'+labels.map(([key,label])=>ctx.btn(label,'health-filter',key,current===key?'primary':'')).join('')+'</div>'+
      (lines.length?ctx.table(['System','Status','Bank owner','Last contact','Response time','Observed runs',''],lines):plain(ctx,'No connections match this status.')),
      'Tests log read access and response time in the audit trail.');
  }
  function deliveries(ctx) {
    const runs=delays(ctx), filters=[['all','All exceptions'],['failed','Failed'],['blocked','Blocked']];
    const current=ctx.state.pvDelivery || 'all';
    const selection=runs.filter(r=>current==='all'||String(r.status).toLowerCase().includes(current));
    const touched=new Set(runs.map(r=>r.connector).filter(Boolean));
    return metrics(ctx,[
      ['Exceptions',count.format(runs.length),'Failed and blocked attempts','TriangleAlert','runs'],
      ['Failed attempts',count.format(runs.filter(r=>/fail/i.test(r.status)).length),'Inspect the original request and response','Activity','integrations/health'],
      ['Blocked attempts',count.format(runs.filter(r=>/block/i.test(r.status)).length),'Review policy or dependency state','ShieldCheck','governance/incidents'],
      ['Affected systems',count.format(touched.size),'Connector families represented in exceptions','Database','integrations/systems'],
    ])+
      ctx.section('Recovery procedure',moduleRows(ctx,[
        ['Check the original run','Identify the attempted route, error state and originating case.','Integration operator','runs','ListChecks'],
        ['Verify the bank receipt','Confirm whether the destination applied the original action before retry is considered.','Bank system owner','integrations/health','ClipboardCheck'],
        ['Record the recovery decision','Record the review decision and supporting case evidence.','Operations reviewer','governance/audit','BookOpen']
      ]),'A successful transport acknowledgement and a bank posting are different evidence records.')+
      ctx.section('Delivery exception queue','<div class="pv-actions pv-filter-bar">'+filters.map(([key,label])=>ctx.btn(label,'delivery-filter',key,current===key?'primary':'')).join('')+'</div>'+
      (selection.length ? ctx.table(
        ['Run','Linked case','Bank system','Observed state','Observed',''],
        selection.map(r=>[ctx.link(ctx.esc(r.id),'run/'+r.id),r.caseId?ctx.link(ctx.esc(runCase(ctx,r)?.name || r.caseId),'case/'+r.caseId):'Unavailable',
          connectorLink(ctx,r.connector),stateLabel(ctx,r.status),ctx.esc(formatDate(r.at)),ctx.btn('Investigate','delivery-review',r.id)]))
        :plain(ctx,'No runs match these exception filters.')),
      'Select an exception to inspect the linked case before recording a recovery check.');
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

  function integrationNavigation(ctx) {
    const sub = ctx.sub || 'health';
    const systemRoute = ctx.tab==='connector' || Object.hasOwn(systemPages,sub);
    const active = systemRoute ? 'systems' : ['mcp','lab'].includes(sub) ? 'mcp' : sub === 'deliveries' ? 'deliveries' : 'health';
    return tabBar(ctx,'integrations',integrationTabs,active,'Bank integration pages')+
      (systemRoute ? '<nav class="pv-context-links" aria-label="System resources">'+
        Object.entries(systemPages).map(([id,label])=>'<a href="#integrations/'+id+'"'+
          (sub===id?' aria-current="page"':'')+'>'+ctx.esc(label)+'</a>').join('')+'</nav>' :
        active==='health' ? '<div class="pv-context-links">'+
          ctx.link('Connection overview','integrations/overview')+'</div>' :
        active==='mcp' ? '<div class="pv-context-links">'+ctx.link('Customer journey lab','integrations/lab')+'</div>' : '');
  }

  function integrations(ctx) {
    const sub = ctx.sub || 'health';
    const screens = {overview:integrationOverview,systems,health:connectionHealth,deliveries,mcp,providers};
    return '<div class="pv-stack">'+integrationNavigation(ctx)+(screens[sub] || connectionHealth)(ctx)+'</div>';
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
      stat('Active grants',count.format(activeGrants.length),'governance/grants')+
      stat('Evaluation exceptions',count.format(evaluations.filter(e=>e[3]!=='Passed').length),'governance/evaluations')+
      stat('Audit events',count.format(auditRows(ctx,window).length),'governance/audit')+
      (due?stat('Next open reporting item',formatDate(due.due)+' IST','governance/regulatory?obligation='+due.id):'')+'</div>';
  }
  function trust(ctx) {
    return window.trustRegistryView(ctx)+
      '<nav class="pv-context-links" aria-label="Trust resources">'+ctx.link('Customer grants & limits','governance/grants')+
      ctx.link('Bank MCP tools','integrations/mcp')+'</nav>';
  }
  function grants(ctx) {
    const ref = ctx.params?.get('grant');
    const grants = grantRows(ctx).filter(grant=>!ref||String(grant.id)===ref);
    return ctx.section('Customer consent register',ctx.table(['Grant','Subject','Assistant','Permitted resource','Status',''],grants.map(g=>[
      '<strong>'+ctx.esc(grantReference(g.id) || 'Customer grant')+'</strong>', ctx.esc(g.subject || 'Verified customer'),ctx.esc(g.client || 'External assistant'),
      ctx.esc(g.resource || g.scope || 'One customer record'),stateLabel(ctx,g.status || 'Active'),
      ctx.btn('Review scope','platform-grant',String(g.id || demoGrant.id))
    ])), 'Every request checks grant expiry, customer identity and record scope.',ref?ctx.link('Show all grants','governance/grants'):ctx.link('Open customer journey lab','integrations/lab'));
  }
  function policyList(ctx) {
    const queue = openCases(ctx);
    return ctx.section('Action controls',ctx.table(['Policy','Scope','Approving role',''],policies.map((p,i)=>[
      '<strong>'+ctx.esc(p.name)+'</strong>',ctx.esc(p.scope),ctx.esc(p.decision),ctx.btn('Read policy','policy-review',String(i))
    ])),'Open a policy to see what the bank reviewer must verify.')+
      ctx.section('Cases awaiting approval',queue.length?ctx.table(['Case','Status',''],queue.slice(0,15).map(c=>[
        ctx.link(ctx.esc(c.name || c.title || c.id),'case/'+c.id),stateLabel(ctx,c.status),ctx.link('Open case','case/'+c.id)
      ])):plain(ctx,'No cases are waiting for review in this view.'),'Open the case to review the pending action and evidence.');
  }
  function evaluationList(ctx) {
    return ctx.section('Workflow evaluations',ctx.table(['Workflow','Evaluation set','Result','Disposition',''],evaluations.map((item,i)=>[
      '<strong>'+ctx.esc(item[0])+'</strong>',ctx.esc(item[1]),ctx.esc(item[2]),stateLabel(ctx,item[3]),ctx.btn('Open report','evaluation-review',String(i))
    ])), 'Review failed checks before approving a release.');
  }
  function riskScope(ctx,c) {
    const a=(ctx.agents||[]).find(a=>a.id===c.agent);
    if (['a01','a02','a03','a04','a07'].includes(a?.id)) return 'Identity';
    if (a?.branch==='lending') return 'Credit';
    if (a?.branch==='partners'||['a05','a20','a21','a22','a27','a28','a29'].includes(a?.id)) return 'Payments';
    return 'Operational';
  }
  function incidents(ctx) {
    const rows=delays(ctx);
    const cases=casesInWindow(reportingWindow(ctx.params)).filter(c=>/blocked/i.test(c.status));
    const categories=['Payments','Identity','Credit','Operational'];
    const chosen=ctx.state.pvRiskScope || 'All';
    const scoped=cases.filter(c=>chosen==='All'||riskScope(ctx,c)===chosen);
    return '<div class="pv-context-links">'+ctx.link('Audit evidence register','governance/audit')+'</div>'+
      metrics(ctx,categories.map((scope,index)=>[
        scope+' control blocks',count.format(cases.filter(c=>riskScope(ctx,c)===scope).length),'Cases currently blocked in this domain',
        ['Wallet','Fingerprint','ScrollText','ShieldCheck'][index],'cases/blocked'
      ]))+
      ctx.section('Bank fraud & risk review','<div class="pv-actions pv-filter-bar">'+['All',...categories].map(s=>ctx.btn(s,'risk-scope',s,chosen===s?'primary':'')).join('')+'</div>'+
      (scoped.length?ctx.table(['Bank case','Control domain','Accountable team','Status',''],scoped.map(c=>[
        ctx.link(ctx.esc(c.name || c.id),'case/'+c.id),riskScope(ctx,c),ctx.esc(c.owner||'Unassigned'),stateLabel(ctx,c.status),ctx.link('Inspect case','case/'+c.id)
      ])):plain(ctx,'No blocked cases are recorded in this domain.')),
      'Cases that need a bank decision across payment, identity, credit and operational workflows.')+
      ctx.section('Run exceptions to investigate',rows.length?ctx.table(['Run','Affected system','Reported status','Observed',''],rows.map(r=>[
        ctx.link(ctx.esc(r.id),'run/'+r.id),connectorLink(ctx,r.connector),stateLabel(ctx,r.status),ctx.esc(formatDate(r.at)),ctx.btn('Investigate','delivery-review',r.id)
      ])):plain(ctx,'No exceptions match these filters.'),
      'A failed attempt or blocked request can be inspected without changing the case.',titleJump(ctx,'Delivery queue','integrations/deliveries'));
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
    if (ctx.cases.some(c=>c.id===reference)) return 'case/'+reference;
    if (/^RUN-[A-Z0-9]+$/.test(reference)) return 'run/'+reference;
    return entry.assistant ? 'governance/trust?assistant='+encodeURIComponent(entry.assistant) : '';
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
      return [ctx.esc(formatDate(auditTime(e))),'<strong>'+ctx.esc(auditAction(e))+'</strong>',
        ctx.esc(e.actor || 'Actor unavailable')+(e.role?'<br><small>'+ctx.esc(e.role)+'</small>':''),
        route?ctx.link(ctx.esc(reference),route):ctx.esc(reference),
        e.caseId?ctx.link(ctx.esc(e.caseId),'case/'+e.caseId):'·',
        ctx.esc(auditDetail(e))+(e.reason?'<br><small>'+ctx.esc(e.reason)+'</small>':''),
        ctx.esc(e.source || 'Workspace activity')];
    });
    return '<div class="pv-context-links">'+ctx.link('Fraud, risk & incidents','governance/incidents')+'</div>'+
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
    const sub = ctx.sub || 'trust';
    const screens = {overview:trust,trust,grants,policies:policyList,evaluations:evaluationList,
      regulatory:regulatoryReporting,incidents,audit:auditTable};
    return '<div class="pv-stack">'+(screens[sub] || trust)(ctx)+'</div>';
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
        p95:p95(runs.map(r=>num(r.ms)).filter(Boolean)),failures:runs.filter(isTechnicalException).length};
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

  function infra(ctx) {
    if (ctx.sub==='budget' || ctx.sub==='usage') {
      const description = ctx.sub==='budget'?'Open the organisation-wide monthly cap, forecast and evaluation allowance.':
        'Open the metered spend, token counts and cost allocation for your selected dates.';
      return ctx.section(ctx.sub==='budget'?'Budget controls':'Usage overview',plain(ctx,description),'',ctx.link('Open '+(ctx.sub==='budget'?'Budget':'Usage overview'),
        ctx.sub==='budget'?'operations/budget':'operations'));
    }
    return '<div class="pv-stack">'+models(ctx)+'</div>';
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
    'risk-scope': (arg,ctx) => {ctx.state.pvRiskScope=arg;},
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
        ['P95 time',elapsed(m.p95)],['Execution exceptions',count.format(m.failures)]
      ])+actions(ctx,m.runs.length?ctx.link('Inspect the most recent run','run/'+m.runs[0].id):'',
        ctx.link('Open evaluations','governance/evaluations'))};
    },
  };

  window.bankToolCatalogue = tools;
  window.regulatoryObligations = regulatoryObligations;
  window.platformViews = {integrations,governance,infra,governanceSummary,integrationNavigation};
  window.platformActions = platformActions;

})();
