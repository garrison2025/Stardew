import test from 'node:test';import assert from 'node:assert/strict';import {pagesBuildMode,isolatedWorkspaceCorsHeaders} from '../scripts/build-pages.mjs';
const identity={pagesOrigin:'https://stardew-67b.pages.dev'},preview={status:'development-preview'},production={status:'production-approved'},main={CF_PAGES:'1',CF_PAGES_BRANCH:'main',CF_PAGES_URL:'https://254ea1b9.stardew-67b.pages.dev'};
test('only approved retained Pages main build uses production output',()=>{
 const mode=(release,env)=>pagesBuildMode(release,env,identity);
 assert.equal(mode(preview,main),'preview');assert.equal(mode(production,main),'production');
 assert.equal(mode(production,{...main,CF_PAGES_URL:identity.pagesOrigin}),'production');
 assert.equal(mode(production,{...main,CF_PAGES_BRANCH:'feature'}),'preview');
 assert.equal(mode(production,{}),'preview');
 assert.equal(mode(preview,{...main,PUBLIC_APPROVED_RELEASE:'1'}),'preview');
 for(const url of ['https://stardew-local-workspace.pages.dev','https://abc.stardew-local-workspace.pages.dev','https://stardew-67b.pages.dev.attacker.example','http://stardew-67b.pages.dev','https://user@stardew-67b.pages.dev','',undefined])assert.equal(mode(production,{...main,CF_PAGES_URL:url}),'preview');
});

test('free indexing only on retained production branch',()=>{const publication={enabled:true};assert.equal(pagesBuildMode(preview,main,identity,publication),'free-index');assert.equal(pagesBuildMode(preview,{...main,CF_PAGES_URL:'https://stardew-local-workspace.pages.dev'},identity,publication),'preview');assert.equal(pagesBuildMode(preview,{...main,CF_PAGES_BRANCH:'feature'},identity,publication),'preview');assert.equal(pagesBuildMode(preview,main,identity,{enabled:false}),'preview')});

test('final Pages headers limit the isolated workspace alias to its own origin',()=>{
 const actual={...identity,isolatedWorkspaceOrigin:identity.pagesOrigin,canonicalOrigin:'https://stardewvalleyfarmplanner.com'};
 const h=isolatedWorkspaceCorsHeaders(actual);
 for(const p of ['/workspace','/workspace/*'])assert.ok(h.includes(actual.pagesOrigin+p+'\n  Access-Control-Allow-Origin: '+actual.pagesOrigin+'\n'));
 assert.ok(!h.includes(actual.canonicalOrigin));
 assert.equal(isolatedWorkspaceCorsHeaders({...actual,isolatedWorkspaceOrigin:actual.canonicalOrigin}),'');
});
