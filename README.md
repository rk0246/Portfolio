# Portfolio

Ryan Kim's personal site. The home page is a name over a koi pond drawn on a
canvas; a dock at the bottom links to the other pages.

SvelteKit 2, Svelte 5, Tailwind CSS v4, Vite, hosted on Vercel. Plain JavaScript,
checked with `svelte-check`.

```bash
npm install
cp .env.example .env.local   # optional, see Environment variables
npm run dev                  # http://localhost:3000
```

## Routes

| Route | What it is | Rendering |
|---|---|---|
| `/` | The name, the koi pond, the dock | static |
| `/about` | Bio and the highlights timeline | static |
| `/resume` | Resume and the PDF download | static |
| `/photography` | Photos from Unsplash, with a location filter and lightbox | server, cached 1 hour |
| `/youtube` | Hand-picked videos that load the player on click | server, cached 1 hour |
| `/projects` | "Coming soon" page | static |
| `/contact` | Email and social links | static |
| `/privacy` | What the site collects | static |
| `/api/unsplash/download/[id]` | Registers a photo download with Unsplash | server |

Any other URL gets `src/routes/+error.svelte`, which has the pond too.

## Content

Page text and links live in `data/`, imported as `$data/...`.

| File | Holds |
|---|---|
| `data/site.js` | Name, role, status line, location, email, social links, PDF path |
| `data/about.js` | Bio and portrait |
| `data/highlights.js` | The highlights timeline on `/about` |
| `data/resume.js` | Education, experience, projects, skills |
| `data/youtube.js` | Channel link and totals, video IDs, captions, full titles |
| `data/nav.js` | The dock's pages, in order |
| `data/interests.js` | "Outside of work" tiles, not shown on any page yet |

The YouTube totals are typed in by hand. The bio, the resume and `data/youtube.js`
each state them, so update all three together. The privacy and photography text is
in those pages' own `+page.svelte` files.

To add a page, create `src/routes/<name>/+page.svelte` and add an entry to
`data/nav.js`.

To add a highlight photo, put the original in `static/about/`, add it to
`data/highlights.js`, and run `npm run about-images`. The page loads the WebP copies
that script makes, so a photo without them shows as broken.

The resume PDF is `static/resume.pdf`.

## Environment variables

Both keys are read on the server only and never reach the browser. The site runs
without them. For local use put them in `.env.local`; for the live site, set them in
the Vercel project.

| Variable | Used for | Without it |
|---|---|---|
| `UNSPLASH_ACCESS_KEY` | Photos on `/photography` | That page shows an error |
| `YOUTUBE_API_KEY` | View and like counts on `/youtube` | The counts are left out |
| `UNSPLASH_MAX_PHOTOS` | Optional limit on how many photos to fetch | Up to 180 photos are fetched |

## Photography

`/photography` shows whatever is on the Unsplash account `ryankim246`. The location
filter comes from each photo's location tag on Unsplash; short labels for the filter
are in `src/lib/locations.js`.

Unsplash leaves camera settings and location out of its list response, so each photo
needs its own request. The list is cached for 1 hour and each photo's details for 24
hours, in memory per server instance (`src/lib/server/cache.js`). A cold start with
100 photos costs about 104 requests. An Unsplash Demo key allows 50 per hour, so set
`UNSPLASH_MAX_PHOTOS=30` until the app has Production access.

Unsplash's guidelines require the credit under every photo, images loaded from
their servers rather than copied, and a tracking request for each download.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build locally |
| `npm run check` | `svelte-check` |
| `npm run about-images` | Make the WebP copies of the photos in `static/about/` |
| `npm run photos` | Turn local originals in `photos-src/` into `data/photos.js`; left from before Unsplash, no page uses it |
| `node --test src/lib/server/cache.test.js` | Test the server cache |
| `node scripts/perf-home.mjs` | Frame times of the koi pond |
| `node scripts/perf-lighthouse.mjs` | Lighthouse runs |
| `node scripts/perf-shots.mjs <outDir>` | Screenshots of the pages, light and dark |

The `perf-*` scripts drive an installed copy of Chrome and expect a server on
`http://localhost:3100`, or the URL you pass.

## Styling

Design tokens are in the `@theme` block at the top of `src/app.css`; the dark theme
changes the same variables under `html[data-theme="dark"]`, so there are no `dark:`
classes. Below the tokens are the type styles (`type-display`, `type-title`,
`type-body` and so on).

- Type: Gasoek One for the home page name and the large page titles, Inter for
  everything else.
- Color: black, white and gray, with red as the only accent.
- Radii: 6px (`rounded-lg`), 14px (`rounded-xl`) and `rounded-full`. Photos have
  square or nearly square corners.
- Motion: use one curve (`--ease-tile`), 150ms for color and 280ms for movement. The
  dock, the pond controls and `/projects` still have a few older durations. Reduced
  motion turns off the name's drift and the page transitions, makes other transitions
  instant, and slows the koi.

`src/lib/components/PageShell.svelte` sets the margins on every page except home. The
koi simulation is `src/lib/components/home/pond.js`.

## Privacy and security

PostHog analytics starts in `src/routes/+layout.js`, in production only, and respects
Do Not Track. The content security policy is in `svelte.config.js` and the other
headers are in `vercel.json`. A new outside host for images, scripts or requests has to
be added to that policy.
