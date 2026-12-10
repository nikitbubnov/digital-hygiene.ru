import { createServer } from 'node:http';
import worker from '../dist/server/index.js';
import { openDatabase } from './database.mjs';

process.umask(0o077);
const origin=new URL(process.env.PUBLIC_ORIGIN||'http://localhost:3000').origin;
if(!origin.startsWith('https://')&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
  throw new Error('PUBLIC_ORIGIN must use HTTPS except on localhost.');
const db=openDatabase(process.env.DB_FILE||'data/site.sqlite');
const env={DB:db,CHECKOUT_URL:process.env.CHECKOUT_URL,ADMIN_TOKEN:process.env.ADMIN_TOKEN,PREVIEW_OPEN:'0'};
const listener=createServer({requestTimeout:30000,headersTimeout:15000},async(req,res)=>{
  try{
    if(!req.url?.startsWith('/')||req.url.startsWith('//')){res.writeHead(400).end();return;}
    const url=new URL(req.url,origin);
    if(url.origin!==origin){res.writeHead(400).end();return;}
    const headers=new Headers();
    for(const [key,value] of Object.entries(req.headers))
      if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(', '):value);
    const peer=req.socket.remoteAddress||'unknown';
    const proxyAddress=headers.get('X-DH-Client-IP');
    headers.set('CF-Connecting-IP',process.env.TRUST_PROXY==='1'&&proxyAddress?proxyAddress:peer);
    const method=req.method||'GET';
    const max=url.pathname==='/api/progress'?65536:4096;
    let size=0;
    const chunks=[];
    if(method!=='GET'&&method!=='HEAD'){
      if(Number(headers.get('content-length'))>max){res.writeHead(413).end();return;}
      for await(const chunk of req){
        size+=chunk.length;
        if(size>max){res.writeHead(413).end();return;}
        chunks.push(chunk);
      }
    }
    headers.delete('transfer-encoding');
    if(size)headers.set('content-length',String(size));else headers.delete('content-length');
    const result=await worker.fetch(new Request(url,{method,headers,...(size?{body:Buffer.concat(chunks)}:{})}),env);
    const reply=Object.fromEntries([...result.headers].filter(([key])=>key!=='set-cookie'));
    const cookies=result.headers.getSetCookie();
    if(cookies.length)reply['set-cookie']=cookies;
    res.writeHead(result.status,reply).end(Buffer.from(await result.arrayBuffer()));
  }catch{
    if(!res.headersSent)res.writeHead(500,{'Cache-Control':'no-store'});
    res.end();
  }
});
listener.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('Digital Hygiene ready'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>listener.close(()=>db.close()));
