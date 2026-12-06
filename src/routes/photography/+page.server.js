import { error } from "@sveltejs/kit";
import { getPhotos } from "$lib/server/unsplash";

export const prerender = false;
/** Rebuild the page at most once an hour; see lib/server/unsplash.js for why
 *  the two underlying fetches cache on different clocks. */
export const config = { isr: { expiration: 3600 } };

export const load = async () => {
  const data = await getPhotos();
  // A 200 here would be stored for the full hour; an error is not, so the last
  // good copy keeps being served.
  if (data.error) error(503, data.error);
  return data;
};
