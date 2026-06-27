# Phase 1 Status

Last updated: 2026-05-09

Phase 1 is focused on making the current Firebase project safer, cleaner, and easier to operate before any larger rewrite.

## Ready

- Firebase Hosting serves the static app from `public`.
- Cloud Functions only exposes the client portal endpoint at `/api/clientPortal`.
- Razorpay and old gateway order/verify APIs have been removed.
- Payment sharing is now QR-based with separate IDFC and Kotak image assets.
- Audit logging is wired for client, file, folder, payment QR, reading, photo, and access-control actions.
- Role groundwork is present with owner/admin/staff/viewer permissions.
- Backup scripts exist for Firestore JSON export and Storage metadata inventory.
- Workspace hygiene tooling archives temporary `tmp_*` artifacts instead of deleting them.
- Phase 1 smoke checks validate required files, JavaScript syntax, Firebase rewrites, gateway cleanup, and core data assets.

## Operational Commands

Run the main smoke check:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\phase1_smoke_check.ps1
```

Run the full preflight bundle:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\phase1_preflight.ps1
```

Generate a local project health report:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\project_health_report.ps1
```

Archive temporary root artifacts:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\archive_temp_artifacts.ps1 -Apply
```

## Pending Later Phases

- Full automated browser regression suite for dashboard/client workflows.
- Scheduled backup automation after service-account credentials are provided.
- Stronger server-side APIs if the product moves toward a multi-user SaaS model.
- Dedicated invoicing/accounting module design and implementation.
