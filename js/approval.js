(() => {
  'use strict';
  const caseId = 'FBC-1042';
  const team = 'Settlement Operations';
  const amount = 620;
  const reviewerRole = 'Operations reviewer';
  const deadlineTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const requestedOutcome = 'Approve a ₹620 settlement adjustment for the partial refund.';
  const evidenceNames = ['Original request', 'Bank record excerpt', 'Agent brief'];
  let confirmationDraft = null;

  const actor = () => ({ name: presenterPerson().name, role: state.role });
  const assignedReviewer = () => presenterPerson(reviewerRole).name;
  const owns = id => id === caseId;
  const eligible = c => owns(c?.id) && c.owner === team && state.role === reviewerRole && actor().name === assignedReviewer();
  const pending = c => c?.status === 'Needs review';
  const awaitingReceipt = c => c?.status === 'Open' && c.settlementDecision?.stage === 'awaiting-receipt';
  const returned = c => c?.status === 'Open' && (c.settlementDecision?.stage === 'returned' || c.decision === 'Returned');
  const approvalPath = c => caseReviewRoute(c.id);
  const relatedRuns = c => allRuns().filter(run => run.caseId === c.id).sort((a, b) => a.attempt - b.attempt);
  const evidenceLink = c => link('Review '+evidenceNames.length+' evidence records', caseScopedUrl('case/'+c.id+'/evidence'));

  function dueLabel(c) {
    if (!Number.isFinite(c.deadline)) return 'No deadline recorded';
    const diff = c.deadline - Date.now();
    const hours = Math.max(1, Math.ceil(Math.abs(diff) / 3600000));
    const days = Math.floor(hours / 24);
    const value = days ? days+' '+(days === 1 ? 'day' : 'days') : hours+' '+(hours === 1 ? 'hour' : 'hours');
    return (diff < 0 ? value+' overdue' : 'Due in '+value)+' · '+deadlineTime.format(c.deadline)+' IST';
  }

  function evidenceChecks(c, runs) {
    return [
      ['Review team recorded', c.owner === team],
      ['Bank source linked', Boolean(connector(c.connector))],
      ['Attempt produced a reviewable result', runs.some(run => ['Waiting review', 'Completed'].includes(run.status))],
      ['Adjustment amount recorded', Number.isSafeInteger(amount) && amount > 0]
    ];
  }

  function renderPacket(c) {
    const runs = relatedRuns(c), checks = evidenceChecks(c, runs);
    return '<div class="pa-approval-packet"><p class="pa-approval-outcome">'+esc(requestedOutcome)+'</p>' +
      '<dl class="pa-approval-facts">'+[
        ['Settlement impact', '₹620 ledger adjustment'],
        ['Assigned to', esc(assignedReviewer()+' · '+team)],
        ['Deadline', esc(dueLabel(c))],
        ['Evidence', evidenceLink(c)],
        ['Linked attempts', runs.map(run => link(esc(run.id), caseScopedUrl('run/'+run.id+'/trace'))).join(' <span aria-hidden="true">·</span> ') || 'No linked attempts']
      ].map(([label, value]) => '<div><dt>'+esc(label)+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'+
      '<details class="pa-approval-checks"><summary>'+checks.filter(([, complete]) => complete).length+' of '+checks.length+' packet checks passed</summary><ul>'+checks.map(([check, complete]) =>
        '<li>'+icon(complete ? 'CircleCheck' : 'CircleAlert')+esc(check)+(complete ? '' : ' · needs evidence')+'</li>').join('')+'</ul></details></div>';
  }

  function reasonInput(value = '') {
    return '<label class="pa-approval-field" for="settlement-reason"><span>Decision reason</span><textarea id="settlement-reason" ' +
      'aria-describedby="settlement-reason-help settlement-review-error" minlength="10" maxlength="500" rows="3" required>'+esc(value)+'</textarea></label>'+
      '<p id="settlement-reason-help" class="pa-approval-hint">Enter at least 10 characters. The reason appears in the case and audit trail.</p>'+
      '<p id="settlement-review-error" class="pa-approval-error" role="alert"></p>';
  }

  function inputError(message, input) {
    get('settlement-review-error').textContent = message;
    input?.setAttribute('aria-invalid', 'true');
    input?.focus();
  }

  function presentDialog(title, content) {
    showDialog(title, content);
    const heading=get('dialog-title');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  }

  function open(c, reason) {
    if (!owns(c?.id)) return false;
    confirmationDraft = null;
    if (awaitingReceipt(c)) {
      if (eligible(c)) receiptDialog(c);
      else presentDialog('Bank receipt pending', '<p>'+esc(assignedReviewer())+' will record the bank receipt once the adjustment has posted.</p>');
      return true;
    }
    if (!pending(c)) {
      toast('No pending decision for '+c.id);
      return true;
    }
    const request = c.approvalRequestedAt ? '<p role="status" class="pa-approval-hint">Approval requested from '+esc(assignedReviewer())+'.</p>' :
      btn('Request approval', 'settlement-request', c.id, 'primary');
    const decisions = '<form data-settlement-review="'+esc(c.id)+'" novalidate>'+reasonInput(reason)+
      '<div class="actions page-section"><button class="btn primary" name="decision" value="approve">Approve outcome</button>'+
      '<button class="btn secondary" name="decision" value="return">Return for review</button></div></form>';
    const readOnly = '<div class="pa-approval-notice"><strong>Approval required from '+esc(assignedReviewer())+'</strong><p>'+esc(team)+' owns this decision.</p></div>'+
      '<div class="actions page-section">'+request+'</div>';
    presentDialog('Review settlement decision', renderPacket(c)+(eligible(c) ? decisions : readOnly));
    return true;
  }

  function eventEntry(action, c, detail, reason, at = Date.now()) {
    const who = actor();
    return {action, target:c.id, detail, reason, actor:who.name, role:who.role, at:new Date(at).toISOString()};
  }

  function save(c, update, event) {
    const previous = state.overrides[c.id];
    state.overrides[c.id] = update;
    state.audit.unshift(event);
    try {
      const stored = localStorage.getItem(stateKey);
      const recorded = stored && JSON.parse(stored);
      // Check persisted case state within this app's browser storage before changing a decision.
      const seen = recorded?.overrides?.[c.id];
      if ((seen?.settlementDecision?.changedAt ?? null) !== (previous?.settlementDecision?.changedAt ?? null) ||
          (seen?.approvalRequestedAt ?? null) !== (previous?.approvalRequestedAt ?? null) ||
          (seen?.decision ?? null) !== (previous?.decision ?? null)) {
        throw new Error('Case updated outside this tab');
      }
      persist();
      const saved = JSON.parse(localStorage.getItem(stateKey)||'{}').audit?.some(entry =>
        entry.target===event.target&&entry.action===event.action&&entry.at===event.at&&entry.actor===event.actor);
      if (!saved) throw new Error('Case update was not saved');
      return true;
    } catch (error) {
      if (previous) state.overrides[c.id] = previous;
      else delete state.overrides[c.id];
      state.audit.shift();
      toast(error.message==='Case updated outside this tab' ? 'This case changed in another tab. Reload to review the latest decision.' : 'Could not save '+c.id+'. Check browser storage and retry.');
      return false;
    }
  }

  function returnToCase(c) {
    get('detail-dialog').close();
    go(approvalPath(c));
  }

  function showUndo(c, expiresAt) {
    toast('Outcome approved for '+c.id);
    clearTimeout(toast.timer);
    const banner = get('toast');
    banner.insertAdjacentHTML('beforeend', btn('Undo', 'settlement-undo', c.id, 'pa-approval-undo'));
    toast.timer = setTimeout(() => { banner.textContent = ''; }, Math.max(0, expiresAt-Date.now()));
  }

  function submitReview(form, decision) {
    const c = caseById(form.dataset.settlementReview);
    if (!eligible(c)||!pending(c)||!['approve','return'].includes(decision)) {
      toast('This case is no longer available for your decision.');
      return;
    }
    const input = get('settlement-reason'), reason = input.value.trim();
    if (reason.length < 10 || reason.length > 500) {
      inputError('Enter a reason of 10 to 500 characters.', input);
      return;
    }
    if (decision === 'approve') {
      if (!evidenceChecks(c, relatedRuns(c)).every(([, passed]) => passed)) {
        inputError('The packet is missing required evidence.', input);
        return;
      }
      confirmationDraft = {id:c.id, reason, runIds:relatedRuns(c).map(run=>run.id).join('|'), reviewer:actor().name};
      presentDialog('Confirm settlement approval', '<div class="pa-approval-confirm"><strong>'+rupee(amount)+'</strong><p>'+esc(requestedOutcome)+'</p>'+
        '<p>The case will wait for a bank receipt before it is concluded.</p></div>'+kv([['Decision reason', esc(reason)]])+
        '<div class="actions page-section">'+btn('Confirm approval', 'settlement-confirm', c.id, 'primary')+
        btn('Back', 'settlement-back', c.id)+'</div>');
      return;
    }
    const at = Date.now(), who = actor();
    const update = {...state.overrides[c.id], status:'Open', resolvedAt:null, verifiedOutcome:false,
      decision:'Returned', reviewer:who.name, decisionReason:reason, receipt:null,
      settlementDecision:{stage:'returned', changedAt:at, reviewer:who.name, role:who.role, reason}};
    if (!save(c, update, eventEntry('Case returned for review', c, 'Returned to '+team+'.', reason, at))) return;
    returnToCase(c);
    toast('Case '+c.id+' returned for review');
  }

  function confirm(c) {
    const draft = confirmationDraft;
    if (!get('detail-dialog').open||!get('detail-dialog').querySelector('[data-act="settlement-confirm"]')||
        !eligible(c)||!pending(c)||draft?.id!==c.id||draft.reviewer!==actor().name||
        relatedRuns(c).map(run=>run.id).join('|')!==draft.runIds||!evidenceChecks(c, relatedRuns(c)).every(([, passed]) => passed)) {
      toast('Reopen the decision packet to confirm the current evidence.');
      return;
    }
    const at = Date.now(), undoUntil = at + 10000, who = actor();
    const update = {...state.overrides[c.id], status:'Open', resolvedAt:null, verifiedOutcome:false,
      decision:'Approved for execution', reviewer:who.name, decisionReason:draft.reason, receipt:null,
      settlementDecision:{stage:'awaiting-receipt', changedAt:at, undoUntil, reviewer:who.name, role:who.role,
        reason:draft.reason, previous:state.overrides[c.id]||null}};
    if (!save(c, update, eventEntry('Outcome approved', c, '₹620 adjustment awaiting a bank receipt.', draft.reason, at))) return;
    confirmationDraft = null;
    returnToCase(c);
    showUndo(c, undoUntil);
  }

  function undo(c) {
    const decision = c?.settlementDecision;
    if (!eligible(c)||!awaitingReceipt(c)||decision.reviewer!==actor().name||Date.now()>=decision.undoUntil) {
      toast('The approval can no longer be withdrawn with Undo.');
      return;
    }
    const at = Date.now();
    const update = {...decision.previous, settlementDecision:{stage:'withdrawn',changedAt:at}};
    if (!save(c, update, eventEntry('Approval withdrawn', c, 'Returned to the approval queue before a bank receipt.', 'Reviewer withdrew approval during the undo window.', at))) return;
    render();
    toast('Approval withdrawn for '+c.id);
  }

  function requestApproval(c) {
    if (!owns(c?.id)||!pending(c)||eligible(c)||c.approvalRequestedAt) return;
    const at = Date.now(), reason = 'Requested a decision from the assigned settlement reviewer.';
    if (!save(c, {...state.overrides[c.id], approvalRequestedAt:at}, eventEntry('Approval requested', c, 'Assigned reviewer '+assignedReviewer()+'.', reason, at))) return;
    open(caseById(c.id));
    toast('Approval requested from '+assignedReviewer());
  }

  function receiptDialog(c) {
    if (!eligible(c)||!awaitingReceipt(c)) return;
    presentDialog('Record bank receipt', '<div class="pa-approval-confirm"><strong>'+rupee(amount)+'</strong><p>Approved adjustment for '+esc(c.id)+'.</p>'+
      '<p>Enter the reference from the posted bank record. Recording it concludes the case.</p></div>'+
      '<form data-settlement-receipt="'+esc(c.id)+'" novalidate><label class="pa-approval-field" for="settlement-receipt"><span>Bank receipt reference</span>'+
      '<input id="settlement-receipt" name="reference" maxlength="64" placeholder="e.g. SETT-1042-01" aria-describedby="settlement-review-error" required></label>'+
      '<p id="settlement-review-error" class="pa-approval-error" role="alert"></p><div class="actions page-section"><button class="btn primary">Record receipt</button></div></form>');
  }

  function recordReceipt(form) {
    const c = caseById(form.dataset.settlementReceipt);
    if (!eligible(c)||!awaitingReceipt(c)) {
      toast('A current settlement approval is required.');
      return;
    }
    const input = get('settlement-receipt'), reference = input.value.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9/.\-_]{3,63}$/.test(reference)) {
      inputError('Enter a bank reference of 4 to 64 characters using letters, numbers, or reference separators.', input);
      return;
    }
    const at = Date.now(), who = actor();
    const {previous, undoUntil, ...decision} = c.settlementDecision;
    const update = {...state.overrides[c.id], status:'Resolved', resolvedAt:at, verifiedOutcome:true,
      decision:'Approved', originalSummary:c.originalSummary||c.summary, summary:'The bank receipt confirms the ₹620 settlement adjustment.', receipt:reference,
      settlementDecision:{...decision, stage:'closed', changedAt:at, receipt:reference, recordedBy:who.name}};
    if (!save(c, update, eventEntry('Bank receipt recorded', c, 'Receipt '+reference+'. Case concluded.', 'Recorded the posted bank reference.', at))) return;
    returnToCase(c);
    toast('Receipt recorded for '+c.id);
  }

  function reopen(c) {
    if (!eligible(c)||!returned(c))return;
    const at=Date.now(), reason='Reopened the settlement decision after follow-up.';
    const update={...state.overrides[c.id], status:'Needs review', decision:null, decisionReason:null, reviewer:null,
      settlementDecision:{stage:'reopened',changedAt:at}};
    if (!save(c, update, eventEntry('Case sent for review', c, 'Assigned reviewer '+assignedReviewer()+'.', reason, at)))return;
    render();
    toast('Case '+c.id+' sent for review');
  }

  function nextAction(c) {
    if (pending(c)) return btn('Review decision', 'review-case', c.id, 'primary');
    if (awaitingReceipt(c)) return eligible(c) ? btn('Record bank receipt', 'settlement-open-receipt', c.id, 'primary') : '';
    if (returned(c) && eligible(c)) return btn('Send for review', 'settlement-reopen', c.id, 'primary');
    return '';
  }

  function status(c) {
    return awaitingReceipt(c) ? badge('Awaiting bank receipt', 'warn') : badge(c.status);
  }

  function renderPage(c) {
    const details = c.decision ? kv([
      ['Recorded decision', badge(c.decision,c.decision==='Rejected'?'bad':c.decision==='Returned'?'warn':'good')],
      ['Recorded by', esc(c.reviewer||'Bank reviewer')],
      ...(c.decisionReason ? [['Decision reason', esc(c.decisionReason)]] : []),
      ...(c.receipt ? [['Bank receipt', esc(c.receipt)]] : [])
    ]) : empty('A bank decision has not been recorded.');
    const note = awaitingReceipt(c) ? 'The approval is recorded. Settlement Operations can attach the receipt after the bank posts the adjustment.' :
      c.decision==='Rejected'?'The decision closed this case.':c.status==='Resolved'?'The bank receipt is linked to the approved outcome.': 'The decision and its reason appear here after review.';
    return '<div class="ops-split pa-approval-page">'+section('Decision packet',renderPacket(c)+
      '<div class="actions page-section">'+nextAction(c)+'</div>')+
      section('Decision and receipt',details,note,link('View activity',caseScopedUrl('case/'+c.id+'/history')))+'</div>';
  }

  const actions = {
    'settlement-request': requestApproval,
    'settlement-confirm': confirm,
    'settlement-back': c => {
      const reason = confirmationDraft?.id === c?.id ? confirmationDraft.reason : '';
      confirmationDraft = null;
      open(c, reason);
    },
    'settlement-undo': undo,
    'settlement-open-receipt': receiptDialog,
    'settlement-reopen': reopen
  };

  window.settlementReview = {
    owns, open, eligible, renderPage, nextAction, status,
    dispatch(action, id) {
      if (!Object.hasOwn(actions, action) || !owns(id)) return false;
      actions[action](caseById(id));
      return true;
    },
    submit(event) {
      const form = event.target;
      if (!form.matches('[data-settlement-review],[data-settlement-receipt]')) return false;
      event.preventDefault();
      if (form.matches('[data-settlement-review]')) submitReview(form, event.submitter?.value);
      else recordReceipt(form);
      return true;
    }
  };
})();
