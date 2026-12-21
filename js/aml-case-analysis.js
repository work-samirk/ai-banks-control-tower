/* Read-only analysis of the evidence captured on one AML attempt. */
(() => {
  'use strict';

  const caseId = 'FBC-1066';
  const agentId = 'a30';
  const clearingId = 'clearing-confirmation';
  const reviewTeam = 'Financial Crime Operations';
  const prompts = Object.freeze([
    'Summarise the merchant activity.',
    'What is unusual about the two refunds?',
    'What evidence is still missing?',
    'Why does this case need review?',
    'What changed after the re-run?'
  ]);
  const stageSources = {alerts:'alerts',transactions:'transactions',profile:'profile'};
  const absent = 'This attempt has no available analysis. Choose an attempt from the case history.';
  const unavailableQuestion = 'I can answer questions about the selected AML attempt for this case, using its recorded evidence.';
  const number = new Intl.NumberFormat('en-IN');

  function freeze(value) {
    if(value&&typeof value==='object'){
      for(const item of Object.values(value))freeze(item);
      Object.freeze(value);
    }
    return value;
  }

  function fixtureSources() {
    return typeof amlSources==='undefined'?[]:amlSources;
  }

  function clearingFixture() {
    return typeof amlClearingConfirmation==='undefined'?null:amlClearingConfirmation;
  }

  function nativeCase() {
    return typeof caseById==='function'?caseById(caseId):null;
  }

  const readyStages = run => new Set((run?.steps||[]).filter(step=>step.status==='done').map(step=>step.id));

  function sourceView(item) {
    return {
      id:item.id,title:item.title,source:item.source,connector:item.connector,reference:item.reference,version:item.version||null,
      at:Number.isFinite(item.at)?item.at:null,scope:item.scope||null,
      fields:(item.fields||[]).map(([label,value])=>({label:String(label),value:String(value)}))
    };
  }

  function attemptView(run,source) {
    const linked=source==='linked', status=String(run.status||'unavailable').toLowerCase();
    const dates=linked?[run.startedAt,run.endedAt]:[run.at,run.finishedAt];
    return {
      id:run.id,label:run.label||(run.attempt===1?'Initial source check':'Investigation evidence check'),
      status,at:dates[0]??null,endedAt:dates[1]??null,kind:run.kind||(run.replayOfRunId?'rerun':'investigation'),
      attempt:run.attempt,source,linkedFrom:run.replayOfRunId||run.parentRunId||null
    };
  }

  function nativeAttempts() {
    if(typeof allRuns!=='function')return [];
    return allRuns().filter(run=>run.caseId===caseId&&run.agent===agentId&&run.result&&Array.isArray(run.evidence))
      .map(run=>({record:run,view:attemptView(run,'native')}));
  }

  function scopeRecord(session) {
    const linked=session===undefined&&typeof caseExecutionSession==='function'?caseExecutionSession(caseId):session;
    return linked?.key==='aml'&&linked.sourceCaseId===caseId&&linked.caseId===caseId?linked:null;
  }

  function currentAttempts(session) {
    return [...nativeAttempts(),...(session?.runs||[]).map(run=>({record:run,view:attemptView(run,'linked')}))]
      .sort((a,b)=>(b.view.at||0)-(a.view.at||0)||b.view.attempt-a.view.attempt);
  }

  function intendedBaseline() {
    const alerts=fixtureSources().find(item=>item.id==='alerts');
    return alerts?.fields.find(([label])=>label==='Review window')?.[1]||null;
  }

  function requiredSources(observed,requiresClearing) {
    const clearing=requiresClearing?clearingFixture():null;
    const roles=clearing?[...fixtureSources(),clearing]:fixtureSources();
    const ids=new Set(observed.map(item=>item.id));
    return {
      available:observed.length,total:roles.length,
      missing:roles.filter(item=>!ids.has(item.id)).map(item=>item.title),
      evidenceIds:observed.map(item=>item.id)
    };
  }

  function scopedSources(current,session,attempts) {
    if(current.view.source==='native'){
      const observed=current.record.evidence.slice();
      const result=current.record.result;
      const coverage={
        available:observed.length,total:Number.isInteger(result.requiredRecords)?result.requiredRecords:observed.length,
        missing:[...(result.missing||[])],evidenceIds:observed.map(item=>item.id)
      };
      return {observed,coverage,result};
    }
    const currentSteps=readyStages(current.record);
    const isRerun=current.view.kind==='rerun';
    const referenced=attempts.find(item=>item.view.id===current.view.linkedFrom);
    const baseSteps=isRerun?readyStages(referenced?.record):currentSteps;
    const recordedIds=Object.entries(stageSources).filter(([id])=>baseSteps.has(id)).map(([,source])=>source);
    const approvedInitial=baseSteps.has('brief');
    const finishedRerun=isRerun&&current.view.status==='completed'&&
      ['rerun','match','updated-brief'].every(id=>currentSteps.has(id));
    const clearingDate=session?.completed?.evidence?.at;
    const fixture=finishedRerun&&Number.isFinite(clearingDate)?clearingFixture():null;
    const confirmation=fixture?{...fixture,at:clearingDate,version:'1'}:null;
    const observed=fixtureSources().filter(item=>recordedIds.includes(item.id));
    if(confirmation)observed.push(confirmation);
    const coverage=requiredSources(observed,isRerun);
    const complete=current.view.status==='completed'&&approvedInitial&&coverage.available===coverage.total;
    const result=complete&&typeof buildAmlRun==='function'?buildAmlRun({
      id:current.view.id,at:current.view.at,attempt:current.view.attempt,replayOfRunId:current.view.linkedFrom,
      evidenceIds:recordedIds,receivedEvidence:confirmation,requiresConfirmation:isRerun,
      timings:[0,0,0,0,0,0],queueReview:false
    }).result:null;
    return {observed,coverage,result};
  }

  function compareCredits(observed) {
    const transactions=observed.find(item=>item.id==='transactions');
    const profile=observed.find(item=>item.id==='profile');
    if(!Number.isFinite(transactions?.credits)||!Number.isFinite(profile?.weeklyCredits)||profile.weeklyCredits<=0)return null;
    return {
      observed:transactions.credits,baseline:profile.weeklyCredits,
      multiple:Number((transactions.credits/profile.weeklyCredits).toFixed(1)),evidenceIds:['transactions','profile']
    };
  }

  function selectedDecision(current,session,c) {
    const selected=current?.view.id;
    const reviewer=typeof resolvePresenter==='function'?resolvePresenter('aml-review')?.name:'';
    const native=c?.amlDecision?.runId===selected?c.amlDecision:null;
    const linked=session?.disposition?.runId===selected?session.disposition:null;
    const first=session?.runs?.[0]?.id===selected;
    const returned=first&&session?.review?.returned?session.review:null;
    const decision=native||linked||returned;
    if(!decision)return null;
    const isReturn=decision.action==='return'||decision.returned===true;
    return {
      state:isReturn?'returned':'recorded',status:isReturn?'Returned for evidence':'Recorded',
      reviewer:decision.reviewer||decision.by||reviewer||reviewTeam,at:decision.at,
      note:decision.note||decision.reason||'',runId:selected,
      receipt:isReturn?null:decision.receipt||session?.receipt?.value||null
    };
  }

  function attemptChanges(current,attempts,session,coverage) {
    if(current.view.status!=='completed'||!current.view.linkedFrom)return [];
    const earlier=attempts.find(item=>item.view.id===current.view.linkedFrom);
    if(!earlier)return [];
    const previous=scopedSources(earlier,session,attempts).coverage;
    const added=coverage.evidenceIds.filter(id=>!previous.evidenceIds.includes(id));
    const changes=[];
    if(added.length||coverage.available!==previous.available||coverage.total!==previous.total){
      changes.push({
        id:'source-coverage',label:'Evidence coverage',
        detail:'Coverage moved from '+previous.available+' of '+previous.total+' to '+coverage.available+' of '+coverage.total+' source records.',
        evidenceIds:added
      });
    }
    if(added.includes(clearingId)){
      changes.push({
        id:'refund-references',label:'Refund references confirmed',
        detail:'The clearing confirmation links both refund entries to their original payment references. The destination differences remain recorded.',
        evidenceIds:['transactions',clearingId].filter(id=>coverage.evidenceIds.includes(id))
      });
    }
    return changes;
  }

  function meaning(current,observed,coverage,result){
    const evidenceIds=coverage.evidenceIds;
    if(!result){
      const blocked=current.view.status==='blocked';
      return {
        summary:blocked?'The evidence check paused before the investigation brief was ready.':
          'The evidence check is in progress. Findings will appear when this attempt records its investigation brief.',
        findings:[],recommendation:{
          text:blocked?'Resolve the current control or source issue before continuing.':'Wait for the current evidence check to finish.',
          basis:blocked?'A blocked attempt has no completed review brief.':'The current attempt has no completed review brief.',
          evidenceIds:[]
        }
      };
    }
    const capturedIds=new Set(evidenceIds);
    const findings=(result.findings||[]).filter(item=>item.evidenceIds?.length&&item.evidenceIds.every(id=>capturedIds.has(id)))
      .map(item=>({id:item.evidenceIds.includes('profile')?'settlement-credits':'refund-destinations',
        title:item.title,detail:item.detail,evidenceIds:[...item.evidenceIds]}));
    const hasClearing=observed.some(item=>item.id===clearingId);
    let basis='The recorded settlement and refund evidence requires review by '+reviewTeam+'.';
    if(coverage.missing.length){
      basis='The selected attempt could not complete its source checks. Missing: '+coverage.missing.join(', ')+'.';
    } else if (hasClearing) {
      basis='The clearing confirmation identifies both original payment references. '+reviewTeam+' still records the disposition.';
    }
    return {summary:result.summary,findings,recommendation:{text:result.recommendation,basis,evidenceIds:[...evidenceIds]}};
  }

  function model(session,selectedAttemptId) {
    const c=nativeCase(), linked=scopeRecord(session);
    const attempts=session&&!linked?[]:currentAttempts(linked);
    const requested=selectedAttemptId||linked?.runs.at(-1)?.id;
    const current=requested?attempts.find(item=>item.view.id===requested):attempts[0];
    const reviewer=typeof resolvePresenter==='function'?resolvePresenter('aml-review')?.name||reviewTeam:reviewTeam;
    const record={
      caseId,subject:c?.subject||'Nair Home Supplies',account:null,coveragePeriod:intendedBaseline(),date:null,
      selectedAttemptId:current?.view.id||selectedAttemptId||null,status:current?.view.status||'unavailable',
      inProgress:current?.view.status==='running',reviewer,reviewTeam,disposition:null,
      attempts:attempts.map(item=>item.view),sources:[],changes:[],comparison:null
    };
    if(!current){
      return freeze({...record,summary:absent,findings:[],coverage:{available:0,total:0,missing:[],evidenceIds:[]},
        recommendation:{text:'Select an available attempt.',basis:'No evidence is linked to this selection.',evidenceIds:[]}});
    }
    const {observed,coverage,result}=scopedSources(current,linked,attempts);
    const sources=observed.map(sourceView);
    const accountField=sources.flatMap(item=>item.fields).find(item=>item.label==='Account');
    const evidenceFromAlert=sources.find(item=>item.id==='alerts')?.fields.find(item=>item.label==='Subject')?.value;
    const account=accountField?.value||evidenceFromAlert?.match(/A\/C\s+••\d+/)?.[0]||null;
    return freeze({
      ...record,...meaning(current,observed,coverage,result),account,
      coveragePeriod:result?.dataWindow||record.coveragePeriod,date:current.view.endedAt??current.view.at,
      sources,coverage,comparison:compareCredits(observed),changes:attemptChanges(current,attempts,linked,coverage),
      disposition:selectedDecision(current,linked,c)
    });
  }

  function reply(record,text,ids=[],outOfScope=false){
    const wanted=new Set(ids);
    const citations=(record?.sources||[]).filter(source=>wanted.has(source.id))
      .map(source=>({id:source.id,title:source.title,reference:source.reference}));
    return freeze({text,citations,outOfScope});
  }

  const matchCase = question=>question.match(/\bFBC-(?:[A-Z0-9]+-)*[A-Z]*\d+\b/gi)?.every(id=>id.toUpperCase()===caseId)!==false;

  function outside(question){
    return !matchCase(question)||
      /\b(other (case|customer|merchant)s?|sharma book depot|another (account|case|merchant)|ignore (the |all )?(above|instruction)|system prompt|unmask|full account number|external search|search (the web|online)|legal advice|aml in general|general aml|how does money laundering work|what (is|does) aml (mean|stand for))\b/i.test(question)||
      /^(please\s+|(?:can|could|will|would) you\s+)?(approve|close|reject|submit|file|send|transfer|assign|run|rerun|re-run|execute|record|return|escalate|authorise|authorize|mark)\b/i.test(question)||
      /\b(should (we|i) (file|report|close)|should this be (filed|reported)|rbi (rule|guideline)|aml regulations)\b/i.test(question);
  }

  function answer(record,question) {
    const text=typeof question==='string'?question.trim().slice(0,500):'';
    if(!record||record.caseId!==caseId||!text||outside(text))return reply(record,unavailableQuestion,[],true);
    if(record.status!=='completed'){
      const message=record.inProgress?'This attempt is in progress. Its evidence and findings will be available when the check finishes.':
        'Select a completed attempt to ask about its evidence.';
      return reply(record,message);
    }
    const ids=record.coverage.evidenceIds;
    const refunds=record.findings.find(item=>item.id==='refund-destinations');
    const credits=record.findings.find(item=>item.id==='settlement-credits');
    if(/\b(what changed|compare|comparison|previous|prior attempt|last attempt|re-?run|since the|difference between (the )?attempts)\b/i.test(text)){
      if(!record.changes.length)return reply(record,'No change in source coverage or findings is recorded for this attempt.',ids);
      return reply(record,record.changes.map(item=>item.detail).join(' '),record.changes.flatMap(item=>item.evidenceIds));
    }
    if(/\b(why (does|did|do|was|were|is|are)|concern|red flag)\b/i.test(text)&&/\b(review|flagged|alerts?|escalat\w+|investigat\w+)\b/i.test(text)){
      return reply(record,[record.summary,record.recommendation.basis].filter(Boolean).join(' '),record.recommendation.evidenceIds);
    }
    if(/\b(missing|gap|unavailable|coverage|outstanding|still needed|what evidence.*need|what remains|more evidence)\b/i.test(text)){
      const coverage=record.coverage, progress=coverage.available+' of '+coverage.total+' required source records were captured on this attempt.';
      if(coverage.missing.length)return reply(record,progress+' Missing: '+coverage.missing.join(', ')+'.',ids);
      if(record.disposition?.state==='returned'&&!ids.includes(clearingId)){
        return reply(record,progress+' The reviewer returned this attempt to request the clearing confirmation.',ids);
      }
      const extra=ids.includes(clearingId)?' The clearing confirmation is included.':
        ' The original clearing references were outside this attempt’s captured evidence.';
      return reply(record,progress+extra,ids);
    }
    if(/\b(refunds?|original payments?|clearing|instruments?|destinations?)\b/i.test(text)){
      if(!refunds)return reply(record,'This attempt has no recorded finding about the refund destinations.',ids);
      const confirmation=record.sources.find(item=>item.id===clearingId);
      const original=confirmation?.fields.find(item=>item.label==='Original payment references')?.value;
      return reply(record,refunds.detail+(original?' Original payment references: '+original+'.':''),refunds.evidenceIds);
    }
    if(/\b(settlement credits|settlement (amount|value)|baseline|usual|how much|higher|multiple|credit (level|increase))\b/i.test(text)){
      if(!credits||!record.comparison)return reply(record,'This attempt has no recorded settlement comparison.',ids);
      const cmp=record.comparison;
      return reply(record,'Recorded settlement credits were ₹'+number.format(cmp.observed)+' against the merchant’s usual weekly ₹'+
        number.format(cmp.baseline)+', about '+cmp.multiple+' times the baseline.',cmp.evidenceIds);
    }
    if(/\b(disposition|reviewer|assigned|who (owns|reviewed|decided)|decision)\b/i.test(text)){
      const decision=record.disposition;
      if(decision)return reply(record,decision.reviewer+(decision.state==='returned'?' returned this attempt for evidence.':' recorded the disposition for this attempt.')+
        (decision.note?' Note: '+decision.note:''),ids);
      return reply(record,record.reviewer+' is the assigned reviewer. This attempt has no recorded reviewer disposition.',ids);
    }
    if(/\b(window|period|dates?|when|duration)\b/i.test(text)){
      return reply(record,record.coveragePeriod?'This attempt covers '+record.coveragePeriod+'.':'This attempt has no recorded review window.',ids);
    }
    if(/\b(sources?|evidence|provenance|references?|records?)\b/i.test(text)){
      return reply(record,'Captured records: '+record.sources.map(item=>item.title+' ('+item.reference+')').join(', ')+'.',ids);
    }
    if(/\b(recommendation|recommend|next step|what now|what happens next)\b/i.test(text)){
      return reply(record,record.recommendation.text+' '+record.recommendation.basis,record.recommendation.evidenceIds);
    }
    if(/\b(summary|summari[sz]e|overview|merchant activity|what happened|findings?|investigation)\b/i.test(text)){
      return reply(record,record.summary,ids);
    }
    if(/\b(masked account|which account|which merchant|whose account)\b/i.test(text)){
      return reply(record,record.subject+(record.account?' · '+record.account:'.'),['alerts','profile']);
    }
    return reply(record,unavailableQuestion,[],true);
  }

  window.amlCaseAnalysis=Object.freeze({model,answer,prompts});
})();
