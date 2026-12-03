# Bharat Patni Astrologer public website

The public site is a pre-rendered English and Hindi website on Firebase Hosting project `astrology-automation`, site `bharat-patni-public`. Its source is `scripts/build-public-site.cjs`, plus the browser assets and generated pages in `public-site/`. The public site has no package installation step or runtime secrets. Its celestial wheel uses CSS perspective and depth with a small local JavaScript enhancement. CSS supplies the static composition, including for reduced-motion and slow-refresh devices.

## Build and verify

From the repository root in PowerShell:

```powershell
node scripts/build-public-site.cjs
.\firebase.cmd hosting:channel:deploy redesign-20261203 --expires 7d --project astrology-automation --config firebase.public-site.json --non-interactive
node tests/public-site.cjs <preview-url> <optional-screenshot-directory>
```

The portrait files are committed as optimized WebP assets. To update them, pass the original portrait to `scripts/build-public-portraits.py` with Python and Pillow. The script makes responsive sizes, a thumbnail and the Open Graph image. Keep the original outside the deployment directory.

The checks use Playwright with installed Chrome. Set `PUBLIC_BROWSER=msedge` for Edge. The iPhone screenshot uses Chrome device emulation. The checks cover both languages and 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixel layout widths.

## Release and rollback

After validating the preview, clone its exact Firebase Hosting version to the live channel:

```powershell
.\firebase.cmd hosting:clone bharat-patni-public:redesign-20261203 bharat-patni-public:live --project astrology-automation --non-interactive
```

Run the same browser checks against `https://www.bharatpatni.com/`. Verify the apex HTTP 301 preserves the requested path and returns the canonical HTTPS hostname. The default Firebase Hosting URL is also available. The release affects the public Hosting site only.

For a content rollback, select the previous release in the public site's Firebase Hosting release history and choose **Roll back**. The pre-change files, full Hostinger DNS export and original Firebase custom domain settings are in `D:/Astro/operations-backups/public-site-before-20261203-210416/`. Domain routing is managed separately through Firebase custom domains. Hostinger remains authoritative for DNS.

## Bookings, payments and contact

Bookings and payments go to the existing customer portal at `https://astrology-automation.web.app/welcome.html`. The customer portal requires a verified account to submit bookings. The office confirms the appointment and fees and issues payment instructions. The public site has no card fields, data writes, Firebase SDK or new Firestore permissions. Birth-time suggestion enquiries go directly to the office because the existing booking form expects an exact time. The contact form opens an email draft and Google Maps loads only when expanded.

The portal is English-only and anonymous visitors may need to select the service again. Preferences for appointment date and consultation method go in the existing notes field. A live authenticated booking, payment transaction, availability confirmation and email delivery require operational verification by the office.

## Maintenance

Update service and legal text in both languages in the generator, regenerate the pages and rerun the checks. Keep the public pages and the linked customer portal's terminology and behaviour aligned. Check the Firebase custom-domain certificate status, Search Console reports and the sitemap after changes that affect routing.
