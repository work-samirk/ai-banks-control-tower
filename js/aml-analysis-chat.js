'use strict';

(() => {
  const chatStorageKey = 'professional-agents-aml-analysis-chat-v1';
  const maxQuestionLength = 500;
  const maxTurns = 16;
  const reviews = new Map();
  const chats = new Map();
  const prompts = [
    'Summarise the merchant activity.',
    'What is unusual about the two refunds?',
    'What evidence is still missing?',
    'Why does this case need review?',
    'What changed after the re-run?'
  ];

  function chatKey(model) {
    return [model.caseId, model.selectedAttemptId || 'pending'].join(':');
  }

  function readChats() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(chatStorageKey) || '{}');
      for(const [key,chat] of Object.entries(saved)){
        if(typeof chat?.draft !== 'string' || !Array.isArray(chat.turns))continue;
        const turns = chat.turns.filter(item => typeof item.question === 'string' &&
          typeof item.text === 'string' && Array.isArray(item.citations)).slice(-maxTurns);
        chats.set(key,{draft:chat.draft.slice(0,maxQuestionLength),turns});
      }
    }catch{}
  }

  function storeChats() {
    try { sessionStorage.setItem(chatStorageKey,JSON.stringify(Object.fromEntries(chats))); }catch{}
  }

  function getChat(key) {
    if(!chats.has(key))chats.set(key,{draft:'',turns:[]});
    return chats.get(key);
  }

  function isReady(model) {
    return Boolean(model?.selectedAttemptId && model.status === 'completed');
  }

  function statusText(model) {
    if(model.status === 'running')return 'Ask AI opens after the selected evidence check completes.';
    if(model.status === 'blocked')return 'The selected attempt is blocked. Choose a completed attempt to ask about its evidence.';
    return 'Choose a completed attempt to ask about its evidence.';
  }

  function sourceChips(model,citations) {
    const sourceById = new Map(model.sources.map(source => [source.id,source]));
    const available = citations.filter(citation => sourceById.has(citation.id));
    if(!available.length)return '';
    return '<div class="aml-chat-citations" aria-label="Sources for this answer">' +
      available.map(citation => {
        const record = sourceById.get(citation.id);
        const reference = citation.reference || record.reference;
        const label = icon('FileText') + '<span>' + esc(citation.title || record.title) +
          (reference ? '<small>' + esc(reference) + '</small>' : '') + '</span>';
        return btn(label,'aml-analysis-source',model.selectedAttemptId+'|'+citation.id,'aml-chat-citation');
      }).join('') + '</div>';
  }

  function turnMarkup(model,turn) {
    return '<li class="aml-chat-turn"><div class="aml-chat-question"><span>You</span><p>' + esc(turn.question) +
      '</p></div><div class="aml-chat-answer"><div class="aml-chat-answer-heading">' +
      icon('Sparkles') + '<strong>Ask AI</strong></div><p>' + esc(turn.text) + '</p>' +
      sourceChips(model,turn.citations) + '</div></li>';
  }

  function render(model,{panel=false}={}) {
    if(!model || model.caseId !== 'FBC-1066')return '';
    const key = chatKey(model), chat = getChat(key), available = isReady(model);
    reviews.set(key,model);
    const suffix = panel ? 'panel' : 'page';
    const titleId = 'aml-chat-title-'+suffix, draftId = 'aml-chat-question-'+suffix, helpId = 'aml-chat-help-'+suffix;
    if(chat.turns.length && typeof requestAnimationFrame === 'function'){
      const previous = document.getElementById(titleId)?.closest('[data-aml-chat-key]');
      const position = previous?.dataset.amlChatKey === key ? previous.querySelector('.aml-chat-messages')?.scrollTop : undefined;
      requestAnimationFrame(() => {
        const current = document.getElementById(titleId)?.closest('[data-aml-chat-key]');
        if(current?.dataset.amlChatKey !== key)return;
        const transcript = current.querySelector('.aml-chat-messages');
        transcript.scrollTop = position ?? transcript.scrollHeight;
      });
    }
    return '<section class="panel aml-chat" aria-labelledby="'+titleId+'" data-aml-chat-key="'+esc(key)+'">' +
      '<div class="panel-head aml-chat-head"><div><h2 id="'+titleId+'">'+icon('Sparkles')+
      '<span>Ask AI</span></h2><p id="'+helpId+'">'+esc(available ?
        'Ask about the evidence and findings on '+model.selectedAttemptId+'.' : statusText(model))+'</p></div></div>' +
      '<div class="aml-chat-body"><ol class="aml-chat-messages" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions">' +
      chat.turns.map(turn => turnMarkup(model,turn)).join('') + '</ol>' +
      '<form class="aml-chat-form" data-aml-chat-form><label class="aml-chat-label" for="'+draftId+'">Question</label>' +
      '<div class="aml-chat-composer"><textarea name="question" id="'+draftId+'" rows="2" maxlength="'+maxQuestionLength+
      '" aria-describedby="'+helpId+'" placeholder="Ask about this attempt" required'+(available?'':' disabled')+'>'+
      esc(chat.draft)+'</textarea><button type="submit" class="btn primary"'+(available?'':' disabled')+'>'+
      icon('ArrowRight')+' Ask</button></div><p class="aml-chat-error" role="alert"></p></form>' +
      '<div class="aml-chat-prompts" aria-label="Suggested questions">'+prompts.map(prompt =>
        '<button type="button" class="btn aml-chat-prompt" data-aml-chat-prompt="'+esc(prompt)+'"'+(available?'':' disabled')+'>'+
        esc(prompt)+'</button>').join('') + '</div></div></section>';
  }

  function submitQuestion(card,question,clearDraft) {
    const key = card.dataset.amlChatKey, model = reviews.get(key);
    const cleaned = question.trim().slice(0,maxQuestionLength);
    if(!cleaned || !isReady(model))return;
    const error = card.querySelector('.aml-chat-error');
    error.textContent = '';
    let answer;
    try { answer = window.amlCaseAnalysis?.answer(model,cleaned); }catch{}
    if(typeof answer?.text !== 'string' || !answer.text){
      error.textContent = 'The answer is unavailable. Try the question again.';
      return;
    }
    const chat = getChat(key);
    const turn = {question:cleaned,text:answer.text,citations:Array.isArray(answer.citations)?answer.citations:[]};
    chat.turns.push(turn);
    while(chat.turns.length > maxTurns)chat.turns.shift();
    const output = card.querySelector('.aml-chat-messages');
    output.insertAdjacentHTML('beforeend',turnMarkup(model,turn));
    while(output.children.length > maxTurns)output.firstElementChild.remove();
    output.scrollTop = output.scrollHeight;
    if(clearDraft){
      const field = card.querySelector('[name="question"]');
      chat.draft = '';
      field.value = '';
      field.focus({preventScroll:true});
    }
    storeChats();
  }

  readChats();

  document.addEventListener('click',event => {
    const reset = event.target.closest('[data-act="presenter-reset-confirm"]');
    if(reset){
      chats.clear();
      storeChats();
      return;
    }
    const button = event.target.closest('[data-aml-chat-prompt]');
    if(!button || button.disabled)return;
    submitQuestion(button.closest('[data-aml-chat-key]'),button.dataset.amlChatPrompt,false);
  },true);

  document.addEventListener('input',event => {
    if(!event.target.matches('[data-aml-chat-form] textarea[name="question"]'))return;
    const card = event.target.closest('[data-aml-chat-key]');
    getChat(card.dataset.amlChatKey).draft = event.target.value;
    storeChats();
  });

  document.addEventListener('keydown',event => {
    if(event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing ||
      !event.target.matches('[data-aml-chat-form] textarea[name="question"]'))return;
    event.preventDefault();
    if(event.target.value.trim())event.target.form.requestSubmit();
  });

  document.addEventListener('submit',event => {
    if(!event.target.matches('[data-aml-chat-form]'))return;
    event.preventDefault();
    const question = event.target.elements.namedItem('question').value;
    submitQuestion(event.target.closest('[data-aml-chat-key]'),question,true);
  },true);

  window.amlAnalysisChat = {render};
})();
