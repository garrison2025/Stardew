// Read-only real production browser verification: compare same-type building art at the same tile scale.
import {chromium} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const identity=JSON.parse(await readFile('src/config/site-identity.json','utf8'));
const revision=process.argv[2];assert.match(revision??'',/^[0-9a-f]{40}$/);
await mkdir('live-mobile-evidence',{recursive:true});
const browser=await chromium.launch({headless:true});
const evidence=[];
try{
 for(const [origin,path,key] of [[identity.canonicalOrigin,'/','public'],[identity.isolatedWorkspaceOrigin,'/workspace/','private']]){
  const context=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1,serviceWorkers:'block'});
  try{
   const page=await context.newPage();const errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin+path,{waitUntil:'load'});
   assert.equal(await page.locator('meta[name="build-revision"]').getAttribute('content'),revision);
   await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
   const viewport=page.locator('.map-viewport'),canvas=viewport.locator('canvas[aria-label="Interactive original farm map"]');
   await canvas.waitFor();await page.locator('.matching-building-tools').waitFor();
   // Close workspace panels if open, then fit the full map.
   for(const name of ['Toggle object library','Toggle map settings']){
    const button=page.getByRole('button',{name,exact:true});
    if(await button.getAttribute('aria-expanded')==='true')await button.click();
   }
   await page.getByRole('button',{name:'Fit',exact:true}).click();
   async function settle(){await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}
   async function place(kind,w,h,x,y){
    const label='Place matching '+kind;
    await page.getByRole('button',{name:label,exact:true}).click();
    assert.equal(await viewport.getAttribute('data-active-brush'),'game-'+kind);
    assert.equal(Number(await viewport.getAttribute('data-brush-width')),w);
    assert.equal(Number(await viewport.getAttribute('data-brush-height')),h);
    const count=Number(await page.locator('[data-scene-count]').getAttribute('data-scene-count'));
    await canvas.scrollIntoViewIfNeeded();await settle();
    const box=await canvas.boundingBox(),scale=Number(await viewport.getAttribute('data-camera-scale'));
    const cx=Number(await viewport.getAttribute('data-camera-x')),cy=Number(await viewport.getAttribute('data-camera-y'));
    assert.ok(box&&scale>0);
    await page.mouse.click(box.x+cx+(x+.5)*16*scale,box.y+cy+(y+.5)*16*scale);
    await page.mouse.move(box.x-2,box.y-2);
    await page.locator('[data-scene-count="'+(count+1)+'"]').waitFor();
    await settle();
    return scale;
   }
   const scale=await place('farmhouse',9,5,20,32);
   await place('greenhouse',7,6,39,31);
   const comparison=await canvas.evaluate(c=>{
    const v=c.parentElement,s=Number(v.dataset.cameraScale),x=Number(v.dataset.cameraX),y=Number(v.dataset.cameraY),d=c.width/v.clientWidth,ctx=c.getContext('2d');
    const sample=(tx,ty)=>Array.from(ctx.getImageData(Math.floor((x+tx*16*s)*d),Math.floor((y+ty*16*s)*d),1,1).data).slice(0,3);
    return {farmhouse:[[sample(63.5,11),sample(24.5,31)],[sample(63.5,14.4),sample(24.5,34.4)]],greenhouse:[[sample(28.5,10.5),sample(42.5,31.5)],[sample(28.5,13),sample(42.5,34)]]};
   });
   for(const [name,pairs] of Object.entries(comparison))for(const [a,b] of pairs)assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=12),name+' starter/new sprite pixel mismatch: '+JSON.stringify(comparison));
   assert.deepEqual(errors,[]);
   await page.screenshot({path:'live-mobile-evidence/'+key+'-same-size-buildings.png'});
   const row={origin,path,revision,scale,farmhouse:[9,5],greenhouse:[7,6],sameSpritePixels:true,comparison};evidence.push(row);console.log(JSON.stringify(row));
  }finally{await context.close()}
 }
}finally{await browser.close();await writeFile('live-mobile-evidence/building-scale.json',JSON.stringify(evidence,null,2))}
