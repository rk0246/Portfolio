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

const PELLET = 64; // px, a pellet's square image
const PELLET_R = 16; // px, the pellet inside it; the rest is the pale ring

/** The three foods on trial. `long` is length over width; `edge` is the
    second, darker stroke: a thin outline, or a crescent on the side away from
    the light. Flat paint, no soft shading: that turns them into beads. */
export const FOODS = {
  grain: { fill: [232, 188, 104], edge: [176, 118, 44], long: 1.1, alpha: 1 },
  roe: { fill: [226, 74, 48], edge: [176, 28, 16], long: 1, alpha: 0.86, glint: true },
  rice: { fill: [252, 249, 240], edge: [38, 35, 34], long: 1.55, alpha: 1, outline: true },
};

/** One pellet as RGBA bytes. The ring of bare paper round it is what parts it
    from a koi of its own colour; on paper the ring disappears. */
export function pelletPixels({ fill, edge, long, alpha, glint, outline }, paper, n) {
  const px = new Uint8ClampedArray(PELLET * PELLET * 4);
  const ramp = (from, to, x) => {
    const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const lie = n * 2.4; // which way it lies; the light always comes from the upper left
  const cos = Math.cos(lie);
  const sin = Math.sin(lie);
  const a = Math.sqrt(long); // half length and half width, for the same area
  for (let i = 0; i < PELLET * PELLET; i++) {
    const x = ((i % PELLET) + 0.5 - PELLET / 2) / PELLET_R;
    const y = (Math.floor(i / PELLET) + 0.5 - PELLET / 2) / PELLET_R;
    const u = (x * cos + y * sin) / a;
    const v = (y * cos - x * sin) * a;
    const hand = 0.025 * Math.sin(2 * Math.atan2(v, u) + n * 1.7); // round, but not a compass circle
    const d = Math.hypot(u, v) / (1 + hand);
    const body = (1 - ramp(0.93, 1.07, d)) * alpha;
    const turn = Math.atan2(v, u);
    const bristle = Math.sin(v * 11 + n * 5 + Math.sin(u * 3)); // along the stroke
    // The outline thins out where the brush lifts; the crescent runs dry inward.
    const dark = outline
      ? ramp(0.76, 0.86, d + 0.1 * Math.min(0, 0.55 + Math.sin(turn + n * 2)))
      : ramp(0.74, 0.88, Math.hypot(x + 0.24, y + 0.24) + 0.07 * bristle) * 0.85 + 0.1 * Math.max(0, bristle);
    // A fleck the brush left bare.
    const shine = glint ? 0.8 * (1 - ramp(0.17, 0.27, Math.hypot((x + 0.36) * 0.8 + (y + 0.34) * 0.6, ((y + 0.34) * 0.8 - (x + 0.36) * 0.6) * 1.7))) : 0;
    const ring = 0.85 * (1 - body) * (1 - ramp(1.1, 1.5, d));
    const all = body + ring;
    for (let c = 0; c < 3; c++) {
      let ink = fill[c] + (edge[c] - fill[c]) * dark;
      ink += (255 - ink) * shine;
      px[i * 4 + c] = all ? (ink * body + paper[c] * ring) / all : 0;
    }
    px[i * 4 + 3] = all * 255;
  }
  return px;
}

/** Eight pellets, each lying its own way, drawn once to their own canvases. */
export function paintPellets(food, paper) {
  return Array.from({ length: 8 }, (_, n) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PELLET;
    const image = new ImageData(pelletPixels(food, paper, n), PELLET);
    canvas.getContext("2d").putImageData(image, 0, 0);
    return canvas;
  });
}

/** Width to draw a pellet's image at, so the pellet has radius `r`. */
export const pelletWidth = (r) => (r * PELLET) / PELLET_R;
