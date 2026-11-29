# Field & Farm — Stardew Valley fan-tool preview

Independent, free browser-based toolkit for the existing sixteen tool routes. Astro, React, TypeScript; no backend, paid API, official game artwork or advertising. Eight schematic terrain references, sixteen editable layout examples, crop and processing planning, local save observations, collection trackers and supported event predictions. The current scope is practical competitor-reference functionality, not complete official-game compatibility. See [release evidence](docs/RELEASE.md) and [competitor acceptance policy](docs/COMPETITOR-ACCEPTANCE-STANDARD.md).

- Owner-confirmed intended canonical domain: https://stardewvalleyfarmplanner.com; contact: contact@stardewvalleyfarmplanner.com. Binding/HTTPS and mail delivery are not yet verified.
- [Public preview](https://stardew-67b.pages.dev/): no personal save inputs, no persistent private workspace storage.
- [Local workspace](https://stardew-67b.pages.dev/workspace/): same Pages project, local save parsing, explicit project and progress storage in IndexedDB, backup export/restore. No third-party requests or ads are allowed on the entire shared origin.
- The legacy workspace host is retained only while users migrate backup files, then may be retired. The preview remains noindex. Commercial data/asset review, actual custom domains, localized search evidence and formal release approvals are not complete. Original game imagery is not bundled; derived terrain flags have unresolved commercial scope.

## Run and verify

Node version from `.nvmrc`; `npm ci`; `npm run dev`. Run `npm run check`, `npm test`, `npm run build`, `npm run build:workspace`, and `npm run test:coverage`. Deploy only `dist` to the `stardew` Cloudflare Pages project. `dist-workspace` is a legacy migration/test fixture, not a second required deployment. Preview is the default.

CI verifies the unified build and legacy migration fixture, reference provenance, unit tests, browser workflows, SEO/GEO, local performance and dependencies. Production rehearsal uses an example origin, never actual approval changes. Live verification requires the exact revision on the one retained Pages host:

```sh
npm run audit:live -- https://stardew-67b.pages.dev --revision FULL_SHA
```

For release and recovery see [cutover and rollback runbook](docs/PRODUCTION-CUTOVER-RUNBOOK.md). No CI rehearsal authorizes commercial deployment. Do not enable indexing or ads merely because tests pass.
