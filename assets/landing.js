'use strict';
// Only public landing and help actions run before a purchase is unlocked.
const root=document.querySelector('#app');
const STATE={view:'home',answers:{}};
function record(){}
function toast(message){
 const box=document.querySelector('#toast');box.textContent=message;box.style.display='block';
 setTimeout(()=>{if(box.textContent===message)box.style.display='none';},4000);
}
const sharedLandingHome=renderHome;
function landingHome(){sharedLandingHome();addLearningEntry();}
renderHome=landingHome;
renderHome();
document.addEventListener('click',async ev=>{
 const b=ev.target.closest?.('button,a.brand');if(!b)return;
 const dialog=document.querySelector('#modal');
 if(b.matches('a.brand,[data-home]')){ev.preventDefault();dialog.close();renderHome();return;}
 if(b.id==='menu-toggle'){showMenu();return;}
 if(b.classList.contains('modal-close')){dialog.close();return;}
 if(b.closest('.menu-sheet'))dialog.close();
 if(b.dataset.go){if(STATE.view!=='home')renderHome();document.getElementById(b.dataset.go)?.scrollIntoView({behavior:'smooth'});return;}
 if(b.hasAttribute('data-emergency')||b.dataset.urgent){renderEmergency(b.dataset.urgent);return;}
 if(b.hasAttribute('data-privacy')){privacy();return;}
 if(b.hasAttribute('data-learning')){showLearning();return;}
 if(b.dataset.lessonRoute){dialog.close();toast('Продолжите диагностику: персональный маршрут появится после ответов.');return;}
 if(b.hasAttribute('data-restore-access')){dialog.close();window.dhAccessRestore?.();return;}
 if(b.hasAttribute('data-reset')){
  b.disabled=true;
  try{
   const response=await fetch('/api/access/status',{cache:'no-store',signal:AbortSignal.timeout(3500)});
   if(!response.ok)throw new Error();
   if((await response.json()).active){location.assign('/access/?settings=reset');return;}
   modal('<h2>Удалить мои ответы</h2><p>Откройте свою диагностику, чтобы удалить ответы и прогресс. Если вы сменили браузер, сначала восстановите доступ.</p><button class="secondary" data-restore-access>Восстановить доступ</button>');
  }catch{toast('Не удалось проверить доступ. Попробуйте ещё раз.');}
  finally{b.disabled=false;}
 }
});
