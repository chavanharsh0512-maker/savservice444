# SAV Service website

A 9-page static website plus an admin dashboard. No build step, no server needed.

Pages: index.html (Home), about.html, cctv.html, wifi.html, computers.html,
rentals.html, projects.html, faq.html, contact.html.
Shared files: style.css, app.js.

## Run it
Run `node server.js` and open `http://127.0.0.1:5500`.
The Node server serves the website and stores submitted enquiries in
`sav-service.db` using SQLite.

## Admin dashboard
Open `admin.html` for a browser-based content dashboard. The admin page can
update SAV Service's contact details and WhatsApp number on this browser.
Settings are stored in `localStorage`; they do not change other visitors or
other devices until saved through a real backend.
The dashboard also includes a static browser login screen for Sanjay. It is
not server authentication and must not be treated as secure access control.

## Edit contact details
Open app.js. The first lines hold a CONFIG object with the WhatsApp number,
phone, email, address, service areas and hours. After changing it, the pages
update on load. The pre-filled text inside the HTML files refreshes
automatically from CONFIG when the page opens.

## Contact form
The form checks the fields and opens WhatsApp with the message pre-filled.
It does not store enquiries on a server. To store leads you need a backend
or a form service.

## Fonts
Space Grotesk and DM Sans load from Google Fonts. Without internet the site
falls back to system fonts.

## Images
The hero and gallery images are drawn with SVG. To use real photos, replace
the art() output in app.js with <img> tags.

## 404 page
404.html is the "page not found" page. Netlify, Vercel and GitHub Pages use it
automatically. On Apache or cPanel, add this line to a file named .htaccess:

    ErrorDocument 404 /404.html

404.html loads its files from the site root (it uses <base href="/">), so host
the site at the root of a domain or subdomain.
