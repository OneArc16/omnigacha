# Admin module hardening and gaps

Objective: close the gaps found when auditing `docs/admin-module-implementation-context.md` against HEAD `e930556` (2026-12-06), in the audit's order.
Branches: built on `feat/admin-hardening`; delivered as `fix/admin-security-hardening` (S1–S2, based on `main`) and `feat/admin-backoffice-gaps` (S3, S4, S6, stacked on `refactor/roster-user-stats-only`) · Delivery: two PRs (see L10) · Test runner: Jest (`apps/api`, unit + e2e), Vitest (`apps/web`).

## Specs

- **S1 — Live session check (gap 1).** An access token must stop working as soon as its user is deactivated or deleted, and admin routes must use the user's current role, not the role stored in the token. Today `JwtStrategy.validate` returns the payload without reading the database, so a deactivated user or demoted admin keeps access until the token expires (`JWT_EXPIRES_IN` defaults to `7d`). Expected: inactive/missing user → 401; demoted admin → 403 on `/admin/*` with the old token.
- **S2 — Real image validation (gap 2).** Uploads must be checked by their content (file signature), not only by the client-provided `mimetype`. A non-image file sent as `image/png` → 400. The stored mime type and extension come from the detected type.
- **S3 — User list filters (gap 3).** `GET /admin/users` accepts optional `role` (`USER`/`ADMIN`) and `isActive` (`true`/`false`) filters, combined with the existing cursor pagination; invalid values → 400. `/admin/users` in the web exposes both filters.
- **S4 — Recent changes on the dashboard (gap 4).** The admin dashboard shows the most recently updated catalog entities and users ("últimos cambios", doc §11).
- **S5 — StorageService interface (gap 5).** Deferred by decision (2026-12-06): extract it when a second storage driver (S3/R2) is introduced; an interface with one implementation is speculative abstraction.
- **S6 — Labelled form blocks (gap 6).** Admin forms are split into labelled blocks: base data, game properties, media, publication (doc §11, "Formularios admin"). Verify current state first.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1 | inline + independent verifier (Risk item 2) | done: RED 4/5 → GREEN; e2e 58/58, unit 142/142; verifier PASS, no blockers | 18895a8 |
| T2 | S2 | inline + independent verifier (Risk item 2) | done: RED (module missing, 3 e2e) → GREEN; unit 156/156, e2e 61/61; verifier PASS, no blockers | b67e062 |
| T3 | S3 | inline | done: RED 3 e2e + web unit → GREEN; e2e 10/10 (admin-users), web 89/89 | 0343b3f |
| T4 | S4 | inline | done: RED (module missing, 4 e2e, 1 web) → GREEN; unit 159/159, e2e 70/70, web 90/90 | 6ad99c8 |
| T5 | S5 | — | deferred (see S5) | — |
| T6 | S6 | inline | done: verified missing first; tsc + eslint + web 90/90 (no unit test: pure layout) | 3e9e3f5 |

Routes: inline — units are small and sequential; no Writer trigger (no parallel independent units launched together, no context backstop).

## Log

- **L1 (2026-12-06, user):** "Vamos a trabajarlos en el orden que me marcaste. Actúa como fullstack developer y experto en el tema. No hagas código spaguetti"
- **L2:** Order follows the audit table (gaps 1→6). Gap 5 deferred per the audit recommendation the user accepted. Branch stacked on the roster branch so the dev DB (already at migration `20261104120000`) matches the code.
- **L3 (T1):** `JWT_EXPIRES_IN` defaults to `7d`, so the stale-session window was up to a week. `JwtStrategy.validate` now loads `{id, email, role, isActive}` per request (one PK lookup). Verifier advisory, not fixed: a correctly signed token with a non-numeric `sub` would 500 (needs `JWT_SECRET`, unreachable in practice).
- **L4 (T2):** Worse than audited: the stored extension came from the client file name (`extname(originalname)`), so `payload.html` declared as `image/png` was served as HTML from `/media`. SVG was allowed and can carry scripts. Fix: `media/image-signature.ts` detects PNG/JPEG/GIF/WebP/AVIF by leading bytes; SVG dropped; web `accept` narrowed. No legacy `.svg` files existed in `apps/api/uploads`. Verifier advisories: persisted `mimeType` not asserted by a test; AVIF files whose major brand is `mif1`/`miaf` are rejected (false negative, safe side).
- **L5 (T3):** `@Type(() => Boolean)` would map `"false"` to `true`; `isActive` uses an explicit `@Transform`. The web hook already supported a fixed `query`, so filters only feed it; `ResourceListPanel` gained an optional `filters` slot. Deactivation copy updated to reflect T1.
- **L6 (T4):** New endpoint instead of extending `summary` (the users panel polls `summary` for the admin count). `updatedAt` has no index; fine at current table sizes.
- **L7 (T6):** Media was already split into `MediaSlotCard`; blocks added inside forms. `apps/web` has no Prettier, so JSX was reindented with a deterministic script.
- **L8 (review):** Native RDD review unavailable: Windows git rejects the UNC repo ("dubious ownership") and `gentle-ai` runs on Windows; enabling it needs a `safe.directory` entry in the user's global git config (not done without consent). High-risk units (T1, T2) got independent verifiers instead.
- **L9 (delivery):** ~1100 authored changed lines across 5 commits (> 400): chain strategy pending the user's choice. UI changes were type-checked and linted, not visually verified in a browser.
- **L10 (2026-12-06, user):** "Qué recomiendas hacer como fullstack developer y experto en el tema?" → recommendation accepted ("Sí, prepara las dos ramas"): security cannot wait behind the unmerged roster/light-cone chain, because `main` has both vulnerabilities. Split:
  - `fix/admin-security-hardening` from `main`: T1 `42279ca`, T2 `98e4ce2`, docs `4c1022f`. One cherry-pick conflict (media hint copy: `main` has no `hint` prop), resolved keeping `main`'s shape without SVG. Checks on `main`: API unit 47/47, e2e 60/60 excluding `mvp-flow` (the dev DB is already at the roster migration that `main`'s code predates), API + web tsc and eslint OK; `main` has no web test runner.
  - `feat/admin-backoffice-gaps` from `refactor/roster-user-stats-only`: T3 `1b5fe90`, T4 `94bff1d`, T6 `4b83664` + docs. Clean cherry-picks. Checks: API unit 145/145, e2e 62/62, web 90/90, tsc and eslint OK.
  - This ODD doc lives only in the features branch to avoid an add/add conflict when the chain reaches `main`. The deactivation copy in T3 is accurate once the security PR is merged (expected first).
  - Pre-existing, not fixed: `pnpm-workspace.yaml` `allowBuilds` has unresolved placeholders for `sharp` and `unrs-resolver`, so a clean `pnpm install` fails with `ERR_PNPM_IGNORED_BUILDS` (worktrees installed with `--config.strict-dep-builds=false`).
