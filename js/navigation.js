'use strict';

const primaryNav = [
 ['overview','Control Tower','LayoutDashboard','overview'],
 ['cases','Cases & Approvals','ClipboardList','cases'],
 ['marketplace','Professional Agents','Blocks','marketplace'],
 ['functions','Bank Functions','Landmark','functions'],
 ['governance','Governance','ShieldCheck','governance/trust'],
 ['operations','Usage & Cost','ChartColumn','operations']
];
const workspaceTabGroups = {
 marketplace:[['marketplace','Catalogue','marketplace'],['runs','Agent Runs','runs'],['agent-builder','Create Your Own Agents','agent-builder']],
 governance:[['trust','Agent Trust Registry','governance/trust'],['policies','Policies & approvals','governance/policies'],['evaluations','Evaluations','governance/evaluations'],['regulatory','Regulatory reporting','governance/regulatory'],['integrations','Bank Integrations & MCP','integrations'],['audit','Audit','governance/audit']]
};
const entityRoute = {case:'cases',run:'runs',agent:'marketplace',function:'functions',connector:'integrations'};
function topWorkspace(routeName){
 const view=entityRoute[routeName]||routeName;
 if(['runs','agent-builder','marketplace'].includes(view))return 'marketplace';
 if(['governance','integrations'].includes(view))return 'governance';
 if(['operations','infra'].includes(view))return 'operations';
 return view;
}
function workspaceTabs(view,section){
 const group=topWorkspace(view), specs=workspaceTabGroups[group];
 if(!specs)return '';
 const child=entityRoute[view]||view;
 const current=group==='marketplace'?child:child==='integrations'?'integrations':
  ({grants:'trust',incidents:'audit',overview:'trust'})[section]||section||'trust';
 return '<nav class="workspace-subnav" aria-label="'+esc(primaryNav.find(([id])=>id===group)?.[1]||'Workspace')+' sections">'+
  specs.map(([id,label,href])=>'<a href="#'+href+'"'+(id===current?' aria-current="page"':'')+'>'+esc(label)+'</a>').join('')+'</nav>';
}
const functionSectionNames={outcomes:'Business performance',performance:'Agents & deployments',queue:'Cases & decisions',dependencies:'Systems & access',controls:'Controls & evidence'};
const caseSectionNames={case:'Case overview',evidence:'Evidence & records',execution:'Runs',approvals:'Approvals',history:'Activity'};
const runSectionNames={trace:'Trace',io:'Inputs & outputs',cost:'Cost & versions'};
const governanceNames={trust:'Agent Trust Registry',grants:'Customer grants & limits',policies:'Policies & approvals',evaluations:'Evaluations',regulatory:'Regulatory reporting',incidents:'Fraud, risk & incidents',audit:'Audit'};
const usageNames={usage:'Usage overview',budget:'Budget',workflows:'Workflow usage',outcomes:'Operating outcomes',history:'Run history',records:'Meter records',allocation:'Spend allocation',exceptions:'Exceptions',quality:'Quality'};
const integrationNames={health:'Health checks',systems:'System inventory',deliveries:'Delivery queue',mcp:'Bank MCP tools',channels:'Bank & merchant channels',providers:'Provider assessment',lab:'Customer Journey Lab'};
function routeCrumbs(){
 const group=topWorkspace(tab), main=primaryNav.find(([id])=>id===group);
 if(!main)return [['Workspace','overview'],['More','']];
 const items=[['Workspace','overview'],[main[1],main[3]]];
 const add=(label,href='')=>{if(label&&items.at(-1)?.[0]!==label)items.push([label,href]);};
 if(tab==='function'){add(branch(sub)?.short,'function/'+sub);add(functionSectionNames[extra]);}
 if(tab==='case'){add(sub,'case/'+sub);add(caseSectionNames[extra]);}
 if(tab==='runs'||tab==='run'){add('Agent Runs','runs');if(tab==='run'){add(sub,'run/'+sub);add(runSectionNames[extra]);}}
 if(tab==='agent-builder'){add('Create Your Own Agents','agent-builder');add(({validate:'Validate',review:'Review',drafts:'My drafts'})[sub]);}
 if(tab==='agent')add(agent(sub)?.name);
 if(tab==='marketplace'){if(sub==='distribution')add('Distribution & publishing');else add(branch(sub)?.short);}
 if(tab==='integrations'||tab==='connector'){add('Bank Integrations & MCP','integrations');if(tab==='connector')add(connector(sub)?.name);else add(integrationNames[sub]);}
 if(tab==='governance')add(governanceNames[sub]||governanceNames.trust);
 if(tab==='infra')add('Model Infrastructure');
 if(tab==='operations')add(usageNames[sub]||usageNames.usage);
 return items;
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
 const checks={case:()=>Boolean(caseById(sub)),run:()=>allRuns().some(item=>item.id===sub),function:()=>Boolean(branch(sub)),agent:()=>Boolean(agent(sub)),connector:()=>Boolean(connector(sub))};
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
  banner.append(heading);
  const subtitle=bannerDescriptions[tab];
  if(subtitle){
   const description=document.createElement('p');
   description.textContent=subtitle;
   banner.append(description);
  }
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
  acceptNode:node=>node.parentElement?.closest('option,textarea,svg,script,style,abbr,[aria-hidden="true"]')?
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
