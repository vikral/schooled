# Students and admissions

## User stories

- As admin, I can track enquiries, review applications, enroll approved students, maintain guardian and document records, and preview spreadsheet imports.

## Business rules

Convert enquiry to application and approved application to student once; admission numbers are unique within school; validate section compatibility and year; accept XLSX and CSV with explicit column mapping, row errors, duplicate detection and preview before atomic commit; prevent repeat imports.

## Edge cases

Reject cross-school references and expired sessions. Handle stale records, duplicate submissions, invalid input and empty filtered results. On a write failure retain the form and show actionable feedback. Detect duplicate IDs within the file and against the school roster, blank required columns, unsupported files, and a changed roster between preview and commit.

## Screens and states

| Screen | Loading | Empty | Error | Populated |
| --- | --- | --- | --- | --- |
| Enquiries | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render enquiries with scoped data and authorized actions |
| Enquiry form | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render enquiry form with scoped data and authorized actions |
| Applications | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render applications with scoped data and authorized actions |
| Application review | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render application review with scoped data and authorized actions |
| Students | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render students with scoped data and authorized actions |
| Student profile | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render student profile with scoped data and authorized actions |
| Guardians | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render guardians with scoped data and authorized actions |
| Allocation | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render allocation with scoped data and authorized actions |
| Documents | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render documents with scoped data and authorized actions |
| Import upload | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render import upload with scoped data and authorized actions |
| Column mapping | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render column mapping with scoped data and authorized actions |
| Validation and preview | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render validation and preview with scoped data and authorized actions |
| Import result | Reserve layout and disable pending actions | Show a relevant empty message, blank form or no-selection prompt | Announce failure with retry or inline validation | Render import result with scoped data and authorized actions |

## Data model

All records have an ID and school scope unless public input. Foreign keys use the same school.

- `enquiries` fields: `name guardianName phone status`.
- `applications` fields: `enquiryId studentName status`.
- `students` fields: `name admissionNumber classId sectionId status`.
- `guardians` fields: `name relationship phone`.
- `allocations` fields: `studentId classId sectionId`.
- `documents` fields: `studentId filename mimeType`.
- `imports` fields: `filename status validRows invalidRows`.

## API endpoints

See [OpenAPI](../api/openapi.yaml). Paths below are relative to `/api/v1`.

- `/students/enquiries` — GET collection, POST create, GET detail, PATCH update.
- `/students/applications` — GET collection, POST create, GET detail, PATCH update.
- `/students/applications/{id}/enroll` — POST approved application enrollment.
- `/students/students` — GET collection, POST create, GET detail, PATCH update.
- `/students/students/{id}/guardians` — GET collection, POST create, GET detail, PATCH update.
- `/students/students/{id}/allocations` — GET collection, POST create, GET detail, PATCH update.
- `/students/students/{id}/documents` — GET collection, POST create, GET detail, PATCH update.
- `/students/imports/preview` — POST.
- `/students/imports/{id}/commit` — POST.

## Acceptance criteria

- Convert enquiry to application and approved application to student once; admission numbers are unique within school; validate section compatibility and year; accept XLSX and CSV with explicit column mapping, row errors, duplicate detection and preview before atomic commit; prevent repeat imports.
- Every screen exposes its defined states and all collections paginate.
- Tests exercise one successful flow, validation or retry, and a denied scope where applicable.
- Verify keyboard access and shell fit at 390px and 1360px.
