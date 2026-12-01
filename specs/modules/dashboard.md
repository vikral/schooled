# Admin dashboard

## User stories

- As admin, I can filter enrollment, collections and attendance by academic year and drill into each metric.

## Business rules

Show selected academic year and as-of date; totals reconcile with scoped sources; missing metrics are unavailable rather than zero.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Dashboard | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render dashboard with scoped data and authorized actions |
| Enrollment breakdown | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render enrollment breakdown with scoped data and authorized actions |
| Collections breakdown | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render collections breakdown with scoped data and authorized actions |
| Attendance breakdown | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render attendance breakdown with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `dashboard` fields: `enrolled collectedPaise outstandingPaise attendanceRate`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/dashboard/dashboard` — GET.

## Acceptance criteria

- Show selected academic year and as-of date; totals reconcile with scoped sources; missing metrics are unavailable rather than zero.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
