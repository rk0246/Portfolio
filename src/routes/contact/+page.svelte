<script>
  import PageShell from "$lib/components/PageShell.svelte";
  import BrandIcon from "$lib/components/BrandIcon.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { site } from "$data/site";
</script>

<svelte:head><title>{`Contact — ${site.name}`}</title></svelte:head>

<PageShell wide>
  <h1 class="text-[clamp(1.5rem,7.6vw,5rem)] leading-tight font-semibold tracking-[-0.04em]">
    <a
      href="mailto:{site.email}"
      class="inline-flex items-baseline gap-3 transition-colors hover:text-red"
    >
      {site.email}
      <Icon name="arrowUpRight" size={22} />
    </a>
  </h1>

  <section
    class="mt-8 grid gap-10 sm:mt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-16"
  >
    <div>
      <div class="space-y-1 type-lead text-muted">
        <p>Feel free to reach out by email, or connect with me on LinkedIn!</p>
        <p>{site.status}.</p>
      </div>
      <p class="mt-5 flex items-center gap-1.5 type-meta">
        <Icon name="pin" size={14} />
        {site.location}
      </p>
    </div>
    <ul aria-label="Elsewhere" class="divide-y divide-border border-y border-border">
      {#each site.socials as social (social.label)}
        <li>
          <a
            href={social.href}
            target="_blank"
            rel="noreferrer noopener"
            class="group flex items-center justify-between gap-4 py-4
              transition-colors hover:text-red"
          >
            <span class="flex items-center gap-3 type-heading">
              <BrandIcon name={social.icon} size={20} />
              {social.label}
            </span>
            <span class="flex items-center gap-2 type-meta transition-colors group-hover:text-red">
              {social.handle}
              <Icon name="arrowUpRight" size={13} />
            </span>
            <span class="sr-only">(opens in a new tab)</span>
          </a>
        </li>
      {/each}
    </ul>
  </section>

  <p class="mt-10 type-meta">
    <a href="/privacy" class="underline hover:text-red">Privacy</a>
  </p>
</PageShell>
