import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
export function patchOnly(before,after,paths){
 if(!paths.includes('package-lock.json')||paths.some(p=>!['package.json','package-lock.json'].includes(p)))return false;
 const a=structuredClone(before),b=structuredClone(after);let count=0;
 for(const group of ['dependencies','devDependencies']){
  const x=a[group]??{},y=b[group]??{};
  if(!isDeepStrictEqual(Object.keys(x).sort(),Object.keys(y).sort()))return false;
  for(const k of Object.keys(x)){
   if(x[k]===y[k])continue;
   const old=/^(\d+)\.(\d+)\.(\d+)$/.exec(x[k]),next=/^(\d+)\.(\d+)\.(\d+)$/.exec(y[k]);
   if(!old||!next||old[1]!==next[1]||old[2]!==next[2]||Number(next[3])<=Number(old[3]))return false;
   count++;
  }
  delete a[group];delete b[group];
 }
 // Lock-only changes are intentionally excluded: transitive upgrade scope is not established.
 return count>0&&count<=3&&isDeepStrictEqual(a,b);
}
export function eligiblePr(pr,repo,main){
 return pr.user?.login==='dependabot[bot]'&&pr.head?.repo?.full_name===repo&&pr.base?.ref==='main'&&pr.base?.sha===main&&pr.draft===false&&pr.mergeable===true&&pr.mergeable_state==='clean'&&/^dependabot\/npm_and_yarn\//.test(pr.head.ref)&&/^[a-f0-9]{40}$/.test(pr.head.sha);
}
export function requiredCiPassed(runs,sha,number){
 return ['Preview verification','Accessibility baseline verification','Independent terrain candidate'].every(name=>{
  const run=runs.filter(r=>r.name===name&&r.head_sha===sha&&r.event==='pull_request'&&r.pull_requests?.some(p=>p.number===number)).sort((a,b)=>b.id-a.id)[0];
  return run?.status==='completed'&&run.conclusion==='success';
 });
}
export function safeRevert(current,merged,parents,previous){
 return current===merged&&parents.length===2&&parents[0]?.sha===previous;
}
export async function checkUntil(audit,sha,attempts=20,pause=()=>new Promise(r=>setTimeout(r,20000))){
 let error;
 for(let i=0;i<attempts;i++){try{return await audit(sha)}catch(e){error=e;if(i<attempts-1)await pause()}}
 throw error??Error('No audit attempts');
}
export async function runMonthly({api,audit,repo,wait=checkUntil,dryRun=false}){
 const base=(await api('/git/ref/heads/main')).object.sha;
 const prs=await api('/pulls?state=open&base=main&per_page=100');
 const review=[];
 if(dryRun)await audit(base);
 for(const summary of prs){
  if(summary.user?.login!=='dependabot[bot]')continue;
  const pr=await api('/pulls/'+summary.number);
  if(!eligiblePr(pr,repo,base)){review.push({pr:pr.number,reason:'not a current clean same-repository npm patch candidate'});continue;}
  const files=await api('/pulls/'+pr.number+'/files?per_page=100');
  if(files.length!==pr.changed_files||files.some(f=>f.status!=='modified')){review.push({pr:pr.number,reason:'file scope requires review'});continue;}
  const paths=files.map(f=>f.filename);
  const pkg=async sha=>JSON.parse(Buffer.from((await api('/contents/package.json?ref='+sha)).content,'base64').toString('utf8'));
  if(!patchOnly(await pkg(base),await pkg(pr.head.sha),paths)){review.push({pr:pr.number,reason:'non-patch or lock-only update requires review'});continue;}
  const comparison=await api('/compare/'+base+'...'+pr.head.sha);
  if(comparison.merge_base_commit.sha!==base){review.push({pr:pr.number,reason:'stale branch'});continue;}
  const runs=(await api('/actions/runs?head_sha='+pr.head.sha+'&per_page=100')).workflow_runs;
  if(!requiredCiPassed(runs,pr.head.sha,pr.number)){review.push({pr:pr.number,reason:'exact PR CI not fully successful'});continue;}
  if(dryRun)return {status:'eligible-patch-dry-run',pr:pr.number,revision:base,review};
  // Require a stable, exact deployed baseline before touching production.
  await audit(base);
  assert.equal((await api('/git/ref/heads/main')).object.sha,base,'Main changed before merge');
  const original=await api('/git/commits/'+base);
  const result=await api('/pulls/'+pr.number+'/merge','PUT',{sha:pr.head.sha,merge_method:'merge',commit_title:'Merge verified dependency patch #'+pr.number});
  assert.ok(result.merged&&/^[a-f0-9]{40}$/.test(result.sha),'Merge failed');
  try{
   await wait(audit,result.sha);
  }catch(error){
   // Restore the previous tree with a normal fast-forward commit only if nobody else has updated main.
   const merged=await api('/git/commits/'+result.sha),current=(await api('/git/ref/heads/main')).object.sha;
   if(!safeRevert(current,result.sha,merged.parents,base))throw Error('Deployment check failed; newer or unexpected main; no automatic revert: '+error.message);
   const revert=await api('/git/commits','POST',{message:'Revert failed automatic dependency deployment #'+pr.number,tree:original.tree.sha,parents:[result.sha]});
   await api('/git/refs/heads/main','PATCH',{sha:revert.sha,force:false});
   await wait(audit,revert.sha);
   await api('/actions/workflows/live-preview.yml/dispatches','POST',{ref:'main',inputs:{public_origin:'https://stardewvalleyfarmplanner.com',revision:revert.sha}});
   throw Error('Dependency deployment failed; original tree restored and HTTP verified at '+revert.sha+'; '+error.message);
  }
  // Dispatch failures are operational alerts, not a reason to revert a healthy deployment.
  await api('/actions/workflows/live-preview.yml/dispatches','POST',{ref:'main',inputs:{public_origin:'https://stardewvalleyfarmplanner.com',revision:result.sha}});
  return {status:'merged-and-http-verified',pr:pr.number,revision:result.sha};
 }
 return {status:'no-eligible-patch',revision:base,review,dryRun};
}
