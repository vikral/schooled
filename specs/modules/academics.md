# Academic setup

## User stories

- As admin, I can configure years, classes, sections and subjects and assign teachers to the correct roster.

## Business rules

One active year per school; dates must be ordered; classes 1–12; section names unique within class and year; reject assignments to outside-school teachers and prevent archiving referenced active setup.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Academic years | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render academic years with scoped data and authorized actions |
| Classes | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render classes with scoped data and authorized actions |
| Sections | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render sections with scoped data and authorized actions |
| Subjects | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render subjects with scoped data and authorized actions |
| Teacher assignments | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render teacher assignments with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `years` fields: `name startDate endDate active`.
- `classes` fields: `name yearId`.
- `sections` fields: `name classId capacity`.
- `subjects` fields: `name code`.
- `assignments` fields: `teacherId subjectId sectionId yearId`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/academics/years` — GET collection, POST create, GET detail, PATCH update.
- `/academics/classes` — GET collection, POST create, GET detail, PATCH update.
- `/academics/sections` — GET collection, POST create, GET detail, PATCH update.
- `/academics/subjects` — GET collection, POST create, GET detail, PATCH update.
- `/academics/assignments` — GET collection, POST create, GET detail, PATCH update.

## Acceptance criteria

- One active year per school; dates must be ordered; classes 1–12; section names unique within class and year; reject assignments to outside-school teachers and prevent archiving referenced active setup.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
