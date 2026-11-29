import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),m=read('src/config/reference-manifest.json'),pages=read('src/config/pages.json'),seo=read('src/config/seo-plan.json'),release=read('src/config/release.json');
assert.equal(m.schemaVersion,1);assert.equal(m.gameVersion,'1.6.15');assert.equal(m.status,'reference-only');assert.equal(m.rightsApproved,false);assert.equal(m.fixturesApproved,false);
assert.equal(pages.length,16);assert.equal(m.features.length,16);assert.deepEqual(m.features.map(f=>f.path).sort(),pages.map(p=>p.path).sort());assert.equal(new Set(pages.map(p=>p.primaryKeyword)).size,16);
const all=new Set();for(const f of m.features){assert.ok(f.scope&&f.sources.length&&f.sourceRights==='pending');for(const url of f.sources)assert.equal(new URL(url).protocol,'https:');for(const p of f.files){assert.match(p,/^src\/lib\/[a-z-]+\.ts$/);assert.ok(fs.statSync(p).isFile());all.add(p)}}
for(const p of pages){const q=seo.pages.find(x=>x.path===p.path);assert.ok(q);for(const k of ['title','h1','description','primaryKeyword','volume','kd','secondaryKeywords','searchAliases'])assert.deepEqual(p[k],q[k],p.path+' '+k);assert.equal(p.indexable,false);assert.ok(p.relatedPaths.every(x=>pages.some(y=>y.path===x)))}
assert.equal(pages.reduce((n,p)=>n+p.researchClusterSize,0),311);
assert.equal(release.status,'development-preview');assert.ok(!release.rightsApproved&&!release.fixturesApproved&&!release.dataApproved&&!release.serpApproved&&!release.adsEnabled);
const coverage=read('src/config/keyword-coverage.json');assert.equal(coverage.schema,1);assert.equal(coverage.status,'functional-intent-review-only');assert.equal(coverage.reviewed,182);assert.equal(coverage.excluded,3);assert.deepEqual(coverage.rows.map(r=>r.path).sort(),pages.map(p=>p.path).sort());for(const r of coverage.rows){assert.ok([r.total,r.referenceImplemented,r.partial,r.mixedIntent,r.explicitlyConfigured].every(n=>Number.isSafeInteger(n)&&n>=0));assert.equal(r.total,r.referenceImplemented+r.partial+r.mixedIntent);assert.ok(r.explicitlyConfigured<=r.total)}assert.equal(coverage.rows.reduce((n,r)=>n+r.total,0)+coverage.excluded,coverage.reviewed);
const pack=read('src/config/reference-pack-lock.json');assert.equal(pack.schema,1);assert.equal(pack.gameVersion,m.gameVersion);assert.equal(pack.rulesVersion,m.rulesVersion);assert.equal(pack.status,'reference-only');assert.deepEqual(pack.files.map(f=>f.path),[...all].sort());const registry=fs.readFileSync('src/lib/reference-pack.ts','utf8');assert.ok(registry.includes("REFERENCE_PACK_ID='"+pack.id+"'"));for(const f of pack.files){const data=fs.readFileSync(f.path);const gitBlob=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');assert.equal(gitBlob,f.gitBlob,'Reference pack drift: '+f.path+'; issue a reviewed new pack before release');}
const sha=b=>createHash('sha256').update(b).digest('hex'),files=[...all,'src/config/reference-manifest.json','src/config/pages.json','src/config/seo-plan.json','src/config/keyword-coverage.json','src/config/reference-pack-lock.json','src/lib/reference-pack.ts'].sort().map(path=>({path,sha256:sha(fs.readFileSync(path))}));
const result={schema:1,status:'reference-only',gameVersion:m.gameVersion,rulesVersion:m.rulesVersion,referencePack:pack.id,revision:process.env.GITHUB_SHA??null,sha256:sha(JSON.stringify(files)),files,keywordEvidence:{sourceRecords:759,unique:390,assigned:311,excluded:79,strictCandidates:182,configuredPrimary:16,configuredSecondary:pages.reduce((n,p)=>n+p.secondaryKeywords.length,0),fullMapping:'owner source only; 182 task-intent candidates reviewed, not a SERP or fixture pass',reviewed:coverage.reviewed,excludedFromStrictSet:coverage.excluded,referenceImplemented:coverage.rows.reduce((n,r)=>n+r.referenceImplemented,0),partial:coverage.rows.reduce((n,r)=>n+r.partial,0),mixedIntent:coverage.rows.reduce((n,r)=>n+r.mixedIntent,0)},rightsApproved:false,fixturesApproved:false};
fs.mkdirSync('reference-evidence',{recursive:true});for(const f of pack.files){const dest='reference-evidence/pack/'+f.path;fs.mkdirSync(dest.slice(0,dest.lastIndexOf('/')),{recursive:true});fs.copyFileSync(f.path,dest)}fs.copyFileSync('src/config/reference-pack-lock.json','reference-evidence/pack/lock.json');fs.writeFileSync('reference-evidence/manifest.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({revision:result.revision,sha256:result.sha256,files:files.length,keywordEvidence:result.keywordEvidence}));

 
// Branch-only spot check of published save archives. Print aggregate fields only.
const {execFileSync}=await import('node:child_process');
const {mkdtempSync,rmSync}=await import('node:fs');
const {tmpdir}=await import('node:os');
const {join}=await import('node:path');
const {parseSave}=await import('../src/lib/save-parser-core.ts');
const dir=mkdtempSync(join(tmpdir(),'stardew-public-audit-'));
try{
 for(const [label,member,attachment] of [
  ['multiplayer-walnut','asdf_410770036','asdf_410770036-zip.31477'],
  ['forest-farm','ShroomBoom_429904259','shroomboom_429904259-zip.36323']
 ]){
  try{
   const path=join(dir,label+'.zip');
   execFileSync('curl',['-fLsS','--max-time','20','https://forums.stardewvalley.net/attachments/'+attachment+'/', '-o',path]);
   const names=execFileSync('unzip',['-Z1',path],{encoding:'utf8'}).split('\n');
   const matches=names.filter(name=>name.split('/').at(-1)===member);
   assert.equal(matches.length,1);
   const xml=execFileSync('unzip',['-p',path,matches[0]],{encoding:'utf8',maxBuffer:10*1024*1024});
   const save=parseSave(xml),p=save.progress;
   assert.equal(save.version,'1.6.15');
   assert.ok(p);
   const scalar=(tag)=>xml.match(new RegExp('<'+tag+'>([0-9]+)</'+tag+'>'))?.[1]??null;
   const rawFound=scalar('goldenWalnutsFound');
   if(rawFound!==null)assert.equal(p.walnutsFound,Number(rawFound));
   console.log('PUBLIC_SAVE_AGGREGATE',JSON.stringify({label,version:save.version,year:save.year,day:save.day,farmhands:save.farmhands?.length??0,rawFound,found:p.walnutsFound,wallet:p.walnutsBalance,recognizedTasks:Object.keys(p.walnutTasks?.found??{}).length,recognizedLocalContainers:p.storage?.containers??null,sharedInventories:p.storage?.sharedInventories??null,readyMachineOutputs:p.storage?.readyMachineOutputs??null,rawJunimoGlobalKey:xml.includes('<string>JunimoChests</string>'),rawReadyFlags:(xml.match(/<readyForHarvest>true<\/readyForHarvest>/g)??[]).length}));
  }catch(error){console.log('PUBLIC_SAVE_UNAVAILABLE',JSON.stringify({label,reason:error instanceof Error?(error.code??error.status??error.name):'unknown'}));process.exitCode=1}
 }
}finally{rmSync(dir,{recursive:true,force:true})}
