# Exams and report cards

## User stories

- As admin, I can configure exams and grades, publish report cards and print individual cards.
- As teacher, I can enter and correct marks for my assigned subjects before publication.
- As parent, I can read and print my child’s published report card.

## Business rules

Grade bands are contiguous and non-overlapping; reject out-of-range marks; absence is distinct from zero; teacher assignment gates marks; parents see published cards only; print school identity and results but hide navigation.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Exams | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render exams with scoped data and authorized actions |
| Exam form | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render exam form with scoped data and authorized actions |
| Grading schemes | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render grading schemes with scoped data and authorized actions |
| Marks entry | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render marks entry with scoped data and authorized actions |
| Report cards | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render report cards with scoped data and authorized actions |
| Report card detail | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render report card detail with scoped data and authorized actions |
| Print report card | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render print report card with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `exams` fields: `name yearId status`.
- `grading-schemes` fields: `name bands`.
- `marks` fields: `studentId examId subjectId score maximum absent`.
- `report-cards` fields: `studentId examId publishedAt grade`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/exams/exams` — GET collection, POST create, GET detail, PATCH update.
- `/exams/grading-schemes` — GET collection, POST create, GET detail, PATCH update.
- `/exams/marks` — GET collection and detail.
- `/exams/marks/save` — POST.
- `/exams/report-cards` — GET collection and detail.
- `/exams/report-cards/publish` — POST.

## Acceptance criteria

- Grade bands are contiguous and non-overlapping; reject out-of-range marks; absence is distinct from zero; teacher assignment gates marks; parents see published cards only; print school identity and results but hide navigation.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
