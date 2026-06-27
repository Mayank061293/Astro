# Bharat Patni Astrologer Enterprise Upgrade Roadmap

## Recommendation

Keep the product on Firebase for the next stabilization phase. Do not migrate to Laravel immediately.

Firebase is already serving the current dashboard, client storage, QR payment sharing, registration, ephemeris data, and report workflows. A Laravel migration would be useful later if the product needs a full server-rendered admin suite, relational accounting, multi-branch staff permissions, complex invoice ledgers, or on-premise hosting. Right now, the fastest enterprise-grade path is to harden the existing Firebase product, reduce legacy code, and add operational controls.

## Product Standard

Target feel: Oracle-style business application.

- Stable modules with predictable navigation.
- No hidden failures; every important action should show a clear status.
- Role-based access for admin, operator, accountant, and viewer.
- Audit trail for client edits, file moves, invoice changes, and payments.
- Data exports and backups for every business-critical collection.
- Consistent typography, spacing, and forms.
- Small API surface with only live features exposed.

## Current Stack

- Frontend: static HTML, CSS, and module-based browser JavaScript.
- Backend: Firebase Auth, Firestore, Firebase Storage, Cloud Functions.
- Hosting: Firebase Hosting.
- Local automation bridge: Python scripts for Astro Office/report support.
- Data assets: ephemeris JSON through 2050, panchang 2026 JSON/PDF, payment QR images.

## Phase 1: Stabilize Existing Product

Status: in progress.

- Done: removed unused gateway APIs and dependencies.
- Done: deleted stale public Cloud Functions not used by the frontend.
- Done: kept QR-only payment sharing simple and reliable.
- Done: made client folder lists and file lists alphabetical in active folder views.
- Done: improved MatchMaking subfolder creation and file upload failure visibility.
- Done: added cache-busting whenever dashboard modules change.
- Done: added Phase 1 smoke-test checklist and local smoke-check script.
- Next: replace browser `alert()` calls with a unified toast/status component.
- Done: added audit log helper and Firestore rules for critical write actions.
- Done: wired audit logs into client updates, payment QR creation, file uploads, file moves, file/folder rename/delete, photo changes, reading count changes, and MatchMaking folder creation.
- Next: expose an Audit Log viewer inside the admin dashboard.

## Phase 2: Enterprise Controls

- Add roles: owner, admin, accountant, assistant.
- Add audit logs for every write action.
- Add soft-delete/archive for clients and files before permanent delete.
- Add invoice numbering and receipt numbering sequence.
- Add CSV/PDF exports for invoices, ledgers, clients, and tasks.
- Add backup scripts for Firestore and Storage metadata.

## Phase 3: Business Modules

- Accounting ledger with invoice, receipt, due, write-off, refund, and adjustment entries.
- Client lifecycle pipeline from registration to consultation to delivered report.
- Report production tracker for Kundli, MatchMaking, Panchang, Muhurat, and Astro Office PDFs.
- Template-driven WhatsApp/email messages.
- Staff task board with due dates and payment status.

## Phase 4: Laravel Decision Gate

Move to Laravel only if at least two of these become true:

- Accounting needs relational reporting that becomes painful in Firestore.
- Multiple staff roles need complex permission screens and server-side enforcement.
- You need self-hosting or a dedicated VPS with SQL backup policies.
- You need a single backend for web, mobile, staff panel, and customer portal.
- You want server-rendered invoice/report PDFs generated fully backend-side.

If Laravel is chosen later, keep Firebase Storage only for large files or migrate files to S3-compatible storage. Use MySQL/PostgreSQL for clients, invoices, tasks, payments, audit logs, and folder metadata.

## Immediate Next Upgrades

- Add audit log collection and helper function.
- Add role field to admin users.
- Convert browser `alert()` calls into a unified toast/status component.
- Add module smoke-test script and release checklist.
- Remove temporary root screenshots from the production workspace after archiving.
