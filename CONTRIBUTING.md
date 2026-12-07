# Contributing

Schooled is currently a frontend prototype. Keep all data synthetic.

## Setup and workflow

```bash
npm ci
npm start
```

No environment variables are currently required. Check [AUDIT.md](AUDIT.md), the relevant module spec, and existing issues before changing behavior. Work on a focused branch, add tests, and open a pull request describing the problem, solution, affected roles/routes, and API impact.

Before a pull request, run:

```bash
npm run lint
npm test -- --watch=false
npm run build
```

## Engineering conventions

- Use standalone Angular components, strict TypeScript, signals, and lazy routes.
- Consume typed `core/api` interfaces; do not access fixture collections from components.
- Derive tenant scope from verified identity in production. Never trust client `school_id` values.
- Store money as integer paise and format at display time.
- Keep pagination 1-based and sorting stable; reset pages after filter changes.
- Follow Prettier and ESLint. Extract shared primitives when behavior truly repeats.

## Accessibility and responsive checks

Test keyboard operation, focus, labels, error announcements, reduced motion, and loading/empty/error states. Check relevant screens around 390 px and 1360 px. Aim for 44 px targets. Tables need captions and scoped headers. Dialogs/drawers need focus entry, containment, Escape close, and focus return.

## Contracts and docs

Update `specs/api/openapi.yaml` for approved HTTP contract changes, `specs/decisions.md` for durable decisions, and the affected module spec. Keep the backend handoff aligned. Do not treat the old TODO checkbox state as current without reconciling it.

## Pull-request checklist

- [ ] No real or sensitive school data was added.
- [ ] Affected roles and tenant boundaries were considered.
- [ ] Tests cover main, failure, and permission paths where relevant.
- [ ] Keyboard and responsive behavior were checked for UI changes.
- [ ] Lint, tests, and production build pass.
- [ ] Specs, OpenAPI, and docs match changed behavior.
