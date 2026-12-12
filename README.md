# Field & Farm — Stardew Valley fan tools

Independent, free browser-based toolkit for sixteen core tool routes. Astro, React, TypeScript; no backend or paid API. Eight schematic terrain references, editable layouts, crop and processing planning, local save observations, collection trackers and supported event predictions. Scope is practical competitor-reference functionality, not complete official-game compatibility. See [release evidence](docs/RELEASE.md) and [competitor acceptance policy](docs/COMPETITOR-ACCEPTANCE-STANDARD.md).

## Actual deployment and advertising

- [Canonical public site](https://stardewvalleyfarmplanner.com/): main-branch Cloudflare Pages free-index build; all 16 public routes are indexable. The development-preview release status describes the reference and commercial review scope, not whether the public site is reachable.
- [Private workspace](https://stardew-67b.pages.dev/workspace/): same Pages project, separate browser origin, local save parsing and IndexedDB project/progress storage, backup export/restore; no ads and noindex. The original main-domain workspace is retained for recovery. Export, restore and compare backups before migrating; do not erase originals automatically.
- Public tools contain native Adsterra Social Bar and Google AdSense ownership code, with legacy browser-storage eligibility checks and Global Privacy Control respected. These checks reduce exposure but are not strict same-origin isolation against concurrent older tabs. Provider fill, AdSense account approval, and commercial data rights are not implied by code deployment.
- AdSense ownership can be checked by static meta tag, ads.txt or the conditional script. Verification does not require running the third-party script. The existing `adsEnabled` and `thirdPartyScriptsAllowed` flags still describe the strict production/shared-workspace policy; the current free-index public exception is controlled by `nativeSocialBar` and `adsenseScriptEnabled` in site identity. `adsensePublisherId` supplies the independent ownership meta and seller record even if the AdSense script is disabled. Do not change approval flags merely to make them appear consistent.
- Contact: contact@stardewvalleyfarmplanner.com. DNS/HTTPS and deployed revision have been verified in Actions; mailbox delivery and www permanent redirection must be verified separately. Original game imagery is not bundled; derived terrain flags and other game-dependent materials have unresolved commercial scope.

## Run and verify

Node version from `.nvmrc`; `npm ci`; `npm run dev`. Run `npm run check`, `npm test`, `npm run build`, `npm run build:workspace`, and `npm run test:coverage`. Deploy only `dist` to the retained Cloudflare Pages project. `dist-workspace` is a legacy migration/test fixture, not a second required deployment. Local builds and branch previews remain noindex.

CI verifies the unified build, reference provenance, unit and browser checks, SEO/GEO, performance and dependencies. Verify the deployed revision with:

```sh
npm run audit:release -- FULL_SHA
npm run audit:domain -- FULL_SHA
```

For recovery see [cutover and rollback runbook](docs/PRODUCTION-CUTOVER-RUNBOOK.md). Historical release notes are evidence of their recorded dates, not the current deployment configuration. No CI test establishes advertising fill or commercial rights approval.
