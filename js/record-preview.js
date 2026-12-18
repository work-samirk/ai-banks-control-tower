'use strict';

(() => {
  const root = get('record-preview-dialog');
  const phone = matchMedia('(max-width: 767px)');
  const kinds = {
    case:['Bank case','cases/all'], run:['Agent run','runs/all'], agent:['Professional agent','marketplace'],
    connector:['Bank system','integrations/systems'], risk:['Fraud & risk','governance/incidents'],
    audit:['Audit event','governance/audit'], incident:['Incident','governance/incidents']
  };
  const detailKeys = {recordSection:'section',recordRun:'run',recordStage:'stage'};
  const drawerKeys = ['open',...Object.keys(detailKeys)];
  const anchors = {
    case:{case:'case-summary',analysis:'case-analysis',approvals:'case-approvals',evidence:'case-evidence',execution:'case-execution',history:'case-history'},
    run:{trace:'run-trace',io:'run-io',cost:'run-cost'},
    agent:{about:'agent-about',dependencies:'agent-about',runs:'agent-performance',performance:'agent-performance',versions:'agent-versions'},
    connector:{profile:'connector-profile',activity:'connector-activity',agents:'connector-agents'}
  };
  const expandIcon = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/></svg>';
  let openingTrigger = null;
  let renderedKey = '';
  let openedOnPhone = false;
  let changeSequence = 0;

  function split(source) {
    const [path,query] = source.replace(/^#/,'').split('?');
    return [path||'overview',new URLSearchParams(query)];
  }

  function source(path,query) {
    return path+(query.size?'?'+query:'');
  }

  function withoutDrawer(route) {
    const [path,query] = split(route);
    drawerKeys.forEach(key=>query.delete(key));
    return source(path,query);
  }

  function parse(route) {
    const [path,query] = split(route);
    const value = query.get('open');
    const [kind,id,section] = value ? value.split(':') : path.split('/');
    if(!Object.hasOwn(kinds,kind)||!id||id.length>180)return null;
    const detail = new URLSearchParams();
    for(const [key,name] of Object.entries(detailKeys)){
      const setting=query.get(value?key:name);
      if(setting)detail.set(name,setting);
    }
    const sectionId=value?detail.get('section'):section;
    detail.delete('section');
    return {kind,id,section:sectionId||'',detail};
  }

  const active = () => params.has('open') ? parse(currentHash()) : null;

  function sameWorkspace(display,next) {
    const [path] = split(display), [target] = split(kinds[next.kind][1]);
    if(next.kind==='risk'||next.kind==='audit'||next.kind==='incident')return path===target;
    if(next.kind==='connector')return path==='integrations'||path==='integrations/health'||path===target;
    return path.split('/')[0]===target.split('/')[0];
  }

  function panelRoute(base,record) {
    const [path,query] = split(withoutDrawer(base));
    query.set('open',record.kind+':'+record.id);
    if(record.section)query.set('recordSection',record.section);
    if(record.detail.has('run'))query.set('recordRun',record.detail.get('run'));
    if(record.detail.has('stage'))query.set('recordStage',record.detail.get('stage'));
    return source(path,query).replace(/([?&]open=[a-z]+)%3A/i,'$1:');
  }

  function legacyRoute(record,base='') {
    const path=[record.kind,record.id,record.section].filter(Boolean).join('/');
    const detail=new URLSearchParams(record.detail);
    if(base)detail.set('returnTo',withoutDrawer(base));
    return source(path,detail);
  }

  function catalogueAgentPage(route) {
    const [path,query]=split(route);
    if(path.split('/')[0]!=='marketplace'||!query.has('open'))return '';
    const record=parse(route);
    return record?.kind==='agent'?legacyRoute(record,route):'';
  }

  function href(kind,id,section='') {
    const record={kind,id,section,detail:new URLSearchParams()};
    const base=withoutDrawer(currentHash());
    return panelRoute(sameWorkspace(base,record)?base:kinds[kind][1],record);
  }

  function recordContent(record) {
    const previous={tab,sub,extra,params};
    const back=withoutDrawer(currentHash());
    tab=record.kind;sub=record.id;extra=record.section;
    params=new URLSearchParams(record.detail);
    params.set('returnTo',back);
    try {
      if(record.kind==='case')return window.opsRework.caseRecord(record.id,{panel:true});
      if(record.kind==='run')return window.opsRework.runRecord(record.id,{panel:true});
      if(record.kind==='agent')return window.marketRework.record(record.id,{panel:true});
      if(record.kind==='incident')return window.phase7Operations?.incidentDetail(record.id);
      if(record.kind==='connector')return connectorRecord(record.id);
      return window.phase7Surfaces?.record(record.kind,record.id,{panel:true,section:record.section});
    }finally{
      ({tab,sub,extra,params}=previous);
    }
  }

  function exists(kind,id) {
    if(kind==='risk'||kind==='audit')return Boolean(window.phase7Surfaces?.record(kind,id,{panel:false}));
    if(kind==='incident')return Boolean(window.phase7Operations?.incidentDetail(id));
    return false;
  }

  function fullPage(kind,id) {
    const item=kind==='incident'?window.phase7Operations?.incidentDetail(id):
      window.phase7Surfaces?.record(kind,id,{panel:false,section:extra});
    if(!item)return pageNotFound();
    return head(esc(item.title),esc(item.subtitle||item.reference||id),detailBackLink(kinds[kind][1],navLabel(homeWorkspace(kind))||'Governance'))+
      '<div class="phase5-record-stack">'+item.body+'</div>'+(item.actions?'<div class="actions page-section">'+item.actions+'</div>':'');
  }

  function rewriteLinks(container) {
    if(!container)return;
    for(const anchor of container.querySelectorAll('a[href^="#"]')){
      if(anchor.hasAttribute('data-open-full')||anchor.target||anchor.hasAttribute('download'))continue;
      const original=anchor.dataset.recordLink||anchor.hash.slice(1);
      const record=parse(original);
      if(!record)continue;
      const [path]=split(original);
      if(!split(original)[1].has('open')&&path.split('/').slice(0,2).join('/')===tab+'/'+sub&&!root.contains(anchor))continue;
      anchor.dataset.recordLink=original;
      const inPanel=root.contains(anchor), base=withoutDrawer(currentHash());
      anchor.href='#'+panelRoute(inPanel||sameWorkspace(base,record)?base:kinds[record.kind][1],record);
    }
  }

  function commit(hash,metadata,replace=false) {
    history[replace?'replaceState':'pushState']({...history.state,recordDrawer:metadata},'','#'+hash);
    renderRoute();
  }

  function open(record,anchor) {
    const inPanel=Boolean(anchor&&root.contains(anchor));
    const previous=active(), base=withoutDrawer(currentHash());
    let saved=history.state?.recordDrawer;
    const sameRecord=previous&&previous.kind===record.kind&&previous.id===record.id;
    if(inPanel&&previous){
      if(!saved?.depth&&!sameRecord){
        history.replaceState(history.state,'','#'+base);
        saved={depth:1,trail:[]};
        history.pushState({...history.state,recordDrawer:saved},'','#'+panelRoute(base,previous));
      }
      const trail=saved?.trail||[];
      const changed=panelRoute(base,record);
      if(changed===location.hash.slice(1)) {
        moveToSection(record);
        return;
      }
      commit(changed,sameRecord?{...saved,depth:saved?.depth||0,trail}:
        {depth:(saved?.depth||0)+1,trail:[...trail,currentHash()].slice(-5)},sameRecord);
      return;
    }
    openingTrigger=anchor?{anchor,href:anchor.getAttribute('href'),label:anchor.textContent.trim()}:null;
    const home=sameWorkspace(base,record)?base:kinds[record.kind][1];
    const replace=Boolean(previous&&base===home&&saved?.depth===1);
    if(base!==home)history.pushState(null,'','#'+home);
    commit(panelRoute(home,record),{depth:1,trail:[]},replace);
  }

  function follow(target) {
    const record=active()&&parse(target);
    if(!record||split(target)[1].has('open'))return false;
    const marker=root.querySelector('h2');
    if(!marker)return false;
    open(record,marker);
    return true;
  }

  function close() {
    if(!active())return;
    const depth=history.state?.recordDrawer?.depth||0;
    if(depth>0)history.go(-depth);
    else commit(withoutDrawer(currentHash()),null,true);
  }

  function catalogBack() {
    const saved=history.state?.recordDrawer;
    if(saved?.depth>0&&saved?.trail.length)history.back();
    else if(saved?.trail.length)commit(saved.trail.at(-1),{depth:0,trail:saved.trail.slice(0,-1)},true);
  }

  function restoreOrigin() {
    const selected=openingTrigger;
    openingTrigger=null;
    if(!selected)return;
    const row=selected.anchor.isConnected&&selected.anchor.getClientRects().length?selected.anchor:
      [...document.querySelectorAll('a[data-record-link]')].find(a=>a.getAttribute('href')===selected.href&&a.textContent.trim()===selected.label);
    (row||get('main-content').querySelector('h1'))?.focus({preventScroll:true});
  }

  function moveToSection(record) {
    if(!root.open)return;
    const targetId=record.detail.has('stage')&&record.section!=='analysis'?'pipeline-step-detail':anchors[record.kind]?.[record.section];
    const target=targetId&&root.querySelector('[id="'+targetId+'"]');
    if(!target)return;
    const region=root.querySelector('.record-preview-content');
    region.scrollTop+=target.getBoundingClientRect().top-region.getBoundingClientRect().top-12;
    const heading=target.querySelector('h2')||target;
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  }

  function sync() {
    rewriteLinks(get('main-content'));
    rewriteLinks(get('assistant-panel'));
    const record=active();
    if(!record) {
      if(root.open){
        root.close();
        root.innerHTML='';
        renderedKey='';
        document.body.removeAttribute('data-phone-record');
        restoreOrigin();
      }
      return;
    }
    const key=legacyRoute(record);
    const oldScroll=root.querySelector('.record-preview-content')?.scrollTop||0;
    const same=renderedKey===key;
    const info=recordContent(record);
    const canGoBack=Boolean(history.state?.recordDrawer?.trail?.length);
    const role=kinds[record.kind][0];
    const expand=legacyRoute(record,currentHash());
    root.innerHTML='<header class="record-preview-heading">'+
      (canGoBack?'<button class="btn icon-only" type="button" data-record-back aria-label="Previous record">'+icon('ChevronLeft')+'</button>':'')+
      '<div class="p7-record-identity"><div class="record-preview-reference">'+esc(role+' · '+(info?.reference||record.id))+
      '</div><h2 id="record-preview-title" tabindex="-1">'+esc(info?.title||'Record unavailable')+'</h2>'+
      (info?.subtitle?'<p>'+esc(info.subtitle)+'</p>':'')+'</div><div class="p7-record-tools">'+
      (info?'<a class="btn icon-only" data-open-full href="#'+esc(expand)+'" aria-label="Expand record" title="Expand record">'+expandIcon+'</a>':'')+
      '<button class="btn icon-only" type="button" data-record-close aria-label="Close record">'+icon('X')+'</button></div></header>'+
      '<div class="record-preview-content">'+(info?.body||'<p>This record is unavailable. Close the panel to continue.</p>')+'</div>'+
      (info?.actions?'<footer class="record-preview-actions" aria-label="Record actions">'+info.actions+'</footer>':'');
    if(root.open&&openedOnPhone!==phone.matches)root.close();
    if(!root.open) {
      openedOnPhone=phone.matches;
      if(openedOnPhone)root.showModal();
      else root.show();
    }
    document.body.toggleAttribute('data-phone-record',phone.matches);
    rewriteLinks(root);
    annotateWorkspaceData(root);
    if(same)root.querySelector('.record-preview-content').scrollTop=oldScroll;
    renderedKey=key;
    if(!same){
      const sequence=++changeSequence;
      requestAnimationFrame(()=>{
        if(!root.open||sequence!==changeSequence)return;
        root.querySelector('.record-preview-heading h2').focus({preventScroll:true});
        moveToSection(record);
      });
    }
    requestAnimationFrame(drawCharts);
  }

  function sameWorkspaceChange(previous) {
    if(catalogueAgentPage(location.hash))return false;
    return (params.has('open')||split(location.hash)[1].has('open'))&&withoutDrawer(previous)===withoutDrawer(location.hash);
  }

  function canReject(c) {
    if(c?.status!=='Needs review'||caseExecutionSession(c.id)||!assignedReviewerCanDecide(c))return false;
    if(window.settlementReview.owns(c.id))return window.settlementReview.eligible(c);
    return Boolean(window.genericCaseReview.owns(c)&&canReviewGenericCase(c));
  }

  function rejectDialog(id) {
    const c=caseById(id);
    if(!canReject(c))return;
    showDialog('Reject case',kv([['Case',esc(c.id+' · '+c.name)],['Assigned team',esc(c.owner)]])+
      '<form data-record-reject="'+esc(c.id)+'"><label class="pa-approval-field" for="record-rejection-reason"><span>Decision reason</span>'+
      '<textarea id="record-rejection-reason" name="reason" minlength="10" maxlength="500" rows="3" required></textarea></label>'+
      '<p class="pa-approval-error" role="alert"></p><div class="actions page-section"><button type="submit" class="btn danger">Confirm rejection</button>'+
      btn('Cancel','close-dialog')+'</div></form>');
    get('record-rejection-reason').focus();
  }

  function submitRejection(event) {
    const form=event.target;
    if(!form.matches('[data-record-reject]'))return;
    event.preventDefault();
    const c=caseById(form.dataset.recordReject), input=form.elements.reason;
    const reason=input.value.trim();
    if(!canReject(c))return;
    if(reason.length<10||reason.length>500){
      form.querySelector('[role="alert"]').textContent='Enter a reason between 10 and 500 characters.';
      input.focus();
      return;
    }
    const now=Date.now();
    const previous=state.overrides[c.id];
    const decisionKey=window.settlementReview.owns(c.id)?'settlementDecision':'genericDecision';
    try{
      const stored=JSON.parse(localStorage.getItem(stateKey)||'{}').overrides?.[c.id];
      if((stored?.[decisionKey]?.changedAt||null)!==(previous?.[decisionKey]?.changedAt||null)||
        (stored?.decision||null)!==(previous?.decision||null)){
        form.querySelector('[role="alert"]').textContent='This case changed in another tab. Reload the case before retrying.';
        return;
      }
    }catch{
      form.querySelector('[role="alert"]').textContent='Could not check browser storage. Try again before recording the decision.';
      return;
    }
    state.overrides[c.id]={...previous,status:'Resolved',decision:'Rejected',reviewer:presenterPerson().name,decisionReason:reason,
      receipt:null,resolvedAt:now,verifiedOutcome:true,[decisionKey]:{stage:'rejected',changedAt:now}};
    audit('Case rejected',c.id,'Rejected by the assigned reviewer. '+reason);
    persist();
    let saved;
    try{saved=JSON.parse(localStorage.getItem(stateKey)||'{}').overrides?.[c.id];}catch{}
    if(saved?.[decisionKey]?.changedAt!==now){
      if(previous)state.overrides[c.id]=previous;
      else delete state.overrides[c.id];
      state.audit.shift();
      toast('Could not save the decision. Check browser storage and retry.');
      return;
    }
    get('detail-dialog').close();
    go(caseReviewRoute(c.id));
    toast('Case '+c.id+' rejected');
  }

  root.addEventListener('cancel',event=>{event.preventDefault();close();});
  root.addEventListener('click',event=>{
    if(event.target.closest('[data-record-close]'))close();
    if(event.target.closest('[data-record-back]'))catalogBack();
  });
  root.addEventListener('change',event=>{
    if(!event.target.matches('[data-pipeline-attempt]'))return;
    const record=active();
    if(!record||record.kind!=='case')return;
    event.stopPropagation();
    record.detail.set('run',event.target.value);
    record.detail.delete('stage');
    record.section='execution';
    open(record,event.target);
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!root.open||get('detail-dialog').open||phone.matches)return;
    event.preventDefault();
    event.stopPropagation();
    close();
  },true);
  document.addEventListener('click',event=>{
    if(event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.defaultPrevented)return;
    const button=event.target.closest('[data-act="reject-record-open"]');
    if(button){event.stopPropagation();rejectDialog(button.dataset.arg);return;}
    const anchor=event.target.closest('a[href^="#"]');
    if(!anchor||anchor.hasAttribute('data-open-full')||anchor.hasAttribute('download')||anchor.target)return;
    const original=anchor.dataset.recordLink||anchor.hash.slice(1), record=parse(original);
    if(!record)return;
    if(!root.contains(anchor)&&!split(original)[1].has('open')&&tab===record.kind&&sub===record.id)return;
    event.preventDefault();
    event.stopPropagation();
    if(get('detail-dialog').open)get('detail-dialog').close();
    open(record,anchor);
  },true);
  document.addEventListener('submit',submitRejection,true);
  phone.addEventListener('change',sync);

  window.recordPreview={sync,sameWorkspaceChange,follow,href,close,exists,fullPage,canReject,rewriteLinks,catalogueAgentPage};
})();
