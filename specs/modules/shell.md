# App shell and authentication

## User stories

- As admin, I can sign in with my school code and reach the admin workspace.
- As accountant, I can recover my account and open fee workflows.
- As teacher, I can sign in on my phone and open attendance.
- As parent, I can recover access and reach my children’s records.

## Business rules

Use an explicit school code at sign-in; reset requests always return the same acknowledgement; role guards and menu use the same permissions; signing out clears tenant state.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Login | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render login with scoped data and authorized actions |
| Forgot password | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render forgot password with scoped data and authorized actions |
| Reset password | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render reset password with scoped data and authorized actions |
| Role workspace | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render role workspace with scoped data and authorized actions |
| Access denied | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render access denied with scoped data and authorized actions |
| Not found | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render not found with scoped data and authorized actions |
| UI kit | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render ui kit with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `session` fields: `schoolId role displayName`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/shell/login` — POST.
- `/shell/forgot-password` — POST.
- `/shell/reset-password` — POST.
- `/shell/session` — GET.
- `/shell/logout` — POST.

## Acceptance criteria

- Use an explicit school code at sign-in; reset requests always return the same acknowledgement; role guards and menu use the same permissions; signing out clears tenant state.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
