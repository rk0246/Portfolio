import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import adapter from "@sveltejs/adapter-vercel";

// The inline theme script in app.html has to be allowed by hash. Computed from
// the file itself, so editing that script can never silently break the policy.
const sha256 = (text) => `sha256-${createHash("sha256").update(text).digest("base64")}`;
const themeScript = readFileSync("src/app.html", "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];
// Browsers hash the script with LF line endings, whatever the checkout has.
const themeScriptHash = sha256(themeScript.replace(/\r\n/g, "\n"));
// Svelte server-renders <img onload/onerror> with this exact inline handler so
// events that fire before hydration are not lost (VideoEmbed's thumbnails).
const svelteEventCapture = sha256("this.__e=event");

/** @type {import('@sveltejs/kit').Config} */
export default {
  kit: {
    adapter: adapter(),
    // data/ stays at the repo root: scripts/photos.mjs writes into it.
    alias: { $data: "data" },
    // "hash", not "auto": /photography and /youtube are cached for an hour, and
    // a nonce frozen into a cached page is no protection.
    csp: {
      mode: "hash",
      directives: {
        "default-src": ["self"],
        // PostHog loads its recorder and other extensions from its assets host.
        "script-src": ["self", themeScriptHash, "https://us-assets.i.posthog.com"],
        "script-src-attr": ["unsafe-hashes", svelteEventCapture],
        // Svelte's style: directives and the blur placeholders are inline styles.
        "style-src": ["self", "unsafe-inline"],
        "img-src": ["self", "data:", "https://images.unsplash.com", "https://img.youtube.com"],
        "font-src": ["self"],
        "media-src": ["self"],
        // images.unsplash.com: the lightbox download fetches the file.
        "connect-src": [
          "self",
          "https://us.i.posthog.com",
          "https://us-assets.i.posthog.com",
          "https://images.unsplash.com",
        ],
        "frame-src": ["https://www.youtube.com"],
        "worker-src": ["self", "blob:"], // PostHog's recorder runs in a blob worker
        "object-src": ["none"],
        "base-uri": ["self"],
        "form-action": ["self"],
        "frame-ancestors": ["none"],
      },
    },
  },
};
