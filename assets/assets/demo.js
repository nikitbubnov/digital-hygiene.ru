'use strict';
// Synthetic fixture built from current answer choices; never stored as a personal route.
STATE.answers={
  situation:'prevent',devices:['iphone','mac'],
  services:['email','messenger','social','bank','government','cloud','shopping','work'],
  inventory:'ready',volume:'few',storage:['manager'],
  'email-provider':'mail','secondary-mail':'none','extra-accounts':['none'],
  'important-data':['photos','files'],'messenger-types':['telegram'],'cloud-types':['apple'],
  'copy-types':['external']
};
const demoPending=new Set(['lock','mfa','copyState','copyTest','work','governmentAccess','bankLimits','oldMail','unusedAccounts']);
for(const q of adaptiveQuestions(STATE.answers).filter(q=>q.diagnostic&&!STATE.answers[q.id])){
  const good=q.options.find(o=>o.score===1);
  const gap=q.options.find(o=>o.value==='no')||q.options.find(o=>o.score===0&&!['unknown','unavailable','unsafe','skip'].includes(o.value));
  const result=demoPending.has(q.kind)?gap:good;
  if(result)STATE.answers[q.id]=q.multi?[result.value]:result.value;
}
STATE.baseline=JSON.parse(JSON.stringify(STATE.answers));
STATE.progress={};
STATE.save=false;
renderResult();
root.querySelector('.flow-header').insertAdjacentHTML('afterend','<p class="flow-demo-note">Пример результата · <a href="./">Пройти свою диагностику</a></p>');
