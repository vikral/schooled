# Architecture

## Structure

Use strict standalone Angular, Tailwind, ESLint, Prettier and Vitest. Put app layout and guards in `src/app/core`, typed contracts and mocks in `src/app/core/api`, reusable presentation in `src/app/shared/ui`, and lazy route features in `src/app/features/<module>`.

## API and state

Each domain exposes a typed interface and injection token. Provide its mock via one binding; replace that binding with an HTTP adapter later. Components never access fixture collections directly. Return asynchronous typed results and stable paginated metadata. Use signals and computed values for view and session state, reactive forms for validation, and URL parameters for shareable filters. Ignore stale responses after filter, child or tenant changes. Mock commands commit atomically and accept repeat-safe keys for high-impact writes.

## Routing and permissions

Public routes are login, forgot password and reset password. Protected lazy routes redirect unauthenticated users to login and forbidden users to access denied. Honor only safe internal return URLs. Navigation and guards derive from the same role map. Backend rechecks every request.

| Domain | Admin | Accountant | Teacher | Parent |
| --- | --- | --- | --- | --- |
| Admin dashboard | School scope | — | — | — |
| Students and admissions | School scope | — | — | — |
| Academic setup | School scope | — | — | — |
| Fee management | School scope | Fee operations | — | Linked child scope |
| Attendance | School scope | — | Assigned scope | Linked child scope |
| Notices and circulars | School scope | — | Assigned scope | Linked child scope |
| Parent portal | — | — | — | Linked child scope |
| Exams and report cards | School scope | — | Assigned scope | Linked child scope |
| Timetable | School scope | — | Assigned scope | Linked child scope |
| Settings | School scope | — | — | — |

## Tenancy

Every persisted entity belongs to a school via `school_id`. Derive it from the authenticated session and enforce it on reads, writes, counts, joins, import, and caching. Never authorize a client-supplied school ID. Cross-tenant IDs resolve as not found. A parent needs a verified guardian link, and teacher operations require a matching assignment. Sign-out clears scoped state. Record privileged mutations with actor, timestamp, entity and action.

## Errors and testing

Render loading, empty, error with retry, and populated states. Forms retain input on failure, announce errors and focus the first invalid field. Handle expired sessions, forbidden actions, missing records, conflicts, validation and transient failures distinctly. Use 1-based pagination with stable sorting and reset page on query changes. Format integer paise only at display time. Verify mock rules, guards, tenant isolation, each main flow, keyboard behavior, 44px targets, responsive layouts and print output. Run build, lint and tests before each module commit.

Use the supplied design tokens from [foundation](foundation.md). No reference files were present at specification time.
