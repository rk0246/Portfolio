<script>
  import PageShell from "$lib/components/PageShell.svelte";
  import Highlights from "$lib/components/about/Highlights.svelte";
  import Print from "$lib/components/about/Print.svelte";
  import { stem } from "$lib/components/about/layout.js";
  import { about } from "$data/about";
  import { highlights } from "$data/highlights";
  import { site } from "$data/site";
</script>

<svelte:head><title>{`About — ${site.name}`}</title></svelte:head>

<PageShell wide>
  <header class="about-open">
    <div>
      <h1 class="type-display">{stem(about.heading)}</h1>
      <div class="mt-6 max-w-[62ch] space-y-4 type-lead md:mt-9 md:space-y-5">
        {#each about.bio as paragraph}
          <!-- "10-person" stays on one line. -->
          <p>
            {#each paragraph.split(/(\d+-\w+)/) as part, i}{#if i % 2}<span class="whitespace-nowrap">{part}</span
                >{:else}{part}{/if}{/each}
          </p>
        {/each}
      </div>
    </div>

    <Print ar={about.portraitWidth / about.portraitHeight} tilt={1.6} tape={{ x: 50, r: -3 }}>
      <img
        src={about.portrait}
        alt={about.portraitAlt}
        width={about.portraitWidth}
        height={about.portraitHeight}
        fetchpriority="high"
      />
    </Print>
  </header>

  <Highlights label={about.highlightsLabel} items={highlights} />
</PageShell>
