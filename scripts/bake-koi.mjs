/**
 * Paints the home page koi into static/koi/.
 *
 *   node scripts/bake-koi.mjs
 *
 * Fixed seeds: a rerun writes the same files. To use your own brush drawings,
 * replace the files and leave the code alone; running this overwrites them.
 *
 * WHAT A REPLACEMENT DRAWING MUST BE
 *   A WebP of exactly this size, one fish seen from above, straight, nose left.
 *   640 px is one body length: nose tip to the wrist where the tail begins.
 *
 *   <fish>-body.webp  736 x 192   nose tip at x 45, y 96; wrist at x 685, y 96.
 *                                 Everything but the tail and the two big fins.
 *   <fish>-tail.webp  256 x 256   wrist at x 42, y 128; the tail opens right.
 *   <fish>-fin.webp   256 x 224   the big fin on the lower side. Its root (where
 *                                 it meets the body) at x 26, y 26; it opens
 *                                 right and down. The other side is mirrored.
 *
 *   Black ink and red on white. White means bare paper. Paint the inside of the
 *   fish white, not transparent: that is what hides a koi swimming underneath.
 *   Outside the fish is transparent. No paper texture and no shadow; the page
 *   adds the paper. Dark theme needs no second drawing: black turns pale there.
 *
 *   <fish>: kohaku, tancho, showa, sumi, kohaku2, bekko.
 *   paper.webp is the 512 x 512 seamless grain; mid grey (128) leaves the paper
 *   colour as it is.
 */
import assert from "node:assert";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";

const OUT = fileURLToPath(new URL("../static/koi/", import.meta.url));
const PAINTER = readFileSync(new URL("./koi-painter.js", import.meta.url), "utf8");

// The mockup's six fish and their seeds.
const FISH = { kohaku: 8, tancho: 5, showa: 3, sumi: 12, kohaku2: 7, bekko: 10 };
const BODY_LENGTH = 640;
const NOSE = [100, 300]; // where the nose lands on the painting canvas
// Crop boxes relative to the nose: left, top, width, height.
const PARTS = {
  body: [-45, -96, 736, 192],
  tail: [598, -128, 256, 256],
  fin: [124, 34, 256, 224],
};
const MAX_KB = 600;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: `const S = 2, W = 1100, H = 600;\n${PAINTER}` });
  const save = async (name, b64, width, height, channels, options) => {
    const file = `${OUT}${name}.webp`;
    await sharp(Buffer.from(b64, "base64"), { raw: { width, height, channels } })
      .webp({ effort: 6, ...options })
      .toFile(file);
    return statSync(file).size / 1024;
  };

  let total = 0;
  for (const [kind, s] of Object.entries(FISH)) {
    const parts = await page.evaluate(
      ({ kind, s, L, NOSE, PARTS }) => {
        for (const l of Object.values(LAYERS)) {
          l.ink.fill(0);
          l.red.fill(0);
        }
        koi({ x: (NOSE[0] + 0.55 * L) / S, y: NOSE[1] / S, L: L / S, s, kind });
        const out = {};
        for (const [part, [left, top, w, h]] of Object.entries(PARTS)) {
          const { ink, red, cover } = LAYERS[part];
          const px = new Uint8Array(w * h * 4);
          let edge = 0;
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              const X = x + NOSE[0] + left;
              const Y = y + NOSE[1] + top;
              const k = Math.min(3.3, ink[Y * W + X]);
              const c = red[Y * W + X];
              // What each pigment lets through of the paper's red, green, blue.
              const t = [k * 0.99 + c * 0.17, k * 0.98 + c * 1.5, k * 0.93 + c * 2.05].map((d) =>
                Math.exp(-d),
              );
              const a = Math.max(cover(X, Y), 1 - Math.min(...t));
              const i = (y * w + x) * 4;
              for (let n = 0; n < 3; n++) px[i + n] = a ? 255 * (1 - (1 - t[n]) / a) + 0.5 : 255;
              px[i + 3] = a * 255 + 0.5;
              if (!x || !y || x === w - 1 || y === h - 1) edge = Math.max(edge, px[i + 3]);
            }
          let b = "";
          for (let i = 0; i < px.length; i += 8192)
            b += String.fromCharCode(...px.subarray(i, i + 8192));
          out[part] = { b64: btoa(b), edge };
        }
        return out;
      },
      { kind, s, L: BODY_LENGTH, NOSE, PARTS },
    );
    for (const [part, { b64, edge }] of Object.entries(parts)) {
      assert(edge < 26, `${kind}-${part} is cut off at its border (alpha ${edge})`);
      const [, , w, h] = PARTS[part];
      total += await save(`${kind}-${part}`, b64, w, h, 4, { quality: 86, alphaQuality: 90 });
    }
  }

  const paper = await page.evaluate(() => {
    let b = "";
    for (let y = 0; y < TS; y += 2)
      for (let x = 0; x < TS; x += 2) {
        const g = (grain(x, y) + grain(x + 1, y) + grain(x, y + 1) + grain(x + 1, y + 1)) / 4;
        b += String.fromCharCode(Math.max(0, Math.min(255, 128 + (g - 0.5) * 192)));
      }
    return btoa(b);
  });
  total += await save("paper", paper, 512, 512, 1, { quality: 70 });

  console.log(`static/koi: ${Math.round(total)} KB`);
  assert(total < MAX_KB, `over ${MAX_KB} KB`);
} finally {
  await browser.close();
}
