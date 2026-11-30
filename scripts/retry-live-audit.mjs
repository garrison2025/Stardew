import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function transientRevisionFailure(output){
 return /AssertionError[^\n]*: (?:\/[^\n]* mixed revision|Pages alias revision)(?:\n|$)/i.test(output);
}
export async function retryLiveAudit(run,{attempts=6,pause=()=>new Promise(r=>setTimeout(r,15000)),record=()=>{}}={}){
 for(let n=1;n<=attempts;n++){
  const result=await run(n);
  record(n,result.output);
  if(result.status===0)return result;
  if(n===attempts||!transientRevisionFailure(result.output))return result;
  await pause();
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const sha=process.argv[2];
 if(!/^[a-f0-9]{40}$/.test(sha??''))throw Error('Exact revision required');
 mkdirSync('health-evidence',{recursive:true});
 const result=await retryLiveAudit(()=>{const r=spawnSync(process.execPath,['scripts/audit-live-release.mjs',sha],{encoding:'utf8',timeout:120000,maxBuffer:2*1024*1024});return {status:r.status??1,output:(r.stdout??'')+(r.stderr??'')+(r.error?String(r.error):'')}},{record:(n,output)=>{writeFileSync('health-evidence/live-attempt-'+n+'.txt',output);console.log(output)}});
 writeFileSync('health-evidence/live.txt',result.output);
 process.exitCode=result.status===0?0:1;
}
