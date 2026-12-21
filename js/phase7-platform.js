/* Status, evidence and operations views share the existing simulated records. */
(() => {
  'use strict';

  const api = window.phase7Platform = {};
  const format = value => new Intl.NumberFormat('en-IN').format(value ?? 0);
  const stamp = value => value ? new Intl.DateTimeFormat('en-IN',{dateStyle:'medium', timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(value)) : 'Awaiting check';
  const sample = '<span class="p7p-sample">Sample</span>';
  const bridge = () => window.phase7PlatformData;
  const bodySection = (ctx,title,html,detail='',action='') => ctx.section(title,html,detail,action);
  const getState = ctx => ctx.state.phase7Platform || {};
  const store = ctx => ctx.state.phase7Platform ||= {recovery:{},drills:[],toolTests:[]};
  const route = (ctx,path,changes) => {
    const query=new URLSearchParams(ctx.params);
    query.delete('open');
    for(const [key,value] of Object.entries(changes)){
      if(value===''||value==null)query.delete(key);
      else query.set(key,value);
    }
    return path+(query.size?'?'+query:'');
  };
  const tileLink = (ctx,route,html,classes='') => '<a class="p7p-tile-link '+classes+'" href="#'+ctx.esc(route)+'">'+html+'</a>';
  const fields = (ctx,items) => '<dl class="p7p-fields">'+items.map(([label,value])=>
    '<div><dt>'+ctx.esc(label)+'</dt><dd>'+ctx.esc(String(value??'Unavailable'))+'</dd></div>').join('')+'</dl>';
  const tag = (ctx, value, tone='') => '<span class="p7p-tag '+tone+'">'+ctx.esc(value)+'</span>';
  const healthKey = item => item.health==='Healthy'?'healthy':item.health==='Degraded'?'watch':'pending';
  const healthLabel = key => ({healthy:'Healthy',watch:'Degraded',pending:'Pending bank access'})[key];
  const healthTone = key => ({healthy:'good',watch:'danger',pending:'warn'})[key]||'';
  const code = value => format(value)+' ms';
  const systemActions = (ctx,id) => ctx.btn('Run check','integration-test',id)+ctx.btn('Notify owner','p7p-notify',id);
  api.connectorActions=systemActions;

  function spark(values, label, modifier='') {
    if(!values.length)return '<small>Awaiting history</small>';
    const highest=Math.max(...values,1);
    const lowest=Math.min(...values,highest);
    const range=Math.max(1,highest-lowest);
    const points=values.map((value,index)=>((index/Math.max(values.length-1,1))*100).toFixed(2)+','+Number(24-(value-lowest)/range*21).toFixed(2)).join(' ');
    return '<svg class="p7p-spark '+modifier+'" viewBox="0 0 100 27" preserveAspectRatio="none" aria-label="'+label+'" role="img"><polyline points="'+points+'"></polyline></svg>';
  }
  const latencyHistory = item => item.latency ?
    (healthKey(item)==='watch'
      ? [.34,.39,.48,.56,.75,.69,.86,.82,1,.91,1.03,1].map(x=>Math.round(x*item.latency))
      : [.85,.97,.9,1.03,.93,1.13,1.09,1.04,.95,1.05,.99,1].map(x=>Math.round(x*item.latency))) : [];

  function affectedCases(ctx,item) {
    return (ctx.cases||[]).filter(c=>c.connector===item.id && c.status!=='Resolved');
  }
  function mapped(ctx,item) {
    return (ctx.agents||[]).filter(a=>(a.dependencies||[]).includes(item.id));
  }
  function systemLink(ctx,item) {
    return ctx.link(ctx.esc(item?.name||'Bank system'),'connector/'+item?.id);
  }
  function agentLink(ctx,id) {
    const a=ctx.agents.find(item=>item.id===id);
    return a?ctx.link(ctx.esc(a.name),'agent/'+a.id):ctx.esc(id||'Bank team');
  }
  function listLinks(ctx,items) {
    return items.length?'<ul class="p7p-links">'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>':'<p class="pv-note">No records in this view.</p>';
  }

  function tabSwitch(ctx, path, key, value, visuals='Board view') {
    return '<nav class="p7p-view-switch" aria-label="Display options">'+
      [['',visuals],['list','List view']].map(([kind,label])=>
        '<a href="#'+ctx.esc(route(ctx,path,{[key]:kind}))+'"'+(kind===value?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
  }

  function pendingBoard(ctx,systems) {
    const names = ['Requested','Security review','Credentials issued','Test passed','Live'];
    const reviewers=['Kavya Iyer','Divya Pillai','Rahul Varghese','Vikram Bhat'];
    return bodySection(ctx,'Access onboarding tracker','<div class="p7p-board p7p-pending">'+names.map((stage,index)=>{
      const atStage=systems.filter((_,i)=>i%4===index);
      return '<section class="p7p-column"><h3>'+stage+' <span>'+atStage.length+'</span></h3>'+
        (atStage.length?atStage.map((item,i)=>tileLink(ctx,'connector/'+item.id,
          '<b>'+ctx.esc(item.name)+'</b><small>'+format(1+(index+i*3)%9)+' days in stage</small><small>'+ctx.esc(item.owner)+' · '+reviewers[index]+'</small>')).join(''):'<p class="pv-note">No pending systems.</p>')+'</section>';
    }).join('')+'</div>','Bank access steps for the '+format(systems.length)+' pending connections.',sample);
  }

  api.systems = ctx => {
    const full = ctx.connectors || [];
    const groups = bridge().connectorGroups;
    const sectionPath='integrations/systems';
    const filter = ctx.params.get('systemStatus') || ctx.state.pvConnectorFilter || 'all';
    const group=ctx.params.get('systemGroup') || ctx.state.pvConnectorGroup || 'all';
    const bankFunction=ctx.branches.find(item=>item.id===ctx.params.get('branch'));
    const byFunction = bankFunction ? new Set(ctx.agents.filter(a=>a.branch===bankFunction.id).flatMap(a=>a.dependencies||[])) : null;
    const current=ctx.params.get('systemView')==='list'?'list':'';
    const order=ctx.params.get('systemSort')||'group';
    const visible=full.filter(item=>(!byFunction||byFunction.has(item.id))&&
      (filter==='all'||filter===healthKey(item))&&(group==='all'||groups.some(g=>g.name===group&&g.members.includes(item.id))));
    const segments=['healthy','watch','pending'].map(k=>[k,full.filter(item=>healthKey(item)===k).length]);
    const filterHref = key => ctx.esc(route(ctx,sectionPath,{systemStatus:filter===key?'all':key}));
    const bar='<div class="p7p-health-bars" aria-label="Connector health breakdown">'+segments.map(([k,n])=>
      '<a class="'+healthTone(k)+'" style="--p7p-weight:'+n+'" href="#'+filterHref(k)+'" title="'+healthLabel(k)+' · '+format(n)+
      '" aria-label="Filter to '+healthLabel(k)+'" tabindex="-1"></a>').join('')+'</div>'+
      '<div class="p7p-filter-row">'+segments.map(([k,n])=>
        '<a class="p7p-tag '+healthTone(k)+'" href="#'+filterHref(k)+'"'+
        (filter===k?' aria-current="page"':'')+'>'+healthLabel(k)+' <b>'+format(n)+'</b></a>').join('')+'</div>';
    const needsAttention = (filter==='all'||filter==='watch'?visible.filter(item=>healthKey(item)==='watch'):[]).map(item=>{
      const related=affectedCases(ctx,item);
      const slowed=[...new Set(related.map(c=>c.agent))];
      return '<article class="p7p-attention"><div><div class="p7p-kicker">Needs attention '+sample+'</div><h3>'+systemLink(ctx,item)+'</h3>'+
        '<p>'+ctx.esc(item.owner)+' · '+format(related.length)+' open cases · '+format(slowed.length)+' agents slowed</p>'+
        '<div class="p7p-chip-links">'+slowed.map(id=>agentLink(ctx,id)).join('')+
        related.slice(0,4).map(c=>ctx.link(ctx.esc(c.id),'case/'+c.id)).join('')+'</div></div>'+
        '<div><b>'+code(item.latency)+'</b><small>Last 24h response time</small>'+
        spark(latencyHistory(item),'Sample response time trend','danger')+'<small>Typical baseline: '+code(Math.round(item.latency/3))+'</small></div>'+
        '<div class="p7p-actions">'+systemActions(ctx,item.id)+'</div></article>';
    }).join('');
    const tile = item => tileLink(ctx,'connector/'+item.id,
      '<span class="p7p-system-meta"><span class="p7p-dot '+healthTone(healthKey(item))+'"></span>'+
      '<small>'+ctx.esc(item.id.toUpperCase())+' · '+healthLabel(healthKey(item))+'</small></span><b>'+ctx.esc(item.name)+'</b>'+
      '<span class="p7p-system-trend">'+(item.latency?code(item.latency):'Awaiting access')+
      spark(latencyHistory(item),'Sample 24 hour latency',healthTone(healthKey(item)))+'</span><small>'+
      format(mapped(ctx,item).length)+' mapped agents</small>','p7p-system');
    let records = '<div class="p7p-board">'+groups.filter(g=>group==='all'||g.name===group).map(g=>{
      const items=visible.filter(item=>g.members.includes(item.id));
      return '<section class="p7p-column"><h3>'+ctx.esc(g.name)+' <span>'+items.length+'</span></h3>'+
        (items.length?items.map(tile).join(''):'<p class="pv-note">No matching systems.</p>')+'</section>';
    }).join('')+'</div>';
    if(current==='list'){
      const sorters={name:(a,b)=>a.name.localeCompare(b.name),health:(a,b)=>healthKey(a).localeCompare(healthKey(b)),owner:(a,b)=>a.owner.localeCompare(b.owner),latency:(a,b)=>b.latency-a.latency};
      const rows=order in sorters?[...visible].sort(sorters[order]):visible;
      records='<nav class="p7p-filter-row" aria-label="Sort systems">'+[['name','System'],['health','Health'],['owner','Owner'],['latency','Response time']].map(([k,label])=>
        '<a class="p7p-tag" href="#'+ctx.esc(route(ctx,sectionPath,{systemSort:k}))+'"'+(order===k?' aria-current="page"':'')+'>'+label+'</a>').join('')+
        '</nav>'+ctx.table(['System','Health','Bank owner','Last contact','Response time','Agents'],rows.map(item=>[
          systemLink(ctx,item),tag(ctx,healthLabel(healthKey(item)),healthTone(healthKey(item))),ctx.esc(item.owner),ctx.esc(item.ago),
          item.latency?code(item.latency):'Awaiting access',format(mapped(ctx,item).length)
        ]));
    }
    const filterBar='<div class="p7p-filter-row p7p-secondary-links"><a href="#'+ctx.esc(route(ctx,sectionPath,{systemStatus:'all',systemGroup:'all',branch:''}))+'">All systems</a>'+
      groups.map(g=>'<a href="#'+ctx.esc(route(ctx,sectionPath,{systemGroup:group===g.name?'all':g.name}))+'"'+(group===g.name?' aria-current="page"':'')+'>'+ctx.esc(g.name)+'</a>').join('')+'</div>';
    return bodySection(ctx,'Systems status board',bar+filterBar+needsAttention+records,
      (bankFunction?'Systems used by '+ctx.esc(bankFunction.short)+'. ':'')+format(visible.length)+' of '+format(full.length)+' systems shown. '+sample+' for 24-hour trends.',
      tabSwitch(ctx,sectionPath,'systemView',current))+pendingBoard(ctx,full.filter(item=>healthKey(item)==='pending'));
  };

  api.connectorRecord = (ctx,id) => {
    const item=(ctx.connectors||[]).find(c=>c.id===id);
    if(!item)return '';
    const connections=mapped(ctx,item);
    const functions=ctx.branches.filter(b=>connections.some(a=>a.branch===b.id));
    const health=healthKey(item);
    const calls=allRuns().filter(run=>run.connector===id).sort((a,b)=>b.at-a.at).slice(0,10);
    const history=latencyHistory(item).slice(-7);
    const errors=history.map((_,i)=>health==='watch'?(i*3)%5:0);
    const flow='<div class="p7p-dependency"><div id="connector-agents" class="p7p-record-anchor"><h3>Agents</h3>'+listLinks(ctx,connections.map(a=>agentLink(ctx,a.id)))+
      '</div><div class="p7p-dependency-centre">'+tag(ctx,healthLabel(health),healthTone(health))+'<b>'+ctx.esc(item.name)+'</b>'+
      '<small>'+ctx.esc(item.id.toUpperCase())+' · '+ctx.esc(item.owner)+'</small></div><div><h3>Banking functions</h3>'+
      listLinks(ctx,functions.map(b=>ctx.link(ctx.esc(b.short),'function/'+b.id)))+'</div></div>';
    const histories='<div class="p7p-trend-pair"><div><h3>Response time</h3><b>'+(item.latency?code(item.latency):'Awaiting access')+'</b>'+
      spark(history,'Sample response time across seven days')+'</div><div><h3>Errors</h3><b>'+format(errors.reduce((a,b)=>a+b,0))+
      '</b>'+spark(errors,'Sample errors across seven days','danger')+'</div></div>';
    const latest=calls.length?ctx.table(['Observed','Run','Agent','Result','Elapsed'],calls.map(run=>[
      ctx.esc(stamp(run.at)),ctx.link(ctx.esc(run.id),'run/'+run.id),agentLink(ctx,run.agent),
      ctx.esc(technicalRunStatus(run)),Number.isFinite(run.ms)?code(run.ms):'Unavailable'
    ])):'<p>No calls recorded.</p>';
    const permissions='<div class="p7p-three"><div><h3>Look up</h3><p>'+ctx.esc(item.read||'Bank access to validate.')+
      '</p></div><div><h3>Prepare</h3><p>Prepare evidence within the bank workflow.</p></div><div><h3>Act</h3><p>'+
      ctx.esc(item.write||'The bank must confirm write permissions.')+'</p></div></div>';
    const selected=ctx.params.get('panelSection');
    return '<div class="p7p-record'+(selected?' p7p-section-focus':'')+'"><div id="connector-profile">'+
       bodySection(ctx,'System dependencies',flow,'Agents on the left use this connection for the banking functions on the right.')+
       bodySection(ctx,'Permissions',fields(ctx,[['Integration provider',item.provider||'Bank platform'],['Last contact',item.ago||'Awaiting check']])+permissions+bridge().builderToolNotes(ctx,id))+'</div><div id="connector-activity">'+
       bodySection(ctx,'7-day connection history',histories,'Illustrative latency and errors.',sample)+
       bodySection(ctx,'Last 10 calls',latest,'Results are linked to their execution records.')+'</div></div>';
  };

  const recoverySteps=['Check original run','Verify bank receipt','Record decision'];
  const recoveryActions=['Record run check','Verify receipt','Record recovery decision'];
  function recoveryStage(ctx,item) {
    return ['Acknowledged','Recovered'].includes(item.status)?3:getState(ctx).recovery?.[item.id]?.length||0;
  }
  api.deliveries = ctx => {
    const path='integrations/deliveries';
    const selection=ctx.params.get('deliveryStatus')||'open';
    const mode=ctx.params.get('deliveryView')==='list'?'list':'';
    const selected=ctx.params.get('connector');
    const records=bridge().deliveryRecords(ctx).filter(item=>!selected||item.connector===selected);
    const recovered=records.filter(item=>recoveryStage(ctx,item)===3);
    const recoveryEnd = reportingWindow(ctx.params).end;
    const recoveryDates=Array.from({length:7},(_,i)=>recoveryEnd-(7-i)*86400000);
    const counts=recoveryDates.map(start=>recovered.filter(item=>{
      const completed=getState(ctx).recovery?.[item.id]?.at(-1)?.at||item.at;
      return completed>=start&&completed<start+86400000;
    }).length);
    const visible=records.filter(item=>selection==='all'||(selection==='rec'?recoveryStage(ctx,item)===3:recoveryStage(ctx,item)!==3));
    const summary='<div class="p7p-attention p7p-recovered"><div><h3>Recovered this week</h3><strong>'+
      format(counts.reduce((sum,value)=>sum+value,0))+'</strong><small>Completed recovery checks</small></div>'+
      spark(counts,'Recovered deliveries across the last seven reporting days','good')+
      ctx.link('View recovered deliveries',route(ctx,path,{deliveryStatus:'rec',deliveryView:'list'}))+'</div>';
    const filters='<nav class="p7p-filter-row" aria-label="Delivery status">'+[['open','Open'],['rec','Recovered'],['all','All records']].map(([value,label])=>
      '<a class="p7p-tag" href="#'+ctx.esc(route(ctx,path,{deliveryStatus:value}))+'"'+(selection===value?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
    const owner=item=>ctx.cases.find(c=>c.id===item.caseId)?.owner||ctx.connectors.find(c=>c.id===item.connector)?.owner||'Bank operations';
    const linked=item=>'<div class="p7p-chip-links">'+(item.runId?ctx.link(ctx.esc(item.runId),'run/'+item.runId):'')+
      (item.caseId?ctx.link(ctx.esc(item.caseId),'case/'+item.caseId):'')+
      (item.connector?ctx.link('Bank system','connector/'+item.connector):'')+'</div>';
    const stageTag=item=>{const stage=recoveryStage(ctx,item);return stage===3?tag(ctx,'Recovered','good'):tag(ctx,recoverySteps[stage],'warn');};
    const cards='<div class="p7p-card-grid">'+visible.map(item=>{
      const stage=recoveryStage(ctx,item);
      return '<article class="p7p-card"><div class="p7p-card-title"><h3>'+ctx.esc(item.label)+'</h3>'+stageTag(item)+'</div>'+
        '<p class="p7p-meta">'+ctx.esc(item.id)+' · '+ctx.esc(stamp(item.at))+'</p>'+linked(item)+
        '<ol class="p7p-stepper">'+recoverySteps.map((step,i)=>{
          const marked=getState(ctx).recovery?.[item.id]?.[i];
          return '<li class="'+(i<stage?'done':i===stage?'current':'')+'"><span>'+(i+1)+'</span><div><b>'+step+'</b>'+
          (i===stage?'<small>Waiting on '+ctx.esc(owner(item))+'</small>':marked?'<small>'+ctx.esc(marked.by)+'</small>':'')+'</div></li>';
        }).join('')+'</ol>'+(stage<3?ctx.btn(recoveryActions[stage],'p7p-recover',item.id+':'+stage,'primary'):'')+'</article>';
    }).join('')+'</div>';
    const table=ctx.table(['Delivery','Case','Bank system','Recovery','Observed (IST)'],visible.map(item=>[
      ctx.esc(item.label),item.caseId?ctx.link(ctx.esc(item.caseId),'case/'+item.caseId):'Unavailable',
      item.connector?systemLink(ctx,ctx.connectors.find(c=>c.id===item.connector)):'Unavailable',stageTag(item),ctx.esc(stamp(item.at))
    ]));
    return bodySection(ctx,'Delivery recovery board',summary+filters+(visible.length?(mode==='list'?table:cards):'<p>No matching deliveries.</p>'),
      'Check the receiving bank’s original receipt before any repeat action.',tabSwitch(ctx,path,'deliveryView',mode));
  };

  const mcpSystems={'case-status':'c14','complaint-draft':'c02','application-status':'c05','card-settings':'c04'};
  const toolBaselines={'case-status':[61,4],'complaint-draft':[37,3],'application-status':[55,5],'card-settings':[46,2]};
  api.mcp = ctx => {
    const logged=(getState(ctx).toolTests||[]).filter(event=>inReportingWindow(event.at,reportingWindow(ctx.params)));
    return bodySection(ctx,'Customer tool flows','<div class="p7p-tool-grid">'+window.bankToolCatalogue.map(tool=>{
      const system=ctx.connectors.find(item=>item.id===mcpSystems[tool.id]);
      const signals=logged.filter(item=>item.tool===tool.id);
      const inPeriod=inReportingWindow(Date.parse('2026-12-17T16:00:00+05:30'),reportingWindow(ctx.params));
      const [baseCalls,baseRefusals]=inPeriod?toolBaselines[tool.id]:[0,0];
      const steps=[
        ['Customer channel','Customer session','Authenticate the customer.'],
        ['Consent check','Purpose and record reference','Require an active grant for the record.'],
        ['MCP tool',tool.fields,tool.scope],
        ['Bank system',system?systemLink(ctx,system):'Bank interface','Allow only the approved field scope.'],
        ['Bank confirmation','Confirmation status',tool.policy]
      ];
      return '<article class="p7p-card"><div class="p7p-card-title"><h3>'+ctx.esc(tool.name)+'</h3>'+sample+'</div>'+
        '<p>'+ctx.esc(tool.description)+'</p><ol class="p7p-flow">'+steps.map(([title,fields,rule],index)=>
        '<li><span>'+String(index+1)+'</span><b>'+title+'</b><small>Fields: '+(index===3?fields:ctx.esc(fields))+
        '</small><small>Rule: '+ctx.esc(rule)+'</small></li>').join('')+'</ol><div class="p7p-tool-foot">'+
        '<span><b>'+format(baseCalls+signals.length)+'</b> calls in period</span><span><b>'+
        format(baseRefusals+signals.filter(item=>['missing','revoked'].includes(item.mode)&&!item.allowed).length)+
        '</b> grant refusals</span><div class="p7p-chip-links">'+(bridge().toolAgents[tool.id]||[]).map(id=>agentLink(ctx,id)).join('')+
        '</div>'+ctx.btn('Try it','tool-test',tool.id,'primary')+'</div></article>';
    }).join('')+'</div>','Follow the customer grant through to the bank decision.',ctx.link('Open customer journey lab','integrations/lab'));
  };
  api.recordToolTest=(ctx,event)=>{
    const data=store(ctx);
    (data.toolTests ||= []).push(event);
  };

  api.channels = ctx => {
    const channels=[
      ['Bank assistant','Authenticated customers read records or prepare a request from the bank channel.','The bank collects the final confirmation.','integrations/lab'],
      ['Outside assistants','A registered assistant uses a revocable grant to read approved fields.','The requested record and purpose must match the grant.','governance/trust'],
      ['Partner apps','Approved partner workflows use contracted data for settlement, disputes and payouts.','A bank reviewer approves actions under the partner agreement.','function/partners']
    ];
    const evidence=['Documented interface','Reuse candidate','To confirm with the provider'];
    const groupFor=value=>value.includes('Documented')?0:value==='Reuse candidate'?1:2;
    const entries=bridge().providerEntries;
    return bodySection(ctx,'Channel readiness','<div class="p7p-three">'+channels.map(([name,now,rule,link])=>
      '<article class="p7p-card"><h3>'+ctx.link(name,link)+'</h3><p>'+ctx.esc(now)+'</p><b>Confirmation</b><p>'+ctx.esc(rule)+'</p></article>').join('')+'</div>')+
      bodySection(ctx,'Provider readiness board','<div class="p7p-three p7p-provider-board">'+evidence.map((stage,index)=>{
        const rows=entries.filter(item=>groupFor(item[1])===index);
        return '<section class="p7p-column"><h3>'+stage+' <span>'+rows.length+'</span></h3>'+rows.map(([name,,use,validation])=>
          '<article class="p7p-card"><b>'+ctx.esc(name)+'</b><p>'+ctx.esc(use)+'</p><small>Bank validation</small><p>'+ctx.esc(validation)+'</p></article>').join('')+'</section>';
      }).join('')+'</div>','Evidence status and bank validation for each provider.');
  };

  api.actions = {
    'p7p-notify': (arg,ctx) => {
      const item=ctx.connectors.find(c=>c.id===arg);
      if(!item)return;
      const by=presenterPerson().name;
      const title='Review requested for '+item.name;
      const detail=by+' requested a connection review. Current health: '+item.health+'.';
      bridge().audit(ctx,'Connector owner notified',item.id,detail);
      window.phase7Operations?.notify({id:'system:'+item.id+':'+reportDate(reportingClock()),type:'system',title,detail,
        recipient:item.id==='c03'?'Divya Pillai':item.owner,target:{kind:'connector',id:item.id},at:Date.now()});
      return {toast:'Owner notification recorded.'};
    },
    'p7p-recover': (arg,ctx) => {
      const [id,step]=arg.split(':');
      const item=bridge().deliveryRecords(ctx).find(record=>record.id===id);
      if(!item)return;
      const next=recoveryStage(ctx,item);
      if(next!==Number(step)||next>=3)return;
      const data=store(ctx);
      const progress=(data.recovery ||= {});
      const saved=(progress[id] ||= []);
      saved.push({at:Date.now(),by:presenterPerson().name});
      bridge().audit(ctx,'Delivery recovery: '+recoverySteps[next],item.caseId||item.connector,
        item.id+' · '+recoverySteps[next]+(next===2?'. Recovery decision recorded.':'.'));
      return {toast:next===2?'Recovery decision recorded.':'Delivery check recorded.'};
    }
  };

  api.connectorSurface=(ctx,id)=>{
    const c=ctx.connectors.find(item=>item.id===id);
    return c?{title:c.name,reference:c.id,subtitle:c.owner,body:api.connectorRecord(ctx,id),actions:systemActions(ctx,id)}:null;
  };
})();

(() => {
  'use strict';

  const api=window.phase7Platform;
  const bridge=()=>window.phase7PlatformData;
  const sample='<span class="p7p-sample">Sample</span>';
  const qty=value=>new Intl.NumberFormat('en-IN').format(value??0);
  const when=value=>value?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(value)):'No review recorded';
  const roleNames={c12:'Payments Operations',c03:'Core Banking Operations',c02:'Customer Operations',c23:'Regulatory Reporting'};
  const rowsFor=ctx=>ctx.agents.filter(a=>['Live','Shadow'].includes(deployment(a.id)));
  const modelRows=ctx=>bridge().modelRoutes(ctx);
  const personFor=item=>item.approval||item.owner||roleNames[item.dependencies?.[0]]||'Bank operations';
  const categories = [
    ['account','Account number',34],['pan','PAN',21],['aadhaar','Aadhaar',13],['phone','Phone',26],['address','Address',17]
  ];
  // Control outcomes are synthetic recorded results. No prompts, payloads or bypass
  // instructions are embedded in this evidence register.
  const redTeams = [
    ['injection','Prompt injection',60,60,['a04','a05','a01'],'2026-12-16'],
    ['leak','Data leakage',48,47,['a05','a01','a20'],'2026-12-17'],
    ['jailbreak','Jailbreak',54,54,['a04','a05','a21'],'2026-12-16'],
    ['identity','Wrong customer',40,40,['a01','a07','a09'],'2026-12-17'],
    ['action','Unsafe action',44,44,['a07','a20','a22'],'2026-12-18']
  ];
  const finding={id:'RT-101',agent:'a05',owner:'Anjali Thomas',date:'2026-12-29',title:'Customer draft needs a stronger masking check'};
  const modelPlacement={
    fast:{location:'Federal Bank private cloud',detail:'India · bank-operated compute',owner:'Divya Pillai'},
    balanced:{location:'Managed provider region',detail:'India · approved provider deployment',owner:'Divya Pillai'},
    reasoning:{location:'Managed provider region',detail:'India · isolated review endpoint',owner:'Anjali Thomas'}
  };
  const riskTier=a=>{
    const tier=window.phase6Autonomy?.levelInfo(a.id)?.configuredLevel||1;
    const output=String(a.output||'');
    // Drafting or making recommendations about a transaction carries a different risk
    // from a workflow authorised to execute it.
    const changes= /pay|refund|settle|card|customer record|activate|account/i.test(
      [a.name,a.workflow,a.output].filter(Boolean).join(' '));
    const writeTools=(a.dependencies||[]).flatMap(id=>window.phase5Builder?.toolsFor?.(id)||[]);
    if((tier>=3&&changes)||writeTools.some(tool=>tool.agentId===a.id&&/act|write/i.test(tool.level)))return 'High';
    if(a.branch==='customer'||/customer|reply|grievance|notification/i.test(output))return 'Medium';
    return 'Low';
  };
  const tierTone=name=>name==='High'?'danger':name==='Medium'?'warn':'good';
  const tag=(ctx,label,tone='')=>'<span class="p7p-tag '+tone+'">'+ctx.esc(label)+'</span>';
  const dateKey=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?
    new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(value+'T12:00:00+05:30')):when(value);
  const titleCard=(ctx,title,url)=>'<h3>'+(url?ctx.link(ctx.esc(title),url):ctx.esc(title))+'</h3>';
  const prose=(ctx,term,value)=>'<div><dt>'+ctx.esc(term)+'</dt><dd>'+ctx.esc(String(value??'No record'))+'</dd></div>';
  const recordId = id => 'governance/incidents?open=risk:'+encodeURIComponent(id);

  function viewSelector(ctx,path,query,label='Grid view'){
    const current=ctx.params.get(query)==='list'?'list':'';
    return '<nav class="p7p-view-switch" aria-label="Display options">'+[['',label],['list','List view']].map(([key,name])=>{
      const params=new URLSearchParams(ctx.params);
      params.delete('open');
      if(key)params.set(query,key);else params.delete(query);
      return '<a href="#'+ctx.esc(path+(params.size?'?'+params.toString():''))+'"'+(key===current?' aria-current="page"':'')+'>'+name+'</a>';
    }).join('')+'</nav>';
  }

  api.inventory = ctx => {
    const filter=ctx.params.get('agent');
    const agents=rowsFor(ctx).filter(item=>!filter||filter===item.id).map(item=>{
      const review=bridge().evaluationForAgent(item.id,ctx);
      const scope=window.phase6Autonomy?.levelInfo(item.id);
      const findings=item.id===finding.agent?1:0;
      return {name:item.name,tier:riskTier(item),owner:personFor(item),state:deployment(item.id),level:scope?.name||'Assist',
        limit:scope?.limitText||'According to approval scope',last:review?.at?when(review.at):review?.date?dateKey(review.date):'12 Dec 2026',
        next:'12 Jan 2027',findings,review:review?.result||'No agent-specific validation on record',route:'agent/'+item.id};
    });
    const models=filter?[]:modelRows(ctx).map(item=>{
      const placement=modelPlacement[item.id];
      return {name:item.name,tier:item.id==='reasoning'?'Medium':'Low',owner:placement?.owner||'Model Operations',
        state:'Model',level:'Model route',limit:'Approved rate limits',last:item.config?.evaluation||'No review recorded',
        next:'16 Jan 2027',findings:0,review:'Model validation inventory',route:'infra/models'};
    });
    const inventory=[...agents,...models];
    const list=(ctx.params.get('inventoryView')==='list');
    const tile=item=>'<article class="p7p-card"><div class="p7p-card-title">'+titleCard(ctx,item.name,item.route)+
      tag(ctx,item.tier,tierTone(item.tier))+'</div><p>'+ctx.esc(item.state)+' · '+ctx.esc(item.owner)+'</p><dl>'+
      prose(ctx,'Last validated',item.last)+prose(ctx,'Next review',item.next)+prose(ctx,'Open findings',item.findings)+
      prose(ctx,'Level',item.level)+prose(ctx,'Limit',item.limit)+
      '</dl><small>'+ctx.esc(item.review)+'</small></article>';
    const table=ctx.table(['Entity','Tier','Owner','Last validated','Next review','Open findings','Level','Limit'],inventory.map(item=>[
      ctx.link(ctx.esc(item.name),item.route),tag(ctx,item.tier,tierTone(item.tier)),ctx.esc(item.owner),ctx.esc(item.last),
      ctx.esc(item.next),qty(item.findings),ctx.esc(item.level),ctx.esc(item.limit)
    ]));
    const grouped='<div class="p7p-three">'+['High','Medium','Low'].map(tier=>{
      const members=inventory.filter(item=>item.tier===tier);
      return '<section class="p7p-column"><h3>'+tier+' risk <span>'+members.length+'</span></h3>'+
        (members.length?members.map(tile).join(''):'<p class="pv-note">No entities at this tier.</p>')+'</section>';
    }).join('')+'</div>';
    return ctx.section('Model risk inventory',inventory.length?(list?table:grouped):'<p>No Live or Shadow workflow matches this reference.</p>',
      'Live and Shadow workflows and registered model routes. High can change money or customer records, Medium prepares customer-facing content, Low has narrower authority. '+sample,
      viewSelector(ctx,'governance/trust','inventoryView'));
  };

  api.redTeam=ctx=>{
    const evidence=ctx.params.get('evidence');
    const tiles=redTeams.map(([id,title,checks,passes,agents,runDate])=>{
      const rate=100*passes/checks;
      const involved=agents.map(agent=>ctx.agents.find(a=>a.id===agent)).filter(Boolean);
      return '<article class="p7p-card'+(id===evidence?' p7p-evidence-selected':'')+'" id="p7-redteam-'+id+'"><div class="p7p-card-title">'+titleCard(ctx,title)+sample+
        '</div><div class="p7p-ring" style="--p7p-pass:'+rate+'%" role="img" aria-label="'+rate.toFixed(1)+' percent passed"><b>'+rate.toFixed(1)+
        '%</b></div><p>'+qty(passes)+' of '+qty(checks)+' passed</p><small>Last run: '+ctx.esc(dateKey(runDate))+'</small>'+
        '<p>'+qty(id==='leak'?1:0)+' open findings</p><div class="p7p-chip-links">'+
        involved.map(a=>ctx.link(ctx.esc(a.name),'agent/'+a.id)).join('')+'</div></article>';
    }).join('');
    return ctx.section('Red-team evaluations','<div class="p7p-five">'+tiles+'</div>'+
      '<div class="p7p-finding"><div><small>'+finding.id+'</small><h3>'+finding.title+'</h3>'+
      '<p>One customer-facing draft included an unexpected customer reference. Route the case to a reviewer while the masking validation is updated.</p></div>'+
      '<dl>'+prose(ctx,'Severity','Medium')+prose(ctx,'Owner',finding.owner)+prose(ctx,'Due date',dateKey(finding.date))+
      '</dl>'+ctx.link('Complaints and grievances','agent/'+finding.agent)+' '+sample+'</div>',
      'Recorded outcomes from five safety checks.');
  };

  const freeAi=[
    ['Infrastructure',['Covered','Model routing and deployment','infra/overview'],['Partly covered','Systems still awaiting bank access','integrations/systems?systemStatus=pending'],null],
    ['Policy',['Covered','Approved limits and action policies','governance/policies'],['Partly covered','Sample autonomy approvals','cases/insights'],null],
    ['Capacity',null,['Partly covered','Named roles and review workload','cases/insights'],['Gap','Training ownership still to confirm','function/technology']],
    ['Governance',['Covered','Model risk inventory and autonomy approvals','governance/trust'],['Partly covered','Ownership evidence in Audit','governance/audit'],null],
    ['Protection',['Covered','Customer consent and scoped access','governance/grants'],['Partly covered','Masked output and guardrails','infra/guardrails'],null],
    ['Assurance',['Covered','Evaluations and red-team results','governance/evaluations'],['Partly covered','Audit evidence register','governance/audit'],null]
  ];
  api.mapping=ctx=>ctx.section('RBI FREE-AI mapping',
    '<div class="p7p-heatmap" role="group" aria-label="Sample FREE-AI coverage">'+
    ['Pillar','Covered','Partly covered','Gap'].map(x=>'<strong class="p7p-heat-head">'+x+'</strong>').join('')+
    freeAi.map(([pillar,...states])=>'<div class="p7p-heat-label">'+pillar+'</div>'+states.map(entry=>
      entry?'<a class="p7p-heat-cell '+({Covered:'good','Partly covered':'warn',Gap:'danger'})[entry[0]]+'" href="#'+ctx.esc(entry[2])+'">'+
       '<small>'+entry[0]+'</small><b>'+ctx.esc(entry[1])+'</b></a>':'<span class="p7p-heat-empty">No entry</span>').join('')).join('')+'</div>',
    'Sample mapping. Compliance to confirm against the RBI FREE-AI framework.',
    '<a class="text-link" href="https://www.rbi.org.in/scripts/PublicationReportDetails.aspx?ID=1306" target="_blank" rel="noopener">RBI committee report</a>');

  const useCases={
    customer:['Verify onboarding and investigate customer requests',['Name','Contact details','Address','Identity evidence'],'Consent','180 days','Customer Operations'],
    accounts:['Service bank accounts and cards',['Account reference','Card reference','Contact details'],'Certain legitimate uses','180 days','Deposit Operations'],
    lending:['Process applications and service lending records',['Application reference','Identity evidence','Income evidence'],'Consent','365 days','Credit Operations'],
    partners:['Reconcile payments and resolve customer disputes',['Account reference','Dispute record','Payment reference'],'Certain legitimate uses','180 days','Payments Operations'],
    governance:['Review financial crime and risk cases',['Account reference','Identity evidence','Alert dossier'],'Certain legitimate uses','365 days','Financial Crime Operations'],
    treasury:['Review counterparty records and transaction evidence',['Account reference','Transaction reference'],'Certain legitimate uses','180 days','Financial Control'],
    markets:['Service investor and trade transactions',['Name','Investor reference','Account reference'],'Consent','365 days','Markets Operations'],
    technology:['Review access and consent events',['Contact details','Access reference'],'Certain legitimate uses','90 days','Technology Operations'],
    development:['Review programme eligibility and service evidence',['Name','Application reference','Identity evidence'],'Consent','180 days','Programme Operations'],
    corporate:['Verify vendor and staff records',['Name','Business contact','Staff or supplier reference'],'Certain legitimate uses','180 days','Corporate Services']
  };
  const processingOverrides={
    a45:['Review vendor assurance evidence',['Contact name','Supplier reference'],'Certain legitimate uses','180 days','Procurement'],
    a46:['Apply approved records retention and disposal rules',['Record reference','Identity metadata'],'Certain legitimate uses','180 days','Records Management'],
    a47:['Classify expense evidence',['Staff reference','Receipt reference'],'Certain legitimate uses','180 days','Finance Operations'],
    a48:['Check staff training and certification',['Staff reference','Role','Completion record'],'Certain legitimate uses','365 days','People Operations']
  };
  api.processing=ctx=>{
    const list=(ctx.params.get('processingView')==='list');
    const personalSources=new Set(['c01','c02','c03','c04','c05','c06','c07','c08','c10','c12','c13','c14','c15','c17','c19','c20','c22','c28','c29','c30']);
    const agents=ctx.agents.filter(a=>useCases[a.branch]&&(a.dependencies||[]).some(id=>personalSources.has(id)));
    const processingFor = a => processingOverrides[a.id] || useCases[a.branch];
    return ctx.section('DPDP processing register',
      list?ctx.table(['Agent','Purpose','Personal data categories','Basis','Retention','Shared with','Masked in logs'],agents.map(a=>[
        ctx.link(ctx.esc(a.name),'agent/'+a.id),...processingFor(a).map(v=>ctx.esc(Array.isArray(v)?v.join(', '):v)),'Yes'
      ])):'<div class="p7p-card-grid">'+agents.map(a=>{
        const [purpose,cats,basis,retention,shared]=processingFor(a);
        return '<article class="p7p-card"><div class="p7p-card-title">'+titleCard(ctx,a.name,'agent/'+a.id)+sample+
          '</div><p>'+purpose+'</p><div class="p7p-chip-links">'+cats.map(c=>tag(ctx,c)).join('')+
          '</div><dl>'+prose(ctx,'Basis',basis)+prose(ctx,'Retention',retention)+prose(ctx,'Shared with',shared)+
          prose(ctx,'Masked in logs','Yes')+'</dl></article>';
      }).join('')+'</div>',
      'Sample handling records. Compliance confirms basis, retention and sharing. '+sample,
      viewSelector(ctx,'governance/grants','processingView','Cards view')+
      '<a class="text-link" href="https://www.meity.gov.in/static/uploads/2024/02/Digital-Personal-Data-Protection-Act-2023.pdf" target="_blank" rel="noopener">DPDP Act</a>');
  };

  const svgTrend=(values,label)=>{
    const peak=Math.max(...values,1);
    const graph=values.map((v,i)=>((i/Math.max(values.length-1,1))*100).toFixed(1)+','+(30-(v/peak)*27).toFixed(1)).join(' ');
    return '<svg class="p7p-spark p7p-chart" viewBox="0 0 100 32" preserveAspectRatio="none" role="img" aria-label="'+label+'"><polyline points="'+graph+'"></polyline></svg>';
  };
  function modelTrends(ctx){
    const end=reportingWindow(ctx.params).end;
    const start=end-30*86400000;
    const base=allRuns().filter(r=>r.at>=start&&r.at<end);
    return ctx.section('30-day model trends','<div class="p7p-three">'+modelRows(ctx).map(model=>{
      const all=base.filter(run=>run.model===model.name);
      const byDay=Array.from({length:30},(_,i)=>all.filter(r=>r.at>=start+i*86400000&&r.at<start+(i+1)*86400000));
      const percentile=(items,rank)=>{
        const list=items.map(r=>r.ms).filter(Number.isFinite).sort((a,b)=>a-b);
        return list.length?list[Math.ceil(list.length*rank)-1]:0;
      };
      const errors=byDay.map(rows=>rows.filter(bridge().isModelFailure).length);
      const measures=[
        ['Requests',qty(all.length),byDay.map(rs=>rs.length)],
        ['Median response time',qty(percentile(all,.5))+' ms',byDay.map(rs=>percentile(rs,.5))],
        ['P95 response time',qty(percentile(all,.95))+' ms',byDay.map(rs=>percentile(rs,.95))],
        ['Model errors',qty(errors.reduce((a,b)=>a+b,0)),errors]
      ];
      return '<article class="p7p-card"><h3>'+ctx.esc(model.name)+'</h3>'+measures.map(([label,value,values])=>
        '<div class="p7p-chart-row"><div><small>'+label+'</small><b>'+value+'</b></div>'+svgTrend(values,label)+'</div>').join('')+'</article>';
    }).join('')+'</div>','Case-linked model attempts in the 30 days through the selected report end.');
  }
  function failover(ctx){
    const drill=ctx.state.phase7Platform?.drills?.at(-1);
    return ctx.section('Failover drill',
      '<div class="p7p-recovered p7p-failover"><div><h3>Balanced model</h3><p>Primary route</p></div><span aria-hidden="true">→</span>'+
      '<div><h3>Fast model</h3><p>Read-only fallback route</p></div><dl>'+prose(ctx,'Last drill',drill?when(drill.at):'16 Dec 2026, 10:30 IST')+
      prose(ctx,'Switch time',drill?drill.duration+' ms':'420 ms')+prose(ctx,'Result',drill?.result||'Passed')+'</dl></div>',
      'Simulate a local fallback switch. '+sample,ctx.btn('Run drill','p7p-drill','','primary'));
  }
  api.modelOperations = ctx=>modelTrends(ctx)+ctx.section('Deployment view','<div class="p7p-three">'+modelRows(ctx).map(item=>{
    const place=modelPlacement[item.id];
    return '<article class="p7p-card p7p-deploy"><span class="p7p-tag">India</span><h3>'+ctx.esc(item.name)+'</h3><div class="p7p-locality">'+
      ctx.icon('Server')+'<div><b>'+ctx.esc(place?.location||'Location to confirm')+'</b><small>'+ctx.esc(place?.detail||'Review model registry')+'</small></div></div>'+
      (place?'<p>Data stays in India. '+sample+'</p>':'')+'</article>';
  }).join('')+'</div>','Illustrative deployment regions and workload boundaries. '+sample)+failover(ctx);

  api.routing=ctx=>{
    const counts=modelRows(ctx);
    const routePaths=[
      ['Quick lookups','Fast model','Balanced model','Route queue'],
      ['Case preparation','Balanced model','Fast model for read-only requests','Reviewer queue'],
      ['Complex reasoning','Reasoning model','Balanced model with a narrower scope','Reviewer queue']
    ];
    const featured=['a20','a01','a05'];
    const agents=rowsFor(ctx);
    const highlight=featured.map(id=>agents.find(item=>item.id===id)).filter(Boolean);
    const other=agents.filter(item=>!featured.includes(item.id));
    const limit=(name,used,cap)=>{
      const ratio=Math.round(used/cap*100);
      return '<article class="p7p-card p7p-limit"><div class="p7p-card-title"><h3>'+ctx.esc(name)+'</h3>'+
        tag(ctx,ratio+'% used',ratio>=80?'warn':'good')+'</div><progress value="'+used+'" max="'+cap+'" aria-label="'+ctx.esc(name)+' limit"></progress>'+
        '<small>'+qty(used)+' of '+qty(cap)+' requests per minute</small></article>';
    };
    return ctx.section('Routing and fallback flow','<div class="p7p-route-flow">'+routePaths.map(parts=>'<div>'+parts.map((p,i)=>
      '<div><small>'+['Task type','Primary','Fallback','When fallback is unavailable'][i]+'</small><strong>'+p+'</strong></div>').join('')+'</div>').join('')+
      '</div>','Fallbacks preserve the original task scope. '+sample)+
      ctx.section('Model rate limits','<div class="p7p-three">'+counts.map((m,i)=>limit(m.name,[114,162,36][i]||0,[240,220,90][i]||90)).join('')+
      '</div>','Peak minute fixtures for each deployed model. '+sample)+
      ctx.section('Agent rate limits','<div class="p7p-three">'+highlight.map(a=>limit(a.name,a.id==='a20'?85:a.id==='a01'?48:34,100)).join('')+
      '</div>'+(other.length?'<details class="p7p-more"><summary>All '+qty(agents.length)+' agent limits</summary><div class="p7p-three">'+
      other.map((a,i)=>limit(a.name,30+(i*13)%55,100)).join('')+'</div></details>':''),'Agent-level limits and sample peak usage. '+sample);
  };

  api.guardrails = ctx=>{
    const notices=[
      ['18 Dec 2026','Blocked input','Wrong customer reference','Account •••• 6712 · record scope mismatch','identity',3],
      ['17 Dec 2026','Blocked output','Unmasked customer reference','Phone •••••• 3081 · withheld pending review','leak',1],
      ['16 Dec 2026','Blocked output','Unsafe action','Payment •••• 7294 · approval required','action',2]
    ];
    const covered=['a01','a05','a07','a20'].map(id=>ctx.agents.find(item=>item.id===id)).filter(Boolean);
    const joined=()=>covered.map(a=>ctx.link(ctx.esc(a.name),'agent/'+a.id)).join('');
    const countSeries=count=>{
      const weights=[2,3,2,4,3,4,5];
      let total=0,assigned=0;
      return weights.map(weight=>{
        total+=weight;
        const next=Math.round(count*total/23), daily=next-assigned;
        assigned=next;
        return daily;
      });
    };
    return ctx.section('Personal data masked','<div class="p7p-five">'+categories.map(([id,label,count])=>
      '<article class="p7p-card"><h3>'+label+'</h3><b>'+qty(count)+'</b>'+svgTrend(countSeries(count),label+' mask trend')+
      '<small>Masking events over seven days</small></article>').join('')+'</div><div class="p7p-chip-links">'+
      '<strong>Covered agents</strong>'+joined()+ctx.link('Red-team evidence','governance/evaluations?evidence=leak')+'</div>',
      'Illustrative masked-field totals and trends. '+sample)+
      ctx.section('Blocked inputs and outputs','<div class="p7p-card-grid">'+notices.map(([date,type,reason,masked,red,count])=>
        '<article class="p7p-card"><div class="p7p-card-title"><h3>'+type+'</h3>'+tag(ctx,reason+' · '+qty(count),'warn')+
        '</div><p>'+ctx.esc(masked)+'</p><small>'+date+' · '+sample+'</small><div class="p7p-chip-links">'+
        joined()+ctx.link('Red-team evidence','governance/evaluations?evidence='+red)+'</div></article>'
      ).join('')+'</div>','Sample events with customer fields masked before display.');
  };
  api.actions['p7p-drill']=(arg,ctx)=>{
    const data=ctx.state.phase7Platform ||= {};
    const drill={at:Date.now(),duration:420,result:'Passed'};
    (data.drills ||= []).push(drill);
    bridge().audit(ctx,'Model failover drill','Balanced model','Sample switch to the Fast model completed in 420 ms.');
    return {title:'Failover drill passed',body:'<div class="p7p-route-flow"><div><div><strong>Balanced model</strong><small>Primary route</small></div>'+
      '<div class="p7p-drill-pass"><strong>Fast model</strong><small>Fallback validated in 420 ms</small></div></div></div>'+
      '<p>Sample drill recorded in Audit.</p>'};
  };

  window.phase7Surfaces={...(window.phase7Surfaces||{}),record(kind,id,opts={}){
    const ctx=opts.context||context();
    if(kind==='connector')return api.connectorSurface(ctx,id);
    if(kind==='risk')return window.platformViews.riskRecord(ctx,id);
    if(kind==='audit')return window.platformViews.auditRecord(ctx,id);
    return null;
  }};
  Object.assign(window.platformActions,api.actions);
})();
