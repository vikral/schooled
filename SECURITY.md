# Security policy

## Prototype warning

Schooled uses public fixture credentials, browser-memory sessions, in-memory mock APIs, and simulated integrations. It must not process real student, guardian, staff, credential, payment, attendance, health, or other school-private data.

## Reporting a vulnerability

The owner must add a monitored private address or enable GitHub private vulnerability reporting before public launch. Until then, contact the security/privacy owner in [CONTACTS.md](CONTACTS.md). Do not disclose vulnerabilities, secrets, or personal data in public issues. Include the affected component, synthetic-data reproduction, impact, and minimal proof of concept.

## Supported versions

No production release is supported. Security work targets the latest default-branch commit.

## Production requirements

Production needs server authentication and authorization, tenant isolation, session expiry/revocation, rate limits, appropriate CSRF/XSS controls, input/upload validation, secrets management, dependency scanning, audit logs, encryption, backup/recovery, retention/deletion rules, privacy review, and incident response. Payment, messaging, mapping, fonts, and file-storage providers require separate privacy/security review.

Frontend route guards are not a security boundary. The backend must derive school scope from verified identity and recheck role, teacher assignment, and guardian linkage for every operation.
