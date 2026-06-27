# Backup and Recovery

## Firestore Backup

Use the Phase 1 backup script to export critical Firestore collections into timestamped JSON files.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\firestore_backup.ps1
```

Output path:

```text
scripts/backups/firestore-YYYY-MM-DDTHH-MM-SS/
```

The folder contains one JSON file per collection plus `manifest.json`.

## Credentials

The backup script needs Firebase Admin credentials.

Use one of these options:

- Set `GOOGLE_APPLICATION_CREDENTIALS` to a Firebase service account JSON file.
- Place a service account file at `scripts/service-account.json`.

Do not commit service account JSON files.

## Default Collections

- `clients`
- `tasks`
- `invoices`
- `paymentRequests`
- `auditLogs`
- `fileAudioLinks`
- `matchMakingReports`
- `registrationRequests`
- `notifications`
- `adminUsers`

## Export Selected Collections

```powershell
powershell -ExecutionPolicy Bypass -File scripts\firestore_backup.ps1 clients tasks invoices
```

## Storage Inventory Backup

Use this to export a metadata-only inventory of Firebase Storage paths. It does not download file bytes, so it is safe for large client folders.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\storage_inventory_backup.ps1
```

Output path:

```text
scripts/backups/storage-inventory-YYYY-MM-DDTHH-MM-SS/
```

Default prefixes:

- `clients/`
- `reports/`
- `registration-requests/`

Export selected prefixes:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\storage_inventory_backup.ps1 clients/Bharat%20Patni/ reports/
```

## Recovery Policy

- Keep at least one backup before large imports, storage migrations, or rule changes.
- Store important backup folders outside the project as well, for example OneDrive or external drive.
- Restore should be done manually and carefully collection-by-collection. Do not bulk restore over live data without checking the manifest first.
- Storage inventory is not a file-content backup. Use it to verify expected files, paths, sizes, and metadata before/after migrations.
