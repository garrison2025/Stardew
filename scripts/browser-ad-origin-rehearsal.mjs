import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,join,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
import worker,{APEX,TOOLS} from './ad-origin-rehearsal-worker.mjs';
const root=resolve('dist-ad-origin-rehearsal'),origins={},servers=[];
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const assets={fetch:async request=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(request.url).pathname));if(p!==root&&!p.startsWith(root+sep))return new Response('Forbidden',{status:403});if((await stat(p)).isDirectory())p=join(p,'index.html');if(p.endsWith('/_worker.js'))return new Response('Not found',{status:404});return new Response(await readFile(p),{headers:{'Content-Type':mime[extname(p)]||'application/octet-stream'}})}catch{return new Response('Not found',{status:404})}}};
let browser;try{
 for(const host of [APEX,TOOLS]){const server=createServer(async(req,res)=>{try{const r=await worker.fetch(new Request('https://'+host+req.url,{method:req.method}),{ASSETS:assets});const h=Object.fromEntries(r.headers);if(h.location){const u=new URL(h.location);h.location=origins[u.hostname]+u.pathname+u.search}res.writeHead(r.status,h).end(Buffer.from(await r.arrayBuffer()))}catch(e){res.writeHead(500).end(String(e))}});await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);origins[host]='http://127.0.0.1:'+server.address().port}
 browser=await chromium.launch({headless:true});const context=await browser.newContext({serviceWorkers:'block'}),old=await context.newPage();
 await old.goto(origins[APEX]+'/workspace/cooking/');await old.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
 await old.getByLabel('Progress Fried Egg',{exact:true}).selectOption('done');await old.getByRole('button',{name:'Save collection',exact:true}).click();await old.getByText('Collection saved locally',{exact:true}).waitFor();
 const oldDbs=await old.evaluate(async()=>await indexedDB.databases());assert.ok(oldDbs.length>0);
 const pub=await context.newPage();await pub.goto(origins[TOOLS]+'/cooking/');await pub.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
 assert.equal(await pub.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'missing');assert.equal(await pub.getByRole('button',{name:'Save collection',exact:true}).count(),0);assert.equal(await pub.locator('input[type=file]').count(),0);assert.deepEqual(await pub.evaluate(async()=>await indexedDB.databases()),[]);
 assert.equal(await pub.evaluate(async url=>{try{await fetch(url);return false}catch{return true}},origins[APEX]+'/workspace/cooking/'),true);
 await pub.goto(origins[TOOLS]+'/workspace/cooking/');assert.equal(pub.url(),origins[APEX]+'/workspace/cooking/');await pub.getByText('Collection restored',{exact:true}).waitFor();assert.equal(await pub.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'done');
 const check={oldApexDataRetained:true,freshPublicOriginEmpty:true,privateRouteRedirected:true,crossOriginReadBlocked:true,ads:false,scope:'Local Chromium two-origin rehearsal; not deployed, no actual provider script.'};
 console.log(JSON.stringify(check));await writeFile(join(root,'ad-origin-audit.json'),JSON.stringify(check,null,2));
}finally{await browser?.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))))}
