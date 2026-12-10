import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const progressJS=readFileSync('assets/progress.js','utf8');
const accessJS=readFileSync('assets/access.js','utf8');
const prior={answers:{situation:'prevent'},index:26,baseline:null,progress:{},routeView:null};
function htmlMock(){
 let formEvents={};
 const status={textContent:''},submit={disabled:false},dismiss={};
 const form={addEventListener:(name,fn)=>{formEvents[name]=fn;},querySelector:selector=>selector==='[type=submit]'?submit:status};
 return {last:'',open:false,setAttribute(){},addEventListener(){},
  set innerHTML(html){this.last=html;},get innerHTML(){return this.last;},
  showModal(){this.open=true;},close(){this.open=false;},
  querySelector(sel){return sel==='form'?form:sel==='h2'?{focus(){}}:dismiss;},
  async select(mode){await formEvents.submit({preventDefault(){},target:form,mode});}
 };
}
function progressRun({remote,local={},search=''}){
 const dialog=htmlMock(),main={querySelector:()=>null},modalNode=htmlMock(),listeners={},writes=[];
 const context=createContext({URLSearchParams,AbortSignal,location:{pathname:'/access/',search},
  document:{querySelector:s=>s==='#modal'?modalNode:main,createElement:()=>dialog,body:{append(){}},addEventListener:(event,fn)=>{listeners[event]=fn;}},
  localStorage:{getItem:k=>local[k]??null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>delete local[k]},
  fetch:async(_,init)=>{if(init.method==='POST')writes.push(JSON.parse(init.body));return {ok:true,json:async()=>init.method==='POST'?{revision:remote.revision+1}:remote};},
  STORAGE_KEY:'dh',STATE:{},window:{addEventListener(){}},MutationObserver:class{observe(){}},
  persist(){},start(){},resume(){context.question=context.STATE.index;},renderHome(){},renderQuestion(){context.question=context.STATE.index;},
  modal(html){modalNode.last=html;modalNode.open=true;},flowSwitch(){},scrollPageTop(){},resetDiagnostic(){},toast(){},
  clearTimeout(){},setTimeout(){},FormData:class{get(){return 'browser';}}
 });
 runInContext(progressJS,context);
 const click=async attr=>listeners.click({stopImmediatePropagation(){},target:{closest:()=>({
  hasAttribute:x=>x===attr,matches:s=>s.includes('['+attr+']')
 })}});
 return {context,writes,dialog,modalNode,click,enter:intent=>context.window.dhProgressEnter(intent)};
}
const fresh=progressRun({remote:{scope:'new',mode:null,revision:0,state:null},local:{dh:JSON.stringify({schema:9,...prior})}});
await fresh.enter();
assert.match(fresh.dialog.last,/Где сохранить ваш прогресс/);
await fresh.dialog.select('browser');
assert.equal(fresh.context.question,0);
assert.deepEqual(fresh.writes,[{action:'mode',mode:'browser',revision:0}]);
const returning=progressRun({remote:{scope:'assigned',mode:'browser',revision:1,state:null},
 local:{'dh-access-assigned':JSON.stringify({schema:9,...prior})}});
await returning.enter();
assert.equal(returning.context.question,undefined);
assert.match(returning.modalNode.last,/Начать заново/);
await returning.enter('resume');
assert.equal(returning.context.question,26);
await returning.click('data-dh-restart');
assert.equal(returning.writes.length,0);
await returning.click('data-dh-confirm-restart');
assert.equal(returning.writes[0].action,'delete');
assert.match(returning.dialog.last,/Где сохранить ваш прогресс/);
await returning.dialog.select('browser');
assert.equal(returning.context.question,0);
const recovery=progressRun({remote:{scope:'assigned',mode:'sync',revision:4,state:prior},search:'?start=1&restored=1'});
await recovery.enter('resume');
assert.equal(recovery.context.question,26);
const clean=htmlMock();let reads=0;
runInContext(accessJS,createContext({URLSearchParams,document:{documentElement:{dataset:{}},createElement:()=>clean,body:{append(){}},addEventListener(){}},
 location:{pathname:'/',search:'?fresh=1'},window:{},fetch:async()=>{reads++;}}));
