import assert from "node:assert/strict";
import { test } from "node:test";
import { dabPixels } from "./inkKoi.js";

test("a dab is ink inside a ring of bare paper, clear at its border", () => {
  const ink = [30, 27, 25];
  const paper = [240, 238, 229];
  for (let n = 0; n < 6; n++) {
    const px = dabPixels(ink, paper, n);
    const at = (x, y) => px.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4);
    assert(at(32, 32)[0] < 60 && at(32, 32)[3] > 200, `dab ${n} centre`);
    // 1.3 radii out: past the ink, on the ring.
    assert(at(32, 11)[0] > 130 && at(32, 11)[3] > 40, `dab ${n} ring`);
    for (let i = 0; i < 64; i++)
      for (const p of [at(i, 0), at(i, 63), at(0, i), at(63, i)]) assert(p[3] < 8, `dab ${n} border`);
  }
});
