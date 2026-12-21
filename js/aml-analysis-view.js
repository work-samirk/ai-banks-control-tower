(() => {
  'use strict';

  const settlementAmount = new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 0
  });
  const analysisStates = {
    running: ['Analysis in progress', 'violet'],
    blocked: ['Analysis blocked', 'bad'],
    failed: ['Analysis incomplete', 'warn'],
    completed: ['Analysis ready', 'good'],
    unavailable: ['Analysis unavailable', 'gray']
  };
  const attemptStates = {
    running: ['Running', 'violet'],
    blocked: ['Blocked', 'bad'],
    failed: ['Incomplete', 'warn'],
    completed: ['Complete', 'good']
  };

  const idForAttempt = model => model.selectedAttemptId;
  const stateFor = model => analysisStates[model.status] || analysisStates.unavailable;
  const caseSection = (model, section, run = idForAttempt(model)) => {
    const scope = {};
    if (run) scope.run = run;
    for (const key of ['returnTo', 'fromQueue']) {
      const value = params.get(key);
      if (value) scope[key] = value;
    }
    const path = 'case/' + encodeURIComponent(model.caseId) + '/' + section;
    return Object.keys(scope).length ? scopedUrl(path, scope) : path;
  };

  function source(model, id) {
    return model.sources.find(item => item.id === id);
  }

  function sourceLinks(model, ids) {
    const attemptId = idForAttempt(model);
    if (!attemptId) return '';
    const records = [...new Set(ids || [])].map(id => source(model, id)).filter(Boolean);
    if (!records.length) return '';
    return '<div class="aml-analysis-sources">' + records.map(record =>
      '<button type="button" class="aml-analysis-source" data-act="aml-analysis-source" data-arg="' +
      esc(attemptId + '|' + record.id) + '">' + icon('FileText') +
      '<span>' + esc(record.title) + '</span>' +
      (record.reference ? '<small>' + esc(record.reference) + '</small>' : '') + '</button>').join('') + '</div>';
  }

  function attemptNavigation(model) {
    if (!model.attempts.length) return '';
    return '<nav class="aml-analysis-attempts" aria-label="Investigation attempts">' + model.attempts.map(attempt => {
      const selected = attempt.id === idForAttempt(model);
      const attemptLabel = Number.isSafeInteger(attempt.attempt) ? 'Attempt ' + attempt.attempt : (attempt.label || attempt.id);
      const suffix = attempt.kind === 'rerun' ? ' · Evidence recheck' : '';
      return '<a href="#' + esc(caseSection(model, 'analysis', attempt.id)) + '"' + (selected ? ' aria-current="page"' : '') +
        '><span class="aml-analysis-attempt-name">' + esc(attemptLabel + suffix) + '<small>' +
        esc(attempt.id) + '</small></span>' + badge(...(attemptStates[attempt.status] || [attempt.status || 'Recorded', 'gray'])) + '</a>';
    }).join('') + '</nav>';
  }

  function scope(model) {
    const attempt = model.attempts.find(item => item.id === idForAttempt(model));
    const coverage = model.coverage;
    const coverageLabel = Number.isFinite(coverage?.total) && coverage.total > 0 ?
      coverage.available + ' of ' + coverage.total + ' source records' : '';
    const values = [attempt?.id, model.coveragePeriod, coverageLabel].filter(Boolean);
    return '<div class="aml-analysis-scope">' + values.map(value =>
      '<span class="aml-analysis-chip">' + esc(value) + '</span>').join('') +
      '<span class="aml-analysis-state">' + badge(...stateFor(model)) + '</span></div>';
  }

  function settlementComparison(model) {
    const comparison = model.comparison;
    if (!comparison) return '';
    const {observed: amountObserved, baseline: amountBaseline} = comparison;
    if (!Number.isFinite(amountObserved) || !Number.isFinite(amountBaseline) || amountObserved < 0 || amountBaseline <= 0) return '';
    const barMax = Math.max(amountObserved, amountBaseline);
    const bars = [
      ['Observed credits', amountObserved, 'observed'],
      ['Usual weekly credits', amountBaseline, 'baseline']
    ].map(([label, value, kind]) =>
      '<div class="aml-analysis-bar" data-series="' + kind + '"><div><span>' + label +
      '</span><strong>' + esc(settlementAmount.format(value)) + '</strong></div>' +
      '<div class="aml-analysis-track" aria-hidden="true" style="--aml-bar-width:' +
      (100 * (value / barMax)).toFixed(1) + '%"><span></span></div></div>').join('');
    return section('Settlement credits',
      '<div class="aml-analysis-bars">' + bars + '</div>' + sourceLinks(model, comparison.evidenceIds),
      '', '<span class="aml-analysis-chart-unit">INR</span>');
  }

  function findingList(model) {
    if (!model.findings.length) return '';
    const findings = model.findings.slice(0, 3).map(finding =>
      '<li class="aml-analysis-finding"><strong>' + esc(finding.title) + '</strong><p>' + esc(finding.detail) +
      '</p>' + sourceLinks(model, finding.evidenceIds) + '</li>').join('');
    return section('Findings and evidence', '<ul class="aml-analysis-findings">' + findings + '</ul>');
  }

  function comparisonNotes(model) {
    if (!model.changes.length) return '';
    const rows = model.changes.map(change =>
      '<li class="aml-analysis-finding"><strong>' + esc(change.label) + '</strong><p>' + esc(change.detail) +
      '</p>' + sourceLinks(model, change.evidenceIds) + '</li>').join('');
    return '<div class="aml-analysis-change">' +
      section('What changed in the recheck', '<ul class="aml-analysis-findings">' + rows + '</ul>') + '</div>';
  }

  function decisions(model) {
    const recommendation = model.recommendation;
    const disposition = model.disposition;
    const reviewer = model.reviewer;
    const reviewerLabel = typeof reviewer === 'string' ? reviewer : reviewer?.name;
    const reviewerTeam = model.reviewTeam || 'Financial Crime Operations';
    const recommended = recommendation?.text ?
      '<p>' + esc(recommendation.text) + '</p>' + (recommendation.basis ? '<small>' + esc(recommendation.basis) + '</small>' : '') +
      sourceLinks(model, recommendation.evidenceIds) :
      '<p>The recommendation appears when the agent finishes reviewing the available records.</p>';
    const label = disposition?.state === 'recorded' ? 'Disposition recorded' : disposition?.status;
    const reviewerNote = disposition?.note;
    const actor = disposition?.reviewer || reviewerLabel;
    const receipt = typeof disposition?.receipt === 'string' ? disposition.receipt : disposition?.receipt?.value;
    const recorded = [actor, disposition?.runId].filter(Boolean).join(' · ');
    const decision = disposition ?
      '<p><strong>' + esc(label) + '</strong></p>' +
        (reviewerNote ? '<p>' + esc(reviewerNote) + '</p>' : '') +
        (recorded ? '<small>' + esc(recorded) + '</small>' : '') +
        (receipt ? '<p class="aml-analysis-receipt">Receipt ' + esc(receipt) + '</p>' : '') :
      '<p>Decision pending</p>' + (reviewerLabel ? '<small>Assigned to ' + esc(reviewerLabel + ' · ' + reviewerTeam) + '</small>' : '');
    return '<div class="aml-analysis-decisions">' + section('Agent recommendation', recommended) +
      section('Reviewer decision', decision, '', actionLink('Open approvals', caseSection(model, 'approvals'))) + '</div>';
  }

  function launchAction(model) {
    if (typeof canStartCaseExecution !== 'function' || typeof caseExecutionSession !== 'function') return '';
    return canStartCaseExecution(caseById(model.caseId)) && !caseExecutionSession(model.caseId) ?
      btn('Run investigation', 'case-run-agent', model.caseId, 'primary') : '';
  }

  function render(model, {panel = false} = {}) {
    if (!model) return section('AML investigation', '<p class="aml-analysis-progress">Investigation results are unavailable.</p>');
    const amount = settlementComparison(model);
    const jump = model.status === 'completed' ? btn(icon('Sparkles') + ' Ask AI','aml-analysis-ask','','aml-analysis-ask-jump') : '';
    const brief = '<div class="aml-analysis-brief">' + section('Investigation brief',
      scope(model) + (model.summary ? '<p class="aml-analysis-summary">' + esc(model.summary) + '</p>' : ''),
      '', launchAction(model) + jump) + '</div>';
    const chat = window.amlAnalysisChat?.render(model, {panel}) || '';
    return '<section class="aml-analysis' + (panel ? ' aml-analysis-panel' : '') + '" aria-label="AML investigation">' +
      attemptNavigation(model) + '<div class="aml-analysis-layout"><div class="aml-analysis-main">' + brief +
      findingList(model) + (amount ? '<div class="aml-analysis-chart">' + amount + '</div>' : '') +
      comparisonNotes(model) + decisions(model) +
      '</div>' + (chat ? '<aside class="aml-analysis-rail" aria-label="Ask AI about this investigation">' + chat + '</aside>' : '') +
      '</div></section>';
  }

  window.amlAnalysisView = {render, source};
})();
