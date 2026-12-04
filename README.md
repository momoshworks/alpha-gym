# Alpha Club — Mahallat Al-Ziyad

Official website for **Alpha Club**, a men's strength & performance gym in Mahallat Al-Ziyad, Samannoud Center, Gharbia, Egypt.

Built with React 19 + Vite. Deployed to GitHub Pages via GitHub Actions.

## Features

- Bilingual UI (English / العربية) with automatic RTL layout switching
- Responsive hero carousel, training slideshow, gallery and testimonials
- Membership plans with WhatsApp subscription links
- Class listings with category filters and free-trial signup
- Member QR pass, subscription expiry calculations and WhatsApp renewal reminders
- Admin portal for members, subscriptions, logs and promotional offers
- Signup lead capture with local fallback and Cloudflare Worker sync
- SEO metadata, JSON-LD structured data, sitemap and robots.txt

## Getting started

```bash
npm install
npm run dev
```

Open <http://localhost:5173>.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Build the production site into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint |

## Configuration

- `VITE_CLOUDFLARE_API_URL` — optional override for the signup/member API. Defaults to the Cloudflare Worker defined in `src/utils/cloudDb.js`.
- WhatsApp admin number is defined in `src/utils/subscriptionUtils.js`.
- Site URL used for canonical, Open Graph, sitemap and robots is `https://momoshworks.github.io/alpha-gym/` (update it in `index.html`, `public/sitemap.xml` and `public/robots.txt` if the deployment URL changes).

## Project structure

```
src/
  components/     UI sections, pages, modals and admin dashboard
  data/           Club content, offers, plans, classes and translations
  utils/          Cloud DB helpers and subscription/WhatsApp utilities
  index.css       Global design system and responsive styles
public/           Static assets, favicon, robots.txt and sitemap.xml
.github/workflows Deploy workflow for GitHub Pages
```

## Deployment

Pushes to `main` trigger `.github/workflows/deploy.yml`, which builds the site and publishes `dist/` to GitHub Pages. The Vite config uses `base: './'` so assets resolve correctly from the Pages subpath.
