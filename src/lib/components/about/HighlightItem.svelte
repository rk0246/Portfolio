<script>
  /** One entry as layout.js placed it: its text, then its prints. */
  import PolaroidVideo from "./PolaroidVideo.svelte";
  import Print from "./Print.svelte";

  let { entry } = $props();
  const item = $derived(entry.item);
  const webp = (src, width) => src.replace(/\.\w+$/, `-${width}.webp`);
</script>

<article
  class={["scrap", `scrap-${entry.place}`, entry.lap && "scrap-lap"]}
  style:--sum={entry.sum}
  style:--count={entry.prints.length}
  style:--part="{entry.part * 100}%"
>
  <div class="scrap-text">
    {#if entry.when}
      <h2 class={/^\d/.test(entry.when) ? "scrap-year" : "scrap-word"}>{entry.when}</h2>
    {/if}
    <div>
      {#if entry.title}<h3 class="type-title text-balance">{entry.title}</h3>{/if}
      <p class="scrap-caption">{item.body}</p>
      {#if item.link}
        <a href={item.link.href} class="mt-3 inline-block type-ui transition-colors hover:text-red">
          {item.link.label} <span aria-hidden="true">→</span>
        </a>
      {/if}
    </div>
  </div>

  {#if entry.prints.length}
    <div class="scrap-prints">
      {#each entry.prints as p}
        <Print
          ar={p.ar}
          tilt={p.tilt}
          shift={p.shift}
          tape={p.tape}
          class={[p.kind === "video" && "print-video", p.low && "print-low", p.start && "print-start"]}
          style="--phone: {p.phone * 100}%"
        >
          {#if p.kind === "video"}
            <PolaroidVideo video={p} />
          {:else}
            <!-- `npm run about-images` makes the two WebP copies. -->
            <img
              src={webp(p.src, 960)}
              srcset="{webp(p.src, 480)} 480w, {webp(p.src, 960)} 960w"
              sizes={p.sizes}
              alt={p.alt}
              width={p.width}
              height={p.height}
              loading="lazy"
              decoding="async"
            />
          {/if}
        </Print>
      {/each}
    </div>
  {/if}
</article>
