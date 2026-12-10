(()=>{
 const page=document.documentElement;
 const topMenu=document.querySelector('header #menu-toggle');
 if(topMenu){
  const button=topMenu.cloneNode(true);
  button.id='floating-menu-toggle';
  button.hidden=true;
  document.body.append(button);
  button.addEventListener('click',()=>topMenu.click());
  const sync=()=>{
   const visible=!!document.getElementById('how')&&topMenu.getBoundingClientRect().bottom<=0&&topMenu.getClientRects().length>0;
   button.hidden=!visible;
  };
  sync();
  window.addEventListener('scroll',sync,{passive:true});
  window.addEventListener('resize',sync);
  const app=document.getElementById('app');
  if(app)new MutationObserver(sync).observe(app,{childList:true});
 }
 document.addEventListener('keydown',e=>{if(e.key==='Tab')page.classList.add('keyboard')},true);
 document.addEventListener('pointerdown',()=>page.classList.remove('keyboard'),true);
})();
