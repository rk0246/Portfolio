/**
 * /about — every word on the page lives here.
 *
 * `src/routes/about/+page.svelte` only lays these values out; it hardcodes no copy. Edit
 * the bio or rename a label — the page follows without
 * any change to the component.
 *
 * On periods: headings render without a trailing period;
 * write them with or without one — the page strips it.
 */
export const about = {
  heading: "Ryan Kim",
  /* One string per paragraph. */
  bio: [
    "I'm a business student at Carnegie Mellon from Los Angeles, concentrating in AI with a minor in Information Systems. I lead a 10-person product analytics and go-to-market team at ScottyLabs, and I run a YouTube channel with 20K+ subscribers and 4M+ views.",
    "Outside of work, I play golf, soccer, and baseball, and I'm into photography and cardistry.",
  ],
  /* Path is relative to /static. Swap the file or change this string to
     change the headshot; `portraitAlt` is what screen readers announce.
     The dimensions must match the file's real pixel size — the page renders
     at a fixed width and derives the height from this ratio, so a wrong pair
     here shows up as a stretched photo. */
  portrait: "/images/portrait.webp",
  portraitAlt: "Ryan Kim",
  portraitWidth: 520,
  portraitHeight: 693,
  /* Entries for the Highlights scrapbook live in data/highlights.js. */
  highlightsLabel: "HIGHLIGHTS",
  /* Its tiles live in data/interests.js. The page does not show either yet. */
  outsideOfWorkLabel: "OUTSIDE OF WORK",
};
