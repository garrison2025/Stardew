import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
test('historical 86 auxiliary keywords remain accounted for without advertising unsupported intent',()=>{
 const rows=json('src/config/auxiliary-keyword-baseline.json').rows,pages=json('src/config/pages.json'),plan=json('src/config/seo-plan.json').pages;
 assert.equal(rows.length,86);assert.equal(new Set(rows.map(r=>r.keyword)).size,86);
 assert.equal(rows.filter(r=>r.status==='configured').length,85);
 assert.deepEqual(rows.filter(r=>r.status!=='configured'),[{path:'/predictor/',keyword:'blade map predictor 1.6',status:'excluded-intent'}]);
 for(const p of pages){
  assert.deepEqual(p.secondaryKeywords,rows.filter(r=>r.path===p.path&&r.status==='configured').map(r=>r.keyword));
  assert.deepEqual(p.secondaryKeywords,plan.find(r=>r.path===p.path).secondaryKeywords);
 }
});
