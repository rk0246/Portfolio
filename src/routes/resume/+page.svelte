<script>
  import PageShell from "$lib/components/PageShell.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { education, experience, projects, skills } from "$data/resume";
  import { site } from "$data/site";

  const linkedin = site.socials.find((s) => s.label === "LinkedIn");

  /* Experience and Projects are the same entry in two registers: a
     title with its dates beside it, the role under that, then bullets and
     tags. One loop so the two sections can't drift apart. */
  const entries = [
    {
      heading: "Experience",
      items: experience.map((job) => ({
        key: `${job.company}-${job.dates}`,
        meta: job.location ? `${job.dates} · ${job.location}` : job.dates,
        title: job.company,
        subtitle: job.role,
        impact: job.impact,
        tags: job.tags,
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
        tags: item.tags,
      })),
    },
  ];
</script>

<!-- Small outlined pills: coursework, tags. -->
{#snippet pills(items, label)}
  <ul aria-label={label} class="mt-3.5 flex flex-wrap gap-1.5">
    {#each items as item}
      <li class="rounded-full border border-border px-2.5 py-0.5 type-ui text-[13px] text-muted">
        {item}
      </li>
    {/each}
  </ul>
{/snippet}

<svelte:head><title>{`Resume — ${site.name}`}</title></svelte:head>

<PageShell wide>
  <header class="border-b border-border pb-8 sm:pb-10">
    <div class="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
      <h1 class="type-display text-[clamp(2.25rem,7vw,4rem)]">Resume</h1>
      <div class="flex flex-wrap items-center gap-x-6 gap-y-3 type-ui">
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
          Download résumé (PDF)
        </a>
      </div>
    </div>
    <div class="mt-4 max-w-2xl space-y-4 type-lead text-muted">
      <p>
        Studying Business Administration and AI at Carnegie Mellon, with experience spanning
        product, marketing, and data. {site.status}.
      </p>
      <p>The PDF below has the same content, if you'd rather read or print it that way.</p>
    </div>
  </header>

  <!-- Work first, in the source too, so a phone also opens on it. -->
  <div class="grid gap-14 pt-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-20">
    <div class="space-y-14">
      {#each entries as section (section.heading)}
        <section>
          <h2 class="type-eyebrow">{section.heading}</h2>
          <ol class="mt-6 space-y-10">
            {#each section.items as entry (entry.key)}
              <li>
                <div class="sm:flex sm:items-baseline sm:justify-between sm:gap-6">
                  <h3 class="type-title">{entry.title}</h3>
                  <p class="mt-1 type-data sm:mt-0 sm:shrink-0">{entry.meta}</p>
                </div>
                {#if entry.subtitle}
                  <p class="mt-1 text-[17px] font-medium text-text">{entry.subtitle}</p>
                {/if}
                {#if entry.impact?.length > 0}
                  <ul class="mt-3 max-w-[62ch] list-disc space-y-2 pl-5 marker:text-muted">
                    {#each entry.impact as line}
                      <li class="type-body">{line}</li>
                    {/each}
                  </ul>
                {/if}
                {#if entry.tags?.length > 0}
                  {@render pills(entry.tags, "Tags")}
                {/if}
              </li>
            {/each}
          </ol>
        </section>
      {/each}
    </div>

    <div class="space-y-14">
      <section>
        <h2 class="type-eyebrow">Education</h2>
        {#each education as entry (entry.school)}
          <div class="mt-6">
            <h3 class="type-heading">{entry.school}</h3>
            {#if entry.degree}
              <p class="mt-2 text-[15px] leading-normal font-medium">{entry.degree}</p>
            {/if}
            <p class="mt-2 type-data">{entry.dates} · {entry.location}</p>
            {#if entry.honors?.length > 0}
              <p class="mt-1 type-data">{entry.honors.join(" · ")}</p>
            {/if}
            {#if entry.coursework?.length > 0}
              {@render pills(entry.coursework, "Relevant coursework")}
            {/if}
          </div>
        {/each}
      </section>

      <section>
        <h2 class="type-eyebrow">Skills</h2>
        <dl class="mt-6 space-y-5">
          {#each skills as group (group.group)}
            <div>
              <dt class="type-ui text-text">{group.group}</dt>
              <dd class="mt-1 type-meta">{group.items.join(", ")}</dd>
            </div>
          {/each}
        </dl>
      </section>
    </div>
  </div>
</PageShell>
