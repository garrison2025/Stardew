import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {auditRelease} from './audit-live-release.mjs';
import {runMonthly,checkUntil} from './maintenance-release-policy.mjs';
const repo='garrison2025/Stardew',token=process.env.GITHUB_TOKEN;
if(process.env.GITHUB_REPOSITORY!==repo||process.env.GITHUB_REF!=='refs/heads/main'||!token)throw Error('Trusted main only');
const api=async(path,method='GET',body)=>{
 const r=await fetch('https://api.github.com/repos/'+repo+path,{method,headers:{authorization:'Bearer '+token,accept:'application/vnd.github+json','content-type':'application/json','x-github-api-version':'2022-11-28'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!r.ok)throw Error(method+' '+path+' returned '+r.status);
 return r.status===204?null:r.json();
};
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const identity=json('src/config/site-identity.json'),pages=json('src/config/pages.json'),publication=json('src/config/free-publication.json'),release=json('src/config/release.json');
if(release.status!=='development-preview'||release.adsEnabled||!publication.enabled||publication.indexPaths.length!==16)throw Error('Free-reference release only; review policy before commercial automation');
const dryRun=process.env.MAINTENANCE_DRY_RUN==='1';
const audit=async sha=>{
 const r=await fetch(identity.canonicalOrigin+'/',{cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(10000)});
 const html=await r.text();
 if(r.status!==200||!html.includes('name="build-revision" content="'+sha+'"'))throw Error('Expected revision not yet visible');
 return auditRelease(identity,pages,sha,fetch,publication);
};
if(dryRun){const main=(await api('/git/ref/heads/main')).object.sha;await checkUntil(audit,main);}
const result=await runMonthly({api,repo,dryRun,audit});
mkdirSync('dependency-evidence',{recursive:true});
writeFileSync('dependency-evidence/release.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
