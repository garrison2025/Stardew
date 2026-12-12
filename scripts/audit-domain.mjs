import {Resolver} from 'node:dns/promises';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
// Accept only the exact expected address, whether direct or encoded by Cloudflare.
export function contactEvidence(html,email){
 for(const m of html.matchAll(/href\s*=\s*["']mailto:([^"']+)["']/gi))if(m[1]===email)return 'direct';
 for(const m of html.matchAll(/(?:data-cfemail=["']|\/cdn-cgi\/l\/email-protection#)([0-9a-f]{4,512})/gi)){
  const hex=m[1];if(hex.length%2)continue;const bytes=Buffer.from(hex,'hex');
  const value=Buffer.from(bytes.subarray(1).map(n=>n^bytes[0])).toString('utf8');
  if(value===email)return 'cloudflare-obfuscated';
 }
 return null;
}
// Report an external redirect without turning dashboard configuration into a build gate.
export async function inspectWwwRedirect(identity,fetcher=fetch){
 const apex=new URL(identity.canonicalOrigin),www=new URL(apex);www.hostname='www.'+apex.hostname;
 return Promise.all(['/','/crop-calculator/?source=redirect-audit%20check'].map(async path=>{
  const expected=new URL(path,apex).href,source=new URL(path,www).href;
  try{const r=await fetcher(source,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});const location=r.headers.get('location');let target=null;try{if(location)target=new URL(location,source).href}catch{}
   await r.body?.cancel();
   return {source,status:r.status,location,target,expected,passed:[301,308].includes(r.status)&&target===expected};
  }catch(e){return {source,expected,passed:false,error:e.cause?.code??e.name};}
 }));
}
export async function inspectDomain(identity, expectedRevision, deps={}){
 const origin=new URL(identity.canonicalOrigin), host=origin.hostname;
 const dns=deps.dns??new Resolver({timeout:2500,tries:2});
 const fetcher=deps.fetcher??fetch;
 const query=async (method,name)=>{try{return {ok:true,records:await dns[method](name)}}catch(e){return {ok:false,error:e.code??e.name}}};
 const [a,aaaa,ns,mx]=await Promise.all([query('resolve4',host),query('resolve6',host),query('resolveNs',host),query('resolveMx',host)]);
 const inspect=async path=>{try{
  const r=await fetcher(origin.origin+path,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});
  const html=await r.text(),revision=html.match(/<meta\s+name="build-revision"\s+content="([0-9a-f]{40})"/i)?.[1]??null;
  return {status:r.status,revision,match:expectedRevision?revision===expectedRevision:null,robots:r.headers.get('x-robots-tag'),location:r.headers.get('location'),contact: path==='/contact/'?Boolean(contactEvidence(html,identity.contactEmail)):undefined,contactMode:path==='/contact/'?contactEvidence(html,identity.contactEmail):undefined,workspace:path==='/workspace/tracker/'?html.includes('Choose main save file'):undefined};
 }catch(e){return {error:e.cause?.code??e.name}}};
 const [root,workspace,contact]=await Promise.all(['/','/workspace/tracker/','/contact/'].map(inspect));
 const websiteReady=[root,workspace,contact].every(r=>r.status===200&&r.revision&&(!expectedRevision||r.match))&&root.revision===workspace.revision&&root.revision===contact.revision&&workspace.workspace===true&&contact.status===200&&contact.contact===true;
 return {domain:host,expectedRevision:expectedRevision??null,dns:{a,aaaa,ns,mx},https:{root,workspace,contact},websiteReady:Boolean(websiteReady),mailDelivery:'not tested; MX records alone do not establish mailbox delivery',cloudflareBinding:'not inspected; HTTPS and revision evidence are independent of dashboard settings'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const identity=JSON.parse(readFileSync(new URL('../src/config/site-identity.json',import.meta.url),'utf8'));
 const sha=process.argv[2]||undefined;if(sha&&!/^[0-9a-f]{40}$/i.test(sha))throw Error('Expected full SHA');
 const report=await inspectDomain(identity,sha);report.wwwRedirect=await inspectWwwRedirect(identity);console.log(JSON.stringify(report,null,2));
 if(process.env.REQUIRE_CUSTOM_DOMAIN==='1'&&!report.websiteReady)process.exitCode=1;
}
