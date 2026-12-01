# Product

A multi-tenant school operations SaaS for Indian schools. Each school manages its own academic years, staff, students and guardians.

## Users

- Admin runs admissions, academic setup, communications, exams, timetable and school settings.
- Accountant configures and collects fees, monitors dues and reconciles receipts and adjustments.
- Teacher manages assigned classes, attendance, marks, communications and schedule.
- Parent switches between linked children, checks school records and pays outstanding fees.

## MVP

All eleven modules in [the build checklist](TODO.md) run against typed mock APIs. Seed one school with about 300 synthetic Indian students across classes 1–12, linked families and staff, plus a minimal second tenant fixture to test isolation. Use INR and Asia/Kolkata. Teacher and parent flows are phone-first. Verify all roles at 390px and 1360px.

## Out of scope

Laravel implementation, live payments, actual message sending, multi-school operator console, payroll, transport, library, and production storage. Browser demo sessions are not production security.
