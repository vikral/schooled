# Notices and circulars

## User stories

- As admin, I can compose and publish school circulars and monitor delivery.
- As teacher, I can publish an announcement to my assigned sections.
- As parent, I can read notices targeted to my children.

## Business rules

Drafts visible to authorized authors; publication snapshots valid recipients; publishing twice does not duplicate delivery; teachers publish to assigned sections; parents see notices targeted to their children.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Use deterministic mock failure fixtures and recover through retry or navigation.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Notice inbox | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render notice inbox with scoped data and authorized actions |
| Notice detail | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render notice detail with scoped data and authorized actions |
| Compose notice | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render compose notice with scoped data and authorized actions |
| Audience picker | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render audience picker with scoped data and authorized actions |
| Delivery status | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render delivery status with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `notices` fields: `title body audience status publishedAt`.
- `deliveries` fields: `noticeId channel status`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/notices/notices` — GET collection, POST create, GET detail, PATCH update.
- `/notices/notices/{id}/publish` — POST.
- `/notices/notices/{id}/deliveries` — GET collection and detail.

## Acceptance criteria

- Drafts visible to authorized authors; publication snapshots valid recipients; publishing twice does not duplicate delivery; teachers publish to assigned sections; parents see notices targeted to their children.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
