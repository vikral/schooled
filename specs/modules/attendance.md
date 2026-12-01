# Attendance

## User stories

- As admin, I can review section reports and trace absence alerts.
- As teacher, I can submit the assigned roster on my phone and review prior marks.
- As parent, I can review my child’s attendance history.

## Business rules

One mark per student per school day; teachers can mark assigned sections; reject future dates and invalid rosters; retry saves without duplicate alerts; parents only see linked children.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Mark attendance | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render mark attendance with scoped data and authorized actions |
| Attendance history | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render attendance history with scoped data and authorized actions |
| Attendance reports | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render attendance reports with scoped data and authorized actions |
| Absence alert log | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render absence alert log with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `attendance` fields: `studentId sectionId date status`.
- `attendance-reports` fields: `sectionId date presentCount absentCount`.
- `absence-alerts` fields: `studentId date status`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/attendance/attendance` — GET collection and detail.
- `/attendance/attendance/mark` — POST.
- `/attendance/attendance-reports` — GET collection and detail.
- `/attendance/absence-alerts` — GET collection and detail.

## Acceptance criteria

- One mark per student per school day; teachers can mark assigned sections; reject future dates and invalid rosters; retry saves without duplicate alerts; parents only see linked children.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
