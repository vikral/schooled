# Timetable

## User stories

- As admin, I can schedule class periods, resolve clashes and assign substitutions.
- As teacher, I can view my teaching schedule and substitutions.
- As parent, I can view the timetable for my linked child’s class.

## Business rules

Prevent class and teacher overlap; substitute only for valid dated slots; show original and replacement teacher; parents view linked classes and teachers view own schedules.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Class timetable | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render class timetable with scoped data and authorized actions |
| Teacher timetable | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render teacher timetable with scoped data and authorized actions |
| Slot editor | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render slot editor with scoped data and authorized actions |
| Substitutions | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render substitutions with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `slots` fields: `sectionId teacherId subjectId weekday startTime endTime`.
- `substitutions` fields: `slotId date teacherId reason`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/timetable/slots` — GET collection, POST create, GET detail, PATCH update.
- `/timetable/substitutions` — GET collection, POST create, GET detail, PATCH update.

## Acceptance criteria

- Prevent class and teacher overlap; substitute only for valid dated slots; show original and replacement teacher; parents view linked classes and teachers view own schedules.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
