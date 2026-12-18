(() => {
  'use strict';

  const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
  const integer = new Intl.NumberFormat('en-IN');
  const decimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
  const money = paise => format.format(paise / 100);
  const sample = '<span class="p7-budget-sample">Sample</span>';
  const options = {
    alert: 'Alert only',
    slow: 'Slow down non-urgent work',
    hold: 'Hold new runs until manager approval'
  };
  const managers = {
    customer: 'retail-review', accounts: 'card-review', lending: 'retail-review',
    development: 'financial-control', markets: 'financial-control', partners: 'Operations reviewer',
    treasury: 'financial-control', governance: 'compliance-assurance',
    technology: 'Technology operator', corporate: 'Bank admin'
  };
  const retryAgent = 'a20';
  const retryDate = '2026-12-16';
  const data = () => window.aiOpsData;
  const local = () => state.budgetControls || {};
  const storage = () => state.budgetControls ||= {};
  const isAdmin = () => presenterPerson().role === 'Bank admin';
  const managerFor = functionId => resolvePresenter(managers[functionId] || 'Bank admin');
  const scopeId = (kind, id) => kind + ':' + id;
  const charge = row => data().recordCharges(row) ?? 0;

  // Keep attributed charges in the same month, workflow, region and model.
  // The recovery charge represents tools and compute only.
  function withRetryCharges(rows, attributedAgent) {
    const recovery = [];
    const updated = rows.map(row => {
      if (row.sandbox || row.kind !== 'daily' || attributedAgent(row) !== retryAgent ||
          row.date < '2026-12-09' || row.date >= retryDate || !row.toolsPaise) return row;
      const retryCost = Math.round(row.toolsPaise * .33);
      recovery.push(Object.freeze({
        id: 'RECOVERY-' + row.id, kind: 'recovery', date: retryDate,
        time: retryDate + 'T11:45:00+05:30', workspace: row.workspace, region: row.region,
        workflow: row.workflow, model: row.model, agentId: retryAgent, caseId: 'FBC-1042',
        sandbox: false, runs: 0, completed: 0, outcomes: 0, input: 0, cached: 0, output: 0,
        modelPaise: 0, toolsPaise: retryCost
      }));
      return Object.freeze({ ...row, toolsPaise: row.toolsPaise - retryCost });
    });
    return updated.concat(recovery);
  }

  function month(entries = data().entries(state)) {
    const { bounds } = window.aiOpsViews.budgetSummary(state);
    const rows = data().filterRecords(entries, bounds);
    const label = new Intl.DateTimeFormat('en-IN', {
      month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata'
    }).format(bounds.start);
    return { ...bounds, rows, label, key: bounds.from.slice(0, 7) };
  }

  function definitions(period) {
    const groups = { functions: new Map(), agents: new Map() };
    for (const record of period.rows) {
      const id = data().attributedAgent(record);
      const owner = agent(id);
      if (!owner) continue;
      groups.functions.set(owner.branch, (groups.functions.get(owner.branch) || 0) + charge(record));
      groups.agents.set(owner.id, (groups.agents.get(owner.id) || 0) + charge(record));
    }
    const build = (kind, id, label, branchId, spent) => {
      const key = scopeId(kind, id);
      const fallback = kind === 'function' ? 500000 : 100000;
      const forecast = Math.round(spent * period.monthDays / period.observedDays);
      const defaultCap = Math.max(fallback, Math.ceil(forecast * 1.28 / 50000) * 50000);
      const saved = local().caps?.[key + '/' + period.key];
      const cap = saved?.cap || defaultCap;
      const policy = saved?.policy || 'alert';
      const approval = local().reviews?.find(request => request.scope === key && request.id === saved?.reviewId);
      return { key, id, kind, label, branchId, manager: managerFor(branchId), cap, spent, forecast,
        policy, pct: 100 * spent / cap, approval };
    };
    return [
      ...branches.map(b => build('function', b.id, b.name, b.id, groups.functions.get(b.id) || 0)),
      ...catalogueAgents().map(a => build('agent', a.id, a.name, a.branch, groups.agents.get(a.id) || 0))
    ];
  }

  const capScope = key => definitions(month()).find(row => row.key === key);

  function holdFor(agentId, { urgent = false } = {}) {
    // Only edited budgets can hold a run. Use the same meter as the Budget view.
    if (!Object.keys(local().caps || {}).length) return null;
    const active = definitions(month()).filter(row => row.pct >= 100 &&
      (row.kind === 'agent' ? row.id === agentId : row.id === agent(agentId)?.branch));
    const held = active.find(row => row.policy === 'hold' && row.approval?.status !== 'Approved');
    if (held) return 'New runs are held for ' + held.label + ' pending budget approval.';
    const slowed = !urgent && active.find(row => row.policy === 'slow');
    return slowed ? 'Non-urgent work is deferred for ' + slowed.label + ' while its budget is at the cap.' : null;
  }

  function csvText(dataRows) {
    return dataRows.map(row => row.map(value => '"' + String(value ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  }

  function allocate(paise, weights) {
    const weight = weights.reduce((sum, value) => sum + value, 0);
    const portions = weights.map((item, index) => {
      const exact = paise * (weight ? item / weight : 1 / weights.length);
      const whole = Math.floor(exact);
      return { index, whole, fraction: exact - whole };
    });
    const remaining = paise - portions.reduce((sum, portion) => sum + portion.whole, 0);
    const ranked = [...portions].sort((a, b) => b.fraction - a.fraction || a.index - b.index);
    ranked.slice(0, remaining).forEach(portion => { portion.whole++; });
    return portions.map(portion => portion.whole);
  }

  function chargebacks(entries = data().entries(state)) {
    const end = reportDayStart(data().currentDate) + 3 * day;
    const start = end - 30 * day;
    const period = {
      start, end, key: reportDate(end - day),
      label: reportingLabel({ start, end }), rows: data().filterRecords(entries, { start, end })
    };
    const buckets = new Map(branches.map(b => [b.id, { id: b.id, label: b.name, direct: 0, outcomes: 0 }]));
    let unassignedPaise = 0;
    for (const record of period.rows) {
      const b = buckets.get(agent(data().attributedAgent(record))?.branch);
      if (!b) {
        unassignedPaise += charge(record);
        continue;
      }
      b.direct += charge(record);
      b.outcomes += record.outcomes || 0;
    }
    const rows = [...buckets.values()];
    const weights = rows.map(row => row.outcomes);
    const shared = allocate(unassignedPaise, weights);
    const value = window.phase6Value.summary(period, {}, false);
    const platformPaise = Math.round(value.platformCost * 100);
    const support = allocate(platformPaise || 0, weights);
    rows.forEach((row, i) => {
      row.shared = shared[i];
      row.metered = row.direct + row.shared;
      row.platform = support[i];
      row.total = row.metered + row.platform;
    });
    const totals = Object.fromEntries(['outcomes','direct','shared','metered','platform','total'].map(key =>
      [key, rows.reduce((sum, row) => sum + row[key], 0)]));
    return { rows, totals, period };
  }

  function chargebackView(entries) {
    const { rows, totals, period } = chargebacks(entries);
    const header = ['Bank function', 'Metered outcomes', 'Metered AI', 'Platform & support', 'Monthly total'];
    const line = r => [r.id ? link(esc(r.label), 'function/' + r.id) : '<strong>Bank total</strong>',
      integer.format(r.outcomes), money(r.metered), money(r.platform), '<strong>' + money(r.total) + '</strong>'];
    const sorted = [...rows].sort((a,b) => b.total - a.total);
    return '<section class="aop-card p7-budget"><header class="p7-budget-head"><div><h2>Monthly chargeback</h2><p>' +
      esc(period.label) + ' · bank-wide statement</p></div><div class="actions">' + sample +
      btn(icon('Download') + ' Export chargeback CSV', 'p7-budget-export') + '</div></header>' +
      '<div class="p7-chargeback-total"><div><small>Metered AI</small><strong>' + money(totals.metered) +
      '</strong></div><div><small>Platform &amp; support</small><strong>' + money(totals.platform) +
      '</strong></div><div><small>Monthly total</small><strong>' + money(totals.total) + '</strong></div></div>' +
      '<div class="p7-chargeback-chart" aria-label="Chargeback mix by bank function">' + sorted.map(row =>
        '<div><span>' + esc(branch(row.id).short) + '</span><progress aria-label="' + esc(row.label) +
        ' share of total" value="' + row.total + '" max="' + Math.max(1, totals.total) +
        '"></progress><b>' + money(row.total) + '</b></div>').join('') + '</div>' +
      '<p>Platform and support and ' + money(totals.shared) +
      ' of shared metering are allocated by each function’s share of outcomes.</p>' +
      '<details class="aop-details"><summary>List view</summary>' + table(header, [...sorted.map(line), line(totals)]) +
      '</details></section>';
  }

  function exportChargebacks() {
    const { rows, totals, period } = chargebacks();
    const columns = ['Month','Bank function','Metered outcomes','Direct metered INR','Shared metered INR',
      'Total metered INR','Platform and support INR','Total chargeback INR'];
    const records = [...rows, { ...totals, label: 'Bank total' }].map(row => [
      period.key, row.label, row.outcomes, ...['direct','shared','metered','platform','total'].map(k => (row[k]/100).toFixed(2))
    ]);
    const url = URL.createObjectURL(new Blob(['\ufeff', csvText([columns, ...records])], { type: 'text/csv;charset=utf-8' }));
    const download = document.createElement('a');
    download.href = url; download.download = 'bank-chargeback-' + period.key + '.csv';
    document.body.append(download); download.click(); download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { keepOpen: true };
  }

  function unusualSpend(entries) {
    const ledger = data().filterRecords(entries, {
      start: reportDayStart('2026-12-09'), end: reportDayStart(retryDate) + day, agent: retryAgent
    });
    const trend = data().byDay(ledger), last = trend.at(-1);
    const average = trend.slice(0, -1).reduce((sum, item) => sum + item.spendPaise, 0) / 7;
    if (!average || last.spendPaise <= average * 2) return '';
    return '<section class="aop-card p7-budget p7-cost-watch"><header class="p7-budget-head"><div><h2>Unusual spend</h2><p>' +
      link(esc(agent(retryAgent).name), 'agent/' + retryAgent) + '</p></div>' + sample + '</header>' +
      '<div class="p7-cost-watch-body"><div><strong>' + decimal.format(last.spendPaise / average) +
      '× daily average</strong><p>' + money(last.spendPaise) + ' on 16 Dec vs ' + money(average) +
      ' across the previous seven days. A retry loop is the likely cause after slow responses from ' +
      link('Core banking and deposit servicing', 'connector/c03') + '.</p>' +
      link('Inspect the failed run', 'run/RUN-5101/trace') +
      '</div><div class="p7-budget-bars" aria-label="Daily spend from 9 to 16 December">' +
      trend.map(item => '<div><span title="' + esc(item.date + ' · ' + money(item.spendPaise)) +
        '" style="--bar:' + Math.min(100, item.spendPaise / last.spendPaise * 100).toFixed(1) + '%"></span><small>' +
        Number(item.date.slice(-2)) + '</small></div>').join('') + '</div></div></section>';
  }

  function budgetCard(row) {
    const tone = row.pct >= 100 ? 'breach' : row.pct >= 80 || row.forecast > row.cap ? 'warning' : 'normal';
    const label = row.pct >= 100 ? 'Cap reached' : row.pct >= 80 ? '80% alert' : row.forecast > row.cap ? 'Forecast above cap' : 'Within cap';
    const path = row.kind === 'agent' ? 'agent/' + row.id : 'function/' + row.id;
    return '<article class="p7-budget-card" data-budget-scope="' + esc(row.key) + '" data-tone="' + tone +
      '"><header><h3>' + link(esc(row.label), path) + '</h3><span class="p7-budget-state">' + label + '</span></header>' +
      '<div class="p7-budget-amount"><b>' + money(row.spent) + '</b><span>of ' + money(row.cap) + '</span></div>' +
      '<progress aria-label="' + esc(row.label) + ' budget used" value="' + Math.min(100, row.pct) +
      '" max="100"></progress><dl><div><dt>Forecast</dt><dd>' + money(row.forecast) +
      '</dd></div><div><dt>At the cap</dt><dd>' + esc(options[row.policy]) + '</dd></div></dl><footer>' +
      (row.approval ? link(row.approval.status === 'Approved' ? 'Manager approval recorded' : 'Open budget review', 'case/' + row.approval.id + '/approvals') : '<span>' + esc(row.manager.name) + '</span>') +
      (isAdmin() ? btn('Edit cap', 'p7-budget-edit', row.key) : '') + '</footer></article>';
  }

  function budgetView(entries, params) {
    const period = month(entries), rows = definitions(period);
    const byAgent = params.get('budgets') === 'agents', branchFilter = params.get('budgetFunction') || '';
    const route = (kind, bankFunction) => {
      const selected = new URLSearchParams(params);
      selected.delete('open');
      if (kind === 'agents') selected.set('budgets', 'agents'); else selected.delete('budgets');
      if (bankFunction) selected.set('budgetFunction', bankFunction); else selected.delete('budgetFunction');
      return 'operations/budget' + (selected.size ? '?' + selected.toString() : '');
    };
    const visible = rows.filter(row => byAgent
      ? row.kind === 'agent' && (!branchFilter || row.branchId === branchFilter)
      : row.kind === 'function');
    const byRisk = visible.sort((a, b) => Number(b.pct >= 100) - Number(a.pct >= 100) || b.spent - a.spent);
    const scopeFilter = byAgent ? '<label class="aop-field">Bank function<select data-p7-budget-function>' +
      [['', 'All functions'], ...branches.map(b => [b.id, b.name])].map(([id, name]) =>
        '<option value="' + esc(route('agents', id)) + '"' + (id === branchFilter ? ' selected' : '') + '>' +
        esc(name) + '</option>').join('') + '</select></label>' : '';
    return unusualSpend(entries) + '<section class="aop-card p7-budget"><header class="p7-budget-head"><div><h2>Function and agent budgets</h2><p>' +
      esc(period.label) + ' · alerts at 80%, 100% and forecast overage</p></div>' + sample + '</header>' +
      '<div class="p7-budget-toolbar"><nav class="aop-chart-switch" aria-label="Budget scope"><a href="#' +
      esc(route('functions')) + '" ' + (!byAgent ? 'aria-current="true"' : '') + '>By function</a><a href="#' +
      esc(route('agents', branchFilter)) + '" ' + (byAgent ? 'aria-current="true"' : '') + '>By agent</a></nav>' +
      scopeFilter + '</div><div class="p7-budget-grid">' + byRisk.map(budgetCard).join('') + '</div></section>';
  }

  function editBudget(key) {
    const row = isAdmin() && capScope(key);
    if (!row) return { toast: 'Only the bank admin can edit budget caps.' };
    return { title: 'Edit cap · ' + row.label,
      body: '<form id="p7-budget-form" class="aop-editor" data-command="p7-budget-save" data-scope="' +
        esc(key) + '"><p>Spend to date ' + money(row.spent) + ' · forecast ' + money(row.forecast) +
        '</p><label class="aop-field">Monthly cap (₹)<input id="p7-budget-cap" name="cap" type="number" min="1" max="1000000000" step="0.01" required value="' +
        (row.cap / 100).toFixed(2) + '"></label><label class="aop-field">When the cap is reached<select name="policy">' +
        Object.entries(options).map(([id, label]) => '<option value="' + id + '"' +
          (row.policy === id ? ' selected' : '') + '>' + esc(label) + '</option>').join('') +
        '</select></label><p class="aop-error" id="p7-budget-error" role="alert"></p><div class="actions">' +
        '<button class="btn primary" type="submit">Save cap</button>' + btn('Cancel', 'close-dialog') +
        '</div></form>' };
  }

  const notify = event => window.phase7Operations?.notify(event);

  function emitAlerts(row, updated, saved, period) {
    const type = updated.pct >= 100 ? 'budget-100' : updated.pct >= 80 ? 'budget-80' : '';
    const events = [
      ...(type ? [[type, updated.pct >= 100 ? 'Budget cap reached' : 'Budget passed 80%',
        money(updated.spent) + ' recorded against a ' + money(updated.cap) + ' cap.']] : []),
      ...(updated.forecast > updated.cap ? [['budget-forecast', 'Budget forecast above cap',
        money(updated.forecast) + ' expected against a ' + money(updated.cap) + ' cap.']] : [])
    ];
    const past = new Set(saved.signals || []);
    const at = Date.now(), revision = saved.revision || 0;
    const recipients = new Set(['Bank admin', 'Leadership', row.manager.name]);
    for (const [eventType, title, detail] of events.filter(([id]) => !past.has(id))) {
      for (const recipient of recipients) notify({
        id: period.key + '/' + row.key + '/' + saved.updatedAt + '/' + revision + '/' + eventType + '/' + recipient,
        type: 'budget', title: title + ' · ' + row.label, detail, recipient, target: 'operations/budget',
        at
      });
    }
    saved.signals = events.map(([id]) => id);
  }

  function openHold(row, edited, saved, period) {
    const budget = storage(), reviews = budget.reviews ||= [];
    const existing = row.approval;
    if (existing?.status === 'Awaiting review') {
      existing.status = 'Superseded';
      existing.closedAt = saved.updatedAt;
    }
    if (edited.pct < 100 || edited.policy !== 'hold') return;
    const chosen = row.kind === 'agent' ? row.id : catalogueAgents().find(a =>
      a.branch === row.branchId && ['Live','Shadow'].includes(deployment(a.id)))?.id;
    const next = {
      id: 'FBC-BDG-' + (101 + reviews.length), scope: row.key, label: row.label,
      branch: row.branchId, agent: chosen || catalogueAgents().find(a => a.branch === row.branchId)?.id,
      month: period.key, manager: row.manager, status: 'Awaiting review', createdAt: Date.now(),
      actor: presenterPerson().name, amount: edited.spent, cap: edited.cap
    };
    reviews.push(next);
    saved.reviewId = next.id;
    audit('New runs held at budget cap', next.id, row.label + ' · ' + money(edited.spent) + ' recorded.');
    notify({ id: next.id, type: 'case', title: 'Budget hold needs approval', detail: row.label,
      recipient: row.manager.name, target: { kind: 'case', id: next.id }, at: saved.updatedAt });
  }

  function reconcileMeter() {
    const caps = local().caps;
    if (!caps || !Object.keys(caps).length) return;
    const period = month();
    for (const row of definitions(period)) {
      const saved = caps[row.key + '/' + period.key];
      if (!saved) continue;
      const oldSignals = (saved.signals || []).join('|');
      const level = row.pct >= 100 ? 'budget-100' : row.pct >= 80 ? 'budget-80' : '';
      const newSignals = [level, row.forecast > row.cap ? 'budget-forecast' : ''].filter(Boolean).join('|');
      if (newSignals !== oldSignals) {
        saved.revision = (saved.revision || 0) + 1;
        emitAlerts(row, row, saved, period);
      }
      if (row.pct >= 100 && row.policy === 'hold' && !row.approval) openHold(row, row, saved, period);
    }
  }

  function saveBudget(key) {
    const form = get('p7-budget-form');
    const row = isAdmin() && capScope(key);
    if (!row || form?.dataset.scope !== key || !get('detail-dialog').open) return { keepOpen: true };
    const input = form.elements.cap, policy = form.elements.policy.value;
    const cap = Math.round(input.valueAsNumber * 100);
    if (!input.checkValidity() || !Number.isSafeInteger(cap) || !Object.hasOwn(options, policy)) {
      get('p7-budget-error').textContent = 'Enter a monthly cap from ₹1 to ₹1,00,00,00,000.';
      return { keepOpen: true };
    }
    if (cap === row.cap && policy === row.policy) return { close: true, toast: 'Budget is unchanged.' };
    const period = month(), updatedAt = Date.now();
    const saved = { cap, policy, updatedAt, revision: 0 };
    (storage().caps ||= {})[row.key + '/' + period.key] = saved;
    const edited = { ...row, cap, policy, pct: row.spent / cap * 100 };
    audit('Monthly cap updated', row.label, money(row.cap) + ' to ' + money(cap) + ' · ' + options[policy]);
    openHold(row, edited, saved, period);
    emitAlerts(row, edited, saved, period);
    return { close: true, toast: edited.pct >= 100 ? 'Cap saved. Budget alert created.' : 'Monthly cap saved.' };
  }

  function approvalCases() {
    return (local().reviews || []).map(request => ({
      id: request.id, agent: request.agent, branch: request.branch, budgetReview: request.id,
      name: 'Budget hold · ' + request.label, subject: 'Budget hold', category: 'Budget hold',
      owner: request.manager.team, assignedName: request.manager.name, channel: 'Usage & Cost',
      status: request.status === 'Awaiting review' ? 'Needs review' : 'Resolved',
      summary: money(request.amount) + ' in metered use reached the ' + money(request.cap) + ' monthly cap.',
      priority: 'High', at: request.createdAt, deadline: request.createdAt + day,
      resolvedAt: request.closedAt, verifiedOutcome: Boolean(request.closedAt),
      decision: request.status === 'Awaiting review' ? '' : request.status, reviewer: request.reviewer,
      receipt: request.closedAt ? request.id + ' · ' + request.status : ''
    }));
  }

  const review = id => local().reviews?.find(request => request.id === id);
  const ownsCase = c => Boolean(c?.budgetReview && review(c.budgetReview));
  const canDecide = c => ownsCase(c) && review(c.budgetReview).status === 'Awaiting review' &&
    presenterPerson().name === review(c.budgetReview).manager.name;

  function approvalView(c, inDialog = false) {
    const request = review(c.budgetReview);
    if (!request) return '';
    const decision = canDecide(c) ? inDialog
      ? '<form id="p7-budget-review-form" data-command="p7-budget-decide" data-scope="' + esc(request.id) + '">' +
        '<label class="aop-field">Decision note<textarea name="reason" rows="3" maxlength="500" required></textarea></label>' +
        '<div class="actions"><button class="btn primary" type="submit" value="Approved">Approve new runs</button>' +
        '<button class="btn" type="submit" value="Rejected">Keep hold</button></div></form>'
      : btn('Review budget hold', 'p7-budget-review', c.id, 'primary')
      : '';
    return section('Budget hold decision', kv([
      ['Scope', esc(request.label)], ['Monthly cap', money(request.cap)],
      ['Spend when held', money(request.amount)], ['Required reviewer', esc(request.manager.name)],
      ['Decision', esc(request.status)], ...(request.note ? [['Reviewer note', esc(request.note)]] : [])
    ]) + '<p>Approval releases this budget hold for the current month. Any other controls still apply.</p>' +
      (decision ? '<div class="page-section">' + decision + '</div>' : '') +
      link('Open budget', 'operations/budget' + (request.scope.startsWith('agent:') ? '?budgets=agents&budgetFunction=' + request.branch : '')));
  }

  function openReview(id) {
    const c = caseById(id);
    if (!ownsCase(c)) return { keepOpen: true };
    return { title: 'Review budget hold', body: approvalView(c, true) };
  }

  function recordReview(arg) {
    const [id, decision] = arg.split('|');
    const c = caseById(id), form = get('p7-budget-review-form');
    if (!canDecide(c) || form?.dataset.scope !== id || !['Approved','Rejected'].includes(decision)) return { keepOpen: true };
    const note = form.elements.reason.value.trim().slice(0, 500);
    if (!note) {
      form.elements.reason.focus();
      return { keepOpen: true };
    }
    const request = review(id);
    Object.assign(request, { status: decision, note, reviewer: presenterPerson().name, closedAt: Date.now() });
    audit(decision === 'Approved' ? 'Budget hold released' : 'Budget hold retained', id, note);
    return { close: true, toast: decision === 'Approved' ? 'Approval recorded. This budget hold was released.' : 'Decision recorded. Budget hold remains.' };
  }

  document.addEventListener('change', event => {
    if (event.target.matches('[data-p7-budget-function]')) go(event.target.value);
  });
  document.addEventListener('submit', event => {
    const form = event.target;
    if (form.id === 'p7-budget-form') {
      event.preventDefault();
      dispatch('p7-budget-save', form.dataset.scope);
    }
    if (form.id === 'p7-budget-review-form') {
      event.preventDefault();
      dispatch('p7-budget-decide', form.dataset.scope + '|' + event.submitter?.value);
    }
  });

  window.phase7Budgets = Object.freeze({
    withRetryCharges, budgetView, chargebackView, chargebacks, holdFor, reconcileMeter, approvalCases, ownsCase, canDecide, approvalView, openReview,
    scopeSummary(kind, id) {
      const row = capScope(scopeId(kind, id));
      return row ? { spendPaise: row.spent, capPaise: row.cap, forecastPaise: row.forecast, pct: row.pct } : null;
    },
    actions: Object.freeze({
      'p7-budget-edit': editBudget, 'p7-budget-save': saveBudget, 'p7-budget-export': exportChargebacks,
      'p7-budget-review': openReview, 'p7-budget-decide': recordReview
    })
  });
})();
