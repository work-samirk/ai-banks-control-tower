'use strict';

(() => {
  function runPath(session,attemptId) {
    const engine = window.agentScenarios;
    return engine?.runPath?.(session,attemptId) || 'runs/scenario/' + encodeURIComponent(session.id) +
      (attemptId ? '?attempt=' + encodeURIComponent(attemptId) : '');
  }

  function casePath(session,section='') {
    const engine = window.agentScenarios;
    const route = engine?.casePath?.(session) || (session.sourceCaseId ?
      'case/' + encodeURIComponent(session.sourceCaseId) : 'cases/scenario/' + encodeURIComponent(session.id));
    return section && session.sourceCaseId ? route + '/' + section : route;
  }

  function attemptPath(session,attemptId,embedded) {
    return embedded && session.sourceCaseId ? scopedUrl(casePath(session,'execution'),{run:attemptId}) :
      runPath(session,attemptId);
  }
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  const formTime = stamp => Number.isFinite(stamp) ? formatter.format(stamp) + ' IST' : 'Unavailable';

  const definitionsByType = {
    settlement: ['Banknote', 'blue'],
    aml: ['ShieldCheck', 'amber'],
    training: ['BadgeCheck', 'teal']
  };
  const routeStates = {
    running: ['Running', 'violet'], review: ['Awaiting review', 'warn'],
    'waiting-evidence': ['Waiting for evidence', 'warn'], 'ready-to-rerun': ['Evidence received', 'violet'],
    completed: ['Concluded', 'good'], blocked: ['Blocked', 'bad']
  };
  const attemptStates = {
    running: ['Running', 'violet'], completed: ['Completed', 'good'],
    done: ['Completed', 'good'], blocked: ['Blocked', 'bad'], failed: ['Failed', 'bad'],
    review: ['Awaiting review', 'warn'], pending: ['Queued', 'gray']
  };
  const stageStates = {
    done: ['Complete', 'good', 'CircleCheck'], pending: ['Queued', 'gray', 'Clock3'],
    blocked: ['Blocked', 'bad', 'CircleAlert'], skipped: ['Skipped', 'gray', 'CircleX'],
    current: ['In progress', 'violet', 'Activity']
  };
  const gateStates = {
    passed: ['Passed', 'good'], done: ['Passed', 'good'], approved: ['Approved', 'good'],
    complete: ['Recorded', 'good'], pending: ['Pending', 'gray'], waiting: ['Waiting', 'warn'],
    blocked: ['Blocked', 'bad'], active: ['Active', 'warn'], current: ['In effect', 'violet'], optional: ['Optional', 'gray']
  };
  const checkpoint = {
    review: ['Bank decision required', 'Inspect the case and its evidence before recording the decision.', 'Open review case'],
    'waiting-evidence': ['Additional evidence requested', 'The case records what the reviewer asked the bank team to provide.', 'Open evidence request'],
    'ready-to-rerun': ['Ready for a fresh evidence check', 'The added record is available in the case. Run a fresh check before sending it back for review.', 'Open case actions'],
    completed: ['Case concluded', 'Open the case to review its outcome and recorded actions.', 'Open concluded case'],
    blocked: ['Execution on hold', 'Check the recorded reason and open the case to review available actions.', 'Open case actions']
  };
  const panelState = new Map();

  function iconFor(definition) {
    const kind = Object.keys(definitionsByType).find(prefix => definition.key.startsWith(prefix));
    return definitionsByType[kind] || ['Workflow', 'teal'];
  }

  function readableStatus(value) {
    return String(value || 'Pending').replaceAll('-', ' ').replace(/^./, letter => letter.toUpperCase());
  }

  function statusBadge(value, dictionary) {
    const [label, tone] = dictionary[value] || [readableStatus(value), 'gray'];
    return badge(label,tone);
  }

  function launcherTile(definition, sessions) {
    const [symbol, tone] = iconFor(definition);
    const previous = sessions.find(session => session.key === definition.key);
    const agentLabel = agent(definition.agentId)?.name;
    const responsible = typeof definition.reviewer === 'string' ? definition.reviewer : definition.reviewer?.name;
    const controls = definition.caseId ? actionLink('Open case '+icon('ArrowRight'),'case/'+definition.caseId+'/execution','primary') :
      previous && previous.status !== 'completed' ? actionLink('Open current run '+icon('ArrowRight'),runPath(previous),'primary') :
        btn('Start run '+icon('ArrowRight'),'scenario-start',definition.key,'primary');
    const previousRun = previous && definition.caseId ? link('View latest run',runPath(previous)) : '';
    return '<article class="scenario-tile scenario-tone-' + tone + '">' +
      '<div class="scenario-tile-top">' + glyph(symbol,tone === 'blue' ? '' : tone) +
      (previous ? statusBadge(previous.status,routeStates) : '') + '</div>' +
      '<div class="scenario-tile-title"><h2>' + esc(definition.title) + '</h2>' +
      (agentLabel ? '<p>' + esc(agentLabel) + '</p>' : '') + '</div>' +
      '<p class="scenario-tile-description">' + esc(definition.description) + '</p>' +
      '<dl class="scenario-tile-facts"><div><dt>Case</dt><dd>' + esc(definition.subject) + '</dd></div>' +
      (responsible ? '<div><dt>Assigned reviewer</dt><dd>' + esc(responsible) + '</dd></div>' : '') + '</dl>' +
      '<div class="actions scenario-tile-actions">' + controls + previousRun + '</div></article>';
  }

  function list() {
    const engine = window.agentScenarios;
    const sessions = engine?.list() || [];
    const definitionCards = (engine?.definitions || []).map(definition => launcherTile(definition,sessions));
    const recent = sessions.slice(0,8).map(session => '<li><div><span class="scenario-record-id">' + esc(session.caseId) +
      '</span><strong>' + link(esc(session.title),runPath(session)) + '</strong></div>' +
      '<time datetime="' + new Date(session.createdAt).toISOString() + '">' + esc(formTime(session.createdAt)) +
      '</time><span>' + statusBadge(session.status,routeStates) + '</span></li>').join('');
    return head('Run scenarios','Open a bank case to start an agent execution and follow it through to the recorded outcome.',
      actionLink('All agent runs','runs/all')) +
      '<div class="scenario-workspace"><div class="scenario-tile-grid" aria-label="Available scenarios">' +
      (definitionCards.join('') || empty('Run scenarios are unavailable.')) + '</div>' +
      (recent ? section('Recent scenario runs','<ul class="scenario-recent">' + recent + '</ul>') : '') + '</div>';
  }

  function sessionStatus(session,embedded=false) {
    const active = session.stages.find(stage => stage.id === session.stageId) ||
      session.stages.find(stage => stage.status === 'current');
    const record = checkpoint[session.status];
    const title = record ? record[0] : active?.label || 'Run preparing';
    const receipt = session.status === 'completed' && session.outputs.find(item => /receipt/i.test(item.label));
    const description = receipt ? receipt.label + ' ' + receipt.value + ' was recorded.' :
      record ? record[1] : active?.source ? active.source + ' · Processing' : 'The run is processing the next step.';
    const reviewers = [session.reviewer,session.reviewerTeam].filter(Boolean).join(' · ');
    const recovery = session.actions.find(action => action.id === 'resume');
    const resume = recovery && !recovery.disabled;
    const analysis = session.key==='aml'&&session.sourceCaseId&&session.status!=='running'
      ? actionLink('Investigation findings',casePath(session,'analysis')) : '';
    const control = analysis + (resume ? btn('Resume run','scenario-act',session.id+'|resume','primary') : '') +
      (record ? actionLink(record[2],casePath(session,'approvals'),resume ? '' : 'primary') :
        embedded ? '' : link('Open linked case',casePath(session,'execution')));
    const tone = session.status === 'blocked' ? 'bad' : session.status === 'completed' ? 'good' : record ? 'warn' : 'active';
    const image = tone === 'bad' ? 'CircleAlert' : tone === 'good' ? 'CircleCheck' : record ? 'ShieldCheck' : 'Activity';
    return '<section class="scenario-checkpoint scenario-checkpoint-' + tone + '" aria-label="Current checkpoint">' +
      '<div class="scenario-checkpoint-copy">' + glyph(image,tone === 'warn' || tone === 'bad' ? 'amber' : 'teal') +
      '<div><div class="scenario-checkpoint-label">Current checkpoint</div>' +
      '<div aria-live="polite" aria-atomic="true"><h2>' + esc(title) + '</h2><p>' + esc(description) +
      '</p></div>' + (session.status === 'review' && reviewers ?
      '<p class="scenario-assignment"><strong>Assigned to</strong> ' + esc(reviewers) + '</p>' : '') +
      (recovery?.disabled && recovery.detail ? '<p class="scenario-role-note">' + esc(recovery.detail) + '</p>' : '') +
      '</div></div>' + (control ? '<div class="scenario-checkpoint-actions">' + control + '</div>' : '') + '</section>';
  }

  function latestAttempt(session) {
    return session.runs.at(-1);
  }

  function currentSelection(session) {
    const selected = params.get('attempt') || params.get('run');
    return session.runs.find(attempt => attempt.id === selected);
  }

  function connectorRoute(id) {
    return window.recordPreview?.href('connector',id) || 'connector/' + encodeURIComponent(id);
  }

  function evidenceList(items) {
    return items.map(({label,value}) => [String(label),esc(String(value ?? 'Unavailable'))]);
  }

  function evidence(stage) {
    const inputs = stage.status === 'skipped' ? [] : stage.input || [];
    const outputs = stage.status === 'current' ? [] : stage.output || [];
    const fields = [];
    if(stage.source)fields.push(['Bank system',stage.sourceId ?
      link(esc(stage.source),connectorRoute(stage.sourceId)) : esc(stage.source)]);
    return (fields.length ? kv(fields) : '') +
      (inputs.length ? '<h3>Inputs</h3>' + kv(evidenceList(inputs)) : '') +
      (outputs.length ? '<h3>Outputs</h3>' + kv(evidenceList(outputs)) : '');
  }

  function stageHeading(stage, index, state, image) {
    return '<span class="scenario-stage-marker" aria-hidden="true">' +
      (stage.status === 'pending' ? number(index+1) : icon(image)) + '</span><span class="scenario-stage-description">' +
      '<strong>' + esc(stage.label) + '</strong>' + (stage.status === 'pending' || !stage.detail ? '' :
       '<small>' + esc(stage.status === 'current' ? stage.source || '' : stage.detail) + '</small>') +
      '</span><span class="scenario-stage-status">' + state + '</span>';
  }

  function stageList(session, attempt) {
    const stageRecords = attempt ? attempt.steps : session.stages;
    const isLive = !attempt || attempt.id === latestAttempt(session)?.id;
    const focused = stageRecords.find(stage => stage.status === 'current')?.id || attempt?.currentStepId || session.stageId;
    const rows = stageRecords.map((stage,index) => {
      const [label,tone,image] = stageStates[stage.status] || stageStates.pending;
      const current = isLive && session.status !== 'completed' && stage.id === focused;
      const ongoing = current && stage.status === 'current' && session.status === 'running';
      const waiting = stage.status === 'current' && !ongoing;
      const heading = stageHeading(stage,index,badge(waiting ? 'Waiting' : label,waiting ? 'warn' : tone),image);
      const details = stage.status === 'pending' ? '' : evidence(stage);
      const key = [session.id,attempt?.id || 'current',stage.id].join(':');
      const open = panelState.get(key) === true ? ' open' : '';
      const contents = details
        ? '<details data-scenario-stage-evidence="' + esc(key) + '" data-scenario-preserve="' + esc(key) + '"' + open + '><summary>' +
           heading + '<span class="scenario-evidence-chevron" aria-hidden="true">' + icon('ChevronDown') + '</span></summary>' +
           '<div class="scenario-stage-evidence">' + details + '</div></details>'
        : '<div class="scenario-stage-row">' + heading + '</div>';
      return '<li class="scenario-stage scenario-stage-' + esc(stage.status) + (ongoing ? ' scenario-stage-animating' : '') +
        '"' + (current ? ' aria-current="step"' : '') + '>' + contents + '</li>';
    }).join('');
    return rows ? '<ol class="scenario-stages">' + rows + '</ol>' : empty('There are no steps on this attempt yet.');
  }

  function attemptList(session, selected, embedded) {
    const recorded = session.runs.slice().reverse();
    if(!recorded.length)return empty('No attempts have been recorded.');
    const links = recorded.map(attempt => {
      const isSelected = selected?.id === attempt.id || (!selected && latestAttempt(session)?.id === attempt.id);
      const href = attemptPath(session,attempt.id,embedded);
      const parent = attempt.replayOfRunId || attempt.parentRunId;
      const labels = [attempt.id, attempt.startedAt ? formTime(attempt.startedAt) : '',
        parent ? (attempt.replayOfRunId ? 'Replay of ' : 'Follows ') + parent : ''].filter(Boolean);
      return '<li><a href="#' + esc(href) + '"' + (isSelected ? ' aria-current="page"' : '') +
        '><span class="scenario-attempt-name"><strong>' + esc(attempt.label) + '</strong><small>' +
        esc(labels.join(' · ')) + '</small></span>' + statusBadge(attempt.status,attemptStates) +
        '<span class="scenario-attempt-chevron" aria-hidden="true">' + icon('ChevronRight') + '</span></a></li>';
    });
    return '<ul class="scenario-attempts">' + links.join('') + '</ul>';
  }

  function gateList(session) {
    return '<ul class="scenario-gates">' + session.gates.map(gate => '<li><div><strong>' + esc(gate.label) +
      '</strong><small>' + esc(gate.detail) + '</small></div>' + statusBadge(gate.status,gateStates) + '</li>').join('') + '</ul>';
  }

  function timeline(session) {
    return '<ol class="scenario-timeline">' + session.timeline.map(event => '<li><span class="scenario-event-dot" aria-hidden="true"></span>' +
      '<div><div class="scenario-event-title"><h3>' + esc(event.label) + '</h3><time datetime="' +
      new Date(event.at).toISOString() + '">' + esc(formTime(event.at)) + '</time></div><p>' + esc(event.detail) + '</p>' +
      (event.actor ? '<small>' + esc(event.actor) + '</small>' : '') + '</div></li>').join('') + '</ol>';
  }

  function contents(session,selected,embedded=false) {
    const latest = latestAttempt(session), attempt = selected || latest;
    const traceControls = (selected && selected.id !== latest?.id ?
      actionLink('Latest attempt',embedded ? casePath(session,'execution') : runPath(session)) : '') +
      (embedded && attempt ? actionLink('Open run detail',runPath(session,attempt.id)) : '');
    const stageSection = section('Execution trace',stageList(session,selected),
      attempt ? esc(attempt.label + ' · ' + attempt.id) : '',
      traceControls ? '<div class="actions">' + traceControls + '</div>' : '');
    const outputs = session.outputs.length ? section(session.status === 'completed' ? 'Outcome and receipt' : 'Recorded outputs',
      kv(evidenceList(session.outputs))) : '';
    const linked = section('Linked attempts',attemptList(session,selected,embedded));
    const gates = session.gates.length ? section('Policy and review',gateList(session)) : '';
    return sessionStatus(session,embedded) + '<div class="scenario-run-layout"><div class="scenario-column">' +
      stageSection + outputs + section('Action history',timeline(session)) + '</div><aside class="scenario-column" aria-label="Run context">' +
      linked + gates + '</aside></div>';
  }

  function inline(session) {
    return session ? '<div class="scenario-workspace">' + contents(session,currentSelection(session),true) + '</div>' : '';
  }

  function detail(id) {
    const session = window.agentScenarios?.get(id);
    if(!session)return head('Run unavailable','Open a bank case to start another execution.',
      actionLink('Open cases for execution','cases/all?execution=available','primary'));
    const definition = window.agentScenarios.definitions.find(item => item.key === session.key);
    const selected = currentSelection(session);
    const attempt = selected || latestAttempt(session);
    return head(esc(session.title),esc(definition?.description || session.subject),
      actionLink('All agent runs','runs/all')) +
      '<div class="scenario-workspace"><section class="scenario-run-summary" aria-label="Run summary"><dl>' +
      '<div><dt>Case</dt><dd>' + link(esc(session.caseId),casePath(session,'execution')) +
      (session.caseStatus ? '<small class="scenario-case-status">' + esc(readableStatus(session.caseStatus)) + '</small>' : '') + '</dd></div>' +
      '<div><dt>Subject</dt><dd>' + esc(session.subject) + '</dd></div>' +
      (attempt ? '<div><dt>Attempt</dt><dd>' + esc(attempt.id) + '</dd></div>' : '') +
      '<div><dt>Case execution state</dt><dd>' + statusBadge(session.status,routeStates) + '</dd></div>' +
      '</dl></section>' + contents(session,selected) + '</div>';
  }

  function linkedAttempts({view,query,status}) {
    const search = (query.get('search') || '').trim().toLowerCase();
    const branchId = query.get('branch'), agentId = query.get('agent'), connectorId = query.get('connector');
    const attemptFilter = query.get('attempt'), exceptions = query.get('outcome') === 'exception';
    const model = query.get('model'), stage = query.get('runStage'), order = query.get('sort');
    if(model || stage)return '';
    const sessions = window.agentScenarios?.list().filter(session => session.sourceCaseId) || [];
    const pairs = sessions.flatMap(session => {
      const entity = agent(session.agentId);
      const sourceCase = caseById(session.sourceCaseId);
      if((branchId && entity?.branch !== branchId) || (agentId && session.agentId !== agentId))return [];
      const latest = latestAttempt(session);
      return session.runs.flatMap(attempt => {
        const replay = Boolean(attempt.replayOfRunId);
        const waiting = attempt.id === latest?.id && ['review','waiting-evidence','ready-to-rerun'].includes(session.status);
        const blocked = ['failed','blocked'].includes(attempt.status);
        const attemptStatus = attemptStates[attempt.status]?.[0] || readableStatus(attempt.status);
        if(view === 'attention' && !waiting && !blocked && !replay && attempt.status !== 'running')return [];
        if(status && (status === 'Retried' ? !replay : status === 'Waiting review' ? !waiting : status !== attemptStatus))return [];
        if(exceptions && !blocked)return [];
        if((attemptFilter === 'retry' && !replay) || (attemptFilter === 'first' && attempt.attempt !== 1))return [];
        if(connectorId && !attempt.steps.some(step => step.sourceId === connectorId && step.status !== 'pending'))return [];
        const values = [attempt.id,attempt.label,session.sourceCaseId,sourceCase?.name,session.title,session.subject,entity?.name];
        if(search && !values.some(value => String(value || '').toLowerCase().includes(search)))return [];
        return [{session,attempt,entity,waiting}];
      });
    });
    if(!pairs.length)return '';
    const elapsed = row => row.attempt.endedAt ? row.attempt.endedAt - row.attempt.startedAt : 0;
    pairs.sort((left,right) => (order === 'slowest' ? elapsed(right)-elapsed(left) : 0) ||
      right.attempt.startedAt-left.attempt.startedAt);
    return section('Case-linked attempts',table(['Attempt','Agent','Execution status','Case','Started (IST)'],
      pairs.map(({session,attempt,entity,waiting}) => [
        link('<b>'+esc(attempt.id)+'</b>',runPath(session,attempt.id))+'<br><small>'+esc(attempt.label)+'</small>',
        entity ? link(esc(entity.name),'agent/'+entity.id) : 'Unavailable',
        statusBadge(attempt.status,attemptStates)+(waiting ? '<br>'+statusBadge(session.status,routeStates) : ''),
        link(esc(session.sourceCaseId),casePath(session,waiting ? 'approvals' : 'execution')),
        esc(formTime(attempt.startedAt).replace(/ IST$/,''))
      ])),'Runs started from case records.');
  }

  document.addEventListener('toggle',event => {
    const details = event.target;
    if(details instanceof HTMLDetailsElement && details.dataset.scenarioStageEvidence){
      panelState.set(details.dataset.scenarioStageEvidence,details.open);
    }
  },true);

  window.scenarioRunViews = {list,detail,inline,linkedAttempts};
})();
