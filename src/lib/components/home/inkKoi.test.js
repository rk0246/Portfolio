import assert from "node:assert/strict";
import { test } from "node:test";
import { FOOD, pelletPixels } from "./inkKoi.js";

const PAPERS = { light: [240, 238, 229], dark: [21, 20, 19] };

for (const [theme, paper] of Object.entries(PAPERS))
  test(`${theme}: small pellets in a ring of paper, all three colours in the smallest scatter`, () => {
    const seen = new Set();
    for (let n = 0; n < 8; n++) {
      const px = pelletPixels(FOOD[theme], paper, n);
      const mean = [0, 0, 0];
      let body = 0;
      let ring = 0;
      for (let i = 0; i < px.length; i += 4) {
        const x = (i / 4) % 64;
        const y = Math.floor(i / 4 / 64);
        if (x % 63 === 0 || y % 63 === 0) assert(px[i + 3] < 8, `${n}: clear at its border`);
        if (px[i + 3] < 200) continue;
        if ([0, 1, 2].every((c) => Math.abs(px[i + c] - paper[c]) < 12)) ring++;
        else {
          body++;
          for (let c = 0; c < 3; c++) mean[c] += px[i + c];
        }
      }
      // The image is 16 px wide on a 1440 px page, so 4 image px make one.
      const across = Math.sqrt((body * 4) / Math.PI) / 4;
      assert(across > 6.5 && across < 9.5, `${n}: size (${across} px)`);
      assert(ring > 100, `${n}: ring of paper (${ring} px)`);
      const far = FOOD[theme].map((hex) =>
        Math.hypot(...mean.map((v, c) => v / body - parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16))),
      );
      assert(Math.min(...far) < 40, `${n}: keeps its colour (${far})`);
      if (n < 6) seen.add(far.indexOf(Math.min(...far))); // a drop is six pellets at least, dealt in order
    }
    assert.equal(seen.size, 3);
  });
