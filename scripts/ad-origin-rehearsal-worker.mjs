// Optional, ad-free deployment rehearsal. Do not install on production automatically.
// Old apex retains every private workspace and original SEO page. A fresh public-only
// origin avoids putting third-party scripts beside legacy IndexedDB in a later approved release.
export const APEX='stardewvalleyfarmplanner.com';
export const TOOLS='tools.stardewvalleyfarmplanner.com';
const PATH='/_commercial-candidate';
const PRIVATE=p=>p==='/workspace'||p.startsWith('/workspace/');
const PUBLIC_ASSETS=p=>p.startsWith('/_astro/')||p.startsWith('/art/')||p.startsWith('/licenses/')||['/favicon.svg','/tool-finder.js','/robots.txt'].includes(p);
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; worker-src 'self' blob:";
const PAGES=new Set(['/', '/bundles/', '/museum/', '/predictor/', '/tracker/', '/crop-calculator/', '/fair-calculator/', '/fishing/', '/perfection/', '/crafting/', '/shipping/', '/cooking/', '/golden-walnuts/', '/farm-comparison/', '/grandpa-calculator/', '/skills/', '/about/', '/contact/', '/privacy/', '/terms/', '/licenses/']);
function secure(response,{noindex=false,privatePage=false}={}){
 const h=new Headers(response.headers);
 for(const k of ['Access-Control-Allow-Origin','Access-Control-Allow-Credentials','Set-Cookie'])h.delete(k);
 for(const [k,v] of Object.entries({'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'}))h.set(k,v);
 if(noindex)h.set('X-Robots-Tag','noindex, nofollow');
 h.set('Cache-Control',privatePage?'private, no-store, no-transform':'public, max-age=0, must-revalidate, no-transform');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});
}
const deny=(status=404)=>secure(new Response('Unavailable',{status}),{noindex:true,privatePage:true});
export default {async fetch(request,env){
 const u=new URL(request.url);
 if(!['GET','HEAD'].includes(request.method))return deny(405);
 // Block all direct access to the internal asset prefix, including encoded equivalents.
 let p;try{p=decodeURIComponent(u.pathname)}catch{return deny(400)}
 if(p.includes('\\')||p.split('/').some(x=>x==='..'||x==='.'))return deny(400);
 if(p===PATH||p.startsWith(PATH+'/')||p.includes('%'))return deny();
 if(u.hostname===TOOLS){
  if(PRIVATE(p)){u.hostname=APEX;return secure(new Response(null,{status:302,headers:{Location:u.href}}),{noindex:true,privatePage:true})}
  if(!PAGES.has(p)&&!PUBLIC_ASSETS(p))return deny();
  // Rewrite internally, not with a browser-visible redirect. Candidate assets use same-origin URLs.
  u.pathname=PATH+p;
  const response=await env.ASSETS.fetch(new Request(u,request));
  // Never expose an internal-path redirect; real Cloudflare routing is separately verified before deployment.
  if(response.status>=300&&response.status<400&&response.headers.has('Location'))return deny(502);
  return secure(response,{noindex:true});
 }
 // Existing apex and all existing preview origins remain ad-free.
 return secure(await env.ASSETS.fetch(request),{noindex:u.hostname!==APEX||PRIVATE(p),privatePage:PRIVATE(p)});
}};
