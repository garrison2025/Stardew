import {chromium} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {SOCIAL_SRC,SOCIAL_SANDBOX,SOCIAL_PATH} from './isolated-social-bar.mjs';
const id=JSON.parse(await readFile('src/config/site-identity.json','utf8')),revision=process.argv[2];
const apex=id.canonicalOrigin,privateOrigin=id.isolatedWorkspaceOrigin;assert.notEqual(apex,privateOrigin);
const browser=await chromium.launch({headless:true});const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block'});
const remote=[],errors=[];context.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&![apex,privateOrigin].includes(u.origin)&&r.url()!==SOCIAL_SRC)remote.push(r.url())});
await context.route('**/*',r=>{const u=new URL(r.request().url());return ['http:','https:'].includes(u.protocol)&&![apex,privateOrigin].includes(u.origin)?r.abort():r.continue()});
// Install the synthetic vendor script before any public navigation.
if(id.isolatedSocialBar===true){
 await context.addInitScript(()=>{window.__socialProbe=null;window.addEventListener('message',e=>{if(e.origin==='null'&&e.data?.socialProbe)window.__socialProbe=e.data.socialProbe})});
 await context.route(SOCIAL_SRC,r=>r.fulfill({contentType:'application/javascript',body:"let blocked=[];for(const f of [()=>parent.document,()=>localStorage.length,()=>indexedDB.open('probe')]){try{f();blocked.push(false)}catch{blocked.push(true)}}parent.postMessage({socialProbe:blocked},'*');window.addEventListener('message',e=>{if(e.data==='show-fixture'){const ad=document.createElement('button');ad.textContent='Synthetic test creative';ad.style.cssText='position:fixed;bottom:0;right:0;width:160px;height:40px';document.body.append(ad)}if(e.data==='hide-fixture')document.querySelector('button')?.remove()});"}));
}
async function open(page,origin,path){const r=await page.goto(origin+path,{waitUntil:'load'});assert.equal(r.status(),200);assert.equal(new URL(page.url()).origin,origin);assert.equal(await page.locator('meta[name="build-revision"]').getAttribute('content'),revision);assert.match(r.headers()['content-security-policy'],/script-src 'self'/);await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));await page.waitForLoadState('networkidle');return r}
try{
 const source=await context.newPage();source.on('pageerror',e=>errors.push(String(e)));
 await open(source,apex,'/workspace/');await source.getByLabel('Quick season',{exact:true}).selectOption('summer');await source.getByRole('button',{name:'Save scene locally',exact:true}).click();await source.getByText('Scene saved on this device',{exact:true}).waitFor();
 await open(source,apex,'/workspace/cooking/');await source.getByLabel('Progress Fried Egg',{exact:true}).selectOption('done');await source.getByRole('button',{name:'Save collection',exact:true}).click();await source.getByText('Collection saved locally',{exact:true}).waitFor();
 await open(source,apex,'/workspace/tracker/');const panel=source.locator('summary').filter({hasText:'Check this browser before moving'});await panel.click();await source.getByRole('button',{name:'Check local storage'}).click();await source.getByText('Existing browser storage detected.',{exact:false}).waitFor();
 const download=source.waitForEvent('download');await source.getByRole('button',{name:'Export all farm profiles',exact:true}).click();const backup=await (await download).path();
 const publicPage=await context.newPage();publicPage.on('pageerror',e=>errors.push(String(e)));await open(publicPage,apex,'/tracker/');assert.equal(await publicPage.getByRole('link',{name:'Open private save workspace',exact:true}).getAttribute('href'),privateOrigin+'/workspace/tracker/');
 const target=await context.newPage();target.on('pageerror',e=>errors.push(String(e)));const r=await open(target,privateOrigin,'/workspace/cooking/');assert.match(r.headers()['x-robots-tag'],/noindex/);assert.equal(await target.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'missing');
 await open(target,privateOrigin,'/workspace/tracker/');await target.getByLabel('Restore workspace backup',{exact:true}).setInputFiles(backup);await target.getByText('Farm archive validated. Select a source profile; nothing has been changed.',{exact:true}).waitFor();await target.getByLabel('Choose source farm',{exact:true}).selectOption('default');target.once('dialog',d=>d.accept());await Promise.all([target.waitForEvent('load'),target.getByRole('button',{name:'Replace with validated backup',exact:true}).click()]);await open(target,privateOrigin,'/workspace/cooking/');await target.getByText('Collection restored',{exact:true}).waitFor();assert.equal(await target.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'done');
 await open(target,privateOrigin,'/workspace/tracker/');await target.getByLabel('Restore workspace backup',{exact:true}).setInputFiles(backup);await target.getByText('Farm archive validated. Select a source profile; nothing has been changed.',{exact:true}).waitFor();await target.getByLabel('Choose source farm',{exact:true}).selectOption('default');await target.getByRole('button',{name:'Compare backup with current farm',exact:true}).click();await target.getByText('Verified: all saved records match this backup in Default farm.',{exact:false}).waitFor();await target.getByRole('button',{name:'Compare all farm profiles with archive',exact:true}).click();await target.getByText('Verified: all farm profiles match this archive.',{exact:false}).waitFor();
 await open(target,privateOrigin,'/workspace/');await target.getByText('Local scene restored',{exact:true}).waitFor();assert.equal(await target.getByLabel('Quick season',{exact:true}).inputValue(),'summer');
 assert.equal(await publicPage.evaluate(async url=>{try{await fetch(url);return false}catch{return true}},privateOrigin+'/workspace/cooking/'),true);
 await open(source,apex,'/workspace/cooking/');await source.getByText('Collection restored',{exact:true}).waitFor();assert.equal(await source.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'done');assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
 // Intercept the exact vendor request; no real impression or click is generated.
 let socialSandboxVerified=false;
 if(id.isolatedSocialBar===true){
  assert.equal(await source.locator('#ff-social-bar').count(),0);
  assert.equal(await target.locator('#ff-social-bar').count(),0);
  const ad=publicPage.locator('#ff-social-bar iframe');
  assert.equal(await ad.getAttribute('sandbox'),SOCIAL_SANDBOX);assert.equal(await ad.getAttribute('src'),SOCIAL_PATH);
  await publicPage.waitForFunction(()=>window.__socialProbe!==null);
  assert.deepEqual(await publicPage.evaluate(()=>window.__socialProbe),[true,true,true]);
  const root=publicPage.locator('#ff-social-bar');
  assert.equal(await root.evaluate(el=>getComputedStyle(el).opacity),'0');
  assert.equal(await root.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  await ad.evaluate(el=>el.contentWindow.postMessage('show-fixture','*'));
  await publicPage.waitForFunction(()=>getComputedStyle(document.querySelector('#ff-social-bar')).opacity==='1');
  await ad.evaluate(el=>el.contentWindow.postMessage('hide-fixture','*'));
  await publicPage.waitForFunction(()=>getComputedStyle(document.querySelector('#ff-social-bar')).opacity==='0');
  await ad.evaluate(el=>el.contentWindow.postMessage('show-fixture','*'));
  await publicPage.getByRole('button',{name:'Close advertisement',exact:true}).click();
  assert.equal(await publicPage.locator('#ff-social-bar iframe').count(),0);
  socialSandboxVerified=true;
 }
 const result={socialSandboxVerified,emptyAdOverlaySuppressed:socialSandboxVerified,revision,privateOrigin,distinctOrigin:true,archiveRestored:true,backupContentsMatch:true,allProfileArchiveMatch:true,sceneLibraryRestored:true,originalRetained:true,crossOriginFetchBlocked:true,advertisingInWorkspace:false,scope:'Real deployed HTTPS; synthetic save and advertising-script probe only; actual ad delivery not verified.'};
 await mkdir('live-mobile-evidence',{recursive:true});await writeFile('live-mobile-evidence/isolated-workspace.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close()}
