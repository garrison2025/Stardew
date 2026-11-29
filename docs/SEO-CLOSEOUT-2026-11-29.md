# Search and SEO closeout — 2026-11-29
Baseline: main 620c410, raw SEO artifact 15258935732 from run 46133537428. 0 errors, 20 warnings, 6 information items. Twelve warnings are absent canonicals/intentional noindex on the six support pages, one is the orphan 404 (intentionally no link to it), six are HTML-only scanner false positives for local JSON/TXT links (including repeat references to the same file), one is missing artwork credits description. Add the description. Retain raw upstream findings, verify explicit support-page noindex and exact 16-tool sitemap, verify nonempty built resource files and valid JSON, and fail production rehearsal for any unexplained warning. Live audit now separately checks the four unique local resource files on both hosts. Keep the six informational sitemap exclusions. No noindex removal, doorway routes or invented metadata.

## Public English search sample (2026-11-29, not a localized US Google export)
The observed representative URLs are examples, not top-ten positions, ranking estimates or current demand. The search tool returned public English results from queries combining core and closely related auxiliary terms. US-localized exact-query results remain a separate acceptance requirement; do not set serpApproved. Keep the original US Semrush data and the 16 destinations. The existing source matrix remains authoritative.

| Primary query | Representative auxiliary intent | Observed result | Destination |
|---|---|---|---|
| stardew valley planner | farm planner, mobile, layout planner | https://v3.stardew.info/ | / |
| stardew bundles | community center bundle tracker | https://stardew.app/bundles | /bundles/ |
| stardew valley museum | museum layout checklist | https://stardew.app/museum | /museum/ |
| stardew valley seed predictor | geode predictor | https://www.stardewvalley.tools/predictor | /predictor/ |
| stardew valley tracker | save checker | https://stardew.app/ | /tracker/ |
| stardew crop calculator | crop planner | https://www.stardewprofit.com/calculator?lang=zh | /crop-calculator/ |
| stardew valley fair calculator | grange display calculator | https://www.stardewvalley.tools/grange-display-calculator | /fair-calculator/ |
| fish collection stardew | fish tracker | https://stardew.app/fishing | /fishing/ |
| stardew valley perfection checklist | perfection tracker | https://stardew.app/perfection | /perfection/ |
| crafting stardew valley | all crafting recipes | https://stardew.app/crafting | /crafting/ |
| items shipped stardew | shipping checklist | https://stardew.app/shipping | /shipping/ |
| stardew valley cooking | recipes checklist | https://www.stardewvalley.tools/cooking | /cooking/ |
| golden walnuts stardew | walnut tracker | https://stardew.app/island/walnuts | /golden-walnuts/ |
| farm types stardew valley | farm map, mountain farm | https://www.stardewvalley.tools/farm-types | /farm-comparison/ |
| stardew valley grandpa evaluation | evaluation calculator | https://stardew.app/grandpa | /grandpa-calculator/ |
| stardew valley skills | professions tracker | https://stardew.app/skills | /skills/ |

Mixed recipe and broad mountain farm intents stay conservative. The selected mobile keywords need real-device evidence. Additional sites observed in public results include stardew.build and stardewvalley.tools. No evidence warrants new routes or changing the frozen primary mapping. Before production collect exact query, US desktop/mobile location, date, top 10 organic URLs and intent (tool/guide/mixed), compare against destination and retain evidence; update the matrix only for material intent changes. Never infer rankings from a generic search result.

## US-targeted exact-query recheck (2026-11-29)
16 unmodified primary keywords from pages.json, US country and en language supplied to TinyFish public search. 157 returned positions/URLs total, including 7 for farm types; duplicate domains and query strings preserved. Raw results: [first eight](search-evidence/2026-11-29-us-01.json), [last eight](search-evidence/2026-11-29-us-02.json). Provider position is not independently authenticated Google organic rank or a desktop/mobile-specific report. No fabricated positions or volume/KD. Intent-level disposition:

| Destination | Query | Result count | Intent |
|---|---|---:|---|
| / | stardew valley planner | 10 | interactive tool dominates |
| /bundles/ | stardew bundles | 10 | mixed, tracker + wiki/guide |
| /museum/ | stardew valley museum | 10 | mixed, museum guide + tracker |
| /predictor/ | stardew valley seed predictor | 10 | mixed, seed cracking, seed selection, predictor; keep narrow geode/seed model scope |
| /tracker/ | stardew valley tracker | 10 | mixed, web tracker and companion app |
| /crop-calculator/ | stardew crop calculator | 10 | strong calculator intent |
| /fair-calculator/ | stardew valley fair calculator | 10 | strong calculator intent |
| /fishing/ | fish collection stardew | 10 | mixed, collection reference and fishing guide |
| /perfection/ | stardew valley perfection checklist | 10 | mixed, checklist and guide |
| /crafting/ | crafting stardew valley | 10 | mixed, recipes and completion tracker |
| /shipping/ | items shipped stardew | 10 | collection checklist |
| /cooking/ | stardew valley cooking | 10 | mixed, recipe reference and tracker |
| /golden-walnuts/ | golden walnuts stardew | 10 | mixed, location guide and tracker |
| /farm-comparison/ | farm types stardew valley | 7 | mixed, choosing farm and guides; sample 7 |
| /grandpa-calculator/ | stardew valley grandpa evaluation | 10 | evaluation explanation and calculator |
| /skills/ | stardew valley skills | 10 | mixed, skills and profession guide |

Keep 16 paths, no doorway pages. Keep 174 implemented, 3 partial, 2 mixed, 3 excluded; do not promote mobile-specific tasks without physical-device evidence. Predictor and broad recipe/skills/fish terms need clear scope rather than new pages. True US Google desktop/mobile results and actual rank not verified; retain serpApproved=false pending owner review of acceptance scope.

## Targeted ambiguity recheck — 2026-11-29
Public English search results, not US Google organic positions or a device-specific SERP. Queries intentionally combine related terms to examine intent; no claim they are exact Appendix B phrases. Original historical metrics unchanged.
- `stardew valley farm planner mobile interactive layout planner`: https://v3.stardew.info/ (mobile menu support), https://stardewvalleyplanner.art/ (touch toolbar), https://stardew.build/ (interactive layout). Physical device verification remains pending.
- `stardew valley mountain farm map hill top farm layout`: https://stardewvalleywiki.com/Farm_Maps and https://www.stardewvalley.tools/farm-types identify Hill-top among eight standard farms. Add an explicit disambiguation FAQ on existing farm comparison page. Keep ambiguous query partial; no new route or ranking claim.
- `stardew valley cooking recipes checklist tracker`: https://stardew.app/cooking (tracker), https://stardew.gs/recipes/ (combined cooking and crafting), https://playtested.guide/stardew-valley/guides/cooking-recipes/ (guide and checklist). Mixed recipe terms remain mixed; maintain separate cooking/crafting destinations.
- `stardew valley seed predictor geode mystery box mine levels planner`: https://mouseypounds.github.io/stardew-predictor/ and https://www.stardewvalley.tools/predictor confirm reference tool intent; implemented models remain limited to documented inputs and tested outputs.
Do not change keyword counts or serpApproved. No paid search, no TinyFish. Search Console index verification and actual mailbox delivery testing excluded at owner request.
