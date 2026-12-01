# Fee management

## User stories

- As admin, I can approve concessions and review school-wide dues and adjustments.
- As accountant, I can collect partial or full payments, issue receipts, send reminders and reconcile refunds and reversals.
- As parent, I can review my child’s dues, pay via test checkout and open receipts.

## Business rules

Integer paise only. Sibling concession applies to the younger enrolled sibling by default and is capped at eligible tuition. Mid-year admission bills installments due on or after admission. Apply concessions before late fines; charge one fixed late fine per past-due installment when unpaid. Partial payments allocate oldest eligible dues first; reject overpayment. One immutable receipt per successful payment. Preserve original entries; refunds create linked credits and reversals create compensating entries. Prevent double refunds, reversal after refund, and duplicate writes with idempotency. Mock Razorpay success, failure and cancellation without real credentials.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Declines and cancellation leave balances untouched. Refunds may be partial up to the unrefunded amount; a reversal restores the original allocation exactly. Receipts stay visible with adjustment status. Concurrent collectors must not over-settle dues.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Fee heads | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render fee heads with scoped data and authorized actions |
| Fee structures | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render fee structures with scoped data and authorized actions |
| Installments | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render installments with scoped data and authorized actions |
| Concessions | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render concessions with scoped data and authorized actions |
| Collect fee | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render collect fee with scoped data and authorized actions |
| Receipt | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render receipt with scoped data and authorized actions |
| Outstanding dues | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render outstanding dues with scoped data and authorized actions |
| Reminders | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render reminders with scoped data and authorized actions |
| Defaulters | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render defaulters with scoped data and authorized actions |
| Payment checkout | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render payment checkout with scoped data and authorized actions |
| Refund | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render refund with scoped data and authorized actions |
| Reversal | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render reversal with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `fee-heads` fields: `name active`.
- `fee-structures` fields: `name classId yearId amountPaise`.
- `installments` fields: `structureId dueDate amountPaise`.
- `concessions` fields: `studentId amountPaise reason`.
- `dues` fields: `studentId dueDate balancePaise status`.
- `payments` fields: `studentId amountPaise method status`.
- `receipts` fields: `paymentId receiptNumber`.
- `reminders` fields: `studentId channel status`.
- `checkout` fields: `paymentId status amountPaise`.
- `adjustments` fields: `paymentId amountPaise reason`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/fees/fee-heads` — GET collection, POST create, GET detail, PATCH update.
- `/fees/fee-structures` — GET collection, POST create, GET detail, PATCH update.
- `/fees/installments` — GET collection, POST create, GET detail, PATCH update.
- `/fees/concessions` — GET collection, POST create, GET detail, PATCH update.
- `/fees/dues` — GET collection and detail.
- `/fees/payments` — GET collection and detail.
- `/fees/payments/collect` — POST.
- `/fees/payments/{id}/refund` — POST.
- `/fees/payments/{id}/reverse` — POST.
- `/fees/receipts` — GET collection and detail.
- `/fees/reminders` — GET collection, POST create, GET detail, PATCH update.
- `/fees/defaulters` — GET collection and detail.
- `/fees/checkout` — POST.
- `/fees/checkout/{id}/complete` — POST.

## Acceptance criteria

- Integer paise only. Sibling concession applies to the younger enrolled sibling by default and is capped at eligible tuition. Mid-year admission bills installments due on or after admission. Apply concessions before late fines; charge one fixed late fine per past-due installment when unpaid. Partial payments allocate oldest eligible dues first; reject overpayment. One immutable receipt per successful payment. Preserve original entries; refunds create linked credits and reversals create compensating entries. Prevent double refunds, reversal after refund, and duplicate writes with idempotency. Mock Razorpay success, failure and cancellation without real credentials.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
