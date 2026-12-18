'use strict';

(() => {
  function renderAgentPicker(agents, current, target) {
    const id=target.startsWith('runs')?'run-agent-picker':'usage-agent-picker';
    const known=agents.find(a=>a.id===current);
    const groups=new Map(branches.map(b=>[b.id,[]]));
    for(const agent of agents){
      if(!groups.has(agent.branch))groups.set(agent.branch,[]);
      groups.get(agent.branch).push(agent);
    }
    const choice=(entity)=>{
      const selected=entity.id===current;
      return '<button type="button" role="option" tabindex="-1" id="'+id+'-'+esc(entity.id||'all')+'" aria-selected="'+selected+
        '" data-agent-option="'+esc(entity.id)+'">'+esc(entity.name)+(selected?icon('Check'):'')+'</button>';
    };
    const grouped=[...groups].map(([branchId,items])=>{
      const name=branch(branchId)?.short||'Other agents';
      return items.length?'<div role="group" data-agent-option-group aria-label="'+esc(name)+'"><p>'+esc(name)+'</p>'+
        items.map(choice).join('')+'</div>':'';
    }).join('');
    return '<div class="p6-agent-field"><span>Agent</span><details class="p6-agent-picker" data-agent-path="'+esc(target)+'" id="'+id+'">'+
      '<summary aria-label="Filter by agent: '+esc(known?.name||'All agents')+'"><span>'+esc(known?.name||'All agents')+'</span>'+icon('ChevronDown')+'</summary>'+
      '<div class="p6-agent-menu"><input type="search" role="combobox" aria-label="Search agents" aria-autocomplete="list" aria-expanded="false" aria-controls="'+id+
      '-options" placeholder="Search agents" data-agent-search><div role="listbox" id="'+id+'-options" class="p6-agent-options" aria-label="Agents grouped by bank function">'+
      choice({id:'',name:'All agents'})+grouped+'</div><p data-agent-no-results hidden>No agents match this search.</p></div></details></div>';
  }

  function visibleChoices(picker) {
    return [...picker.querySelectorAll('[data-agent-option]:not([hidden])')];
  }

  function filter(picker, input) {
    const q=input.value.toLocaleLowerCase().trim();
    picker.querySelectorAll('[data-agent-option]').forEach(button=>{
      button.hidden=q!==''&&!button.textContent.toLocaleLowerCase().includes(q);
      button.classList.remove('p6-option-active');
    });
    picker.querySelectorAll('[data-agent-option-group]').forEach(group=>{
      group.hidden=!group.querySelector('[data-agent-option]:not([hidden])');
    });
    picker.querySelector('[data-agent-no-results]').hidden=visibleChoices(picker).length!==0;
    input.removeAttribute('aria-activedescendant');
  }

  function selectOption(picker, option) {
    const values=new URLSearchParams(params);
    const selected=option.dataset.agentOption;
    if(selected)values.set('agent',selected);else values.delete('agent');
    const url=picker.dataset.agentPath+(values.size?'?'+values:'');
    picker.open=false;
    go(url);
    requestAnimationFrame(()=>get(picker.id)?.querySelector('summary')?.focus({preventScroll:true}));
  }

  document.addEventListener('toggle',event=>{
    const picker=event.target;
    if(!picker.matches?.('.p6-agent-picker'))return;
    const input=picker.querySelector('[data-agent-search]');
    input.setAttribute('aria-expanded',String(picker.open));
    if(picker.open&&document.activeElement!==input)input.focus({preventScroll:true});
  },true);

  document.addEventListener('input',event=>{
    if(event.target.matches('[data-agent-search]'))filter(event.target.closest('.p6-agent-picker'),event.target);
  });

  document.addEventListener('click',event=>{
    const summary=event.target.closest('.p6-agent-picker > summary');
    if(summary&&!summary.parentElement.open){
      const picker=summary.parentElement, input=picker.querySelector('[data-agent-search]');
      input.value='';
      filter(picker,input);
    }
    const choice=event.target.closest('[data-agent-option]');
    if(choice){
      selectOption(choice.closest('.p6-agent-picker'),choice);
      return;
    }
    for(const picker of document.querySelectorAll('.p6-agent-picker[open]')){
      if(!picker.contains(event.target))picker.open=false;
    }
  });

  document.addEventListener('keydown',event=>{
    const input=event.target;
    const picker=input.closest?.('.p6-agent-picker[open]');
    if(!picker)return;
    if(event.key==='Escape'){
      event.preventDefault();
      event.stopPropagation();
      picker.open=false;
      picker.querySelector('summary').focus();
      return;
    }
    if(!input.matches('[data-agent-search]')||!['ArrowDown','ArrowUp','Enter'].includes(event.key))return;
    const choices=visibleChoices(picker);
    if(!choices.length)return;
    const current=choices.findIndex(button=>button.id===input.getAttribute('aria-activedescendant'));
    event.preventDefault();
    if(event.key==='Enter'){
      selectOption(picker,choices[Math.max(current,0)]);
      return;
    }
    const down=event.key==='ArrowDown';
    const next=current<0?(down?0:choices.length-1):Math.max(0,Math.min(choices.length-1,current+(down?1:-1)));
    choices.forEach(button=>button.classList.toggle('p6-option-active',button===choices[next]));
    input.setAttribute('aria-activedescendant',choices[next].id);
    choices[next].scrollIntoView({block:'nearest'});
  });

  window.renderAgentPicker=renderAgentPicker;
})();
