import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publisherId,addOwnershipVerification} from '../scripts/adsense-ownership.mjs';
const identity={canonicalOrigin:'https://stardewvalleyfarmplanner.com',advertisingOrigin:'https://stardewvalleyfarmplanner.com',thirdPartyScriptsAllowed:false},release={adsEnabled:false};
const synthetic='pub-1234567890123456';
function fixture(fn){const d=mkdtempSync(join(tmpdir(),'ff-ad-'));try{writeFileSync(join(d,'index.html'),'<html><head><meta name="robots" content="index,follow"><link rel="canonical" href="https://stardewvalleyfarmplanner.com/"></head><body></body></html>');fn(d)}finally{rmSync(d,{recursive:true,force:true})}}
test('validates exact publisher account format and rejects placeholders',()=>{assert.equal(publisherId('ca-'+synthetic),synthetic);assert.equal(publisherId(undefined),null);for(const bad of ['pub-0000000000000000','pub-123','other','pub-1234567890123456\n'])assert.throws(()=>publisherId(bad))});
test('missing ID and preview leave build untouched',()=>fixture(d=>{for(const [id,mode] of [[undefined,'free-index'],[synthetic,'preview'],[synthetic,'production']])assert.equal(addOwnershipVerification(d,id,mode,identity,release).written,false);assert.equal(existsSync(join(d,'ads.txt')),false)}));
test('canonical free-index ownership verification writes only inert metadata and seller record',()=>fixture(d=>{assert.equal(addOwnershipVerification(d,synthetic,'free-index',identity,release).written,true);const html=readFileSync(join(d,'index.html'),'utf8');assert.ok(html.includes('content="ca-'+synthetic+'"'));assert.doesNotMatch(html,/<script|adsbygoogle|googlesyndication/);assert.equal(readFileSync(join(d,'ads.txt'),'utf8'),'google.com, '+synthetic+', DIRECT, f08c47fec0942fa0\n')}));
test('refuses wrong advertising origin or active scripts',()=>fixture(d=>{assert.throws(()=>addOwnershipVerification(d,synthetic,'free-index',{...identity,advertisingOrigin:'https://example.com'},release));assert.throws(()=>addOwnershipVerification(d,synthetic,'free-index',identity,{adsEnabled:true}));assert.equal(existsSync(join(d,'ads.txt')),false)}));
