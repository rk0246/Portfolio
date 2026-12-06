<script>
  /**
   * A photo styled as a printed snapshot: paper border (thicker at the bottom,
   * where the caption goes), a strip of tape, a slight tilt that straightens on
   * hover. The print colours are fixed paper tones, not theme tokens (see
   * .polaroid in app.css).
   *
   * `tilt` is passed in, derived from the photo's position on the page, so it is
   * identical on the server and the client.
   */
  let { image, tilt } = $props();

  // The originals are 1080–2000px wide for a ~220px slot; `npm run about-images`
  // makes the 480/960px WebP copies used here.
  const base = $derived(image.src.replace(/\.\w+$/, ""));
</script>

<figure class="polaroid" style:--tilt="{tilt}deg">
  <span aria-hidden="true" class="polaroid-tape"></span>
  <img
    src="{base}-960.webp"
    srcset="{base}-480.webp 480w, {base}-960.webp 960w"
    sizes="(min-width: 768px) 220px, calc(100vw - 92px)"
    alt={image.alt}
    width={image.width}
    height={image.height}
    loading="lazy"
    decoding="async"
    class="block h-auto w-full"
  />
  {#if image.caption}
    <figcaption class="polaroid-caption">{image.caption}</figcaption>
  {/if}
</figure>
