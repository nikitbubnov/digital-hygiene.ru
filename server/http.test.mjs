import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const reservation=createServer().listen(0,'127.0.0.1');
await once(reservation,'listening');
const port=reservation.address().port;
await new Promise(r=>reservation.close(r));
const origin='http://127.0.0.1:'+port, dir=mkdtempSync(join(tmpdir(),'dh-http-'));
const db=join(dir,'site.sqlite'), checkout='https://example.test/checkout';
let proc;
async function start(){
  proc=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',PUBLIC_ORIGIN:origin,DB_FILE:db,ADMIN_TOKEN:'test-only',CHECKOUT_URL:checkout,TRUST_PROXY:'0'},stdio:['ignore','pipe','inherit']});
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('Server did not start')),10000);
    proc.stdout.once('data',()=>{clearTimeout(timeout);resolve();});
    proc.once('exit',code=>{clearTimeout(timeout);reject(new Error('Server exited: '+code));});
    proc.once('error',error=>{clearTimeout(timeout);reject(error);});
  });
}
async function stop(){
  if(!proc||proc.exitCode!==null||proc.signalCode!==null)return;
  const exited=once(proc,'exit'); proc.kill(); await exited;
}
const call=(path,body,headers={})=>fetch(origin+path,{
  redirect:'manual', headers:{...headers,...(body===undefined?{}:{'content-type':'application/json',origin})},
  ...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})
});
try{
  await start();
  const home=await (await call('/')).text();
  assert.ok(home.includes('data-checkout-url="'+checkout+'"'));
  assert.equal((await call('/access/')).status,302);
  assert.equal((await call('/api/admin/issue',{count:1})).status,401);
  const issue=await call('/api/admin/issue',{count:1},{authorization:'Bearer test-only'});
  assert.equal(issue.status,200);
  const {codes:[value]}=await issue.json();
  const first=await call('/api/access/activate',{value});
  assert.equal(first.status,200);
  assert.match((await first.json()).recovery,/^RK[A-F0-9]{48}$/);
  const setCookie=first.headers.get('set-cookie');
  assert.match(setCookie,/; Secure; HttpOnly/);
  const headers={cookie:setCookie.split(';')[0]};
  assert.equal((await call('/api/access/activate',{value})).status,409);
  assert.equal((await call('/api/progress',{action:'mode',mode:'sync',revision:0},headers)).status,200);
  const state={answers:{devices:['iphone']},index:3,baseline:null,progress:{},routeView:null};
  assert.equal((await call('/api/progress',{action:'save',state,revision:1},headers)).status,200);
  await stop();
  await start();
  assert.deepEqual((await (await call('/api/progress',undefined,headers)).json()).state,state);
  const guide=await call('/access/memo.pdf',undefined,headers);
  assert.equal(guide.status,200);
  assert.ok(Buffer.from(await guide.arrayBuffer()).subarray(0,5).equals(Buffer.from('%PDF-')));
  assert.equal((await call('/access/memo.pdf')).status,401);
  console.log('HTTP: checkout link, activation, authorized PDFs and progress persistence after restart passed.');
}finally{
  await stop();
  rmSync(dir,{recursive:true,force:true});
}
