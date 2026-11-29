import {cpSync,existsSync,mkdirSync,rmSync,readFileSync,copyFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const release=JSON.parse(readFileSync('src/config/release.json','utf8'));
assert.equal(release.adsEnabled,false);
assert.equal(release.rightsApproved,false);
assert.ok(existsSync('dist/workspace/tracker/index.html'));
const proof=JSON.parse(readFileSync('dist-commercial-candidate/candidate-audit.json','utf8'));
assert.equal(proof.maskRecordsExcluded,8);assert.equal(proof.ads,false);
const out='dist-ad-origin-rehearsal';rmSync(out,{recursive:true,force:true});cpSync('dist',out,{recursive:true});
mkdirSync(out+'/_commercial-candidate',{recursive:true});
for(const p of ['_astro','art','licenses','favicon.svg','robots.txt','tool-finder.js','index.html','404.html','about','contact','privacy','terms','bundles','museum','predictor','tracker','crop-calculator','fair-calculator','fishing','perfection','crafting','shipping','cooking','golden-walnuts','farm-comparison','grandpa-calculator','skills']){
 const from='dist-commercial-candidate/'+p;if(existsSync(from))cpSync(from,out+'/_commercial-candidate/'+p,{recursive:true});
}
assert.ok(!existsSync(out+'/_commercial-candidate/workspace'));
copyFileSync('scripts/ad-origin-rehearsal-worker.mjs',out+'/_worker.js');
console.log('Staged ad-free two-origin rehearsal only; do not deploy until real hosting and commercial review pass.');
