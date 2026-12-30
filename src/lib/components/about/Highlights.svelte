<script>
  /** The /about scrapbook. layout.js decides what goes where; app.css (.scrap) draws it. */
  import HighlightItem from "./HighlightItem.svelte";
  import { layout } from "./layout.js";
  import { reveal } from "./reveal.js";

  let { label, items } = $props();
  const rows = $derived(layout(items));
</script>

<section aria-label={label}>
  {#each rows as row, i}
    <div use:reveal={i} class={["highlight-reveal", row.length > 1 && "scrap-shared"]}>
      {#each row as entry}
        <HighlightItem {entry} />
      {/each}
    </div>
  {/each}
</section>
