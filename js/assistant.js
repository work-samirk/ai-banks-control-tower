(() => {
  const scenarios = [
    {
      id: 'payment', title: 'Payment dispute', agent: 'a21',
      intent: 'Track a card payment dispute', read: 'Read the status of this dispute',
      request: 'Draft a dispute for review', evidence: 'Card ending 4382 · duplicate charge of ₹2,850',
      detail: 'The disputes team is comparing the two card postings and has not issued a credit.',
      bankOwner: 'Disputes operations', source: 'Card processor, bank ledger and dispute case system'
    },
    {
      id: 'onboarding', title: 'Account onboarding', agent: 'a01',
      intent: 'Check my savings application', read: 'Read this application’s status',
      request: 'Route updated address evidence', evidence: 'Savings application · address evidence requires review',
      detail: 'The onboarding team needs a current address document before the application can proceed.',
      bankOwner: 'Retail onboarding', source: 'Onboarding platform and customer identity records'
    },
    {
      id: 'card', title: 'Card controls', agent: 'a07',
      intent: 'Check a replacement card request', read: 'Read the replacement status',
      request: 'Draft a card replacement request', evidence: 'Card ending 7914 · replacement order',
      detail: 'The replacement was requested. Dispatch confirmation is still pending.',
      bankOwner: 'Card servicing', source: 'Card processor and service case system'
    },
    {
      id: 'loan', title: 'Loan application', agent: 'a09',
      intent: 'Check my loan application', read: 'Read the application checklist',
      request: 'Send the missing-item checklist', evidence: 'Home loan application · repayment mandate pending',
      detail: 'The offer is recorded. The repayment mandate still needs verification by lending operations.',
      bankOwner: 'Lending operations', source: 'Loan origination and mandate systems'
    },
    {
      id: 'wealth', title: 'Portfolio review', agent: 'a17',
      intent: 'View my review appointment status', read: 'Read this appointment status',
      request: 'Request an adviser review', evidence: 'Portfolio review · adviser appointment requested',
      detail: 'An adviser has your review request and will contact you through the bank’s approved channel.',
      bankOwner: 'Wealth advisory', source: 'Wealth platform and appointment register'
    },
    {
      id: 'insurance', title: 'Insurance servicing', agent: 'a18',
      intent: 'Check an insurance servicing request', read: 'Read this service request’s status',
      request: 'Prepare a request for the insurer', evidence: 'Policy servicing · nominee update',
      detail: 'The bank has forwarded your request. The insurer’s acknowledgement is pending.',
      bankOwner: 'Insurance servicing', source: 'Bank referral record and eligible insurer response'
    },
    {
      id: 'refund', title: 'Merchant refund', agent: 'a20',
      intent: 'Check a merchant refund', read: 'Read this refund’s confirmation status',
      request: 'Draft a refund investigation', evidence: 'Merchant payment · partial refund of ₹620',
      detail: 'The processor acknowledged the refund. Bank posting confirmation is still pending.',
      bankOwner: 'Payments operations', source: 'Acquiring processor, merchant settlement file and bank ledger'
    }
  ];

  const suggested = {
    overview: ['What is due before RBI submission Friday?', 'What did we spend this week and are we within budget?', 'Which overdue approvals are with my team?'],
    functions: ['Summarise this function’s workload', 'Show unresolved cases in this area', 'Which agent needs an integration?'],
    case: ['What evidence is missing?', 'Why is this case waiting?', 'Draft a follow-up for the owner'],
    run: ['What happened in this run?', 'Which connector did it use?', 'Show the related case'],
    agent: ['What does this agent need to run?', 'Show recent runs for this agent', 'What are its approval boundaries?'],
    connector: ['Is this connection healthy?', 'Which workflows depend on this connection?', 'Show recent connector activity'],
    integrations: ['What does the degraded core banking connection affect?', 'Which connectors need attention?', 'How does customer access work?'],
    governance: ['What is due before RBI submission Friday?', 'Which actions are waiting for approval?', 'How does customer access work?'],
    operations: ['What did we spend this week and are we within budget?', 'Which agents cost the most?'],
    infra: ['Which agents cost the most?', 'Show runs with errors', 'Explain model costs'],
    runs: ['Show runs with errors', 'What did agents do recently?', 'Which agents cost the most?']
  };
  const staffState = ctx => ctx.state.staffAssistant ??= {messages: [], drafts: []};
  const labState = ctx => ctx.state.customerJourney ??= {scenario: 'payment', channel: 'bank', grants: {}, events: [], request: false};
  const string = value => String(value ?? '');
  const normalize = value => string(value).trim().toLowerCase();
  const isStatus = (row, pattern) => pattern.test(normalize(row?.status));
  const iso = () => new Date().toISOString();
  const money = value => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 2}).format(value);
  const nameOf = row => row?.name || row?.title || row?.id || 'Record';
  const refsFor = (type, rows) => rows.map(row => [
    type === 'case' ? row.id + ' · ' + nameOf(row) : nameOf(row), type + '/' + row.id
  ]);
  const audit = (ctx, group, action, target, detail) => {
    (ctx.state.audit ??= []).unshift({id: group + '-' + Date.now(), action, target, detail, at: iso(), actor: group === 'assistant' ? 'Assistant' : 'Customer Journey Lab'});
  };
  const collection = (ctx, name) => Array.isArray(ctx[name]) ? ctx[name] : [];
  const agentFor = (ctx, key) => collection(ctx, 'agents').find(row => row.id === key || nameOf(row) === key);
  const connectorFor = (ctx, key) => collection(ctx, 'connectors').find(row => row.id === key || nameOf(row) === key);
  const getRoute = ctx => {
    if (typeof ctx.route === 'string') return ctx.route.replace(/^[#/]+/, '');
    if (Array.isArray(ctx.route)) return ctx.route.join('/');
    return [ctx.tab || 'overview', ctx.sub].filter(Boolean).join('/');
  };
  const recordContext = ctx => {
    const route = getRoute(ctx);
    const [kind, ref] = route.split('?')[0].split('/');
    const record = collection(ctx, {case:'cases', run:'runs', agent:'agents', connector:'connectors'}[kind]).find(row => row.id === ref);
    return {kind, ref, record, route};
  };
  const scopedCases = (ctx, context) => {
    const pool = collection(ctx, 'cases');
    if (context.kind !== 'function' || !context.ref) return pool;
    const branch = collection(ctx, 'branches').find(row => row.id === context.ref);
    return pool.filter(row => row.branch === context.ref || row.branch === branch?.id || row.branch === branch?.name);
  };
  const routeURL = (route, scope) => route + '?' + new URLSearchParams(scope);
  const dateBookmark = bounds => bounds.end > bounds.start ?
    {from:reportDate(bounds.start),through:reportDate(bounds.end - 1)} : {};
  const caseReference = value => value.match(/\bfbc-[bt]?\d+(?:-\d+)?\b/i)?.[0].toUpperCase();
  const pickCase = (ctx, input, context) => {
    const pool = collection(ctx, 'cases');
    const explicit = caseReference(input);
    if (explicit) return pool.find(row => row.id === explicit);
    return (context.kind === 'case' ? context.record : undefined) ||
      (context.kind === 'run' ? pool.find(row => row.id === context.record?.caseId) : undefined) ||
      (/\b(?:this|that|it|same)\b/.test(input) ? pool.find(row => row.id === staffState(ctx).caseId) : undefined);
  };
  const reply = (body, links = [], action = null, prompts = []) => ({body, links, action, prompts});
  const story = row => row?.summary || row?.description || '';
  const dt = new Intl.DateTimeFormat('en-GB', {
    weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZone:'Asia/Kolkata'
  });
  const date = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',timeZone:'Asia/Kolkata'});
  const monthName = new Intl.DateTimeFormat('en-GB', {month:'long',year:'numeric',timeZone:'Asia/Kolkata'});
  const plural = (count, noun, multiple = noun + 's') => count.toLocaleString('en-IN') + ' ' + (count === 1 ? noun : multiple);
  const sentence = value => /[.!?]$/.test(value) ? value : value + '.';

  function regulatoryReply(ctx, input) {
    const obligations = window.regulatoryObligations?.(collection(ctx,'cases')) || [];
    const now = reportingClock(), start = reportDayStart(reportDate(now));
    const todayWeekday = new Date(start + day / 2).getUTCDay();
    const target = /friday/.test(input) ? 5 : /monday/.test(input) ? 1 : /tuesday/.test(input) ? 2 :
      /wednesday/.test(input) ? 3 : /thursday/.test(input) ? 4 : /saturday/.test(input) ? 6 : 0;
    const asksWeekday = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(input);
    const end = asksWeekday ? start + ((target - todayWeekday + 7) % 7 + 1) * day :
      /tomorrow/.test(input) ? start + 2 * day : /today/.test(input) ? start + day : Infinity;
    if (!window.regulatoryObligations) return reply('The reporting calendar is unavailable in this workspace.', [['Open governance','governance']]);
    const open = obligations.filter(row => row.due < end && !/^(submitted|closed|complete[d]?)$/i.test(row.status));
    const windowName = Number.isFinite(end) ? 'Through ' + date.format(end - 1) + ' IST' : 'In the reporting calendar';
    if (!open.length) return reply(windowName + ', there are no pending obligations in the reporting calendar.', [['Open regulatory calendar','governance/regulatory']]);
    const statusLabels = {'Open evidence':'still needs evidence','Ready for sign-off':'is ready for sign-off'};
    const details = open.slice(0, 3).map(row => row.title + ' ' +
      (statusLabels[row.status] || ('is marked ' + row.status.toLowerCase())) + '. ' +
      (row.due < now ? 'Deadline passed at ' : 'Due ') + dt.format(row.due) + ' IST. ' +
      'Owner ' + row.owner + '. ' + (row.blocker ? sentence(row.blocker) : ''));
    const wait = open.length === 1 ? ' awaits ' : ' await ';
    return reply(windowName + ', ' + plural(open.length,'obligation') + wait + 'sign-off or evidence. ' + details.join(' '),
      [...open.slice(0, 3).map(row => [row.title, routeURL('governance/regulatory',{obligation:row.id})]), ['Open regulatory calendar','governance/regulatory']]);
  }

  function connectorReply(ctx, connection) {
    if (!connection) return reply('Core banking is unavailable in the connection inventory.', [['Open systems','integrations/systems']]);
    const current = reportingWindow(ctx.params);
    const runs = runsInWindow(current).filter(row => row.connector === connection.id);
    const clients = collection(ctx,'agents').filter(row => row.dependencies?.includes(connection.id));
    const exceptions = runs.filter(isTechnicalException);
    const failedCases = new Set(exceptions.map(row => row.caseId));
    const unresolved = collection(ctx,'cases').filter(row => failedCases.has(row.id) && row.status !== 'Resolved');
    const affected=window.phase6Data?.connectionFix?clients.filter(candidate=>window.phase6Data.connectionFix(
      candidate,caseCohorts(current).open||[],connector,deployment)):clients;
    const workload = affected.length ? ' ' + plural(affected.length,'live agent') +
      ' with open work: ' + affected.slice(0,3).map(nameOf).join(', ') + '.' : '';
    return reply(nameOf(connection) + ' is marked ' + connection.health.toLowerCase() + '. ' +
      plural(clients.length,'catalogue agent') + ' depend on it. In ' + reportingLabel(current) + ', there were ' +
      plural(runs.length,'attempt') + ' through this connector, including ' + plural(exceptions.length,'technical exception') +
      ' linked to ' + plural(unresolved.length,'currently open case') + '.' + workload + ' Owner ' + connection.owner + '.',
      [['Connection and current health','connector/' + connection.id],['See dependent agents','connector/' + connection.id + '/agents'],
        ['Inspect connector exceptions',routeURL('runs/all',{connector:connection.id,outcome:'exception',...dateBookmark(current)})]]);
  }

  function costReply(ctx, input) {
    const meter = window.aiOpsData;
    if (!meter) return reply('Usage records are not available.', [['Open Usage & Cost','operations']]);
    const latest = reportingClock(), through = reportDate(latest), end = reportDayStart(through) + day;
    const week = {start:end - 7 * day,end};
    const asksWeek = /\bweek\b|(?:seven|7) days/.test(input);
    const bounds = asksWeek ? week : reportingWindow(ctx.params);
    const rows = meter.entries(ctx.state);
    const totals = meter.summarize(meter.filterRecords(rows,bounds));
    const budget = window.aiOpsViews.budgetSummary(ctx.state);
    const {bounds:monthlyBounds,totals:monthly,limits:settings,forecast} = budget;
    const latestMetered = meter.filterRecords(rows,bounds).map(row => row.date).sort().at(-1);
    const coverage = totals.unpricedRecords ? ' ' + plural(totals.unpricedRecords,'meter record') + ' still lack charges.' : '';
    const meterWindow = reportingLabel(bounds);
    const spendText = totals.spendPaise == null ? 'No priced usage records were available for ' + meterWindow + '.' :
      money(totals.spendPaise/100) + ' recorded for ' + meterWindow + ' from ' + plural(totals.runs,'metered run') +
      ' across the bank.' + (latestMetered < reportDate(bounds.end - 1) ? ' Latest posted usage ' + date.format(reportDayStart(latestMetered)) + '.' : '') + coverage;
    const budgetText = monthly.spendPaise == null ? 'No priced records are available for the monthly cap.' :
      'The ' + monthName.format(monthlyBounds.start) + ' meter shows ' + money(monthly.spendPaise/100) + ' against ' +
      'the ' + money(settings.cap/100) + ' cap through ' + date.format(monthlyBounds.end - 1) + '. ' +
      (monthly.spendPaise > settings.cap ? 'The recorded total is over the cap.' :
        monthly.spendPaise === settings.cap ? 'The recorded total has reached the cap.' : 'The recorded total is within the cap.') + ' ' +
      (forecast > settings.cap ? 'The month-end forecast of ' + money(forecast/100) + ' exceeds the cap.' :
        monthly.spendPaise/settings.cap * 100 >= settings.alert ? 'The recorded total has reached the budget alert threshold.' :
        'The month-end forecast is within the cap.') +
      (monthly.unpricedRecords ? ' The budget comparison covers priced usage.' : '');
    const periodScope = asksWeek ? {period:'7',...dateBookmark(week)} : {};
    const links = [[asksWeek ? 'See the 7-day usage report' : 'Open Usage & Cost', asksWeek ?
      routeURL('operations/spend',periodScope) : 'operations'],['Review budget and forecast','operations/budget']];
    return reply(spendText + ' ' + budgetText,links);
  }

  function overdueReply(ctx, context) {
    const person = presenterPerson();
    const isReviewer = ctx.state.role === 'Operations reviewer' || ctx.state.role === 'Technology operator';
    const functionId = context.kind === 'function' ? context.ref : ctx.params?.get?.('branch');
    const selectedFunction = collection(ctx,'branches').find(row => row.id === functionId);
    const roleScope = isReviewer ? {owner:person.team} : selectedFunction ? {branch:selectedFunction.id} : null;
    if (!roleScope) return reply('Your ' + ctx.state.role.toLowerCase() + ' role does not have a single approval queue. Open a bank function or select an owner to see its overdue approvals.',
      [['See past-deadline approvals',routeURL('cases/overdue',{status:'Needs review'})],['Choose a bank function','functions']]);
    const now = reportingClock();
    const defaultWindow = reportingWindow();
    const current = defaultWindow.current ? defaultWindow : {start:reportDayStart(reportDate(now)) - 29 * day,
      end:reportDayStart(reportDate(now)) + day,clock:now,current:true};
    const reviewCases = casesInWindow(current).filter(row => row.status === 'Needs review' &&
      Object.entries(roleScope).every(([key,value]) => row[key] === value));
    const late = reviewCases.filter(row => caseOverdue(row,now)).sort((a,b) => a.deadline - b.deadline);
    const scopeName = isReviewer ? person.team : selectedFunction.short;
    return reply(scopeName + ' has ' + plural(late.length,'overdue approval') + ' in ' + reportingLabel(current) + '.' +
      (late.length ? ' Earliest deadline ' + dt.format(late[0].deadline) + ' IST for ' + late[0].id + '.' : '') +
      (reviewCases.length > late.length ? ' ' + plural(reviewCases.length - late.length,'other review') + ' awaiting a decision.' : ''),
      [['Open the overdue approval queue',routeURL('cases/overdue',{status:'Needs review',...roleScope,...dateBookmark(current)})],
        ...refsFor('case',late.slice(0,3))]);
  }

  function caseReply(ctx, bankCase, asksEvidence) {
    const linked = allRuns().filter(run => run.caseId === bankCase.id).sort((a,b) => b.at - a.at);
    const latest = linked[0];
    const hold = caseHoldingPoint(bankCase, latest);
    const proof = [latest?.result?.missing || [], latest?.stages?.flatMap(step => step.missing || []) || []].flat().filter(item => typeof item === 'string');
    const amlRequest = bankCase.amlDecision?.requestedEvidenceId;
    if (amlRequest === amlClearingConfirmation.id && !latest?.evidence?.some(item => item.id === amlRequest)) proof.push(amlClearingConfirmation.title);
    const received = new Set((latest?.evidence || []).map(item => item.title));
    const missing = [...new Set(proof)].filter(title => !received.has(title));
    const summary = story(bankCase);
    const text = asksEvidence && missing.length ? 'The latest attempt lists ' + missing.join(', ') + ' as missing. ' :
      asksEvidence && hold.label !== 'Missing bank evidence' ? 'No missing item is listed in the latest evidence record. ' : '';
    const deadline = knownDeadline(bankCase) && bankCase.status !== 'Resolved' ? ' ' +
      (caseOverdue(bankCase,reportingClock()) ? 'Deadline passed ' : 'Review due ') + dt.format(bankCase.deadline) + ' IST.' : '';
    const result = latest ? ' Latest run ' + latest.id + ' · ' + latest.status.toLowerCase() + '.' : '';
    return reply(bankCase.id + ' · ' + hold.label + '. ' + text + (summary ? sentence(summary) + ' ' : '') +
      'Owner ' + (bankCase.owner || 'unassigned') + '.' + deadline + result,
      [['Open case and evidence','case/' + bankCase.id],...refsFor('run',linked.slice(0,1))]);
  }

  function formReply(prompt, ctx) {
    const input = normalize(prompt);
    const context = recordContext(ctx);
    const bankCase = pickCase(ctx, input, context);
    const visibleRuns = collection(ctx, 'runs');
    const activeRun = context.kind === 'run' ? context.record : undefined;
    const ref = activeRun?.connector || bankCase?.connector;
    const connector = (context.kind === 'connector' ? context.record : undefined) || connectorFor(ctx, ref);
    const agent = (context.kind === 'agent' ? context.record : undefined) || agentFor(ctx, bankCase?.agent || activeRun?.agent);
    const pending = scopedCases(ctx, context).filter(row => isStatus(row, /await|review|approval|pending|escalat/));
    const failedRuns = visibleRuns.filter(row => isStatus(row, /failed|error|blocked|denied|unknown|retry/));
    const explicit = caseReference(input);
    if (explicit && !bankCase) return reply(explicit + ' is unavailable in the case register.', [['Search cases',routeURL('cases/all',{search:explicit})]]);
    if (bankCase) staffState(ctx).caseId = bankCase.id;
    if (/\b(rbi|regulator|regulatory|supervisory)\b/.test(input) && /due|deadline|calendar|filing|submi/.test(input)) return regulatoryReply(ctx,input);
    if (/\bcore banking\b/.test(input) && /connection|connector|degrad|affect|impact|health|depend/.test(input)) {
      return connectorReply(ctx,collection(ctx,'connectors').find(row => /core banking/i.test(row.name)));
    }
    if (/overdue|past (the )?deadline|late/.test(input) && /approval|review/.test(input)) return overdueReply(ctx,context);
    if (/budget|spend|spent|cost/.test(input) && /this week|week|budget|spend|spent/.test(input)) return costReply(ctx,input);
    if (/customer access|customer grant|external assistant|mcp/.test(input)) {
      return reply('A personal assistant gets a read grant for one customer record after the bank checks ownership and consent. A request that changes a record returns to the bank channel for confirmation. The Customer Journey Lab shows both paths and the denied response after revocation.', [['Open Customer Journey Lab','integrations/lab']]);
    }
    if (/cost|spend|expensive/.test(input)) {
      const costs = new Map();
      for (const run of visibleRuns) {
        const value = Number(run.cost);
        if (Number.isFinite(value) && value > 0) costs.set(run.agent, (costs.get(run.agent) || 0) + value);
      }
      const top = [...costs.entries()].sort((a,b) => b[1] - a[1]).slice(0, 3);
      const ranked = top.map(([key, cost]) => (agentFor(ctx, key)?.name || key || 'Unassigned agent') + ' ' + money(cost)).join(', ');
      return reply(top.length ? 'Highest charges attributed to individual agent traces in ' + reportingLabel(reportingWindow(ctx.params)) + ' include ' +
        ranked + '. This includes retries. The usage report covers the bank-wide meter.' :
        'No individual trace charges were recorded in this view.', [['Open Usage & Cost','operations'],['Compare workflow usage','operations/workflows']]);
    }
    if (/draft|follow.up|prepare.*(note|task)|escalat/.test(input) && bankCase) {
      return reply('I can prepare an internal follow-up for ' + (bankCase.owner || 'the case owner') + ' on ' + bankCase.id + '. I’ll include the current status, the next evidence check and the case reference.', refsFor('case',[bankCase]), {label:'Preview follow-up', kind:'assistant-preview', arg:bankCase.id});
    }
    const explicitlyAboutCase = /why|evidence|waiting|block|related case/.test(input);
    const aboutSelectedCase = !activeRun && /handoff|status|happened/.test(input);
    if (bankCase && (explicitlyAboutCase || aboutSelectedCase)) return caseReply(ctx,bankCase,/evidence|missing/.test(input));
    if (!bankCase && /\b(?:why.*waiting|missing evidence|evidence.*missing)\b/.test(input) && /case|evidence/.test(input)) {
      return reply('Open the case or include its reference so I can check the decision and evidence.', [['Find a case','cases/all']]);
    }
    if (/run|step|connector|connection|integration|system|health|timeout/.test(input)) {
      if (activeRun) {
        return reply('Run ' + activeRun.id + ' shows ' + (activeRun.status || 'an open execution') + '. ' + (connector ? 'It references ' + nameOf(connector) + ', currently ' + (connector.health || 'recorded in the connector register') + '. ' : '') + 'The run trace shows the recorded tool result, attempt history and any acknowledgement.', [...refsFor('run',[activeRun]), ...refsFor('connector',connector ? [connector] : []), ...refsFor('case',bankCase ? [bankCase] : [])]);
      }
      if (connector) {
        if (/depend|affect|impact/.test(input)) return connectorReply(ctx,connector);
        const dependents = visibleRuns.filter(run => run.connector === connector.id).slice(0, 3);
        return reply(nameOf(connector) + ' is marked ' + (connector.health || 'available') + '. ' + (connector.summary || connector.read || '') + ' Open the connector to verify scope, owner and recent delivery status.', [...refsFor('connector',[connector]), ...refsFor('run',dependents)]);
      }
      if (agent) {
        const recent = visibleRuns.filter(run => run.agent === agent.id || run.agent === agent.name).slice(0, 3);
        return reply(nameOf(agent) + ' uses the bank systems and approval path listed in its integration plan. ' + (story(agent) ? story(agent) + ' ' : '') + (recent.length ? 'Open a recent run for execution details.' : 'No runs were recorded for this period.'), [...refsFor('agent',[agent]), ...refsFor('run',recent)]);
      }
      if (/connector|connection|integration|system|health/.test(input)) {
        const exceptions = collection(ctx,'connectors').filter(row => /blocked|pending|degraded|failed|slow|attention|unavailable/.test(normalize(row.health))).slice(0, 3);
        return reply(exceptions.length ? 'The connector register flags ' + exceptions.map(row => nameOf(row) + ' (' + row.health + ')').join(', ') + '. Check the recorded evidence and who owns the next action.' : 'The connector register has no open connection issues.', [...refsFor('connector',exceptions), ['Open bank integrations','integrations']]);
      }
      const selected = /failed|error|timeout|block/.test(input) ? failedRuns : visibleRuns;
      return reply(selected.length ? 'I found ' + selected.length + ' matching runs. Open a run for steps and results.' : 'No runs match that request.', [...refsFor('run',selected.slice(0, 3)), ['Open matching runs', /failed|error|timeout|block/.test(input) ? routeURL('runs/all',{outcome:'exception'}) : 'runs/all']]);
    }
    if (/approval|review|evidence|waiting|case|workload|queue|backlog|attention/.test(input)) {
      const pool = /(?<!un)resolved|closed/.test(input) ? scopedCases(ctx, context).filter(row => isStatus(row,/resolved|closed|complete/)) : pending;
      return reply(pool.length ? 'I found ' + pool.length + ' matching cases ' + (context.kind === 'function' ? 'in this function' : 'across the workspace') + '. Open a case to review its owner, evidence and next required decision.' : 'No cases in this view match your request.', [...refsFor('case',pool.slice(0, 3)), ['Open matching cases', /(?<!un)resolved|closed/.test(input) ? routeURL('cases/all',{status:'Resolved',...(context.kind === 'function' ? {branch:context.ref} : {})}) : routeURL('cases/all',{status:'Unresolved',...(context.kind === 'function' ? {branch:context.ref} : {})})]]);
    }
    if (agent && /agent|permissions|approval|boundar|what does|workflow/.test(input)) {
      return reply(nameOf(agent) + '. ' + (story(agent) || 'The agent profile describes its workflow and review requirements.') + ' Open the agent record to review its preconditions, permissions and approval owner.', refsFor('agent',[agent]));
    }
    if (bankCase && (/case|summary|describe|status/.test(input) || explicit)) {
      return reply(nameOf(bankCase) + ' is ' + (bankCase.status || 'open') + '. ' + (story(bankCase) || 'Open the case to see the linked evidence and next step.') + ' I can also prepare a follow-up for its owner.', refsFor('case',[bankCase]), {label:'Preview follow-up',kind:'assistant-preview',arg:bankCase.id});
    }
    const prompts = suggested[context.kind === 'function' ? 'functions' : context.kind] || suggested.overview;
    return reply(context.record ? 'I could not match that to data for ' + (context.ref || nameOf(context.record)) +
      '. Choose a question below or include another record reference.' : 'Choose a workspace question below, or give me a case reference to look up.',
      [], null, prompts.slice(0, 2));
  }

  function messageHtml(ctx, message) {
    if (message.role === 'you') return '<article class="staff-message staff-message-user"><span>You</span><p>' + ctx.esc(message.body) + '</p></article>';
    const links = (message.links || []).map(([label, route]) => ctx.link(label.replace(/Professional Agents/gi,'Professional Agents'), route)).join('');
    const action = message.action ? ctx.btn(message.action.label, message.action.kind, message.action.arg, 'primary') : '';
    const prompts = (message.prompts || []).map(prompt => ctx.btn(prompt,'assistant-message',prompt)).join('');
    return '<article class="staff-message"><span>Assistant</span><p>' + ctx.esc(message.body) + '</p>' +
      (links ? '<div class="staff-references">' + links + '</div>' : '') +
      (action || prompts ? '<div class="staff-actions">' + action + prompts + '</div>' : '') + '</article>';
  }

  const chatIcon = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.55-4.15A8.5 8.5 0 1 1 21 11.5Z"/><path d="M9 10h6m-6 4h4"/></svg>';
  const sendIcon = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m3 4 18 8-18 8 4-8-4-8Zm4 8h14"/></svg>';

  window.assistantPanel = ctx => {
    const state = staffState(ctx);
    const context = recordContext(ctx);
    const promptGroup = ({'agent-detail':'agent','connector-detail':'connector','run-detail':'run','case-detail':'case',function:'functions'}[context.kind]) || context.kind;
    const prompts = suggested[promptGroup] || suggested.overview;
    const scope = context.record ? nameOf(context.record) : ({overview:'Control Tower',operations:'Usage & Cost',functions:'Bank functions',cases:'Cases and approvals',runs:'Agent runs',marketplace:'Professional Agents',integrations:'Bank integrations',governance:'Governance',infra:'Infrastructure and cost'}[promptGroup] || 'Control Tower');
    const roleLabel = typeof ctx.state.role === 'string' ? ctx.state.role : 'Bank employee';
    const history = state.messages.length ? state.messages.map(m => messageHtml(ctx, m)).join('') :
      '<div class="staff-welcome"><div class="staff-emblem" aria-hidden="true">' + chatIcon + '</div><h3>How can I help?</h3><p>Ask about a case, a workflow, an approval or how an agent used a bank system.</p></div>';
    requestAnimationFrame(() => {
      const region = document.getElementById('staffAssistantLog');
      if (region && state.messages.length) region.scrollTop = region.scrollHeight;
    });
    return '<section class="staff-assistant" aria-label="Assistant"><header class="staff-head"><div class="staff-head-icon" aria-hidden="true">' + chatIcon + '</div><div><h2>Assistant</h2><p>' + ctx.esc(roleLabel) + ' workspace</p></div><button type="button" class="staff-close" data-act="assistant-toggle" aria-label="Close Assistant">' + ctx.icon('X') + '</button></header>' +
      '<div class="staff-context"><span>Looking at</span><b>' + ctx.esc(scope) + '</b></div>' +
      '<div class="staff-log" id="staffAssistantLog" role="log" aria-label="Assistant conversation">' + history + '</div>' +
      '<div class="staff-prompts" aria-label="Suggested questions">' + prompts.map(prompt => ctx.btn(prompt, 'assistant-message', prompt)).join('') + '</div>' +
      '<form class="staff-form" data-assistant-form data-command="assistant-message"><label for="staffQuestion" class="staff-sr">Ask a question</label><input name="message" id="staffQuestion" type="text" maxlength="500" autocomplete="off" placeholder="Ask about this workspace…"><button type="submit" title="Send question" aria-label="Send question">' + sendIcon + '</button></form>' +
      '</section>';
  };

  function selectedScenario(state) {
    return scenarios.find(item => item.id === state.scenario) || scenarios[0];
  }

  function linkedCase(ctx, scenario) {
    const agent = agentFor(ctx, scenario.agent);
    if (!agent) return undefined;
    return collection(ctx,'cases').find(row => row.journeyScenario === scenario.id) || collection(ctx,'cases').find(row => row.featured && row.agent === agent.id) || collection(ctx,'cases').find(row => row.agent === agent.id);
  }

  function matchingGrant(ctx, scenario) {
    const state = labState(ctx);
    const id = state.grants[scenario.id];
    return (ctx.state.grants || []).find(grant => grant.id === id);
  }

  const isGrantActive = grant => grant && /^active$/.test(normalize(grant.status)) &&
    (!grant.expires || !Number.isFinite(Date.parse(grant.expires)) || Date.parse(grant.expires) > Date.now());

  function labEvent(ctx, action, result) {
    const state = labState(ctx);
    const scenario = selectedScenario(state);
    const bankCase = linkedCase(ctx, scenario);
    state.events.unshift({action, result, when: iso(), scenario: scenario.id, channel: state.channel});
    state.events = state.events.slice(0, 16);
    audit(ctx, 'journey', action, bankCase?.id || scenario.title, result);
  }

  const buttonChecked = (ctx, label, action, argument, checked) =>
    '<button type="button" class="journey-choice' + (checked ? ' is-selected' : '') +
    '" data-act="' + action + '" data-arg="' + ctx.esc(argument) + '" aria-pressed="' + checked + '">' + ctx.esc(label) + '</button>';

  window.customerLab = ctx => {
    const state = labState(ctx);
    const scenario = selectedScenario(state);
    const bankCase = linkedCase(ctx, scenario);
    const agent = agentFor(ctx, scenario.agent);
    const currentGrant = matchingGrant(ctx, scenario);
    const branch = state.channel === 'bank';
    const trusted = window.agentTrustRegistry.isVerified(ctx.state,branch?'bank':'personal');
    const active = isGrantActive(currentGrant);
    const recent = state.events.filter(event => event.scenario === scenario.id && event.channel === state.channel);
    const latest = recent[0];
    const steps = branch
      ? [['Select a bank record', scenario.evidence], ['Prepare the request', scenario.request], ['Confirm in the bank channel','The request enters the bank’s review queue.']]
      : [['Request limited access', scenario.read], ['Grant or decline','Customer confirms in the bank’s consent screen.'], ['Retrieve or revoke','The external assistant receives only the permitted status.']];
    const buttons = !trusted ? ctx.link('Open Agent Trust Registry','governance/trust?assistant='+(branch?'bank':'personal')) : branch ?
      [ctx.btn(state.request ? 'Confirm bank request' : scenario.request, state.request ? 'journey-confirm' : 'journey-prepare', '', 'primary'), ctx.btn('Read current status','journey-read')].join('') :
      [trusted ? ctx.btn(active ? 'Use the granted tool' : 'Request bank consent', active ? 'journey-read' : 'journey-prepare', '', 'primary') : ctx.link('Open Agent Trust Registry','governance/trust?assistant=personal'), currentGrant && active ? ctx.btn('Revoke access','journey-revoke') : '', ctx.btn('Try status lookup','journey-read')].join('');
    const confirmation = !branch && trusted && state.request ?
      '<div class="journey-consent"><h4>Bank consent review</h4><p>' + ctx.esc(scenario.read) + ' for the selected record. Access expires after one hour.</p><div class="journey-actions">' + ctx.btn('Grant read access','journey-grant','','primary') + ctx.btn('Decline','journey-decline') + '</div></div>' : '';
    const statusText = !trusted ? 'Assistant access suspended' : branch ? 'Bank customer session' : active ? 'Active read grant' : currentGrant?.status === 'Revoked' ? 'Access revoked' : 'Customer consent required';
    return '<div class="customer-lab"><section class="journey-intro"><div><h2>Customer Journey Lab</h2><p>Use the bank assistant or an external assistant to access the same bank record.</p></div></section>' +
      '<div class="journey-selector" aria-label="Choose a banking journey">' + scenarios.map(item => buttonChecked(ctx,item.title,'journey-scenario',item.id,item.id === scenario.id)).join('') + '</div>' +
      '<div class="journey-paths" aria-label="Choose an assistant">' + buttonChecked(ctx,'Bank assistant','journey-channel','bank',branch) + buttonChecked(ctx,'Personal assistant via Bank MCP','journey-channel','external',!branch) + '</div>' +
      '<div class="journey-grid"><section class="journey-panel"><header><div><h3>' + ctx.esc(scenario.intent) + '</h3><p>' + ctx.esc(scenario.evidence) + '</p></div>' + ctx.badge(statusText) + '</header><ol class="journey-steps">' +
      steps.map(([title,detail]) => '<li><div><strong>' + ctx.esc(title) + '</strong><p>' + ctx.esc(detail) + '</p></div></li>').join('') + '</ol>' +
      '<div class="journey-actions">' + buttons + '</div>' + confirmation +
      (latest ? '<div class="journey-result" aria-live="polite"><strong>' + ctx.esc(latest.action) + '</strong><p>' + ctx.esc(latest.result) + '</p></div>' : '') + '</section>' +
      '<section class="journey-panel"><header><div><h3>Bank record and evidence</h3><p>Shared record, separate access</p></div></header><dl class="journey-details"><div><dt>Bank owner</dt><dd>' + ctx.esc(scenario.bankOwner) + '</dd></div><div><dt>System of record</dt><dd>' + ctx.esc(scenario.source) + '</dd></div><div><dt>Permission</dt><dd>' + ctx.esc(!trusted ? 'Request blocked by the Agent Trust Registry' : branch ? 'Verified customer session' : active ? 'Read this record only' : 'No active read grant') + '</dd></div>' +
      (currentGrant ? '<div><dt>Grant reference</dt><dd>' + ctx.esc(currentGrant.id) + '</dd></div>' : '') +
      '</dl><div class="journey-actions">' + (bankCase ? ctx.link('Open linked operational case', 'case/' + bankCase.id) : '') +
      (agent ? ctx.link('Open agent profile', 'agent/' + agent.id) : '') + '</div></section></div>' +
      '<section class="journey-panel journey-history"><header><div><h3>Activity and receipts</h3><p>Requests, decisions and responses in this journey</p></div></header>' +
      (recent.length ? '<ol>' + recent.map(event => '<li><strong>' + ctx.esc(event.action) + '</strong><p>' + ctx.esc(event.result) + '</p></li>').join('') + '</ol>' : '<p class="journey-empty">Start a request or status lookup to see its evidence here.</p>') + '</section></div>';
  };

  window.assistantActions = {
    'assistant-message': (arg, ctx) => {
      const prompt = string(arg).trim().slice(0, 500);
      if (!prompt) return;
      const state = staffState(ctx);
      state.messages.push({role: 'you', body: prompt}, {role: 'assistant', ...formReply(prompt, ctx)});
      state.messages = state.messages.slice(-18);
    },
    'assistant-preview': (arg, ctx) => {
      const bankCase = collection(ctx,'cases').find(item => item.id === arg);
      if (!bankCase) return;
      return {
        title: 'Preview case follow-up',
        body: '<p class="staff-draft-note">Please review the latest evidence for <strong>' + ctx.esc(nameOf(bankCase)) + '</strong> and record the next approved step for <strong>' + ctx.esc(bankCase.id) + '</strong>.</p><p>Case owner ' +
          ctx.esc(bankCase.owner || 'Unassigned') + '. Review the draft before sending the instruction.</p><div class="staff-actions">' + ctx.btn('Save draft for review','assistant-draft',arg,'primary') + '</div>'
      };
    },
    'assistant-draft': (arg, ctx) => {
      const bankCase = collection(ctx,'cases').find(item => item.id === arg);
      if (!bankCase) return;
      const state = staffState(ctx);
      const exists = state.drafts.some(draft => draft.caseId === bankCase.id && draft.status === 'Awaiting review');
      if (!exists) {
        state.drafts.push({caseId: bankCase.id, owner: bankCase.owner, status: 'Awaiting review', at: iso()});
        audit(ctx, 'assistant','Internal follow-up drafted',bankCase.id,'Awaiting review by ' + (bankCase.owner || 'the case owner') + '.');
      }
      const body = exists ? 'A follow-up is already awaiting review.' : 'Follow-up saved for review.';
      state.messages.push({role:'assistant',body: body + ' Open the case to review the source evidence.',links:refsFor('case',[bankCase])});
      state.messages = state.messages.slice(-18);
      return {title:'Follow-up awaiting review',body:'<p>' + ctx.esc(body) + '</p><div class="staff-actions">' + ctx.link('Open case', 'case/' + bankCase.id) + '</div>'};
    },
    'journey-scenario': (arg, ctx) => {
      if (!scenarios.some(scenario => scenario.id === arg)) return;
      const state = labState(ctx);
      state.scenario = arg;
      state.request = false;
    },
    'journey-channel': (arg, ctx) => {
      if (!['bank','external'].includes(arg)) return;
      const state = labState(ctx);
      state.channel = arg;
      state.request = false;
    },
    'journey-prepare': (_, ctx) => {
      const state = labState(ctx);
      if (!window.agentTrustRegistry.isVerified(ctx.state,state.channel==='bank'?'bank':'personal')) {
        labEvent(ctx,'Request denied','This assistant is suspended in the Agent Trust Registry.');
        return;
      }
      state.request = true;
      const scenario = selectedScenario(state);
      labEvent(ctx,state.channel === 'bank' ? 'Request prepared' : 'Bank consent requested',state.channel === 'bank' ?
        scenario.request + '. Confirm the request in the bank channel.' : scenario.read + '. The bank awaits the customer’s decision.');
    },
    'journey-confirm': (_, ctx) => {
      const state = labState(ctx);
      if (state.channel !== 'bank' || !state.request) return;
      state.request = false;
      if(!window.agentTrustRegistry.isVerified(ctx.state,'bank')){labEvent(ctx,'Request denied','Bank assistant access is suspended.');return;}
      const scenario = selectedScenario(state);
      labEvent(ctx,'Bank request confirmed','Request accepted. ' + scenario.bankOwner + ' owns the review, and the bank must confirm the final result.');
    },
    'journey-grant': (_, ctx) => {
      const state = labState(ctx);
      if (state.channel !== 'external' || !state.request) return;
      state.request = false;
      if (!window.agentTrustRegistry.isVerified(ctx.state,'personal')) {
        labEvent(ctx,'Consent request denied','This assistant is suspended in the Agent Trust Registry.');
        return;
      }
      const scenario = selectedScenario(state);
      const bankCase = linkedCase(ctx,scenario);
      const currentGrant = matchingGrant(ctx,scenario);
      if (isGrantActive(currentGrant)) {
        labEvent(ctx,'Existing scope retained','The current read grant still applies to this record.');
        return;
      }
      const id = 'GR-JOURNEY-' + Date.now().toString(36).toUpperCase();
      state.grants[scenario.id] = id;
      const registry=window.agentTrustRegistry;
      const grant=registry.scopedGrant(registry.scenarioRequests[scenario.id],{id,subject:'Verified customer',client:'Personal assistant connector',assistant:'personal',
        purpose:scenario.read,resource:bankCase?.id || scenario.title,scope:scenario.read,status:'Active',at:iso(),expires:new Date(Date.now() + 3600000).toISOString()});
      (ctx.state.grants ??= []).unshift(grant);
      labEvent(ctx,'Read grant issued',scenario.read + '. Scoped to this record for one hour.');
    },
    'journey-decline': (_, ctx) => {
      const state = labState(ctx);
      if (state.channel !== 'external' || !state.request) return;
      state.request = false;
      labEvent(ctx,'Consent declined','The bank returned no customer record to the external assistant.');
    },
    'journey-read': (_, ctx) => {
      const state = labState(ctx);
      const scenario = selectedScenario(state);
      const grant = matchingGrant(ctx,scenario);
      const registry=window.agentTrustRegistry;
      if(state.channel==='bank'&&!registry.isVerified(ctx.state,'bank')){
        labEvent(ctx,'Lookup denied','Bank assistant access is suspended.');return;
      }
      if(state.channel==='external'){
        const requestId=registry.scenarioRequests[scenario.id];
        const check=registry.evaluate(ctx.state,'personal',requestId,{grant:grant?.actions?grant:registry.scopedGrant(requestId,grant)});
        if(check.status!=='Allowed'){labEvent(ctx,'Lookup denied',check.reason+' The bank returned no data.');return;}
      }
      const c=linkedCase(ctx,scenario);
      const status=c?.status==='Resolved'?'The bank has confirmed the case outcome.':c?.journeyScenario?'Your confirmed request is with the bank team. Its decision is pending.':scenario.detail;
      labEvent(ctx,'Status returned',status);
    },
    'journey-revoke': (_, ctx) => {
      const state = labState(ctx);
      const grant = matchingGrant(ctx,selectedScenario(state));
      if (state.channel !== 'external' || !isGrantActive(grant)) return;
      grant.status = 'Revoked';
      grant.revokedAt = iso();
      state.request = false;
      labEvent(ctx,'Read grant revoked','The external assistant cannot perform the next lookup without a fresh grant.');
    }
  };
})();
