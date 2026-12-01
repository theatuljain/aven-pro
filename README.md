# AvenPro

Website for the Universal Sports & Talent Federation (USTF). Current stage: prototype.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Admin panel: http://localhost:3000/admin

## Settings

Create `.env.local` in the project root (never commit it). Add the same values in the hosting dashboard.

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@HOST/avenpro
ADMIN_PASSWORD=a-long-password-for-the-admin-panel
```

## Admin records

- Admin > Pricing (or the competition editor) sets the exact number of members for a group entry.
- Admin > Certificates downloads participation certificates (PDF).
- Admin > Expenses keeps the money spent by AvenPro members, with a total for each member. It is saved in the database and is not shown on the website.
- Team member photos are uploaded in Admin > Website Content and saved in the database.

## Current limitations

- Gallery photos, banners and videos are stored only in the admin's browser.
- Payments are by UPI and are checked manually: the admin matches each UTR number and amount with the bank before approving.
- Set the receiving UPI ID in Admin > Website Content.
- Competition fees, rules, team and contact details start as sample data.
- The 30-minute payment limit is only a warning. Nothing is deleted automatically; the admin deletes unpaid or rejected entries in Admin > Registrations.

## Structure

- `src/lib` - types, sample data and the data store
- `src/components` - public website, registration and admin components
- `src/app` - routes
