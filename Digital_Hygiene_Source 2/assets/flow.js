'use strict';
// Navigation state is independent of the diagnostic and index model.
const FLOW={tab:'result',selected:null,positions:{result:0,plan:0,action:0},tiers:new Set(),domains:new Set(),initialized:false,undo:null};
const flowTabs=['result','plan','action'];
function flowRemember(){
 if(!STATE.baseline)return;
 STATE.routeView={selected:FLOW.selected,tab:FLOW.tab,positions:{...FLOW.positions},tiers:[...FLOW.tiers],domains:[...FLOW.domains]};
 persist();
}
function flowRestore(tasks){
 const saved=STATE.routeView;
 FLOW.initialized=true;
 if(!saved)return;
 FLOW.tab=flowTabs.includes(saved.tab)?saved.tab:'result';
 FLOW.selected=tasks.some(t=>t.id===saved.selected)?saved.selected:null;
 for(const id of flowTabs){const y=saved.positions?.[id];if(Number.isFinite(y)&&y>=0)FLOW.positions[id]=y;}
 FLOW.tiers=new Set(Array.isArray(saved.tiers)?saved.tiers.filter(x=>PRIORITIES.some(p=>p.id===x)):[]);
 FLOW.domains=new Set(Array.isArray(saved.domains)?saved.domains.filter(x=>typeof x==='string'):[]);
}
function flowNextReady(tasks){const main=tasks.filter(t=>!t.advisory&&t.requires.every(id=>!tasks.some(d=>d.id===id&&!isComplete(d))));return flowAvailable(main)||flowAvailable(tasks);}
function flowCompletion(task,answers){
 const byId=new Map(adaptiveQuestions(answers).map(q=>[q.id,q]));
 return task.controls.flatMap(id=>{
  const q=byId.get(id);
  if(!q||observation(q,answers)==='good')return [];
  return [{q,choices:q.options.filter(o=>o.score===1)}];
 });
}
function flowNeedsCopyMethod(fields,answers){return fields.some(({q})=>['copy-state','copy-test'].includes(q.id))&&!(answers['copy-types']||[]).some(x=>['device','external','versions'].includes(x));}
function flowCanComplete(task,tasks,answers){
 if(!task||isComplete(task)||task.requires.some(id=>tasks.some(d=>d.id===id&&!isComplete(d))))return false;
 const fields=flowCompletion(task,answers);
 return fields.length>0&&fields.every(({q,choices})=>choices.length&&observation(q,answers)!=='safety');
}
function flowApply(task,fields,answers,values={},copyMethod=''){
 const next={...answers};
 for(const {q,choices} of fields){
  const o=choices.length===1?choices[0]:choices.find(c=>c.value===values[q.id]);
  if(!o)return null;
  next[q.id]=q.multi?[o.value]:o.value;
 }
 if(flowNeedsCopyMethod(fields,answers)){
  if(!['device','external','versions','device+external'].includes(copyMethod))return null;
  next['copy-types']=copyMethod.split('+');
 }
 return task.controls.every(id=>{const q=adaptiveQuestions(next).find(x=>x.id===id);return q&&observation(q,next)==='good';})?next:null;
}
function flowMark(task,values={},copyMethod=''){
 const tasks=plan();
 if(!flowCanComplete(task,tasks,STATE.answers))return;
 const next=flowApply(task,flowCompletion(task,STATE.answers),STATE.answers,values,copyMethod);
 if(!next){toast('Выберите, что получилось.');return;}
 flowSaveCompletion(task,next);
}
function flowCompletionNote({finished=false}={}){
 if(!FLOW.undo)return '';
 return `<div class="flow-step-note"><span>${finished?'Доступные шаги выполнены.':'Предыдущий шаг выполнен.'}</span><button class="flow-text" data-flow-undo>Отменить отметку</button></div>`;
}
function flowFocusHeading(){
 const heading=root.querySelector('#flow-view-'+FLOW.tab+' h1');
 if(heading){heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});}
}
function flowSaveCompletion(task,nextAnswers){
 const previous={...STATE.answers};
 FLOW.positions[FLOW.tab]=window.scrollY;
 STATE.answers=nextAnswers;record('checked',task.id);pauseTimer();cleanAnswers();
 const keys=new Set([...Object.keys(previous),...Object.keys(STATE.answers)]);
 FLOW.undo={id:task.id,items:Object.fromEntries([...keys].filter(k=>JSON.stringify(previous[k])!==JSON.stringify(STATE.answers[k])).map(k=>[k,previous[k]]))};
 const next=flowNextReady(plan());
 FLOW.tab=next?'action':'result';
 FLOW.selected=next?.id||task.id;
 renderResult({resetScroll:true});
 flowFocusHeading();
 const live=root.querySelector('#flow-live');
 if(live)live.textContent=next?'Шаг выполнен. Следующее действие: '+next.title+'.':'Доступные шаги выполнены.';
}
function flowMemoCard(){
 return `<a class="flow-memo-card" href="memo.html" target="_blank" rel="noopener"><span class="flow-memo-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5.5C9.5 3.8 6.5 3.5 3 4.5v14c3.5-1 6.5-.7 9 1 2.5-1.7 5.5-2 9-1v-14c-3.5-1-6.5-.7-9 1Zm0 0v14"/></svg></span><span class="flow-memo-copy"><span class="flow-overline">Памятка</span><strong>Памятка по цифровой безопасности</strong><small>Что делать при подозрительном звонке, взломе аккаунта или потере телефона.</small><span class="flow-memo-cta">Открыть памятку</span></span></a>`;
}
function flowMean(min,max){const a=Number(min),b=Number(max);return Math.round(((Number.isFinite(a)?a:0)+(Number.isFinite(b)?b:0))/2);}
function flowTime(min,max){const n=flowMean(min,max);return '≈ '+(n>=60?Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':''):n+' мин');}
function flowExit(){document.body.classList.remove('flow-mode');}
const flowHomeBefore=renderHome,flowQuestionBefore=renderQuestion,flowStartBefore=start,flowEmergencyBefore=renderEmergency;
renderHome=function(...args){if(STATE.view==='result'){FLOW.positions[FLOW.tab]=window.scrollY;flowRemember();scrollPageTop();}flowExit();return flowHomeBefore(...args);};
renderQuestion=function(...args){flowExit();return flowQuestionBefore(...args);};
start=function(...args){
 flowExit();const value=flowStartBefore(...args);
 if(Object.keys(STATE.answers).length){
  const button=root.querySelector('#begin');
  if(button){button.textContent='Начать заново';button.insertAdjacentHTML('beforebegin','<button class="secondary" data-resume>'+ (STATE.baseline?'Продолжить маршрут':'Продолжить диагностику')+'</button>');}
 }
 return value;
};
renderEmergency=function(...args){flowExit();return flowEmergencyBefore(...args);};
const flowIcon=(name)=>name==='alert'?'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3 2 21h20L12 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 9v5m0 3v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>':name==='check'?'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.5"/><path d="m7.5 12 3 3 6-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>':'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.5"/></svg>';
function flowOverview(tasks=plan()){return routeOverview(tasks,isComplete);}
function flowAvailable(tasks=plan()){return nextTask(tasks);}
function flowSelectTask(tasks){const t=tasks.find(t=>t.id===FLOW.selected);if(t)return t;const next=flowNextReady(tasks);FLOW.selected=next?.id||tasks[0]?.id||null;return next||tasks[0];}
function flowInstructions(t){return (t.parts||[t]).flatMap(part=>part.steps.map((text,i)=>({text,part,index:i})));}
function flowStatus(t){return isComplete(t)?'Подтверждено':stateFor(t).status==='blocked'?'Не получается':stateFor(t).status==='deferred'?'Отложено':t.limited?'Есть ограничение':t.advisory?'Дополнительная проверка':t.verify?'Нужно проверить':'Нужно исправить';}
function flowShell(){return `<section class="flow-app result" aria-label="Результат диагностики и маршрут"><div class="flow-header"><button data-home class="flow-brand">Digital Hygiene.</button><div><button data-flow-settings aria-label="Открыть настройки маршрута">Настройки</button><button id="download-pdf">Сохранить PDF</button></div></div><nav class="flow-nav" role="tablist" aria-label="Разделы маршрута" style="--flow-tab:0"><span class="flow-nav-pill" aria-hidden="true"></span>${[['result','Результат'],['plan','Мой план'],['action','Действия']].map(([id,title],i)=>`<button role="tab" id="flow-tab-${id}" aria-controls="flow-view-${id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-flow-tab="${id}"><span class="flow-nav-icon">${flowIcon(i===0?'check':'circle')}</span><span>${title}</span></button>`).join('')}</nav><div class="flow-content">${['result','plan','action'].map(id=>`<div id="flow-view-${id}" class="flow-view" role="tabpanel" aria-labelledby="flow-tab-${id}" ${id==='result'?'':'hidden'}></div>`).join('')}</div><nav class="flow-dock" aria-label="Общий прогресс маршрута"><div class="flow-dock-metric"><span id="flow-progress-label" aria-live="polite"></span><div class="flow-track" role="progressbar" aria-label="Подтверждённые основные шаги" aria-valuemin="0" aria-valuemax="100"><i></i></div></div><button class="flow-primary" data-flow-next>Продолжить</button></nav><div class="flow-sr" id="flow-live" aria-live="polite"></div></section>`;}
function flowToday(tasks){const initial=STATE.baseline?buildPlan(STATE.baseline):tasks;const selected=todaySelection(initial,40,t=>timeEstimate([{...t,verified:false}],STATE.baseline||STATE.answers));return {...selected,tasks:selected.tasks.map(t=>tasks.find(x=>x.id===t.id)||t)};}
function flowUrgentStart(tasks){
 return tasks.filter(t=>t.tier===0&&!t.advisory&&!isComplete(t)
  &&!['blocked','deferred'].includes(stateFor(t).status)
  &&(t.requires||[]).every(id=>!tasks.some(other=>other.id===id&&!isComplete(other)))).slice(0,3);
}
const flowUrgentReasons={
 copyState:'Без резервной копии восстановить данные при потере устройства может не получиться.',
 reuse:'Если пароль станет известен посторонним, под угрозой окажутся сразу несколько аккаунтов.',
 passwordWarning:'Если раскрытый пароль всё ещё действует, им могут воспользоваться.',
 breach:'Сначала выясните, остался ли раскрытый пароль в ходу.',
 mfa:'Дополнительное подтверждение помогает защитить аккаунт, если пароль станет известен посторонним.',
 lock:'Блокировка ограничивает доступ к устройству и данным, если оно попадёт в чужие руки.',
 updates:'Без обновлений известные уязвимости могут оставаться открытыми.',
 sessions:'Проверьте, остался ли у кого-то ещё доступ к вашему аккаунту.',
 messengerSessions:'Проверьте, может ли кто-то ещё открывать вашу переписку.',
 governmentAccess:'Проверьте, кто ещё мог войти в ваш аккаунт.',
 mailRules:'Незнакомое правило может пересылать или скрывать письма.',
 thirdParty:'Незнакомое приложение может сохранять доступ к данным аккаунта.',
 remote:'Незнакомое подключение стоит проверить, чтобы исключить посторонний доступ.',
 cloudLinks:'По вашим ответам важные файлы могут быть доступны посторонним.',
 peopleSharing:'Проверьте, кому видны ваше местоположение и личные данные.',
 storage:'Сначала убедитесь, что после смены паролей сможете ими воспользоваться.',
 managerRecovery:'Проверьте, как открыть сохранённые пароли без своего устройства.',
 recovery:'Сначала проверьте, сможете ли восстановить вход в аккаунт.'
};
function flowUrgentReason(t,control){
 const parts=t.parts||[t], part=control?parts.find(p=>p.controls.includes(control)):parts.find(p=>p.tier===0&&!p.verified)||parts.find(p=>!p.verified);
 return flowUrgentReasons[part?.kind||t.kind]||'По вашим ответам с этой проверки стоит начать.';
}
function flowUrgentGroups(first,rest,render,restLabel='Ещё срочные задачи'){
 if(!first.length)return rest.map(row=>render(row,false)).join('');
 const rows=(label,items,featured)=>'<p class="flow-urgent-section-label">'+label+'</p>'+items.map(row=>render(row,featured)).join('');
 return rows('Начните с этого',first,true)+(rest.length?rows(restLabel,rest,false):'');
}
function flowUrgentChecks(flags,tasks){
 const items=flags.map(flag=>({flag,task:tasks.find(t=>t.controls.includes(flag.id))}));
 const first=flowUrgentStart(tasks).map(t=>items.find(row=>row.task===t)).filter(Boolean);
 return flowUrgentGroups(first,items.filter(row=>!first.includes(row)),({flag,task},featured)=>{
  const title=task?`<button data-flow-open="${e(task.id)}">${e(deviceCopy(flag.title))}</button>`:`<span>${e(deviceCopy(flag.title))}</span>`;
  return `<div class="flow-alert-row">${title}${featured?`<p class="flow-urgent-reason">${e(flowUrgentReason(task,flag.id))}</p>`:''}</div>`;
 });
}
function flowResultHTML(tasks,s){
 const urgent=s.flags,initial=STATE.baseline?calculateScore(STATE.baseline).score:s.score,delta=s.score-initial;
 return `<div class="flow-title"><div><span class="flow-overline">Ваш персональный результат</span><h1>Ваша защита</h1></div><button class="flow-text" id="edit-answers">Мои ответы</button></div>
 ${FLOW.undo&&!flowNextReady(tasks)?flowCompletionNote({finished:true}):''}
 <div class="flow-result-grid"><section class="flow-score" aria-label="Индекс выполнения мер безопасности: ${s.score} из 100"><div class="flow-score-visual"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="flow-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#e1edb8"/><stop offset="1" stop-color="#b3d6a5"/></linearGradient></defs><circle class="flow-ring-track" cx="100" cy="100" r="87"/><circle class="flow-ring-fill" cx="100" cy="100" r="87" pathLength="100" stroke-dasharray="${s.score} 100" ${s.score?'':'opacity="0"'}/></svg><div><span>${s.score}</span><small>из 100 баллов</small></div></div><div class="flow-score-copy"><span class="flow-overline">Индекс выполнения мер безопасности</span><h2>${e(s.bandLabel)}</h2>${s.label!==s.bandLabel&&s.label!=='Срочные пробелы'?`<span class="flow-verdict">${e(s.label)}</span>`:''}<p>Проверено настроек: <b>${s.coverage}%</b> <span aria-hidden="true">·</span> Осталось проверить: <b>${s.unknown}</b></p>${delta?`<p class="flow-score-delta">${delta>0?'+':''}${delta} к результату после диагностики</p>`:''}<details><summary>Что означает оценка?</summary><p>${e(s.description)}</p><p>Оценка учитывает ваши ответы и выполненные шаги. Она не показывает вероятность взлома.</p><button class="flow-text" data-method9>Как считаем индекс</button></details></div></section>
 ${urgent.length?`<section class="flow-alert" aria-label="Срочные задачи"><details><summary>${flowIcon('alert')}<span><strong>Срочные дела</strong><small>Начните с них · ${urgent.length} ${word(urgent.length,'проверка','проверки','проверок')}</small></span><i class="flow-expand" aria-hidden="true"></i></summary><div>${flowUrgentChecks(urgent,tasks)}</div></details></section>`:''}
 <section class="flow-domains" aria-label="Направления защиты"><span class="flow-overline">Направления защиты</span><h2>Что защищено.<br>Что ещё проверить.</h2>${s.domains.map(d=>`<details class="flow-domain" data-flow-domain="${e(d.name)}" ${FLOW.domains.has(d.name)?'open':''}><summary><span>${e(d.name)}</span><span class="flow-domain-count"><b>${d.score}</b><small>/100</small></span><i class="flow-expand" aria-hidden="true"></i></summary><p>Проверено ${d.known} из ${d.total}.${d.total>d.known?' Ещё нужно уточнить: '+(d.total-d.known)+'.':''}</p></details>`).join('')}</section>
 </div>
 ${s.contradictions.length?`<section class="flow-alert"><h2>Уточните ответы</h2>${s.contradictions.map(c=>`<p>${e(c.text)} <button class="flow-text" data-recheck="control@${e(c.question)}">Перепроверить</button></p>`).join('')}</section>`:''}`;
}
function flowPlanTask(t,featured=false){
 return `<button class="flow-task ${isComplete(t)?'flow-task-done':''}" data-flow-open="${e(t.id)}"><span class="flow-task-check" aria-hidden="true">${isComplete(t)?'✓':''}</span><span class="flow-task-copy"><span>${e(deviceCopy(t.title))}</span><small>${e(deviceCopy(t.target.title))}${t.advisory?' · Дополнительно':''}${['blocked','deferred'].includes(stateFor(t).status)?' · '+flowStatus(t):''}</small>${featured?`<small class="flow-urgent-reason">${e(flowUrgentReason(t))}</small>`:''}</span><span class="flow-task-time">${isComplete(t)?'Подтверждено':flowTime(t.min,t.max)}</span><span class="flow-chevron" aria-hidden="true"></span></button>`;
}
function flowPlanRows(group,tasks,tier){
 if(tier!==0)return group.map(t=>flowPlanTask(t)).join('');
 const first=flowUrgentStart(tasks), featured=new Set(first.map(t=>t.id));
 const rest=group.filter(t=>!featured.has(t.id));
 return flowUrgentGroups(first,rest,flowPlanTask,rest.some(isComplete)?'Остальные шаги':'Ещё срочные задачи');
}
function flowRemainingSteps(n){
 return n?`${word(n,'Остался','Осталось','Осталось')} ${n} ${word(n,'основной шаг','основных шага','основных шагов')}`:'Все основные шаги выполнены';
}
function flowPlanHTML(tasks){const m=flowOverview(tasks),est=timeEstimate(m.left,STATE.answers),today=flowToday(tasks);return `<div class="flow-title"><div><span class="flow-overline">По приоритету</span><h1>Ваш план</h1></div></div><section class="flow-plan-card" aria-label="Сводка плана"><strong class="plan-summary-title">${flowRemainingSteps(m.left.length)}</strong>${m.left.length?`<span class="plan-duration">Время на выполнение: <b>${e(flowTime(est.min,est.max))}</b></span><span>${m.left.some(t=>t.tier===0)?'Начните со срочных дел. ':''}План можно выполнить за несколько подходов.</span>`:''}</section><div class="flow-stages">${PRIORITIES.map(p=>{const group=tasks.filter(t=>t.tier===p.id),left=group.filter(t=>!t.advisory&&!isComplete(t)),extra=group.filter(t=>t.advisory&&!isComplete(t));return `<details class="flow-stage ${p.id===0&&left.length?'flow-stage-urgent':''}" data-flow-tier="${p.id}" ${FLOW.tiers.has(p.id)?'open':''}><summary><span class="flow-stage-title">${p.id===0&&left.length?flowIcon('alert'):''}${e(p.title)}</span><span class="flow-stage-count">${left.length}</span><span class="flow-stage-toggle" aria-hidden="true"></span></summary><div class="flow-stage-body">${group.length?flowPlanRows(group,tasks,p.id):'<p class="flow-empty">Задач на этом этапе нет.</p>'}${extra.length?`<p class="flow-stage-note">Дополнительных проверок осталось: ${extra.length}. Они не увеличивают счётчик основных шагов.</p>`:''}</div></details>`;}).join('')}</div><details class="flow-extra"><summary>План на сегодня</summary>${today.tasks.length?today.tasks.map(t=>`<button class="flow-text flow-today-link" data-flow-open="${e(t.id)}">${e(deviceCopy(t.title))}${isComplete(t)?' · Подтверждено':''}</button>`).join(''):'<p>Начните с первого доступного приоритета.</p>'}<p>Оценка первого подхода: ${flowTime(today.min,today.max)}. Весь маршрут может потребовать нескольких подходов.</p></details>`;}
function flowActionHTML(tasks){
 const t=flowSelectTask(tasks);
 if(!t)return `<div class="flow-empty-state">${flowIcon('check')}<h1>Все шаги выполнены</h1><p>Вернитесь к результату или откройте памятку.</p><button class="flow-secondary" data-learning>Открыть памятку</button></div>`;
 const done=isComplete(t),missing=t.requires.map(id=>tasks.find(x=>x.id===id)).filter(x=>x&&!isComplete(x)),urgent=t.tier===0&&!done,p=stateFor(t),fields=flowCompletion(t,STATE.answers);
 const parts=(t.parts||[t]).filter(part=>!part.verified),shown=parts.length?parts:(t.parts||[t]);
 const instructions=shown.map(part=>{const g=instructionFor(part.question,STATE.answers);return `<section class="flow-instruction ${urgent?'flow-instruction-urgent':''}">${shown.length>1?`<h2>${e(deviceCopy(part.title))}</h2>`:''}<ol>${part.steps.map(x=>`<li>${e(deviceCopy(x))}</li>`).join('')}</ol><div class="flow-check">${flowIcon('check')}<div><span>Что должно получиться</span><p>${e(part.check)}</p></div></div><details class="flow-preparation"><summary>Где найти настройку и что подготовить</summary>${g.prepare?.length?`<ul>${g.prepare.map(x=>`<li>${e(x)}</li>`).join('')}</ul>`:''}${g.inspectSteps?.length?`<ol>${g.inspectSteps.map(x=>`<li>${e(x)}</li>`).join('')}</ol>`:`<p>${e(g.inspect)}</p>`}${g.inspectChecklist?`<ul>${g.inspectChecklist.map(x=>`<li>${e(x)}</li>`).join('')}</ul>`:''}${(g.inspectBlocks||[]).map(b=>`<h3>${e(b.title)}</h3><p>${e(b.text)}</p>`).join('')}${g.inspectUrl?`<a href="${e(g.inspectUrl)}" target="_blank" rel="noopener noreferrer">${e(g.inspectLinkLabel||'Открыть страницу проверки')}</a>`:''}${g.url?`<a href="${e(g.url)}" target="_blank" rel="noopener noreferrer">Официальная справка</a>`:''}</details></section>`;}).join('');
 const copy=flowNeedsCopyMethod(fields,STATE.answers),choices=fields.filter(f=>f.choices.length>1),can=flowCanComplete(t,tasks,STATE.answers);
 const finish=can&&(choices.length||copy)?`<form id="flow-confirm" class="flow-confirm-form" data-task="${e(t.id)}">${choices.map(({q,choices})=>`<label><span>${e(q.title)}</span><select name="${e(q.id)}" required><option value="">Выберите, что получилось</option>${choices.map(o=>`<option value="${e(o.value)}">${e(o.label)}</option>`).join('')}</select></label>`).join('')}${copy?`<label><span>Где теперь есть резервная копия?</span><select name="copy-method" required><option value="">Выберите способ</option><option value="device">В резервной копии устройства</option><option value="external">На отдельном диске или флешке</option><option value="versions">В отдельной копии с прошлыми версиями файлов</option><option value="device+external">В копии устройства и на отдельном диске или флешке</option></select></label>`:''}<button class="flow-primary" type="submit">Готово</button></form>`:can?`<button class="flow-primary flow-done" data-flow-done="${e(t.id)}">✓ Готово</button>`:'';
 return `${FLOW.undo&&FLOW.undo.id!==t.id?flowCompletionNote():''}<div class="flow-action-heading"><div class="flow-action-context"><button class="flow-text" data-flow-tab="plan">Мой план</button><span> / ${e(deviceCopy(t.target.title))}</span></div><h1>${e(deviceCopy(t.title))}</h1><p class="flow-action-meta">${done?'Шаг выполнен':flowTime(t.min,t.max)}${urgent?' <span>· Срочно</span>':''}${t.advisory?' · Дополнительная проверка':''}</p></div>
 ${missing.length?`<aside class="flow-dependency"><h2>Что сделать сначала</h2>${missing.map(d=>`<button class="flow-text" data-flow-open="${e(d.id)}">${e(d.title)}</button>`).join('')}</aside>`:''}
 ${p.status==='blocked'&&!done?`<aside class="flow-dependency"><h2>Проверка пока не завершена</h2><p>${e(t.alternatives[p.reason]||t.alternatives.menu||'Если проверить не удалось, не отмечайте шаг выполненным.')}</p></aside>`:''}
 ${done?`<section class="flow-confirmed">${flowIcon('check')}<div><h2>Готово. Результат обновлён.</h2><p>Можно посмотреть новую оценку или перейти к следующему шагу.</p></div></section><details class="flow-extra"><summary>Посмотреть инструкцию ещё раз</summary>${instructions}</details>`:`<div class="flow-instructions">${instructions}</div>${finish}${!can&&!missing.length?`<div class="flow-extra"><button class="flow-text" data-confirm-task="${e(t.id)}">Уточнить результат проверки</button></div>`:''}<div class="flow-action-tools"><button class="flow-text" data-issue="${e(t.id)}">Не получается</button><button class="flow-text" data-flow-defer="${e(t.id)}">Продолжить позже</button></div>`}`;
}
function flowPaintDock(){
 const tasks=plan(),m=flowOverview(tasks),t=flowSelectTask(tasks),label=root.querySelector('#flow-progress-label');if(!label)return;
 label.textContent='Основные шаги: выполнено '+m.done+' из '+m.main.length;
 const track=root.querySelector('.flow-track');track.setAttribute('aria-valuenow',String(m.percent));track.querySelector('i').style.width=m.percent+'%';
 const b=root.querySelector('[data-flow-next]');
 b.textContent=FLOW.tab==='action'?(!t?'К результату':isComplete(t)?(flowNextReady(tasks)?'Следующий шаг':'К результату'):'К результату'):flowNextReady(tasks)?'К действию':FLOW.tab==='result'?'Посмотреть план':'К результату';
}
function flowSwitch(tab,{remember=true,focus=false,save=true}={}){
 if(!flowTabs.includes(tab))return;
 const nav=root.querySelector('.flow-nav');if(!nav)return;
 if(remember)FLOW.positions[FLOW.tab]=window.scrollY;
 FLOW.tab=tab;nav.style.setProperty('--flow-tab',String(flowTabs.indexOf(tab)));
 root.querySelectorAll('.flow-nav [data-flow-tab]').forEach(b=>{const selected=b.dataset.flowTab===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;if(selected&&focus)b.focus({preventScroll:true});});
 root.querySelectorAll('.flow-view').forEach(v=>v.hidden=v.id!=='flow-view-'+tab);
 flowPaintDock();window.scrollTo({top:FLOW.positions[tab]||0,behavior:'instant'});if(save)flowRemember();
}
renderResult=function({resetScroll=false}={}){
 STATE.view='result';document.body.classList.add('flow-mode');root.classList.remove('studio');const tasks=plan(),s=calculateScore(STATE.answers),mounted=!!root.querySelector('.flow-app');
 if(!FLOW.initialized)flowRestore(tasks);
 if(!mounted)root.innerHTML=flowShell();
 if(resetScroll)FLOW.positions[FLOW.tab]=0;else if(mounted)FLOW.positions[FLOW.tab]=window.scrollY;
 root.querySelector('#flow-view-result').innerHTML=flowResultHTML(tasks,s)+flowMemoCard();
 root.querySelector('#flow-view-plan').innerHTML=flowPlanHTML(tasks);
 root.querySelector('#flow-view-action').innerHTML=flowActionHTML(tasks);
 flowSwitch(FLOW.tab,{remember:false,save:!document.querySelector('.flow-demo-note')});
};
refreshResult=function(){renderResult();persist();};
resume=function(){if(STATE.baseline){renderResult();}else{renderQuestion();scrollPageTop();}};
jumpStep=function(id){
 const tasks=plan(),t=tasks.find(t=>t.id===id);if(!t)return;
 const from=FLOW.tab,changed=FLOW.selected!==t.id;
 if(!root.querySelector('.flow-app'))renderResult();
 FLOW.selected=t.id;
 root.querySelector('#flow-view-action').innerHTML=flowActionHTML(tasks);
 if(changed)FLOW.positions.action=0;
 flowSwitch('action',{remember:from!=='action',focus:true});
};
function flowNext(){
 const tasks=plan(),t=flowSelectTask(tasks),next=flowNextReady(tasks);
 if(FLOW.tab==='action'&&t&&!isComplete(t)){flowSwitch('result',{focus:true});return;}
 if(next){jumpStep(FLOW.tab==='plan'&&t&&!isComplete(t)?t.id:next.id);return;}
 flowSwitch(FLOW.tab==='result'?'plan':'result',{focus:true});
}
function flowSettings(){modal(`<h2>Ваш маршрут</h2><p>Здесь можно вернуться к маршруту даже после закрытия страницы. На другом устройстве или после очистки данных браузера понадобится файл маршрута.</p><label class="save-choice dh-flow-local-save"><input type="checkbox" id="flow-save" ${STATE.save?'checked':''}>Сохранять прогресс в этом браузере</label><div class="flow-settings-actions"><button class="secondary" data-export-route>Сохранить файл маршрута</button><label class="flow-file-label">Открыть свой файл маршрута<input type="file" id="import-route" accept="application/json,.json"></label><button class="text-button" data-learning>Основы защиты</button><button class="text-button" data-privacy>Приватность</button>${STATE.pilot.enabled?`<button class="text-button" data-pause>${STATE.pilot.timer?'Пауза таймера':'Продолжить таймер'}</button><button class="text-button" id="finish-pilot">Итоги пилота</button><button class="text-button" id="export-pilot">Скачать отчёт пилота</button>`:''}<button class="text-button" data-reset>Удалить мои ответы</button></div><p class="micro">PDF — снимок результата. Его отметки не синхронизируются с сайтом.</p>`);}
document.addEventListener('change',ev=>{if(ev.target.id!=='flow-save')return;STATE.save=ev.target.checked;if(STATE.save)flowRemember();else{try{localStorage.removeItem(STORAGE_KEY);localStorage.setItem(STORAGE_KEY+'-no-save','1');}catch{}}});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 if(b.dataset.flowTab){flowSwitch(b.dataset.flowTab,{focus:true});return;}
 if(b.hasAttribute('data-flow-next')){flowNext();return;}
 if(b.dataset.flowOpen){jumpStep(b.dataset.flowOpen);return;}
 if(b.hasAttribute('data-flow-settings')){flowSettings();return;}
 if(b.dataset.flowDone){flowMark(plan().find(t=>t.id===b.dataset.flowDone));return;}
 if(b.hasAttribute('data-flow-undo')&&FLOW.undo){
  const next={...STATE.answers};
  for(const [key,val]of Object.entries(FLOW.undo.items)){if(val===undefined)delete next[key];else next[key]=val;}
  STATE.answers=next;FLOW.selected=FLOW.undo.id;FLOW.undo=null;FLOW.tab='action';renderResult({resetScroll:true});flowFocusHeading();return;
 }
 if(b.dataset.flowDefer){
  updateProgress(b.dataset.flowDefer,{status:'deferred'});record('deferred',b.dataset.flowDefer);
  const next=flowNextReady(plan());if(next&&next.id!==b.dataset.flowDefer)jumpStep(next.id);else{renderResult();flowSwitch('plan',{focus:true});}
 }
});
document.addEventListener('submit',ev=>{const form=ev.target;if(form.id!=='flow-confirm')return;ev.preventDefault();const values=Object.fromEntries(new FormData(form));flowMark(plan().find(t=>t.id===form.dataset.task),values,values['copy-method']);});
window.addEventListener('pagehide',()=>{if(STATE.view==='result'){FLOW.positions[FLOW.tab]=window.scrollY;flowRemember();}});
document.addEventListener('keydown',ev=>{const tab=ev.target.closest('.flow-nav [data-flow-tab]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;ev.preventDefault();const ids=['result','plan','action'],i=ids.indexOf(tab.dataset.flowTab);flowSwitch(ids[ev.key==='Home'?0:ev.key==='End'?2:(i+(ev.key==='ArrowRight'?1:-1)+3)%3],{focus:true});});

document.addEventListener('click',ev=>{if(ev.target.closest('#confirm-reset')){FLOW.initialized=false;FLOW.selected=null;FLOW.positions={result:0,plan:0,action:0};FLOW.tab='result';FLOW.tiers.clear();FLOW.domains.clear();FLOW.undo=null;}},true);
const flowResetBefore=resetDiagnostic;
resetDiagnostic=function(...args){FLOW.tab='result';FLOW.selected=null;FLOW.positions={result:0,plan:0,action:0};FLOW.tiers.clear();FLOW.domains.clear();FLOW.initialized=false;FLOW.undo=null;STATE.routeView=null;return flowResetBefore(...args);};

document.addEventListener('toggle',ev=>{const d=ev.target;if(!d.isConnected)return;if(d.matches?.('[data-flow-tier]')){if(d.open)FLOW.tiers.add(Number(d.dataset.flowTier));else FLOW.tiers.delete(Number(d.dataset.flowTier));}if(d.matches?.('[data-flow-domain]')){if(d.open)FLOW.domains.add(d.dataset.flowDomain);else FLOW.domains.delete(d.dataset.flowDomain);}},true);
