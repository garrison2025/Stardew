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
