# SAV Service website

Static HTML pages and styles are served directly by Vercel. The `/api` directory
contains Node.js Functions for enquiries, settings and administrator sessions.
PostgreSQL is provided by Neon; local development keeps using SQLite.

Pages: `index.html`, `about.html`, `cctv.html`, `wifi.html`, `computers.html`,
`rentals.html`, `projects.html`, `faq.html`, `contact.html`, and `admin.html`.

## Vercel deployment

1. Import this GitHub repository into Vercel. Use the repository root as the
   project root and the "Other" framework preset; no build command or output
   directory is needed.
2. Create a Neon PostgreSQL database and run [`db/schema.sql`](db/schema.sql)
   once in its SQL editor.
3. Add these environment variables in Vercel for Production (and Preview if
   needed):
   - `DATABASE_URL`: the Neon connection string.
   - `ADMIN_PASSWORD_HASH`: output from `npm run hash-password`. Choose a new,
     unique password with at least 16 characters; do not reuse the old
     browser-only password.
   - `ADMIN_SESSION_SECRET`: generate with
     `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
4. Deploy. Visit `/admin.html` to sign in.

The admin password is verified by a serverless function. Successful sign-in
sets a signed, HTTP-only, same-site cookie that expires after eight hours.
Enquiry listing and website settings require this session. Public contact
details come from the database, and changes made in Site settings apply to all
visitors.

## Local development

Install dependencies, create `.env.local` from `.env.example`, and set the
password hash and session secret. The local server uses SQLite, so it does not
need `DATABASE_URL`; that variable is required by Vercel Functions.

```sh
npm install
npm run hash-password
npm start
```

Open `http://127.0.0.1:5500`. The local server stores enquiries and settings in
the ignored `sav-service.db`; the Vercel Functions store them in Neon. Run
`npm test` for the focused authentication checks.

## Notes

- The previous `sav-service.db` file is local-only and is not included in
  deployments. Existing local enquiries are not migrated to Neon.
- Fonts load from Google Fonts and fall back to system fonts offline.
- The hero and gallery artwork is generated with SVG in `app.js`.
