# Historical PR disposition — 2026-11-29

Review baseline: main 620c410. Do not merge obsolete stacked branches back into the current site.

| PR | Disposition | Current implementation and evidence |
|---|---|---|
| #6 Mobile Lighthouse evidence | Superseded | .github/workflows/lighthouse.yml and scripts/lighthouse-report.mjs are already in main; 48-run evidence is documented in RELEASE-ACCEPTANCE.md. This closeout updates the existing workflow runtime, not a second competing workflow. |
| #11 Mobile planning and toolkit navigation | Superseded at current scope | public/tool-finder.js implements outside click, focusout and Escape; JournalSupport.astro styles privacy and 404; MapStudio has responsive library/settings controls, lazy thumbnail rendering, touch navigation and keyboard/escape behavior; PR97 tests emulated iPhone/Pixel. Later save binding/collection/recipe/geometry implementations supersede the old stacked changes. The old optional deep-link, experimental alternate displays and forced catalog closure are not identical to current code and are not required under the frozen 16-tool competitor-reference scope. Do not reintroduce obsolete data models or regress current interaction to merge this PR. |
| #94 GEO answers | Superseded | PR99 is merged; tool-evidence.json, tool-guides.json, seo-task-links.json, initial HTML worked examples, version/limitations/source references and pinned SEO/GEO scanners now cover all 16 routes. No need for parallel geo-answers configuration or duplicative sections. |

Historic branches/diffs remain available. Closing a superseded PR does not claim each old line was merged or approve release. Physical device UX and localized US SERP remain separate external checks.
