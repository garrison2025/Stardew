import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {addNativeSocialBar,SOCIAL_TAG,SOCIAL_SRC,socialPlacement,nativeHeaders} from '../scripts/isolated-social-bar.mjs';
import {runInNewContext} from 'node:vm';
const origin='https://stardewvalleyfarmplanner.com',id={canonicalOrigin:origin,advertisingOrigin:origin,isolatedSocialBar:false,nativeSocialBar:true};
test('main public pages contain one inert exact vendor tag, no custom frame; workspace and preview unchanged',()=>{
 const root=mkdtempSync(join(tmpdir(),'ff-social-'));try{
 const pages=Array.from({length:16},(_,i)=>({slug:i?'tool-'+i:'',path:i?'/tool-'+i+'/':'/'}));
 for(const p of pages){for(const dir of [join(root,p.slug),join(root,'workspace',p.slug)]){mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'index.html'),'<body></body>')}}
 writeFileSync(join(root,'_headers'),"/*\n  Content-Security-Policy: script-src 'self';\n");
 assert.equal(addNativeSocialBar(root,'preview',id,pages).written,false);
 assert.equal(addNativeSocialBar(root,'free-index',id,pages).written,true);
 for(const p of pages){const html=readFileSync(join(root,p.slug,'index.html'),'utf8');assert.equal(html.split(SOCIAL_TAG).length,2);assert.ok(html.includes('ff-native-social-tag'));assert.doesNotMatch(html,/<iframe|Allow advertising|Close advertisement/);assert.equal(readFileSync(join(root,'workspace',p.slug,'index.html'),'utf8'),'<body></body>')}
 assert.equal(existsSync(join(root,'social-bar-frame')),false);
 const headers=readFileSync(join(root,'_headers'),'utf8');assert.ok(headers.includes(nativeHeaders(origin,pages)));assert.doesNotMatch(nativeHeaders(origin,pages),/\/workspace/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('automatically inject exact original script into top-level document only when existing storage is empty',async()=>{
 const html=socialPlacement(origin);const js=html.match(/<\/template><script[^>]*>([\s\S]*?)<\/script>/)[1];
 async function run({host=origin,hash='',dbs=[],local=0,session=0,unknown=false,embedded=false,duplicate=false,dismissed=false,activeFarm=null,gpc=false,changeDuringCheck=null}={}){
  const added=[],same={},node={setAttribute(k,v){this[k]=v}};
  const ctx={location:{origin:host,hash},self:same,top:embedded?{}:same,localStorage:{length:local},navigator:{globalPrivacyControl:gpc},sessionStorage:{length:session,getItem:k=>k==='ff-social-bar-dismissed'?(dismissed?'yes':null):k==='field-farm-active-profile-v1'?activeFarm:null},indexedDB:unknown?{}:{databases:async()=>{if(changeDuringCheck==='hash')ctx.location.hash='#layout=late';if(changeDuringCheck==='gpc')ctx.navigator.globalPrivacyControl=true;if(changeDuringCheck==='duplicate')ctx.document.querySelector=()=>({});if(changeDuringCheck==='storage')ctx.localStorage.length=1;return dbs}},document:{querySelector:()=>duplicate?{}:null,getElementById:()=>({content:{querySelector:()=>({getAttribute:()=>SOCIAL_SRC})}}),createElement(tag){assert.equal(tag,'script');return node},body:{append(x){added.push(x)}}}};
  await runInNewContext(js,ctx);return added;
 }
 const good=await run();assert.equal(good.length,1);assert.equal(good[0].src,SOCIAL_SRC);assert.equal(good[0]['data-cfasync'],'false');
 assert.equal((await run({session:1,activeFarm:'default'})).length,1,'A non-personal default profile marker alone does not block ads');
 for(const options of [{session:1,activeFarm:'named-profile'},{session:2,activeFarm:'default'},{gpc:true},{host:'https://preview.example'},{hash:'#layout=fixture'},{dbs:[{name:'legacy'}]},{local:1},{session:1},{unknown:true},{embedded:true},{duplicate:true},{dismissed:true},...['hash','gpc','duplicate','storage'].map(changeDuringCheck=>({changeDuringCheck}))])assert.equal((await run(options)).length,0);
});
