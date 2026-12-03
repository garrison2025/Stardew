// Test-only top-level native Social Bar candidate. Never called by Pages build.
// An opaque document origin protects historical browser storage without an ad iframe.
import {readFileSync,writeFileSync,cpSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {SOCIAL_TAG} from './isolated-social-bar.mjs';
export function nativePolicy(origin){
 return "sandbox allow-scripts allow-downloads allow-popups; default-src 'none'; script-src "+origin+" https: 'unsafe-inline'; style-src "+origin+" https: 'unsafe-inline'; img-src "+origin+" https: data: blob:; connect-src "+origin+" https:; font-src "+origin+" https: data:; frame-src https:; worker-src "+origin+" blob:; media-src https: blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
}
export function buildNativeCandidate(source,target,pages){
 rmSync(target,{recursive:true,force:true});cpSync(source,target,{recursive:true});
 for(const p of pages){const file=join(target,p.slug,'index.html'),html=readFileSync(file,'utf8');if(!html.includes('</body>')||html.includes('ff-social-bar')||html.includes(SOCIAL_TAG))throw Error('Expected clean public tool document');writeFileSync(file,html.replace('</body>',SOCIAL_TAG+'</body>'));}
}
