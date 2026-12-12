import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export const SOCIAL_SRC='https://bauval.org/14/a7c51f85849b3498be986bdc62bdcea7';
export const SOCIAL_TAG='<script data-cfasync="false" src="'+SOCIAL_SRC+'"></script>';
// The vendor runs in the top-level public page, not in a custom frame.
// Legacy storage inspection is a conservative eligibility check, not an origin boundary.
export function withEligibleAdStorage(origin,selector,loadScript){
 return "(async()=>{try{const eligiblePage=()=>location.origin==="+JSON.stringify(origin)+"&&self===top&&!location.hash&&navigator.globalPrivacyControl!==true&&!document.querySelector("+JSON.stringify(selector)+");const safeSession=()=>sessionStorage.length===0||(sessionStorage.length===1&&sessionStorage.getItem('field-farm-active-profile-v1')==='default');if(!eligiblePage()||typeof indexedDB.databases!=='function'||localStorage.length||!safeSession())return;const dbs=await indexedDB.databases();if(!eligiblePage()||dbs.length||localStorage.length||!safeSession())return;"+loadScript+"}catch{/* Unknown storage: no third-party script. */}})();";
}
export function socialPlacement(origin){
 const js=withEligibleAdStorage(origin,'[data-ff-native-ad]',"if(sessionStorage.getItem('ff-social-bar-dismissed')==='yes')return;const t=document.getElementById('ff-native-social-tag');const original=t.content.querySelector('script');const s=document.createElement('script');s.setAttribute('data-cfasync','false');s.setAttribute('data-ff-native-ad','');s.src=original.getAttribute('src');document.body.append(s)");
 return '<template id="ff-native-social-tag">'+SOCIAL_TAG+'</template><script data-cfasync="false">'+js+'</script>';
}
export function nativePolicy(){
 return "default-src 'self'; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' https: data: blob:; connect-src 'self' https:; frame-src https:; font-src 'self' https: data:; media-src 'self' https: blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; worker-src 'self' blob:";
}
export function nativeHeaders(origin,pages){
 return pages.map(p=>'\n'+origin+p.path+'\n  ! Content-Security-Policy\n  Content-Security-Policy: '+nativePolicy()+'\n').join('');
}
export function addNativeSocialBar(root,mode,identity,pages){
 if(mode!=='free-index'||identity.nativeSocialBar!==true)return {written:false};
 assert.equal(identity.canonicalOrigin,identity.advertisingOrigin);assert.equal(identity.isolatedSocialBar,false);
 assert.equal(pages.length,16);assert.equal(new Set(pages.map(p=>p.path)).size,16);
 for(const p of pages){
  const file=join(root,p.slug,'index.html'),html=readFileSync(file,'utf8');
  assert.ok(html.includes('</body>')&&!html.includes('ff-native-social-tag'));
  assert.doesNotMatch(html,/bauval\.org/);
  writeFileSync(file,html.replace('</body>',socialPlacement(identity.canonicalOrigin)+'</body>'));
 }
 const headers=join(root,'_headers');
 writeFileSync(headers,readFileSync(headers,'utf8')+nativeHeaders(identity.canonicalOrigin,pages));
 return {written:true,publicPages:pages.length,automaticLoad:true,topLevelVendor:true,legacyStorageGate:true,strictOriginIsolation:false};
}
