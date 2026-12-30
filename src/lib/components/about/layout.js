/**
 * Works out the /about scrapbook from data/highlights.js: which entries share a
 * row, where each entry's text goes, and how its prints lie. Everything follows
 * from how many photos and clips an entry has and their shapes. Deterministic, so
 * the server and the client draw the same page.
 *
 * A row of prints shares its width out by shape, so all of them come out the same
 * height. `sum` below (the shapes added up, width over height) is how wide a row is
 * for its height: four portrait photos make 3, one landscape photo 1.33.
 */

/** Two entries share a row up to this much, so the prints don't get small. */
const SHARED_MAX = 4.3;
/** ...and each must get this part of it, so its title has room. */
const SHARED_MIN_PART = 0.27;
/** From here on the prints fill the page under the text; below it, they sit beside it. */
const FULL_MIN = 2.6;
/** On phones, a set wider than this breaks into two rows. */
const PHONE_MAX = 2.3;
/** Widest the page's content gets, px (PageShell's `wide`). */
const CONTENT = 1088;

/** Titles render without a trailing period, whatever the data carries. */
export const stem = (text) => text.replace(/\.+\s*$/, "");

const add = (media) => media.reduce((total, m) => total + m.ar, 0);
const round = (v) => Math.round(v * 100) / 100;

/** Where to break a wide set into two rows on phones: as even as it gets. */
function phoneBreak(media) {
  if (add(media) <= PHONE_MAX) return media.length;
  let best = 1;
  const gap = (k) => Math.abs(add(media.slice(0, k)) - add(media.slice(k)));
  for (let k = 2; k < media.length; k++) if (gap(k) < gap(best)) best = k;
  return best;
}

export function layout(items) {
  let n = 0; // running number of the print, so each lies its own way
  const entries = items.map((item, index) => {
    const media = [
      ...(item.images ?? []).map((m) => ({ ...m, kind: "image" })),
      ...(item.videos ?? []).map((m) => ({ ...m, kind: "video" })),
    ].map((m) => {
      const { width, height } = m.crop ?? m;
      return { ...m, ar: width / height };
    });
    const sum = add(media);
    const first = item.when !== items[index - 1]?.when;
    return {
      item,
      index,
      sum,
      media,
      /** The year (or "Childhood") is printed once, by its first entry. */
      when: first ? item.when : null,
      alone: first && item.when !== items[index + 1]?.when,
      title: first && stem(item.title) === item.when ? null : stem(item.title),
      place: sum === 0 ? "bare" : sum >= FULL_MIN ? "full" : "beside",
      /** Share of the width the prints take when they sit beside the text. */
      part: Math.min(0.62, Math.max(0.28, sum * 0.33)),
    };
  });

  const fits = (a, b) => {
    const total = a.sum + b.sum;
    return (
      (a.item.when === b.item.when || (a.alone && b.alone)) &&
      total <= SHARED_MAX &&
      Math.min(a.sum, b.sum) / total >= SHARED_MIN_PART
    );
  };
  const rows = [];
  for (let i = 0; i < entries.length; i++) {
    const pair = entries[i].sum && entries[i + 1]?.sum && fits(entries[i], entries[i + 1]);
    rows.push(pair ? [entries[i], entries[++i]] : [entries[i]]);
  }

  for (const row of rows) {
    const total = add(row.map((e) => ({ ar: e.sum })));
    for (const e of row) {
      /** Laps over the bottom of the prints above, like the next page of the same year. */
      e.lap = e.place === "beside" && !e.when && entries[e.index - 1].place === "full";
      const split = phoneBreak(e.media);
      const top = add(e.media.slice(0, split));
      const narrow = e.place === "beside" ? e.part : 1; // each entry on its own, 640 to 1023 px
      const wide = row.length > 1 ? e.sum / total : narrow;
      const taped = e.index % 2 === 0 ? (e.index * 2 + 1) % e.media.length : -1;
      e.prints = e.media.map((m, i) => {
        const phone = m.ar / (i < split ? top : e.sum - top);
        const share = m.ar / e.sum;
        const lean = (0.8 + ((n * 37 + 11) % 21) / 10) / Math.max(1, m.ar); // a wide print swings further
        const print = {
          ...m,
          phone,
          low: i >= split, // second row on phones
          start: i === split,
          tilt: round(n % 2 ? lean : -lean),
          shift: ((n * 23 + 5) % 15) - 7,
          tape: i === taped ? { x: 28 + ((e.index * 17) % 45), r: ((e.index * 5 + 3) % 13) - 6 } : null,
          sizes: [
            `(min-width: 1152px) ${Math.round(CONTENT * wide * share)}px`,
            `(min-width: 1024px) ${Math.round(100 * wide * share)}vw`,
            `(min-width: 640px) ${Math.round(100 * narrow * share)}vw`,
            // app.css caps a phone row at 460px per unit of `sum`.
            `min(${Math.round(100 * phone)}vw, ${Math.round(460 * e.sum * phone)}px)`,
          ].join(", "),
        };
        n++;
        return print;
      });
    }
  }
  return rows;
}
