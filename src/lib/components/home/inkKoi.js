/**
 * Draws the koi from the brush images in static/koi/ (what each file must look
 * like is written at the top of scripts/bake-koi.mjs).
 *
 * Each image is stretched over a mesh that follows the koi's spine. WebGL
 * rather than slices of drawImage: neighbouring mesh cells share their edge, so
 * see-through ink never shows a gap or a doubled band at the joins.
 */

const BODY = 640; // px in the images, nose to tail wrist
const BODY_JOINTS = 12.65; // the same stretch, in joint spacings
const NOSE = -0.65; // the nose sits ahead of joint 0
const PAPER = 512; // CSS px per paper tile
const TAIL_EXTRA = 5; // joints added past the last one, for the tail to lie on
const STEPS = 4; // mesh columns per joint

// Image boxes in px from the nose; must match PARTS in scripts/bake-koi.mjs.
const PARTS = {
  body: { x: -45, y: -96, w: 736, h: 192 },
  tail: { x: 598, y: -128, w: 256, h: 256 },
  fin: { x: 124, y: 34, w: 256, h: 224 },
  "fin-upper": { x: 124, y: 34, w: 256, h: 224 }, // flipped when drawn
};
const FIN_ROOT = { x: 150, y: 60 };

const VERTEX = `#version 300 es
in vec2 pos; // CSS px
in vec2 uv;
uniform vec2 size;
out vec2 vUv;
out vec2 vPos;
void main() {
  vUv = uv;
  vPos = pos;
  gl_Position = vec4(pos.x / size.x * 2. - 1., 1. - pos.y / size.y * 2., 0., 1.);
}`;

