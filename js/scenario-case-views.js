(() => {
  'use strict';

  const scenarioTypes = {
    settlement: 'Settlement reconciliation',
    aml: 'Anti-money laundering',
    training: 'Training compliance'
  };
  const waitingStates = {
    review: ['Awaiting review', 'warn'],
    'waiting-evidence': ['Awaiting evidence', 'warn'],
    'ready-to-rerun': ['Ready to rerun', 'violet'],
    running: ['In progress', 'violet'],
    completed: ['Resolved', 'good'],
    blocked: ['Blocked', 'bad']
  };
  const actionInstructions = {
    approve: 'Summarize the evidence that supports approving the adjustment.',
    'return-evidence': 'Specify the evidence needed to continue the review.',
    disposition: 'Summarize the evidence and rationale for your decision.'
  };
  const summaries = [
    ['Awaiting review', ['review'], 'Assigned reviewer decision'],
    ['Evidence & replay', ['waiting-evidence', 'ready-to-rerun'], 'Evidence upload or follow-up run'],
    ['Running or on hold', ['running', 'blocked'], 'Agent execution or runtime hold'],
    ['Resolved', ['completed'], 'Case history and recorded outcome']
  ];

  const caseRoute = record => window.agentScenarios?.casePath?.(record) ||
    'cases/scenario/' + encodeURIComponent(record.id);
  const runRoute = record => window.agentScenarios?.runPath?.(record) ||
    'runs/scenario/' + encodeURIComponent(record.id);
  const all = () => window.agentScenarios?.list() || [];
  const defs = () => window.agentScenarios?.definitions || [];
  const currentStage = record => record.stages.find(stage => stage.id === record.stageId);
  const dateTime = value => value ? at(value) + ' · ' + time(value) + ' IST' : '';
  const machineState = record => waitingStates[record.status] || [record.caseStatus || 'Open', 'gray'];
  const stateBadge = record => badge(...machineState(record));
  const typeLabel = record => scenarioTypes[record.key] || record.title;
  const definition = record => defs().find(item => item.key === record.key);
  const reviewer = record => record.reviewer || definition(record)?.reviewer;
  const team = record => record.reviewerTeam || record.owner || definition(record)?.reviewerTeam || 'Bank operations';

  function responsibility(record) {
    const stage = currentStage(record);
    switch (record.status) {
      case 'review':
        return { owner: reviewer(record) || team(record), summary: stage?.label || 'Review case evidence' };
      case 'waiting-evidence':
        return { owner: reviewer(record) || team(record), summary: 'Attach the requested evidence' };
      case 'ready-to-rerun':
        return { owner: reviewer(record) || team(record), summary: 'Replay with the attached evidence' };
      case 'blocked':
        return { owner: team(record), summary: 'Resolve the runtime hold and resume' };
      case 'completed':
        return { owner: team(record), summary: 'No further action' };
      default:
        return { owner: 'Agent', summary: stage?.label || 'Processing the request' };
    }
  }

  function queue(records) {
    const headers = ['Case', 'Status', 'Next owner and action', 'Last update', 'Action'];
    const rows = records.map(record => {
      const { owner, summary } = responsibility(record);
      const cells = [
        '<span class="sc-record-id">' + esc(record.caseId) + '</span>' +
          link('<strong>' + esc(record.subject || record.title) + '</strong>', caseRoute(record)) +
          '<small>' + esc(typeLabel(record)) + '</small>',
        stateBadge(record),
        '<strong>' + esc(owner) + '</strong><small>' + esc(summary) + '</small>',
        esc(dateTime(record.updatedAt || record.createdAt)),
        link('Open case' + icon('ChevronRight'), caseRoute(record))
      ];
      return '<tr role="row">' + cells.map((cell, index) => '<td role="cell">' +
        (index > 0 && index < 4 ? '<span class="sc-mobile-label" aria-hidden="true">' + headers[index] + '</span>' : '') +
        cell + '</td>').join('') + '</tr>';
    }).join('');
    return '<div class="sc-queue table-wrap"><table role="table"><thead role="rowgroup"><tr role="row">' +
      headers.map(label => '<th scope="col" role="columnheader">' + label + '</th>').join('') +
      '</tr></thead><tbody role="rowgroup">' + rows + '</tbody></table></div>';
  }

  function list() {
    const records = all().filter(record => record.caseId).sort((a, b) =>
      Number(new Date(b.updatedAt || b.createdAt)) - Number(new Date(a.updatedAt || a.createdAt)));
    const metrics = summaries.map(([label, statuses, note]) =>
      '<div><dt>' + esc(label) + '</dt><dd>' + records.filter(record => statuses.includes(record.status)).length +
      '</dd><small>' + esc(note) + '</small></div>').join('');
    const body = records.length ?
      queue(records) :
      '<div class="sc-empty"><span>' + icon('ClipboardList') + '</span><h3>No scenario cases yet</h3>' +
        '<p>Start a subscribed agent scenario to create a case and see its progress here.</p>' +
        actionLink('Browse agents', 'marketplace') + '</div>';
    return head('Scenario cases', 'Follow each bank request from agent intake to the reviewer decision and final outcome.',
      actionLink('All cases', 'cases/all') + actionLink('Agent executions', 'runs/all'), 'Cases & Approvals') +
      '<div class="sc-workspace"><dl class="sc-summaries" aria-label="Scenario case totals">' + metrics + '</dl>' +
      section('Scenario case queue', body,
        'A case follows the bank request. The linked agent execution shows its system steps and any replay.') + '</div>';
  }

  function decisionStages(record) {
    const checkpoints = {
      settlement: [
        ['review', 'Adjustment approval', 'The reviewer authorizes the bank action.'],
        ['posting', 'Ledger posting', 'The agent sends the approved adjustment to the core ledger.'],
        ['receipt', 'Bank receipt', 'The bank response confirms the posting.']
      ],
      aml: [
        ['initial-review', 'Initial review', 'Assess the alert and determine whether more evidence is needed.'],
        ['evidence', 'Additional evidence', 'Attach the customer record requested by the reviewer.'],
        ['rerun', 'Linked replay', 'Recheck the case using the new evidence.'],
        ['final-review', 'Review after replay', 'Record the reviewer’s decision using the updated brief.']
      ],
      training: [
        ['certificate', 'Certification check', 'Verify the course, employee and certificate issuer.'],
        ['limit', 'Autonomy limit', 'Confirm the agent has capacity to record a completion.'],
        ['receipt', 'Learning receipt', 'Confirm the learning system recorded the completion.']
      ]
    };
    const stageById = new Map(record.stages.map(stage => [stage.id, stage]));
    const descriptions = {pending: 'Pending', current: 'In progress', done: 'Complete', blocked: 'On hold', skipped: 'Skipped'};
    return (checkpoints[record.key] || []).filter(([id]) => stageById.has(id)).map(([id, label, note]) => {
      const status = stageById.get(id).status;
      const statusLabel = status === 'current' ? machineState(record)[0] : descriptions[status] || status;
      return '<li data-status="' + esc(status) + '"' + (status === 'current' ? ' aria-current="step"' : '') +
        '><span class="sc-checkpoint-icon" aria-hidden="true">' +
        icon(status === 'done' ? 'CircleCheck' : status === 'blocked' ? 'ShieldAlert' : 'Clock3') +
        '</span><div><strong>' + esc(label) + '</strong><small>' + esc(note) +
        '</small></div><span class="sc-checkpoint-state">' + esc(statusLabel) + '</span></li>';
    }).join('');
  }

  function businessEvidence(record) {
    const evidence = record.stages.filter(stage => stage.status === 'done' && stage.output?.length);
    const stages = evidence.map(stage =>
      '<article class="sc-evidence-card"><header><h3>' + esc(stage.label) + '</h3>' +
      (stage.sourceId && stage.source ?
        link(esc(stage.source), 'connector/' + encodeURIComponent(stage.sourceId)) : '') +
      '</header>' + evidenceList(stage.output) + '</article>').join('');
    return stages ? '<div class="sc-evidence-grid">' + stages + '</div>' :
      '<p class="sc-muted">Evidence appears here as the bank systems return records.</p>';
  }

  function outcome(record) {
    const facts = [];
    if (record.review?.approved) {
      facts.push({label: 'Adjustment approved by', value: record.review.by});
      facts.push({label: 'Approval reason', value: record.review.reason});
    }
    if (record.disposition) {
      facts.push({label: 'Disposition recorded by', value: record.disposition.by});
      facts.push({label: 'Disposition note', value: record.disposition.reason});
    }
    if (record.receipt) facts.push(record.receipt);
    if (record.review?.approved && !record.receipt) {
      facts.push({label: 'Posting receipt', value: 'Awaiting ledger acknowledgement'});
    }
    if (!facts.length) return '';
    return '<div class="sc-output"><h3>Recorded decision and receipt</h3>' + evidenceList(facts) + '</div>';
  }

  function evidenceList(items) {
    return '<dl class="sc-facts">' + items.map(({label, value}) =>
      '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>').join('') + '</dl>';
  }

  function caseActions(record, panel) {
    const actions = record.actions || [];
    if (!actions.length) return '';
    const available = actions.filter(action => !action.disabled);
    if (!available.length) {
      return '<p class="sc-action-help">' + esc(actions.find(action => action.detail)?.detail ||
        'Switch to the assigned reviewer to make a decision.') + '</p>' +
        (record.status !== 'blocked' && reviewer(record) && presenterPerson().name !== reviewer(record) ? btn('Open Presenter menu', 'role') : '');
    }
    const withReasons = available.filter(action => action.reasonRequired);
    const withoutReasons = available.filter(action => !action.reasonRequired);
    const help = withReasons.map(action => actionInstructions[action.id]).filter(Boolean).join(' ');
    const reasonId = esc('scenario-case-reason-' + (panel ? 'drawer-' : 'page-') + record.id);
    const scenarioForm = withReasons.length ?
      '<form class="sc-decision-form" data-scenario-case="' + esc(record.id) + '">' +
        '<label for="' + reasonId + '">Decision reason</label>' +
        '<textarea id="' + reasonId + '" name="reason" required rows="3" minlength="10" maxlength="500" ' +
          'aria-describedby="' + reasonId + '-help"></textarea>' +
        '<small id="' + reasonId + '-help">' + esc(help || 'Summarize the evidence and your rationale.') + '</small>' +
        '<div class="sc-actions">' + withReasons.map(action =>
          '<button type="submit" class="btn' + (action.danger || action.id === 'return-evidence' ? '' : ' primary') +
          '" value="' + esc(action.id) + '">' + esc(action.label) + '</button>').join('') +
        '</div><p class="sc-form-error" data-scenario-error role="alert"></p></form>' : '';
    const directActions = withoutReasons.map(action => '<div>' +
      (action.detail ? '<small>' + esc(action.detail) + '</small>' : '') +
      btn(esc(action.label), 'scenario-act', record.id + '|' + action.id, 'primary') + '</div>').join('');
    return scenarioForm + (directActions ? '<div class="sc-direct-actions">' + directActions + '</div>' : '');
  }

  function activity(record) {
    if (!record.timeline?.length) return '<p class="sc-muted">Activity appears after the first case event.</p>';
    const sorted = record.timeline.slice().sort((a, b) => Number(new Date(a.at)) - Number(new Date(b.at)));
    return '<ol class="sc-timeline">' + sorted.map(event =>
      '<li><div><strong>' + esc(event.label) + '</strong><small>' + esc(event.actor) +
      '</small></div>' + (event.at ? '<time datetime="' + esc(new Date(event.at).toISOString()) + '">' + esc(dateTime(event.at)) + '</time>' : '') +
      '<p>' + esc(event.detail) + '</p></li>').join('') + '</ol>';
  }

  function inline(record, {panel = false} = {}) {
    const { owner, summary } = responsibility(record);
    const stage = currentStage(record);
    const checkpoints = decisionStages(record);
    const runCount = record.runs.length;
    const waitingNote = stage?.detail || definition(record)?.description || '';
    const reviewFacts = [
      {label: 'Current owner', value: owner},
      {label: 'Bank team', value: team(record)},
      ...(reviewer(record) ? [{label: 'Assigned reviewer', value: reviewer(record)}] : []),
      {label: 'Agent execution attempts', value: runCount},
      {label: 'Last updated', value: dateTime(record.updatedAt || record.createdAt)}
    ];
    const decision = '<div class="sc-workspace" data-scenario-case-surface="' + esc(record.id) + '">' +
      '<div class="sc-layout"><section class="panel sc-current">' +
      '<header><div><small>Next action</small><h2>' + esc(summary) + '</h2></div>' + stateBadge(record) + '</header>' +
      (waitingNote ? '<p>' + esc(waitingNote) + '</p>' : '') +
      (record.key === 'training' ? '<p>This workflow runs within its configured autonomy limits and requires no reviewer decision.</p>' : '') +
      caseActions(record, panel) + '</section>' +
      section('Case ownership', evidenceList(reviewFacts), '', actionLink('View agent execution', runRoute(record))) + '</div>' +
      (checkpoints ? section('Decision and outcome', outcome(record) + '<ol class="sc-checkpoints">' + checkpoints + '</ol>') : '') +
      '</div>';
    const evidence = '<div class="sc-workspace">' + section('Workflow evidence', businessEvidence(record)) + '</div>';
    const history = '<div class="sc-workspace">' + section('Workflow activity', activity(record),
      'Agent actions, reviewer decisions and bank responses in order.') + '</div>';
    return {decision, evidence, activity: history};
  }

  function detail(id) {
    const record = window.agentScenarios?.get(id);
    if (!record?.caseId) return head('Case unavailable', 'This scenario case could not be found in this browser.',
      actionLink('Back to scenario cases', 'cases/scenarios'), 'Cases & Approvals');
    const content = inline(record);
    return head(esc(record.subject || record.title), esc(typeLabel(record)),
      actionLink('All scenario cases', 'cases/scenarios') + actionLink('View agent execution', runRoute(record), 'primary'),
      esc('Cases & Approvals · ' + record.caseId)) +
      '<div class="sc-workspace">' + content.decision + content.evidence + content.activity + '</div>';
  }

  window.scenarioCaseViews = { list, detail, inline };
})();
