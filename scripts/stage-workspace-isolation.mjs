import fs from 'node:fs';import assert from 'node:assert/strict';
const identity=JSON.parse(fs.readFileSync('src/config/site-identity.json','utf8')),release=JSON.parse(fs.readFileSync('src/config/release.json','utf8'));
assert.equal(identity.pagesProject,'stardew');assert.equal(identity.thirdPartyScriptsAllowed,false);assert.equal(release.adsEnabled,false);
assert.ok(fs.existsSync('dist/workspace/tracker/index.html'),'Build the standard preview first');
const output='dist-isolation-rehearsal';fs.rmSync(output,{recursive:true,force:true});fs.cpSync('dist',output,{recursive:true});fs.copyFileSync('scripts/workspace-isolation-worker.mjs',output+'/_worker.js');
console.log('Created isolated rehearsal output only: '+output+'. Do not deploy before workspace custom domain and owner backup migration verified. Ads and indexing remain off.');
