# Parent portal

## User stories

- As parent, I can switch between my children and review fees, attendance, results and notices, then update my contact details.

## Business rules

Child selector uses verified guardian links. No linked children shows onboarding guidance; every child request is independently authorized. Reuse fee checkout, attendance, results and notice contracts; refresh data on switching child.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Parent home | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render parent home with scoped data and authorized actions |
| Child switcher | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render child switcher with scoped data and authorized actions |
| Child fees | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render child fees with scoped data and authorized actions |
| Pay fees | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render pay fees with scoped data and authorized actions |
| Child attendance | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render child attendance with scoped data and authorized actions |
| Child results | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render child results with scoped data and authorized actions |
| Child notices | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render child notices with scoped data and authorized actions |
| Parent profile | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render parent profile with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `children` fields: ` studentId name sectionId`.
- `profile` fields: `name email phone`.
- `parent-home` fields: `studentId balancePaise attendanceRate`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/parent/children` — GET collection and detail.
- `/parent/profile` — GET.
- `/parent/profile` — POST.
- `/parent/parent-home` — GET.

## Acceptance criteria

- Child selector uses verified guardian links. No linked children shows onboarding guidance; every child request is independently authorized. Reuse fee checkout, attendance, results and notice contracts; refresh data on switching child.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
