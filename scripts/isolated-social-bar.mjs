import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';

export const SOCIAL_PATH='/social-bar-frame/';
export const SOCIAL_SRC='https://bauval.org/14/a7c51f85849b3498be986bdc62bdcea7';
export const SOCIAL_TAG='<script data-cfasync="false" src="'+SOCIAL_SRC+'"></script>';
export const SOCIAL_SANDBOX='allow-scripts allow-popups';
// A transparent, non-interactive frame must not cover the tool before an ad renders.
export function socialPlacement(origin){
 const js="(()=>{if(location.origin!=="+JSON.stringify(origin)+"||self!==top)return;const root=document.getElementById('ff-social-bar');if(!root)return;const key='ff-social-bar-dismissed';try{if(sessionStorage.getItem(key)==='yes')return}catch{}const frame=document.createElement('iframe');frame.title='Advertisement';frame.setAttribute('sandbox',"+JSON.stringify(SOCIAL_SANDBOX)+");frame.referrerPolicy='strict-origin';frame.style.cssText='display:block;border:0;width:100%;height:min(280px,38vh);background:transparent';const close=root.querySelector('[data-stop]');const onMessage=e=>{if(e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='ff-social-creative'||typeof e.data.visible!=='boolean')return;root.style.opacity=e.data.visible?'1':'0';root.style.pointerEvents=e.data.visible?'auto':'none';close.hidden=!e.data.visible;};window.addEventListener('message',onMessage);close.onclick=()=>{try{sessionStorage.setItem(key,'yes')}catch{}window.removeEventListener('message',onMessage);frame.remove();root.hidden=true};frame.src="+JSON.stringify(SOCIAL_PATH)+";root.append(frame);root.hidden=false;})();";
 return '<section id="ff-social-bar" aria-label="Advertising" hidden style="position:fixed;right:8px;bottom:8px;max-width:calc(100vw - 16px);width:360px;z-index:1000;background:transparent;opacity:0;pointer-events:none"><button type="button" data-stop hidden aria-label="Close advertisement" style="position:absolute;top:0;right:0;z-index:2;min-width:28px;min-height:28px;padding:2px 6px;background:#fff;color:#333;border:1px solid #ccc;border-radius:4px">×</button></section><script data-cfasync="false">'+js+'</script>';
}
export function socialFrame(origin){
 // Never load the ad on a direct visit. A sandbox without allow-same-origin
 // also prevents vendor scripts from accessing the parent or legacy storage.
 // Report only whether a plausible visible creative exists; no user data.
 const js="if(location.origin==="+JSON.stringify(origin)+"&&self!==top&&window.origin==='null'){let last=false;const loaded=new WeakSet();const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>=16&&r.height>=16&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&s.display!=='none'&&s.visibility==='visible'&&Number(s.opacity)>0&&el.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})!==false};const report=()=>{const found=[...document.body.querySelectorAll('iframe,img,video,canvas,a,button,[role=button]')].some(el=>visible(el)&&(el.matches('iframe')?loaded.has(el)&&!!el.getAttribute('src')&&el.getAttribute('src')!=='about:blank':el.matches('img')?el.complete&&el.naturalWidth>0:el.matches('video')?el.readyState>=2:el.matches('canvas')?el.width>0&&el.height>0:!!el.textContent.trim()||!!el.querySelector('img')));if(found!==last){last=found;parent.postMessage({type:'ff-social-creative',visible:found},"+JSON.stringify(origin)+")}};document.addEventListener('load',e=>{if(e.target instanceof HTMLIFrameElement)loaded.add(e.target);report()},true);new MutationObserver(report).observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});setInterval(report,750);const original=document.getElementById('social-tag').content.querySelector('script');const s=document.createElement('script');s.setAttribute('data-cfasync','false');s.src=original.getAttribute('src');document.body.append(s)}";
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Advertisement</title><style>html,body{margin:0;padding:0;background:transparent}</style></head><body><template id="social-tag">'+SOCIAL_TAG+'</template><script data-cfasync="false">'+js+'</script></body></html>';
}
export function socialFrameHeaders(origin){
 // The canonical exact path gets a separate policy; the existing site-wide
 // self-only policy continues to protect every other host and document.
 return '\n'+origin+'/social-bar-frame/*\n  ! Content-Security-Policy\n  ! X-Frame-Options\n  X-Robots-Tag: noindex, nofollow\n  Content-Security-Policy: sandbox '+SOCIAL_SANDBOX+'; default-src https: data: blob:; script-src https: \'unsafe-inline\'; style-src https: \'unsafe-inline\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'; frame-ancestors '+origin+';\n';
}
export function addIsolatedSocialBar(root,mode,identity,pages){
 if(mode!=='free-index'||identity.isolatedSocialBar!==true)return {written:false};
 assert.equal(identity.canonicalOrigin,identity.advertisingOrigin);assert.equal(identity.thirdPartyScriptsAllowed,false);
 assert.equal(pages.length,16);assert.equal(new Set(pages.map(p=>p.path)).size,16);
 for(const p of pages){
  const file=join(root,p.slug,'index.html'),html=readFileSync(file,'utf8');
  assert.ok(html.includes('</body>')&&!html.includes('id="ff-social-bar"'));
  assert.doesNotMatch(html,/bauval\.org/);
  writeFileSync(file,html.replace('</body>',socialPlacement(identity.canonicalOrigin)+'</body>'));
 }
 mkdirSync(join(root,'social-bar-frame'),{recursive:true});
 writeFileSync(join(root,'social-bar-frame','index.html'),socialFrame(identity.canonicalOrigin));
 const headers=join(root,'_headers');
 writeFileSync(headers,readFileSync(headers,'utf8')+socialFrameHeaders(identity.canonicalOrigin));
 return {written:true,publicPages:pages.length,automaticLoad:true,isolated:true,thirdPartyInTool:false};
}
