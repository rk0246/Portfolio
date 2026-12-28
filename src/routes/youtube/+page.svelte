<script>
  import PageShell from "$lib/components/PageShell.svelte";
  import VideoEmbed from "$lib/components/VideoEmbed.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { youtube } from "$data/youtube";
  import { site } from "$data/site";
  import { formatCount } from "$lib/format";

  let { data } = $props();
  const { featured, videos, stats } = $derived(data);

  /* Red while the entry is hovered (hover-capable devices only) or its play
     button has keyboard focus. Pressing play removes that button, so nothing
     stays red once the pointer leaves. */
  const titleHover = `transition-colors duration-150 group-hover:text-red
    group-has-[button:focus-visible]:text-red`;
</script>

<!-- Views and likes, when the API returned them. Renders nothing otherwise. -->
{#snippet statLine(s, className = "mt-3")}
  {#if s && (s.views != null || s.likes != null)}
    <p class="flex items-center gap-4 type-data {className}">
      {#if s.views != null}
        <span class="inline-flex items-center gap-1.5">
          <Icon name="eye" size={15} />
          {formatCount(s.views)}
          <span class="sr-only">views</span>
        </span>
      {/if}
      {#if s.likes != null}
        <span class="inline-flex items-center gap-1.5">
          <Icon name="heart" size={14} />
          {formatCount(s.likes)}
          <span class="sr-only">likes</span>
        </span>
      {/if}
    </p>
  {/if}
{/snippet}

<svelte:head>
  <title>{`YouTube — ${site.name}`}</title>
  <link rel="preconnect" href="https://img.youtube.com" />
</svelte:head>

<PageShell wide>
  <header class="grid gap-4 lg:grid-cols-[auto_minmax(0,42rem)] lg:justify-between lg:gap-16">
    <h1 class="type-display text-[clamp(2.25rem,7vw,4rem)]">YouTube</h1>
    <p class="type-lead text-muted">
      Shot-for-shot recreations of scenes from shows and movies on a $3.01 budget. Plus the
      occasional original short film whenever I feel inspired! The channel has
      {youtube.subscribers} subscribers and {youtube.views} views.
    </p>
  </header>

  <section class="mt-10 sm:mt-14 lg:mt-20">
    <h2 class="sr-only">Featured</h2>
    <article class="group">
      <div class="-mx-5 sm:mx-0"><VideoEmbed id={featured.id} title={featured.title} featured /></div>
      {#if featured.caption}
        <h3 class="mt-4 type-title {titleHover}">{featured.caption}</h3>
      {/if}
      {@render statLine(stats.get(featured.id))}
    </article>
  </section>

  {#if videos.length > 0}
    <section class="mt-10 sm:mt-14">
      <h2 class="sr-only">More videos</h2>
      <ul class="grid gap-5 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3">
        <!-- Index in the key as well as the id: the same video can legitimately
             appear twice. -->
        {#each videos as video, i (`${video.id}-${i}`)}
          <!-- Phones: thumbnail and title side by side, until it plays; then the
               player takes the full width. -->
          <li
            class="group flex items-center gap-4 max-sm:has-[iframe]:flex-col
              max-sm:has-[iframe]:items-stretch sm:block"
          >
            <div class="w-36 shrink-0 max-sm:has-[iframe]:w-full sm:w-full">
              <VideoEmbed id={video.id} title={video.title} />
            </div>
            <div class="min-w-0 sm:mt-3">
              {#if video.caption}
                <h3 class="text-base leading-[1.4] font-medium text-balance {titleHover}">
                  {video.caption}
                </h3>
              {/if}
              {@render statLine(stats.get(video.id), "mt-1.5")}
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <!-- The light theme's red in both themes: white on the dark theme's lighter
       red is 4.32:1. -->
  <a
    href={youtube.channelUrl}
    target="_blank"
    rel="noreferrer noopener"
    class="mt-12 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#c1121f] px-5 type-ui
      text-white transition-colors hover:bg-text hover:text-bg sm:mt-16"
  >
    <Icon name="youtube" size={16} />
    Subscribe on YouTube
    <Icon name="arrowUpRight" size={13} />
    <span class="sr-only">(opens in a new tab)</span>
  </a>
</PageShell>
