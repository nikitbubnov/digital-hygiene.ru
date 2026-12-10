const PRICE=2990, SESSION_AGE=60*60*24*90, COOKIE='__Host-dh_access';
const api=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const invalid=()=>api({error:'Код или ключ не найден либо уже использован.'},409);
const random=(size,prefix='')=>prefix+Array.from(crypto.getRandomValues(new Uint8Array(size)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const sql=(db,q,...args)=>db.prepare(q).bind(...args);
const cookie=value=>COOKIE+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+SESSION_AGE;
async function sessionHash(request,name=COOKIE){
 const token=request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
 return /^[A-F0-9]{64}$/.test(token||'')?hash(token):null;
}
const activeSession='session_hash=? AND session_until>? AND revoked_at IS NULL';
async function session(request,db){
 const digest=await sessionHash(request);
 return !!digest&&!!await sql(db,'SELECT 1 FROM access_codes WHERE '+activeSession,digest,Date.now()).first();
}
const stateKey=/^[\p{L}\p{N}:@_. -]{1,160}$/u;
const objectRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validTree=(x,depth=0)=>{
 if(x===null||typeof x==='boolean')return true;
 if(typeof x==='number')return Number.isFinite(x)&&x>=0;
 if(typeof x==='string')return x===''||stateKey.test(x);
 if(depth>=5)return false;
 if(Array.isArray(x))return x.length<=200&&x.every(y=>validTree(y,depth+1));
 return objectRecord(x)&&Object.entries(x).length<=750&&Object.entries(x).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&stateKey.test(k)&&(k==='signature'?typeof v==='string'&&v.length<=2500&&v.startsWith('['):validTree(v,depth+1)));
};
function validateProgress(x){
 return objectRecord(x)&&Object.keys(x).sort().join(',')==='answers,baseline,index,progress,routeView'&&
  objectRecord(x.answers)&&Number.isSafeInteger(x.index)&&x.index>=0&&x.index<=1000&&
  (x.baseline===null||objectRecord(x.baseline))&&objectRecord(x.progress)&&(x.routeView===null||objectRecord(x.routeView))&&validTree(x);
}
async function progressApi(request,db){
 const digest=await sessionHash(request),now=Date.now();
 if(!digest)return api({error:'Доступ не активирован.'},401);
 const args=[digest,now];
 if(request.method==='GET'){
  const row=await sql(db,'SELECT code_hash,progress_mode,progress_json,progress_revision FROM access_codes WHERE '+activeSession,...args).first();
  if(!row)return api({error:'Доступ не активирован.'},401);
  return api({scope:await hash('progress:'+row.code_hash),mode:row.progress_mode,revision:row.progress_revision,state:row.progress_mode==='sync'&&row.progress_json?JSON.parse(row.progress_json):null});
 }
 const reader=request.body?.getReader();
 if(!reader)return api({},400);
 const decoder=new TextDecoder();let size=0,raw='';
 for(;;){
  const {done,value}=await reader.read();if(done)break;
  size+=value.byteLength;if(size>65536){await reader.cancel();return api({},413);}
  raw+=decoder.decode(value,{stream:true});
 }
 const data=JSON.parse(raw+decoder.decode());
 if(!objectRecord(data)||!Number.isSafeInteger(data.revision)||data.revision<0)return api({},400);
 let result;
 if(data.action==='mode'&&['browser','sync'].includes(data.mode)){
  result=await sql(db,'UPDATE access_codes SET progress_mode=?,progress_json=NULL,progress_revision=progress_revision+1 WHERE '+activeSession+" AND progress_revision=? AND (progress_mode IS NULL OR progress_mode='browser') RETURNING progress_revision",data.mode,...args,data.revision).first();
 }else if(data.action==='save'&&validateProgress(data.state)){
  result=await sql(db,'UPDATE access_codes SET progress_json=?,progress_revision=progress_revision+1 WHERE '+activeSession+" AND progress_mode='sync' AND progress_revision=? RETURNING progress_revision",JSON.stringify(data.state),...args,data.revision).first();
 }else if(data.action==='delete'){
  result=await sql(db,'UPDATE access_codes SET progress_mode=NULL,progress_json=NULL,progress_revision=progress_revision+1 WHERE '+activeSession+' AND progress_revision=? RETURNING progress_revision',...args,data.revision).first();
 }else return api({error:'Не удалось сохранить прогресс.'},400);
 if(result)return api({revision:result.progress_revision});
 if(!await session(request,db))return api({error:'Доступ не активирован.'},401);
 return api({error:'Прогресс изменился в другой вкладке. Откройте диагностику заново.'},409);
}
// Keep previous test activations closed without invalidating existing sessions.
const retiredTestCodes=new Set('bbfc57935e7a7259e029c14cb3525d4569b5395b2cef712dae9344210f2a6045,6fdac720063ee5133191d3a6f4f6923c5c158bbf4a2bed2b6b170245df08a2b9,789f779ebf8061ee253a4704124ee3582c77dfcb043cc675992f488a213d507f,a816e4ac6fe0bf968e3b9857f540e5eb65aeefaf39fb772d003d6ddb86100031,7cbc8c471930d93a2e0a576f2141b9858722bf49205fc4006709b93c272ca151,5f3d3cbcb72cad21d204985f8bdf235ec2fd720f624157d7eba6eb54e30e50a0,2a269e14f8aa0b48d720644caba569deb258b418f69dcfb80edb0cce78358135,afd8dc40b14251339f27a02890be36fa42fcaa490ed5a9e09cfb165091b1bb6b,df51654eeaf6b79b028676b9fbf74a0df7d54eb4e929ad2dbc2cd95d877a7938,5d827f9f80b4e9ed04db5d6f62809553dba4fa65ae2e826fb7e4fe11cda669ad,565edc6db999e70bb3db3c060757c15e86fde246d0ddb01f3a8713d4ed05d629,203b8ac239eca53bf1c36c9c491396a52c03305bdc8cd145dee188e7bf14e0ee,867933a06b5b5a9a6db1bc8da3cc3d4b07a62fbff460f52a62525f8fbce3c791,dead7397c6b3c1e4e822bbd2716cb79c8d8d5d87925e105a5b0b9f793b7b772b,52b13cb67a0b602da5581021e220f2192fc4d251ebaf178b881d777873d9555c,56f77059b75269d783955ca3d1d40bec5359eb4500817895ffc735cd3c2895a2,10371f0458cd9092a43e4d84b383ea9608da6760544ce089e20e8e748da148ad,7f3b16a753369e7e9c61a6eae70248097ecfec9171f7962b921286f141b67f7f,343a213b03d1d5466ac96aecd87a87ba5bd2bcbb944a0fb2d31ef52a6d827da9,b4f9489d10369e691f6005c5ac9e3921873624fdbc963ed12123106fa1e7514f,85e5f83c4e4d70ab65e30109bf4e1353ce0e2ba452635755363d4cab528ab11c,c3ed49e3b346b8ddb783d94c299d079fd48e1ad437d164f663321f6acff20fbe,1fdb77019a1a0d5685a7bf20782dba637312e2732a01ed3a61a2d77f4aa13bc8,e67810d9491a52d173cb2203a01679142a01870ee71b041efbd5328a819e9e37,fe97b4d0f372299097eb7a9f4c9d12b4e9333d333daf37b5479699c49751971e,be24ed975024c717cbee11d78c74e1dfd23e35c518a603baa450922f1fe39c37,d6c40ffe9c3ea44b5993ca19ba19cb4656f6607c147737b956f209483b060c7b,73cd719ca8b9ac19b965f37517a6e6a31893a9b69becd713d23d2258e53aeba5,8c2327a8426ecf397188e7cfbf8c68a3301cfe1f10f9654db3ddbadfe0ca4103,fffb4fe0a65336b7581423d37a2cad9f81fcf061839ead8d60a23dbf9571f00d,9897e4deb5f0a147006a048f7ccf1f98f26835bf18b84d20745becbdf072b781,4342aa3644881ce6e44a2fbca6394238a34a4ec0c9d51b95edab65e3e8405ebd,3506a6746bdca596558f778cb66d9d17e70933ce207928ed60b31c3e0332c24e,8aa5348ea758371f87a2f3dadd548c8b2feae1634604c4cf4ddd09403769239a,0b6c9826f3912bcb262d65bafefd17c4e2f6943573582314c8da5fecb5edba30,8ea016348a2f0a4db22b858ef285917ee06ffd19fdfc93630e591cc3d41bbe98,6b61a94ecac84ea47ddbe6199c544aabfffc6e7a90412d1ac756a67f77f11b93,5f83c9623efb29ed5cd779f2ea49fdb4983290e1ff3c0ef97cc1d7bf21c52038,67f7c36d487b6e471678af9d8ebe2c29d53817f873df7bee7a186516cfe440c5,f36457c5939f6d5fdb3c73fb7a1db613be4fc62b4b739a1c4ce4899a376dd616,348c08aa53501a0b7991d31ef3659394d579cd4d0bdc66206589a2184682f7f4,dd957be98ac0910556bf919d4961f65949d48df4f0a14a990780e58f696343d8,74d46156985940df55a8faf0f72a3e5d05a4d758d5283364aea1a5eb82a9847a,7ac3c342fcc49920f61e2b57d3558327903a8bcd91ad2e312df3ea72beb1e1f8,43fc4c8c141b2aac68e9bb0d35238ee9227b7de204f58a253d94749e0c01179d,d2b352ad0a5c0f811bbd56a604a2287168a8fb866894675a8498d07d428d7cc7,ed755e103e36c6a9d6a3b7eb95ba5bab12358d7748d6eefaf7044c231cf0afd4,cfee3f4014cec13d40820650b50dd277c24248052dd99ef9a51e15a6143127f3,296ceb5f3c4b8ea602f81574eabf1c85257ecc5abd5e3ffe1f4c0098660013b1,3c8963499fbcf9ca6fde7eb384a11cc75d4a04241f8fcad2cc3895d8ede5013c,0ad566f4ba460618ab3f78a1284eb1567daa0f2d2b947fe28102aeeb7f06bdec,2d8aebd72fe37cc091db35dbe6245683d90f142ab218154f3e4b3661dbf2d9d0,706b53d1b8734d6ed7531ff42532f334a469952e42166c32eb7a3cd858c3be9d,4c111939ac5ad1b4de7293df89c830aec8324ec445ee6773a30158bd84e23120,279c0e869b75319243d7116ecd75fb86a59aeff55a07b152a75e460ad6c27f69,8d3c519a77f3dbc22562189a802bfdf9710fbbea7ca3781121782e4956d271e7,7aa00b7a49168b8404ea8d7f19329a9812e5cdebb0e4553dfe5534cb49096ca0,c3cf6f2fe3e3c8e9b0d73d38d65c655e4d73aaf65b126ba8b0dcb1d1b4a864db,dc02cc7f68f9ba7d26e1cba3effa00ff7b2f70ac99b226c11468ee4f0395a2ef,7e74b1043592cb1f404dfa54b2cec9a688a02a153b65033be844979926ef3146,a1361ecedb23d36631ba873718311c293e0841b873b959d66f0da9140a48a3bb,9c15fb5ad57af6f7e1ee5624e4de9735700c81e1c27ec0313138bd937b129542,7c37b254ccf7fa04a24fdd719f2b2c529b32c2f110392a9dda64852a0c67c9b2,5735dbf8c54d809e6b38fbabdb5f7d47b37aac691e44ee235c73cbfb1d526c6e,3d201778aa7f47be3eab3ee12d35dd77423fd9f93c198976ef73f66b131c99d4,b623a3def11b999916303381f9e74f020aec68dbaa12d99feba9c33c67bdb816,85f926d19ddb0fe246b71d93edad615dc8aac64028036b1b59939c0215adbba7,67184ff7a63b399bd19262def8b68521ba388c82d94ef62b7a88b9d93109e794,fab2c78d8c40e8d8643b8cf0189cc9b7a0a60c3d1d641cc83d59e667db4111f4,c9a87aec753832de389729bbfa159c07040e6662d88111094a07c8faa69ddcf1,04b8bcda4b10ef5cfa55db36e0260d37600ed4b4312003bb59761901850b647d,4025532767d7666473195fea6036f5edb226e50ece5fa9b6fe1a5c573682883a,3710b02b7cdde6b6e8bdc5ecfe89be4114a59dd2b4af0122f4dd1d0853d2190e,ad80227ad900d3b1f5c64af313879939b4f5d6c9852f9ee039814f59bc60d5b1,9a1d3caf88598c22ba118e9d9d66010a9ed0cac80c1f08aa38ea180fac71185d,87505cb2efba79d634776ccf3da9156e0467b698075ccbb98c0c10ea7d2e98da,917f97217ad4884b09d7900e9eb1745ba045053c02695490ded097607e019db1,afc20c0adf6e9529b934495ed5f3ec2e0b4cfab6fc2139813d356318ff96106f,774fc930fe279b56d756cacd6f1c3cd10c4c69c0dd0a0b87f824414524ca96af,ebb314acf8d7985bb85267a815196a72872d315b1a393fd4e983b528dd44fe5b,5fa76e969c04a076fdab494f0442f762dbaf9830b9f7676f95e45a39bdccc68b,28b782f4c07fbe509241c8ebcc5580568c776c4115cfc5ac9d3e29c495ef13bf,45795aaa6d151761956953f00b4569a7b94a6691d420aee2f0cf7c1bd6adc8f7,7dd4d73eac0d71bd998f90ca354d23716ee7ff212d745c8a68b896325212f95a,e2f55afbc2c299690731e81747b2db475f2e7050c7325c3099d947cd0712005b,33da5b43dda7390de99d62b1955749c9e87ab672cb3f9067b1612114ac3f2993,d54a5830261da8cddf2e89177f250704107e9755dbb98b0fe63ca3bdce88082b,77398590393295e4956f070df1b7f6e28dcb29aca7d9113625d183397a45530c,8d76b1a6741a6f8031b62209370fa1d5ae238783bb493e89e7785959910bb6db,a4a07c7d1091542e7a32e8f5fc002d05e0d41ba2af09102343b5743088d691ec,5a38f8db5bde7ecc96784c090e06c645afe235a6d87b834be9c521edef09bada,5e7360b056c3314fd58df84965b15951db436800b90d75e188bfd92a2c91923c,3db7ecd9f8ad3de42e53f8ea63a6d36f8ffede84331e8b49cde80569046d5a9b,a269d432fe5ace41c140c6c7958ca3643ddb7dde04234c0ee0d0aae8c36b19e5,3fe87075cdc48b2b0f200b7c445cf9269685903db1cd32c014109ec48d77685e,ade1816f6f56f404c58dd9143f6d0593ad0067724493c8801e5c7b104df92e83,70c5a374f16fec0ea911dfb61e99ae1bfb817f492b6b9d4b170c3218928c4aac,8a0a589f5b7dd0e2df3d7022c2db4604f36e52e25476a017a6d9176c26412278,6b215b0928204d8aebedd6581f1b582f53eddf7dcb14b7f1009986d79a581f4c,6fa2a04d5912c53bb2cb9f0040e05e50a992c7ec5b9753ad12309dd890540f21'.split(','));
const retiredCode=(env,digest)=>retiredTestCodes.has(digest)||[env.MARKETPLACE_TEST_BATCH,env.MARKETPLACE_TEST_BATCH_MORE,env.PROGRESS_TEST_CODE_HASHES].some(v=>v?.split(',').some(h=>h.trim()===digest));
// The manifest contains only digests. Its final digest is inserted last in the
// same atomic batch, so it also serves as a durable provisioning receipt.
const releaseProvisioning=new WeakMap();
async function ensureReleaseCodes(db){
 if(!RELEASE_CODE_HASHES.length)return;
 if(releaseProvisioning.has(db))return releaseProvisioning.get(db);
 const pending=(async()=>{
  if(await sql(db,'SELECT 1 FROM access_codes WHERE code_hash=?',RELEASE_CODE_HASHES.at(-1)).first())return;
  const inserts=[];
  for(let i=0;i<RELEASE_CODE_HASHES.length;i+=75){
   const hashes=RELEASE_CODE_HASHES.slice(i,i+75);
   inserts.push(sql(db,'INSERT OR IGNORE INTO access_codes(code_hash) VALUES '+hashes.map(()=>'(?)').join(','),...hashes));
  }
  await db.batch(inserts);
 })().catch(error=>{releaseProvisioning.delete(db);throw error;});
 releaseProvisioning.set(db,pending);
 return pending;
}
async function limited(db,request){
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 const bucket=await hash(ip+':'+Math.floor(Date.now()/900000));
 const row=await sql(db,'INSERT INTO access_limits VALUES (?,1) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts',bucket).first();
 if(row.attempts===1&&crypto.getRandomValues(new Uint8Array(1))[0]<16)
  await sql(db,'DELETE FROM access_limits WHERE rowid NOT IN (SELECT rowid FROM access_limits ORDER BY rowid DESC LIMIT 10000)').run();
 return row.attempts>30;
}
const TRANSFER_COOKIE='__Host-dh_transfer', TRANSFER_AGE=300;
const clearTransfer='transfer_hash=NULL,transfer_until=NULL,transfer_label=NULL,transfer_approved=0';
const supportHelp='Если старое устройство недоступно, обратитесь в поддержку через заказ на маркетплейсе.';
function transferLabel(){
 const pool=[['Сосна','Ива','Клён','Ясень','Кедр','Дуб','Ель','Берёза'],['Река','Море','Луг','Озеро','Остров','Гора','Маяк','Облако']];
 const bits=crypto.getRandomValues(new Uint8Array(2));
 return pool.map((words,i)=>words[bits[i]%words.length]).join(' · ');
}
async function claim(request,env){
 const db=env.DB;
 if(await limited(db,request))return api({error:'Слишком много попыток. Попробуйте через 15 минут.'},429);
 const {value}=await request.json();
 const key=typeof value==='string'?value.trim().toUpperCase().replace(/[-\s]/g,''):'';
 if(!/^DH[A-F0-9]{32}$/.test(key))return invalid();
 const digest=await hash(key), token=random(32), recovery=random(24,'RK'), now=Date.now();
 if(retiredCode(env,digest))return invalid();
 if(env.PREVIEW_OPEN==='1'&&env.TEST_CODE_HASHES?.split(',').includes(digest))
  await sql(db,'INSERT OR IGNORE INTO access_codes(code_hash) VALUES (?)',digest).run();
 const row=await sql(db,'UPDATE access_codes SET recovery_hash=?,session_hash=?,session_until=?,activated_at=? WHERE code_hash=? AND activated_at IS NULL AND revoked_at IS NULL RETURNING code_hash',await hash(recovery),await hash(token),now+SESSION_AGE*1000,now,digest).first();
 return row?api({recovery},200,{'Set-Cookie':cookie(token)}):invalid();
}
async function recover(request,db){
 if(await limited(db,request))return api({error:'Слишком много попыток. Попробуйте через 15 минут.'},429);
 const {value}=await request.json();
 const key=typeof value==='string'?value.trim().toUpperCase().replace(/[-\s]/g,''):'';
 if(!/^RK[A-F0-9]{48}$/.test(key))return invalid();
 const digest=await hash(key),now=Date.now(),own=await sessionHash(request);
 const original=await sql(db,'SELECT session_hash,session_until,transfer_hash,transfer_until,transfer_label,support_until FROM access_codes WHERE recovery_hash=? AND revoked_at IS NULL',digest).first();
 if(!original)return invalid();
 if(own&&original.session_hash===own&&original.session_until>now)return api({ready:true});
 if(original.support_until>now){
  const token=random(32);
  const updated=await sql(db,'UPDATE access_codes SET session_hash=?,session_until=?,support_until=NULL,'+clearTransfer+' WHERE recovery_hash=? AND support_until>? AND revoked_at IS NULL RETURNING code_hash',await hash(token),now+SESSION_AGE*1000,digest,now).first();
  return updated?api({ready:true},200,{'Set-Cookie':cookie(token)}):invalid();
 }
 if(!original.session_hash||original.session_until<=now)return api({error:'На прежнем устройстве нет активного входа. '+supportHelp},409);
 if(original.transfer_until>now){
  if(original.transfer_hash===await sessionHash(request,TRANSFER_COOKIE))return api({label:original.transfer_label},202);
  return api({error:'Уже есть запрос на перенос. Отклоните его на прежнем устройстве или дождитесь истечения пяти минут.'},409);
 }
 const token=random(32),label=transferLabel(),until=now+TRANSFER_AGE*1000;
 const row=await sql(db,'UPDATE access_codes SET transfer_hash=?,transfer_until=?,transfer_label=?,transfer_approved=0 WHERE recovery_hash=? AND '+activeSession+' AND (transfer_until IS NULL OR transfer_until<=?) RETURNING code_hash',await hash(token),until,label,digest,original.session_hash,now,now).first();
 const transferCookie=TRANSFER_COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+TRANSFER_AGE;
 return row?api({label},202,{'Set-Cookie':transferCookie}):api({error:'Не удалось создать запрос. Попробуйте ещё раз.'},409);
}
async function transferView(request,db){
 const digest=await sessionHash(request), now=Date.now();
 if(!digest)return {active:false};
 const row=await sql(db,'SELECT transfer_hash,transfer_until,transfer_label,transfer_approved FROM access_codes WHERE '+activeSession,digest,now).first();
 return row?{active:true,...(row.transfer_until>now&&!row.transfer_approved?{transfer:{id:row.transfer_hash,label:row.transfer_label}}:{})}:{active:false};
}
async function transferDecision(request,db){
 const digest=await sessionHash(request),now=Date.now();
 if(!digest)return api({},401);
 const {id,approve}=await request.json();
 if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id)||typeof approve!=='boolean')return api({},400);
 const row=await sql(db,'UPDATE access_codes SET '+(approve?'transfer_approved=1':clearTransfer)+' WHERE '+activeSession+' AND transfer_hash=? AND transfer_until>? AND transfer_approved=0 RETURNING code_hash',digest,now,id,now).first();
 return row?api({ok:true}):api({error:'Запрос уже закрыт или истёк.'},409);
}
async function finishTransfer(request,db){
 const digest=await sessionHash(request,TRANSFER_COOKIE),now=Date.now();
 if(!digest)return api({error:'Запрос истёк. Введите ключ восстановления ещё раз.'},410);
 const token=random(32);
 const row=await sql(db,'UPDATE access_codes SET session_hash=?,session_until=?,'+clearTransfer+' WHERE transfer_hash=? AND transfer_until>? AND transfer_approved=1 AND session_until>? AND revoked_at IS NULL RETURNING code_hash',await hash(token),now+SESSION_AGE*1000,digest,now,now).first();
 if(row)return api({ready:true},200,{'Set-Cookie':cookie(token)});
 const pending=await sql(db,'SELECT 1 FROM access_codes WHERE transfer_hash=? AND transfer_until>? AND session_until>? AND revoked_at IS NULL',digest,now,now).first();
 return pending?api({ready:false},202):api({error:'Запрос отклонён или истёк. Введите ключ восстановления ещё раз.'},410);
}
function sameToken(a,b){if(!b||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return !d;}
async function admin(request,env,path){
 if(!sameToken(request.headers.get('Authorization')||'',env.ADMIN_TOKEN?'Bearer '+env.ADMIN_TOKEN:''))return api({error:'Нет доступа.'},401);
 const body=await request.json(),db=env.DB;
 if(path.endsWith('/issue')){
  const count=body.count;
  if(!Number.isInteger(count)||count<1||count>100)return api({error:'Укажите от 1 до 100 кодов.'},400);
  const codes=Array.from({length:count},()=>random(16,'DH'));
  await db.batch(await Promise.all(codes.map(async c=>sql(db,'INSERT INTO access_codes(code_hash) VALUES (?)',await hash(c)))));
  return api({codes});
 }
 const code=typeof body.code==='string'?body.code.trim().toUpperCase().replace(/[-\s]/g,''):'';
 if(!/^DH[A-F0-9]{32}$/.test(code))return invalid();
 const h=await hash(code);
 if(path.endsWith('/restore')){
  const recovery=random(24,'RK'),now=Date.now();
  const row=await sql(db,'UPDATE access_codes SET recovery_hash=?,session_hash=NULL,session_until=NULL,support_until=?,'+clearTransfer+' WHERE code_hash=? AND activated_at IS NOT NULL AND revoked_at IS NULL RETURNING code_hash',await hash(recovery),now+900000,h).first();
  return row?api({recovery,expiresInMinutes:15}):invalid();
 }
 if(path.endsWith('/revoke')){
  const row=await sql(db,'UPDATE access_codes SET revoked_at=?,session_hash=NULL,recovery_hash=NULL,progress_mode=NULL,progress_json=NULL WHERE code_hash=? AND revoked_at IS NULL RETURNING code_hash',Date.now(),h).first();
  return row?api({ok:true}):invalid();
 }
 if(path.endsWith('/reissue')){
  const replacement=random(16,'DH'),next=await hash(replacement), now=Date.now();
  const out=await db.batch([
   sql(db,'INSERT INTO access_codes(code_hash) SELECT ? FROM access_codes WHERE code_hash=? AND revoked_at IS NULL',next,h),
   sql(db,'UPDATE access_codes SET revoked_at=?,session_hash=NULL,recovery_hash=NULL,progress_mode=NULL,progress_json=NULL WHERE code_hash=? AND revoked_at IS NULL',now,h)
  ]);
  return out[0].meta.changes===1?api({code:replacement}):invalid();
 }
 return api({},404);
}
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',ttf:'font/ttf',pdf:'application/pdf'};
// Public HTTPS checkout provided by the deployer. Never put a payment API key here.
function checkoutAttribute(value){
 if(typeof value!=='string'||!value.trim())return '';
 try{
  const url=new URL(value.trim());
  if(url.protocol!=='https:'||url.username||url.password)return '';
  const escape={'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'};
  return ' data-checkout-url="'+url.href.replace(/[&"<>]/g,c=>escape[c])+'"';
 }catch{return '';}
}
function asset(name,preview,checkoutUrl){
 if(!Object.hasOwn(ASSETS,name))return new Response('Not found',{status:404});
 const type=name.split('.').at(-1), binary=Uint8Array.from(atob(ASSETS[name]),c=>c.charCodeAt(0));
 let body=binary;
 if(name==='index.html'||name==='landing.html'){
  body=new TextDecoder().decode(binary).replaceAll('@@PRICE@@',PRICE.toLocaleString('ru-RU')).replace('@@PREVIEW@@',preview?'1':'0');
  const checkout=checkoutAttribute(checkoutUrl);
  if(checkout)body=body.replace('<html lang="ru"','<html lang="ru"'+checkout);
 }
 return new Response(body,{headers:{'Content-Type':mime[type]||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
}
export default {async fetch(request,env){
 const {pathname,origin}=new URL(request.url);
 const preview=env.PREVIEW_OPEN==='1';
 try{
  if(pathname.startsWith('/api/')){
   if(pathname==='/api/access/status'&&request.method==='GET'){await ensureReleaseCodes(env.DB);return api(await transferView(request,env.DB));}
   if(pathname==='/api/progress'&&request.method==='GET')return await progressApi(request,env.DB);
   if(request.method!=='POST'||!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return api({error:'Некорректный запрос.'},400);
   const requestOrigin=request.headers.get('Origin');
   if(requestOrigin&&requestOrigin!==origin)return api({error:'Некорректный запрос.'},403);
   if(pathname==='/api/progress')return await progressApi(request,env.DB);
   if(Number(request.headers.get('Content-Length')||0)>4096)return api({},413);
   if(pathname==='/api/access/activate'){await ensureReleaseCodes(env.DB);return await claim(request,env);}
   if(pathname==='/api/access/recover')return await recover(request,env.DB);
   if(pathname==='/api/access/transfer/decision')return await transferDecision(request,env.DB);
   if(pathname==='/api/access/transfer/finish')return await finishTransfer(request,env.DB);
   if(/^\/api\/admin\/(issue|revoke|reissue|restore)$/.test(pathname))return await admin(request,env,pathname);
   return api({},404);
  }
  if(request.method!=='GET')return new Response('Method not allowed',{status:405});
  if(pathname==='/')return asset(preview?'index.html':'landing.html',preview,env.CHECKOUT_URL);
  if(pathname==='/access')return Response.redirect(origin+'/access/',302);
  if(pathname.startsWith('/access/')){
   if(!await session(request,env.DB))return pathname==='/access/'?Response.redirect(origin+'/?access=activate',302):new Response('Доступ не активирован',{status:401,headers:{'Cache-Control':'no-store'}});
   return asset(pathname.slice(8)||'index.html',preview,env.CHECKOUT_URL);
  }
  const name=pathname.slice(1);
  if(!name||name.includes('/')||['index.html','landing.html'].includes(name))return new Response('Not found',{status:404});
  if(preview||PUBLIC_ASSETS.has(name))return asset(name,preview);
  return new Response('Not found',{status:404});
 }catch(error){if(error instanceof SyntaxError)return api({error:'Некорректный запрос.'},400);return api({error:'Сервис временно недоступен. Попробуйте ещё раз.'},503);}
}};
