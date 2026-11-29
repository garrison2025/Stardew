import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
import worker from './workspace-isolation-worker.mjs';

const root=resolve('dist-isolation-rehearsal');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain'};
const hosts=['stardewvalleyfarmplanner.com','workspace.stardewvalleyfarmplanner.com'];
const origins={};let activated=false;
const assets={fetch:async request=>{
 try{
  let path=resolve(root,'.'+decodeURIComponent(new URL(request.url).pathname));
  if(path!==root&&!path.startsWith(root+sep))return new Response('Forbidden',{status:403});
  if((await stat(path)).isDirectory())path=join(path,'index.html');
  if(path.endsWith('/_worker.js'))return new Response('Not found',{status:404});
  return new Response(await readFile(path),{headers:{'Content-Type':types[extname(path)]||'application/octet-stream'}});
 }catch{return new Response('Not found',{status:404})}
}};
const servers=[];
for(const host of hosts){
 const server=createServer(async(req,res)=>{
  try{
   const request=new Request('https://'+host+req.url,{method:req.method});
   const response=activated?await worker.fetch(request,{ASSETS:assets}):await assets.fetch(request);
   const headers=Object.fromEntries(response.headers);
   if(headers.location){const target=new URL(headers.location);headers.location=origins[target.hostname]+target.pathname+target.search+target.hash;}
   res.writeHead(response.status,headers).end(Buffer.from(await response.arrayBuffer()));
  }catch(error){res.writeHead(500).end(String(error))}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);origins[host]='http://127.0.0.1:'+server.address().port;
}
const [apex,workspace]=hosts.map(h=>origins[h]);const result={};
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({acceptDownloads:true});
 const source=await context.newPage();
 await source.goto(apex+'/workspace/cooking/');await source.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
 await source.getByLabel('Progress Fried Egg',{exact:true}).selectOption('done');
 await source.getByRole('button',{name:'Save collection',exact:true}).click();
 await source.getByText('Collection saved locally',{exact:true}).waitFor();
 await source.goto(apex+'/workspace/tracker/');await source.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
 const downloading=source.waitForEvent('download');await source.getByRole('button',{name:'Export saved projects',exact:true}).click();
 const backup=await (await downloading).path();const old=JSON.parse(await readFile(backup,'utf8'));
 assert.deepEqual(old.records['collection-v1:cooking'].done,['Fried Egg']);
 const archiveDownload=source.waitForEvent('download');await source.getByRole('button',{name:'Export all farm profiles',exact:true}).click();
 const archivePath=await (await archiveDownload).path();const archive=JSON.parse(await readFile(archivePath,'utf8'));assert.equal(archive.format,'field-farm-profile-archive');assert.deepEqual(archive.profiles[0].backup.records['collection-v1:cooking'].done,['Fried Egg']);
 activated=true;
 const target=await context.newPage();
 const response=await target.goto(apex+'/workspace/tracker/?migration=1');
 assert.equal(target.url(),workspace+'/workspace/tracker/?migration=1');
 assert.equal(response.headers()['cache-control'],'private, no-store');
 assert.equal(response.headers()['x-robots-tag'],'noindex, nofollow');
 assert.equal(response.headers()['cross-origin-opener-policy'],'same-origin');
 result.redirectAndHeaders=true;
 await target.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
 await target.locator('[data-tool-finder-open]').click();
 await target.locator('#tool-finder[open]').waitFor();await target.keyboard.press('Escape');result.workspaceToolFinder=true;
 await target.getByLabel('Restore workspace backup',{exact:true}).setInputFiles(archivePath);
 await target.getByText('Farm archive validated. Select a source profile; nothing has been changed.',{exact:true}).waitFor();
 await target.getByLabel('Choose source farm',{exact:true}).selectOption('default');result.profileArchiveValidated=true;
 target.once('dialog',d=>d.accept());
 await Promise.all([target.waitForEvent('load'),target.getByRole('button',{name:'Replace with validated backup',exact:true}).click()]);
 await target.goto(workspace+'/workspace/cooking/');
 await target.getByText('Collection restored',{exact:true}).waitFor();
 assert.equal(await target.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'done');
 const dbs=await target.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name));assert.ok(dbs.length>0);result.backupRestored=true;
 const publicPage=await context.newPage();await publicPage.goto(apex+'/cooking/');
 await publicPage.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
 assert.equal(await publicPage.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'missing');
 assert.equal(await publicPage.getByRole('button',{name:'Save collection',exact:true}).count(),0);
 // Critical: an existing apex database is NOT erased by a redirect.
 const originalDbs=await publicPage.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name));
 assert.ok(originalDbs.length>0);result.oldApexDataRetained=true;
 // Distinct origins cannot share storage, even when names match.
 const clean=await browser.newContext();const fresh=await clean.newPage();await fresh.goto(apex+'/cooking/');
 assert.deepEqual(await fresh.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name)),[]);
 assert.equal(await publicPage.evaluate(async url=>{try{await fetch(url);return false}catch{return true}},workspace+'/workspace/cooking/'),true);
 const frame=await clean.newPage();await frame.setContent('<iframe src="'+workspace+'/workspace/cooking/"></iframe>');await frame.waitForTimeout(500);
 assert.ok(!frame.frames().some(f=>f.url().startsWith(workspace+'/workspace/')));result.crossOriginReadAndFrameBlocked=true;
 await target.goto(workspace+'/cooking/');assert.equal(target.url(),apex+'/cooking/');result.publicRedirect=true;
 await clean.close();await context.close();
 result.scope='Local Chromium and actual staged worker/build; no production Cloudflare or actual user data. Old apex storage still exists, so ads remain prohibited.';
 console.log(JSON.stringify(result,null,2));
 await mkdir('test-artifacts',{recursive:true});await writeFile('test-artifacts/workspace-isolation-rehearsal.json',JSON.stringify(result,null,2));
}finally{await browser.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))))}
