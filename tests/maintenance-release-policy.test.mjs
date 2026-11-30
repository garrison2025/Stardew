import test from 'node:test';
import assert from 'node:assert/strict';
import {patchOnly,eligiblePr,requiredCiPassed,safeRevert,checkUntil,runMonthly} from '../scripts/maintenance-release-policy.mjs';
const a={scripts:{build:'safe'},dependencies:{x:'1.2.3'},devDependencies:{y:'2.3.4'}};
const edit=(version)=>({...a,dependencies:{x:version}});
const paths=['package.json','package-lock.json'];
test('only bounded exact dependency patches, no changes to scripts or source',()=>{assert.equal(patchOnly(a,edit('1.2.4'),paths),true);for(const version of ['1.3.0','2.0.0','^1.2.4','1.2.2'])assert.equal(patchOnly(a,edit(version),paths),false);assert.equal(patchOnly(a,{...edit('1.2.4'),scripts:{build:'bad'}},paths),false);assert.equal(patchOnly(a,edit('1.2.4'),[...paths,'src/index.ts']),false);assert.equal(patchOnly(a,a,['package-lock.json']),false)});
const sha='a'.repeat(40),head='b'.repeat(40),repo='garrison2025/Stardew';
const pr={number:1,user:{login:'dependabot[bot]'},head:{sha:head,repo:{full_name:repo},ref:'dependabot/npm_and_yarn/x'},base:{ref:'main',sha},draft:false,mergeable:true,mergeable_state:'clean',changed_files:2};
test('reject wrong author, fork, stale base and unclean PR',()=>{assert.ok(eligiblePr(pr,repo,sha));assert.ok(!eligiblePr({...pr,user:{login:'other'}},repo,sha));assert.ok(!eligiblePr(pr,repo,head));assert.ok(!eligiblePr({...pr,mergeable_state:'unstable'},repo,sha))});
const runs=['Preview verification','Accessibility baseline verification','Independent terrain candidate'].map((name,id)=>({name,id,head_sha:head,event:'pull_request',status:'completed',conclusion:'success',pull_requests:[{number:1}]}));
test('only full successful CI for exact PR and SHA',()=>{assert.ok(requiredCiPassed(runs,head,1));assert.ok(!requiredCiPassed(runs.slice(1),head,1));assert.ok(!requiredCiPassed(runs,sha,1));assert.ok(!requiredCiPassed([...runs,{...runs[0],id:99,conclusion:'failure'}],head,1))});
test('revert only own merge at current head',()=>{assert.ok(safeRevert(head,head,[{sha},{sha:head}],sha));assert.ok(!safeRevert(sha,head,[{sha},{sha:head}],sha));assert.ok(!safeRevert(head,head,[{sha:head},{sha}],sha))});
test('retry bounded and verify exact revision',async()=>{let n=0;assert.equal(await checkUntil(async s=>{if(++n<2)throw Error('edge stale');return s},sha,3,async()=>{}),sha);assert.equal(n,2);await assert.rejects(checkUntil(async()=>{throw Error('bad')},sha,2,async()=>{}),/bad/)});
test('no eligible PR makes no write',async()=>{const calls=[];const r=await runMonthly({repo,audit:async()=>{throw Error('unexpected')},api:async(p,m)=>{calls.push([p,m]);return p.startsWith('/git/')?{object:{sha}}:[]}});assert.equal(r.status,'no-eligible-patch');assert.equal(calls.length,2);assert.ok(calls.every(c=>!c[1]))});

const merged='c'.repeat(40),reverted='d'.repeat(40);
function fakeScenario({badDeployment=false,newerMain=false,dispatchFails=false}={}){
 let current=sha;const writes=[],audits=[];
 const api=async(path,method,body)=>{
  if(method)writes.push({path,method,body});
  if(path==='/git/ref/heads/main')return {object:{sha:current}};
  if(path==='/pulls?state=open&base=main&per_page=100')return [pr];
  if(path==='/pulls/1')return pr;
  if(path==='/pulls/1/files?per_page=100')return paths.map(filename=>({filename,status:'modified'}));
  if(path.startsWith('/contents/package.json?ref='))return {content:Buffer.from(JSON.stringify(path.endsWith(sha)?a:edit('1.2.4'))).toString('base64')};
  if(path==='/compare/'+sha+'...'+head)return {merge_base_commit:{sha}};
  if(path.startsWith('/actions/runs?'))return {workflow_runs:runs};
  if(path==='/git/commits/'+sha)return {tree:{sha:'e'.repeat(40)}};
  if(path==='/pulls/1/merge'){current=merged;return {merged:true,sha:merged}}
  if(path==='/git/commits/'+merged)return {parents:[{sha},{sha:head}]};
  if(path==='/git/commits'&&method==='POST')return {sha:reverted};
  if(path==='/git/refs/heads/main'&&method==='PATCH'){current=body.sha;return {object:{sha:current}}}
  if(path.endsWith('/dispatches')){if(dispatchFails)throw Error('dispatch denied');return null}
  throw Error('Unexpected API '+path);
 };
 const audit=async rev=>{audits.push(rev);if(rev===merged&&badDeployment){if(newerMain)current='f'.repeat(40);throw Error('bad deployed result')}};
 return {writes,audits,execute:()=>runMonthly({api,audit,repo,wait:(f,s)=>f(s)})};
}
test('complete verified merge dispatches live audit without reverting',async()=>{const s=fakeScenario();assert.equal((await s.execute()).revision,merged);assert.deepEqual(s.audits,[sha,merged]);assert.deepEqual(s.writes.map(x=>x.path),['/pulls/1/merge','/actions/workflows/live-preview.yml/dispatches'])});
test('failed deployment restores previous exact tree and verifies new revision',async()=>{const s=fakeScenario({badDeployment:true});await assert.rejects(s.execute(),/original tree restored/);assert.deepEqual(s.audits,[sha,merged,reverted]);const rollback=s.writes.find(x=>x.path==='/git/commits');assert.equal(rollback.body.tree,'e'.repeat(40));assert.deepEqual(rollback.body.parents,[merged]);assert.equal(s.writes.find(x=>x.path==='/git/refs/heads/main').body.force,false)});
test('new concurrent commit blocks rollback; dispatch failure does not revert healthy deployment',async()=>{const s=fakeScenario({badDeployment:true,newerMain:true});await assert.rejects(s.execute(),/newer or unexpected main/);assert.equal(s.writes.length,1);const q=fakeScenario({dispatchFails:true});await assert.rejects(q.execute(),/dispatch denied/);assert.equal(q.writes.length,2)});

test('dry run audits current deployment and never writes',async()=>{const s=fakeScenario();const calls=[];const result=await runMonthly({repo,dryRun:true,audit:async rev=>{assert.equal(rev,sha)},api:async(path,method)=>{calls.push([path,method]);return path.startsWith('/git/')?{object:{sha}}:[]}});assert.equal(result.dryRun,true);assert.ok(calls.every(c=>!c[1]))});
