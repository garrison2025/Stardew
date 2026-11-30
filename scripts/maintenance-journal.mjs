import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const journalBranch='maintenance-reports';
const validSha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const workflowNames=['site-health.yml','maintenance-discovery.yml','monthly-safe-release.yml'];
export function makeReport({revision,runId,attempt,event,checkedAt,referenceVersion,outcomes,domain,workflows=[]}){
 assert.ok(validSha(revision));assert.match(String(runId),/^\d+$/);assert.match(String(attempt),/^\d+$/);
 assert.match(checkedAt,/^\d{4}-\d{2}-\d{2}T/);
 assert.ok(['schedule','push','workflow_dispatch'].includes(event));
 assert.match(referenceVersion,/^\d+\.\d+\.\d+(\.\d+)?$/);
 const checks=Object.fromEntries(['domain','live','rollback'].map(k=>[k,outcomes[k]??'skipped']));
 for(const value of Object.values(checks))assert.ok(['success','failure','cancelled','skipped'].includes(value));
 const liveRevision=domain?.https?.root?.revision;
 const matched=validSha(liveRevision)&&liveRevision===revision&&domain?.websiteReady===true;
 return {schema:1,checkedAt,revision,runId:String(runId),attempt:String(attempt),event,referenceVersion,checks,liveRevision:validSha(liveRevision)?liveRevision:null,exactRevisionVerified:matched,workflows,healthy:matched&&Object.values(checks).every(v=>v==='success')&&workflows.length===workflowNames.length&&workflows.every(w=>w.state==='active'),runUrl:'https://github.com/garrison2025/Stardew/actions/runs/'+runId};
}
export async function inspectSchedules(api){
 const result=[];
 for(const name of workflowNames){
  try{
   let w=await api('/actions/workflows/'+name);
   let restored=false;
   if(w.state==='disabled_inactivity'){
    await api('/actions/workflows/'+name+'/enable','PUT');
    w=await api('/actions/workflows/'+name);restored=w.state==='active';
   }
   result.push({name,state:String(w.state??'unknown'),restored});
  }catch{result.push({name,state:'check-failed',restored:false})}
 }
 return result;
}
export async function persistReport(api,report){
 const refPath='/git/ref/heads/'+journalBranch;
 const current=await api(refPath,'GET',undefined,{allow404:true});
 const parent=current?.object?.sha;
 if(current)assert.ok(validSha(parent),'Invalid journal branch head');
 let baseTree;
 if(parent){
  const c=await api('/git/commits/'+parent);baseTree=c.tree.sha;assert.ok(validSha(baseTree));
  const root=await api('/git/trees/'+baseTree);
  assert.ok(!root.truncated&&root.tree.length===1&&root.tree[0].path==='reports'&&root.tree[0].type==='tree','Refusing to write to a non-journal branch');
 }
 const path='reports/'+report.checkedAt.slice(0,7)+'/health-'+report.runId+'-'+report.attempt+'.json';
 const tree=await api('/git/trees','POST',{...(baseTree?{base_tree:baseTree}:{}),tree:[{path,mode:'100644',type:'blob',content:JSON.stringify(report,null,2)+'\n'}]});
 assert.ok(validSha(tree.sha));
 const commit=await api('/git/commits','POST',{message:'[CF-Pages-Skip] Monthly health evidence '+report.checkedAt.slice(0,10),tree:tree.sha,parents:parent?[parent]:[]});
 assert.ok(validSha(commit.sha));
 if(parent)await api('/git/refs/heads/'+journalBranch,'PATCH',{sha:commit.sha,force:false});
 else await api('/git/refs','POST',{ref:'refs/heads/'+journalBranch,sha:commit.sha});
 const verified=await api(refPath);assert.equal(verified.object.sha,commit.sha,'Journal ref did not advance');
 return {path,commit:commit.sha};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const env=process.env;
 assert.equal(env.GITHUB_REPOSITORY,'garrison2025/Stardew');assert.equal(env.GITHUB_REF,'refs/heads/main');assert.ok(env.GITHUB_TOKEN);
 const api=async(path,method='GET',body,options={})=>{
  const r=await fetch('https://api.github.com/repos/garrison2025/Stardew'+path,{method,headers:{authorization:'Bearer '+env.GITHUB_TOKEN,accept:'application/vnd.github+json','content-type':'application/json','x-github-api-version':'2022-11-28'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000),redirect:'error'});
  if(r.status===404&&options.allow404)return null;
  if(!r.ok)throw Error(method+' '+path+' HTTP '+r.status);
  return r.status===204?null:r.json();
 };
 const domain=existsSync('health-evidence/domain.json')?JSON.parse(readFileSync('health-evidence/domain.json','utf8')):null;
 const report=makeReport({revision:env.GITHUB_SHA,runId:env.GITHUB_RUN_ID,attempt:env.GITHUB_RUN_ATTEMPT,event:env.GITHUB_EVENT_NAME,checkedAt:new Date().toISOString(),referenceVersion:JSON.parse(readFileSync('src/config/reference-manifest.json','utf8')).gameVersion,outcomes:{domain:env.DOMAIN_OUTCOME,live:env.LIVE_OUTCOME,rollback:env.ROLLBACK_OUTCOME},domain,workflows:await inspectSchedules(api)});
 const saved=await persistReport(api,report);
 console.log(JSON.stringify({report,saved},null,2));
 if(!report.healthy)process.exitCode=1;
}
