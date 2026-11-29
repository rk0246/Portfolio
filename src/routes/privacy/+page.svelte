<script>
  import PageShell from "$lib/components/PageShell.svelte";
  import { site } from "$data/site";

  const sections = [
    {
      heading: "Analytics",
      body: "This site uses PostHog to see how it's used: which pages are visited, what gets clicked, how fast pages load, and roughly where visitors come from. PostHog sets a cookie to recognise repeat visits and may record anonymised replays of a session (mouse movement, clicks, scrolling). Text you type is masked. It is never used for ads.",
    },
    {
      heading: "Third parties",
      body: "The site is hosted on Vercel. Photos load from Unsplash, and video thumbnails load from YouTube; a YouTube video only loads its player once you press play. Each of these services can see your IP address and follows its own privacy policy.",
    },
    {
      heading: "What I don't do",
      body: "No ad trackers, no selling or sharing data, and no accounts or forms that collect personal information.",
    },
    {
      heading: "Opting out",
      body: "Blocking cookies or using a tracker blocker stops PostHog from recording your visit. The site works the same either way.",
    },
  ];
</script>

<svelte:head><title>{`Privacy — ${site.name}`}</title></svelte:head>

<PageShell title="Privacy" lede="The short version: anonymous analytics, nothing sold, no ads.">
  <div class="space-y-8">
    {#each sections as section (section.heading)}
      <section>
        <h2 class="type-heading">{section.heading}</h2>
        <p class="mt-2 type-body text-muted">{section.body}</p>
      </section>
    {/each}
    <section>
      <h2 class="type-heading">Questions</h2>
      <p class="mt-2 type-body text-muted">
        Email <a href="mailto:{site.email}" class="underline hover:text-red">{site.email}</a> and I'll
        delete anything tied to you.
      </p>
    </section>
  </div>
</PageShell>
