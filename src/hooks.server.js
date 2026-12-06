/** Preload the two font files every page paints with, on top of SvelteKit's
    default (js and css), so headings don't flash in a fallback font first. */
export const handle = ({ event, resolve }) =>
  resolve(event, {
    preload: ({ type, path }) =>
      type === "js" ||
      type === "css" ||
      (type === "font" &&
        /(inter-latin-opsz-normal|gasoek-one-latin-400-normal)\.[^.]+\.woff2$/.test(path)),
  });
