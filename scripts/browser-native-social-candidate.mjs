// Diagnostic, not a deployment or an actual paid ad impression.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {buildNativeCandidate,nativePolicy} from './native-social-bar-candidate.mjs';
import {SOCIAL_SRC} from './isolated-social-bar.mjs';
const pages=JSON.parse(await readFile('src/config/pages.json','utf8'));
const dir='dist-native-social-candidate';buildNativeCandidate('dist',dir,pages);
const root=resolve(dir),routes=new Set(pages.map(p=>p.path));
let origin;
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{
 const pathname=decodeURIComponent(new URL(req.url,origin).pathname);
 // Seed a synthetic historical record on the original, unsandboxed origin.
 if(pathname==='/__legacy_probe'){res.writeHead(200,{'content-type':'text/html'}).end('<html><body>Legacy fixture</body></html>');return}
 let file=resolve(root,'.'+pathname);
 if(!file.startsWith(root+sep)&&file!==root){res.writeHead(403).end();return}
 if((await stat(file)).isDirectory())file=join(file,'index.html');
 const headers={'content-type':mime[extname(file)]||'application/octet-stream','access-control-allow-origin':'*'};
 if(routes.has(pathname))headers['content-security-policy']=nativePolicy(origin);
 res.writeHead(200,headers).end(await readFile(file));
 }catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block'});
const report={mode:'test-only',vendor:'synthetic script; no real ad request',routes:[],legacyRetained:false,releaseReady:false,limitations:['Opaque documents cannot use same-origin sessionStorage draft recovery.','Worker and asset compatibility need full regression.','Actual Adsterra support for an opaque top-level document is unconfirmed.']};
try{
 await context.route('**/*',r=>{if(r.request().url()===SOCIAL_SRC)return r.fulfill({contentType:'application/javascript',body:"window.__nativeProbe={top:self===top,opaque:window.origin==='null',blocked:[]};for(const f of [()=>localStorage.getItem('legacy'),()=>sessionStorage.length,()=>indexedDB.open('legacy')]){try{f();__nativeProbe.blocked.push(false)}catch{__nativeProbe.blocked.push(true)}}const node=document.createElement('div');node.id='native-social-fixture';node.textContent='Synthetic native Social Bar';node.style.cssText='position:fixed;bottom:0;right:0';document.body.append(node);"});return new URL(r.request().url()).origin===origin?r.continue():r.abort()});
 const old=await context.newPage();await old.goto(origin+'/__legacy_probe');
 await old.evaluate(async()=>{localStorage.setItem('legacy','fixture-not-user-data');await new Promise((r,j)=>{const q=indexedDB.open('legacy',1);q.onsuccess=()=>{q.result.close();r()};q.onerror=j})});
 for(const p of pages){
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   const response=await page.goto(origin+p.path);assert.equal(response.status(),200);
   await page.waitForFunction(()=>!!window.__nativeProbe,{},{timeout:10000});
   const probe=await page.evaluate(()=>window.__nativeProbe);
   assert.equal(probe.top,true);assert.equal(probe.opaque,true);assert.deepEqual(probe.blocked,[true,true,true]);
   assert.equal(await page.locator('#ff-social-bar').count(),0);
   await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'),{},{timeout:10000});
   assert.ok(await page.locator('h1').count());
   assert.deepEqual(errors,[]);
   report.routes.push({path:p.path,topLevelNative:true,legacyStorageBlocked:true,hydrated:true});
  }catch(e){report.routes.push({path:p.path,passed:false,error:String(e),errors})}
  finally{await page.close()}
 }
 report.legacyRetained=await old.evaluate(()=>localStorage.getItem('legacy')==='fixture-not-user-data');
 assert.equal(report.legacyRetained,true);
 report.hydrationPassed=report.routes.filter(r=>r.hydrated).length;
}finally{
 await browser.close();await new Promise(r=>server.close(r));
 await mkdir('native-social-evidence',{recursive:true});await writeFile('native-social-evidence/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
