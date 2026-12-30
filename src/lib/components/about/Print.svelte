<script>
  /**
   * The paper a photo or clip is printed on: border, shadow, a slight tilt that
   * straightens on hover, and maybe a strip of tape. The colours are fixed paper
   * tones, not theme tokens (see .print in app.css).
   *
   * `ar` is the shape of what is inside, width over height; a row of prints shares
   * its width out by it.
   */
  let { ar, tilt = 0, shift = 0, tape, children, ...rest } = $props();
</script>

<figure
  {...rest}
  class={["print", rest.class]}
  style:--ar={ar}
  style:--tilt="{tilt}deg"
  style:--shift="{shift}px"
>
  {#if tape}
    <span aria-hidden="true" class="print-tape" style:--tape-x="{tape.x}%" style:--tape-r="{tape.r}deg"
    ></span>
  {/if}
  {@render children()}
</figure>
