import { browser, dev } from "$app/environment";

// PostHog (US cloud). The project key is public by design: it ships to every
// visitor. The "defaults" date turns on page views for client-side navigations.
// Imported a second after load rather than up front: it is two thirds of the
// page's JavaScript and nothing on screen needs it.
// shortcut: a visit that ends within ~1 s of load is not counted; init earlier if bounces matter.
if (browser && !dev) {
  const start = () =>
    import("posthog-js").then(({ default: posthog }) =>
      posthog.init("phc_tdHyeYu5jha8ReNKKmomRsKUMK5gszkerJNFFN3tDNdj", {
        api_host: "https://us.i.posthog.com",
        defaults: "2025-05-24",
        respect_dnt: true, // the privacy page promises this
      }),
    );
  const later = () => setTimeout(start, 1000);
  if (document.readyState === "complete") later();
  else addEventListener("load", later, { once: true });
}

// Every page is static except /photography and /youtube, which opt out.
export const prerender = true;
