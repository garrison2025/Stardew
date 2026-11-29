import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {freeIndexPages} from './free-index-policy.mjs';import {activateSeo,assertProductionPage,sitemapFor,pagesAliasNoindexHeaders} from './production-seo.mjs';
const json=p=>JSON.parse(fs.readFileSync(p,'utf8')),release=json('src/config/release.json'),pub=json('src/config/free-publication.json'),pages=json('src/config/pages.json'),id=json('src/config/site-identity.json');
assert.equal(pub.enabled,true);assert.equal(release.status,'development-preview');
const allowed=freeIndexPages(pub,pages,release),origin=id.canonicalOrigin;
const root=process.argv[2]||'dist';for(const p of allowed){const file=path.join(root,p.slug,'index.html');const html=activateSeo(fs.readFileSync(file,'utf8'),p,origin);assertProductionPage(html,p,origin);fs.writeFileSync(file,html)}
const file=path.join(root,'_headers');let headers=fs.readFileSync(file,'utf8').replace(/^\s*X-Robots-Tag:\s*noindex,\s*nofollow\s*$/im,'');assert.ok(!/X-Robots-Tag:\s*noindex/i.test(headers));
for(const p of [...pub.excludedPaths.flatMap(p=>p==='/'?['/']:[p.slice(0,-1),p]),'/workspace','/workspace/*','/about','/about/','/contact','/contact/','/privacy','/privacy/','/terms','/terms/','/licenses','/licenses/','/licenses/*','/art/*','/404.html'])headers+='\n'+p+'\n  X-Robots-Tag: noindex, nofollow\n';
fs.writeFileSync(file,headers+pagesAliasNoindexHeaders());fs.writeFileSync(path.join(root,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');fs.writeFileSync(path.join(root,'sitemap.xml'),sitemapFor(allowed,origin));
for(const p of pages.filter(p=>!pub.indexPaths.includes(p.path)))assert.match(fs.readFileSync(path.join(root,p.slug,'index.html'),'utf8'),/noindex,nofollow/);
for(const p of pages)assert.match(fs.readFileSync(path.join(root,'workspace',p.slug,'index.html'),'utf8'),/noindex,nofollow/);
console.log('Free reference index build: '+allowed.length+' reviewed search destinations, '+pub.excludedPaths.length+' held, 16 workspace routes noindex; no advertising. Not a rights clearance.');
