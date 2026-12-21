'use strict';

(() => {
  const bins = [
    {id:'under-one',name:'Under 1 day',max:1},
    {id:'one-to-three',name:'1 to 3 days',max:3},
    {id:'three-to-seven',name:'3 to 7 days',max:7},
    {id:'over-seven',name:'Over 7 days',max:Infinity}
  ];
  const locale = new Intl.DateTimeFormat('en-IN',{timeZone:reportingZone,day:'numeric',month:'short'});
  const directory = () => [...Object.keys(presenterPeople),...Object.keys(specialistPresenters)]
    .map(resolvePresenter).filter(person=>person.role!=='Leadership');

  function reviewer(c, historical=false){
    const explicitlyAssigned = c.assignedName || reviewerForCase(c)?.name;
    if(!historical)return explicitlyAssigned || 'Other bank teams';
    const recorded = c.reviewer || c.amlDecision?.reviewer || c.regulatoryDecision?.reviewer ||
      c.settlementDecision?.reviewer || c.decidedBy || c.decisionBy || explicitlyAssigned;
    return directory().some(person=>person.name===recorded)?recorded:'Other bank teams';
  }

  function approvedAt(c){
    return verifiedResolution(c);
  }

  function activeCase(c, period){
    return period.current && c.status!=='Resolved' && c.at<=endSnapshot(period);
  }

  function orderBand(c, period){
    const days=Math.max(0,endSnapshot(period)-c.at)/day;
    return days>=7?(days===7?bins[2].id:bins[3].id):bins.find(group=>days<group.max).id;
  }

  function withinDay(c,period){
    const at=endSnapshot(period);
    return activeCase(c,period)&&knownDeadline(c)&&c.deadline>at&&c.deadline<=at+day;
  }

  function measuredMinutes(c, decided){
    const raw=c.reviewRequestedAt??c.approvalRequestedAt;
    const reviewAt=typeof raw==='string'?Date.parse(raw):raw;
    const requested=Number.isFinite(reviewAt)&&reviewAt>=c.at&&reviewAt<=decided?reviewAt:c.at;
    return (decided-requested)/60000;
  }

  function percentile(values, ratio){
    if(!values.length)return null;
    const sorted=[...values].sort((a,b)=>a-b);
    if(ratio===.5){
      const middle=Math.floor(sorted.length/2);
      return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
    }
    return sorted[Math.ceil(sorted.length*ratio)-1];
  }

  const duration=value=>value===null?'Unavailable':value>=60?
    new Intl.NumberFormat('en-IN',{maximumFractionDigits:1}).format(value/60)+' h':
    number(Math.round(value))+' min';

  function weekBlocks(period){
    const blocks=[];
    for(let start=period.start;start<period.end;start+=7*day){
      const end=Math.min(start+7*day,period.end);
      blocks.push({start,end,label:locale.format(start)});
    }
    return blocks;
  }

  function countLink(label, path, filters){
    return link(esc(label),scopedUrl(path,filters));
  }

  function reviewStat(label,value,description,ico){
    return metric(label,value,description,ico);
  }

  function matchesReviewer(c, name, period, decided){
    if(!name)return true;
    return reviewer(c,decided)===name;
  }

  function reviewerRows(open, decisions, period){
    const groups=[...directory().map(person=>({name:person.name,team:person.team})),
      {name:'Other bank teams',team:'Case owner remains in the queue'}];
    const rows=groups.map(person=>{
      const active=open.filter(c=>reviewer(c)===person.name);
      const finished=decisions.filter(row=>reviewer(row.c,true)===person.name);
      return {person,open:active.length, due:active.filter(c=>withinDay(c,period)).length,
        overdue:active.filter(c=>caseOverdue(c,endSnapshot(period))).length,
        decisions:finished.length,median:percentile(finished.map(row=>row.minutes),.5)};
    }).sort((a,b)=>b.overdue-a.overdue||b.open-a.open||a.person.name.localeCompare(b.person.name));
    return table(['Reviewer','Open','Due in 24 hours','Overdue','Decided in period','Median approval time'],
      rows.map(row=>{
        const scope={reviewer:row.person.name};
        return ['<strong>'+esc(row.person.name)+'</strong><br><small>'+esc(row.person.team)+'</small>',
         countLink(number(row.open),'cases/all',{...scope,cohort:'in-progress'}),
         countLink(number(row.due),'cases/due',scope),
         countLink(number(row.overdue),'cases/overdue',scope),
         countLink(number(row.decisions),'cases/all',{...scope,cohort:'concluded'}),
         esc(duration(row.median))];
      }));
  }

  function ageChart(open, period){
    const cohorts=bins.map(group=>({...group,n:open.filter(c=>orderBand(c,period)===group.id).length}));
    const max=Math.max(1,...cohorts.map(group=>group.n));
    return '<div class="p6-age-graph" aria-label="Open case ageing">'+cohorts.map(group=>
      '<a href="#'+esc(scopedUrl('cases/all',{cohort:'in-progress',ageBand:group.id}))+'"><span>'+esc(group.name)+
      '</span><span class="p6-age-track" aria-hidden="true"><i style="--p6-fill:'+Math.round(group.n*100/max)+
      '%"></i></span><strong>'+number(group.n)+'</strong></a>').join('')+'</div>';
  }

  function overrideRanking(period){
    const analytics=window.phase6Autonomy;
    if(!analytics)return empty('Review history is unavailable.');
    const rows=catalogueAgents().flatMap(a=>{
      const history=analytics.history(a.id,period);
      const agreement=analytics.agreement(a.id,period);
      const reasons=analytics.disagreement(a.id,period);
      return history.length&&agreement!==null&&reasons.length?[{a,rate:100-agreement,reason:reasons[0]}]:[];
    }).sort((a,b)=>b.rate-a.rate||a.a.name.localeCompare(b.a.name));
    if(!rows.length)return empty('No sample review history for these dates.');
    return table(['Agent','Override rate','Top disagreement reason'],rows.slice(0,8).map(({a,rate,reason})=>[
      link(esc(a.name),'agent/'+a.id+'/performance'),esc(rate.toFixed(1))+'% '+sampleTag('Based on sample review history.'),
      esc(reason.label)]));
  }

  function sampleTag(note){
    return '<small class="p6-sample" title="'+esc(note)+'">Sample</small>';
  }

  function render(period=reportingWindow()){
    const cases=allCases();
    const decisions=cases.flatMap(c=>{
      const at=approvedAt(c);
      return inReportingWindow(at,period)?[{c,at,minutes:measuredMinutes(c,at)}]:[];
    });
    const open=cases.filter(c=>activeCase(c,period));
    const deadlines=decisions.filter(row=>knownDeadline(row.c));
    const onTime=deadlines.filter(row=>row.at<=row.c.deadline).length;
    const times=decisions.map(row=>row.minutes);
    const weeks=weekBlocks(period).map(week=>({...week,value:percentile(decisions.filter(d=>inReportingWindow(d.at,week)).map(d=>d.minutes),.5)}));
    const chart=weeks.some(week=>week.value!==null)?
      plot([{name:'Median approval time in hours',values:weeks.map(week=>week.value===null?null:week.value/60)}],
        weeks.map(week=>week.label),150,false)+
      '<details class="report-data"><summary>View weekly figures</summary>'+table(['Week starts','Median approval time'],
        weeks.map(week=>[esc(week.label),esc(duration(week.value))]))+'</details>':empty('No recorded decisions in these dates.');
    return '<div class="p6-insights"><div class="grid grid-4">'+
      reviewStat('Median approval time',duration(percentile(times,.5)),'Time to recorded decision','Clock3')+
      reviewStat('P90 approval time',duration(percentile(times,.9)),'9 in 10 decisions completed within this time','Timer')+
      reviewStat('Decisions made',number(decisions.length),'Verified decisions recorded in the period','CircleCheck')+
      reviewStat('Decided on time',deadlines.length?number(Math.round(100*onTime/deadlines.length))+'%':'Unavailable',
        number(onTime)+' of '+number(deadlines.length)+' with a deadline','Calendar')+'</div>'+
      section('Workload by reviewer',reviewerRows(open,decisions,period),
        'Named assignments come from case ownership. Other bank teams are shown in a separate row.')+
      '<div class="grid grid-2">'+
      section('Approval time trend',chart,'Weekly median from recorded review request or case opening to the verified decision.')+
      section('Ageing of open cases',period.current?ageChart(open,period):empty('Open-case ageing is available for the current snapshot.'),'Open a band to see the cases.')+'</div>'+
      section('Where people disagree with agents',overrideRanking(period),
        'Sample decision history for the selected period. The bank case counts above use the case register.')+
      '</div>';
  }

  window.phase6Insights={render,reviewer,matchesReviewer,orderBand,sampleTag};
})();
