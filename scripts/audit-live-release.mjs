import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {assertProductionPage,canonicalFor} from './production-seo.mjs';
import {inspectDomain} from './audit-domain.mjs';
import {SOCIAL_PATH,SOCIAL_TAG,SOCIAL_SANDBOX} from './isolated-social-bar.mjs';
const revisionOf=html=>html.match(/<meta\s+name="build-revision"\s+content="([0-9a-f]{40})"/i)?.[1];
const forbidden=/googlesyndication|bauval\.org|google-analytics|static\.cloudflareinsights\.com|data-cf-beacon|\/cdn-cgi\/rum|<script[^>]+src=[^>]*adsterra/i;
export async function auditRelease(identity,pages,expected,fetcher=fetch,publication=null){
 const origin=identity.canonicalOrigin;
 assert.equal(new URL(origin).origin,origin);assert.equal(pages.length,16);
 let revision=expected;
 async function page(path,indexable){
  const r=await fetcher(origin+path,{redirect:'manual',signal:AbortSignal.timeout(15000),cache:'no-store'});
  assert.equal(r.status,200,path+' status');const h=await r.text(),robots=r.headers.get('x-robots-tag')||'',csp=r.headers.get('content-security-policy')||'';
  const actual=revisionOf(h);assert.ok(actual,path+' revision missing');revision??=actual;assert.equal(actual,revision,path+' mixed revision');
  assert.match(csp,/script-src 'self'(?: 'unsafe-inline')?;/);assert.match(r.headers.get('cache-control')||'',/\bno-transform\b/i,path+' edge transformations must be disabled');assert.match(csp,/connect-src 'self'/);assert.match(csp,/frame-ancestors 'none'/);assert.doesNotMatch(h,forbidden);
  if(identity.isolatedSocialBar===true)assert.equal(h.includes('id="ff-social-bar"'),indexable,path+' social placement');
  if(indexable){assert.doesNotMatch(robots,/noindex|nofollow/i);assert.doesNotMatch(h,/type="file"/i);}
  else {assert.match(h,/<meta name="robots" content="noindex,nofollow"/i);}
  return h;
 }
 const indexed=publication?pages.filter(p=>publication.indexPaths.includes(p.path)):pages;
 for(const p of pages){const indexable=indexed.includes(p);const html=await page(p.path,indexable);if(indexable)assertProductionPage(html,p,origin);const local=await page('/workspace'+p.path,false);assert.ok(local.includes('journal-workspace'));if(p.slug==='tracker')assert.ok(local.includes('Choose main save file'))}
 for(const path of ['/about/','/contact/','/privacy/','/terms/','/licenses/'])await page(path,false);
 const robots=await fetcher(origin+'/robots.txt');assert.equal(robots.status,200);const body=await robots.text();assert.doesNotMatch(body,/Disallow:\s*\/\s*$/m);assert.ok(body.includes('Sitemap: '+origin+'/sitemap.xml'));
 const sitemap=await fetcher(origin+'/sitemap.xml');assert.equal(sitemap.status,200);const xml=await sitemap.text();assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]),indexed.map(p=>canonicalFor(p,origin)));
 // Verify the same deployed revision on the retained Pages alias without redirecting or migrating local records.
 const alias=await fetcher(identity.pagesOrigin+indexed[0].path,{redirect:'manual',signal:AbortSignal.timeout(15000),cache:'no-store'});
 assert.equal(alias.status,200,'Pages alias status');const aliasHtml=await alias.text();assert.equal(revisionOf(aliasHtml),revision,'Pages alias revision');assert.doesNotMatch(aliasHtml,forbidden);assert.match(alias.headers.get('x-robots-tag')||'',/\bnoindex\b/i,'Pages alias must not be indexed');
 if(identity.isolatedSocialBar===true){const frame=await fetcher(origin+SOCIAL_PATH,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});assert.equal(frame.status,200);assert.ok((await frame.text()).includes(SOCIAL_TAG));const policy=frame.headers.get('content-security-policy')||'';assert.ok(policy.includes('sandbox '+SOCIAL_SANDBOX));assert.ok(policy.includes('frame-ancestors '+origin));assert.doesNotMatch(policy,/allow-same-origin/);assert.match(frame.headers.get('x-robots-tag')||'',/noindex/);assert.notEqual(frame.headers.get('x-frame-options'),'DENY');}
 const domain=await inspectDomain(identity,revision,{fetcher});assert.equal(domain.websiteReady,true,'Contact/domain readiness failed');
 return {origin,revision,publicPages:16,workspacePages:16,supportPages:5,sitemapUrls:indexed.length,indexDirectivesVerified:true,pagesAliasNoindexVerified:true,adsDisabled:identity.isolatedSocialBar!==true,isolatedSocialBar:identity.isolatedSocialBar===true,domain};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const json=p=>JSON.parse(readFileSync(p,'utf8')),id=json('src/config/site-identity.json'),pages=json('src/config/pages.json');
 const sha=process.argv[2];if(sha)assert.match(sha,/^[0-9a-f]{40}$/i);
 const release=json('src/config/release.json'),publication=json('src/config/free-publication.json');
 console.log(JSON.stringify(await auditRelease(id,pages,sha,fetch,release.status==='development-preview'&&publication.enabled?publication:null),null,2));
}
