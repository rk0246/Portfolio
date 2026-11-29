import { browser, dev } from "$app/environment";
import posthog from "posthog-js";

// PostHog (US cloud). The project key is public by design: it ships to every
// visitor. The "defaults" date turns on page views for client-side navigations.
if (browser && !dev) {
  posthog.init("phc_tdHyeYu5jha8ReNKKmomRsKUMK5gszkerJNFFN3tDNdj", {
    api_host: "https://us.i.posthog.com",
    defaults: "2025-05-24",
  });
}

// Every page is static except /photography and /youtube, which opt out.
export const prerender = true;
