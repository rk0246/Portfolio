/**
 * The channel, hand-picked. Order here is the order on the page — this is a
 * portfolio, so it leads with reach rather than recency.
 *
 * A video ID is the 11 characters after `v=` in a watch URL:
 * https://www.youtube.com/watch?v=uX6K3eavmFA  ->  "uX6K3eavmFA"
 *
 * Entries may also be a bare ID string. Prefer the { id, caption, title } form:
 * `caption` is the short line shown with the video; `title` is the full YouTube
 * title, used as the play button's accessible name and the embed's frame title. Nothing is fetched at build time — these
 * are plain IDs, and the page renders click-to-load thumbnails from them.
 * See src/lib/components/VideoEmbed.svelte.
 */
export const youtube = {
  channelUrl: "https://youtube.com/@ryankimyt",
  // Channel totals, typed in by hand (the API key only covers per-video stats).
  subscribers: "20K+",
  views: "4M+",

  featured: { id: "uX6K3eavmFA", caption: "Squid Game: Russian Roulette", title: "Squid Game Russian Roulette Scene on a $3.01 Budget" },

  videos: [
    { id: "KP7dhA6v8vY", caption: "Bloopers: Squid Game Russian Roulette", title: "Bloopers for Squid Game Russian Roulette Scene on a $3.01 budget" },
    { id: "Jy2jh5AumNQ", caption: "Gustavo Fring's death scene", title: "Gustavo Fring death scene but it’s a $3.01 budget" },
    { id: "rc8aFusOs40", caption: "Squid Game: the bread and lottery scene", title: "We Tried the Squid Game Bread Scene…It Went Horribly Wrong | Bread & Lottery Scene on a $3.01 Budget" },
    { id: "1Ll5LfCb8wk", caption: "Tuco meets Heisenberg", title: "Tuco meets Heisenberg but with a $3.01 budget" },
    { id: "B2ysqtfdjOk", caption: "American Psycho, but they're water snobs", title: "American Psycho but they're water snobs shot on a $3.01 budget" },
    { id: "aJYqBzc6neQ", caption: "Daredevil: the confession scene", title: "\"Bless Me Father For I Have Sinned\" | Daredevil Confession Scene on a $3.01 budget" },
    { id: "TAAPZj9TauE", caption: "Harvey Specter meets Mike Ross", title: "Harvey Specter Meets Mike Ross… on a $3.01 Budget" },
    { id: "1UX0rWJXwX0", caption: "Batman interrogates the Joker", title: "Batman Interrogates the Joker on a $3.01 Budget" },
    { id: "tJ9tGeszApk", caption: "Mamihlapinatapai (short film)", title: "Mamihlapinatapai | Short Film shot on a7iv" },
  ],
};
