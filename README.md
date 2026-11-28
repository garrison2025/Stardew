# Field & Farm — Stardew Valley fan-tool preview

Independent, free browser-based toolkit for the existing sixteen tool routes. Astro, React, TypeScript; no backend, paid API, official game artwork or advertising. Eight schematic terrain references, sixteen editable layout examples, crop and processing planning, local save observations, collection trackers and supported event predictions. The current scope is practical competitor-reference functionality, not complete official-game compatibility. See [release evidence](docs/RELEASE.md) and [competitor acceptance policy](docs/COMPETITOR-ACCEPTANCE-STANDARD.md).

- [Public preview](https://stardew-67b.pages.dev/): no personal save inputs, no persistent private workspace storage.
- [Private workspace](https://stardew-local-workspace.pages.dev/): separate origin, local save parsing, explicit project and progress storage in IndexedDB, backup export/restore, no third-party requests or ads.
- Both hosts remain noindex. Commercial data/asset review, actual custom domains, localized search evidence and formal release approvals are not complete. Original game imagery is not bundled; derived terrain flags have unresolved commercial scope.

## Run and verify

Node version from `.nvmrc`; `npm ci`; `npm run dev`. Run `npm run check`, `npm test`, `npm run build`, `npm run build:workspace`, and `npm run test:coverage`. Public and private outputs are `dist` and `dist-workspace`, respectively. Deploy to different origins; configure `PUBLIC_SITE_ORIGIN` and `PUBLIC_WORKSPACE_ORIGIN`. Preview is the default.

CI verifies both builds, reference provenance, unit tests, browser workflows, SEO/GEO, local performance and dependencies. The production rehearsal uses disposable example origins, never actual approval changes. After merge, Live preview verification requires the same exact revision on both Pages hosts:

```sh
npm run audit:live -- https://stardew-67b.pages.dev https://stardew-local-workspace.pages.dev --revision FULL_SHA
```

For release and recovery see [cutover and rollback runbook](docs/PRODUCTION-CUTOVER-RUNBOOK.md). No CI rehearsal authorizes commercial deployment. Do not enable indexing or ads merely because tests pass.
