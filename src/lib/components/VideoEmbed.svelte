<script>
  /**
   * Click-to-load YouTube facade.
   *
   * Nothing from youtube.com is requested until the user actually asks for the
   * video — a real embed is roughly a megabyte of third-party JS *per player*,
   * and this page shows several at once. Until then it is one static JPEG.
   *
   * `featured` is the big one at the top of the page: its thumbnail loads
   * first, it gets the red play disc, and on phones it runs edge to edge.
   */
  let { id, title, featured = false } = $props();

  /* maxresdefault only exists for videos uploaded at 1080p+ — older or SD
     uploads 404 on it. Walk down to hqdefault, which YouTube generates for
     every video; past the end of the list the bg-fill placeholder shows. */
  const THUMB_SIZES = ["maxresdefault", "hqdefault"];

  let playing = $state(false);
  let sizeStep = $state(0);
  const thumbSize = $derived(THUMB_SIZES[sizeStep]);

  // The play button is replaced by the player; keep keyboard focus on it.
  const focusNow = (node) => node.focus();
</script>

<!-- The focus ring sits on this box because its overflow would clip one drawn
     on the button. -->
<div
  class="relative aspect-video overflow-hidden bg-fill outline-offset-3 outline-red
    has-[button:focus-visible]:outline-2 {featured ? 'sm:rounded-lg' : 'rounded-lg'}"
>
  {#if playing}
    <iframe
      use:focusNow
      src="https://www.youtube.com/embed/{id}?autoplay=1"
      {title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowfullscreen
      class="absolute inset-0 h-full w-full"
    ></iframe>
  {:else}
    <button
      type="button"
      onclick={() => (playing = true)}
      aria-label="Play: {title}"
      class="absolute inset-0 h-full w-full cursor-pointer outline-none"
    >
      {#if thumbSize}
        <img
          src="https://img.youtube.com/vi/{id}/{thumbSize}.jpg"
          alt=""
          loading={featured ? "eager" : "lazy"}
          fetchpriority={featured ? "high" : undefined}
          onerror={() => sizeStep++}
          onload={(e) => {
            // A missing size comes back as a 404 with a 120px grey image as
            // its body, which fires load, not error.
            if (e.currentTarget.naturalWidth <= 120) sizeStep++;
          }}
          class="absolute inset-0 h-full w-full object-cover"
        />
      {/if}

      <!-- Bottom left, clear of the faces and the titles in the thumbnails. -->
      <span
        class="absolute grid place-items-center text-white {featured
          ? 'bottom-4 left-4 h-12 w-12 rounded-full bg-red sm:bottom-6 sm:left-6'
          : 'bottom-2 left-2 h-6 w-6 rounded-lg bg-black/70'}"
      >
        <!-- The path sits right of the viewBox centre on purpose (the usual
             optical nudge for a right-pointing triangle). -->
        <svg viewBox="0 0 24 24" aria-hidden="true" class="block w-1/2" fill="currentColor">
          <path d="M8.5 5.5 L8.5 18.5 L19 12 Z" />
        </svg>
      </span>
    </button>
  {/if}
</div>
