<script>
  /**
   * A clip that plays in place, inside a Print. It shows its poster and a play
   * button until started, then the browser's own controls, which bring keyboard
   * and screen-reader support with them. Nothing but the poster loads before that.
   * Starts muted. On narrow screens a started clip grows (`.playing` in app.css),
   * because browsers drop the pause button from a small one. Without JavaScript the browser's controls are there from the start.
   *
   * `aria-label` carries the description, since <video> has no alt.
   */
  import { onMount, tick } from "svelte";

  let { video } = $props();
  let el;
  let covered = $state(false);
  let playing = $state(false);
  onMount(() => (covered = el.paused));

  async function play() {
    covered = false;
    playing = true;
    await tick();
    el.focus();
    el.play().catch(() => {}); // refused: the controls are showing by now
  }
</script>

<video
  bind:this={el}
  src={video.src}
  poster={video.poster}
  width={video.width}
  height={video.height}
  controls={!covered}
  muted
  playsinline
  preload="none"
  aria-label={video.alt}
  class={{ playing }}
></video>
{#if covered}
  <button type="button" onclick={play} aria-label="Play video: {video.alt}" class="print-play">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 0 15 8 2 16Z" /></svg>
  </button>
{/if}
