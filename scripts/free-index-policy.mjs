import assert from 'node:assert/strict';
export function freeIndexPages(publication,pages,release){
 assert.equal(publication.schema,1);assert.equal(publication.mode,'free-reference-indexing');
 assert.equal(release.adsEnabled,false);assert.equal(publication.adsEnabled,false);assert.equal(publication.commercialApproval,false);
 assert.equal(pages.length,16);assert.equal(new Set(pages.map(p=>p.path)).size,16);
 // Accept only the full owner-selected reference scope or the prior two-map hold for rollback.
 assert.ok(Array.isArray(publication.excludedPaths));
 const held=publication.excludedPaths;
 assert.ok(held.length===0||JSON.stringify(held)===JSON.stringify(['/','/farm-comparison/']),'Unexpected free-search exclusions');
 assert.equal(publication.scopeReview.length,16);assert.deepEqual(publication.scopeReview.map(x=>x.path).sort(),pages.map(x=>x.path).sort());
 const allowed=pages.filter(p=>publication.indexPaths.includes(p.path));
 assert.equal(allowed.length,16-held.length);assert.equal(publication.indexPaths.length,allowed.length);assert.equal(new Set(publication.indexPaths).size,allowed.length);
 assert.deepEqual(pages.filter(p=>!publication.indexPaths.includes(p.path)).map(p=>p.path),publication.excludedPaths);
 assert.ok(publication.scopeReview.every(x=>x.rightsClearance===false&&x.commercialStatus==='unconfirmed'&&x.searchDisposition===(publication.indexPaths.includes(x.path)?'free-reference':'hold')));
 assert.ok(pages.every(p=>p.adsEnabled===false));return allowed.map(p=>({...p,indexable:true}));
}
