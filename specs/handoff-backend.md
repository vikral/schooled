# Backend handoff

The Angular workspace currently binds each domain interface to an in-memory mock through its injection token in `src/app/app.config.ts`. The mock runs without calling HTTP. An HTTP adapter will need to translate view-level queries and commands into the routes and schemas in [OpenAPI](api/openapi.yaml).

| Domain | Contract endpoints used by the corresponding frontend flow |
| --- | --- |
| Shell | `/shell/login`, `/shell/forgot-password`, `/shell/reset-password`, `/shell/session`, `/shell/logout` |
| Dashboard | `/dashboard/dashboard` |
| Students | `/students/students`, nested guardian, allocation and document resources, enquiries, applications, enrollment and import preview/commit |
| Academics | `/academics/years`, classes, sections, subjects and assignments |
| Fees | `/fees/dues`, payments and collect/refund/reverse commands, receipts, checkout and fee configuration |
| Attendance | `/attendance/attendance`, mark command, attendance reports and absence alerts |
| Notices | `/notices/notices`, publish and delivery status |
| Parent | `/parent/children`, profile and the linked-child domain endpoints |
| Exams | `/exams/exams`, grading schemes, marks, report cards and publication |
| Timetable | `/timetable/slots` and substitutions |
| Settings | `/settings/school`, users and templates |

## Behaviors to reproduce

Derive `school_id` from verified credentials and authorize record access by role, assignment and guardian links. Return a consistent scope-safe not-found response. Preserve atomic updates and stable pagination. Use integer paise, keep payment and receipt records, use compensating entries for reversals, and make collection, publication, attendance saves and import retries safe. Run role and tenant isolation tests at the HTTP boundary.

The mock login uses fixture accounts and a browser-memory session. The mock school data resets on reload. Spreadsheet validation is local and document handling currently records metadata. Checkout, notice delivery, absence alerts and password recovery are simulations.

## Contract reconciliation before Laravel

- Match the mock view models to their normalized OpenAPI DTOs. The mocks often combine several resource reads into one view operation. Dashboard monthly trends, recent payments and school-day metadata require an explicit mapping or contract extension.
- Finalize file upload/download and expiration rules for reconciliation with the mock import and document forms.
- Bind state-changing calls to real idempotency keys and resource versions. Capture any approved contract changes in the OpenAPI file and decisions log before starting Laravel.
- Replace sample audience and role assignments with authoritative records and keep authorization server-side.
