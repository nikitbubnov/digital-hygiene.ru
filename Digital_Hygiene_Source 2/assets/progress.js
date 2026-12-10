(()=>{
 if(location.pathname!=='/access/')return;
 const legacy=STORAGE_KEY,nativePersist=persist,nativeResume=resume;
 const appRoot=document.querySelector('#app');
 const entryQuery=new URLSearchParams(location.search);
 const transferred=entryQuery.get('restored')==='1';
 const keys=['answers','index','baseline','progress','routeView'];
 const dialog=document.createElement('dialog');dialog.id='dh-progress-dialog';dialog.setAttribute('aria-labelledby','dh-progress-title');document.body.append(dialog);
 let mode=null,revision=0,scope='',ready=false,busy=false,running=false,offline=false,conflict=false,retry,confirmed='',status='',firstFailure=false;
 const snapshot=()=>Object.fromEntries(keys.map(k=>[k,STATE[k]]));
 const apply=data=>{Object.assign(STATE,{answers:{},index:0,baseline:null,progress:{},routeView:null},data||{});STATE.save=true;};
 const hasProgress=()=>Object.keys(STATE.answers).length>0||!!STATE.baseline;
 const stateJSON=()=>JSON.stringify(snapshot());
 const renderStatus=()=>{
  const footer=appRoot.querySelector('.save-status');
  if(footer)footer.textContent=mode==='sync'?(status||'Прогресс сохраняется между устройствами.'):'Прогресс сохраняется в этом браузере.';
  const label=appRoot.querySelector('.dh-sync-status');
  if(label)label.textContent=status;
 };
 async function call(data){
  const r=await fetch('/api/progress',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,revision}),signal:AbortSignal.timeout(7000)}:{cache:'no-store',signal:AbortSignal.timeout(7000)});
  if(!r.ok){const err=new Error();err.status=r.status;throw err;}
  return r.json();
 }
 async function initialize(){
  const data=await call();
  scope=data.scope;mode=data.mode;revision=data.revision;
  STORAGE_KEY=legacy+'-access-'+scope;
  let local=null;
  try{
   local=JSON.parse(localStorage.getItem(STORAGE_KEY));
  }catch{}
  apply(data.state);
  confirmed=data.state?stateJSON():'';
  let pending=null;
  try{pending=JSON.parse(localStorage.getItem(STORAGE_KEY+'-pending'));}catch{}
  if(mode==='sync'&&pending?.revision===revision&&pending.state)apply(pending.state);
  else if(mode==='browser'&&local?.schema===9)apply(Object.fromEntries(keys.filter(k=>local[k]!==undefined).map(k=>[k,local[k]])));
  ready=true;
  if(mode==='sync'){
   status=data.state?'Прогресс сохранён.':'';
   if(stateJSON()!==confirmed&&hasProgress())queue();
  }
  nativePersist();
  renderHome();
  if(entryQuery.get('settings')==='reset'){history.replaceState(null,'','/access/');document.querySelector('footer [data-reset]')?.click();}
 }
 function queue(){
  if(!ready||mode!=='sync'||conflict)return;
  const state=snapshot(), serialized=JSON.stringify(state);
  if(serialized===confirmed&&!running)return;
  try{localStorage.setItem(STORAGE_KEY+'-pending',JSON.stringify({revision,state}));}catch{}
  status=offline?'Прогресс пока сохранён в этом браузере. Повторим отправку, когда появится связь.':'Сохраняем прогресс…';
  clearTimeout(retry);retry=setTimeout(flush,offline?4000:180);
 }
 async function flush(){
  if(!ready||mode!=='sync'||running||conflict||busy)return;
  const state=snapshot(), json=JSON.stringify(state);
  if(json===confirmed)return;
  running=true;
  try{
   const saved=await call({action:'save',state});
   revision=saved.revision;confirmed=json;offline=false;
   clearSyncDraft();
   status='Прогресс сохранён.';
  }catch(err){
   if(err.status===409){
    try{
     const remote=await call();
     if(remote.mode==='sync'&&remote.scope===scope&&remote.state&&
       JSON.stringify(Object.fromEntries(keys.map(k=>[k,remote.state[k]])))===json){
      revision=remote.revision;confirmed=json;offline=false;clearSyncDraft();status='Прогресс сохранён.';return;
     }
    }catch{}
   }
   if([401,409,400,413].includes(err.status)){
    conflict=true;status=err.status===409?'Прогресс изменился в другой вкладке. Откройте диагностику заново.':'Не удалось сохранить прогресс на сервере. Ответы остались в этом браузере.';
   }else{offline=true;status='Прогресс пока сохранён в этом браузере. Повторим отправку, когда появится связь.';}
  }finally{running=false;if(!conflict&&stateJSON()!==confirmed)queue();renderStatus();}
 }
 persist=function(){if(!ready)return;nativePersist();queue();renderStatus();};
 function showChoice(fromPlan=false){
  dialog.innerHTML='<form class="dh-progress-sheet"><h2 id="dh-progress-title">Где сохранить ваш прогресс?</h2>'+
   (!fromPlan?'<label class="dh-progress-option"><input name="mode" type="radio" value="browser" required><span><strong>Только в этом браузере</strong><small>Ответы не отправляются на сервер. Если вы закроете браузер, сможете продолжить здесь же. Если откроете сайт в другом браузере, на другом устройстве или очистите данные сайта, диагностику нужно будет пройти заново.</small></span></label>':'')+
   '<label class="dh-progress-option"><input name="mode" type="radio" value="sync" required'+(fromPlan?' checked':'')+'><span><strong>На разных устройствах</strong><small>Ваши ответы и прогресс сохраняются на сервере. С ключом восстановления вы сможете в любое время открыть сайт на другом устройстве или в другом браузере. Если ещё отвечаете на вопросы, продолжите с того места, где остановились. Если уже прошли диагностику, сразу откроется ваш план со всеми отметками.</small></span></label>'+
   '<p role="status"></p><div class="dh-progress-actions"><button type="submit" class="primary">'+(fromPlan?'Сохранить план':'Продолжить')+'</button><button type="button" class="text-button" data-progress-dismiss>Отмена</button></div></form>';
  dialog.querySelector('form').addEventListener('submit',async ev=>{
   ev.preventDefault();if(busy)return;
   const choice=new FormData(ev.target).get('mode');if(!choice)return;
   const submit=ev.target.querySelector('[type=submit]');busy=true;submit.disabled=true;
   try{
    const reply=await call({action:'mode',mode:choice});
    mode=choice;revision=reply.revision;STATE.save=true;dialog.close();nativePersist();
    if(mode==='sync'&&hasProgress())queue();
    if(!fromPlan){if(hasProgress())nativeResume();else renderQuestion();scrollPageTop();}
    else renderResult();
   }catch{ev.target.querySelector('[role=status]').textContent='Не удалось подтвердить выбор. Проверьте соединение и попробуйте ещё раз.';}
   finally{busy=false;submit.disabled=false;renderStatus();}
  });
  dialog.querySelector('[data-progress-dismiss]').onclick=()=>{if(!busy)dialog.close();};
  if(!dialog.open)dialog.showModal();
 }
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 const clearSyncDraft=()=>{try{localStorage.removeItem(STORAGE_KEY+'-pending');}catch{}};
 let opening=initialize().catch(()=>{firstFailure=true;});
 async function enter(intent='ask'){
  await opening;
  if(!ready&&firstFailure){
   firstFailure=false;opening=initialize().catch(()=>{firstFailure=true;});await opening;
  }
  if(!ready){modal('<h2>Не удалось загрузить прогресс</h2><p>Проверьте соединение и снова нажмите «Пройти диагностику».</p>');return;}
  if(!mode){showChoice();return;}
  if(hasProgress()){
   if(intent==='resume'){nativeResume();if(transferred&&STATE.baseline)flowSwitch('plan');return;}
   modal('<h2>У вас есть сохранённый прогресс</h2><p>Продолжите с сохранённого места или начните диагностику заново.</p><div class="dh-progress-actions"><button type="button" class="primary" data-dh-resume>'+ (STATE.baseline?'Открыть мой план':'Продолжить диагностику')+'</button><button type="button" class="secondary" data-dh-restart>Начать заново</button></div>');
   return;
  }
  renderQuestion();scrollPageTop();
 }
 window.dhProgressEnter=enter;
 start=function(){if(STATE.view==='quiz'&&ready){renderHome();scrollPageTop();return;}enter();};
 resume=()=>enter('resume');
  function decorate(){
  const pane=appRoot.querySelector('#flow-view-plan');
  if(!pane||pane.querySelector('.dh-sync-plan'))return;
  pane.insertAdjacentHTML('beforeend','<div class="dh-sync-plan">'+(mode==='browser'?'<button type="button" class="secondary" data-sync-plan>Открыть план на другом устройстве</button>':'')+'<p class="dh-sync-status" role="status"></p></div>');
  renderStatus();
 }
 new MutationObserver(decorate).observe(appRoot,{childList:true,subtree:true});
 document.addEventListener('click',async ev=>{
  const button=ev.target.closest?.('button');if(!button||!ready)return;
  if(button.hasAttribute('data-sync-plan')){showChoice(true);return;}
  if(button.matches('[data-dh-resume]')){document.querySelector('#modal').close();enter('resume');return;}
  if(button.matches('[data-dh-restart]')){
   modal('<h2>Начать диагностику заново?</h2><p>Ответы и план по этому коду будут удалены. Код доступа сохранится.</p><div class="dh-progress-actions"><button type="button" class="primary" data-dh-confirm-restart>Начать заново</button><button type="button" class="secondary" data-dh-resume>Продолжить сохранённую диагностику</button></div>');
   return;
  }
  if(button.matches('#confirm-reset,[data-dh-confirm-restart]')){
   const restart=button.hasAttribute('data-dh-confirm-restart');
   ev.stopImmediatePropagation();
   if(busy||running){toast('Подождите, пока завершится сохранение.');return;}
   busy=true;
   try{
    const reply=await call({action:'delete'});revision=reply.revision;mode=null;confirmed='';status='';conflict=false;
    try{localStorage.removeItem(STORAGE_KEY);localStorage.removeItem(STORAGE_KEY+'-pending');}catch{}
    resetDiagnostic();apply();document.querySelector('#modal').close();renderHome();
    if(restart)showChoice();
   }catch{toast('Не удалось удалить прогресс. Проверьте соединение и попробуйте снова.');}
   finally{busy=false;}
  }
 },true);
 window.addEventListener('online',()=>{offline=false;flush();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
})();
