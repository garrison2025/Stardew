import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';

export const SOCIAL_PATH='/social-bar-frame/';
export const SOCIAL_SRC='https://bauval.org/14/a7c51f85849b3498be986bdc62bdcea7';
export const SOCIAL_TAG='<script data-cfasync="false" src="'+SOCIAL_SRC+'"></script>';
export const SOCIAL_SANDBOX='allow-scripts allow-popups';
// No third-party script runs in the tool origin. Load one isolated placement
// immediately, without a site-specific opt-in; closing suppresses it for the tab.
export function socialPlacement(origin){
 const js="(()=>{if(location.origin!=="+JSON.stringify(origin)+"||self!==top)return;const root=document.getElementById('ff-social-bar');if(!root)return;const key='ff-social-bar-dismissed';try{if(sessionStorage.getItem(key)==='yes')return}catch{}const frame=document.createElement('iframe');frame.title='Advertisement';frame.setAttribute('sandbox',"+JSON.stringify(SOCIAL_SANDBOX)+");frame.referrerPolicy='strict-origin';frame.style.cssText='display:block;border:0;width:100%;height:min(240px,32vh);margin:0';frame.src="+JSON.stringify(SOCIAL_PATH)+";root.append(frame);root.hidden=false;root.querySelector('[data-stop]').onclick=()=>{try{sessionStorage.setItem(key,'yes')}catch{}frame.remove();root.hidden=true};})();";
 return '<section id="ff-social-bar" aria-label="Advertising" hidden style="position:fixed;right:8px;bottom:8px;max-width:calc(100vw - 16px);width:320px;z-index:1000;background:#fff;color:#222;border:1px solid #ddd;border-radius:8px;box-shadow:0 2px 12px #0002"><div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;font:12px system-ui"><span>Advertisement</span><button type="button" data-stop aria-label="Close advertisement">Close</button></div></section><script data-cfasync="false">'+js+'</script>';
}
export function socialFrame(origin){
 // Inert template means a direct visit never starts the third-party script.
 // The script starts only inside an opaque-origin iframe on the canonical host.
 const js="if(location.origin==="+JSON.stringify(origin)+"&&self!==top&&window.origin==='null'){const original=document.getElementById('social-tag').content.querySelector('script');const s=document.createElement('script');s.setAttribute('data-cfasync','false');s.src=original.getAttribute('src');document.body.append(s)}";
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
