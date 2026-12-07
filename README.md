# Schooled

> Frontend prototype. Do not use real school or personal data.

Schooled is a standalone Angular 22 frontend for Indian schools. It runs on typed in-memory APIs and includes administrator, accountant, teacher, and parent workspaces.

> [!IMPORTANT]
> This is a demo, not a production school system. Authentication, payments, password recovery, notifications, files, and most persistence are simulated.

## Status

| Check | Result on 7 December 2026 |
| --- | --- |
| Production build | Pass |
| Unit tests | Pass: 15 files, 41 tests |
| ESLint | Fails: one known empty-interface rule violation |
| Backend | Not implemented; mock adapters are active |
| Production readiness | Prototype only |

See [AUDIT.md](AUDIT.md) for evidence, issues, risks, and confirmed strengths. The large [specs/TODO.md](specs/TODO.md) file is historical planning material and its checkbox state is not a reliable measure of current completion.

## Development server

Use a current Node.js LTS release compatible with Angular 22 and npm 11 (the lockfile records npm 11.17.0). Install dependencies and start the app:

```bash
npm ci
npm start
```

Open `http://localhost:4200/` and choose a role under **Try a demo account**. No environment variables are required.

Use school code `dps` or `demo`, password `SchoolDemo2026`, and one of:

| Role | Email | Home |
| --- | --- | --- |
| Administrator | `admin@schooled.test` | `/dashboard` |
| Accountant | `accountant@schooled.test` | `/fees` |
| Teacher | `teacher@schooled.test` | `/attendance` |
| Parent | `parent@schooled.test` | `/parent` |

Sessions and most mutations reset on reload. School branding is stored separately in browser `localStorage`.

## Architecture

Standalone route components consume domain interfaces from `src/app/core/api`. `app.config.ts` currently binds every interface token to a `Mock*Api`; production HTTP adapters can replace those bindings without rewriting feature components.

```text
src/app/
|-- app.ts                 shell, navigation, session, logout
|-- app.routes.ts          lazy routes and guards
|-- app.config.ts          mock adapter bindings
|-- core/
|   |-- access.ts          shared role/navigation map
|   |-- theme.ts           browser theme state
|   `-- api/               contracts and in-memory adapters
|-- features/              route-level product areas
`-- shared/ui/             reusable UI (pagination today)
```

```text
Route component -> injected domain interface -> current Mock*Api
                                         `----> future Http*Api
```

Frontend guards improve UX but are not a security boundary. A real backend must enforce tenant, role, assignment, and guardian scope on every operation.

## Feature map

| Feature | Responsibility | Roles |
| --- | --- | --- |
| Authentication/shell | Login, recovery, navigation, access denied, not found | Public/all |
| Dashboard | Metrics, trends, activity, student search | Admin |
| Students/admissions | Lists, profile, admissions lifecycle, spreadsheet import | Admin |
| Academics | Years, classes, sections, subjects, assignments | Intended admin; currently unreachable |
| Fees | Dues, collection, receipts, reversals, configuration, checkout | Admin/accountant/parent |
| Attendance | Marking, history, reports, absence alerts | Admin/teacher/parent |
| Notices/notifications | Compose, publish, delivery state, role inbox | Role-dependent |
| Parent portal | Child switcher, overview, contact details | Parent |
| Exams | Setup, marks, report cards, publishing | Admin/teacher/parent |
| Timetable | Class/teacher schedules, slots, substitutions | Admin/teacher/parent |
| Settings | School branding, users, templates, theme | Admin |
| Transport | Parent bus assignment and simulated live map | Parent |

Dashboard composes student, fee, and attendance APIs. Parent views compose parent, fee, notice, and transport data. Student/parent flows deep-link into fees, attendance, and exams. The Academics implementation exists but has no generated route; see A-01 in the audit.

## Building

To build the project run:

```bash
npm run build
```

This writes optimized output to `dist/schooled`. Configure hosting to serve `index.html` for unknown paths so Angular deep links work. Configure a base href when deploying below a domain subpath.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
npm test -- --watch=false
npm run lint
```

The current build and tests pass; lint has one documented failure. Run all three before a pull request.

## Data and backend integration

- Mock collections and typed contracts live in `src/app/core/api`.
- Most writes disappear after reload; branding uses `localStorage`.
- Money should remain integer paise until display.
- Checkout, recovery, delivery, alerts, documents, and vehicle movement are simulations.
- Imports accept CSV or the first XLSX worksheet, up to 5 MB and 2,000 rows, and commit atomically only when all rows are valid.

Backend work should start with [the handoff](specs/handoff-backend.md) and [OpenAPI contract](specs/api/openapi.yaml). Reconcile combined mock view models with HTTP DTOs before replacing each adapter binding.

## Documentation

- [Product scope](specs/00-product.md)
- [Architecture](specs/01-architecture.md)
- [Design foundation](specs/foundation.md)
- [Module specifications](specs/modules/)
- [Backend handoff](specs/handoff-backend.md)
- [OpenAPI](specs/api/openapi.yaml)
- [Decisions](specs/decisions.md)
- [Audit and known issues](AUDIT.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Contacts](CONTACTS.md)

## License

No license file is present. Until the owner selects one, treat the code as all rights reserved and do not assume permission for public reuse.
