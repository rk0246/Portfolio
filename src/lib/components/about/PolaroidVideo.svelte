<script>
  /**
   * A video styled like PolaroidImage: the same paper frame, tape, tilt and
   * caption, with the clip itself inside. It shows its poster frame until played
   * and loads nothing else until then. Starts muted; the native controls unmute
   * it, and bring keyboard and screen-reader support with them.
   *
   * `aria-label` carries the description, since <video> has no alt.
   */
  let { video, tilt, tape } = $props();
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
  <video
    src={video.src}
    poster={video.poster}
    width={video.width}
    height={video.height}
    controls
    muted
    playsinline
    preload="none"
    aria-label={video.alt}
    class="block h-auto w-full bg-black"
  ></video>
  {#if video.caption}
    <figcaption class="polaroid-caption">{video.caption}</figcaption>
  {/if}
</figure>
