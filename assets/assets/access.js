(()=>{
 const root=document.documentElement, preview=root.dataset.preview==='1', protectedPage=location.pathname==='/access/';
 const query=new URLSearchParams(location.search), freshEntry=!protectedPage&&query.get('fresh')==='1';
 const ui=document.createElement('dialog');ui.id='dh-access';ui.setAttribute('aria-labelledby','dh-access-title');document.body.append(ui);
 let mode='activate', pending=false, waitTimer, waitRevision=0, shownTransfer='', savedAccess=false;
 const getStatus=async()=>{try{const r=await fetch('/api/access/status',{cache:'no-store',signal:AbortSignal.timeout(3500)});return r.ok?await r.json():null;}catch{return null;}};
 const request=async(path,data)=>fetch('/api/access/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(7000)});
 function syncResumeButton(){
  const button=document.querySelector('[data-dh-resume-home]');
  if(button)button.hidden=!savedAccess||freshEntry;
 }
 function enterSaved(){
  if(protectedPage){ui.close();window.dhProgressEnter?.('resume');}
  else location.assign('/access/?start=1&resume=1');
 }
 const enterRestored=()=>location.assign('/access/?start=1&restored=1');
 function stopWaiting(){clearTimeout(waitTimer);waitRevision++;}
 async function waitForApproval(label){
  stopWaiting();
  const current=waitRevision;
  shell('Подтвердите перенос','<p>Откройте «Цифровую гигиену» на устройстве, где у вас уже есть доступ. Сравните слова ниже и нажмите «Подтвердить перенос» на прежнем устройстве.</p><p><strong class="dh-compare"></strong></p><p role="status" aria-live="polite">Ждём подтверждения…</p><p class="dh-lead">Если старое устройство недоступно, обратитесь в поддержку через заказ на маркетплейсе.</p>');
  ui.querySelector('.dh-compare').textContent=label;
  const poll=async()=>{
   if(current!==waitRevision||!ui.open)return;
   try{
    const response=await request('transfer/finish',{});
    const result=await response.json();
    if(current!==waitRevision||!ui.open)return;
    if(response.ok&&result.ready){enterRestored();return;}
    if(response.status===410){
     show('recover');ui.querySelector('[role=status]').textContent=result.error;return;
    }
   }catch{}
   if(current===waitRevision&&ui.open)waitTimer=setTimeout(poll,2300);
  };
  poll();
 }
 function outgoingTransfer(transfer){
  if(ui.open||document.querySelector('dialog[open]'))return;
  shownTransfer=transfer.id;
  shell('Вход на новом устройстве','<p>Подтвердите перенос, только если сами открыли диагностику на другом устройстве и там видны те же слова.</p><p><strong class="dh-compare"></strong></p><div class="dh-actions"><button type="button" class="dh-primary" data-approve-transfer>Подтвердить перенос</button><button type="button" data-deny-transfer>Отклонить</button></div><p role="status" aria-live="polite"></p>');
  ui.querySelector('.dh-compare').textContent=transfer.label;
 }
 const shell=(title,body)=>{
  ui.innerHTML='<div class="dh-dialog-header"><h2 id="dh-access-title" tabindex="-1">'+title+'</h2><button class="dh-close" type="button" aria-label="Закрыть" data-dh-close>×</button></div>'+body;
  if(!ui.open)ui.showModal();
  ui.querySelector('h2').focus();
 };
 function choose(){
  shell('Пройти диагностику','<p class="dh-lead">Выберите, как получить доступ.</p><div class="dh-options"><button class="dh-option dh-option-primary" type="button" data-switch="activate"><span><strong>Активировать код</strong><small>Если у вас уже есть код доступа</small></span><i aria-hidden="true">›</i></button><button class="dh-option" type="button" data-buy><span><strong>Купить за '+(root.dataset.price||'2 990')+'&nbsp;₽</strong><small>Разовая покупка</small></span><i aria-hidden="true">›</i></button></div><div class="dh-account-links"><button class="dh-link" type="button" data-resume-or-recover>Продолжить диагностику</button></div>');

 }
 function purchase(){
  const checkout=root.dataset.checkoutUrl;
  if(checkout){location.assign(checkout);return;}
  shell('Покупка диагностики','<p class="dh-lead">'+(preview?'В этой версии оплата не подключена. Вы можете посмотреть диагностику без оплаты.':'Оплата на сайте пока недоступна. Если у вас есть код доступа, его можно активировать.')+'</p><div class="dh-actions">'+(preview?'<button type="button" class="dh-primary" data-preview-start>Открыть демо</button>':'<button type="button" class="dh-primary" data-switch="activate">Активировать код</button>')+'<button type="button" data-switch="choose">Назад</button></div>');
 }
 function show(next){
  stopWaiting();
  if(next==='choose'){choose();return;}
  mode=next;
  const recovery=next==='recover';
  shell(recovery?'Восстановить доступ':'Активировать код','<p class="dh-lead">'+(recovery?'Введите сохранённый ключ, который начинается с RK. Подтвердите перенос на прежнем устройстве.':'Введите код покупки, который начинается с DH.')+'</p><form><label>'+(recovery?'Ключ восстановления':'Код доступа')+'<input name="value" required maxlength="100" placeholder="'+(recovery?'RK…':'DH…')+'" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="dh-actions"><button type="submit">'+(recovery?'Перенести доступ':'Активировать')+'</button><button type="button" data-switch="choose">Назад</button></div><p role="status" aria-live="polite"></p></form>');
  ui.querySelector('input').focus();
 }
 function success(key){
  shell('Сохраните ключ восстановления','<p>Доступ открыт. Ключ пригодится, если вы смените устройство или очистите браузер. Храните его у себя и никому не передавайте.</p><code class="dh-key"></code><div class="dh-actions"><button data-copy>Скопировать ключ</button><button data-enter>К диагностике</button></div><p role="status"></p>');
  ui.querySelector('.dh-key').textContent=key;
 }
 ui.addEventListener('submit',async e=>{
  e.preventDefault();if(pending)return;pending=true;
  const form=e.target,note=form.querySelector('[role=status]'),button=form.querySelector('[type=submit]');
  button.disabled=true;note.textContent='Проверяем…';
  try{
   const value=String(new FormData(form).get('value')||'');
   const prefix=value.trim().slice(0,2).toUpperCase();
   if(mode==='recover'&&prefix==='DH'){note.textContent='Это код покупки. Нажмите «Назад» и выберите «Активировать код».';return;}
   if(mode==='activate'&&prefix==='RK'){note.textContent='Это ключ восстановления. Нажмите «Назад» и выберите «Продолжить диагностику».';return;}
   const r=await request(mode,{value});
   const data=await r.json();
   if(r.ok){
    if(mode==='recover'){if(data.ready)enterRestored();else waitForApproval(data.label);}
    else success(data.recovery);
    return;
   }
   note.textContent=data.error||'Не удалось проверить. Попробуйте ещё раз.';
  }catch{note.textContent='Не удалось подключиться. Попробуйте ещё раз.';}
  finally{pending=false;button.disabled=false;}
 });
 ui.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-dh-close'))ui.close();
  if(b.matches('[data-approve-transfer],[data-deny-transfer]')){
   const approve=b.hasAttribute('data-approve-transfer'),id=shownTransfer;
   if(!id||pending)return;
   pending=true;
   const buttons=[...ui.querySelectorAll('.dh-actions button')];buttons.forEach(x=>x.disabled=true);
   try{
    const r=await request('transfer/decision',{id,approve}),data=await r.json();
    if(!r.ok){ui.querySelector('[role=status]').textContent=data.error||'Не удалось обработать запрос.';return;}
    if(approve)shell('Перенос подтверждён','<p>Продолжите на новом устройстве. После входа доступ здесь закроется.</p>');
    else ui.close();
   }catch{const note=ui.querySelector('[role=status]');if(note)note.textContent='Не удалось подключиться. Попробуйте ещё раз.';}
   finally{pending=false;buttons.forEach(x=>x.disabled=false);}
  }
  if(b.dataset.switch&&!pending)show(b.dataset.switch);
  if(b.hasAttribute('data-buy'))purchase();
  if(b.hasAttribute('data-preview-start')&&preview){ui.close();start();}
  if(b.hasAttribute('data-enter'))location.assign('/access/?start=1');
  if(b.hasAttribute('data-resume-or-recover')){const active=!freshEntry&&(savedAccess||(await getStatus())?.active===true);if(b.isConnected&&ui.open){if(active)enterSaved();else show('recover');}}
  if(b.hasAttribute('data-copy')){try{await navigator.clipboard.writeText(ui.querySelector('.dh-key').textContent);ui.querySelector('[role=status]').textContent='Ключ скопирован.';}catch{ui.querySelector('[role=status]').textContent='Выделите ключ и скопируйте вручную.';}}
 });
 if(!protectedPage)root.dataset.dhEntry='1';
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b?.matches('[data-dh-resume-home]')){
   e.preventDefault();e.stopImmediatePropagation();if(savedAccess&&!freshEntry)enterSaved();return;
  }
  if(!b||!(b.matches('[data-start]')||(!protectedPage&&b.matches('#continue-prevention'))))return;
  e.preventDefault();e.stopImmediatePropagation();
  const menu=document.getElementById('modal');
  if(menu?.open)menu.close();
  choose();
 },true);
 ui.addEventListener('close',stopWaiting);
 window.dhAccessRestore=()=>show('recover');
 if(freshEntry)choose();
 else if(query.get('access')==='activate')show('activate');
 if(protectedPage){
  if(query.get('start')==='1'){history.replaceState(null,'','/access/');window.dhProgressEnter?.(query.get('restored')==='1'||query.get('resume')==='1'?'resume':'ask');}
 }
 let watcher,checking=false;
 const recheck=async()=>{
  if(checking||document.hidden)return;
  checking=true;
  try{
   const data=await getStatus();
   if(typeof data?.active==='boolean'){savedAccess=data.active;syncResumeButton();}
   if(protectedPage&&data?.active===false){location.replace('/');return;}
   if(data?.transfer)outgoingTransfer(data.transfer);
   if(data?.active===false&&!protectedPage)clearInterval(watcher);
  }finally{checking=false;}
 };
 if(!freshEntry){
  const app=document.getElementById('app');
  if(app)new MutationObserver(syncResumeButton).observe(app,{childList:true});
  watcher=setInterval(recheck,protectedPage?5500:8000);
  window.addEventListener('pageshow',recheck);
  document.addEventListener('visibilitychange',recheck);
  recheck();
 }
})();
