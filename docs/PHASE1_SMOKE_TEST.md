# Phase 1 Smoke Test Checklist

Run this checklist before every production deploy.

## Automated Checks

From project root:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\phase1_smoke_check.ps1
```

Expected result: all checks pass.

For the broader operational check, use:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\phase1_preflight.ps1
```

## Manual Dashboard Checks

- Login with the admin account.
- Dashboard loads without console errors.
- Watches display correctly and stopwatch buttons work.
- Client list loads and search works.
- Open a client and confirm details render.
- Edit client details, save, refresh, and confirm values persist.
- Open client folders and confirm files are alphabetical.
- Create a MatchMaking subfolder and confirm it appears.
- Upload a file into Horoscope and MatchMaking subfolder.
- Move one file to another folder and confirm it appears there.
- Rename one file and confirm new name persists.
- Generate a QR share link for IDFC and open it.
- Generate a QR share link for Kotak and open it.
- Confirm QR image does not change based on amount.

## Manual Data Checks

- Ephemeris page loads 2026-2050 data.
- Panchang page loads 2026 data.
- Kundli report preview opens.
- Match Making report preview opens.
- Audio recorder can save one audio file without a selected PDF.
- Client portal link opens selected shared files.

## Deployment Checks

- No stale Razorpay functions exist.
- Only intended Cloud Function is exposed: `clientPortal`.
- Firestore rules compile.
- Storage rules compile.
- Hosting deploy completes.

## Known Deferred Items

- Browser `alert()` calls still exist and should be replaced with a unified toast component in a later Phase 1 pass.
- Some Firebase dependency audit warnings remain in Google dependency chain; do not run force downgrade without testing.
