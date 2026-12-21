'use strict';

const primaryNav = [
 ['overview','Control Tower','LayoutDashboard','overview','Monitor'],
 ['functions','Bank Functions','Landmark','functions','Monitor'],
 ['cases','Cases & Approvals','ClipboardList','cases','Operate'],
 ['runs','Agent Runs','Activity','runs','Operate'],
 ['operations','Usage & Cost','ChartColumn','operations','Operate'],
 ['agent-builder','Create Your Own Agents','Workflow','agent-builder','Operate'],
 ['marketplace','Professional Agents','Blocks','marketplace','Operate'],
 ['integrations','Bank Integrations & MCP','Cable','integrations','Control'],
 ['governance','Governance','ShieldCheck','governance','Control'],
 ['infra','Model Infrastructure','Cpu','infra','Control']
];
const entityRoute={case:'cases',run:'runs',agent:'marketplace',function:'functions',connector:'integrations',risk:'governance',audit:'governance',incident:'governance'};
const homeWorkspace=name=>entityRoute[name]||name;
const navLabel=name=>primaryNav.find(([id])=>id===homeWorkspace(name))?.[1];

function sidebarLinks(active){
 return ['Monitor','Operate','Control'].map(group=>'<div class="workspace-nav-group">'+
  '<span class="workspace-nav-label">'+group+'</span>'+primaryNav.filter(([, , , , label])=>label===group)
  .map(([id,label,ico,target])=>'<a href="#'+target+'" class="nav-item '+(id===active?'active':'')+'" '+
   (id===active?'aria-current="page"':'')+'>'+icon(ico)+'<span>'+label+'</span></a>').join('')+'</div>').join('');
}
const functionSectionNames={outcomes:'Business performance',performance:'Agents & deployments',queue:'Cases & decisions',dependencies:'Systems & access',spend:'Spend',controls:'Controls & evidence'};
const caseSectionNames={case:'Case overview',analysis:'Investigation',evidence:'Evidence & records',execution:'Runs',approvals:'Approvals',history:'Activity'};
const runSectionNames={trace:'Trace',io:'Inputs & outputs',cost:'Cost & versions'};
const governanceNames={trust:'Agent Trust Registry',grants:'Customer consent',policies:'Policies & approvals',evaluations:'Evaluations',regulatory:'Regulatory reporting',incidents:'Fraud & risk',audit:'Audit'};
const usageNames={value:'Value',spend:'Spend',usage:'Spend',budget:'Budget',workflows:'Workflow usage',outcomes:'Operating outcomes',history:'Tracked runs',records:'Meter records',allocation:'Spend breakdown',exceptions:'Exceptions',quality:'Quality'};
const integrationNames={health:'Systems & health',systems:'Systems & health',deliveries:'Delivery failures',mcp:'Bank MCP tools',channels:'Channels & providers',providers:'Channels & providers',lab:'Customer Journey Lab'};
function routeCrumbs(){
 const group=homeWorkspace(tab), main=primaryNav.find(([id])=>id===group);
 if(!main)return [['Workspace','overview'],['More','']];
 const items=[['Workspace','overview'],[main[1],main[3]]];
 const add=(label,href='')=>{if(label&&items.at(-1)?.[0]!==label)items.push([label,href]);};
 if(tab==='function'){add(branch(sub)?.short,'function/'+sub);add(functionSectionNames[extra]);}
 if(tab==='case'){add(sub,'case/'+sub);add(caseSectionNames[extra]);}
 if(scenarioWorkspace()){
  add(tab==='runs'?'Run scenarios':'Scenario cases',tab+'/scenarios');
  if(sub==='scenario'){
   const scenario=window.agentScenarios.get(extra);
   const attempt=scenario?.runs.find(run=>run.id===params.get('attempt'))||scenario?.runs.at(-1);
   add((tab==='runs'?attempt?.id:scenario?.caseId)||extra);
  }
 }else if(tab==='runs')add(runQueueTitle(sub));
 if(tab==='run'){
  const back=recordOrigin(), related=allRuns().find(item=>item.id===sub);
  if(back.startsWith('case/')&&related?.caseId===back.split('/')[1].split('?')[0]){
   items.splice(1,1,['Cases & Approvals','cases']);
   add(related.caseId,back);
  }
  add(sub,'run/'+sub);add(runSectionNames[extra]);
 }
 if(tab==='agent-builder'){add('Create Your Own Agents','agent-builder');add(({edit:'Agent draft',validate:'Test',review:'Approval',drafts:'My drafts'})[sub]);}
 if(tab==='agent')add(agent(sub)?.name);
 if(tab==='marketplace'){if(sub==='distribution')add('Where agents are available');else add(branch(sub)?.short);}
 if(tab==='integrations'||tab==='connector'){add('Bank Integrations & MCP','integrations');if(tab==='connector')add(connector(sub)?.name);else add(integrationNames[sub]);}
 if(tab==='governance')add(governanceNames[sub]||governanceNames.trust);
 if(['risk','audit','incident'].includes(tab)){
  add(tab==='audit'?'Audit':'Fraud & risk','governance/'+(tab==='audit'?'audit':'incidents'));
  add(sub);
 }
 if(tab==='infra')add(['models','registry'].includes(sub)?'Model registry':'Model operations');
 if(tab==='operations')add(usageNames[sub]||(sub?'Spend':'Value'));
 if(tab==='cases'&&sub==='insights')add('Insights');
 return items;
}
function runQueueTitle(view){
 return view==='all'?'All runs':view==='performance'?'Performance':'Needs attention';
}
function readableRoute(source){
 const [path]=source.split('?'),[name,id]=path.split('/');
 if(name==='case'&&id)return 'case '+id;
 if(name==='run'&&id)return id;
 if(name==='agent'&&id)return agent(id)?.name||'Professional Agents';
 if(name==='function'&&id)return branch(id)?.short||'Bank Functions';
 if(name==='connector'&&id)return connector(id)?.name||'Bank Integrations & MCP';
 if(name==='runs'&&id!=='all')return runQueueTitle(id);
 if(name==='cases'&&id){
  return ({mine:'Assigned to me',due:'Due in 24 hours',approvals:'Awaiting approval',overdue:'Past deadline',blocked:'Blocked',all:'All cases',insights:'Insights'})[id]||'Cases & Approvals';
 }
 return navLabel(name)||(name==='more'?'More':'');
}
const detailOrigins=new Map();
function safeOrigin(source){
 if(!source||source.length>700||/[#\x00-\x1f]/.test(source))return '';
 const [path,query]=source.split('?');
 if(!readableRoute(path))return '';
 const clean=new URLSearchParams(query||'');
 for(const key of ['returnTo','open','recordSection','recordRun','recordStage'])clean.delete(key);
 return path+(clean.size?'?'+clean.toString():'');
}
function recordOrigin(){
 const explicit=safeOrigin(params.get('returnTo')||params.get('fromQueue'));
 const origin=explicit||detailOrigins.get(tab+'/'+sub)||'';
 return origin.split('?')[0].split('/').slice(0,2).join('/')===tab+'/'+sub?'':origin;
}
function detailBackLink(fallbackRoute,fallbackLabel){
 const previous=recordOrigin();
 return actionLink(icon('ChevronLeft')+' Back to '+esc(previous?readableRoute(previous):fallbackLabel),previous||fallbackRoute,'detail-back');
}
function originForRecord(anchor,origin){
 const target=anchor.hash.slice(1),[path,query]=target.split('?');
 const [name,id]=path.split('/');
 if(!Object.hasOwn(entityRoute,name)||!id||name+'/'+id===origin.split('?')[0].split('/').slice(0,2).join('/'))return target;
 const clean=safeOrigin(origin), values=new URLSearchParams(query||'');
 if(!clean)return target;
 values.set('returnTo',clean);
 return path+'?'+values.toString();
}
function scrollLegacySection(){
 const indices={
  case:{case:'case-summary',analysis:'case-analysis',approvals:'case-approvals',evidence:'case-evidence',execution:'case-execution',history:'case-history'},
  function:{outcomes:'function-outcomes',performance:'function-performance',queue:'function-queue',dependencies:'function-dependencies',controls:'function-controls',spend:'function-spend'},
  run:{trace:'run-trace',io:'run-io',cost:'run-cost'},
  connector:{profile:'connector-profile',activity:'connector-activity',agents:'connector-agents'}
 };
 const id=indices[tab]?.[extra]||((tab==='operations')?({allocation:'spend-breakdown',exceptions:'spend-exceptions',records:'spend-record-source',history:'spend-record-source'})[sub]:'');
 if(!id)return false;
 const section=get(id);
 if(!section)return false;
 requestAnimationFrame(()=>section.scrollIntoView({block:'start'}));
 return true;
}
function breadcrumbMarkup(){
 return '<nav class="breadcrumb" aria-label="Breadcrumb">'+routeCrumbs().map(([label,href],i,items)=>{
  const last=i===items.length-1;
  return (i?'<span class="breadcrumb-separator" aria-hidden="true">/</span>':'')+(last?'<b aria-current="page">'+esc(label)+'</b>':href?link(esc(label),href):'<span>'+esc(label)+'</span>');
 }).join('')+'</nav>';
}
function screenHeadingForRoute(){
 if(tab==='connector')return connector(sub)?.name||'Bank connection';
 if(tab==='integrations')return 'Bank Integrations & MCP';
 if(tab==='governance')return governanceNames[sub]||governanceNames.trust;
 if(tab==='infra')return 'Model Infrastructure';
 return routeCrumbs().at(-1)?.[0]||'Professional Agents';
}
function recordRouteExists(){
 if(scenarioWorkspace()&&sub==='scenario')return Boolean(window.agentScenarios.get(extra));
 const checks={case:()=>Boolean(caseById(sub)),run:()=>allRuns().some(item=>item.id===sub),function:()=>Boolean(branch(sub)),agent:()=>Boolean(agent(sub)),connector:()=>Boolean(connector(sub))};
 if(['risk','audit','incident'].includes(tab))return window.recordPreview?.exists(tab,sub);
 return !checks[tab]||checks[tab]();
}
function pageNotFound(){return '<section class="plain-workspace-head"><h1>Page not found</h1><p>Open Control Tower to continue.</p>'+actionLink('Open Control Tower','overview','primary')+'</section>';}
function renderHeading(main,found){
 if(found&&!main.querySelector('h1')){
  const heading=document.createElement('h1');heading.className='workspace-page-heading';heading.textContent=screenHeadingForRoute();
  const primary=main.querySelector('.workspace-subnav,.aop-tabs');
  if(primary)primary.before(heading);else main.prepend(heading);
 }
 const heading=main.querySelector('h1');
 if(!heading)return;
 heading.setAttribute('tabindex','-1');
 const title=tab==='marketplace'&&!sub?'Professional Agents catalogue':heading.textContent.trim();
 document.title=title+' | Professional Agents | Federal Bank';
}

const bannerAnchors = '.control-page-head,.page-head,.function-banner,.ops-intro,.mr-catalog-heading,.mr-detail-hero,.aop-header,.trust-page-head,.ab-header';
const bannerDescriptions = {
 integrations:'Check system health, delivery queues and the customer services available through Bank MCP.',
 governance:'Supervise agent access, policy, model evaluations and audit evidence.',
 infra:'Review model routes, evaluation dates and performance in the selected period.',
 operations:'Review bank-wide AI usage, workflow costs and the monthly budget.',
 connector:'Review connection health, data access and dependent agents.'
};

function renderWorkspaceBanner(main,found) {
 if(!found||tab==='more')return;
 const heading=main.querySelector('h1');
 if(!heading)return;
 let banner=heading.closest(bannerAnchors);
 if(!banner){
  banner=document.createElement('header');
  const original=heading.parentElement;
  original.insertBefore(banner,heading);
  const copy=document.createElement('div');
  copy.append(heading);
  const subtitle=tab==='governance'&&sub==='incidents'?
   'Review alerts, blocked policy breaches and incidents with a named owner.':bannerDescriptions[tab];
  if(subtitle){
   const description=document.createElement('p');
   description.textContent=subtitle;
   copy.append(description);
  }
  banner.append(copy);
 }
 if(tab==='operations'&&!banner.querySelector('p')){
  const summary=document.createElement('div'), description=document.createElement('p');
  description.textContent=bannerDescriptions.operations;
  summary.append(heading,description);
  banner.prepend(summary);
 }
 banner.classList.add('workspace-banner');
 banner.style.setProperty('--workspace-banner-image','url("'+ASSETS.hero+'")');
 const reporting=main.querySelector('.reporting-scope');
 const previousReportingContainer=reporting?.parentElement;
 main.prepend(banner);
 if(reporting)banner.after(reporting);
 if(previousReportingContainer?.classList.contains('catalogue-period'))previousReportingContainer.remove();
 const primary=main.querySelector('.workspace-subnav');
 if(primary){
  const summary=main.querySelector('.pv-control-summary');
  if(summary)banner.after(summary);
  (summary||banner).after(primary);
  if(reporting)primary.after(reporting);
 }
}

const acronymGlossary = {
 UPI:'Unified Payments Interface',KYC:'Know Your Customer',AML:'Anti-Money Laundering',
 ATM:'Automated Teller Machine',FX:'Foreign exchange',AI:'Artificial intelligence',
 MCP:'Model Context Protocol',NEFT:'National Electronic Funds Transfer',
 RTGS:'Real-Time Gross Settlement',IMPS:'Immediate Payment Service',
 P95:'95th percentile',RBI:'Reserve Bank of India'
};
const acronymPattern=new RegExp('\\b('+Object.keys(acronymGlossary).join('|')+')\\b','g');
const numericColumns=/^(?:#|count|amount|.*spend|.*cost|total charge|.*charges?|tokens|.*tokens|requests|runs|.*attempts|.*in period|.*time|.*latency|concluded|resolved|blocked|opened|in progress|active|completed|completion|success rate|share|outcomes|estimated hours saved|working hours|variance|average|capacity|rate|total|allocation)$/i;
const numericValue=/^(?:[−+\-]?₹?\s*[\d,.]+(?:\s*(?:%|ms|s|min|m|h|hrs?|days?|Cr|L|tokens?))?|Unavailable|Not measured|n\/a|[–\u2014])$/i;

function annotateWorkspaceData(main) {
 for(const table of main.querySelectorAll('table')){
  const headers=[...table.querySelectorAll('thead th')];
  for(const [index,header] of headers.entries()){
   if(!numericColumns.test(header.textContent.trim()))continue;
   const cells=[...table.tBodies].flatMap(body=>[...body.rows].map(row=>row.cells[index]).filter(Boolean));
   if(!cells.length||!cells.some(cell=>/\d/.test(cell.lastChild?.textContent||''))||
     !cells.every(cell=>numericValue.test(cell.lastChild?.textContent.trim()||cell.textContent.trim())))continue;
   header.classList.add('numeric-column');
   cells.forEach(cell=>cell.classList.add('numeric-column'));
  }
 }
 const seen=new Set();
 const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,{
  acceptNode:node=>node.parentElement?.closest('option,textarea,svg,script,style,abbr,nav,[aria-hidden="true"]')?
   NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT
 });
 const nodes=[];
 for(let node=walker.nextNode();node;node=walker.nextNode())nodes.push(node);
 for(const node of nodes){
  const matches=[...node.data.matchAll(acronymPattern)].filter(match=>!seen.has(match[0])&&seen.add(match[0]));
  if(!matches.length)continue;
  const fragment=document.createDocumentFragment();
  let offset=0;
  for(const match of matches){
   fragment.append(node.data.slice(offset,match.index));
   const tooltip=document.createElement('abbr');
   tooltip.title=acronymGlossary[match[0]];
   tooltip.textContent=match[0];
   fragment.append(tooltip);
   offset=match.index+match[0].length;
  }
  fragment.append(node.data.slice(offset));
  node.replaceWith(fragment);
 }
}
