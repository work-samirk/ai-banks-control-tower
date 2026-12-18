(() => {
  'use strict';

  const merchant = ['merchant-file', 'Merchant settlement file', 'Merchant acquiring processor', 'c13', 'SET-RB-1842', '3', [
    ['Merchant', 'Sharma Book Depot, Kochi · merchant ending 8421'],
    ['Batch', 'SET-RB-1842'],
    ['Refund', 'RF-••792 · ₹620 partial refund'],
    ['Batch total', '₹48,760 after refund']
  ]];
  const ledger = ['ledger-posting', 'Ledger posting excerpt', 'Bank general ledger', 'c11', 'GL-SET-1842', '2', [
    ['Posting batch', 'GL-SET-1842'],
    ['Bank posting', '₹49,380'],
    ['Settlement file', '₹48,760'],
    ['Difference', '₹620 · refund line not yet reflected']
  ]];
  const application = ['application', 'Savings account application excerpt', 'Bank onboarding records', 'c02', 'APP-••1044', '2', [
    ['Application', 'APP-••1044'],
    ['Product', 'Retail savings account'],
    ['Current address', 'Kochi · postal code ending 018'],
    ['Intake state', 'Pending address verification']
  ]];
  const verification = ['address', 'Address verification response', 'Identity verification provider', 'c07', 'IDV-••3294', '1', [
    ['Verification', 'IDV-••3294'],
    ['Name match', 'Passed'],
    ['Address', 'Kochi · postal code ending 042'],
    ['Address comparison', 'Mismatch with application version 2']
  ]];
  const step = (id,label,input,output,evidenceIds=[],connector='',status='Completed') =>
    ({id,label,input,output,evidenceIds,connector,status});
  const packet = (dataWindow,requiredRecords,summary,missing,recommendation,brief,findings=[],outputs=[]) =>
    ({dataWindow,requiredRecords,summary,missing,recommendation,brief,findings,outputs});
  const intake = step('request','Run requested','Case status and reference','Work queued with the originating case reference.');
  const settlementPolicy = step('scope','Scope and approval policy','Read access to acquiring and ledger records',
    'Read access granted. Journal write requires a Settlement Operations reviewer.');
  const merchantCall = step('merchant','Read merchant settlement','get_merchant_settlement(batch: SET-RB-1842, merchant: ••8421)',
    'refund: RF-••792 · refundAmount: ₹620 · settlementTotal: ₹48,760',['merchant-file'],'c13');
  const fixtures = {
    'RUN-5100': {
      version: 'settlement-reconciliation/2.0', modelVersion: 'fast-2.0 · release 2026.12', retryOf: 'RUN-5101',
      records: [merchant,ledger], boundaries: [.04,.12,.34,.53,.81,1], steps:[
        intake,settlementPolicy,merchantCall,
        step('ledger','Read ledger posting','get_ledger_postings(batch: GL-SET-1842, account: ••0192)',
          'postedTotal: ₹49,380 · refundLine: absent',['ledger-posting'],'c11'),
        step('analyse','Draft adjustment','Acquiring settlement version 3 and ledger version 2',
          'The ₹620 difference matches the pending partial refund. Draft a ₹620 settlement adjustment.',
          ['merchant-file','ledger-posting']),
        step('handoff','Validate and route','Compare batch references, refund amount and duplicate-posting check',
          'Reference, arithmetic and duplicate checks passed. Write access remains gated by reviewer approval.',
          ['merchant-file','ledger-posting'])
      ],
      result:packet('Sharma Book Depot, Kochi settlement batch SET-RB-1842',2,
        'The merchant settlement and ledger differ by ₹620. The acquiring file shows a partial refund that the ledger has not reflected.',[],
        'Request Settlement Operations approval for the ₹620 adjustment. Confirm the ledger acknowledgement after approval.',
        'Sharma Book Depot, Kochi · The acquiring file shows a ₹620 partial refund on batch SET-RB-1842. The ledger posts ₹49,380 against a ₹48,760 settlement. Request a ₹620 adjustment and verify the posting receipt.',
        [{title:'Partial refund explains the difference',detail:'₹49,380 less ₹48,760 equals the recorded ₹620 refund.',evidenceIds:['merchant-file','ledger-posting']}],
        [['Checks','Batch reference, refund arithmetic and duplicate-posting checks passed'],['Policy','Draft and route for review'],['Requested adjustment','₹620']])
    },
    'RUN-5101': {
      version: 'settlement-reconciliation/2.0', modelVersion:'fast-2.0 · release 2026.12',
      records:[merchant], boundaries:[.01,.02,.04,1], steps:[
        intake,settlementPolicy,merchantCall,
        step('ledger','Read ledger posting','get_ledger_postings(batch: GL-SET-1842, account: ••0192)',
          'Deadline exceeded. No ledger record returned.',[],'c11','Failed')
      ],
      result:packet('Sharma Book Depot, Kochi settlement batch SET-RB-1842',2,'The ledger request timed out. The acquiring file was captured.',
        ['Ledger posting excerpt'],'Retry the ledger read before preparing an adjustment.','',[],
        [['Policy','Hold while a required source is unavailable'],['Bank write','No posting requested']])
    },
    'RUN-5106': {
      version: 'individual-onboarding/2.0', modelVersion:'balanced-2.0 · release 2026.12',
      records:[application,verification], boundaries:[.03,.12,.30,.59,.85,1], steps:[
        intake,
        step('scope','Scope and activation policy','Application APP-••1044 · onboarding purpose',
          'Application and masked identity evidence are permitted. Activation requires verified address evidence.'),
        step('application','Read onboarding application','get_savings_application(id: APP-••1044)',
          'applicationVersion: 2 · addressPostalSuffix: 018',['application'],'c02'),
        step('identity','Read identity verification','get_address_verification(id: IDV-••3294, application: APP-••1044)',
          'nameMatch: passed · addressPostalSuffix: 042',['address'],'c07'),
        step('analyse','Draft evidence request','Compare the current application and verified document',
          'Address evidence conflicts. Draft a request for fresh proof of address and route to Retail Onboarding.',
          ['application','address']),
        step('handoff','Validate and hold','Check identity, address and account activation readiness',
          'Name check passed. Address check failed. Application remains on hold pending a new document.',
          ['application','address'])
      ],
      result:packet('Savings application APP-••1044 and identity check IDV-••3294',3,
        'The name matched. The postal code in the address verification response differs from the current application.',
        ['Fresh proof of current address'],'Ask the applicant for current address proof and reverify before submitting the account for activation.',
        'Savings application APP-••1044 · Name check passed. Current application shows postal suffix 018. Verified address shows suffix 042. Request fresh proof of address and route the evidence to Retail Onboarding.',
        [{title:'Address mismatch',detail:'Application suffix 018 and verified suffix 042 differ. The applicant must supply current address proof.',evidenceIds:['application','address']}],
        [['Checks','Name check passed. Address check failed.'],['Policy','Hold activation and collect new evidence'],['Readiness','Bank handoff pending fresh proof of address']])
    }
  };

  function enrichAml(run) {
    const stages=run.stages.map(stage=>{
      if(stage.id==='intake')return {...stage,input:'get_monitoring_alert_group(reference: FCM-261216-1847)'};
      if(stage.id==='sources')return {...stage,
        input:'read_scoped_investigation_bundle(account: ••3814, window: 7 to 13 December, purpose: financial crime review)',
        output:stage.output+' Returned references: '+run.evidence.map(item=>item.reference).join(', ')+'.'};
      if(stage.id==='handoff'&&stage.status==='Completed')return {...stage,
        output:'Evidence coverage passed. Financial Crime Operations receives the packet and records the bank disposition.'};
      return stage;
    });
    return {...run,modelVersion:'balanced-2.0 · release 2026.12',stages};
  }

  function enrich(run) {
    if(run.workflowVersion==='AML investigation 1.0')return enrichAml(run);
    const fixture = fixtures[run.id];
    if (!fixture) return run;
    const {version,modelVersion,records,boundaries,steps,result,retryOf} = fixture;
    const stageEnd = index => index < 0 ? run.at : run.at + Math.round(run.ms * boundaries[index]);
    const stages = steps.map((record,index) => {
      const {id} = record;
      return {...record,startedAt:stageEnd(index-1),finishedAt:stageEnd(index),
        ...(id==='analyse'?{outputRef:run.id+'/brief'}:{})};
    });
    const evidence = records.map(([id,title,source,connector,reference,recordVersion,fields]) =>
      ({id,title,source,connector,reference,version:recordVersion,at:stages.find(s=>s.evidenceIds.includes(id)).finishedAt,
        scope:'Masked source excerpt',fields}));
    return {...run,workflowVersion:version,modelVersion,stages,evidence,
      ...(run.status==='Running'?{}:{finishedAt:run.at+run.ms}),
      ...(retryOf?{replayOfRunId:retryOf}:{}),
      result:{...result,evidenceIds:evidence.map(item=>item.id)}};
  }
  window.workedBankTraces = {enrich, has: id => Object.hasOwn(fixtures,id)};
})();
