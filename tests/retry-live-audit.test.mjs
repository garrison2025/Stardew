import test from 'node:test';
import assert from 'node:assert/strict';
import {retryLiveAudit,transientRevisionFailure} from '../scripts/retry-live-audit.mjs';
const mixed='AssertionError [ERR_ASSERTION]: / mixed revision\n+ actual - expected';
test('only explicit revision errors permit retry',()=>{assert.ok(transientRevisionFailure(mixed));assert.ok(transientRevisionFailure('AssertionError [ERR_ASSERTION]: Pages alias revision\n'));assert.ok(!transientRevisionFailure('AssertionError [ERR_ASSERTION]: missing security header\n'));assert.ok(!transientRevisionFailure('Error: network unavailable'))});
test('mixed edge response then healthy retry preserves both attempts',async()=>{const seen=[];const result=await retryLiveAudit(n=>({status:n===1?1:0,output:n===1?mixed:'verified'}),{pause:async()=>{},record:(n,o)=>seen.push([n,o])});assert.equal(result.status,0);assert.equal(seen.length,2)});
test('persistent mixed revision fails and semantic errors never retry',async()=>{let n=0;const r=await retryLiveAudit(()=>{n++;return {status:1,output:mixed}},{attempts:3,pause:async()=>{}});assert.equal(n,3);assert.equal(r.status,1);n=0;await retryLiveAudit(()=>{n++;return {status:1,output:'CSP violation'}},{pause:async()=>{}});assert.equal(n,1)});
