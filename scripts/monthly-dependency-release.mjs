import {readFileSync} from 'node:fs';
import {auditRelease} from './audit-live-release.mjs';
import {runMonthly} from './maintenance-release-policy.mjs';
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
const result=await runMonthly({api,repo,audit:sha=>auditRelease(identity,pages,sha,fetch,publication)});
console.log(JSON.stringify(result,null,2));
