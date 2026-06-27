# Project Modules

This project now has a module-wise frontend structure for the admin dashboard while keeping the existing UI flow and Firebase logic the same.

## Dashboard Modules

- `public/js/modules/firebase-init.js`
  Shared Firebase initialization, Firestore/Storage references, and shared global state.

- `public/js/modules/ui.js`
  Theme toggle, section navigation, and logout flow.

- `public/js/modules/dashboard-home.js`
  Legacy payment migration and home dashboard metrics loading.

- `public/js/modules/clients.js`
  Client search, open client, client details, edit client, and payment add logic.

- `public/js/modules/storage.js`
  Client folder browsing, file uploads, portal sharing, and token generation.

- `public/js/modules/audio.js`
  Audio recording, waveform, upload, list, and delete logic.

- `public/js/modules/reports.js`
  Revenue report generation, chart rendering, CSV export, and custom date handling.

- `public/js/modules/birthdays-bulk.js`
  Birthday wishes and bulk WhatsApp/email messaging logic.

- `public/js/modules/client-assets.js`
  Client delete, registration export, photo update/delete, readings, and MatchMaking folder management.

- `public/js/modules/tasks.js`
  Task create/list/update/delete, task details popup, client autocomplete, and filters.

- `public/js/calendar.js`
  Calendar rendering and event click navigation.

## Current Intent

- Existing logic is preserved as much as possible.
- HTML button handlers still work with the same function names.
- Future extra work can now be done feature by feature instead of editing one large file.
