# Unattended maintenance — safe baseline

Scope: the existing 16 tools. No backend, paid API, third-party browser request, advertising enablement, private-save transfer or additional core routes.

## What runs automatically
- Monthly maintenance discovery (2nd UTC): Steam publisher announcements for app 413150; GitHub default-branch revision and changed-file metadata comparison for every commit-pinned upstream in the reference manifest. Reports are artifacts and summaries, not new game datasets. HTTP or schema failure fails the job. A development announcement is a review signal, not a released patch.
- Monthly existing site-health workflow audits deployed routes and rollback candidate. Existing live-preview verifies the actual revision, sitemap, mobile browsers, and private workspace behavior on main pushes.
- Dependabot proposes dependency updates monthly; normal CI exercises builds, security, route/SEO/GEO, and browser regressions. On the 8th UTC the trusted main workflow may merge at most one exact direct dependency patch PR (up to three package changes), only after matching full CI, a clean current-base merge, and exact deployed baseline.
- Existing reference manifest, pack lock, adapter contracts and backup bindings remain authoritative. Older recognized reference-pack backups remain supported. Never rewrite or remove old local saves. The UI displays the pinned reference version, not an inferred latest compatible version.
- Existing build continues generating canonical/sitemap metadata for the approved free-index scope.

## Fail closed
All current game source rights are pending and the formal adapter registry is empty. Do not auto-copy Wiki/competitor/game data or mark an unknown patch supported. A changed upstream HEAD is only a candidate; it may be unrelated to the game. Review source rights, version, semantic differences, independent fixtures, and preserve previous pack before registering an approved adapter. The existing audit intentionally enforces the current reference-only pack.

## Remaining prerequisites for full unattended publishing
- An approved, machine-readable game data source with stable license, explicit version and independent fixtures; the current repository has none. A major game update can change save schemas and algorithms and needs validation. Candidate sources: communitycenter/stardew.app (MIT code); chiefpansancolt/stardew-valley-data (MIT package but data from the Wiki, CC BY-NC-SA); juliaramosguedes/stardew-data (game-extracted data and sprites); JunimoSphere (explicit noncommercial dumps). None establishes blanket commercial redistribution rights. Use independently verified factual values only, no copied expressive material or bulk unapproved datasets.
- The monthly release workflow explicitly dispatches live browser audits after HTTP verification. GitHub token permissions and Cloudflare Git deployment delivery must be confirmed in an actual eligible PR run.
- The monthly release workflow can restore the exact previous Git tree with a fast-forward revert if its own merge fails deployed HTTP checks. It refuses concurrent changes and audits the new deployment. This is not the immediate Cloudflare deployment rollback API, which still requires a scoped token and account ID. No credentials are configured by this PR.
- GitHub may disable public-repository schedules after 60 inactive days. An independently scheduled external watchdog (owner's ChatGPT monthly check) now checks for missing or disabled workflow runs, with alerts only on exception. Automatic API re-enable is not verified; do not claim this closes all scheduler failures. A workflow cannot resurrect itself once disabled. No fake commits.
- The independent monthly task is a separate exception notification route; configure GitHub Actions failure notifications for the owner if immediate alerts are desired. Review summary/artifacts on upstream change; there is no guaranteed email delivery in this change.

This baseline uses free public-repository Actions and Pages within provider limits. Never claim 1.7 support or automatic game-data publishing merely from a successful discovery run.