// The images hold what the ink lets through (white = bare paper), so ink times
// the page's own paper is the finished colour, and the grain never moves.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vPos;
uniform sampler2D ink;
uniform sampler2D paper;
uniform bool dark;
out vec4 color;
void main() {
  vec4 c = texture(ink, vUv);
  if (c.a < .004) discard;
  vec3 t = clamp(c.rgb / c.a, .003, 1.);
  vec3 p = texture(paper, vPos / ${PAPER}.).rgb;
  vec3 o = p * t;
  if (dark) {
    // Split the pigments again: green over red gives the red, the rest is black.
    float g = min(1., t.g / t.r);
    float red = smoothstep(0., .72, 1. - g);
    float black = clamp((1. - t.r / pow(g, .128)) * 1.04, 0., 1.);
    vec3 wash = mix(vec3(.66, .10, .05), vec3(.88, .27, .16), smoothstep(.08, .45, g));
    // Orange ink stops far more blue than green; the red stops both. It keeps
    // its own colour: over a dark page the red's wash would make it rust.
    float b = min(1., t.b / t.r);
    float orange = smoothstep(1.6, 2., log(b) / min(log(g), -.01)) * smoothstep(.12, .22, g); // g that low: a pool of red
    wash = mix(wash, vec3(.95, .95 * g, .9 * b), orange);
    red = mix(red, smoothstep(0., .72, 1. - b), orange);
    o = mix(mix(p, wash, red), vec3(.89, .875, .83), black);
  }
  color = vec4(o * c.a, c.a);
}`;

/** Returns null when WebGL 2 is missing. `onFail` fires if an image won't load
    or the GPU drops the context; the caller then draws the vector koi. */
export function createInkKoi(onFail) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }
  gl.useProgram(program);
  const uSize = gl.getUniformLocation(program, "size");
  const uDark = gl.getUniformLocation(program, "dark");
  gl.uniform1i(gl.getUniformLocation(program, "paper"), 1);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [name, offset] of [
    ["pos", 0],
    ["uv", 8],
  ]) {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 16, offset);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  canvas.addEventListener("webglcontextlost", onFail);

  function texture(unit, source, wrap) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  }

  /* ----- images ----- */

  let paper = null;
  const fish = {}; // name -> its textures by part, `ready` once they are all in
  // One fish at a time, so on a slow connection the first is in the water early
  // rather than all of them late.
  let queue = Promise.resolve();
  function load(name) {
    if (fish[name]) return;
    const f = (fish[name] = {});
    const loadPart = async (part) => {
      const img = await loadImage(`/koi/${name}-${part}.webp`).catch((e) => {
        if (part !== "fin-upper") throw e; // without this one, the other fin is mirrored
      });
      if (img) f[part] = texture(0, img, gl.CLAMP_TO_EDGE);
    };
    queue = queue
      .then(() => gl.isContextLost() || Promise.all(Object.keys(PARTS).map(loadPart)))
      .then(() => (f.ready = true))
      .catch(onFail);
  }

  /* ----- the spine, extended past both ends ----- */

  // Joint -1, the pond's 13 joints, then the ones the tail lies on.
  const line = new Float32Array((13 + 1 + TAIL_EXTRA) * 2);
  const last = line.length / 2 - 1;

  function readSpine(k, spacing) {
    const p = k.pts;
    const n = p.length / 2;
    line.set(p, 2);
    line[0] = p[0] * 2 - p[2];
    line[1] = p[1] * 2 - p[3];
    const e = (n - 1) * 2;
    let a = Math.atan2(p[e + 1] - p[e - 1], p[e] - p[e - 2]);
    // The same sway as the vector tail, spread along it as a curve.
    const curl = Math.sin(k.phase - n * 0.3) * 0.15 * (0.15 + 0.85 * k.effort);
    for (let i = n + 1; i <= last; i++) {
      a += curl;
      line[i * 2] = line[i * 2 - 2] + Math.cos(a) * spacing;
      line[i * 2 + 1] = line[i * 2 - 1] + Math.sin(a) * spacing;
    }
  }

  // Point and unit tailward direction at `x` image px from the nose.
  const at = { x: 0, y: 0, tx: 0, ty: 0 };
  function along(x) {
    const u = (x / BODY) * BODY_JOINTS + NOSE + 1;
    const i = Math.max(0, Math.min(last - 1, Math.floor(u)));
    const t = u - i;
    const a = Math.max(0, i - 1) * 2;
    const b = i * 2;
    const c = b + 2;
    const d = Math.min(last, i + 2) * 2;
    let len = 0;
    for (let n = 0; n < 2; n++) {
      // Catmull-Rom, and its derivative.
      const p1 = line[b + n];
      const m1 = (line[c + n] - line[a + n]) / (i ? 2 : 1);
      const m2 = (line[d + n] - p1) / (i < last - 1 ? 2 : 1);
      const s = line[c + n] - p1;
      const q = 3 * s - 2 * m1 - m2;
      const r = m1 + m2 - 2 * s;
      at[n ? "y" : "x"] = p1 + t * (m1 + t * (q + t * r));
      const g = m1 + t * (2 * q + 3 * t * r);
      at[n ? "ty" : "tx"] = g;
      len += g * g;
    }
    len = Math.sqrt(len) || 1;
    at.tx /= len;
    at.ty /= len;
    return at;
  }

  /* ----- drawing ----- */

  const verts = new Float32Array(1024);
  let count = 0;
  function vertex(x, y, u, v) {
    verts[count++] = x;
    verts[count++] = y;
    verts[count++] = u;
    verts[count++] = v;
  }
  function flush(tex) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, count), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, count / 4);
    count = 0;
  }

  /** An image laid along the spine. */
  function strip(tex, { x, y, w, h }, px) {
    const cols = Math.ceil((w / BODY) * BODY_JOINTS * STEPS);
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const p = along(x + w * u);
      const top = y * px;
      const bottom = (y + h) * px;
      vertex(p.x - p.ty * top, p.y + p.tx * top, u, 0);
      vertex(p.x - p.ty * bottom, p.y + p.tx * bottom, u, 1);
    }
    flush(tex);
  }

  function drawFins(f, k, px) {
    const { x, y, w, h } = PARTS.fin;
    const p = along(FIN_ROOT.x);
    // The vector fins' flap, as a turn away from the painted angle.
    const flap = Math.sin(k.finPhase) * 0.2;
    const turn = Math.atan2(0.85 + flap, 0.6) - Math.atan2(0.85, 0.6);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (const side of [-1, 1]) {
      for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        const fx = x + w * u - FIN_ROOT.x;
        const fy = y + h * v - FIN_ROOT.y;
        const back = (fx * cos - fy * sin) * px;
        const out = (fx * sin + fy * cos + FIN_ROOT.y) * px * side;
        vertex(p.x + p.tx * back - p.ty * out, p.y + p.ty * back + p.tx * out, u, v);
      }
      flush(side < 0 ? (f["fin-upper"] ?? f.fin) : f.fin);
    }
  }

  return {
    canvas,
    load,
    resize(width, height, dpr) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uSize, width, height);
    },
    setPaper(tile, dark) {
      gl.deleteTexture(paper);
      paper = texture(1, tile, gl.REPEAT);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(uDark, dark ? 1 : 0);
    },
    /** `S` is the pond's scale. Later koi cover earlier ones. */
    draw(koi, S) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const k of koi) {
        const f = fish[k.type.ink];
        if (!f?.ready) continue;
        const spacing = 17 * S * k.size;
        const px = (spacing * BODY_JOINTS) / BODY; // CSS px per image px
        readSpine(k, spacing);
        drawFins(f, k, px);
        strip(f.body, PARTS.body, px);
        strip(f.tail, PARTS.tail, px);
      }
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost", onFail);
      if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** The paper: the grain tile tinted to `base` (an [r, g, b]), as a canvas. */
export function tintPaper(grain, base) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = PAPER;
  const c = tile.getContext("2d");
  c.drawImage(grain, 0, 0);
  const image = c.getImageData(0, 0, PAPER, PAPER);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const f = (d[i] - 128) / 12;
    for (let n = 0; n < 3; n++) d[i + n] = base[n] + f;
    d[i + 3] = 255; // browsers that resist fingerprinting hand back altered pixels
  }
  c.putImageData(image, 0, 0);
  return tile;
}

/* ----- food ----- */

const PELLET = 64; // px, a pellet's square image
const PELLET_R = 18.5; // px, an average pellet's radius in it; the rest is the ring

/** Mixed pellets: tan, brick red, olive green. The light red is darker than the
    koi's, or it gets lost over a red patch. */
export const FOOD = {
  light: ["#d6a344", "#9a352b", "#7f9148"],
  dark: ["#e0b25a", "#cf5c48", "#93a65c"],
};

const ramp = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const hash = (x, y, seed) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth random values, -0.5 to 0.5. */
const noise = (x, y, seed) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = ramp(0, 1, x - ix);
  const row = (j) => hash(ix, j, seed) * (1 - fx) + hash(ix + 1, j, seed) * fx;
  const top = row(iy);
  return top + (row(iy + 1) - top) * ramp(0, 1, y - iy) - 0.5;
};

/** Pellet `n` of eight as RGBA bytes: one flat dab of a dry brush, round or a
    short stick. The ring of bare paper round it is what parts it from a koi of
    its own colour; on paper the ring disappears. */
export function pelletPixels(colours, paper, n) {
  const px = new Uint8ClampedArray(PELLET * PELLET * 4);
  const hex = colours[n % 3];
  const fill = [1, 3, 5].map((c) => parseInt(hex.slice(c, c + 2), 16));
  const seed = 101 + n;
  const stick = [1, 3, 5, 6].includes(n);
  // Sizes are in px on a 1440 px wide page, where the image is 16 px wide.
  const long = stick ? 9.6 + hash(n, 1, 5) * 1.2 : 7.6 + hash(n, 1, 5) * 0.8;
  const wide = stick ? 4.9 + hash(n, 2, 5) * 0.5 : 7.2 + hash(n, 2, 5) * 0.6;
  const pow = stick ? 3.4 : 2.2; // squarer ends on a stick
  const cos = Math.cos(n * 2.4); // which way it lies
  const sin = Math.sin(n * 2.4);
  for (let i = 0; i < px.length; i += 4) {
    let inks = 0;
    let all = 0;
    const sum = [0, 0, 0];
    // Four samples a pixel: the bristle marks are finer than one.
    for (let k = 0; k < 4; k++) {
      const ix = (((i / 4) % PELLET) + 0.25 + (k & 1) / 2) / 4 - 8;
      const iy = (Math.floor(i / 4 / PELLET) + 0.25 + (k >> 1) / 2) / 4 - 8;
      const x = ix * cos + iy * sin;
      const y = iy * cos - ix * sin;
      const out = (((Math.abs((2 * x) / long) ** pow + Math.abs((2 * y) / wide) ** pow) ** (1 / pow) - 1) * wide) / 2;
      if (out > 3) continue;
      const u = x / long + 0.5; // 0 to 1 along the stroke
      const wobble = noise(x * 0.75, y * 0.75, seed) * 0.9;
      const fine = noise(x * 2.6, y * 2.6, seed + 9);
      const hair = noise(y * 3.4, u * 2.2, seed + 30);
      const end = ramp(0.55, 1, u) * 0.4; // the brush runs dry here
      const edge = out + (wobble + fine * 0.5) * 0.8 + end * (hair + 0.15) * 2.4;
      const gap = ramp(0.74, 0.86, (hair + 0.5) * 0.74 + end * 0.5 + fine * 0.3) * 0.8;
      const body = (1 - ramp(-0.12, 0.2, edge)) * (1 - gap);
      // Uneven pigment, along the stroke only: a light spot or a lit side
      // would turn it into a bead.
      const tone = noise(y * 1.1, u * 1.3, seed + 20) * 0.36 + hair * 0.07;
      inks += body;
      all += Math.max(body, 1 - ramp(0.85, 1.05, out + wobble + fine * 0.35));
      for (let c = 0; c < 3; c++)
        sum[c] += body * (tone > 0 ? fill[c] + ([255, 246, 228][c] - fill[c]) * tone : fill[c] * (1 + tone * 0.75));
    }
    if (!all) continue;
    for (let c = 0; c < 3; c++) px[i + c] = (sum[c] + paper[c] * (all - inks)) / all;
    px[i + 3] = (all / 4) * 255;
  }
  return px;
}

/** The eight pellets, each lying its own way, drawn once to their own canvases. */
export function paintPellets(colours, paper) {
  return Array.from({ length: 8 }, (_, n) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PELLET;
    const image = new ImageData(pelletPixels(colours, paper, n), PELLET);
    canvas.getContext("2d").putImageData(image, 0, 0);
    return canvas;
  });
}

/** Width to draw a pellet's image at, so an average pellet has radius `r`. */
export const pelletWidth = (r) => (r * PELLET) / PELLET_R;
