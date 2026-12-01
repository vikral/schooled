# Decisions log

- 2026-12-01. Import previews are atomic. An error in any row blocks the whole import, and the mock rechecks admission numbers before committing. The browser accepts the first XLSX worksheet or a CSV file, with a 5 MB and 2,000-row limit.

- 2026-12-01. Use the supplied School Management UI HTML export as the reference for admin dashboard, fee collection, parent home and teacher attendance. Extend its layout and the requested tokens to other screens. Repository `AGENTS.md` was absent.
