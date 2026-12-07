# Website audit

Audit date: 7 December 2026. Scope: architecture, routes and permissions, mock APIs, build tooling, tests, lint, responsive CSS, accessibility patterns, metadata, and GitHub handoff documentation. Parallel architecture, quality, and UX reviewers inspected the project, followed by repository-level verification.

## Executive summary

Schooled is a substantial, well-typed frontend prototype with lazy features, domain adapter boundaries, role-aware screens, responsive layouts, and useful specifications. It builds successfully and all current unit tests pass. It is not production-ready because it has no real backend or durable session, and several planned quality controls remain incomplete.

## Verification

| Command | Result |
| --- | --- |
| `npm run build` | Pass; initial bundle 404.98 kB raw / 104.75 kB estimated transfer |
| `npm test -- --watch=false` | Pass; 15 test files and 41 tests |
| `npm run lint` | Fail; one ESLint error |
| `npm audit --offline` | No known vulnerabilities in 782 dependencies; no online advisory refresh |

The build warns that `exceljs` and `leaflet` are CommonJS dependencies. The 944.59 kB raw spreadsheet chunk is lazy-loaded and does not inflate the initial bundle.

## Confirmed issues

### A-01 — Academics is unreachable (high)

`app.routes.ts` defines the loader and `app.config.ts` registers `ACADEMICS_API`, but `core/access.ts` omits `academics` from `sections`. Protected feature routes are generated from that array, so `/academics` falls through to the wildcard and has no navigation item.

Fix: add an admin Academics entry to the shared section map and test its route, guard, and navigation.

### A-02 — Demo security only (high for production)

The session is held in an Angular signal, fixture credentials are public, and authorization is a route guard. This is appropriate for the demo but is not production authentication or authorization. Refreshing also destroys the session.

Fix: add secure backend sessions and enforce tenant, role, teacher-assignment, and guardian scope at the API boundary. Frontend guards remain UX only.

### A-03 — Lint fails (medium)

`src/app/core/api/notifications.ts:27` declares an empty interface equivalent to its supertype, triggering `@typescript-eslint/no-empty-object-type`.

Fix: use a type alias or add domain-specific members, then require lint in CI.

### A-04 — Mobile navigation accessibility is incomplete (medium)

The small-screen navigation is visually toggled but has no complete drawer behavior: dialog/overlay semantics, Escape close, focus containment/return, or `aria-controls`. Background controls remain keyboard reachable.

Fix: use a tested shared drawer primitive and add keyboard tests.

### A-05 — Import preview table semantics are incomplete (medium)

The table in `features/students/import.ts` lacks the caption and header `scope` attributes used by stronger tables elsewhere.

Fix: add a descriptive caption and scoped column headers.

### A-06 — Reduced motion is not supported (medium)

Global styles use transitions but have no `prefers-reduced-motion` override.

Fix: remove or shorten nonessential animation under the user preference.

### A-07 — Route titles and metadata are incomplete (low/medium)

Routes carry title-like data, but nothing updates `document.title`; every screen retains the static index title. The HTML also lacks a meta description and common theme/sharing metadata.

Fix: add an Angular router title strategy and baseline metadata. Public-only SEO tags are optional for this authenticated app.

### A-08 — External runtime dependencies (low/medium)

Google Fonts are imported at runtime and the transport map uses OpenStreetMap tiles. These create privacy, CSP, offline, and availability dependencies.

Fix: document approved external services, or self-host fonts and choose an approved map strategy.

### A-09 — Shared UI and decomposition debt (medium)

Only pagination lives under `shared/ui`. Planned shared fields, buttons, dialogs, badges, and state views are absent. Several feature components combine many flows and have limited UI-level tests.

Fix: extract repeated accessible behavior and split independently testable flows. Current tests strongly cover mock APIs but not most feature interactions.

### A-10 — Deep-link return is missing (low/medium)

The architecture specifies safe internal return URLs, but unauthenticated guards redirect to `/login` without one and login always sends users to a role home.

Fix: preserve validated internal paths and test rejection of external and protocol-relative URLs.

### A-11 — Planning checklist is stale (documentation)

`specs/TODO.md` leaves many implemented screens and APIs unchecked and lists documentation work that already exists. It is not an authoritative defect or completion count.

Fix: reconcile it against the source or label/archive it as the original plan.

### A-12 — Toolchain version is underspecified (low)

`package.json` records npm 11.17.0 but has no Node `engines` requirement.

Fix: select a supported Node LTS version, add `engines`, and use it in CI.

## Confirmed strengths — not issues

- Strict standalone Angular structure and lazy feature loading.
- Typed interfaces and injection tokens provide a clean HTTP-adapter seam.
- Initial production bundle stays below its configured warning budget.
- All 41 current unit tests pass.
- Responsive navigation, horizontally scrollable tables, and compact metric layouts exist.
- Global `:focus-visible` styling exists and targets are generally near 40–44 px.
- Most controls have labels; async messages often use `role="alert"` or `role="status"`.
- Students, fees, and exams tables use captions and scoped headers.
- `.gitignore` excludes dependencies, builds, coverage, and Angular cache.
- Transport is an intentional extension even though the original product scope excluded it; that is not itself a defect.

## Production blockers

Before real use, provide a backend/database, server authorization, secure session lifecycle, durable storage, payment reconciliation, messaging delivery, audit logs, backup/recovery, privacy/retention policies, accessibility testing, dependency scanning, monitoring, CI/CD, and HTTP-boundary authorization tests. Never migrate demo credentials or fixture identities into production.

## Recommended order

1. Restore Academics routing and fix lint.
2. Add CI for install, lint, tests, and build.
3. Fix drawer keyboard behavior, table semantics, reduced motion, and page titles.
4. Reconcile the TODO and add route/guard/UI tests.
5. Agree on OpenAPI contracts and implement real adapters one domain at a time.
6. Complete security, privacy, payments, storage, operations, and accessibility readiness before accepting production data.
