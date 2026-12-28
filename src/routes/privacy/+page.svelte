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
      body: "Using a tracker blocker or turning on your browser's Do Not Track setting stops PostHog from recording your visit. The site works the same either way.",
    },
  ];
</script>

<svelte:head><title>{`Privacy — ${site.name}`}</title></svelte:head>

<!-- Each heading beside its text from md up; the text column stays near 68
     characters. -->
{#snippet row(heading, body)}
  <section class="grid gap-2 md:grid-cols-[10rem_minmax(0,1fr)] md:gap-8">
    <h2 class="text-base leading-[1.65] font-semibold">{heading}</h2>
    <p class="max-w-lg type-body">{@render body()}</p>
  </section>
{/snippet}

<PageShell>
  <h1 class="type-title text-[28px]">Privacy</h1>
  <div class="mt-10 space-y-8">
    {#each sections as section (section.heading)}
      {#snippet body()}{section.body}{/snippet}
      {@render row(section.heading, body)}
    {/each}
    {#snippet questions()}
      Email <a href="mailto:{site.email}" class="underline hover:text-red">{site.email}</a> and I'll
      delete anything tied to you.
    {/snippet}
    {@render row("Questions", questions)}
  </div>
</PageShell>
