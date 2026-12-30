<script>
  /**
   * Every error page, 404 included: the home page's koi pond with a short
   * message on top. Feeding and startling work here too, since the pond reads
   * the pointer from the window.
   */
  import { page } from "$app/state";
  import KoiPond from "$lib/components/home/KoiPond.svelte";
  import { site } from "$data/site";

  const notFound = $derived(page.status === 404);
</script>

<svelte:head><title>{`${notFound ? "Not found" : "Error"} — ${site.name}`}</title></svelte:head>

<KoiPond />

<div class="relative z-[1] flex min-h-dvh flex-col items-center justify-center px-5 pb-28 text-center">
  <p class="type-display text-[clamp(4rem,18vw,9rem)] leading-none">{page.status}</p>
  <h1 class="mt-6 type-title">
    {notFound ? "This one swam off." : "Something went wrong."}
  </h1>
  <p class="mt-3 max-w-md type-body text-muted">
    {notFound
      ? "There's no page here. The koi are still around, though."
      : (page.error?.message ?? "Try again in a minute.")}
  </p>
  <a
    href="/"
    class="mt-8 inline-flex items-center rounded-xl border border-border bg-surface px-4 py-2.5 type-ui
      transition-[border-color,color,transform] duration-150 ease-[var(--ease-tile)]
      hover:-translate-y-0.5 hover:border-red hover:text-red"
  >
    Back to the pond
  </a>
</div>
