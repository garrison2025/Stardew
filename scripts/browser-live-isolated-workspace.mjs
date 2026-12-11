import {chromium} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {SOCIAL_SRC} from './isolated-social-bar.mjs';
const id=JSON.parse(await readFile('src/config/site-identity.json','utf8')),revision=process.argv[2];
const apex=id.canonicalOrigin,privateOrigin=id.isolatedWorkspaceOrigin;assert.notEqual(apex,privateOrigin);
const browser=await chromium.launch({headless:true});const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block'});
const remote=[],errors=[];context.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&![apex,privateOrigin].includes(u.origin)&&r.url()!==SOCIAL_SRC)remote.push(r.url())});
await context.route('**/*',r=>{const u=new URL(r.request().url());return ['http:','https:'].includes(u.protocol)&&![apex,privateOrigin].includes(u.origin)?r.abort():r.continue()});
// Synthetic vendor probe, no advertising impression.
if(id.nativeSocialBar===true)await context.route(SOCIAL_SRC,r=>r.fulfill({contentType:'application/javascript',body:"window.__nativeSocialProbe=self===top;"}));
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
 // Independently inspect the actual CORS response, without reading or transmitting saved data.
 const corsUrl=privateOrigin+'/workspace/cooking/';
 const corsResponse=await context.request.get(corsUrl,{headers:{Origin:apex,'Cache-Control':'no-cache'},maxRedirects:0});
 const corsHeaders=corsResponse.headers();
 console.log(JSON.stringify({workspaceCors:{status:corsResponse.status(),origin:privateOrigin,allowOrigin:corsHeaders['access-control-allow-origin']??null,allowCredentials:corsHeaders['access-control-allow-credentials']??null}}));
 await mkdir('live-mobile-evidence',{recursive:true});
 await writeFile('live-mobile-evidence/workspace-cors.json',JSON.stringify({status:corsResponse.status(),origin:privateOrigin,allowOrigin:corsHeaders['access-control-allow-origin']??null,allowCredentials:corsHeaders['access-control-allow-credentials']??null,revision},null,2));
 assert.equal(corsResponse.status(),200,'Private workspace must be reachable');
 assert.ok(corsHeaders['access-control-allow-origin']===undefined||corsHeaders['access-control-allow-origin']===privateOrigin,'Private static workspace must not permit cross-origin reads');
 assert.notEqual(corsHeaders['access-control-allow-credentials'],'true','Workspace must not allow credentialed CORS');
 assert.equal(await publicPage.evaluate(async url=>{try{await fetch(url);return false}catch{return true}},corsUrl),true,'Browser must reject cross-origin workspace read');
 await open(source,apex,'/workspace/cooking/');await source.getByText('Collection restored',{exact:true}).waitFor();assert.equal(await source.getByLabel('Progress Fried Egg',{exact:true}).inputValue(),'done');assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
 let nativeSocialVerified=false;
 if(id.nativeSocialBar===true){
  assert.equal(await source.locator('[data-ff-native-ad]').count(),0);
  assert.equal(await target.locator('[data-ff-native-ad]').count(),0);
  assert.equal(await publicPage.locator('[data-ff-native-ad]').count(),0,'legacy records must prevent advertising');
  const clean=await browser.newContext({serviceWorkers:'block'});
  try{
   await clean.route('**/*',r=>r.request().url()===SOCIAL_SRC?r.fulfill({contentType:'application/javascript',body:"window.__nativeSocialProbe=self===top;"}):[apex,privateOrigin].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
   const page=await clean.newPage();await open(page,apex,'/tracker/');
   await page.waitForFunction(()=>window.__nativeSocialProbe===true);
   assert.equal(await page.locator('[data-ff-native-ad]').getAttribute('src'),SOCIAL_SRC);
   assert.equal(await page.locator('#ff-social-bar').count(),0);
   await page.goto(privateOrigin+'/tracker/');assert.equal(await page.locator('[data-ff-native-ad]').count(),0);
  }finally{await clean.close()}
  nativeSocialVerified=true;
 }
 const result={nativeSocialVerified,legacyStorageGateVerified:nativeSocialVerified,revision,privateOrigin,distinctOrigin:true,archiveRestored:true,backupContentsMatch:true,allProfileArchiveMatch:true,sceneLibraryRestored:true,originalRetained:true,crossOriginFetchBlocked:true,advertisingInWorkspace:false,scope:'Real deployed HTTPS; synthetic vendor script only; no actual ad delivery; same-origin concurrent legacy writes remain a limitation.'};
 await mkdir('live-mobile-evidence',{recursive:true});await writeFile('live-mobile-evidence/isolated-workspace.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close()}
