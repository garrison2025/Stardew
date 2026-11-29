import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('dist-commercial-candidate'),pages=JSON.parse(await readFile('src/config/pages.json','utf8'));
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+sep)){res.writeHead(403).end();return}if((await stat(p)).isDirectory())p=join(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'}).end(await readFile(p))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;const verified=[],examples=[],errors=[],remote=[],failed=[];
try{
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
 context.on('request',req=>{const u=new URL(req.url());if(['http:','https:'].includes(u.protocol)&&u.origin!==origin)remote.push(req.url())});
 await context.route('**/*',r=>{const u=new URL(r.request().url());return ['http:','https:'].includes(u.protocol)&&u.origin!==origin?r.abort():r.continue()});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push({url:page.url(),error:String(e)}));
 page.on('requestfailed',r=>{if(r.resourceType()==='script')failed.push({url:r.url(),error:r.failure()?.errorText})});
 async function open(path){const response=await page.goto(origin+path,{waitUntil:'load',timeout:30000});assert.equal(response?.status(),200,path);await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'),null,{timeout:25000});await page.waitForLoadState('networkidle',{timeout:20000});assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/)}
 for(const entry of pages){for(const prefix of ['', '/workspace']){const path=prefix+entry.path;await open(path);assert.equal(await page.locator('h1').textContent(),entry.h1);if(!prefix)assert.equal(await page.locator('input[type=file]').count(),0);verified.push(path)}}
 await open('/');await page.getByRole('heading',{name:'Farm designer',exact:true}).waitFor();await page.getByText(/Orchard valley · 64 × 42 tiles · Practice map/).waitFor();
 const landscape=page.getByLabel('Quick landscape',{exact:true});assert.equal(await landscape.locator('option[value^="local-starplan-"]').count(),0);
 await page.getByRole('button',{name:'Toggle map settings'}).click();
 const ids=await page.getByLabel('Layout example',{exact:true}).locator('option').evaluateAll(nodes=>nodes.map(e=>e.value));assert.equal(ids.length,16);
 for(const id of ids){await open('/?example='+encodeURIComponent(id));await page.getByText('Editable reference example opened',{exact:true}).waitFor();await page.locator('.map-title').getByText(/Practice map/).waitFor();examples.push(id)}
 await open('/farm-comparison/');await page.getByRole('table',{name:'Wiki farm estimate comparison',exact:true}).waitFor();assert.equal(await page.getByRole('table',{name:'Wiki farm estimate comparison',exact:true}).locator('tbody tr').count(),8);await page.getByLabel('Farm B',{exact:true}).selectOption('1');await page.getByRole('img',{name:'Riverland original practice landscape (not a game map)',exact:true}).waitFor();
 await open('/workspace/');const settings=page.getByRole('button',{name:'Toggle map settings'});if(await settings.getAttribute('aria-expanded')!=='true')await settings.click();
 await page.getByLabel('Private map width',{exact:true}).fill('8');await page.getByLabel('Private map height',{exact:true}).fill('8');await page.getByText('Import compact restriction reference (1 file)',{exact:true}).click();
 page.once('dialog',d=>d.accept());await page.getByLabel('Import restriction text',{exact:true}).setInputFiles({name:'synthetic-mask.txt',mimeType:'text/plain',buffer:Buffer.from('64a')});
 await page.getByText('Local terrain restriction reference imported.',{exact:false}).waitFor();
 assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log(JSON.stringify({routes:verified.length,examples:examples.length,comparison:true,syntheticLocalImport:true,remoteRequests:0,runtimeErrors:0}));
}finally{await writeFile(join(root,'candidate-browser-audit.json'),JSON.stringify({verified,examples,errors,remote,failed},null,2));await browser?.close();server.close()}
