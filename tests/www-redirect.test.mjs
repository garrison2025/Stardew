import test from 'node:test';import assert from 'node:assert/strict';import {inspectWwwRedirect} from '../scripts/audit-domain.mjs';
const identity={canonicalOrigin:'https://stardewvalleyfarmplanner.com'};
test('www diagnostic requires a permanent redirect retaining the exact path and query',async()=>{
 const report=await inspectWwwRedirect(identity,async(url,opts)=>{assert.equal(opts.redirect,'manual');const u=new URL(url);assert.equal(u.hostname,'www.stardewvalleyfarmplanner.com');u.hostname='stardewvalleyfarmplanner.com';return new Response(null,{status:301,headers:{location:u.href}})});
 assert.equal(report.length,2);assert.ok(report.every(r=>r.passed));assert.match(report[1].expected,/%20check$/);
 for(const [status,location] of [[302,identity.canonicalOrigin+'/'],[301,identity.canonicalOrigin+'/'],[200,null]]){const bad=await inspectWwwRedirect(identity,async()=>new Response(null,{status,headers:location?{location}:{}}));assert.equal(bad[1].passed,false)}
 const unavailable=await inspectWwwRedirect(identity,async()=>{throw new Error('offline')});assert.ok(unavailable.every(x=>!x.passed&&x.error));
});
