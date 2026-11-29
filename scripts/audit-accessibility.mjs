import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('dist'),axePath=process.argv[2];
assert.ok(axePath,'Pass the pinned CI-only axe-core script path');
const pages=JSON.parse(await readFile('src/config/pages.json','utf8'));
const paths=[...pages.map(p=>p.path),...pages.map(p=>'/workspace'+p.path),'/about/','/contact/','/privacy/','/terms/','/licenses/'];
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{let file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=join(file,'index.html');res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,rows=[],failures=[];
await mkdir('accessibility-evidence',{recursive:true});
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());return ['http:','https:'].includes(u.protocol)&&u.origin!==origin?route.abort():route.continue()});
  try{
   const page=await context.newPage();
   for(const path of paths){
    try{
     const response=await page.goto(origin+path,{waitUntil:'load',timeout:30000});assert.equal(response?.status(),200);
     await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'),null,{timeout:20000});
     assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('main#main').count(),1);
     assert.equal(await page.locator('main#main').getAttribute('tabindex'),'-1');
     assert.equal(await page.locator('html').getAttribute('lang'),'en');
     assert.equal(await page.locator('a.skip-link[href="#main"]').count(),1);
     await page.keyboard.press('Tab');assert.equal(await page.locator('a.skip-link').evaluate(el=>document.activeElement===el),true,'Skip link must be first keyboard target');
     await page.keyboard.press('Enter');assert.equal(await page.locator('main#main').evaluate(el=>document.activeElement===el),true,'Skip link must focus main');
     await page.addScriptTag({path:axePath});
     const report=await page.evaluate(async()=>{const result=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return {version:result.testEngine.version,passes:result.passes.length,violations:result.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,helpUrl:v.helpUrl,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:result.incomplete.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}});
     rows.push({path,width,...report});console.log(JSON.stringify({path,width,violations:report.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length})),incomplete:report.incomplete.length}));
    }catch(e){failures.push({path,width,error:String(e)});console.error(path,width,String(e))}
   }
  }finally{await context.close()}
 }
}finally{
 await writeFile('accessibility-evidence/report.json',JSON.stringify({schema:1,scope:'Initial rendered states only; Chromium local build, WCAG 2.0/2.1 A/AA automated rules. Findings and incomplete checks require human review. Not certification.',rows,failures},null,2));await browser?.close();server.close();
}
assert.equal(rows.length,paths.length*2,'Every requested page and viewport must be scanned');assert.deepEqual(failures,[],'Structural keyboard / audit execution failures');
const violations=rows.reduce((n,r)=>n+r.violations.length,0);console.log(JSON.stringify({scanned:rows.length,ruleFindings:violations,disposition:violations?'Baseline findings need triage; no accessibility clearance.':'No automatic violations in tested states; not certification.'}));

assert.equal(violations,0,'Automated WCAG violations must be fixed; inspect accessibility-evidence/report.json');
