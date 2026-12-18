'use strict';

(() => {
  const root = get('record-preview-dialog');
  let trigger = null;
  let restoreFocus = true;
  const specs = {case:'Bank case',run:'Agent run',agent:'Professional agent',connector:'Bank connection'};
  const recordBadge = (value,tone) => badge(value || 'Unavailable',tone);
  const field = (name,value) => [name,esc(value ?? 'Unavailable')];
  const qualifiedStaff = () => state.role!=='Leadership';

  function summary(kind,id) {
    if(kind==='case'){
      const c=caseById(id);
      if(!c)return null;
      const a=agent(c.agent);
      const owner=reviewerForCase(c);
      const related=allRuns().filter(run=>run.caseId===c.id);
      const canDecide=c.status==='Needs review'&&assignedReviewerCanDecide(c);
      const built=window.phase5Builder.ownsCase(c);
      const action=!canDecide?'':homeWorkspace(tab)!=='cases'?
        actionLink('Open decision','case/'+c.id+'/approvals','primary'):
        built?btn('Approve','p5b-review-open',c.id,'primary')+btn('Return','p5b-review-open',c.id+'|return'):
        btn('Review decision','review-case',c.id,'primary');
      return {title:c.name,status:recordBadge(c.status),description:c.summary,
        facts:[field('Assigned to',owner?.name||c.owner),field('Team',c.owner),field('Function',branch(c.branch)?.short),
         field('Agent',a?.name),field('Deadline',knownDeadline(c)?at(c.deadline)+' · '+time(c.deadline)+' IST':'No deadline recorded'),
         field('Linked attempts',related.length)],action};
    }
    if(kind==='run'){
      const r=allRuns().find(item=>item.id===id);
      if(!r)return null;
      const c=caseById(r.caseId), a=agent(r.agent), co=connector(r.connector);
      const status=technicalRunStatus(r);
      const canRetry=qualifiedStaff()&&c&&a&&!r.stageLabel&&['Failed','Blocked'].includes(status);
      return {title:a?.name||'Execution attempt',status:recordBadge(status),description:r.result?.summary||'Technical execution record',
        facts:[field('Case',c?.id||r.caseId||'No case link'),field('Bank system',co?.name),field('Model',r.model),
         field('Started',at(r.at)+' · '+time(r.at)+' IST'),field('Elapsed time',Number.isFinite(r.ms)?number(r.ms)+' ms':'Unavailable'),
         field('Estimated cost',Number.isFinite(r.cost)?rupee(r.cost):'Unavailable')],
        action:canRetry?btn('Retry','replay-info',r.id,'primary'):actionLink('Open trace','run/'+r.id+'/trace','primary')};
    }
    if(kind==='agent'){
      const a=agent(id);
      if(!a)return null;
      const lifecycle=deployment(id);
      const risk=window.phase5Risk?.forAgent(id,context());
      const ready=a.dependencies.filter(id=>connector(id)?.health==='Healthy').length;
      return {title:a.name,status:recordBadge(lifecycle),description:a.summary,
        facts:[field('Function',branch(a.branch)?.short),field('Bank approver',a.approval),
         field('Source connections',ready+' of '+a.dependencies.length+' healthy'),field('Decision boundary',a.exception),
         ...(risk?[field('Operational risk',risk.tier+' · '+risk.score+'/100')]:[])],
        action:a.builtByBank&&a.draftRoute?actionLink('Open agent draft',a.draftRoute,'primary'):
         qualifiedStaff()?btn(lifecycle==='Active'?'Manage deployment':'Deploy','agent-deploy',id,'primary'):''};
    }
    if(kind==='connector'){
      const c=connector(id);
      if(!c)return null;
      return {title:c.name,status:recordBadge(c.health),description:c.summary,
        facts:[field('Bank owner',c.owner),field('Provider',c.provider),field('Last report',c.ago),
         field('Typical elapsed time',c.latency?number(c.latency)+' ms':'Unavailable'),
         field('Dependent agents',catalogueAgents().filter(a=>a.dependencies.includes(c.id)).length)],
        action:qualifiedStaff()?btn('Run check','integration-test',c.id,'primary'):''};
    }
    return null;
  }

  function close(restore=true) {
    if(!root.open)return;
    restoreFocus=restore;
    root.close();
  }

  function restoreOrigin() {
    const selected=trigger;
    trigger=null;
    if(!restoreFocus||!selected)return;
    const current=selected.anchor.isConnected?selected.anchor:
      document.querySelector('main a[href="'+CSS.escape(selected.href)+'"]');
    (current||document.querySelector('main h1'))?.focus({preventScroll:true});
  }

  function open(kind,id,anchor) {
    const info=summary(kind,id);
    if(!info)return false;
    restoreFocus=true;
    trigger={anchor,href:anchor.getAttribute('href')};
    const path=kind+'/'+id;
    const resolved=originForRecord({hash:'#'+path},currentHash());
    root.innerHTML='<header class="record-preview-heading"><div><div class="record-preview-reference">'+
      esc(specs[kind])+' · '+esc(id)+'</div><h2 id="record-preview-title" tabindex="-1">'+esc(info.title)+'</h2></div>'+
      '<button type="button" class="btn icon-only" data-preview-close aria-label="Close record preview">'+icon('X')+'</button></header>'+
      '<div class="record-preview-content">'+info.status+'<p>'+esc(info.description||'')+'</p>'+kv(info.facts)+'</div>'+
      '<footer class="record-preview-actions">'+info.action+actionLink('Open full page',resolved)+
      '</footer>';
    if(!root.open)root.showModal();
    root.querySelector('h2').focus({preventScroll:true});
    return true;
  }

  root.addEventListener('close',restoreOrigin);
  root.addEventListener('click',event=>{
    if(event.target===root||event.target.closest('[data-preview-close]'))close();
  });
  document.addEventListener('click',event=>{
    if(event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.defaultPrevented)return;
    const anchor=event.target.closest('a[href^="#"]');
    if(!anchor){
      if(event.target.closest('#record-preview-dialog [data-act]'))close();
      return;
    }
    if(anchor.hasAttribute('download')||anchor.target)return;
    const [kind,id]=anchor.hash.slice(1).split('?')[0].split('/');
    if(!Object.hasOwn(specs,kind)||!id)return;
    if(anchor.closest('#record-preview-dialog')){
      anchor.href='#'+originForRecord(anchor,currentHash());
      close(false);
      return;
    }
    if((anchor.closest('main table')||anchor.hasAttribute('data-record-preview'))&&!anchor.hasAttribute('data-open-full')){
      if(open(kind,id,anchor)){
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    const origin=originForRecord(anchor,currentHash());
    if(origin!==anchor.hash.slice(1))anchor.href='#'+origin;
  },true);
  window.recordPreview={close};
})();
