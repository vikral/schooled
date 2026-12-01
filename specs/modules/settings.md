# Settings

## User stories

- As admin, I can maintain the school profile, assign staff roles and preview notification templates.

## Business rules

School context derives from session; prevent disabling the last active admin; validate allowed template placeholders and preview with sample values; never expose secrets.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| School profile | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render school profile with scoped data and authorized actions |
| Users | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render users with scoped data and authorized actions |
| User editor | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render user editor with scoped data and authorized actions |
| Role assignment | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render role assignment with scoped data and authorized actions |
| Notification templates | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render notification templates with scoped data and authorized actions |
| Template preview | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render template preview with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `school` fields: `name code email phone timezone`.
- `users` fields: `name email role status`.
- `templates` fields: `name channel body`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/settings/school` — GET.
- `/settings/school` — POST.
- `/settings/users` — GET collection, POST create, GET detail, PATCH update.
- `/settings/templates` — GET collection, POST create, GET detail, PATCH update.

## Acceptance criteria

- School context derives from session; prevent disabling the last active admin; validate allowed template placeholders and preview with sample values; never expose secrets.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
