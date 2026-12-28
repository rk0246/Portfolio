<script>
  /**
   * A photo styled as a printed snapshot: paper border, the caption under
   * the photo when there is one, a slight tilt that straightens on hover. The print colours are fixed paper tones, not theme tokens (see
   * .polaroid in app.css).
   *
   * `tilt` and `tape` ({ x, r }, or nothing for no tape) are passed in, derived
   * from the photo's position on the page, so they are identical on the server
   * and the client.
   */
  let { image, tilt, tape } = $props();

  // The originals are 1080–2000px wide for a ~220px slot; `npm run about-images`
  // makes the 480/960px WebP copies used here.
  const base = $derived(image.src.replace(/\.\w+$/, ""));
</script>

<figure class="polaroid" style:--tilt="{tilt}deg">
  {#if tape}
    <span
      aria-hidden="true"
      class="polaroid-tape"
      style:--tape-x="{tape.x}%"
      style:--tape-r="{tape.r}deg"
    ></span>
  {/if}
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
