'use strict';
// Keep v45's order and separate screens. Combine only the screens approved in the review.
const fullGroups=new Set(['mfa','recovery','sessions','mailRules','messengerSessions','messengerMfa','thirdParty','governmentAccess']);
const fullGroupKey=q=>q.kind==='governmentContact'?'governmentAccess':q.id==='social-mfa'?q.id:q.kind||q.id;
function fullScreens(a){
 const seen=new Set(),rows=adaptiveQuestions(a),screens=[];
 for(const q of rows){
  const k=fullGroupKey(q);
  if(!fullGroups.has(k))screens.push({key:q.id,kind:k,items:[q]});
  else if(!seen.has(k)){seen.add(k);screens.push({key:k,kind:k,items:rows.filter(x=>fullGroupKey(x)===k)});}
 }
 return screens;
}
function fullAt(){
 const all=visibleQuestions(),screens=fullScreens(STATE.answers),id=all[STATE.index]?.id;
 const n=Math.max(0,screens.findIndex(g=>g.items.some(q=>q.id===id)));
 return {all,screens,n,g:screens[n]};
}
function fullMove(dir){
 const {all,screens,n,g}=fullAt(),to=n+dir;
 if(dir>0&&g.kind==='situation'&&STATE.answers.situation==='incident'){pauseTimer();renderEmergency();return;}
 if(dir>0)for(const q of g.items)record('question-finished',q.id);
 if(to<0){start();return;}
 if(to>=screens.length){finish();return;}
 STATE.index=all.findIndex(q=>q.id===screens[to].items[0].id);
 renderQuestion();scrollPageTop();
}
const fullHead={
 mailRules:['Есть ли в вашей почте незнакомая пересылка или правила для писем?'],
 mfa:['Включено ли дополнительное подтверждение входа в ваши аккаунты?','Включено ли дополнительное подтверждение входа в этот аккаунт?'],
 recovery:['Сможете ли вы восстановить доступ к аккаунтам, если потеряете телефон?','Сможете ли вы восстановить доступ к этому аккаунту, если потеряете телефон?'],
 sessions:['Все ли устройства, на которых выполнен вход в ваши аккаунты, вам знакомы?','Все ли устройства, на которых выполнен вход в этот аккаунт, вам знакомы?'],
 thirdParty:['Есть ли ненужные или незнакомые приложения и сайты, связанные с вашими аккаунтами?','Есть ли приложения или сайты, которые вы не узнаёте или больше не используете?'],
 messengerSessions:['Все ли устройства, подключённые к вашим мессенджерам, вам знакомы?',t=>'Все ли устройства, подключённые к '+t+', вам знакомы?'],
 messengerMfa:['Включён ли дополнительный пароль или PIN для входа в ваши мессенджеры?',t=>'Включён ли дополнительный пароль или PIN для входа в '+t+'?'],
 governmentAccess:['Все ли устройства, с которых входили на Госуслуги, вам знакомы? Есть ли у вас доверенный контакт?']
};
function fullHeading(g){
 const {kind,items}=g,headline=fullHead[kind];
 if(!headline)return items[0].title;
 if(items.length===1)return (typeof headline[1]==='function'?headline[1](items[0].title):headline[1])||items[0].title;
 const names=items.map(q=>q.title);
 if(kind==='recovery'&&names.includes('Аккаунт Apple')&&names.includes('Аккаунт Google')){
  if(names.length===2)return 'Сможете ли вы восстановить доступ к своим аккаунтам Apple и Google, если потеряете телефон?';
  if(names.length===3&&names.some(t=>t.startsWith('Основная почта')))return 'Сможете ли вы восстановить доступ к аккаунтам Apple, Google и основной почте, если потеряете телефон?';
 }
 return headline[0];
}
function fullGuide(q){return q.diagnostic||q.id==='copy-types'?instructionFor(q,STATE.answers):null;}
function fullHint(questions){
 const shared=questions.length>1;
 const guides=questions.map(q=>({q,guide:fullGuide(q)})).filter(x=>x.guide);
 if(!guides.length)return '';
 return '<details class="full-hint" data-full-hint="'+e(questions.map(q=>q.id).join('|'))+'"><summary>Как проверить и выбрать ответ?</summary>'+
 guides.map(({q,guide})=>(shared?'<h3>'+e(q.kind==='governmentAccess'?'Устройства':q.kind==='governmentContact'?'Доверенный контакт':q.kind==='mailRules'?q.target.title:q.title)+'</h3>':'')+
 (guide.inspectSteps?.length?'<ol>'+guide.inspectSteps.map(s=>'<li>'+e(s)+'</li>').join('')+'</ol>':'<p>'+e(guide.inspect)+'</p>')+
 (guide.inspectUrl?'<p><a href="'+e(guide.inspectUrl)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+e(guide.inspectLinkLabel||'Открыть справку')+'</a></p>':'')).join('')+'</details>';
}
const serviceExamples=[
 ['Электронная почта','Gmail, Mail.ru, Яндекс Почта'],
 ['Мессенджеры','Telegram, WhatsApp, Signal'],
 ['Другие соцсети','ВКонтакте, Одноклассники, Reddit'],
 ['Банковские приложения','СберБанк Онлайн, Т-Банк'],
 ['Государственные сервисы','Госуслуги, личный кабинет ФНС'],
 ['Облака и фото','iCloud, Google Фото, Яндекс Диск'],
 ['Покупки, кинотеатры, игры и подписки','Ozon, Кинопоиск, Steam'],
 ['Рабочие сервисы','Рабочая почта, Битрикс24, сервисы для документов и видеовстреч'],
 ['Ничего из перечисленного','Если не пользуетесь ни одной из этих категорий']
];
function serviceHint(){return '<details class="full-hint" data-full-hint="services"><summary>Что относится к каждой категории?</summary><dl>'+serviceExamples.map(([name,examples])=>'<dt><strong>'+e(name)+'</strong></dt><dd>'+e(examples)+'</dd>').join('')+'</dl><p>Это примеры. Если вы пользуетесь похожим сервисом, отметьте его категорию.</p></details>';}
function fullField(q,single,withHint){
 const v=STATE.answers[q.id], title=q.kind==='governmentAccess'?'Устройства':q.kind==='governmentContact'?'Доверенный контакт':q.kind==='mailRules'?q.target.title:q.title;
 return '<fieldset class="confirm-control'+(single?' review-single':'')+'"><legend'+(single&&!['mfa','recovery','sessions','thirdParty','mailRules'].includes(q.kind)?' class="flow-sr"':'')+'>'+e(single&&!['mfa','recovery','sessions','thirdParty','mailRules'].includes(q.kind)?'Варианты ответа':title)+'</legend>'+
 (q.id==='services'?serviceHint():withHint?fullHint([q]):'')+
 q.options.map(o=>'<label class="save-choice"><input type="'+(q.multi?'checkbox':'radio')+'" name="'+e(q.id)+'" data-full-id="'+e(q.id)+'" value="'+e(o.value)+'" '+((q.multi?v?.includes(o.value):v===o.value)?'checked':'')+'>'+e(o.label)+'</label>').join('')+
 (STATE.pilot.enabled?'<button class="text-button" data-question-issue="'+e(q.id)+'">Вопрос непонятен</button>':'')+'</fieldset>';
}
function fullNeedsAnswer(q){
 const answer=STATE.answers[q.id];
 return answer===undefined||q.id==='people-sharing'&&answer==='unsafe';
}
const fullNativeRender=renderQuestion;
renderQuestion=function(){
 flowExit();cleanAnswers();
 const {all,screens,n,g}=fullAt();if(!g)return fullNativeRender();
 const q=g.items[0], multi=g.items.length>1, final=g.kind==='finish-feeling';
 if(!g.items.some(x=>x.id===all[STATE.index]?.id))STATE.index=all.findIndex(x=>x.id===q.id);
 if(q.fields)return fullNativeRender();
 STATE.view='quiz';
 const sharedHint=multi&&['governmentAccess','messengerSessions','messengerMfa'].includes(g.kind);
 const intro=final?'<div class="review-finish-copy"><p>'+e(closingCopy[0])+'</p><p>Спасибо, что дошли до конца. <strong>Вы на финише.</strong> Дальше — ваш результат и персональный план действий.</p></div>':
 (q.help||g.kind==='mailRules'||g.kind==='thirdParty'||g.kind==='sessions'?'<p class="question-help">'+e(g.kind==='mailRules'?(multi?'Проверьте каждый ящик отдельно. Посмотрите, не пересылаются ли ваши письма на незнакомый адрес и нет ли правил, которые вы не создавали.':'Посмотрите, не пересылаются ли ваши письма на незнакомый адрес и нет ли правил, которые вы не создавали.'):g.kind==='thirdParty'?'Посмотрите, где вы входили через Apple или Google и каким приложениям давали доступ к данным аккаунта или почте. Если вы просто указали адрес при регистрации, такой сайт здесь учитывать не нужно.':g.kind==='sessions'?'Проверьте список устройств в каждом аккаунте. Отдельно отметьте, если видите незнакомое устройство или устройство, которым больше не пользуетесь.':q.help)+'</p>':'')+(g.kind==='transfer'?memoLink:'');
 const pending=g.items.some(q=>fullNeedsAnswer(q)||(q.multi&&!STATE.answers[q.id]?.length));
 root.innerHTML=iconize('<section class="wizard compact-quiz full-quiz'+(final?' full-finish':'')+'"><div class="wizard-top"><span>'+e(multi?'Цифровая гигиена':q.section||'Цифровая гигиена')+'</span><span>Экран '+(n+1)+' из '+screens.length+' по текущему профилю</span></div><div class="progress-track"><i style="width:'+((n+1)/screens.length*100)+'%"></i></div><h1>'+e(fullHeading(g))+'</h1>'+intro+
 (sharedHint?fullHint(g.items):'')+g.items.map(x=>fullField(x,!multi,!sharedHint)).join('')+
 '<div class="wizard-actions"><button class="secondary" id="back">Назад</button>'+(pending?'<button class="text-button" data-full-skip>'+(multi?'Продолжить без остальных ответов':'Пропустить')+'</button>':'')+'<button class="primary" id="next" '+(pending?'disabled':'')+'>'+(final?'Показать результат':'Далее')+'</button></div>'+
 (!STATE.save?'<button class="text-button" data-enable-save>Включить сохранение на этом устройстве</button>':'<p class="save-status">Прогресс сохраняется в этом браузере.</p>')+
 (STATE.pilot.enabled?'<div class="pilot-strip"><span>Пилот · <b id="pilot-time">'+timerLabel()+'</b></span><button class="text-button" data-pause>'+(STATE.pilot.timer?'Пауза':'Продолжить таймер')+'</button></div>':'')+'</section>');
 persist();
};
next=function(){fullMove(1);};
document.addEventListener('click',ev=>{
 const b=ev.target.closest?.('button');if(!b||STATE.view!=='quiz')return;
 if(b.id==='back'){ev.stopImmediatePropagation();fullMove(-1);return;}
 if(b.hasAttribute('data-full-skip')){for(const q of fullAt().g.items)if(fullNeedsAnswer(q))STATE.answers[q.id]=q.multi?[]:'skip';fullMove(1);}
},true);
document.addEventListener('change',ev=>{
 const el=ev.target,id=el.dataset.fullId;if(!id||STATE.view!=='quiz')return;
 if(el.type==='checkbox'){
  const values=new Set(STATE.answers[id]||[]),exclusive=id==='copy-types'?['none','unknown']:id==='storage'?['unknown']:['none'];
  if(el.checked){
   if(exclusive.includes(el.value))values.clear();else for(const v of exclusive)values.delete(v);
   values.add(el.value);
  }else values.delete(el.value);
  STATE.answers[id]=[...values];
 }else STATE.answers[id]=el.value;
 if(id==='breach'&&STATE.answers.breach!=='found')delete STATE.answers['breach-type'];
 const y=window.scrollY,open=new Set([...root.querySelectorAll('[data-full-hint][open]')].map(d=>d.dataset.fullHint));
 renderQuestion();
 for(const d of root.querySelectorAll('[data-full-hint]'))d.open=open.has(d.dataset.fullHint);
 const swap=[...root.querySelectorAll('[data-full-id]')].find(x=>x.dataset.fullId===id&&x.value===el.value);
 swap?.focus({preventScroll:true});window.scrollTo(0,y);
});