assert.match(clean.last,/Активировать код/);
assert.equal(reads,0);
console.log('Clean link, legacy answer isolation, explicit resume, confirmed restart and recovery passed.');

// An existing browser cookie may add a return option, but must never skip the chooser.
async function accessRun({active,pathname='/',search=''}){
 const status={textContent:''}, button={disabled:false}, resume={hidden:true,isConnected:true}, key={textContent:''};
 const form={querySelector:s=>s==='[type=submit]'?button:status};
 const heroResume={hidden:true};
 const listeners={},docEvents={},routes=[],requests=[];
 const ui={innerHTML:'',open:false,setAttribute(){},addEventListener:(name,fn)=>{listeners[name]=fn;},
  showModal(){this.open=true;},close(){this.open=false;},
  querySelector(sel){
   if(sel==='[data-continue-access]')return this.innerHTML.includes('data-continue-access')?resume:null;
   if(sel==='.dh-key')return key;
   if(sel==='h2'||sel==='input')return {focus(){}};
   return status;
  }};
 const ctx={URLSearchParams,AbortSignal,setInterval:()=>1,clearInterval(){},clearTimeout(){},
  window:{addEventListener(){},dhProgressEnter(intent){routes.push(intent);}},
  document:{documentElement:{dataset:{}},createElement:()=>ui,body:{append(){}},addEventListener:(k,fn)=>{docEvents[k]=fn;},getElementById:()=>null,querySelector:s=>s==='[data-dh-resume-home]'?heroResume:null},
  history:{replaceState(){}},location:{pathname,search,assign:url=>routes.push(url),replace:url=>routes.push(url)},
  FormData:class{get(){return 'DH'+'A'.repeat(32);}},
  fetch:async path=>{
   requests.push(path);
   return {ok:true,json:async()=>path.endsWith('/status')?{active}:{recovery:'RK-example'}};
  }};
 runInContext(accessJS,createContext(ctx));
 const evt=b=>({target:{closest:()=>b},preventDefault(){},stopImmediatePropagation(){}});
 const continueHome=()=>docEvents.click(evt({matches:s=>s==='[data-dh-resume-home]'}));
 const start=()=>docEvents.click(evt({matches:s=>s==='[data-start]'}));
 const click=async (attribute,dataset={})=>listeners.click(evt({dataset,isConnected:true,hasAttribute:a=>a===attribute,matches:()=>false}));
 const submit=()=>listeners.submit({preventDefault(){},target:form});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 return {ui,key,resume,heroResume,routes,requests,start,continueHome,click,submit,settle};
}
for(const [pathname,active] of [['/',false],['/',true],['/access/',true]]){
 const visit=await accessRun({pathname,active});
 visit.start();
 assert.match(visit.ui.innerHTML,/Активировать код/);
 assert.match(visit.ui.innerHTML,/Купить за/);
 await visit.settle();
 assert.match(visit.ui.innerHTML,/Продолжить диагностику/);
 assert.equal(visit.heroResume.hidden,!active);
 assert.deepEqual(visit.routes,[]);
 if(active){
  await visit.click('data-resume-or-recover');
  const destination=pathname==='/access/'?'resume':'/access/?start=1&resume=1';
  assert.deepEqual(visit.routes,[destination]);
  visit.routes.length=0;
  visit.continueHome();
  assert.deepEqual(visit.routes,[destination]);
 }else{
  await visit.click('data-resume-or-recover');
  assert.match(visit.ui.innerHTML,/Ключ восстановления/);
  await visit.click('data-switch',{switch:'choose'});
  await visit.click('data-buy');
  assert.match(visit.ui.innerHTML,/Оплата на сайте пока недоступна/);
  assert.deepEqual(visit.routes,[]);
  await visit.click('data-switch',{switch:'activate'});
  assert.match(visit.ui.innerHTML,/Код доступа/);
  assert.deepEqual(visit.routes,[]);
  await visit.submit();
  assert.match(visit.ui.innerHTML,/Сохраните ключ восстановления/);
  assert.equal(visit.key.textContent,'RK-example');
  assert.deepEqual(visit.routes,[]);
  await visit.click('data-enter');
  assert.deepEqual(visit.routes,['/access/?start=1']);
 }
}
console.log('Public and signed-in entry show purchase or activation before progress; continuation remains explicit.');
