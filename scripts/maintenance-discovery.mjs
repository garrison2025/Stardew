import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const steamUrl='https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=413150&count=100&maxlength=1&feeds=steam_community_announcements';
export function compareVersion(a,b){
 const parse=v=>{if(!/^\d+\.\d+(?:\.\d+){0,2}$/.test(v))throw Error('Invalid game version');return v.split('.').map(Number)};
 const x=parse(a),y=parse(b);for(let i=0;i<4;i++){const d=(x[i]??0)-(y[i]??0);if(d)return Math.sign(d)}return 0;
}
// Announcement evidence is a signal, not proof of compatibility or of an exhaustive release list.
export function scanAnnouncements(json,baseline){
 const items=json?.appnews?.newsitems;
 if(Number(json?.appnews?.appid)!==413150||!Array.isArray(items)||!items.length)throw Error('Unexpected or empty Steam announcement feed');
 const candidates=[];
 for(const item of items){
  if(item.feedname!=='steam_community_announcements'||typeof item.title!=='string')continue;
  if(!/\b(patch|update|release|available|out now|version|changelog)\b/i.test(item.title))continue;
  for(const [version] of item.title.matchAll(/\b1\.\d+(?:\.\d+){0,2}\b/g)){
   if(compareVersion(version,baseline)>0)candidates.push({version,title:item.title.slice(0,240),gid:String(item.gid??'')});
  }
 }
 return [...new Map(candidates.map(c=>[c.version,c])).values()].sort((a,b)=>compareVersion(b.version,a.version));
}
export function upstreamDisposition(pin,current){
 if(!/^[0-9a-f]{40}$/.test(pin)||!/^[0-9a-f]{40}$/.test(current))throw Error('Invalid upstream revision');
 return pin===current?'unchanged':'review-required';
}
export async function readJson(url,fetcher=fetch,headers={}){
 const response=await fetcher(url,{headers:{accept:'application/json',...headers},signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!response.ok)throw Error('HTTP '+response.status+' from '+new URL(url).hostname);
 return response.json();
}
export async function inspect({manifest,fetcher=fetch,token}){
 const candidates=[],sources=[],errors=[];
 try{candidates.push(...scanAnnouncements(await readJson(steamUrl,fetcher),manifest.gameVersion))}catch(e){errors.push('Steam: '+e.message)}
 const pinned=new Map();
 for(const feature of manifest.features)for(const url of feature.sources){
  const match=url.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:tree|blob)\/([a-f0-9]{40})(?:\/|$)/);
  if(match)pinned.set(match[1]+'@'+match[2],{repository:match[1],pin:match[2]});
 }
 for(const source of pinned.values()){
  try{
   const url='https://api.github.com/repos/'+source.repository;
   const headers=token?{authorization:'Bearer '+token}:{};
   const repo=await readJson(url,fetcher,headers);
   if(typeof repo.default_branch!=='string'||!repo.default_branch)throw Error('Missing default branch');
   const head=await readJson(url+'/commits/'+encodeURIComponent(repo.default_branch),fetcher,headers);
   const status=upstreamDisposition(source.pin,head.sha);
   let comparison=null;
   if(status==='review-required'){
    const diff=await readJson(url+'/compare/'+source.pin+'...'+head.sha,fetcher,headers);
    if(!Number.isSafeInteger(diff.ahead_by)||!Array.isArray(diff.files))throw Error('Unexpected upstream comparison');
    comparison={ahead:diff.ahead_by,behind:diff.behind_by??null,reportedFiles:diff.files.length,dataPaths:diff.files.filter(f=>typeof f.filename==='string'&&/\.(json|csv|ts|js|xml|txt|tmx)$/i.test(f.filename)).map(f=>({path:f.filename,status:f.status})).slice(0,100)};
   }
   sources.push({...source,current:head.sha,status,comparison});
  }catch(e){errors.push(source.repository+': '+e.message)}
 }
 return {schema:1,checkedAt:new Date().toISOString(),referenceVersion:manifest.gameVersion,candidates,sources,errors,policy:'discovery-only; no unapproved data import, no automatic compatibility claims'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const manifest=JSON.parse(readFileSync('src/config/reference-manifest.json','utf8'));
 const report=await inspect({manifest,token:process.env.GITHUB_TOKEN});
 mkdirSync('maintenance-evidence',{recursive:true});
 writeFileSync('maintenance-evidence/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(report.errors.length)process.exitCode=1;
}
