# Unattended maintenance — safe baseline

Scope: the existing 16 tools. No backend, paid API, third-party browser request, advertising enablement, private-save transfer or additional core routes.

## What runs automatically
- Weekly maintenance discovery: Steam publisher announcements for app 413150; GitHub default-branch revision comparison for every commit-pinned upstream in the reference manifest. Reports are artifacts and summaries, not new game datasets. HTTP or schema failure fails the job. A development announcement is a review signal, not a released patch.
- Daily existing site-health workflow audits deployed routes and rollback candidate. Existing live-preview verifies the actual revision, sitemap, mobile browsers, and private workspace behavior on main pushes.
- Dependabot proposes dependency updates monthly; normal CI exercises builds, security, route/SEO/GEO, and browser regressions. No unreviewed dependency merge is enabled here.
- Existing reference manifest, pack lock, adapter contracts and backup bindings remain authoritative. Older recognized reference-pack backups remain supported. Never rewrite or remove old local saves. The UI displays the pinned reference version, not an inferred latest compatible version.
- Existing build continues generating canonical/sitemap metadata for the approved free-index scope.

## Fail closed
All current game source rights are pending and the formal adapter registry is empty. Do not auto-copy Wiki/competitor/game data or mark an unknown patch supported. A changed upstream HEAD is only a candidate; it may be unrelated to the game. Review source rights, version, semantic differences, independent fixtures, and preserve previous pack before registering an approved adapter. The existing audit intentionally enforces the current reference-only pack.

## Remaining prerequisites for full unattended publishing
- An approved, machine-readable game data source with stable license, explicit version and independent fixtures; the current repository has none. A major game update can change save schemas and algorithms and needs validation.
- A verified branch ruleset and a trusted auto-merge credential/flow that triggers both main CI and live audits; do not assume GITHUB_TOKEN pushes trigger downstream Actions. Leave dependency PRs unmerged until full CI and deployment safeguards are verified.
- Cloudflare Pages scoped Edit API token and account ID plus verified previous deployment ID for real automatic rollback. Never roll back blindly or overwrite a newer deployment. No such credentials are configured by this PR.
- GitHub may disable public-repository schedules after 60 inactive days. An independently scheduled external watchdog is required to verify/re-enable these jobs; a workflow cannot resurrect itself once disabled. No fake commits or unverified external accounts.
- Configure GitHub Actions failure notifications for the owner. Review summary/artifacts on upstream change; there is no guaranteed email delivery in this change.

This baseline uses free public-repository Actions and Pages within provider limits. Never claim 1.7 support or automatic game-data publishing merely from a successful discovery run.
