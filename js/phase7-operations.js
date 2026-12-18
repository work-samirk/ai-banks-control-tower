/* Local change control, incident response and operator notifications. */
(() => {
  'use strict';

  const coreId = 'c03';
  const complianceKey = 'compliance-assurance';
  const functionOwners = Object.freeze({
    customer: 'retail-review', accounts: 'card-review', lending: 'financial-control',
    development: 'financial-control', markets: 'financial-control', partners: 'Operations reviewer',
    treasury: 'financial-control', governance: 'aml-review', technology: 'Technology operator', corporate: 'Bank admin'
  });
  const eventTypes = Object.freeze({
    case: 'Assigned cases', deadline: 'Deadlines within two hours', system: 'Degraded bank systems',
    budget: 'Budget thresholds', autonomy: 'Autonomy recommendations', rollback: 'Rollback requests',
    emergency: 'Emergency controls', incident: 'Incidents'
  });
  const scopeLabels = Object.freeze({
    agent: 'Pause one agent', function: 'Pause agents in a bank function', connector: 'Pause agents using a bank system',
    recommend: 'Hold all agents at Recommend', mcp: 'Stop customer MCP tools'
  });
  const releaseChecks = ['Cause understood', 'Owner agrees', 'Check passed'];
  const versionFields = Object.freeze({
    instructions: 'Instructions', knowledge: 'Knowledge', tools: 'Tools', model: 'Model',
    limits: 'Limits', autonomy: 'Autonomy level'
  });
  const levelNames = ['No autonomy level','Assist','Recommend','Act with approval','Act within limits'];
  const sample = '<span class="p7o-sample">Sample</span>';
  const identity = () => state.presenterId || state.role;
  const dayLabel = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'});
  const eventClock = new Intl.DateTimeFormat('en-IN', {
    timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  });
  const whole = new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
  const dateText = stamp => stamp?dayLabel.format(stamp):'';
  const timeText = stamp => stamp?eventClock.format(stamp)+' IST':'';
  const money = amount => '₹'+whole.format(amount);
  const anchor = (kind,id) => window.recordPreview?.href?.(kind,id)||kind+'/'+id;
  const recordLink = (kind,id,label) => link(esc(label||id),anchor(kind,id));
  const manager = id => functionOwners[agent(id)?.branch] || 'Bank admin';
  const names = keys => keys.map(key=>resolvePresenter(key)?.name||key).join(', ');
  const unique = values => [...new Set(values.filter(Boolean))];
  const draftStates = ['Live','Shadow','Paused'];
  const labels = {open:'Open',monitoring:'Monitoring',closed:'Closed'};

  function model() {
    return state.phase7Operations || {versions:{},pins:{},requests:[],controls:[],incidents:[],notices:[],preferences:{}};
  }

  function editable() {
    return state.phase7Operations ||= {versions:{},pins:{},requests:[],controls:[],incidents:[],notices:[],preferences:{}};
  }

  function commit(operation) {
    const before = state.phase7Operations;
    const auditBefore = state.audit.slice();
    const builderBefore=state.phase5Builder?JSON.parse(JSON.stringify(state.phase5Builder)):null;
    const next = JSON.parse(JSON.stringify(model()));
    state.phase7Operations = next;
    try {
      operation(next);
      next.update = Math.max(Date.now(),Number(next.update || 0)+1);
      persist();
      const stored = JSON.parse(localStorage.getItem(stateKey)||'{}');
      if (stored.phase7Operations?.update !== next.update) throw new Error('Save failed');
      return true;
    } catch {
      if (before) state.phase7Operations = before;
      else delete state.phase7Operations;
      state.audit = auditBefore;
      if(builderBefore)state.phase5Builder=builderBefore;
      return false;
    }
  }

  function failure(form,message) {
    const note = form.querySelector('[data-ops-error]');
    if (note) note.textContent=message;
    return false;
  }

  function submitSaved(form,operation,message) {
    if (!commit(operation)) return failure(form,'The change could not be saved in this browser.');
    get('detail-dialog')?.close();
    render();
    toast(message);
    return true;
  }

  /* Versions */
  const seedCache = new Map();
  function baseVersionCount(a) {
    if (a.id==='a20') return 5;
    if (a.builtByBank) return 0;
    return fixtureAgents.has(a.id)?2+(Number(a.id.slice(1))%3):1;
  }
  function seedVersions(a) {
    if (seedCache.has(a.id)) return seedCache.get(a.id);
    const count = baseVersionCount(a);
    const baseDate = reportDayStart(a.id==='a05'?'2026-11-16':'2026-11-14');
    const owner = resolvePresenter(manager(a.id))?.name || 'Bank reviewer';
    const level = window.phase6Autonomy?.levelInfo(a.id);
    const agreements = {a20:98.4,a01:97.8,a05:88};
    const baseline = agreements[a.id] ?? 94+Number(a.id.slice(1))%5;
    const versions = Array.from({length:count},(_,index)=>{
      const latest=index===count-1;
      const instruction = a.id==='a05'&&latest ? 'Prioritise a concise reply before checking secondary complaint records.' :
        index>1 ? 'Check the authoritative source and record the reason for the recommendation.' : 'Check the case against the recorded operating rules.';
      const number='v1.'+index;
      const autonomyLevel=a.id==='a20'?(latest?3:Math.min(2,index+1)):Math.max(1,level?.initialLevel||1);
      return {
        id:a.id+'-seed-'+index,label:number,at:baseDate+index*(a.id==='a05'?6:5)*day,kind:'release',approvedBy:[owner],
        autonomyLevel,autonomyLimit:autonomyLevel===4?level?.configuredLimit:null,
        summary:index===0?'Initial release':a.id==='a20'&&index===2?'Changed the model for settlement evidence checks':
          a.id==='a05'&&latest?'Updated how the agent prepares complaint replies':
          latest?'Updated review limits and release evidence':index===1?'Updated the evidence checklist':'Refined tool permissions',
        evaluation:a.id==='a05'&&latest?'Passed with review follow-up':'Passed release checks',
        agreement:a.id==='a05'&&!latest?96:latest?baseline:Math.max(91,baseline-1-(count-index)%2),
        fields:{
          instructions:instruction,
          knowledge:index===0?'Operating procedure v1':index===1?'Operating procedure v2 and evidence checklist':'Current operating procedure and evidence checklist',
          tools:(a.dependencies||[]).slice(0,index>2?3:2).map(id=>connector(id)?.name||id).join(', ')||a.systems||'Bank case register',
          model:a.id==='a20'&&index<2?'Fast model':index>=2?'Balanced model':count<3?'Balanced model':'Fast model',
          limits:index===0?'Manual approval on every exception':level?.configuredLimitText||'Approval rules apply',
          autonomy:levelNames[autonomyLevel]
        },sample:true
      };
    });
    seedCache.set(a.id,versions);
    return versions;
  }

  function inferredAutonomyVersion(a, versions) {
    const change=state.phase6Autonomy?.changes?.[a.id];
    if(!change || versions.some(v=>v.autonomyCase===change.caseId))return null;
    const base=versions.at(-1);
    if(!base)return null;
    return {
      ...base,id:'release-'+change.caseId, label:'v1.'+versions.filter(v=>v.kind==='release').length,
      at:change.at,kind:'release',summary:'Approved autonomy level change',approvedBy:change.approvers,
      autonomyCase:change.caseId,autonomyLevel:change.level,autonomyLimit:change.limit,
      fields:{...base.fields,autonomy:levelNames[change.level],limits:change.limit?.unit==='INR'?
        money(change.limit.amount)+' per action':change.limit?.amount?whole.format(change.limit.amount)+' records per day':'Approval rules apply'}
    };
  }

  function history(id) {
    const a=agent(id);
    if(!a)return [];
    const recorded=model().versions[id]||[];
    const prior=[...seedVersions(a),...recorded].sort((x,y)=>x.at-y.at);
    const inferred=inferredAutonomyVersion(a,prior);
    return inferred?[...prior,inferred].sort((x,y)=>x.at-y.at):prior;
  }

  function activeVersion(id,when=Infinity) {
    const timeline=history(id);
    return timeline.findLast(entry=>entry.at<=when)||timeline[0]||null;
  }

  function pinVersions(cases) {
    const pins=model().pins;
    const byAgent=new Map();
    return cases.map(c=>{
      if(!c.agent||c.versionRef)return c;
      if(!byAgent.has(c.agent))byAgent.set(c.agent,history(c.agent));
      const versions=byAgent.get(c.agent);
      const record=versions.find(version=>version.id===pins[c.id])||versions.findLast(version=>version.at<=c.at)||versions[0];
      return record?{...c,versionRef:record.label,versionId:record.id}:c;
    });
  }

  function pinOpenCases(ops,id,version) {
    if(!version)return;
    for(const c of allCases()) {
      if(c.agent===id&&c.status!=='Resolved'&&!ops.pins[c.id])ops.pins[c.id]=c.versionId||version.id;
    }
  }

  function snapshotPayload(draft,previous) {
    return {
      instructions:[draft.goal,...(draft.steps||[])].filter(Boolean).join(' · '),
      knowledge:(draft.documentTitles||draft.documents||[]).join(', ')||'None',
      tools:(draft.toolTitles||draft.tools||[]).join(', ')||'None',
      model:draft.modelName||draft.model||'Balanced model',
      limits:draft.perAction?'Per action '+money(Number(draft.perAction))+' · daily '+money(Number(draft.perDay)):
        'Escalate above '+money(Number(draft.amount)),
      autonomy:previous?.fields.autonomy||levelNames[1]
    };
  }

  function onBuilderPublished(id,draft) {
    const previous=activeVersion(id), ops=editable();
    pinOpenCases(ops,id,previous);
    const changes=ops.versions[id]||=[];
    const ordinal=history(id).filter(item=>item.kind==='release').length;
    changes.push({id:id+'-publish-'+(changes.length+1),label:'v1.'+ordinal,at:Date.now(),kind:'release',
      approvedBy:unique((draft.review?.decisions||[]).map(entry=>entry.actor||entry.name).concat(presenterPerson().name)),
      summary:previous?'Published a tested builder revision':'First release through Create Your Own Agents',
      agreement:null,evaluation:'Passed Shadow requirements',fields:snapshotPayload(draft,previous),
      config:draft.config,autonomyLevel:previous?.autonomyLevel||1,autonomyLimit:previous?.autonomyLimit||null});
    audit('Agent version published',id,changes.at(-1).label+' passed Approval and Shadow.');
  }

  function rolledBackAutonomy(id) {
    const record=model().versions[id]?.at(-1);
    return record?.kind==='rollback'&&record.autonomyLevel?{level:record.autonomyLevel,limit:record.autonomyLimit}:null;
  }

  function onAutonomyChanged(id,change) {
    const ops=editable();
    const row=inferredAutonomyVersion(agent(id),[...seedVersions(agent(id)),...(ops.versions[id]||[])].sort((x,y)=>x.at-y.at));
    if(!row)return;
    const prior=history(id).findLast(v=>v.autonomyCase!==change.caseId);
    pinOpenCases(ops,id,prior);
    (ops.versions[id]||=[]).push(row);
  }

  function versionAttention() {
    if (deployment('a05')!=='Live') return null;
    const current=activeVersion('a05');
    return current?.kind==='release'&&current.agreement===88?
      {label:'1 agent’s agreement fell after its latest version',route:'agent/a05/versions'}:null;
  }

  function versionView(a) {
    const entity=typeof a==='string'?agent(a):a;
    if(!entity)return empty('The agent is unavailable.');
    const versions=history(entity.id).reverse(), current=activeVersion(entity.id);
    const queued=model().requests.some(item=>item.type==='rollback'&&item.agent===entity.id&&item.status==='pending');
    const settingsLink=entity.builtByBank&&entity.draftRoute?actionLink('Open Create Your Own Agents',entity.draftRoute):'';
    if(!current)return section('Versions',empty('A release is recorded when this agent completes Approval and Shadow.'),'',settingsLink);
    const options=versions.map(row=>[row.id,row.label+' · '+dateText(row.at)]);
    const timeline=versions.map(row=>{
      const agreement=row.agreement===null?'14-day review window pending':Number.isFinite(row.agreement)?row.agreement+'% agreement in the 14 days after release':'Not recorded';
      return '<li class="p7o-version"><article><div class="between"><h3>'+esc(row.label)+
        (row.id===current.id?' '+badge('Live version','good'):'')+(row.kind==='rollback'?' '+badge('Rollback','warn'):'')+
        (row.sample?' '+sample:'')+'</h3><time>'+esc(dateText(row.at))+'</time></div><strong>'+esc(row.summary)+'</strong>'+
        '<p>Approved by '+esc((row.approvedBy||[]).join(', ')||'Assigned reviewer')+' · '+esc(row.evaluation)+' · '+esc(agreement)+'</p>'+
        (row.id!==current.id&&row.kind==='release'&&row.label!==current.label&&canAskRollback(entity)&&!queued?
          btn('Roll back to '+esc(row.label),'ops-rollback-open',entity.id+'|'+row.id):'')+
        '<details><summary>Version settings</summary>'+kv(Object.entries(versionFields).map(([key,label])=>[label,esc(row.fields[key]||'Unavailable')]))+'</details></article></li>';
    }).join('');
    const comparison=versions.length<2?'':'<form data-ops-compare="'+esc(entity.id)+'" class="p7o-compare-select">'+
      '<label>Version A<select name="left">'+opt(options,versions[1].id)+'</select></label>'+
      '<label>Version B<select name="right">'+opt(options,versions[0].id)+'</select></label>'+
      '<button class="btn" type="submit">Compare</button><p data-ops-error role="alert"></p></form>';
    return '<div class="p7o-version-workspace">'+section('Versions','<p>Live version <strong>'+esc(current.label)+
      '</strong>. Open each release to see its settings and evidence.</p>'+(queued?'<p>A rollback is awaiting review.</p>':'')+
      comparison+'<ol class="p7o-timeline">'+timeline+'</ol>','Changes to instructions, tools, limits and release evidence.',settingsLink)+'</div>';
  }

  function comparisonDialog(entity,left,right) {
    const rows=Object.entries(versionFields).map(([key,label])=>{
      const changed=left.fields[key]!==right.fields[key];
      return '<div class="p7o-version-diff'+(changed?' changed':'')+'"><strong>'+esc(label)+(changed?' · Changed':'')+'</strong>'+
        '<span>'+esc(left.fields[key]||'Unavailable')+'</span><span>'+esc(right.fields[key]||'Unavailable')+'</span></div>';
    }).join('');
    return {title:'Compare versions',body:'<p>'+esc(entity.name)+'</p><div class="p7o-version-diff p7o-diff-head"><strong>Setting</strong>'+
      '<strong>'+esc(left.label)+' · '+esc(dateText(left.at))+'</strong><strong>'+esc(right.label)+' · '+esc(dateText(right.at))+
      '</strong></div>'+rows};
  }

  function canAskRollback(entity) {
    return ['Live','Paused'].includes(deployment(entity.id))&&
      ['Leadership','Bank admin',manager(entity.id)].includes(identity());
  }

  function rollbackCandidate(id,target) {
    const entity=agent(id), current=activeVersion(id), record=history(id).find(row=>row.id===target);
    if(!entity||!current||!record||record.kind!=='release'||current.label===record.label)return null;
    return {entity,current,record};
  }

  function rollbackDialog(arg) {
    const [id,target]=arg.split('|'), candidate=rollbackCandidate(id,target);
    if(!candidate||!canAskRollback(candidate.entity))return;
    const {entity,current,record}=candidate;
    const open=allCases().filter(c=>c.agent===id&&c.status!=='Resolved').length;
    return {title:'Roll back to '+record.label,body:'<form class="p7o-form" data-ops-rollback="'+esc(id)+'" data-version="'+esc(target)+'">'+
      '<p>'+esc(entity.name)+' currently uses '+esc(current.label)+'. '+whole.format(open)+' open cases keep '+esc(current.label)+
      '. New cases use '+esc(record.label)+' after approval.</p><p>'+esc(names([manager(id)]))+' will review this request.</p>'+
      reasonField()+'<div class="actions"><button class="btn primary" type="submit">Request rollback</button>'+btn('Cancel','close-dialog')+'</div></form>'};
  }

  function requestRollback(form,reason) {
    const id=form.dataset.opsRollback, candidate=rollbackCandidate(id,form.dataset.version);
    if(!candidate||!canAskRollback(candidate.entity))return failure(form,'This rollback is no longer available.');
    if(model().requests.some(r=>r.type==='rollback'&&r.agent===id&&r.status==='pending'))return failure(form,'A rollback already awaits review.');
    return submitSaved(form,ops=>{
      const ticket='FBC-V'+(101+ops.requests.length), reviewer=manager(id);
      ops.requests.push({id:ticket,type:'rollback',status:'pending',agent:id,target:candidate.record.id,from:candidate.current.id,
        fromLabel:candidate.current.label,targetLabel:candidate.record.label,reviewer,at:Date.now(),reason,actor:presenterPerson().name});
      audit('Rollback requested',ticket,candidate.entity.name+' · '+candidate.current.label+' to '+candidate.record.label+' · '+reason);
      notify({id:'notice-'+ticket,type:'rollback',title:'Review rollback of '+candidate.entity.name,
        detail:'Rollback to '+candidate.record.label+' awaits your approval.',recipient:reviewer,target:{kind:'case',id:ticket}});
    },'Rollback requested.');
  }

  /* Scoped emergency controls and incident records */
  function canControl() {
    return ['Leadership','Technology operator','Bank admin'].includes(state.role);
  }

  function activeControls() {
    return model().controls.filter(row=>!row.releasedAt);
  }

  function scopeValue(kind,id) {
    return ({agent:()=>agent(id)?.name,function:()=>branch(id)?.short,connector:()=>connector(id)?.name})[kind]?.()||'';
  }

  function scopeDescription(kind,id) {
    const target=scopeValue(kind,id);
    return target?scopeLabels[kind]+' · '+target:scopeLabels[kind];
  }

  function applies(row,a) {
    if(!a)return false;
    if(row.kind==='agent')return a.id===row.scope;
    if(row.kind==='function')return a.branch===row.scope;
    if(row.kind==='connector')return a.dependencies?.includes(row.scope)||false;
    return false;
  }

  function pauseRecord(id) {
    const entity=agent(id), control=activeControls().findLast(row=>applies(row,entity));
    return control?{by:control.actor,reason:control.reason,at:control.at}:null;
  }

  function holdsAgent(id) {
    return Boolean(pauseRecord(id));
  }

  function holdLevel(id,level) {
    return level>2&&activeControls().some(row=>row.kind==='recommend')?2:level;
  }

  function holdsMcp() {
    return activeControls().some(row=>row.kind==='mcp');
  }

  function executionHold(id,options) {
    if(holdsAgent(id))return {held:true,reason:'Manual while paused under an emergency control.'};
    const reason=window.phase7Budgets?.holdFor?.(id,options);
    return {held:Boolean(reason),reason:reason||''};
  }

  function manualLabel(row) {
    return row?.status!=='Resolved'&&holdsAgent(row?.agent)?'Manual while paused':'';
  }

  const controlDeployment=id=>typeof baseDeployment==='function'?baseDeployment(id):deployment(id);

  function affectedBy(kind,scope) {
    const catalogue=catalogueAgents(), cases=allCases().filter(c=>c.status!=='Resolved');
    let affected;
    if(kind==='recommend') affected=catalogue.filter(a=>draftStates.includes(controlDeployment(a.id))&&window.phase6Autonomy?.levelInfo(a.id).configuredLevel>2);
    else if(kind==='mcp') {
      const mcpAgents=new Set(Object.values(window.phase7PlatformData?.toolAgents||{}).flat());
      affected=catalogue.filter(a=>mcpAgents.has(a.id));
    }
    else affected=catalogue.filter(a=>draftStates.includes(controlDeployment(a.id))&&applies({kind,scope},a));
    const ids=affected.map(a=>a.id), included=cases.filter(c=>ids.includes(c.agent));
    return {agents:ids,cases:included.map(c=>c.id),runs:allRuns().filter(r=>ids.includes(r.agent)&&technicalRunStatus(r)==='Running').length};
  }

  function openControls() {
    if(!canControl())return {toast:'Emergency controls require Leadership, Technology Operations or Bank admin.'};
    const choices=[
      ['agent',catalogueAgents().filter(a=>draftStates.includes(controlDeployment(a.id))).map(a=>[a.id,a.name])],
      ['function',branches.map(b=>[b.id,b.short])],['connector',connectors.map(c=>[c.id,c.name])]
    ];
    return {title:'Emergency controls',body:'<form class="p7o-form" data-ops-emergency><p>A control takes effect immediately. Compliance Assurance records a separate review.</p>'+
      '<label>Control<select name="kind" aria-label="Control">'+opt(Object.entries(scopeLabels),'agent')+'</select></label>'+
      choices.map(([kind,items])=>'<label data-ops-scope="'+kind+'"'+(kind==='agent'?'':' hidden')+'>Scope<select aria-label="Scope" name="'+kind+'"'+
        (kind==='agent'?'':' disabled')+'>'+opt(items,items[0]?.[0])+'</select></label>').join('')+
      '<div class="p7o-impact-box" data-ops-impact aria-live="polite">'+impactText('agent',choices[0][1][0]?.[0])+'</div>'+
      reasonField()+'<div class="actions"><button class="btn danger" type="submit">Apply emergency control</button>'+
      btn('Cancel','close-dialog')+'</div></form>'};
  }

  function impactText(kind,scope) {
    const impact=affectedBy(kind,scope);
    return '<strong>Expected impact</strong><div class="p7o-counts"><span>'+whole.format(impact.agents.length)+' agents</span>'+
      '<span>'+whole.format(impact.cases.length)+' open cases</span><span>'+whole.format(impact.runs)+' runs in progress</span></div>'+
      (kind==='mcp'?'<p>All four customer MCP tools will refuse new calls until release.</p>':
        impact.agents.length?'<p>'+esc(impact.agents.slice(0,6).map(id=>agent(id)?.name||id).join(', '))+
          (impact.agents.length>6?' and '+(impact.agents.length-6)+' more.':'.')+'</p>':'<p>New work in this scope remains subject to the control.</p>');
  }

  function reasonField() {
    return '<label>Reason<textarea name="reason" rows="3" required minlength="10" maxlength="500"></textarea></label><p class="p7o-error" data-ops-error role="alert"></p>';
  }

  function updateImpact(form) {
    const kind=form.elements.kind.value;
    for(const scope of form.querySelectorAll('[data-ops-scope]')){
      const show=scope.dataset.opsScope===kind;
      scope.hidden=!show;
      scope.querySelector('select').disabled=!show;
    }
    form.querySelector('[data-ops-impact]').innerHTML=impactText(kind,form.elements[kind]?.value);
  }

  function applyEmergency(form,fields,reason) {
    if(!canControl())return failure(form,'Emergency controls require an authorised presenter.');
    const kind=String(fields.get('kind')||''), scope=String(fields.get(kind)||'');
    if(!Object.hasOwn(scopeLabels,kind))return failure(form,'Choose a control.');
    if(['agent','function','connector'].includes(kind)&&!scopeValue(kind,scope))return failure(form,'Choose a valid bank scope.');
    if(activeControls().some(row=>row.kind===kind&&row.scope===scope))return failure(form,'This exact control is already active.');
    const impact=affectedBy(kind,scope);
    return submitSaved(form,ops=>{
      const at=Date.now(), actor=presenterPerson().name, controlId='CTRL-'+(101+ops.controls.length),
        ticket='FBC-E'+(101+ops.requests.length), incidentId='INC-E'+(101+ops.incidents.length);
      const control={id:controlId,kind,scope,label:scopeDescription(kind,scope),reason,at,actor,...impact,incidentId,ticket};
      ops.controls.push(control);
      const systems=kind==='connector'?[scope]:unique(impact.agents.flatMap(id=>agent(id)?.dependencies||[]));
      ops.incidents.push({id:incidentId,title:control.label,severity:kind==='mcp'?'High':'Medium',status:'open',
        owner:actor,at,agents:impact.agents,cases:impact.cases,systems,controlId,
        cause:reason,followup:[{title:'Review the scope, cause and recovery check',owner:actor},{title:'Record an independent control review',owner:names([complianceKey])}],
        timeline:[{at,who:actor,label:'Emergency control applied',detail:reason},{at:at+1,who:actor,label:'Compliance Assurance notified',detail:ticket+' awaits review.'}]});
      ops.requests.push({id:ticket,type:'emergency',status:'pending',agent:impact.agents[0]||'a01',controlId,reviewer:complianceKey,at,reason,actor});
      audit('Emergency control applied',controlId,control.label+' · '+reason);
      audit('Incident opened',incidentId,control.label);
      const recipients=unique(['Leadership','Technology operator','Bank admin',complianceKey,...impact.agents.map(manager)]);
      for(const person of recipients)notify({id:'notice-'+incidentId+'-'+person,type:'incident',title:'Incident opened',
        detail:control.label,recipient:person,target:{kind:'incident',id:incidentId},at});
      notify({id:'notice-'+ticket,type:'emergency',title:'Review an emergency control',detail:control.label,recipient:complianceKey,
        target:{kind:'case',id:ticket},at});
    },'Emergency control applied.');
  }

  function releaseDialog(id) {
    const control=activeControls().find(row=>row.id===id);
    if(!control||!canControl())return;
    return {title:'Release emergency control',body:'<form class="p7o-form" data-ops-release="'+esc(id)+'"><p>'+esc(control.label)+
      ' · Applied by '+esc(control.actor)+'</p><fieldset><legend>Recovery checklist</legend>'+
      releaseChecks.map((text,i)=>'<label class="p7o-checkbox"><input type="checkbox" name="check-'+i+'" required>'+esc(text)+'</label>').join('')+
      '</fieldset>'+reasonField()+'<div class="actions"><button class="btn primary" type="submit">Release control</button>'+btn('Cancel','close-dialog')+'</div></form>'};
  }

  function releaseEmergency(form,fields,reason) {
    const id=form.dataset.opsRelease;
    if(!canControl()||!activeControls().some(row=>row.id===id))return failure(form,'This control is no longer active or is outside your role.');
    if(!releaseChecks.every((_,i)=>fields.has('check-'+i)))return failure(form,'Confirm each recovery check before releasing.');
    return submitSaved(form,ops=>{
      const at=Date.now(), actor=presenterPerson().name, control=ops.controls.find(row=>row.id===id);
      Object.assign(control,{releasedAt:at,releasedBy:actor,releaseReason:reason,checks:[...releaseChecks]});
      const incident=ops.incidents.find(row=>row.id===control.incidentId);
      if(incident){
        incident.status='monitoring';
        incident.timeline.push({at,who:actor,label:'Recovery checks confirmed',detail:releaseChecks.join(' · ')},
          {at:at+1,who:actor,label:'Emergency control released',detail:reason});
      }
      audit('Emergency control released',id,control.label+' · '+reason+' · '+releaseChecks.join(', '));
      notify({id:'notice-release-'+id,type:'emergency',title:'Emergency control released',detail:control.label,recipient:complianceKey,
        target:{kind:'incident',id:control.incidentId},at});
    },'Control released. Incident is monitoring.');
  }

  function emergencyButton() {
    return canControl()?btn(icon('ShieldAlert')+' Emergency controls','ops-emergency-open','','danger'):'';
  }

  function controlBanner() {
    const all=activeControls();
    return all.length?'<section class="p7o-control-banner" role="status" aria-label="Active emergency controls">'+all.map(row=>
      '<div><p><strong>'+esc(row.label)+'</strong><span> · '+esc(row.actor)+' · '+esc(timeText(row.at))+'</span></p>'+
      '<div class="actions">'+recordLink('incident',row.incidentId,'Open incident')+
        (canControl()?btn('Release','ops-release-open',row.id,'secondary'):'')+'</div></div>').join('')+'</section>':'';
  }

  const seedIncidents = Object.freeze([
    {id:'INC-E001', title:'Core banking slow responses',severity:'Medium',status:'open',owner:'Divya Pillai',
      at:Date.UTC(2026,11,18,4,15),systems:[coreId],sample:true,cause:'Response time reached 840 ms during the morning servicing window.',
      followup:[{title:'Compare slow responses with capacity and service metrics',owner:'Core Banking Operations'},{title:'Confirm normal response time for the affected agents',owner:'Divya Pillai'}],
      events:[['Slow responses detected','Divya Pillai','The core banking interface reported 840 ms.'],
        ['Service owner notified','Divya Pillai','Core Banking Operations was asked to check capacity.'],
        ['Affected cases checked','Kavya Iyer','The onboarding queue was checked for cases waiting on the system.'],
        ['Monitoring started','Divya Pillai','The bank is monitoring response time before deciding whether to pause agents.']]},
    {id:'INC-E002',title:'Merchant settlement receipt delay',severity:'Low',status:'closed',owner:'Arjun Menon',
      at:Date.UTC(2026,11,8,5,35),systems:['c11'],agents:['a20'],cases:['FBC-1042'],sample:true,
      cause:'A delayed ledger acknowledgement interrupted the settlement check.',
      followup:[{title:'Confirm the ledger acknowledgement is recorded with the case',owner:'Arjun Menon'}],
      events:[['Delay detected','Divya Pillai','The expected bank receipt had not arrived.'],
        ['Team notified','Divya Pillai','Settlement Operations received the original reference.'],
        ['Settlement agent paused','Arjun Menon','The team kept payment review in the manual queue.'],
        ['Receipt path fixed','Divya Pillai','A recovery check confirmed that the ledger acknowledged the reference.'],
        ['Control released','Arjun Menon','The owner completed the recovery checklist.'],
        ['Incident closed','Anjali Thomas','Compliance Assurance confirmed that the pause and release were recorded.']]}
  ]);

  function incidents(period) {
    const open=caseBase.filter(c=>c.status!=='Resolved');
    const coreCases=open.filter(c=>c.connector===coreId&&agent(c.agent)&&
      window.phase6Data?.connectionFix(agent(c.agent),open,connector,controlDeployment));
    const seed=seedIncidents.map(row=>{
      const cases=row.id==='INC-E001'?coreCases:[];
      return {...row,agents:row.agents||unique(cases.map(c=>c.agent)),cases:row.cases||cases.map(c=>c.id),
        timeline:row.events.map(([label,who,detail],i)=>({label,who,detail,at:row.at+i*660000}))};
    });
    return [...seed,...model().incidents].filter(row=>!period||inReportingWindow(row.at,period)||row.status!=='closed')
      .sort((a,b)=>Number(b.status!=='closed')-Number(a.status!=='closed')||b.at-a.at);
  }

  function openIncidents() {
    return incidents().filter(row=>row.status!=='closed');
  }

  function recordList(kind,ids,name) {
    return (ids||[]).map(id=>recordLink(kind,id,name?.(id)||id)).join(', ');
  }

  function incidentCards(period) {
    const rows=incidents(period&&Number.isFinite(period.start)?period:null);
    const cards=rows.map(row=>'<article class="p7o-incident-card"><div class="between"><h3>'+recordLink('incident',row.id,row.title)+'</h3>'+
      badge(labels[row.status],row.status==='closed'?'good':'warn')+'</div><p>'+badge(row.severity,row.severity==='High'?'bad':'gray')+
      (row.sample?' '+sample:'')+'</p><p><strong>'+esc(row.owner)+'</strong> · '+esc(timeText(row.at))+'</p>'+
      '<p>'+esc([whole.format(row.agents.length)+' agents',whole.format(row.systems.length)+' systems',whole.format(row.cases.length)+' cases'].join(' · '))+'</p></article>');
    return section('Incidents','<div class="p7o-incident-grid">'+cards.join('')+'</div>',
      'Open each incident to see what happened, who owns it and what is linked.');
  }

  function incidentDetail(id) {
    const row=incidents().find(item=>item.id===id);
    if(!row)return null;
    const linked=[
      ['Agents',recordList('agent',row.agents,id=>agent(id)?.name)],['Bank systems',recordList('connector',row.systems,id=>connector(id)?.name)],
      ['Cases',recordList('case',row.cases)]
    ].filter(([,links])=>links);
    const timeline='<ol class="p7o-timeline">'+row.timeline.map(entry=>'<li><article><div class="between"><h3>'+esc(entry.label)+
      '</h3><time>'+esc(timeText(entry.at))+'</time></div><strong>'+esc(entry.who)+'</strong><p>'+esc(entry.detail)+'</p></article></li>').join('')+'</ol>';
    const followups='<ul class="p7o-followups">'+row.followup.map(item=>'<li><strong>'+esc(item.title)+'</strong><small>'+esc(item.owner)+'</small></li>').join('')+'</ul>';
    const body='<div class="p7o-incident-body"><div class="actions">'+badge(labels[row.status],row.status==='closed'?'good':'warn')+
      badge(row.severity,row.severity==='High'?'bad':'gray')+(row.sample?sample:'')+'</div>'+
      kv([['Owner',esc(row.owner)],['Started',esc(timeText(row.at))],['Cause',esc(row.cause)],...linked])+
      section('Incident timeline',timeline)+section('Follow-up actions',followups)+'</div>';
    const actions=canControl()&&activeControls().some(control=>control.id===row.controlId)?
      btn('Release','ops-release-open',row.controlId):canControl()&&row.status==='monitoring'&&!row.sample?
      btn('Close incident','ops-incident-close-open',row.id):'';
    return {title:row.title,reference:row.id,body,actions};
  }

  function closeIncidentDialog(id) {
    const row=model().incidents.find(item=>item.id===id);
    if(!row||row.status!=='monitoring'||!canControl())return;
    return {title:'Close incident',body:'<form data-ops-close-incident="'+esc(id)+'" class="p7o-form"><p>'+esc(row.title)+
      '</p>'+reasonField()+'<div class="actions"><button type="submit" class="btn primary">Close incident</button>'+btn('Cancel','close-dialog')+'</div></form>'};
  }

  function closeIncident(form,reason) {
    const id=form.dataset.opsCloseIncident;
    if(!canControl()||!model().incidents.some(row=>row.id===id&&row.status==='monitoring'))return failure(form,'The incident is no longer available for closure.');
    return submitSaved(form,ops=>{
      const row=ops.incidents.find(item=>item.id===id);
      row.status='closed';
      row.timeline.push({at:Date.now(),who:presenterPerson().name,label:'Incident closed',detail:reason});
      audit('Incident closed',id,reason);
    },'Incident closed.');
  }

  /* Review queue adapters. New cases leave the reset fixture unchanged. */
  function approvalCases() {
    return model().requests.map(row=>{
      const entity=agent(row.agent), reviewer=resolvePresenter(row.reviewer), emergency=row.type==='emergency';
      const control=emergency?model().controls.find(item=>item.id===row.controlId):null;
      return {id:row.id,agent:row.agent,branch:entity?.branch||'technology',connector:entity?.dependencies?.[0]||coreId,
        name:emergency?'Review emergency control':'Rollback · '+(entity?.name||row.agent),subject:emergency?control?.label:row.targetLabel,
        owner:reviewer?.team||'Bank Operations',assignedName:reviewer?.name,status:row.status==='pending'?'Needs review':'Resolved',
        at:row.at,deadline:row.at+day,resolvedAt:row.decidedAt||null,verifiedOutcome:Boolean(row.decidedAt),
        category:emergency?'Emergency control review':'Rollback',channel:emergency?'Control Tower':'Professional Agents',
        summary:row.reason,priority:emergency?'High':'Standard',featured:true,opsReviewType:row.type,
        opsReviewId:row.id,decision:row.status==='pending'?undefined:row.status==='approved'?'Approved':'Returned',
        receipt:row.status==='approved'?'OPS-'+row.id:undefined,reviewer:row.decidedBy,decisionReason:row.note};
    });
  }

  const ownsCase = c=>Boolean(c?.opsReviewId);
  const findRequest = c=>model().requests.find(row=>row.id===c?.opsReviewId||row.id===c?.id);
  const canDecide = c=>{
    const row=findRequest(c);
    return Boolean(row?.status==='pending'&&row.reviewer===identity());
  };

  function approvalView(c) {
    const row=findRequest(c);
    if(!row)return '';
    const reviewer=resolvePresenter(row.reviewer);
    const title=row.type==='rollback'?'Rollback decision':'Emergency review';
    const control=row.type==='emergency'?model().controls.find(item=>item.id===row.controlId):null;
    return section(title,kv([
      ['Assigned reviewer',esc(reviewer?.name||'Bank reviewer')],['Requested by',esc(row.actor)],
      ...(control?[['Incident',recordLink('incident',control.incidentId)],['Control',esc(control.label)]]:
        [['Agent',recordLink('agent',row.agent,agent(row.agent)?.name)],['Version change',esc(row.fromLabel+' to '+row.targetLabel)]]),
      ['Reason',esc(row.reason)],['Status',esc(row.status==='pending'?'Waiting for review':row.status==='approved'?'Approved':'Returned')],
      ...(row.note?[['Reviewer note',esc(row.note)]]:[])
    ])+(canDecide(c)?'<div class="actions page-section">'+btn('Approve','ops-review-open',row.id,'primary')+
      btn('Return','ops-review-open',row.id+'|return')+'</div>':''));
  }

  function reviewDialog(arg) {
    const [id,intent]=arg.split('|'), c=caseById(id);
    if(!canDecide(c))return {toast:'This decision is assigned to another reviewer.'};
    const row=findRequest(c), returning=intent==='return';
    const title=returning?'Return for changes':row.type==='rollback'?'Approve rollback':'Record emergency review';
    return {title,body:'<form class="p7o-form" data-ops-review="'+esc(row.id)+'" data-intent="'+(returning?'return':'approve')+'"><p>'+
      esc(c.name)+' · '+esc(row.reason)+'</p>'+reasonField()+'<div class="actions"><button type="submit" class="btn primary">'+
      esc(title)+'</button>'+btn('Cancel','close-dialog')+'</div></form>'};
  }

  function decide(form,reason) {
    const c=caseById(form.dataset.opsReview), request=findRequest(c);
    if(!canDecide(c))return failure(form,'The assigned reviewer must record this decision.');
    const approve=form.dataset.intent==='approve';
    const current=request.type==='rollback'?activeVersion(request.agent):null;
    if(approve&&request.type==='rollback'&&current?.id!==request.from)return failure(form,'The live version changed after this request. Return it for a fresh review.');
    return submitSaved(form,ops=>{
      const row=ops.requests.find(item=>item.id===request.id), at=Date.now(), actor=presenterPerson().name;
      Object.assign(row,{status:approve?'approved':'returned',decidedBy:actor,decidedAt:at,note:reason});
      if(approve&&row.type==='rollback'){
        const target=history(row.agent).find(item=>item.id===row.target);
        if(!target)throw new Error('Target version is unavailable');
        pinOpenCases(ops,row.agent,current);
        if(target.config)window.phase5Builder?.restoreVersion(row.agent,target.config);
        (ops.versions[row.agent]||=[]).push({...target,id:'rollback-'+row.id,at,kind:'rollback',approvedBy:[actor],
          summary:'Rolled back from '+row.fromLabel+' to '+row.targetLabel,sample:false});
        audit('Agent version rolled back',row.agent,row.fromLabel+' to '+row.targetLabel+' · '+row.id+' · '+reason);
      }
      if(row.type==='emergency') {
        const incident=ops.incidents.find(item=>item.controlId===row.controlId);
        if(incident)incident.timeline.push({at,who:actor,label:approve?'Compliance review recorded':'Compliance review returned',detail:reason});
      }
      audit(approve?'Operations review approved':'Operations review returned',row.id,reason);
    },approve?'Decision recorded.':'Request returned.');
  }

  /* Per-presenter notification preferences and local summary. */
  function notify(entry) {
    if(!entry?.id||!Object.hasOwn(eventTypes,entry.type)||!entry.recipient||!entry.title)return;
    const data=editable(), id=String(entry.id);
    if(data.notices.some(item=>item.id===id))return;
    data.notices.push({...entry,id,at:Number.isFinite(entry.at)?entry.at:Date.now()});
  }

  const defaultPrefs = () => ({ channels:{},quietFrom:'22:00',quietUntil:'07:00',read:[] });
  const preferences = () => ({...defaultPrefs(),...model().preferences[identity()]});
  const writablePrefs = () => editable().preferences[identity()] ||= defaultPrefs();
  const receives = row=>{
    const who = presenterPerson();
    return (Array.isArray(row.recipient)?row.recipient:[row.recipient]).some(item=>[identity(),who.name,who.team].includes(item));
  };

  function seedNotices() {
    const key=identity(), who=presenterPerson(), isLeadership=state.role==='Leadership', bankFunction=ownerBranch();
    const mine=caseBase.filter(c=>c.owner===who.team||(!isLeadership&&c.branch===bankFunction))
      .sort((a,b)=>Number(b.status==='Needs review')-Number(a.status==='Needs review')||b.at-a.at).slice(0,3);
    const selected=mine.length?mine:caseBase.filter(c=>c.featured&&c.status==='Needs review').slice(0,2);
    const queue = selected.map(row=>({
      id:key+'-case-'+row.id,type:'case',title:row.name,
      detail:row.id+' · '+row.owner,at:row.at,target:{kind:'case',id:row.id},recipient:key,sample:true
    }));
    const baseAt = Date.UTC(2026,11,18,5,30);
    const signals=[
      ['system','Core banking is degraded','Core banking and deposit servicing · 840 ms',{kind:'connector',id:coreId}],
      ['incident','Core banking slow responses','Divya Pillai is monitoring the servicing queue.',{kind:'incident',id:'INC-E001'}],
      ['budget','December budget forecast exceeds the cap','Review the overall budget and forecast.','operations/budget'],
      ['autonomy','Settlement agent can step up','Review the evidence and proposed action limit.',{kind:'agent',id:'a20',section:'versions'}],
      ['autonomy','KYC agent can step up','Review the sample decision evidence.',{kind:'agent',id:'a01'}],
      ['autonomy','Complaints agent needs a step down','Sample agreement fell below the policy threshold.',{kind:'agent',id:'a05',section:'versions'}]
    ].map(([type,title,detail,target],i)=>({id:key+'-seed-'+i,type,title,detail,target,at:baseAt-i*540000,recipient:key,sample:true}));
    const due=selected.find(row=>row.status==='Needs review'&&Number.isFinite(row.deadline)&&row.deadline<=reportingClock());
    const reminder=due?[{id:key+'-seed-due-'+due.id,type:'deadline',title:'Deadline reminder',
      detail:due.name+' · Due '+timeText(due.deadline),at:due.deadline-7200000,
      target:{kind:'case',id:due.id},recipient:key,sample:true}]:[];
    return [...queue,...reminder,...signals].slice(0,10);
  }

  function notifications() {
    const id=identity(), settings=preferences(), current=reportingClock(), liveClock=Date.now();
    const existing=new Set(caseBase.map(c=>c.id));
    const cases=allCases().filter(c=>c.status==='Needs review'&&
      (c.assignedName===presenterPerson().name||c.owner===presenterPerson().team));
    const assignment=cases.filter(c=>!existing.has(c.id)).map(c=>({
      id:'assigned-'+c.id+'-'+id,type:'case',title:c.name,detail:c.id+' is assigned to you.',
      target:{kind:'case',id:c.id},at:c.at,recipient:id
    }));
    const deadline=cases.filter(c=>{const clock=existing.has(c.id)?current:liveClock;return Number.isFinite(c.deadline)&&c.deadline>clock&&c.deadline-clock<=7200000;}).map(c=>({
      id:'due-'+c.id+'-'+id,type:'deadline',title:'Due within two hours',detail:c.name+' · '+timeText(c.deadline),
      target:{kind:'case',id:c.id},at:c.deadline-7200000,recipient:id
    }));
    const rows=[...new Map([...seedNotices(),...assignment,...deadline,...model().notices.filter(receives)].map(row=>[row.id,row])).values()];
    return rows.filter(row=>settings.channels[row.type]?.app!==false).sort((a,b)=>b.at-a.at)
      .map(row=>({...row,unread:!settings.read.includes(row.id)}));
  }

  function notificationsButton(className='') {
    const count=notifications().filter(item=>item.unread).length;
    return '<button type="button" class="btn p7o-bell '+esc(className)+'" data-act="ops-notifications" aria-label="Notifications, '+count+
      ' unread">'+icon('Bell')+(count?'<span class="p7o-bell-count">'+whole.format(count)+'</span>':'')+'</button>';
  }

  function settingsButton() {
    return btn('Notification settings','ops-notification-settings');
  }

  function notificationDialog() {
    return {title:'Notifications',body:'<div class="p7o-notices"><p>Inbox for '+esc(presenterPerson().name)+'</p><div class="actions">'+
      actionLink('Preview daily summary','notifications/daily','primary')+settingsButton()+'</div>'+
      (notifications().length?'<ol>'+notifications().map(row=>'<li><button class="p7o-notice'+(row.unread?' unread':'')+
        '" data-act="ops-notification-open" data-arg="'+esc(row.id)+'"><strong>'+esc(row.title)+'</strong><span>'+esc(row.detail)+
        '</span><small>'+esc(timeText(row.at))+(row.sample?' · Sample':'')+(row.unread?' · Unread':'')+'</small></button></li>').join('')+'</ol>':
        empty('No notifications are available for the selected settings.'))+'</div>'};
  }

  function readNotification(id) {
    const row=notifications().find(item=>item.id===id);
    if(!row)return;
    const prefs=writablePrefs();
    if(!prefs.read.includes(id))prefs.read.push(id);
    const destination=typeof row.target==='string'?row.target:row.target?
      (window.recordPreview?.href(row.target.kind,row.target.id,row.target.section)||anchor(row.target.kind,row.target.id)):
      'notifications/daily';
    setTimeout(()=>go(destination),0);
    return {close:true};
  }

  function notificationSettings() {
    const prefs=preferences(), channels=[['app','In app'],['email','Email · Sample, not connected'],['chat','Bank chat · Sample, not connected']];
    return {title:'Notification settings',body:'<form class="p7o-form" data-ops-notification-settings><p>Preferences for '+esc(presenterPerson().name)+
      '. Messages stay in this browser.</p><div class="p7o-settings-grid">'+Object.entries(eventTypes).map(([key,label])=>{
        const values=prefs.channels[key]||{app:true};
        return '<fieldset><legend>'+esc(label)+'</legend>'+channels.map(([channel,name])=>
          '<label class="p7o-checkbox"><input name="'+key+'-'+channel+'" type="checkbox"'+(values[channel]?' checked':'')+'>'+esc(name)+'</label>').join('')+'</fieldset>';
      }).join('')+'</div><fieldset><legend>Quiet hours (IST)</legend><div class="p7o-time-fields">'+
      '<label>Start<input type="time" name="quietFrom" value="'+esc(prefs.quietFrom)+'" required></label>'+
      '<label>End<input type="time" name="quietUntil" value="'+esc(prefs.quietUntil)+'" required></label></div>'+
      '<p>The inbox remains available during quiet hours. Email and Bank chat remain previews.</p></fieldset><p data-ops-error role="alert"></p>'+
      '<div class="actions"><button class="btn primary" type="submit">Save settings</button>'+btn('Cancel','close-dialog')+'</div></form>'};
  }

  function savePreferences(form,fields) {
    return submitSaved(form,()=>{
      const prefs=writablePrefs();
      prefs.channels=Object.fromEntries(Object.keys(eventTypes).map(key=>[key,Object.fromEntries(
        ['app','email','chat'].map(channel=>[channel,fields.has(key+'-'+channel)]))]));
      prefs.quietFrom=String(fields.get('quietFrom'));
      prefs.quietUntil=String(fields.get('quietUntil'));
    },'Notification settings saved.');
  }

  function ownerBranch() {
    const choices=Object.keys(functionOwners).filter(key=>functionOwners[key]===identity());
    return choices[0]||({ 'service-compliance':'governance','compliance-assurance':'governance' })[identity()]||null;
  }

  function dailySummary() {
    const person=presenterPerson(), clock=reportingClock();
    const start=reportDayStart(window.aiOpsData?.currentDate||'2026-12-16'), end=start+day;
    const ownBranch=state.role==='Leadership'?null:ownerBranch(), scope=ownBranch?{branch:ownBranch}:{};
    const recent=allCases().filter(c=>!ownBranch||c.branch===ownBranch);
    const awaiting=recent.filter(c=>c.status==='Needs review'&&c.at<end);
    const late=recent.filter(c=>c.at<end&&caseOverdue(c,end-1));
    const concluded=recent.filter(c=>inReportingWindow(verifiedResolution(c),{start,end}));
    const impact=window.phase6Value?.summary({start,end,clock,current:false},scope);
    const incidentsInScope=openIncidents().filter(row=>!ownBranch||row.agents.some(id=>agent(id)?.branch===ownBranch));
    const overall=window.aiOpsViews?.budgetSummary(state);
    const local=ownBranch?window.phase7Budgets?.scopeSummary?.('function',ownBranch):null;
    const budget=ownBranch?(local?money((local.spendPaise||0)/100)+' spent against '+money((local.capPaise||0)/100)+' cap':'No function budget recorded'):
      overall?money(overall.totals.spendPaise/100)+' spent against '+money(overall.limits.cap/100)+' cap':'Budget unavailable';
    return head('Daily summary preview','Preview the 09:00 IST operational summary for the active presenter.',
      btn(icon('Bell')+' Notifications','ops-notifications'))+'<article class="panel p7o-summary"><div class="between"><h2>Daily operations summary</h2>'+sample+'</div>'+
      kv([['To',esc(person.name)],['Scheduled',esc(dateText(end)+' · 09:00 IST')],['Scope',esc(ownBranch?branch(ownBranch)?.short:'Whole bank')]])+
      '<p>Here is the summary for '+esc(dateText(start))+'.</p><div class="grid grid-3 page-section">'+
        metric('Staff hours saved',impact?.hasData?whole.format(impact.hours)+' h':'Unavailable',impact?.hasData?'Sample · Yesterday’s value':'No applicable metered outcomes','Clock3')+
        metric('Cases concluded',whole.format(concluded.length),'Yesterday','ClipboardCheck')+
        metric('Cases waiting',whole.format(awaiting.length),'At the end of yesterday','Inbox')+
        metric('Past deadline',whole.format(late.length),'At the end of yesterday','Clock3')+
        metric('Open incidents',whole.format(incidentsInScope.length),'Current register','TriangleAlert')+
        metric('Budget position',esc(budget),'Month to date','Wallet')+'</div><div class="actions page-section">'+
      actionLink('Review cases',scopedUrl('cases/approvals',scope))+actionLink('Review Value',scopedUrl('operations/value',scope))+
      actionLink('Open incidents','governance/incidents')+'</div></article>';
  }

  document.addEventListener('change',event=>{
    const form=event.target.closest?.('[data-ops-emergency]');
    if(form&&(event.target.name==='kind'||event.target.closest('[data-ops-scope]')))updateImpact(form);
  });
  document.addEventListener('submit',event=>{
    const form=event.target;
    if(!form.matches?.('[data-ops-compare],[data-ops-rollback],[data-ops-emergency],[data-ops-release],[data-ops-review],[data-ops-close-incident],[data-ops-notification-settings]'))return;
    event.preventDefault();
    const fields=new FormData(form);
    if(form.hasAttribute('data-ops-compare')){
      const entity=agent(form.dataset.opsCompare), versions=history(entity?.id);
      const left=versions.find(row=>row.id===fields.get('left')), right=versions.find(row=>row.id===fields.get('right'));
      if(!entity||!left||!right||left.id===right.id)return failure(form,'Choose two different versions.');
      const dialog=comparisonDialog(entity,left,right);
      showDialog(dialog.title,dialog.body);
      return;
    }
    if(form.hasAttribute('data-ops-notification-settings'))return savePreferences(form,fields);
    const reason=String(fields.get('reason')||'').trim();
    if(reason.length<10||reason.length>500)return failure(form,'Enter a reason between 10 and 500 characters.');
    if(form.hasAttribute('data-ops-rollback'))return requestRollback(form,reason);
    if(form.hasAttribute('data-ops-emergency'))return applyEmergency(form,fields,reason);
    if(form.hasAttribute('data-ops-release'))return releaseEmergency(form,fields,reason);
    if(form.hasAttribute('data-ops-close-incident'))return closeIncident(form,reason);
    return decide(form,reason);
  });

  window.phase7Operations = Object.freeze({
    actions:Object.freeze({
      'ops-rollback-open':rollbackDialog,'ops-emergency-open':openControls,'ops-release-open':releaseDialog,
      'ops-review-open':reviewDialog,'ops-incident-close-open':closeIncidentDialog,'ops-notifications':notificationDialog,
      'ops-notification-open':readNotification,'ops-notification-settings':notificationSettings
    }),
    approvalCases,ownsCase,canDecide,approvalView,controlBanner,emergencyButton,
    holdsAgent,pauseRecord,holdLevel,holdsMcp,executionHold,manualLabel,incidentCards,incidentDetail,incidents,openIncidents,
    versionView,activeVersion,rolledBackAutonomy,pinVersions,onBuilderPublished,onAutonomyChanged,versionAttention,
    notify,notifications,notificationsButton,settingsButton,dailySummary
  });
})();
