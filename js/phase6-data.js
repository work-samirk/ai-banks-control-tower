/* A stable operating snapshot for the bank prototype. All adjustments apply to seed records only. */
(() => {
  const day = 86400000;
  const hour = 3600000;
  // Use the displayed 30-day December sample window to select the records to rebalance.
  const through = Date.parse('2026-12-18T23:59:59+05:30');
  const start = through + 1000 - 30 * day;
  const overdueBoundary = Date.parse('2026-12-12T23:59:59+05:30');
  const coreConnection = 'c03';
  const previousDegraded = 'c27';
  const coreWorkflows = ['a01','a02','a20'];
  const inWindow = time => Number.isFinite(time) && time >= start && time <= through;
  const numericId = item => Number((item.id.match(/\d+/g) || []).join('')) || 0;
  const seedOrder = (a,b) => (numericId(a)*137%701) - (numericId(b)*137%701);
  const preferred = (list,predicate) => list.find(predicate) || list[0];

  function updateConnectors(connectors) {
    const recovered = connectors.find(connection=>connection.id===previousDegraded);
    if(recovered)Object.assign(recovered,{health:'Healthy',latency:184,ago:'Recovery check passed today'});
  }

  function rebalanceCases(cases, agents, connectors) {
    const open = cases.filter(item=>item.status!=='Resolved' && item.at<=through);
    const originalBlocked = open.filter(item=>item.status==='Blocked');
    const keepBlocked = new Set([
      ...originalBlocked.filter(item=>item.featured),
      ...originalBlocked.filter(item=>!item.featured).sort(seedOrder)
    ].slice(0,15));
    for(const item of originalBlocked){
      if(!keepBlocked.has(item))item.status='Open';
    }

    // Retain the original approved work packets and sample regulatory deadlines.
    const past = open.filter(item=>Number.isFinite(item.deadline)&&item.deadline<through);
    const retainedFeatured = past.filter(item=>item.featured);
    const candidates = past.filter(item=>!item.featured).sort((a,b)=>
      Number(keepBlocked.has(b))-Number(keepBlocked.has(a)) || seedOrder(a,b));
    const keepLate = new Set([...retainedFeatured,...candidates].slice(0,40));
    for(const item of open){
      if(!Number.isFinite(item.deadline))continue;
      if(keepLate.has(item)){
        item.deadline = Math.max(item.deadline,overdueBoundary,item.at+hour);
      }else if(!item.featured&&item.deadline<through){
        item.deadline = through + day + (numericId(item)%3)*day + (numericId(item)%10)*hour;
      }
    }
    const closedWithDeadline = cases.filter(item=>item.status==='Resolved'&&item.verifiedOutcome&&
      inWindow(item.resolvedAt)&&Number.isFinite(item.deadline));
    const lateTarget = closedWithDeadline.length - Math.round(closedWithDeadline.length*.87);
    const alreadyLate = closedWithDeadline.filter(item=>item.deadline<item.resolvedAt);
    const keepClosedLate = new Set([
      ...alreadyLate.filter(item=>item.featured),
      ...alreadyLate.filter(item=>!item.featured).sort(seedOrder)
    ].slice(0,lateTarget));
    for(const item of alreadyLate){
      if(!keepClosedLate.has(item)){
        item.deadline=item.resolvedAt+(1+numericId(item)%22)*hour;
      }
    }

    // Keep the affected bank-system cases on the three current core workflows. Other open
    // cases use their workflow's existing specialist system, while past attempts keep their history.
    const agentIndex = new Map(agents.map(agent=>[agent.id,agent]));
    const connectorIndex = new Map(connectors.map(connector=>[connector.id,connector]));
    for(const item of cases.filter(record=>record.status!=='Resolved' && record.connector===coreConnection)){
      if(coreWorkflows.includes(item.agent))continue;
      const secondary=agentIndex.get(item.agent)?.dependencies.filter(id=>id!==coreConnection)||[];
      const replacement=preferred(secondary,id=>connectorIndex.get(id)?.health==='Healthy');
      if(replacement)item.connector=replacement;
    }
  }

  function rebalanceRuns(runs,cases) {
    const caseIndex = new Map(cases.map(item=>[item.id,item]));
    const active = runs.filter(item=>inWindow(item.at));
    const models = [
      {name:'Fast model',total:140,incomplete:6},
      {name:'Balanced model',total:405,incomplete:20},
      {name:'Reasoning model',total:46,incomplete:1}
    ];
    const fixed = new Map([
      ['RUN-5100',{status:'Waiting review',model:'Fast model'}],
      ['RUN-5101',{status:'Failed',model:'Fast model'}],
      ['RUN-5106',{status:'Running',model:'Balanced model'}],
      ['RUN-7401',{status:'Blocked',model:'Balanced model'}],
      ['RUN-7402',{status:'Completed',model:'Balanced model'}],
      ['RUN-7411',{status:'Completed',model:'Balanced model'}],
      ['RUN-7412',{status:'Blocked',model:'Balanced model'}],
      ['RUN-7413',{status:'Completed',model:'Balanced model'}],
      ['RUN-5134',{status:'Failed',model:'Fast model'}],
      ['RUN-5167',{status:'Failed',model:'Balanced model'}],
      ['RUN-5200',{status:'Failed',model:'Reasoning model'}]
    ]);
    const preservedRepeats=new Set(['RUN-5100','RUN-7402','RUN-7411','RUN-7413']);
    const ranked = active.filter(item=>!fixed.has(item.id)).sort(seedOrder);
    const byModel=new Map(models.map(model=>[model.name,{count:0,incomplete:0}]));
    const assignment=new Map();
    for(const run of active){
      const rule=fixed.get(run.id);
      if(rule){
        assignment.set(run.id,rule);
        const counters=byModel.get(rule.model);
        counters.count++;
        counters.incomplete+=Number(rule.status!=='Completed');
      }
    }
    // Assign actual paused runs to cases awaiting the specified person. Completed technical
    // attempts may still have a pending business decision, so these counts are independent.
    const waitingIds=new Set(active.filter(item=>fixed.get(item.id)?.status==='Waiting review').map(item=>item.caseId));
    const statusPools=[
      {status:'Waiting review',remaining:13,accept:item=>caseIndex.get(item.caseId)?.status==='Needs review'&&!waitingIds.has(item.caseId)},
      {status:'Blocked',remaining:5,accept:item=>caseIndex.get(item.caseId)?.status==='Blocked'},
      {status:'Failed',remaining:1,accept:item=>!caseIndex.get(item.caseId)?.featured}
    ];
    for(const model of models){
      const counters=byModel.get(model.name);
      while(counters.incomplete<model.incomplete){
        const pool=statusPools.find(item=>item.remaining>0);
        const candidate=ranked.find(item=>!assignment.has(item.id)&&pool.accept(item));
        if(!candidate)break;
        assignment.set(candidate.id,{model:model.name,status:pool.status});
        if(pool.status==='Waiting review')waitingIds.add(candidate.caseId);
        pool.remaining--;
        counters.count++;
        counters.incomplete++;
      }
    }
    // Give each completed attempt its route. Prefer its original route when there is capacity.
    for(const run of ranked){
      if(assignment.has(run.id))continue;
      const model=preferred(
        models.filter(route=>byModel.get(route.name).count<route.total),
        route=>route.name===run.model
      );
      if(!model)continue;
      assignment.set(run.id,{model:model.name,status:'Completed'});
      byModel.get(model.name).count++;
    }

    // Keep a small number of traceable retries. Other historic pairs are scheduled evidence
    // refreshes with a separate first attempt, each retaining its own run ID and meter cost.
    const repeatCandidates=active.filter(item=>item.attempt>1 && assignment.get(item.id)?.status==='Completed' &&
      !preservedRepeats.has(item.id)).sort(seedOrder);
    const completedRepeats=new Set([
      ...active.filter(item=>preservedRepeats.has(item.id)&&assignment.get(item.id)?.status==='Completed'),
      ...repeatCandidates
    ].slice(0,30).map(item=>item.id));
    const byCase=new Map();
    for(const run of runs){
      if(!byCase.has(run.caseId))byCase.set(run.caseId,[]);
      byCase.get(run.caseId).push(run);
    }
    for(const run of active){
      const item=caseIndex.get(run.caseId), update=assignment.get(run.id);
      if(!update)continue;
      if(!preservedRepeats.has(run.id)) {
        const replay=completedRepeats.has(run.id) ? byCase.get(run.caseId).find(prev=>prev.at<run.at) : null;
        run.attempt=replay?2:1;
        run.replayOfRunId=replay?.id;
      }
      Object.assign(run,update);
      if(item && !item.featured && item.status!=='Resolved' && run.connector===coreConnection && item.connector!==coreConnection){
        run.connector=item.connector;
      }
    }
  }

  // Shared workflows are allocated to the bank teams using their tooling. Move complete
  // portions of matched metering rows so requests, outcomes, model charges and amounts by
  // workflow, date and route remain unchanged. The customer support workflow now belongs
  // to the deployed Complaints and grievances team.
  const allocations={
    'account-opening':['a02'],
    'customer-support':['a07'],
    'merchant-settlement':['a08','a22','a23'],
    'loan-readiness':['a15','a17','a18'],
    'gl-reconciliation':['a24','a45','a47'],
    'fraud-alert':['a30'],
    'regulatory-change':['a38','a48'],
    'incident-recovery':['a43']
  };
  const measured = [
    'runs','completed','input','cached','output','outcomes','checks','checksPassed',
    'exceptions','modelPaise','toolsPaise'
  ];
  function rebalanceMeter(rows) {
    return rows.flatMap(source=>{
      const agents=allocations[source.workflow]||[];
      if(source.kind!=='daily'||source.sandbox||!agents.length||source.runs<100)return [source];
      const primary={...source};
      const shares=agents.map((agentId,index)=>{
        const allocated={...source,id:source.id+'-'+agentId,agentId,allocationSource:source.id};
        for(const key of measured){
          const share=Math.floor((source[key]||0)*(.018+index*.004));
          allocated[key]=share;
          primary[key]=(primary[key]||0)-share;
        }
        return allocated;
      });
      return [primary,...shares].map(Object.freeze);
    });
  }

  function connectionFix(agent, open, connector, deployment) {
    if(!['Active','Live','Shadow'].includes(deployment(agent.id)))return false;
    if(!agent.dependencies.includes(coreConnection) || connector(coreConnection)?.health!=='Degraded')return false;
    return (open||[]).some(item=>item.agent===agent.id&&item.connector===coreConnection);
  }

  window.phase6Data={rebalanceCases,rebalanceRuns,rebalanceMeter,updateConnectors,connectionFix};
})();
