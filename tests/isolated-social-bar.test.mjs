import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {addIsolatedSocialBar,SOCIAL_TAG,SOCIAL_SRC,socialFrameHeaders} from '../scripts/isolated-social-bar.mjs';
const origin='https://stardewvalleyfarmplanner.com',id={canonicalOrigin:origin,advertisingOrigin:origin,thirdPartyScriptsAllowed:false,isolatedSocialBar:true};
test('only main free-index builds add one automatically loaded opaque-origin Social Bar per public tool',()=>{
 const root=mkdtempSync(join(tmpdir(),'ff-social-'));try{
 const pages=Array.from({length:16},(_,i)=>({slug:i?'tool-'+i:'',path:i?'/tool-'+i+'/':'/'}));
 for(const p of pages){for(const dir of [join(root,p.slug),join(root,'workspace',p.slug)]){mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'index.html'),'<body></body>')}}
 writeFileSync(join(root,'_headers'),"/*\n  X-Frame-Options: DENY\n  Content-Security-Policy: script-src 'self';\n");
 assert.equal(addIsolatedSocialBar(root,'preview',id,pages).written,false);
 assert.equal(existsSync(join(root,'social-bar-frame')),false);
 assert.equal(addIsolatedSocialBar(root,'free-index',id,pages).written,true);
 for(const p of pages){const html=readFileSync(join(root,p.slug,'index.html'),'utf8');assert.equal(html.split('id="ff-social-bar"').length,2);assert.ok(html.includes('Close advertisement')&&html.includes(origin)&&!html.includes('Allow advertising'));assert.ok(!html.includes(SOCIAL_SRC));assert.equal(readFileSync(join(root,'workspace',p.slug,'index.html'),'utf8'),'<body></body>')}
 const frame=readFileSync(join(root,'social-bar-frame','index.html'),'utf8');assert.ok(frame.includes(SOCIAL_TAG)&&frame.includes("window.origin==='null'")&&frame.includes('self!==top'));
 const headers=readFileSync(join(root,'_headers'),'utf8');assert.ok(headers.includes(socialFrameHeaders(origin)));assert.ok(headers.includes("script-src 'self';"));assert.doesNotMatch(headers,/allow-same-origin/);
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('public placement starts immediately without a click, and dismisses for this tab',async()=>{
 const {socialPlacement}=await import('../scripts/isolated-social-bar.mjs');
 const {runInNewContext}=await import('node:vm');
 const js=socialPlacement(origin).match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
 let stored=null,created=0,removed=0;
 const close={},frame={style:{},setAttribute(){},remove(){removed++}},root={hidden:true,append(x){assert.equal(x,frame)},querySelector(){return close}};
 const same={};const ctx={location:{origin},self:same,top:same,sessionStorage:{getItem:()=>stored,setItem:(_k,v)=>stored=v},document:{getElementById:()=>root,createElement(){created++;return frame}}};
 runInNewContext(js,ctx);assert.equal(created,1);assert.equal(root.hidden,false);assert.equal(frame.src,'/social-bar-frame/');close.onclick();assert.equal(removed,1);assert.equal(root.hidden,true);runInNewContext(js,ctx);assert.equal(created,1);
});
