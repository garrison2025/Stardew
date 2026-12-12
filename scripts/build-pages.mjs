import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,rmSync,cpSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {approvedOrigins} from './production-seo.mjs';
import {addOwnershipVerification} from './adsense-ownership.mjs';
import {addNativeSocialBar} from './isolated-social-bar.mjs';
// Explicitly override the platform wildcard on the existing isolated alias.
// Static workspace HTML remains public; browser storage isolation is separate.
export function isolatedWorkspaceCorsHeaders(identity){
 if(identity.isolatedWorkspaceOrigin!==identity.pagesOrigin||identity.isolatedWorkspaceOrigin===identity.canonicalOrigin)return '';
 const origin=identity.isolatedWorkspaceOrigin;
 const u=new URL(origin);
 assert.ok(u.protocol==='https:'&&u.origin===origin&&u.hostname.endsWith('.pages.dev'),'Expected existing isolated HTTPS Pages alias');
 return ['/workspace','/workspace/*'].map(p=>'\n'+origin+p+'\n  Access-Control-Allow-Origin: '+origin+'\n').join('');
}
// GitHub/local builds and Cloudflare branch previews never become indexable.
// On Cloudflare main, use the reviewed release config, never an env-only bypass.
export function pagesBuildMode(release,env,identity,publication){
 if(env.CF_PAGES!=='1'||env.CF_PAGES_BRANCH!=='main')return 'preview';
 // A second Pages project connected to main must never inherit indexability.
 const expected=new URL(identity.pagesOrigin).hostname;
 let actual;try{const u=new URL(env.CF_PAGES_URL);if(u.protocol!=='https:'||u.port||u.username||u.password)return 'preview';actual=u.hostname}catch{return 'preview'}
 if(actual===expected||actual.endsWith('.'+expected))return release.status==='production-approved'?'production':release.status==='development-preview'&&publication?.enabled===true?'free-index':'preview';
 return 'preview';
}
export function runPagesBuild(env=process.env){
 const json=p=>JSON.parse(readFileSync(p,'utf8'));
 const release=json('src/config/release.json'),pages=json('src/config/pages.json'),identity=json('src/config/site-identity.json');
 const mode=pagesBuildMode(release,env,identity,json('src/config/free-publication.json'));
 if(mode==='production')approvedOrigins(release,pages,identity.canonicalOrigin);
 const child=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['run',mode==='production'?'build:production':'build:preview'],{stdio:'inherit',env:{...env,PUBLIC_SITE_ORIGIN:identity.canonicalOrigin,PUBLIC_WORKSPACE_ORIGIN:identity.canonicalOrigin,PUBLIC_APPROVED_RELEASE:'0',PUBLIC_FREE_REFERENCE_RELEASE:mode==='free-index'?'1':'0'}});
 assert.equal(child.status,0,'Pages '+mode+' build failed');
 if(mode==='free-index'){const indexed=spawnSync(process.execPath,['scripts/build-free-index.mjs'],{stdio:'inherit',env});assert.equal(indexed.status,0,'Free reference indexing failed');const ownership=addOwnershipVerification('dist',identity.adsensePublisherId||env.ADSENSE_PUBLISHER_ID,mode,identity,release,pages);console.log(JSON.stringify(ownership));console.log(JSON.stringify(addNativeSocialBar('dist',mode,identity,pages)));}
 if(mode==='production'){rmSync('dist',{recursive:true,force:true});cpSync('dist-production','dist',{recursive:true});}
 const cors=isolatedWorkspaceCorsHeaders(identity);
 if(cors){const file='dist/_headers';writeFileSync(file,readFileSync(file,'utf8')+cors);}
 console.log('Pages output dist: '+mode+'; native advertising gated on clean browser storage; original data preserved.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)runPagesBuild();
