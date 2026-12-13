import assert from 'node:assert/strict';
import {pageEvidence,acceptedEvidence} from './seo-live-evidence.mjs';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {assertProductionPage,canonicalFor} from './production-seo.mjs';
import {inspectDomain} from './audit-domain.mjs';
import {SOCIAL_TAG,nativePolicy} from './isolated-social-bar.mjs';
import {adsenseSellerRecord, adsenseTag, adsenseMeta} from './adsense-ownership.mjs';
const revisionOf=html=>html.match(/<meta\s+name="build-revision"\s+content="([0-9a-f]{40})"/i)?.[1];
const forbidden=/googlesyndication|bauval\.org|google-analytics|static\.cloudflareinsights\.com|data-cf-beacon|\/cdn-cgi\/rum|<script[^>]+src=[^>]*adsterra/i;
export async function auditRelease(identity,pages,expected,fetcher=fetch,publication=null){
 const origin=identity.canonicalOrigin;
 const googlePublisher=publication&&identity.adsensePublisherId?identity.adsensePublisherId:null;
 const googleTag=googlePublisher&&identity.adsenseScriptEnabled!==false?adsenseTag(googlePublisher):null;
 const googleTemplate=googleTag&&'<template id="ff-adsense-tag">'+googleTag+'</template>';
 assert.equal(new URL(origin).origin,origin);assert.equal(pages.length,16);
 let revision=expected;const seoPages=[];
 async function page(path,indexable,publicTool=false){
  const r=await fetcher(origin+path,{redirect:'manual',signal:AbortSignal.timeout(15000),cache:'no-store'});
  assert.equal(r.status,200,path+' status');const h=await r.text(),robots=r.headers.get('x-robots-tag')||'',csp=r.headers.get('content-security-policy')||'';
  const actual=revisionOf(h);assert.ok(actual,path+' revision missing');revision??=actual;assert.equal(actual,revision,path+' mixed revision');
  if(publicTool&&(identity.nativeSocialBar===true||googleTag)){assert.equal(csp.trim(),nativePolicy());if(identity.nativeSocialBar===true)assert.ok(h.includes('<template id="ff-native-social-tag">'+SOCIAL_TAG+'</template>'));assert.doesNotMatch(h,/id="ff-social-bar"/)}else assert.match(csp,/script-src 'self'(?: 'unsafe-inline')?;/);assert.match(r.headers.get('cache-control')||'',/\bno-transform\b/i,path+' edge transformations must be disabled');assert.match(csp,/connect-src 'self'/);assert.match(csp,/frame-ancestors 'none'/);
  assert.equal(h.includes('ff-native-social-tag'),publicTool&&identity.nativeSocialBar===true,path+' native placement');
  if(publicTool&&googlePublisher){const head=h.slice(0,h.indexOf('</head>'));assert.equal(head.split(adsenseMeta(googlePublisher)).length,2,path+' AdSense ownership meta');if(googleTemplate)assert.equal(head.split(googleTemplate).length,2,path+' AdSense head placement');}else assert.doesNotMatch(h,/<meta name="google-adsense-account"/i,path+' unexpected ownership meta');
  assert.equal(h.includes('ff-adsense-tag'),Boolean(publicTool&&googleTag),path+' AdSense script placement');
  const checkedHtml=publicTool&&identity.nativeSocialBar===true?h.replace(SOCIAL_TAG,''):h;
  assert.doesNotMatch(publicTool&&googleTemplate?checkedHtml.replace(googleTemplate,''):checkedHtml,forbidden);
  if(indexable){assert.doesNotMatch(robots,/noindex|nofollow/i);assert.doesNotMatch(h,/type="file"/i);}
  else {assert.match(h,/<meta name="robots" content="noindex,nofollow"/i);}
  if(indexable&&publicTool)seoPages.push(pageEvidence(origin,path,h,robots));
  return h;
 }
 const indexed=publication?pages.filter(p=>publication.indexPaths.includes(p.path)):pages;
 for(const p of pages){const indexable=indexed.includes(p);const html=await page(p.path,indexable,true);if(indexable)assertProductionPage(html,p,origin);const local=await page('/workspace'+p.path,false);assert.ok(local.includes('journal-workspace'));if(p.slug==='tracker')assert.ok(local.includes('Choose main save file'))}
 for(const path of ['/about/','/contact/','/privacy/','/terms/','/licenses/'])await page(path,false);
 if(googlePublisher){
  const ads=await fetcher(origin+'/ads.txt',{redirect:'manual',signal:AbortSignal.timeout(15000)});
  assert.equal(ads.status,200,'ads.txt status');
  assert.match(ads.headers.get('content-type')||'',/^text\/plain\b/i);
  assert.ok((await ads.text()).split(/\r?\n/).includes(adsenseSellerRecord(identity.adsensePublisherId)),'AdSense seller record missing');
 }
 const robots=await fetcher(origin+'/robots.txt');assert.equal(robots.status,200);const body=await robots.text();assert.doesNotMatch(body,/Disallow:\s*\/\s*$/m);assert.ok(body.includes('Sitemap: '+origin+'/sitemap.xml'));
 const sitemap=await fetcher(origin+'/sitemap.xml');assert.equal(sitemap.status,200);const xml=await sitemap.text();assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]),indexed.map(p=>canonicalFor(p,origin)));
 // Verify the same deployed revision on the retained Pages alias without redirecting or migrating local records.
 const alias=await fetcher(identity.pagesOrigin+indexed[0].path,{redirect:'manual',signal:AbortSignal.timeout(15000),cache:'no-store'});
 assert.equal(alias.status,200,'Pages alias status');const aliasHtml=await alias.text();assert.equal(revisionOf(aliasHtml),revision,'Pages alias revision');const aliasWithoutSocial=identity.nativeSocialBar===true?aliasHtml.replace(SOCIAL_TAG,''):aliasHtml;assert.doesNotMatch(googleTemplate?aliasWithoutSocial.replace(googleTemplate,''):aliasWithoutSocial,forbidden);assert.match(alias.headers.get('content-security-policy')||'',/script-src 'self'(?: 'unsafe-inline')?;/);assert.match(alias.headers.get('x-robots-tag')||'',/\bnoindex\b/i,'Pages alias must not be indexed');
 const domain=await inspectDomain(identity,revision,{fetcher});assert.equal(domain.websiteReady,true,'Contact/domain readiness failed');
 const seoEvidence=acceptedEvidence(origin,revision,expected,seoPages,new Set(indexed.map(p=>canonicalFor(p,origin))));
 return {origin,revision,publicPages:16,workspacePages:16,supportPages:5,sitemapUrls:indexed.length,indexDirectivesVerified:true,pagesAliasNoindexVerified:true,adsDisabled:identity.nativeSocialBar!==true&&!googleTag,adsenseVerified:Boolean(googlePublisher),adsenseScriptEnabled:Boolean(googleTag),nativeSocialBar:identity.nativeSocialBar===true,legacyStorageGate:true,domain,seoEvidence};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const json=p=>JSON.parse(readFileSync(p,'utf8')),id=json('src/config/site-identity.json'),pages=json('src/config/pages.json');
 const sha=process.argv[2];if(sha)assert.match(sha,/^[0-9a-f]{40}$/i);
 const release=json('src/config/release.json'),publication=json('src/config/free-publication.json');
 console.log(JSON.stringify(await auditRelease(id,pages,sha,fetch,release.status==='development-preview'&&publication.enabled?publication:null),null,2));
}
