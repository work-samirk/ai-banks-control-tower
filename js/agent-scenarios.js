/* Browser-local scenarios. Cases, runs and receipts stay separate from the bank records. */
(() => {
  'use strict';

  const storageKey = 'federal-professional-agent-scenarios-v1';
  const stepDelay = 680;
  const indiaOffset = 330 * 60_000;
  const day = 86_400_000;
  const role = () => state.presenterId || state.role;
  const person = () => presenterPerson().name;
  const date = timestamp => new Date(timestamp + indiaOffset).toISOString().slice(0, 10);
  const displayDate = timestamp => new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'
  }).format(timestamp);
  const facts = values => Object.entries(values).map(([label,value]) => ({label,value:String(value)}));
  const stage = (id,label,sourceId,source,detail,input={},output={},options={}) =>
    ({id,label,sourceId,source,detail,input:facts(input),output:facts(output),...options});

  const definitions = Object.freeze([
    Object.freeze({key:'settlement',caseId:'FBC-1042',agentId:'a20',title:'Reconcile a merchant settlement',subject:'Sharma Book Depot, Kochi',
      description:'Trace a ₹620 variance, obtain Settlement Operations approval and confirm the separate posting receipt.',
      reviewer:'Arjun Menon',reviewerId:'Operations reviewer',reviewerTeam:'Settlement Operations',
      sourceIds:Object.freeze(['c13','c11'])}),
    Object.freeze({key:'aml',caseId:'FBC-1066',agentId:'a30',title:'Review a merchant activity alert',subject:'Nair Home Supplies',
      description:'Review related activity, request clearing evidence if needed, and record a Financial Crime Operations disposition.',
      reviewer:'Faisal Rahman',reviewerId:'aml-review',reviewerTeam:'Financial Crime Operations',
      sourceIds:Object.freeze(['c22','c12','c02'])}),
    Object.freeze({key:'training',caseId:'FBC-2490',agentId:'a48',title:'Verify a staff certification',subject:'Staff member · employee ending 2418',
      description:'Verify a valid course certificate, check the daily action limit and close the case after the learning system acknowledges it.',
      reviewer:null,reviewerId:null,reviewerTeam:'People Operations',sourceIds:Object.freeze(['c29','c10','c09'])})
  ]);
  const byKey = new Map(definitions.map(item => [item.key,item]));

  const workflows = {
    settlement:[
      stage('intake','Open reconciliation case',null,'Settlement Operations',
        'Registered the unmatched settlement as a new case.',
        {'Originating batch':'SET-RB-1842'},{'Merchant account':'Merchant ending 8421'}),
      stage('acquiring','Read acquiring settlement','c13','Merchant acquiring processor',
        'The acquiring file records a ₹620 partial refund and a net settlement of ₹48,760.',
        {'Settlement batch':'SET-RB-1842'},{'Partial refund':'RF-••792 · ₹620','Settlement total':'₹48,760'}),
      stage('ledger','Read ledger posting','c11','Bank general ledger',
        'The ledger shows ₹49,380 posted. The partial refund is missing from that entry.',
        {'Ledger batch':'GL-SET-1842','Ledger account':'Account ending 0192'},
        {'Posting total':'₹49,380','Refund line':'Absent'}),
      stage('reconcile','Match the difference','c11','Bank general ledger',
        'The same refund explains the ₹620 variance. Duplicate check passed and the adjustment is ready for review.',
        {'Ledger posting':'₹49,380','Acquiring total':'₹48,760'},
        {'Variance':'₹620','Proposed adjustment':'Reduce the recorded settlement by ₹620'}),
      stage('review','Review the adjustment',null,'Settlement Operations',
        'The proposed ₹620 adjustment requires Arjun Menon’s approval before posting.',{}, {},{manual:'review'}),
      stage('posting','Post approved adjustment','c11','Bank general ledger',
        'The scenario ledger accepted the ₹620 adjustment against the original posting.',
        {'Original posting':'GL-SET-1842','Approved amount':'₹620'},{'Adjusted settlement total':'₹48,760'},{guard:'settlement'}),
      stage('receipt','Verify the posting receipt','c11','Bank general ledger',
        'The posting receipt confirms ₹48,760 after the adjustment.',{}, {},{receipt:'posting',guard:'settlement'}),
      stage('close','Close reconciliation case',null,'Settlement Operations',
        'The case closed after the posting receipt was verified.')
    ],
    aml:[
      stage('intake','Open alert review','c22','Financial Crime Monitoring',
        'Grouped the alerts under a new Financial Crime Operations case.',
        {'Monitoring alert':'FCM-261216-1847'},{'Account':'A/C ••3814'}),
      stage('alerts','Read grouped alerts','c22','Financial Crime Monitoring',
        'The alerts cover increased settlement credits and refund destination differences.',
        {'Review window':'7 to 13 December 2026'},
        {'Alert signals':'Elevated settlement credits and refund destination mismatch'}),
      stage('transactions','Check settlement and refund activity','c12','Settlement and refund ledger',
        'The extract shows ₹4,28,000 in settlement credits and two refunds on different instruments.',
        {'Settlement extract':'STL-3814-1213'},{'Settlement credits':'₹4,28,000 across 18 settlements',
          'Refunds to verify':'2 of 11 refunds used a different instrument'}),
      stage('profile','Read the merchant profile','c02','Customer and account records',
        'The merchant profile identifies usual weekly credits of ₹1,61,000.',
        {'Merchant':'MER ••2840','Account':'A/C ••3814'},{'Usual weekly credits':'₹1,61,000'}),
      stage('brief','Prepare review brief','c22','Financial Crime Monitoring',
        'Matched activity to the merchant. Documented the two refund records for reviewer review.',
        {'Evidence checked':'Alerts, settlement activity and merchant profile'},
        {'Review focus':'Check whether both refunds link to their original payments'}),
      stage('initial-review','Review investigation brief',null,'Financial Crime Operations',
        'Faisal Rahman can record a disposition or request the clearing confirmation.',{}, {},{manual:'review'}),
      stage('evidence','Attach clearing confirmation','c12','Payments Operations',
        'The clearing confirmation supplies the two original payment references.',
        {'Account':'A/C ••3814'},{'Clearing confirmation':'CLR-3814-1213',
          'Original payment references':'PAY-••7821 and PAY-••9164'},{manual:'waiting-evidence'}),
      stage('rerun','Read the clearing confirmation','c12','Payments Operations',
        'Opened the received clearing confirmation for the same merchant account.',
        {'Clearing confirmation':'CLR-3814-1213'},{'Account checked':'A/C ••3814'},{manual:'ready-to-rerun'}),
      stage('match','Match both original payments','c12','Settlement and refund ledger',
        'Matched both refund entries to the original masked payment references.',
        {'Payment references':'PAY-••7821 and PAY-••9164'},{'Evidence result':'Both clearing references match'}),
      stage('updated-brief','Refresh the investigation brief','c22','Financial Crime Monitoring',
        'Added the clearing evidence and returned the updated brief to Financial Crime Operations.',
        {'Evidence linked':'CLR-3814-1213'},{'Updated finding':'The clearing ledger links both refunds to their original payments'}),
      stage('final-review','Review updated brief',null,'Financial Crime Operations',
        'Faisal Rahman can record a disposition using the updated evidence.',{}, {},{manual:'review'}),
      stage('close','Record case closure','c22','Financial crime case system',
        'Recorded the selected review disposition in the scenario case.',{}, {},{receipt:'disposition'})
    ],
    training:[
      stage('intake','Open certification case','c29','Human resources and learning',
        'Registered a certification verification request for the masked staff record.',
        {'Employee record':'Employee ending 2418'},{'Verification type':'Course and certificate evidence'}),
      stage('role','Verify staff role','c29','Human resources and learning',
        'The staff record confirms a mortgage sales role.',
        {'Employee record':'Employee ending 2418'},{'Bank role':'Mortgage sales'}),
      stage('policy','Check course requirement','c10','Bank policy register',
        'The training policy requires current mortgage sales conduct certification.',
        {'Bank role':'Mortgage sales'},{'Required course':'Mortgage sales conduct refresher'}),
      stage('certificate','Verify certificate','c09','Bank records',
        'The approved learning provider issued a valid certificate matching the course and staff record.',
        {'Certificate':'CERT-••1948'},{'Course':'Mortgage sales conduct refresher'},{certificate:true}),
      stage('limit','Check approved action limit',null,'Agent autonomy',
        'The agent can record one completion within its approved daily limit.',{}, {},{guard:'training'}),
      stage('completion','Record completion','c29','Human resources and learning',
        'The scenario learning system accepted the verified completion.',
        {'Certificate':'CERT-••1948'},{'Completion update':'Accepted'},{guard:'training'}),
      stage('receipt','Verify the learning receipt','c29','Human resources and learning',
        'Confirmed the learning system receipt for this course completion.',{}, {},{receipt:'learning',guard:'training'}),
      stage('close','Close certification case',null,'People Operations',
        'The verified learning receipt completed the case automatically.')
    ]
  };

  const empty = () => ({version:0,sequence:0,sessions:[]});

  function read() {
    try {
      const value=JSON.parse(localStorage.getItem(storageKey)||'null');
      return value&&Number.isSafeInteger(value.version)&&Number.isSafeInteger(value.sequence)&&Array.isArray(value.sessions)?value:empty();
    } catch {
      return empty();
    }
  }

  function write(model) {
    try {
      if(read().version!==model.version)return false;
      model.version++;
      localStorage.setItem(storageKey,JSON.stringify(model));
      return true;
    } catch {
      return false;
    }
  }

  const unableToSave = () => ({ok:false,message:'The scenario could not be saved. Try again in this browser.'});
  const fixed = (id,value) => ({label:id,value:String(value)});
  const latestRun = session => session.runs.at(-1);
  const linkedIntake = {
    settlement:{label:'Load reconciliation case',detail:'Read the unmatched settlement from the linked case.'},
    aml:{label:'Load alert review',detail:'Read the grouped alerts from the linked Financial Crime Operations case.'},
    training:{label:'Load certification case',detail:'Read the certification request from the linked staff case.'}
  };
  function stagesFor(session) {
    const stages=workflows[session.key];
    return session.sourceCaseId?[{...stages[0],...linkedIntake[session.key]},...stages.slice(1)]:stages;
  }
  const currentStage = session => stagesFor(session).find(item=>item.id===session.stageId);
  const stageIndex = session => stagesFor(session).findIndex(item=>item.id===session.stageId);
  const closed = session => session.status==='completed';

  function byId(model,id) {
    return model.sessions.find(item=>item.id===id||item.caseId===id||item.runs.some(run=>run.id===id));
  }

  function log(session,at,label,detail,actor='Agent') {
    session.timeline.push({at,label,detail,actor});
    session.updatedAt=at;
  }

  function beginRun(session,at,label,kind,steps) {
    const parent=latestRun(session), attempt=session.runs.length+1;
    session.runs.push({
      id:'RUN-SCN-'+session.reference+'-'+attempt,label,kind,attempt,status:'running',startedAt:at,endedAt:null,
      parentRunId:parent?.id||null,replayOfRunId:kind==='rerun'?parent?.id||null:null,stepIds:steps
    });
    log(session,at,'Run '+attempt+' started',label);
  }

  function endRun(session,at) {
    const run=latestRun(session);
    if(run?.status!=='running')return;
    run.status='completed';
    run.endedAt=at;
    log(session,at,'Run '+run.attempt+' completed',run.label);
  }

  function trainingAllowance(session,model,now) {
    const info=window.phase6Autonomy?.levelInfo(session.agentId);
    const cap=info?.limit?.unit==='volume'?Number(info.limit.amount):0;
    const key=date(now);
    const used=model.sessions.filter(other=>other.id!==session.id&&other.key==='training'&&other.trainingClaim?.day===key).length;
    return {cap,used,remaining:Math.max(0,cap-used),level:info?.level||0,name:info?.name||'Unavailable'};
  }

  function executionReason(session,item,model,now) {
    const controls=typeof runControlReason==='function'?runControlReason(session.agentId):null;
    if(controls)return controls;
    if(typeof deployment==='function'&&deployment(session.agentId)!=='Live')return 'Set this agent to Live before continuing.';
    if(item?.guard==='settlement'){
      if(!session.review?.approved)return 'Settlement Operations approval is required before posting.';
      const level=window.phase6Autonomy?.levelInfo(session.agentId);
      if((level?.level||0)<3)return 'The agent needs Act with approval authority before it can post the adjustment.';
      if(level.level===4&&level.limit?.unit==='INR'&&Number(level.limit.amount)<620){
        return 'The ₹620 adjustment exceeds the agent’s current approved action limit.';
      }
    }
    if(item?.guard==='training'){
      if(!session.certificate||session.certificate.expiresAt<now||!session.certificate.verified){
        return 'The staff certificate needs verification before completion can be recorded.';
      }
      if(!session.trainingClaim){
        const allowance=trainingAllowance(session,model,now);
        if(allowance.level!==4||allowance.cap<1)return 'The agent needs Act within limits and an approved daily record limit.';
        if(allowance.remaining<1)return 'The agent has used its approved daily record limit.';
      }
    }
    return null;
  }

  function block(session,now,reason) {
    session.status='blocked';
    session.caseStatus='Blocked';
    session.blockedReason=reason;
    session.nextAt=null;
    if(latestRun(session)?.status==='running')latestRun(session).status='blocked';
    log(session,now,'Run paused',reason,'Control Tower');
  }

  function move(session,id,at,{automatic=false}={}) {
    const next=stagesFor(session).find(item=>item.id===id);
    if(!next)return;
    session.stageId=id;
    if(next.manual&&!automatic){
      session.status=next.manual;
      session.caseStatus=next.manual==='review'?'Needs review':'Open';
      session.nextAt=null;
      if(next.manual==='review'){
        endRun(session,at);
        log(session,at,'Review requested','Assigned to '+byKey.get(session.key).reviewer+'.');
      }
    } else {
      session.status='running';
      session.caseStatus='Open';
      session.nextAt=at+stepDelay;
    }
  }

  function finish(session,at) {
    endRun(session,at);
    session.status='completed';
    session.caseStatus='Resolved';
    session.nextAt=null;
    session.closedAt=at;
    log(session,at,'Case resolved',session.caseId+' · '+(session.key==='training'?'Learning receipt verified.':
      session.key==='settlement'?'Posting receipt verified.':'Reviewer disposition recorded.'));
  }

  const completeStage = (session,item,at,output=item.output) => {
    session.completed[item.id]={at,output};
    log(session,at,item.label,item.detail);
  };

  function makeReceipt(session,type) {
    const prefixes={posting:'PST-PREVIEW-',disposition:'DSP-PREVIEW-',learning:'LMS-PREVIEW-'};
    return {label:type==='posting'?'Posting receipt':type==='disposition'?'Disposition receipt':'Learning receipt',
      value:prefixes[type]+session.reference};
  }

  function advance(session,model,at) {
    const item=currentStage(session), reason=executionReason(session,item,model,at);
    if(reason){block(session,at,reason);return;}
    const output=[...item.output];
    if(item.certificate){
      const expiresAt=session.createdAt+365*day;
      session.certificate={reference:'CERT-••1948',expiresAt,verified:true};
      output.push(fixed('Valid through',displayDate(expiresAt)),fixed('Verification','Course, employee and issuer match'));
    }
    if(item.id==='limit'){
      const allowance=trainingAllowance(session,model,at);
      output.push(fixed('Autonomy level',allowance.name),fixed('Daily limit',allowance.cap+' records'),
        fixed('Remaining before this completion',allowance.remaining+' records'));
    }
    if(item.id==='completion'&&session.key==='training'){
      const allowance=trainingAllowance(session,model,at);
      session.trainingClaim={day:date(at),used:allowance.used+1,cap:allowance.cap};
      output.push(fixed('Remaining after this completion',(allowance.remaining-1)+' records'));
    }
    if(item.receipt){
      session.receipt=makeReceipt(session,item.receipt);
      output.push(session.receipt);
    }
    completeStage(session,item,at,output);
    const next=stagesFor(session)[stageIndex(session)+1];
    if(next)move(session,next.id,at);
    else finish(session,at);
  }

  function actionsFor(session,model) {
    const definition=byKey.get(session.key), owns=definition.reviewerId===role();
    const reviewerNote=owns?'':'Switch to '+definition.reviewer+' in the Presenter menu.';
    const reviewerAction=(id,label,reasonRequired=true,detail=reviewerNote)=>({
      id,label,reasonRequired,danger:false,disabled:Boolean(detail),detail
    });
    if(session.status==='blocked'){
      const reason=executionReason(session,currentStage(session),model,Date.now());
      return [{id:'resume',label:'Resume run',reasonRequired:false,danger:false,disabled:Boolean(reason),detail:reason||''}];
    }
    if(session.status==='review'){
      if(session.key==='settlement')return [reviewerAction('approve','Approve adjustment')];
      return session.stageId==='initial-review'?
        [reviewerAction('return-evidence','Return for evidence'),reviewerAction('disposition','Record disposition')]:
        [reviewerAction('disposition','Record disposition')];
    }
    if(session.status==='waiting-evidence')return [reviewerAction('attach-evidence','Attach clearing confirmation',false)];
    if(session.status==='ready-to-rerun'){
      const restriction=reviewerNote||executionReason(session,currentStage(session),model,Date.now())||'';
      return [reviewerAction('rerun','Re-run with evidence',false,restriction)];
    }
    return [];
  }

  function gatesFor(session,model) {
    if(session.key==='settlement')return [
      {label:'₹620 adjustment',detail:'The acquiring file and general ledger explain the difference.',
        status:session.completed.reconcile?'passed':'pending'},
      {label:'Settlement Operations approval',detail:session.review?.approved?'Approved by '+session.review.by+'.':'Assigned to Arjun Menon.',
        status:session.review?.approved?'passed':session.stageId==='review'?'waiting':'pending'},
      {label:'Posting receipt',detail:session.receipt?.value||'A separate posting acknowledgement is required.',
        status:session.receipt?'passed':'pending'}
    ];
    if(session.key==='aml')return [
      {label:'Financial Crime Operations review',detail:session.disposition?'Recorded by '+session.disposition.by+'.':'Assigned to Faisal Rahman.',
        status:session.disposition?'passed':'waiting'},
      {label:'Clearing confirmation',detail:session.completed.evidence?'CLR-3814-1213 is attached.':
        session.review?.returned?'Waiting for the requested Payments Operations record.':'Faisal can request additional evidence.',
        status:session.completed.evidence?'passed':session.review?.returned?'waiting':'optional'}
    ];
    const allowance=trainingAllowance(session,model,Date.now());
    const value=session.trainingClaim?session.trainingClaim.cap-session.trainingClaim.used:allowance.remaining;
    return [
      {label:'Current course certificate',detail:session.certificate?'Valid through '+displayDate(session.certificate.expiresAt)+'.':
        'Verify the approved issuer, course and staff record.',status:session.certificate?'passed':'pending'},
      {label:'Daily record limit',detail:value+' records remaining.',
        status:session.completed.limit?'passed':session.status==='blocked'?'blocked':'pending'},
      {label:'Learning receipt',detail:session.receipt?.value||'The learning system must acknowledge completion.',
        status:session.receipt?'passed':'pending'}
    ];
  }

  function view(session,model) {
    if(!session)return null;
    const definition=byKey.get(session.key);
    const stages=stagesFor(session).map(item=>{
      const completed=session.completed[item.id], current=item.id===session.stageId&&!closed(session);
      return {id:item.id,label:item.label,sourceId:item.sourceId,source:item.source,detail:current&&session.blockedReason?
        session.blockedReason:item.detail,status:completed?'done':session.skipped.includes(item.id)?'skipped':
        current?session.status==='blocked'?'blocked':'current':'pending',input:item.input,
        output:completed?.output||[],at:completed?.at||null};
    });
    const outputs=stages.filter(item=>item.status==='done').flatMap(item=>item.output);
    return {...definition,...session,owner:definition.reviewerTeam,
      stages,outputs,actions:actionsFor(session,model),gates:gatesFor(session,model),
      runs:session.runs.map(run=>({...run,currentStepId:run.stepIds.includes(session.stageId)?session.stageId:null,
        steps:stages.filter(item=>run.stepIds.includes(item.id))}))};
  }

  function get(id) {
    const model=read();
    return view(byId(model,id),model);
  }

  function list() {
    const model=read();
    return model.sessions.slice().reverse().map(session=>view(session,model));
  }

  function casePath(session) {
    const record=typeof session==='string'?get(session):session;
    if(!record)return 'cases/all';
    return record.sourceCaseId?'case/'+encodeURIComponent(record.sourceCaseId):'cases/scenario/'+encodeURIComponent(record.id);
  }

  function runPath(session,attemptId) {
    const record=typeof session==='string'?get(session):session;
    if(!record)return 'runs/all';
    return 'runs/scenario/'+encodeURIComponent(record.id)+(attemptId?'?attempt='+encodeURIComponent(attemptId):'');
  }

  function start(key,{caseId}={}) {
    const definition=byKey.get(key);
    if(!definition)return {ok:false,message:'This scenario is unavailable.'};
    if(caseId!==undefined&&caseId!==definition.caseId)return {ok:false,message:'This agent is not linked to that case.'};
    const model=read();
    const existing=model.sessions.find(item=>item.key===key&&(caseId?item.sourceCaseId===caseId:!item.sourceCaseId&&!closed(item)));
    if(existing)return view(existing,model);
    const now=Date.now(), reference=String(++model.sequence).padStart(3,'0');
    const session={id:'scenario-'+reference,caseId:caseId||'FBC-SCN-'+reference,reference,key,agentId:definition.agentId,
      ...(caseId?{sourceCaseId:caseId}:{}),
      createdAt:now,updatedAt:now,status:'running',caseStatus:'Open',stageId:'intake',nextAt:null,
      completed:{},skipped:[],runs:[],timeline:[]};
    model.sessions.push(session);
    log(session,now,caseId?'Case linked':'Case opened',session.caseId+' · '+definition.subject,person());
    const firstGate=stagesFor(session).findIndex(item=>item.manual);
    const initialSteps=stagesFor(session).slice(0,firstGate<0?undefined:firstGate).map(item=>item.id);
    beginRun(session,now,({settlement:'Read and reconcile settlement',aml:'Collect evidence and prepare the review brief',
      training:'Verify and record course completion'})[key],key==='training'?'automation':'review',initialSteps);
    move(session,'intake',now);
    const reason=executionReason(session,currentStage(session),model,now);
    if(reason)block(session,now,reason);
    return write(model)?view(session,model):unableToSave();
  }

  function recordAction(session,action,reason,model,at) {
    const actor=person(), item=currentStage(session);
    if(action==='resume'){
      delete session.blockedReason;
      latestRun(session).status='running';
      move(session,item.id,at,{automatic:true});
      log(session,at,'Run resumed','The current control checks passed.',actor);
      return 'Run resumed.';
    }
    if(action==='approve'){
      session.review={approved:true,by:actor,at,reason};
      session.completed.review={at,output:facts({'Approved by':actor,'Approval reason':reason})};
      log(session,at,'Adjustment approved',reason,actor);
      beginRun(session,at,'Post adjustment and verify the receipt','posting',['posting','receipt','close']);
      move(session,'posting',at);
      return 'Adjustment approved. Posting run started.';
    }
    if(action==='return-evidence'){
      session.review={returned:true,by:actor,at,reason};
      session.completed['initial-review']={at,output:facts({'Returned by':actor,'Evidence requested':reason})};
      log(session,at,'Clearing confirmation requested',reason,actor);
      move(session,'evidence',at);
      return 'Clearing confirmation requested.';
    }
    if(action==='attach-evidence'){
      session.completed.evidence={at,output:item.output};
      log(session,at,'Clearing confirmation attached','CLR-3814-1213 · Payments Operations',actor);
      move(session,'rerun',at);
      return 'Clearing confirmation attached.';
    }
    if(action==='rerun'){
      beginRun(session,at,'Check clearing confirmation and refresh the brief','rerun',['rerun','match','updated-brief']);
      move(session,'rerun',at,{automatic:true});
      return 'Linked evidence re-run started.';
    }
    session.disposition={by:actor,at,reason,runId:latestRun(session)?.id};
    session.completed[item.id]={at,output:facts({'Reviewer':actor,'Disposition note':reason})};
    if(item.id==='initial-review') session.skipped=['evidence','rerun','match','updated-brief','final-review'];
    log(session,at,'Disposition recorded',reason,actor);
    const closure=stagesFor(session).at(-1);
    session.stageId=closure.id;
    session.receipt=makeReceipt(session,closure.receipt);
    completeStage(session,closure,at,[session.receipt]);
    finish(session,at);
    return 'Disposition recorded. Case resolved.';
  }

  function act(id,action,note='') {
    const model=read(), session=byId(model,id);
    if(!session)return {ok:false,message:'This scenario is unavailable.'};
    const option=actionsFor(session,model).find(item=>item.id===action);
    if(!option)return {ok:false,message:'This action is unavailable at the current stage.'};
    if(option.disabled)return {ok:false,message:option.detail};
    const reason=String(note).trim();
    if(option.reasonRequired&&(reason.length<10||reason.length>500)){
      return {ok:false,message:'Enter a reason between 10 and 500 characters.'};
    }
    const message=recordAction(session,action,reason,model,Date.now());
    return write(model)?{ok:true,message}:unableToSave();
  }

  function nextTick() {
    const due=read().sessions.flatMap(session=>session.status==='running'&&Number.isFinite(session.nextAt)?[session.nextAt]:[]);
    return due.length?Math.min(...due):null;
  }

  function tick() {
    const model=read(), now=Date.now();
    let changed=false;
    for(const session of model.sessions){
      while(session.status==='running'&&Number.isFinite(session.nextAt)&&session.nextAt<=now){
        advance(session,model,session.nextAt);
        changed=true;
      }
    }
    return changed&&write(model);
  }

  window.agentScenarios=Object.freeze({storageKey,definitions,list,get,start,act,tick,nextTick,casePath,runPath});
})();
