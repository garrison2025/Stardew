import {chromium,webkit,devices} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const config=async p=>JSON.parse(await readFile('src/config/'+p,'utf8'));
const identity=await config('site-identity.json'),pages=await config('pages.json'),publication=await config('free-publication.json'),release=await config('release.json');
const origin=identity.canonicalOrigin,expected=process.argv[2];
const auxiliary=await config('auxiliary-keyword-baseline.json');
assert.equal(auxiliary.rows.length,86);
assert.match(expected??'',/^[0-9a-f]{40}$/);
assert.equal(release.adsEnabled,false);
const indexed=new Set(release.status==='production-approved'?pages.map(p=>p.path):publication.enabled?publication.indexPaths:[]);
const result={origin,expectedRevision:expected,scope:'Deployed HTTPS; ephemeral browser contexts; desktop-hosted mobile emulation, not physical hardware.',devices:[],auxiliaryKeywords:[],performance:[]};
await mkdir('live-mobile-evidence',{recursive:true});
try{
 for(const [device,engine] of [['Pixel 7',chromium],['iPhone 13',webkit]]){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({...devices[device],acceptDownloads:true,serviceWorkers:'block'});
   await context.addInitScript(()=>{try{sessionStorage.setItem('ff-social-bar-dismissed','yes')}catch{}});
   const remote=[],errors=[],failed=[],badResponses=[];
   context.on('request',req=>{const u=new URL(req.url());if(['http:','https:','ws:','wss:'].includes(u.protocol)&&u.origin!==origin)remote.push(req.url())});
   await context.route('**/*',route=>{const u=new URL(route.request().url());return ['http:','https:'].includes(u.protocol)&&u.origin!==origin?route.abort():route.continue()});
   const page=await context.newPage();
   page.on('pageerror',e=>{const record={path:new URL(page.url()).pathname,error:String(e),stack:e.stack||''};errors.push(record);console.error(JSON.stringify({device,pageError:record}))});
   page.on('requestfailed',r=>{if(r.resourceType()==='script'){const record={path:new URL(page.url()).pathname,url:r.url(),error:r.failure()?.errorText};failed.push(record);console.error(JSON.stringify({device,failedScript:record}))}});
   page.on('response',r=>{if(r.request().resourceType()==='script'&&r.status()>=400){const record={path:new URL(page.url()).pathname,url:r.url(),status:r.status()};badResponses.push(record);console.error(JSON.stringify({device,badScriptResponse:record}))}});
   const verified=[];
   // Drain lazy modules and rendering work before leaving each page. Do not ignore rejected imports.
   async function settle(){await page.waitForLoadState('networkidle',{timeout:20000});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
   function assertClean(path){assert.deepEqual(remote,[],device+' '+path+' unexpected cross-origin requests');assert.deepEqual(errors,[],device+' '+path+' runtime errors');assert.deepEqual(failed,[],device+' '+path+' failed scripts');assert.deepEqual(badResponses,[],device+' '+path+' bad script response');}
   async function open(path,entry,isPrivate){
    const response=await page.goto(origin+path,{waitUntil:'load',timeout:30000});
    assert.equal(response?.status(),200,device+' '+path);assert.equal(new URL(page.url()).origin,origin);
    assert.equal(await page.locator('meta[name="build-revision"]').getAttribute('content'),expected,path+' revision mismatch');
    await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'),{},{timeout:20000});
    assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('h1').textContent(),entry.h1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),device+' '+path+' overflow');
    const robots=await page.locator('meta[name="robots"]').getAttribute('content');
    const shouldIndex=!isPrivate&&indexed.has(entry.path);
    if(shouldIndex){assert.equal(robots,'index,follow');assert.doesNotMatch(response.headers()['x-robots-tag']||'',/noindex/i)}
    else assert.match(robots,/noindex/i);
    if(!isPrivate)assert.equal(await page.locator('input[type=file]').count(),0,path+' unexpected private input');
    else{
     await page.getByRole('heading',{name:'Local data controls',exact:true}).waitFor();
     await page.waitForFunction(()=>![...document.querySelectorAll('[role=status]')].some(el=>['Loading local farm controls…','Loading farm profiles…','Loading local backup controls…','Choose main save file — loading local save tools…'].includes(el.textContent)));
     if(entry.slug==='tracker')await page.getByLabel('Choose main save file',{exact:true}).waitFor();
    }
    await settle();
    if(isPrivate){
     const leaks=await page.evaluate(paths=>[...document.querySelectorAll('main a[href],header a[href]')].filter(a=>{const u=new URL(a.href,location.href);return u.origin===location.origin&&paths.includes(u.pathname)&&!a.textContent.includes('Back to public tool')}).map(a=>({text:a.textContent.trim(),href:a.getAttribute('href')})),pages.map(p=>p.path));
     assert.deepEqual(leaks,[],device+' '+path+' private tool links escape workspace');
    }
    assertClean(path);verified.push(path);
    if(!isPrivate){
     const metrics=await page.evaluate(()=>{
      const nav=performance.getEntriesByType('navigation')[0];
      return {domContentLoadedMs:Math.round(nav?.domContentLoadedEventEnd??0),loadMs:Math.round(nav?.loadEventEnd??0),transferBytes:[nav,...performance.getEntriesByType('resource')].filter(Boolean).reduce((s,e)=>s+(e.transferSize||0),0)};
     });
     result.performance.push({device,path,...metrics});
     if(device==='Pixel 7'){
      const text=await page.evaluate(()=>[document.title,document.querySelector('meta[name="description"]')?.content,document.querySelector('main')?.innerText??document.body.innerText].join(' ').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim());
      for(const row of auxiliary.rows.filter(r=>r.path===path)){
       const phrase=row.keyword.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
       result.auxiliaryKeywords.push({...row,exactVisiblePhrase:(' '+text+' ').includes(' '+phrase+' ')});
      }
     }
    }
   }
   for(const entry of pages){await open(entry.path,entry,false);await open('/workspace'+entry.path,entry,true)}
   await page.goto(origin+'/?landscape=orchard');await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
   await page.getByRole('heading',{name:'Farm designer',exact:true}).waitFor();
   await page.getByRole('button',{name:'Show minimap',exact:true}).waitFor();
   assert.equal(await page.locator('.environment-layer canvas').getAttribute('data-motion'),'static');
   const normalHeight=await page.locator('.map-viewport').evaluate(c=>c.clientHeight);
   await page.getByRole('button',{name:'Focus',exact:true}).tap();
   await page.locator('.map-focus').waitFor();
   await page.screenshot({path:'live-mobile-evidence/'+device.replaceAll(' ','-')+'-focus.png'});
   await page.waitForFunction(h=>document.querySelector('.map-viewport').clientHeight>h,normalHeight);
   const focusHeight=await page.locator('.map-viewport').evaluate(c=>c.clientHeight);console.log(JSON.stringify({device,normalHeight,focusHeight}));
   await page.getByRole('button',{name:'Exit focus',exact:true}).tap();
   await page.getByRole('button',{name:'Toggle object library'}).tap();
   await page.getByLabel('Search objects').fill('Seedling');
   await page.getByRole('button',{name:'Place Seedling',exact:true}).tap();
   await page.getByRole('button',{name:'Fit',exact:true}).tap();
   const viewport=page.locator('.map-viewport'),counter=page.locator('[data-scene-count]');
   const initial=Number(await counter.getAttribute('data-scene-count'));await viewport.scrollIntoViewIfNeeded();
   const rect=await viewport.boundingBox(),scale=Number(await viewport.getAttribute('data-camera-scale'));assert.ok(rect);
   await page.touchscreen.tap(rect.x+Number(await viewport.getAttribute('data-camera-x'))+10.5*16*scale,rect.y+Number(await viewport.getAttribute('data-camera-y'))+19.5*16*scale);
   await page.locator('[data-scene-count="'+(initial+1)+'"]').waitFor();
   await page.getByRole('button',{name:'Undo',exact:true}).tap();await page.locator('[data-scene-count="'+initial+'"]').waitFor();
   const before=Number(await viewport.getAttribute('data-camera-scale'));
   await page.getByRole('button',{name:'Zoom in map',exact:true}).tap();
   await page.waitForFunction(old=>Number(document.querySelector('.map-viewport').dataset.cameraScale)>old,before);
   await settle();assertClean('planner interactions');
   await page.screenshot({path:'live-mobile-evidence/'+device.replaceAll(' ','-')+'-planner.png'});
   await page.goto(origin+'/workspace/tracker/');await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
   await page.getByLabel('Choose main save file',{exact:true}).waitFor();
   await page.getByLabel('Choose main save file',{exact:true}).setInputFiles({name:'synthetic-mobile.xml',mimeType:'text/xml',buffer:Buffer.from('<SaveGame><gameVersion>1.6.15</gameVersion><currentSeason>spring</currentSeason><player/></SaveGame>')});
   await page.getByText('1.6.15',{exact:true}).first().waitFor();
   await settle();assertClean('tracker import');
   result.devices.push({device,routes:verified.length,paths:verified,touchPlacement:true,undo:true,zoom:true,normalHeight,focusHeight,syntheticLocalImport:true,remoteRequests:remote.length,runtimeErrors:errors.length});
   console.log(JSON.stringify(result.devices.at(-1)));await context.close();
  }finally{await browser.close()}
 }
}finally{await writeFile('live-mobile-evidence/report.json',JSON.stringify(result,null,2))}
