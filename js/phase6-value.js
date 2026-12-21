(() => {
  'use strict';

  const monthlyDays = 30;
  const workflowInputs = Object.freeze({
    'customer-support': Object.freeze([6, 1.5, 24, 40]),
    'merchant-settlement': Object.freeze([12, 3, 48, 40]),
    'account-opening': Object.freeze([15, 4, 36, 40]),
    'fraud-alert': Object.freeze([20, 5, 24, 40]),
    'credit-memo': Object.freeze([45, 12, 72, 40]),
    'payment-dispute': Object.freeze([25, 6, 72, 40]),
    'gl-reconciliation': Object.freeze([18, 4, 48, 40]),
    'loan-readiness': Object.freeze([30, 8, 96, 40]),
    'incident-recovery': Object.freeze([10, 3, 24, 40]),
    'regulatory-change': Object.freeze([40, 10, 120, 40])
  });
  const globalInputs = Object.freeze({ staffCost: 450, platformCost: 2500000 });
  const workflowFields = [
    { label: 'Manual minutes per outcome', max: 1440, step: .1 },
    { label: 'Reviewer minutes with agent', max: 1440, step: .1 },
    { label: 'Manual turnaround (hours)', max: 8760, step: .1 },
    { label: 'Realisation factor (%)', max: 100, step: .1 }
  ];
  const globalFields = [
    { id: 'staffCost', label: 'Staff cost per hour (₹)', max: 100000, step: .01 },
    { id: 'platformCost', label: 'Platform and support per month (₹)', max: 1000000000, step: .01 }
  ];
  const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const preciseCurrency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  const dectext = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
  const ratioText = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  const dayText = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
  const sample = description => '<span class="p6-sample" title="' + esc(description) + '">Sample</span>';
  const money = value => Number.isFinite(value) ? currency.format(value) : 'Unavailable';
  const exact = value => Number.isFinite(value) ? preciseCurrency.format(value) : 'Unavailable';
  const hoursText = value => Number.isFinite(value) ? dectext.format(value) + ' h' : 'Unavailable';
  const wholeHours = hours => Number.isFinite(hours) ? whole.format(hours) + ' h' : 'Unavailable';
  const returnText = ratio => Number.isFinite(ratio) ? ratioText.format(ratio) + 'x' : 'Unavailable';
  const hasScope = scope => ['branch', 'agent', 'workflow', 'region', 'workspace', 'model'].some(key => scope[key] && scope[key] !== 'all');
  const canEdit = () => state.role === 'Bank admin' && presenterPerson().name === 'Rahul Varghese';

  function validValue(value, limit) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= limit;
  }

  function assumptions() {
    const saved = state.phase6Value || {};
    const global = Object.fromEntries(globalFields.map(({id, max}) => [id,
      validValue(saved[id], max) ? saved[id] : globalInputs[id]
    ]));
    const workflows = Object.fromEntries(Object.entries(workflowInputs).map(([id, initial]) => [
      id, initial.map((value, index) => {
        const recorded = saved.workflows?.[id]?.[index];
        return validValue(recorded, workflowFields[index].max) ? recorded : value;
      })
    ]));
    return { ...global, workflows };
  }

  function medianCaseHours(rows) {
    const durations = rows.map(row => {
      const resolved = verifiedResolution(row);
      return resolved === null ? null : (resolved - row.at) / 3600000;
    })
      .filter(duration => Number.isFinite(duration) && duration >= 0).sort((a, b) => a - b);
    if (!durations.length) return null;
    const middle = Math.floor(durations.length / 2);
    return durations.length % 2 ? durations[middle] : (durations[middle - 1] + durations[middle]) / 2;
  }

  function workflowName(id) {
    return window.aiOpsData.workflows.find(workflow => workflow.id === id)?.name || agent(id)?.name || 'Unallocated';
  }

  function ledger(period, scope) {
    const meter = window.aiOpsData;
    return meter.filterRecords(meter.entries(state), { ...scope, start: period.start, end: period.end });
  }

  function scopeShare(period, scope, pricedSpend) {
    if (!hasScope(scope)) return 1;
    const bankTotal = window.aiOpsData.summarize(ledger(period, {})).spendPaise;
    return bankTotal > 0 ? (pricedSpend || 0) / bankTotal : 0;
  }

  function calculate(period, scope = {}, includeTurnaround = true, sharedPlatformFactor) {
    const meter = window.aiOpsData;
    const input = assumptions();
    const records = ledger(period, scope);
    const groups = meter.byWorkflow(records);
    const totals = meter.summarize(records);
    const establishedWorkflows = new Map(meter.workflows.map(workflow => [workflow.id, workflow]));
    const medianSource = includeTurnaround ? caseCohorts(period).concluded : [];
    const rows = groups.filter(group => Object.hasOwn(input.workflows, group.workflow)).map(group => {
      const id = group.workflow;
      const [manual, review, before, realisation] = input.workflows[id];
      const outcomes = group.outcomes;
      const hours = outcomes * (manual - review) / 60 * realisation / 100;
      const avoided = hours * input.staffCost;
      const spend = group.spendPaise === null ? null : group.spendPaise / 100;
      const workflowAgents = new Set(records.filter(row => row.workflow === id && row.outcomes > 0)
        .map(row => meter.attributedAgent(row)).filter(Boolean));
      const primary = establishedWorkflows.get(id)?.agentId;
      if (!workflowAgents.size && primary) workflowAgents.add(primary);
      const now = includeTurnaround ? medianCaseHours(medianSource.filter(row => workflowAgents.has(row.agent))) : null;
      const deltaHours = now === null ? null : before - now;
      const speedGain = deltaHours === null || !before ? null : deltaHours / before;
      return {
        id, name: workflowName(id), outcomes, hours, avoided, spend, before, now, deltaHours, speedGain,
        costPerOutcome: group.costPerOutcomePaise === null ? null : group.costPerOutcomePaise / 100,
        manualCost: manual / 60 * input.staffCost
      };
    });
    const durationDays = Math.max(0, (period.end - period.start) / day);
    const platformShare = sharedPlatformFactor ?? scopeShare(period, scope, totals.spendPaise);
    const platformCost = input.platformCost * durationDays / monthlyDays * platformShare;
    const meteredCost = totals.spendPaise === null ? null : totals.spendPaise / 100;
    const totalCost = meteredCost === null ? null : meteredCost + platformCost;
    const workflowValue = rows.map(row => {
      const allocation = meteredCost > 0 && row.spend !== null ? platformCost * row.spend / meteredCost : null;
      const workflowCost = allocation === null ? null : row.spend + allocation;
      return { ...row, totalCost: workflowCost, netValue: workflowCost === null ? null : row.avoided - workflowCost,
        returnRatio: workflowCost > 0 ? row.avoided / workflowCost : null };
    });
    const coveredOutcomes = rows.reduce((sum, row) => sum + row.outcomes, 0);
    const hours = rows.reduce((sum, row) => sum + row.hours, 0);
    const avoided = hours * input.staffCost;
    const fastest = rows.filter(row => row.speedGain > 0).sort((a, b) => b.speedGain - a.speedGain)[0] || null;
    return {
      hasData: coveredOutcomes > 0, hours, avoided, totalCost, netValue: totalCost === null ? null : avoided - totalCost,
      returnRatio: totalCost > 0 ? avoided / totalCost : null,
      periodDays: durationDays, fastest, platformCost, meteredCost, coveredOutcomes,
      uncoveredOutcomes: totals.outcomes - coveredOutcomes, unpricedRecords: totals.unpricedRecords,
      rows: workflowValue, scoped: hasScope(scope)
    };
  }

  function weekly(period, scope = {}) {
    const values = [];
    const platformShare = hasScope(scope) ? scopeShare(period, scope, window.aiOpsData.summarize(ledger(period, scope)).spendPaise) : 1;
    for (let start = period.start; start < period.end;) {
      const weekday = (new Date(start + 330 * 60000).getUTCDay() + 6) % 7;
      const end = Math.min(start + (7 - weekday) * day, period.end);
      const name = dayText.format(start);
      const label = end - start <= day ? name : name + ' to ' + dayText.format(end - 1);
      values.push({
        start, end, label, shortLabel: name, key: reportDate(start),
        ...calculate({ ...period, start, end }, scope, false, platformShare)
      });
      start = end;
    }
    return values;
  }

  function weeklyHours(period) {
    return weekly(period).map(row => ({
      ...row, value: row.hasData ? row.hours : null, display: row.hasData ? wholeHours(row.hours) + ' · Sample' : 'Unavailable',
      target: scopedUrl('operations/value', { from: reportDate(row.start), through: reportDate(row.end - 1) })
    }));
  }

  const sourceNotes = {
    hours: 'Metered outcomes, sample handling times and the realisation factor',
    avoided: 'Estimated hours saved at the sample staff hourly cost',
    cost: 'Metered charges and the prorated sample platform cost',
    returnRatio: 'Cost avoided divided by total cost',
    speed: 'Sample manual turnaround compared with the median of concluded bank cases'
  };

  function sampleValue(value, note) {
    return '<span class="p6-value-number">' + esc(value) + '</span> ' + sample(note);
  }

  function summaryTiles(data, impactMode = false) {
    const entries = [
      ['Staff hours saved', wholeHours(data.hours), sourceNotes.hours, 'Clock3'],
      ['Cost avoided', money(data.avoided), sourceNotes.avoided, 'CircleDollarSign'],
      ...(impactMode ? [] : [['Total cost', money(data.totalCost), sourceNotes.cost, 'Wallet']]),
      ['Return', returnText(data.returnRatio), sourceNotes.returnRatio, 'TrendingUp']
    ];
    if (impactMode) entries.push(['Fastest gain', data.fastest ? whole.format(data.fastest.speedGain * 100) + '% faster' : 'Unavailable', sourceNotes.speed, 'Zap', data.fastest?.name]);
    return '<div class="p6-value-metrics">' + entries.map(([label, amount, note, ico, detail]) => {
      const tag = impactMode ? 'a' : 'div';
      return '<' + tag + ' class="p6-value-tile"' + (impactMode ? ' href="#operations/value"' : '') + '>' +
        '<div class="p6-value-tile-heading">' + glyph(ico) + '<span>' + esc(label) + '</span>' + sample(note) + '</div>' +
        '<strong>' + esc(amount) + '</strong><small>' + esc(detail || note) + '</small></' + tag + '>';
    }).join('') + '</div>';
  }

  function impact(period) {
    const data = calculate(period);
    return '<section class="p6-impact" aria-labelledby="p6-impact-title"><div class="p6-impact-heading"><div>' +
      '<h2 id="p6-impact-title">Business impact</h2><p>Estimated value for the selected period</p></div>' +
      link('Open Value →', 'operations/value') + '</div>' +
      (data.hasData ? summaryTiles(data, true) : empty('No metered outcomes with value assumptions were recorded in this period.')) +
      '</section>';
  }

  function staffMetric(period) {
    const data = calculate(period, {}, false);
    return '<a class="kpi p6-staff-kpi" href="#operations/value"><div class="between">' +
      '<span class="kpi-label">Staff hours saved</span>' + sample(sourceNotes.hours) + '</div><span class="kpi-value">' +
      esc(data.hasData ? wholeHours(data.hours) : 'Unavailable') + '</span><small>Estimated from metered outcomes</small></a>';
  }

  function layers(period, scope = {}) {
    const meter = window.aiOpsData;
    const events = ledger(period, scope);
    const usage = meter.summarize(events);
    const caseScope = { agent: scope.agent === 'all' ? '' : scope.agent, branch: scope.branch === 'all' ? '' : scope.branch };
    const cases = casesInWindow(period).filter(row => (!caseScope.agent || caseScope.agent === row.agent) &&
      (!caseScope.branch || caseScope.branch === row.branch));
    const cohorts = caseCohorts(period, caseScope);
    const runs = runsInWindow(period).filter(row => row.caseId && (!caseScope.agent || caseScope.agent === row.agent) &&
      (!caseScope.branch || caseScope.branch === agent(row.agent)?.branch));
    const awaiting = cohorts.open?.filter(row => row.status === 'Needs review').length;
    const amounts = entries => '<dl class="p6-layer-stats">' + entries.map(([label, value, note]) =>
      '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd>' + (note ? '<small>' + esc(note) + '</small>' : '') + '</div>'
    ).join('') + '</dl>';
    return '<section class="p6-work-layers" aria-label="Everyday AI work and supervised bank cases">' +
      '<article class="p6-layer"><header>' + glyph('Workflow') + '<div><h3>Everyday AI work</h3><p>Support answers, checks and reconciliations</p></div></header>' +
        amounts([['AI requests', whole.format(usage.runs), whole.format(usage.completed) + ' completed'], ['Recorded outcomes', whole.format(usage.outcomes)],
          ['Metered spend', usage.spendPaise === null ? 'Unavailable' : exact(usage.spendPaise / 100)]]) + '</article>' +
      '<article class="p6-layer"><header>' + glyph('ShieldCheck', 'teal') + '<div><h3>Supervised bank cases</h3>' +
        '<p>Case register and case-linked run history' + (hasScope(scope) ? ' · Period, function and agent scope' : '') + '</p></div></header>' +
        amounts([['Cases', whole.format(cases.length)], ['Agent runs', whole.format(runs.length)], ['Concluded', whole.format(cohorts.concluded.length)],
          ['Awaiting approval', awaiting === undefined ? 'Unavailable' : whole.format(awaiting)]]) + '</article>' +
      '<p class="p6-layer-note">Everyday AI work runs inside approved limits. Supervised cases are the ones that need a bank decision or evidence.</p></section>';
  }

  function workloadTable(items) {
    const header = ['Workflow', 'Outcomes', 'Hours saved', 'Cost avoided', 'Metered spend', 'Cost per outcome', 'Manual cost per outcome', 'Turnaround before', 'Turnaround now', 'Faster by'];
    const body = items.map(row => [
      '<strong>' + esc(row.name) + '</strong>', whole.format(row.outcomes), sampleValue(wholeHours(row.hours), sourceNotes.hours),
      sampleValue(money(row.avoided), sourceNotes.avoided), esc(exact(row.spend)), esc(exact(row.costPerOutcome)),
      sampleValue(exact(row.manualCost), 'Manual minutes per outcome at the sample hourly cost'),
      sampleValue(hoursText(row.before), 'Manual turnaround from workflow assumptions'),
      esc(hoursText(row.now)), row.deltaHours === null ? 'Unavailable' : sampleValue(
        row.deltaHours < 0 ? hoursText(Math.abs(row.deltaHours)) + ' slower' + (row.speedGain === null ? '' : ' (' + whole.format(-100 * row.speedGain) + '%)') :
          hoursText(row.deltaHours) + (row.speedGain === null ? '' : ' (' + whole.format(100 * row.speedGain) + '%)'), sourceNotes.speed)
    ]);
    return table(header, body);
  }

  function workflowReturns(rows) {
    const note = 'Allocated by the workflow’s share of priced spend';
    return '<details class="p6-assumption-data"><summary>View workflow cost and return</summary><p>' +
      'Platform and support is allocated by priced spend share. Charges outside these workflows stay in the bank total.</p>' +
      table(['Workflow', 'Total cost', 'Net value', 'Return'], rows.map(row => [
        esc(row.name), sampleValue(money(row.totalCost), note),
        sampleValue(money(row.netValue), 'Cost avoided less total cost'), sampleValue(returnText(row.returnRatio), sourceNotes.returnRatio)
      ])) + '</details>';
  }

  function assumptionDetails() {
    const active = assumptions();
    return '<details class="p6-assumption-data"><summary>View sample assumptions</summary><p>Staff cost ' +
      sampleValue(exact(active.staffCost), 'Loaded hourly staff cost') + ' per hour · Platform and support ' +
      sampleValue(money(active.platformCost), 'Monthly licence, hosting and support cost') + ' per month</p>' +
      table(['Workflow', ...workflowFields.map(field => esc(field.label))], Object.entries(active.workflows).map(([id, values]) => [
        esc(workflowName(id)), ...values.map((value, index) => sampleValue(dectext.format(value), workflowFields[index].label))
      ])) + '</details>';
  }

  function costComparison(period, scope) {
    const rows = weekly(period, scope);
    const plotted = plot([
      { name: 'Cost avoided', values: rows.map(row => row.hasData ? Math.round(row.avoided) : 0) },
      { name: 'Total cost', values: rows.map(row => Math.round((row.meteredCost || 0) + row.platformCost)) }
    ], rows.map(row => row.shortLabel), 210, false);
    const details = table(['Week starting in period', 'Cost avoided', 'Total cost'], rows.map(row => [
      esc(row.label), sampleValue(money(row.avoided), sourceNotes.avoided),
      sampleValue(money((row.meteredCost || 0) + row.platformCost), sourceNotes.cost)
    ]));
    return section('Weekly cost avoided and total cost ' + sample(sourceNotes.cost),
      plotted + '<details class="p6-weekly-data"><summary>View weekly figures</summary>' + details + '</details>',
      'Figures in ₹. Each week includes its share of the sample platform cost.');
  }

  function render(period = reportingWindow(), scope = {}) {
    const data = calculate(period, scope);
    const editor = canEdit() ? btn('Edit value assumptions', 'phase6-edit-value', '', 'secondary') : '<span>Set by the bank admin</span>';
    const provenance = '<div class="p6-assumption-line"><p>' + sample('Editable estimates for this prototype') +
      ' Based on sample assumptions. ' + (canEdit() ? '' : 'Set by the bank admin.') + '</p>' + (canEdit() ? editor : '') + '</div>';
    if (!data.hasData) return '<div class="p6-value-view">' + provenance +
      section('Value in this period', empty('No metered outcomes with value assumptions match this view.')) + '</div>';
    const costs = '<dl class="p6-cost-notes"><div><dt>Metered AI spend</dt><dd>' + esc(exact(data.meteredCost)) + '</dd></div><div>' +
      '<dt>Platform and support</dt><dd>' + sampleValue(money(data.platformCost), 'Monthly support cost prorated on a 30-day basis') + '</dd></div>' +
      '<div><dt>Net value</dt><dd>' + sampleValue(money(data.netValue), 'Cost avoided less total cost') + '</dd></div></dl>';
    const notes = '<p class="p6-value-footnote">Only outcomes in the metering ledger count. The realisation factor discounts outcomes that still needed rework. ' +
      (data.uncoveredOutcomes ? whole.format(data.uncoveredOutcomes) + ' outcomes have no value assumption. ' : '') +
      (data.unpricedRecords ? 'The ledger contains ' + whole.format(data.unpricedRecords) + ' unpriced records. ' : '') +
      'Platform and support cost is prorated on a 30-day basis' + (data.scoped ? ' and allocated by metered spend share' : '') +
      '. Turnaround now is the median for the workflow’s concluded bank cases.</p>';
    return '<div class="p6-value-view">' + summaryTiles(data) + provenance + costs +
      section('Value by workflow', workloadTable(data.rows) + notes + workflowReturns(data.rows) + assumptionDetails(), 'Across the selected reporting period') +
      costComparison(period, scope) + '</div>';
  }

  function editorField(id, label, value, limit, step) {
    const inputId = 'p6-value-' + id;
    return '<label class="p6-assumption-field" for="' + esc(inputId) + '"><span>' + esc(label) + ' ' +
      sample('Bank-admin assumption') + '</span><input id="' + esc(inputId) + '" name="' + esc(id) + '" type="number" inputmode="decimal" min="0" max="' +
      esc(limit) + '" step="' + esc(step) + '" value="' + esc(value) + '" required></label>';
  }

  function editDialog() {
    if (!canEdit()) return { toast: 'Only the bank admin can edit value assumptions.' };
    const saved = assumptions();
    const globals = globalFields.map(({id, label, max, step}) => editorField(id, label, saved[id], max, step)).join('');
    const workflows = Object.entries(saved.workflows).map(([id, fields]) => '<fieldset><legend>' + esc(workflowName(id)) + '</legend><div class="p6-field-grid">' +
      fields.map((value, index) => {
        const { label, max, step } = workflowFields[index];
        return editorField(id + '-' + index, label, value, max, step);
      }).join('') + '</div></fieldset>').join('');
    return { title: 'Edit value assumptions',
      body: '<form id="p6-value-editor"><p>Saved sample values apply to Value and Control Tower.</p>' +
        '<fieldset><legend>Bank-wide costs</legend><div class="p6-field-grid p6-field-grid-two">' + globals + '</div></fieldset>' +
        '<details><summary>Workflow assumptions</summary>' + workflows + '</details><p class="p6-form-error" role="alert"></p>' +
        '<div class="actions"><button type="submit" class="btn primary">Save assumptions</button>' + btn('Cancel', 'close-dialog') + '</div></form>'
    };
  }

  function saveDialog() {
    if (!canEdit()) return { close: true, toast: 'Only the bank admin can edit value assumptions.' };
    const form = get('p6-value-editor');
    if (!form || !form.isConnected || !get('detail-dialog').open) return { keepOpen: true };
    const previous = assumptions();
    const edits = [];
    const fields = new FormData(form);
    let invalid = false;
    const readNumber = (id, label, limit, prior) => {
      const input = fields.get(id);
      const value = typeof input === 'string' && input.trim() ? Number(input) : NaN;
      if (!validValue(value, limit)) invalid = true;
      else if (value !== prior) edits.push(label + ': ' + ratioText.format(prior) + ' → ' + ratioText.format(value));
      return value;
    };
    const next = Object.fromEntries(globalFields.map(({id, label, max}) => [id, readNumber(id, label, max, previous[id])]));
    next.workflows = Object.fromEntries(Object.entries(previous.workflows).map(([id, values]) => [
      id, values.map((value, index) => {
        const {label, max} = workflowFields[index];
        return readNumber(id + '-' + index, workflowName(id) + ', ' + label, max, value);
      })
    ]));
    if (invalid || !form.checkValidity()) {
      form.querySelector('.p6-form-error').textContent = 'Enter a valid sample value in every field. Realisation must be from 0 to 100 percent.';
      return { keepOpen: true };
    }
    if (!edits.length) return { close: true, toast: 'No assumptions changed.' };
    state.phase6Value = next;
    audit('Value assumptions updated', 'Usage & Cost', edits.join(' · '));
    return { close: true, toast: 'Sample value assumptions saved.' };
  }

  document.addEventListener('submit', event => {
    if (!event.target.matches('#p6-value-editor')) return;
    event.preventDefault();
    dispatch('phase6-save-value');
  });

  window.phase6Value = Object.freeze({
    render, summary: calculate, impact, layers, weeklyHours, medianCaseHours, staffMetric,
    actions: Object.freeze({ 'phase6-edit-value': editDialog, 'phase6-save-value': saveDialog })
  });
})();
