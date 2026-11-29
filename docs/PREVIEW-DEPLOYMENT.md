# Single Pages project deployment

Retain only the Cloudflare Pages project **stardew** (https://stardew-67b.pages.dev/). Git repository garrison2025/Stardew, main branch, Node from .nvmrc, build command npm run build, output dist. All 16 public tools stay at existing URLs. Local save/workspace views are /workspace/ and /workspace/<tool>/. There is no backend or second required deployment. The build:workspace output is retained exclusively as a migration/test fixture; do not deploy it as an additional project after retirement.

## Migration and retirement

1. Deploy and verify the single-site build at the retained production Pages URL. Check the actual revision and all public/workspace routes: npm run audit:live -- https://stardew-67b.pages.dev --revision FULL_SHA.
2. For each farm profile in the old workspace, open its tracker and export saved projects as a JSON backup; retain the file outside the browser. Export any unsaved scene separately first. A profile is tab-scoped, and a backup contains only that selected profile.
3. Visit https://stardew-67b.pages.dev/workspace/tracker/, create or select the matching profile, restore the validated backup and confirm replacement. Verify the layout, project history and tracked progress before proceeding to the next profile. Keep the original backups. Same-origin paths cannot transfer another origin's IndexedDB automatically.
4. After verifying all necessary data, remove the old stardew-local-workspace Pages project from Cloudflare dashboard (owner access required). Do not delete stardew. No Cloudflare account credentials are required by repository code. The old origin link is only a temporary migration aid; remove it once retirement is confirmed.

## Security and future release

One host means one browser security origin. A path, CSP on /workspace/ alone, or hiding a file input cannot stop arbitrary JavaScript executing on the public site from reading shared browser storage. Keep strict self-only script/network CSP and no analytics, advertising or other third-party scripts across the entire origin. Production gate rejects advertising. A later monetization plan must separately review sandboxed/cross-origin isolation without exposing stored user data; do not simply paste ad network scripts. Existing rights, data, fixture and SERP approvals remain closed. The guarded production build uses one approved HTTPS custom domain, indexes only the existing 16 public URLs, and keeps /workspace/* noindex and outside sitemap. No approval flag is changed by migration.
