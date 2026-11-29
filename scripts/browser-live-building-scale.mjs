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
 for(const [origin,path,key] of [[identity.canonicalOrigin,'/','public'],[identity.canonicalOrigin,'/workspace/','apex-workspace'],[identity.isolatedWorkspaceOrigin,'/workspace/','private']]){
  const context=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1,acceptDownloads:true,serviceWorkers:'block'});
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
   // Retain evidence even when the verification fails. Fit zoom is fractional:
   // corresponding single screen pixels can legitimately sample adjacent native texels.
   await page.screenshot({path:'live-mobile-evidence/'+key+'-same-size-buildings.png'});
   await page.locator('.map-project-menu summary').click();
   const download=page.waitForEvent('download');
   await page.getByRole('button',{name:'Export PNG',exact:true}).click();
   const file=await download;
   const bytes=await readFile(await file.path());
   assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   await writeFile('live-mobile-evidence/'+key+'-native-farm.png',bytes);
   await settle();
   const comparison=await canvas.evaluate(async(c,url)=>{
    const image=new Image();image.src=url;await image.decode();
    const native=document.createElement('canvas');native.width=image.width;native.height=image.height;
    const n=native.getContext('2d');n.drawImage(image,0,0);
    const v=c.parentElement,s=Number(v.dataset.cameraScale),cx=Number(v.dataset.cameraX),cy=Number(v.dataset.cameraY),d=Math.min(window.devicePixelRatio||1,2),ctx=c.getContext('2d');
    const pixels=n.getImageData(0,0,native.width,native.height).data;
    const nativePixel=(x,y)=>{const i=(y*native.width+x)*4;return [pixels[i],pixels[i+1],pixels[i+2]]};
    const equal=(a,b,t=0)=>a.every((v,i)=>Math.abs(v-b[i])<=t);
    const screen=(x,y)=>Array.from(ctx.getImageData(Math.floor((cx+(x+.5)*s)*d),Math.floor((cy+(y+.5)*s)*d),1,1).data).slice(0,3);
    const result={};
    for(const [name,ax,ay,bx,by,w,h] of [['farmhouse',59,10,20,30,9,7],['greenhouse',25,9,39,30,7,7]]){
      const aX=ax*16,aY=ay*16,bX=bx*16,bY=by*16,W=w*16,H=h*16;
      let nativeCompared=0,nativeMismatch=0,screenCompared=0,screenMismatch=0;
      // Compare the entire solid interior (including roof and facade) at native
      // resolution. Transparent margins and shadows blend with different terrain.
      for(let y=Math.ceil(H*.39);y<Math.floor(H*.82);y++)for(let x=Math.ceil(W*.22);x<Math.floor(W*.78);x++){
        const a=nativePixel(aX+x,aY+y),b=nativePixel(bX+x,bY+y);
        nativeCompared++;if(!equal(a,b))nativeMismatch++;
        // At fractional zoom only compare texels whose surrounding native patch
        // is constant: a one-pixel sampling shift cannot alter this color.
        if(x%3||y%3)continue;
        let stable=true;
        for(let dy=-2;dy<=2&&stable;dy++)for(let dx=-2;dx<=2;dx++)if(!equal(a,nativePixel(aX+x+dx,aY+y+dy))||!equal(a,nativePixel(bX+x+dx,bY+y+dy))){stable=false;break}
        if(!stable)continue;
        screenCompared++;
        if(!equal(a,screen(aX+x,aY+y),12)||!equal(a,screen(bX+x,bY+y),12))screenMismatch++;
      }
      result[name]={nativeCompared,nativeMismatch,screenCompared,screenMismatch};
    }
    return {width:native.width,height:native.height,buildings:result};
   },'data:image/png;base64,'+bytes.toString('base64'));
   assert.ok(comparison.width>=68*16&&comparison.height>=38*16);assert.equal(comparison.width%16,0);assert.equal(comparison.height%16,0);
   for(const [name,row] of Object.entries(comparison.buildings)){
     assert.ok(row.nativeCompared>2000,name+' insufficient native coverage');
     assert.equal(row.nativeMismatch,0,name+' native sprite mismatch: '+JSON.stringify(comparison));
     assert.ok(row.screenCompared>=20,name+' insufficient stable screen samples');
     assert.equal(row.screenMismatch,0,name+' visible sprite mismatch: '+JSON.stringify(comparison));
   }
   // Verify the public share link in a fresh tab, not just generation.
   if(key==='public'){
     await page.locator('.map-project-menu summary').click();
     await page.getByRole('button',{name:'Share layout',exact:true}).click();
     await page.getByRole('button',{name:'Generate layout code',exact:true}).click();
     const link=await page.getByLabel('Public share link',{exact:true}).inputValue();
     assert.equal(new URL(link).origin,identity.canonicalOrigin);assert.ok(new URL(link).hash.startsWith('#layout='));
     const shared=await context.newPage();
     shared.on('pageerror',e=>errors.push(String(e)));
     await shared.goto(link,{waitUntil:'load'});
     const preview=shared.getByRole('region',{name:'Shared layout preview'});
     await preview.getByText(/6 objects/).waitFor();
     await preview.getByRole('button',{name:'Open shared layout',exact:true}).click();
     await shared.locator('[data-scene-count="6"]').waitFor();
     await shared.close();
   }
   assert.deepEqual(errors,[]);
   const row={origin,path,revision,scale,farmhouse:[9,5],greenhouse:[7,6],sameSpritePixels:true,pngExport:true,publicShareRoundtrip:key==='public',comparison};evidence.push(row);console.log(JSON.stringify(row));
  }finally{await context.close()}
 }
}finally{await browser.close();await writeFile('live-mobile-evidence/building-scale.json',JSON.stringify(evidence,null,2))}
