<script>
  import "@fontsource-variable/inter/opsz.css";
  import "@fontsource/gasoek-one/latin-400.css";
  import "../app.css";
  import { fly } from "svelte/transition";
  import { quintOut } from "svelte/easing"; // the same curve as --ease-tile
  import { prefersReducedMotion } from "svelte/motion";
  import { page } from "$app/state";
  import Dock from "$lib/components/Dock.svelte";
  import { site } from "$data/site";

  let { children } = $props();
</script>

<svelte:head>
  <title>{`${site.name} — ${site.role}`}</title>
</svelte:head>

<a
  href="#main"
  class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60]
    focus:rounded-lg focus:border focus:border-border focus:bg-surface
    focus:px-4 focus:py-2 focus:text-sm"
>
  Skip to content
</a>

<!-- Dock clearance lives in PageShell / the home page rather than here — the
     home canvas is exactly one viewport tall and must not inherit padding
     that would give it a scrollbar. -->
<main id="main">
  <!-- A short fade-and-rise on every route change. Enter-only, so the old
       page never lingers. Svelte transitions run through element.animate(),
       which the reduced-motion rule in app.css cannot reach, hence the check. -->
  {#key page.url.pathname}
    <div in:fly={{ y: 8, duration: prefersReducedMotion.current ? 0 : 280, easing: quintOut }}>
      {@render children()}
    </div>
  {/key}
</main>

<Dock />
