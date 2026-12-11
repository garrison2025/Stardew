import test from 'node:test';import assert from 'node:assert/strict';import {inspectDomain,contactEvidence} from '../scripts/audit-domain.mjs';
const identity={canonicalOrigin:'https://example.org',contactEmail:'contact@example.org'};
const sha='a'.repeat(40), html='<meta name="build-revision" content="'+sha+'">';
const dns={resolve4:async()=>['192.0.2.1'],resolve6:async()=>{throw Object.assign(Error(),{code:'ENODATA'})},resolveNs:async()=>['ns.example.org'],resolveMx:async()=>[{exchange:'mx.example.org',priority:10}]};
test('domain evidence requires matching revision, workspace and contact',async()=>{const fetcher=async url=>new Response(html+(url.endsWith('/tracker/')?'Choose main save file':url.endsWith('/contact/')?'<a href="mailto:contact@example.org">Contact</a>':''));const r=await inspectDomain(identity,sha,{dns,fetcher});assert.equal(r.websiteReady,true);assert.equal(r.dns.aaaa.ok,false);assert.match(r.mailDelivery,/not tested/);assert.equal((await inspectDomain(identity,'b'.repeat(40),{dns,fetcher})).websiteReady,false)});
test('DNS and HTTPS failures remain explicit, not approval',async()=>{const r=await inspectDomain(identity,sha,{dns,fetcher:async()=>{throw Object.assign(Error(),{name:'NetworkError'})}});assert.equal(r.websiteReady,false);assert.equal(r.https.root.error,'NetworkError')});

test('Cloudflare protection must decode to exactly the configured mailbox',()=>{const encode=s=>Buffer.from([42,...Buffer.from(s).map(n=>n^42)]).toString('hex');assert.equal(contactEvidence('<a data-cfemail="'+encode(identity.contactEmail)+'">[email protected]</a>',identity.contactEmail),'cloudflare-obfuscated');assert.equal(contactEvidence('<a data-cfemail="'+encode('other@example.org')+'">[email protected]</a>',identity.contactEmail),null);assert.equal(contactEvidence('<a href="mailto:contact@example.org.invalid">wrong</a>',identity.contactEmail),null)});
test('stale support page cannot pass domain readiness',async()=>{const fetcher=async url=>new Response(url.endsWith('/contact/')?'<meta name="build-revision" content="'+('b'.repeat(40))+'"><a href="mailto:contact@example.org">Contact</a>':html+(url.endsWith('/tracker/')?'Choose main save file':''));assert.equal((await inspectDomain(identity,sha,{dns,fetcher})).websiteReady,false)});

test('every static route opts out of Cloudflare HTML transformation while retaining CSP',async()=>{const {readFileSync}=await import('node:fs');const headers=readFileSync(new URL('../public/_headers',import.meta.url),'utf8');const block=headers.split(/\n(?=\S)/)[0];assert.match(block,/^\/\*\n/);assert.match(block,/^  Cache-Control: public, max-age=0, must-revalidate, no-transform$/m);assert.match(block,/^  Content-Security-Policy: .*script-src 'self' 'unsafe-inline';.*connect-src 'self';/m)});

test('workspace paths explicitly detach the Pages default cross-origin read permission',async()=>{
 const {readFileSync}=await import('node:fs');
 const headers=readFileSync(new URL('../public/_headers',import.meta.url),'utf8');
 for(const route of ['/workspace','/workspace/*']){
  const lines=headers.split('\n'),idx=lines.indexOf(route);
  assert.ok(idx>lines.indexOf('/*'),route+' rule must follow general rule');
  assert.equal(lines[idx+1].trim(),'! Access-Control-Allow-Origin');
 }
 assert.doesNotMatch(headers,/^\s+Access-Control-Allow-Origin:/im);
});
