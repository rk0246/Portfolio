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

const DAB = 64; // px, a dab's square image
const DAB_R = 16; // px, the ink inside it; the rest is the pale ring

/** One dab of ink as RGBA bytes. The ring of bare paper round it is what shows
    on a dark koi; on paper it disappears. */
export function dabPixels(ink, paper, n) {
  const px = new Uint8ClampedArray(DAB * DAB * 4);
  const fade = (from, to, x) => {
    const t = Math.min(1, Math.max(0, (to - x) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < DAB * DAB; i++) {
    const x = ((i % DAB) + 0.5 - DAB / 2) / DAB_R;
    const y = (Math.floor(i / DAB) + 0.5 - DAB / 2) / DAB_R;
    const a = Math.atan2(y, x);
    const d = Math.hypot(x, y);
    const wobble = (n) => 0.08 * Math.sin(2 * a + n * 2.4) + 0.06 * Math.sin(3 * a + n * 4.1) + 0.04 * Math.sin(5 * a + n);
    const core = fade(0.6, 1.2, d / (1 + wobble(n)));
    // The ink pools to one side, and bleeds faintly past its edge.
    const dab = core * (0.88 + 0.1 * Math.min(1, d) * Math.sin(a + n)) + 0.15 * (1 - core) * fade(0.9, 1.6, d);
    const ring = 0.8 * (1 - dab) * fade(1, 1.7, d / (1 + wobble(n + 3)));
    const alpha = dab + ring;
    for (let c = 0; c < 3; c++) px[i * 4 + c] = alpha ? (ink[c] * dab + paper[c] * ring) / alpha : 0;
    px[i * 4 + 3] = alpha * 255;
  }
  return px;
}

/** Six dabs, no two the same shape, each drawn once to its own canvas. */
export function paintDabs(ink, paper) {
  return Array.from({ length: 6 }, (_, n) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = DAB;
    canvas.getContext("2d").putImageData(new ImageData(dabPixels(ink, paper, n), DAB), 0, 0);
    return canvas;
  });
}

/** Width to draw a dab at, so its ink has radius `r`. */
export const dabWidth = (r) => (r * DAB) / DAB_R;
