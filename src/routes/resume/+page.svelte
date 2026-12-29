<script>
  import PageShell from "$lib/components/PageShell.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { education, experience, projects, skills } from "$data/resume";
  import { site } from "$data/site";

  const linkedin = site.socials.find((s) => s.label === "LinkedIn");

  /* Experience and Projects are the same entry in two registers: the shared
     heading, then bullets. One loop so the two sections can't drift apart. */
  const entries = [
    {
      heading: "Experience",
      items: experience.map((job) => ({
        key: `${job.company}-${job.dates}`,
        meta: job.location ? `${job.dates} · ${job.location}` : job.dates,
        title: job.company,
        subtitle: job.role,
        impact: job.impact,
      })),
    },
    {
      heading: "Projects",
      items: projects.map((item) => ({
        key: `${item.title}-${item.dates}`,
        meta: item.dates,
        title: item.title,
        subtitle: item.note ?? item.role,
        impact: item.impact,
      })),
    },
  ];
</script>

<!-- 24px, not 28: from 768px up the longest title fits on one line with its dates. -->
{#snippet entryHeading(title, meta, subtitle)}
  <div class="sm:flex sm:items-baseline sm:justify-between sm:gap-6">
    <h3 class="type-title md:text-[24px]">{title}</h3>
    <p class="mt-1 type-data sm:mt-0 sm:shrink-0">{meta}</p>
  </div>
  {#if subtitle}
    <p class="mt-1 text-[17px] font-medium text-text">{subtitle}</p>
  {/if}
{/snippet}

<svelte:head><title>{`Resume — ${site.name}`}</title></svelte:head>

<PageShell>
  <header
    class="flex flex-wrap items-end justify-between gap-x-8 gap-y-6 border-b border-border
      pb-8 sm:pb-10"
  >
    <div>
      <h1 class="type-display text-[clamp(2.25rem,7vw,4rem)]">Resume</h1>
      <p class="mt-4 type-lead text-muted">{site.status}.</p>
    </div>
    <!-- -mb-1.5 centers the 44px button on the 32px lede line. -->
    <div class="flex flex-wrap items-center gap-x-6 gap-y-3 type-ui md:-mb-1.5">
      {#if linkedin}
        <a
          href={linkedin.href}
          target="_blank"
          rel="noreferrer noopener"
          class="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 transition-colors
            hover:text-red hover:underline"
        >
          LinkedIn
          <Icon name="arrowUpRight" size={13} />
          <span class="sr-only">(opens in a new tab)</span>
        </a>
      {/if}
      <!-- Hover is the light theme's red in both themes: white on the dark
           theme's red is under 4.5:1. -->
      <a
        href={site.resumePdf}
        download="Ryan-Kim-Resume.pdf"
        class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-text px-5 text-bg
          transition-colors hover:bg-[#c1121f] hover:text-white"
      >
        <Icon name="download" size={15} />
        Download resume (PDF)
      </a>
    </div>
  </header>

  <section class="pt-10">
    <h2 class="type-eyebrow">Education</h2>
    {#each education as entry (entry.school)}
      <div class="mt-6">
        {@render entryHeading(entry.school, `${entry.dates} · ${entry.location}`, entry.degree)}
        {#if entry.honors?.length > 0}
          <p class="mt-3 type-meta">{entry.honors.join(" · ")}</p>
        {/if}
        {#if entry.coursework?.length > 0}
          <p class="mt-1 type-meta text-pretty">Coursework: {entry.coursework.join(", ")}</p>
        {/if}
      </div>
    {/each}
  </section>

  {#each entries as section (section.heading)}
    <section class="mt-12 border-t border-border pt-10">
      <h2 class="type-eyebrow">{section.heading}</h2>
      <ol class="mt-6 space-y-10">
        {#each section.items as entry (entry.key)}
          <li>
            {@render entryHeading(entry.title, entry.meta, entry.subtitle)}
            {#if entry.impact?.length > 0}
              <ul class="mt-3 list-disc space-y-2 pl-5 marker:text-muted">
                {#each entry.impact as line}
                  <li class="type-body text-pretty">{line}</li>
                {/each}
              </ul>
            {/if}
          </li>
        {/each}
      </ol>
    </section>
  {/each}

  <section class="mt-12 border-t border-border pt-10">
    <h2 class="type-eyebrow">Skills</h2>
    <dl class="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-3">
      {#each skills as group (group.group)}
        <div>
          <dt class="type-ui text-text">{group.group}</dt>
          <dd class="mt-1.5 type-meta">{group.items.join(", ")}</dd>
        </div>
      {/each}
    </dl>
  </section>
</PageShell>
