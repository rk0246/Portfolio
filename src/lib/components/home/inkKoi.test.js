import assert from "node:assert/strict";
import { test } from "node:test";
import { FOODS, pelletPixels } from "./inkKoi.js";

const PAPERS = { light: [240, 238, 229], dark: [21, 20, 19] };
const luma = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;

for (const [name, food] of Object.entries(FOODS))
  test(`${name}: a round or short pellet in a ring of paper, clear at its border`, () => {
    for (const paper of Object.values(PAPERS))
      for (let n = 0; n < 8; n++) {
        const px = pelletPixels(food, paper, n);
        const at = (x, y) => px.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4);
        assert(at(32, 32)[3] > 200 && luma(at(32, 32)) > 90, `${n}: solid and not dark in the middle`);
        // Walk out from the centre: how far the pellet reaches each way, then its ring.
        const reach = [];
        for (let a = 0; a < 36; a++) {
          const p = (d) => at(...[Math.cos, Math.sin].map((f) => Math.floor(32 + d * f((a * Math.PI) / 18))));
          let d = 0;
          while (d < 31 && p(d)[3] > 0.95 * 255 * food.alpha) d += 0.5;
          reach.push(d);
        }
        const long = Math.max(...reach) / Math.min(...reach);
        assert(long < 1.85, `${n}: never long (${long})`);
        let ring = 0;
        for (let i = 0; i < px.length; i += 4)
          if (px[i + 3] > 60 && [0, 1, 2].every((c) => Math.abs(px[i + c] - paper[c]) < 6)) ring++;
        assert(ring > 100, `${n}: ring of paper (${ring} px)`);
        for (let i = 0; i < 64; i++)
          for (const p of [at(i, 0), at(i, 63), at(0, i), at(63, i)]) assert(p[3] < 8, `${n}: border`);
      }
  });
