'use strict';
function todaySelection(tasks, budget=40, estimate=t=>({min:t.min,max:t.max})){
  const picked=new Map(), byId=new Map(tasks.map(t=>[t.id,t]));
  let max=0, min=0;
  function bundle(t, staged, visiting){
    if(picked.has(t.id)||staged.has(t.id)||t.verified)return true;
    if(visiting.has(t.id)||!Number.isFinite(t.max)||t.max<=0)return false;
    visiting.add(t.id);
    for(const id of t.requires||[]){
      const d=byId.get(id);
      if(d&&!bundle(d,staged,visiting))return false;
    }
    visiting.delete(t.id);
    staged.set(t.id,t);
    return true;
  }
  for(const t of tasks.filter(t=>!t.advisory&&!t.verified).sort((a,b)=>a.tier-b.tier)){
    const staged=new Map();
    if(!bundle(t,staged,new Set()))continue;
    if(max+[...staged.values()].reduce((n,x)=>n+estimate(x).max,0)>budget)continue;
    for(const x of staged.values()){picked.set(x.id,x);max+=estimate(x).max;min+=estimate(x).min||0;}
  }
  return {tasks:[...picked.values()],min,max};
}
function todayPanel(actions){
  const section=document.createElement('section');section.className='today-panel';
  const estimate=t=>timeEstimate([{...t,verified:false}],STATE.baseline||STATE.answers);
  const today=todaySelection(STATE.baseline?buildPlan(STATE.baseline):actions,40,estimate);
  today.tasks=today.tasks.map(t=>actions.find(x=>x.id===t.id)||t);
  const pending=actions.filter(t=>!t.advisory&&!isComplete(t));
  const unfinished=today.tasks.filter(t=>!isComplete(t));
  const ready=unfinished.find(t=>!['blocked','deferred'].includes(stateFor(t).status)&&(t.requires||[]).every(id=>!actions.some(x=>x.id===id&&!isComplete(x))));
  const urgent=pending.filter(t=>t.tier===0&&!today.tasks.includes(t));
  section.innerHTML=`<div class="eyebrow">Короткий персональный маршрут</div>
  <h2>${today.tasks.length?(unfinished.length?'Ваш план на сегодня':'План на сегодня выполнен'):(pending.length?'Начните с полного маршрута':'Основные меры подтверждены')}</h2>
  ${today.tasks.length?`<p><strong>${today.tasks.length} ${word(today.tasks.length,'действие','действия','действий')} · ${timeLabel(today.min)}–${timeLabel(today.max)}</strong> активной работы по оценке. Копирование и установка могут продолжаться после этих действий.</p>`:(pending.length?'<p>Ни один основной шаг вместе с предварительными действиями не укладывается в 40 минут по оценке. Начните с приоритетов в полном плане.</p>':'')}
  ${urgent.length?`<p class="today-urgent"><strong>Есть срочные задачи вне короткого плана (${urgent.length}).</strong> Проверьте их в разделе «Сейчас» — лимит времени не меняет их приоритет.</p>`:''}
  ${today.tasks.length?`<ol>${today.tasks.map(t=>`<li><button data-jump-step="${e(t.id)}"><span>${e(t.title)}<small>${isComplete(t)?'Результат проверен':stateFor(t).status==='blocked'?'Требуется устранить препятствие':stateFor(t).status==='deferred'?'Отложено':timeLabel(estimate(t).min)+'–'+timeLabel(estimate(t).max)}</small></span><span aria-hidden="true">${isComplete(t)?'✓':'→'}</span></button></li>`).join('')}</ol>`:''}
  <div class="guided-launch-actions">${ready?`<button class="primary" data-jump-step="${e(ready.id)}">${unfinished.length===today.tasks.length?'Начать':'Продолжить'} →</button>`:''}<button class="secondary" data-route-summary>Полный маршрут ↓</button><button class="text-button" data-learning>Основы защиты</button></div>
  ${today.tasks.length&&!unfinished.length?`<p>Подтверждено действий: ${today.tasks.length}. ${pending.length?'Остальные задачи доступны в полном маршруте.':'Дополнительные проверки доступны в полном маршруте.'}</p>`:''}`;
  return section;
}
