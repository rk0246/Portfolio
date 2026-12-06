/**
 * Unsplash's download-tracking endpoint, proxied.
 *
 * The API guidelines require a GET to a photo's download_location whenever a
 * visitor downloads it. That request has to carry the access key, and the key is
 * server-side only — .env.example is explicit that it is deliberately not
 * exposed to the browser, and lib/unsplash.js lives in $lib/server.
 * So the browser cannot make the call itself; it asks this route to.
 *
 * POST rather than GET because hitting it registers an event. Nothing about it
 * is safe to retry from a prefetch or a crawler.
 *
 * The photo id is the only thing taken from the request, and it is checked
 * against the API's id shape before being interpolated. Accepting a whole
 * download_location URL from the client would mean attaching our key to a URL
 * somebody else chose, which is an SSRF waiting to happen.
 *
 * The trade-off of rebuilding the URL from the id is that the `ixid` tracking
 * token on the original download_location is dropped. The endpoint is valid
 * without it and the download still registers against the photo; only
 * Unsplash's attribution of *which* listing sent the visitor is coarser.
 */

import { env } from "$env/dynamic/private";
import { isOwnPhoto } from "$lib/server/unsplash";

export const prerender = false;

/** Unsplash ids are short nanoid-style strings. */
const PHOTO_ID = /^[A-Za-z0-9_-]{5,32}$/;

// Every ping spends the same hourly Unsplash budget the photo page needs.
// shortcut: a per-instance ceiling, not a real rate limit; add a Vercel
// Firewall rule on /api/unsplash/download/* if this is ever hit in earnest.
const MAX_PINGS_PER_HOUR = 60;
let windowStart = 0;
let pings = 0;

export async function POST({ params, request, url }) {
  const { id } = params;

  if (!PHOTO_ID.test(id)) {
    return new Response(null, { status: 400 });
  }

  // Browsers always send Origin on a POST, so another site cannot drive this.
  if (request.headers.get("origin") !== url.origin) {
    return new Response(null, { status: 403 });
  }

  if (Date.now() - windowStart > 3_600_000) {
    windowStart = Date.now();
    pings = 0;
  }
  if (++pings > MAX_PINGS_PER_HOUR) {
    return new Response(null, { status: 429 });
  }

  const key = env.UNSPLASH_ACCESS_KEY;
  if (!key) {
    console.error("[unsplash] download ping skipped: UNSPLASH_ACCESS_KEY unset");
    return new Response(null, { status: 500 });
  }

  // Only this site's photos: the key must not count downloads for anyone else's.
  if (!(await isOwnPhoto(id).catch(() => false))) {
    return new Response(null, { status: 404 });
  }

  try {
    const res = await fetch(`https://api.unsplash.com/photos/${id}/download`, {
      headers: {
        Authorization: `Client-ID ${key}`,
        "Accept-Version": "v1",
      },
      // The visitor's download waits on this ping.
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.error(`[unsplash] download ping ${id} → ${res.status}`);
      return new Response(null, { status: 502 });
    }

    // Unsplash replies with a url to fetch. The client already has one it can
    // use, so there is nothing to pass back — only that the ping landed.
    return new Response(null, { status: 204 });
  } catch (err) {
    console.error(`[unsplash] download ping ${id} failed: ${err.message}`);
    return new Response(null, { status: 502 });
  }
}
