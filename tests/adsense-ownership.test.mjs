import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publisherId,addOwnershipVerification,adsenseTag} from '../scripts/adsense-ownership.mjs';
import {runInNewContext} from 'node:vm';
const identity={canonicalOrigin:'https://stardewvalleyfarmplanner.com',advertisingOrigin:'https://stardewvalleyfarmplanner.com',thirdPartyScriptsAllowed:false,nativeSocialBar:true},release={adsEnabled:false};
const synthetic='pub-1234567890123456';
async function fixture(fn){const d=mkdtempSync(join(tmpdir(),'ff-ad-'));try{writeFileSync(join(d,'index.html'),'<html><head><meta name="robots" content="index,follow"><link rel="canonical" href="https://stardewvalleyfarmplanner.com/"></head><body></body></html>');await fn(d)}finally{rmSync(d,{recursive:true,force:true})}}
test('validates exact publisher account format and rejects placeholders',()=>{assert.equal(publisherId('ca-'+synthetic),synthetic);assert.equal(publisherId(undefined),null);for(const bad of ['pub-0000000000000000','pub-123','other','pub-1234567890123456\n'])assert.throws(()=>publisherId(bad))});
test('missing ID and preview leave build untouched',()=>fixture(d=>{for(const [id,mode] of [[undefined,'free-index'],[synthetic,'preview'],[synthetic,'production']])assert.equal(addOwnershipVerification(d,id,mode,identity,release).written,false);assert.equal(existsSync(join(d,'ads.txt')),false)}));
test('public heads get the exact Google tag and ads.txt retains other sellers',async()=>fixture(async d=>{
  const pages=[{slug:'',path:'/'},{slug:'tracker',path:'/tracker/'}];
  for(const folder of ['tracker','workspace']){
    mkdirSync(join(d,folder));
    writeFileSync(join(d,folder,'index.html'),'<head></head>');
  }
  writeFileSync(join(d,'ads.txt'),'example.com, 123, DIRECT\n');
  assert.equal(addOwnershipVerification(d,synthetic,'free-index',identity,release,pages).publicPages,2);
  const html=readFileSync(join(d,'index.html'),'utf8');
  for(const file of ['index.html','tracker/index.html']){
    const head=readFileSync(join(d,file),'utf8').split('</head>')[0];
    assert.equal(head.split(adsenseTag(synthetic)).length,2);
    assert.equal(head.split('<meta name="google-adsense-account" content="ca-'+synthetic+'">').length,2);
  }
  assert.equal(readFileSync(join(d,'workspace','index.html'),'utf8'),'<head></head>');
  assert.equal(readFileSync(join(d,'ads.txt'),'utf8'),'example.com, 123, DIRECT\ngoogle.com, '+synthetic+', DIRECT, f08c47fec0942fa0\n');
  const loader=html.match(/<\/template><script[^>]*>([\s\S]*?)<\/script>/)[1];
  const src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-'+synthetic;
  async function run({origin=identity.canonicalOrigin,dbs=[],local=0,gpc=false}={}){
    const appended=[],window={};
    await runInNewContext(loader,{
      location:{origin},self:window,top:window,navigator:{globalPrivacyControl:gpc},
      localStorage:{length:local},sessionStorage:{length:0},indexedDB:{databases:async()=>dbs},
      document:{
        querySelector:()=>null,getElementById:()=>({content:{querySelector:()=>({src,crossOrigin:'anonymous'})}}),
        createElement:()=>({setAttribute(){}}),head:{append:script=>appended.push(script)},
      },
    });
    return appended;
  }
  const [script]=await run();
  assert.equal(script.src,src);
  assert.equal(script.async,true);
  assert.equal(script.crossOrigin,'anonymous');
  for(const state of [{dbs:[{name:'save'}]},{local:1},{gpc:true},{origin:'https://stardew-67b.pages.dev'}]){
    assert.equal((await run(state)).length,0);
  }
}));
test('refuses wrong advertising origin or changed release policy',()=>fixture(d=>{
  const pages=[{slug:'',path:'/'}];
  assert.throws(()=>addOwnershipVerification(d,synthetic,'free-index',{...identity,advertisingOrigin:'https://example.com'},release,pages));
  assert.throws(()=>addOwnershipVerification(d,synthetic,'free-index',identity,{adsEnabled:true},pages));
  assert.equal(existsSync(join(d,'ads.txt')),false);
}));

test('ownership-only mode keeps Meta and ads.txt without remote script or relaxed CSP',()=>fixture(d=>{const pages=[{slug:'',path:'/'}];const result=addOwnershipVerification(d,synthetic,'free-index',{...identity,nativeSocialBar:false,adsenseScriptEnabled:false},release,pages);assert.equal(result.scriptEnabled,false);const html=readFileSync(join(d,'index.html'),'utf8');assert.ok(html.includes('<meta name="google-adsense-account" content="ca-'+synthetic+'">'));assert.doesNotMatch(html,/adsbygoogle|ff-adsense-tag|<script/i);assert.ok(readFileSync(join(d,'ads.txt'),'utf8').includes(synthetic));assert.equal(existsSync(join(d,'_headers')),false)}));
