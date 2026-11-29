// Staged Pages Advanced Mode worker. Only installed by explicit isolation rehearsal.
const apex='stardewvalleyfarmplanner.com',privateHost='workspace.stardewvalleyfarmplanner.com';
const privatePath=p=>p==='/workspace'||p.startsWith('/workspace/');
const assets=p=>p.startsWith('/_astro/')||p.startsWith('/art/')||p.startsWith('/licenses/')||p==='/favicon.svg'||p==='/robots.txt'||p==='/tool-finder.js';
const security={
 'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; worker-src 'self' blob:",
 'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','X-Robots-Tag':'noindex, nofollow','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'
};
export function routeHost(url){
 const u=new URL(url);
 if(u.hostname===apex&&privatePath(u.pathname)){u.hostname=privateHost;return {redirect:u.href}}
 if(u.hostname===privateHost&&!privatePath(u.pathname)&&!assets(u.pathname)){u.hostname=apex;return {redirect:u.href}}
 return {serve:true,private:u.hostname===privateHost||privatePath(u.pathname)};
}
function secured(response,privateRoute){
 const headers=new Headers(response.headers);for(const [k,v] of Object.entries(security))headers.set(k,v);
 headers.delete('Access-Control-Allow-Origin');headers.delete('Access-Control-Allow-Credentials');headers.delete('Set-Cookie');
 if(privateRoute)headers.set('Cache-Control','private, no-store');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
export default {async fetch(request,env){
 const u=new URL(request.url),route=routeHost(u);
 if(!['GET','HEAD'].includes(request.method))return secured(new Response('Read-only site',{status:405}),true);
 if(route.redirect){return secured(new Response(null,{status:302,headers:{Location:route.redirect,'Cache-Control':'no-store'}}),true)}
 return secured(await env.ASSETS.fetch(request),route.private);
}};
