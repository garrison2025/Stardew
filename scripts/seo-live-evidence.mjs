// Extract SEO metadata from existing accepted public tool HTML, no fetch.
export function pageEvidence(origin,route,html,robots){
 const values=re=>[...html.matchAll(re)].map(m=>m[1]);
 const p={route,http_status:200,final_url:origin+route,
 canonical:values(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/gi),
 robots_meta:values(/<meta\b[^>]*name="(?:robots|googlebot)"[^>]*content="([^"]*)"/gi)};
 if(robots)p.robots_meta.push(robots);
 const title=values(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)[0];if(title!==undefined)p.title=title.trim();
 return p;
}
export function acceptedEvidence(origin,revision,expected,pages,listed){
 const observations=pages.map(p=>({...p,sitemap_listed:listed.has(origin+p.route)}));
 const complete=observations.length===listed.size&&observations.every(p=>p.sitemap_listed&&p.canonical.length===1&&p.canonical[0]===origin+p.route&&!p.robots_meta.some(v=>/\bnoindex\b/i.test(v)));
 return {kind:'seo-live',production:origin,revision,status:expected&&revision===expected&&complete&&observations.length?'PASS':'PARTIAL',pages:observations,scope:'Successful existing public tool release audit only; excludes private workspace, support and alias pages; not proof of indexing'};
}
