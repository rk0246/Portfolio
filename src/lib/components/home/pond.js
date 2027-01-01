/**
 * The home page background: a koi pond on one full-viewport canvas.
 *
 * Purely decorative — the canvas is aria-hidden and ignores the pointer, so the
 * name, dock and pills above it stay clickable and keyboard-reachable. Pointer
 * input is read from `window` instead. Nothing touches `window` until
 * startPond runs on mount, so the HTML name paints first with no layout shift.
 *
 * Behaviour:
 *   - fish-like swimming: a wave that grows toward the tail on a mostly rigid
 *     front, beating only while the koi pushes
 *   - moods of random length (swim, glide, hover, dart), and a temperament each
 *   - long irregular curves; now and then a trip off the page and back
 *   - company: a koi sometimes swims with another for a while
 *   - curiosity: koi near a recently moved (mouse/pen) pointer swim over and
 *     circle it
 *   - water: the pond surface is a height field (a 2D wave equation on a
 *     coarse grid) drawn as light and shade over the koi. A fast-moving
 *     pointer drags a wake through it, a click splashes, swimming koi stir it
 *   - click/tap startles every koi in range: a C-bend, then a fast flee that
 *     decays, and a few seconds of ignoring the cursor
 *   - right-click (or a two-finger tap) scatters food; nearby koi crowd in
 *     and eat it
 *   - reduced motion: koi drift at ~15% speed, no water or reactions
 *
 * The koi are ink brush images on paper (inkKoi.js). The older flat koi drawn
 * below (`drawKoi`) remain for ?koi=vector, and for browsers without WebGL 2.
 */

import { createInkKoi, FOOD, loadImage, paintPellets, pelletWidth, tintPaper } from "./inkKoi.js";

/* ---------- tuning: how the koi move ----------
   Lengths are px on a 1440 px wide screen; speeds are px/s there for a
   middling koi. Times are seconds. */

/** Usual swimming speed; each koi's own is 25% either side of it. */
const CRUISE_SPEED = 50;
/** Chance that a glide ends in a rest rather than more swimming, 0 to 1. */
const REST_CHANCE = 0.3;
/** How long a rest lasts, shortest and longest. */
const REST_TIME = [3, 9];
/** How long a koi keeps beating its tail, shortest and longest. */
const SWIM_TIME = [1.5, 5];
/** How long it then coasts, shortest and longest. */
const GLIDE_TIME = [2.5, 6];
/** Average time between darts for no reason, per koi. */
const DART_EVERY = 45;
/** Top speed of a dart. */
const DART_SPEED = 210;
/** Tail beats of a cruising koi, in radians per second (6.3 = one a second). */
const TAIL_BEAT = 6;
/** How far a koi's path bends away from the straight line, in radians. */
const CURVE = 0.9;
/** Average time a koi swims alone before it looks for company. */
const COMPANY_EVERY = 25;
/** How long it stays with the other koi, shortest and longest. */
const COMPANY_TIME = [8, 22];
/** How strongly it is drawn along (1 = as strongly as to its own waypoint). */
const COMPANY_PULL = 1.3;
/** How far past the edge a koi swims on a trip; it is about 300 long itself. */
const OFF_PAGE = 420;
/** Chance that a koi's next waypoint is a trip off the page, 0 to 1. */
const TRIP_CHANCE = 0.16;
/** Koi that must stay on the page: on wide screens, and on phones. */
const MIN_IN_VIEW = [3, 2];
/** Average length of a mood, to turn DART_EVERY into a chance per mood. */
const MOOD_TIME = 4;

/* ---------- constants ---------- */

const N = 13; // joints per koi
const KOI_SIZE = 0.9; // size of every koi, length and width together
const WIDTH = [0.55, 0.8, 0.95, 1, 0.98, 0.9, 0.8, 0.7, 0.58, 0.46, 0.36, 0.28, 0.22];
const TAU = Math.PI * 2;
/** Max bend between neighbouring segments (rad). 12 joints x 0.16 ≈ 110° from
    nose to tail at most — a tight C, never a loop. */
const JOINT_LIMIT = 0.16;
/** Max angle between the head's heading and the first body segment (rad). */
const HEAD_LIMIT = 0.45;
/** Max bend between neighbouring segments of the drawn body, wave and C-bend
    included (rad). 12 x 0.2 ≈ 137° nose to tail — curled, never looped. */
const DRAW_LIMIT = 0.2;

const C = {
  red: "#d9381e",
  white: "#f4f1ec",
  orange: "#ee6a1f",
  gold: "#f2b53d",
  black: "#1c1c1c",
  cream: "#f7efdf",
};

/**
 * Koi varieties, in order. Each patch is an ellipse painted inside the body:
 *   at   position along the spine, in joints (0 = head)
 *   off  sideways offset as a share of the local half-width (-1..1)
 *   len  length along the body, in joint spacings
 *   wid  width as a share of the local half-width
 * `ink` names the brush images in static/koi/; the rest is for the vector koi.
 */
const TYPES = [
  {
    // 1. kohaku: white with red
    ink: "kohaku",
    body: C.white,
    patches: [
      { at: 1.2, off: 0.1, len: 1.7, wid: 1.15, c: C.red },
      { at: 4.6, off: -0.25, len: 2.3, wid: 0.95, c: C.red },
      { at: 8.1, off: 0.2, len: 1.5, wid: 0.85, c: C.red },
    ],
  },
  {
    // 2. orange with white
    ink: "tancho",
    body: C.orange,
    patches: [
      { at: 2.6, off: 0.3, len: 1.5, wid: 0.8, c: C.white },
      { at: 7.1, off: -0.2, len: 1.9, wid: 0.9, c: C.white },
    ],
  },
  {
    // 3. showa: black with red and white
    ink: "showa",
    body: C.black,
    patches: [
      { at: 1.0, off: 0, len: 1.6, wid: 1.15, c: C.red },
      { at: 3.6, off: 0.35, len: 1.6, wid: 0.75, c: C.white },
      { at: 5.6, off: -0.3, len: 2.1, wid: 0.85, c: C.red },
      { at: 8.6, off: 0.25, len: 1.4, wid: 0.75, c: C.white },
    ],
  },
  {
    // 4. cream with gold
    ink: "sumi",
    body: C.cream,
    patches: [
      { at: 2.1, off: -0.2, len: 2.1, wid: 0.95, c: C.gold },
      { at: 6.6, off: 0.25, len: 2.3, wid: 0.9, c: C.gold },
    ],
  },
  {
    // 5. white with three red
    ink: "kohaku2",
    body: C.white,
    patches: [
      { at: 1.5, off: -0.15, len: 1.6, wid: 1.0, c: C.red },
      { at: 5.0, off: 0.3, len: 1.7, wid: 0.85, c: C.red },
      { at: 8.6, off: -0.2, len: 1.4, wid: 0.8, c: C.red },
    ],
  },
  {
    // 6. solid red with two white
    ink: "bekko",
    body: C.red,
    patches: [
      { at: 3.1, off: 0.3, len: 1.5, wid: 0.75, c: C.white },
      { at: 7.6, off: -0.3, len: 1.6, wid: 0.8, c: C.white },
    ],
  },
  {
    // 7. all orange
    ink: "orenji",
    body: C.orange,
    patches: [],
  },
];

const THEMES = {
  light: {
    bgIn: "#f7f9f9",
    bgOut: "#eef2f3",
    paper: [240, 238, 229],
    paperShade: [66, 58, 50], // `shade` below turns greenish on warm paper
    shadow: "rgba(30, 50, 60, 0.12)",
    // Water shading: lit slopes in `hi`, shaded slopes in `shade`. Slopes
    // under `eps` stay clear; above it, alpha ramps up at `hiGain` / 0.55.
    eps: 0.004,
    hi: [255, 255, 255],
    hiGain: 1.1,
    hiMax: 0.42,
    shade: [48, 66, 80],
    shadeMax: 0.16,
    eye: "#151515",
  },
  dark: {
    bgIn: "#101619",
    bgOut: "#070a0b",
    paper: [21, 20, 19],
    paperShade: [0, 0, 0],
    shadow: "rgba(0, 0, 0, 0.4)",
    // Anything light reads loud on a dark pond: highlights are a dim
    // blue-grey, ramp up slowly, and faint swells stay clear. Black shading
    // needs a little more to show at all.
    eps: 0.009,
    hi: [130, 165, 180],
    hiGain: 0.5,
    hiMax: 0.13,
    shade: [0, 0, 0],
    shadeMax: 0.24,
    eye: "#0b0b0b",
  },
};

/** Water grid: CSS px per cell (6 if the device is struggling). */
const WATER_CELL = 4;
const WATER_CELL_SLOW = 6;
/** One wave step per 1/60 s tick, at most 3 ticks a frame, so the waves move
    at the same speed on 60, 120 or 144 Hz screens. */
const WATER_TICK = 1 / 60;
const WATER_MAX_TICKS = 3;
/** Interior damping, and the band along each edge (in cells) that ramps it
    down so waves are soaked up there instead of bouncing back. */
const WATER_DAMP = 0.965;
const WATER_SPONGE = 22;
/** Viscosity: each cell keeps this much of itself and takes the rest evenly
    from its four neighbours, smoothing crests into soft swells. */
const WATER_SELF = 0.78;
const WATER_NEIGHBOUR = 0.055;
/** Slope-to-shade gain (the dead zone and the rest are per theme). */
const WATER_K = 6;

/** Right-clicks (and touches) on these keep their normal behaviour. */
const NATIVE_TARGETS = "a, button, nav, input, textarea, [contenteditable], .glass, .glass-pill";
const PELLET_MAX = 45;
const PELLET_LIFE = 26; // s after landing
const PELLET_EAT = 0.14; // s to shrink away once eaten

/* ---------- ripples on/off, remembered in localStorage ----------
   The switch covers the visitor's own ripples: the cursor's wake, the click
   splash and food landing. The koi's wakes always show. Off by default. */

const RIPPLES_KEY = "ripples";
const RIPPLES_EVENT = "portfolio:ripples";
let ripplesMemo = null; // fallback when storage is blocked

export function readRipples() {
  try {
    return localStorage.getItem(RIPPLES_KEY) === "on";
  } catch {
    return ripplesMemo ?? false;
  }
}

export function setRipples(on) {
  ripplesMemo = on;
  try {
    localStorage.setItem(RIPPLES_KEY, on ? "on" : "off");
  } catch {
    /* still applies for this session */
  }
  window.dispatchEvent(new Event(RIPPLES_EVENT));
}

/** `storage` covers other tabs; the custom event covers this one. */
export function subscribeRipples(onChange) {
  window.addEventListener(RIPPLES_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(RIPPLES_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/* ---------- the hint's fun fact, shown once a visitor has played ---------- */

/** Fired on every food drop (right-click, or a two-finger tap). */
export const KOI_EVENT = "portfolio:koi";
const FACT_KEY = "koiFact";
const FACT_EVENT = "portfolio:koiFact";
let factMemo = false; // fallback when storage is blocked

export function readFact() {
  try {
    return factMemo || localStorage.getItem(FACT_KEY) === "1";
  } catch {
    return factMemo;
  }
}

export function markFactSeen() {
  factMemo = true;
  try {
    localStorage.setItem(FACT_KEY, "1");
  } catch {
    /* still shows for this visit */
  }
  window.dispatchEvent(new Event(FACT_EVENT));
}

export function subscribeFact(onChange) {
  window.addEventListener(FACT_EVENT, onChange);
  return () => window.removeEventListener(FACT_EVENT, onChange);
}

/* ---------- small helpers ---------- */

const between = ([a, b]) => a + Math.random() * (b - a);
/** The share of a gap to close in `dt` at `rate` per second, at any frame rate. */
const easing = (dt, rate) => 1 - Math.exp(-dt * rate);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

function makeKoi(i, x, y, S) {
  const size = KOI_SIZE * (0.9 + Math.random() * 0.4);
  const sc = S * size;
  const heading = Math.random() * TAU;
  const spacing = 17 * sc;
  const spine = new Float32Array(N * 2);
  for (let j = 0; j < N; j++) {
    spine[j * 2] = x - Math.cos(heading) * spacing * j;
    spine[j * 2 + 1] = y - Math.sin(heading) * spacing * j;
  }
  return {
    type: TYPES[i % TYPES.length],
    size,
    spine, // follow-the-leader chain, no wave
    pts: new Float32Array(N * 2), // drawn points (chain + wave + bend)
    nrm: new Float32Array(N * 2), // unit normals at each joint
    outline: new Float32Array((N * 2 + 1) * 2),
    off: new Float32Array(N), // sideways offsets from wave + bend
    heading,
    speed: 30 * sc,
    phase: Math.random() * TAU,
    finPhase: Math.random() * TAU,
    effort: 0.5, // how hard it is pushing, 0..1, smoothed: drives the tail
    turn: 0, // rad/s, smoothed
    // temperament
    cruise: 0.75 + Math.random() * 0.5,
    restful: 0.4 + Math.random() * 1.2,
    beat: (KOI_SIZE * 1.1) / size, // small koi beat faster
    // mood
    mood: "swim",
    moodLeft: Math.random() * SWIM_TIME[1],
    // the irregular drift of its path: an angle that eases toward `curveTo`
    curve: 0,
    curveTo: 0,
    curveLeft: 0,
    // company: the koi it is swimming with, and its place beside or behind it
    buddy: null,
    buddyLeft: Math.random() * COMPANY_EVERY,
    slotBack: 0,
    slotSide: 0,
    trip: 0, // 0: on the page, 1: leaving, 2: outside, 3: on its way back
    // waypoint it is swimming toward, and a safety timeout (s) for reaching it
    tx: x,
    ty: y,
    targetLeft: 0,
    // startle
    fleeX: 0,
    fleeY: 0,
    fleeDelay: -1, // ms until the koi reacts; <0 = none pending
    fleeLeft: 0, // ms of flee remaining
    fleeDur: 1,
    bend: 0,
  };
}

/* ---------- the pond ---------- */

/** Starts the pond on `canvas`; returns the teardown. */
export function startPond(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hoverMQ = window.matchMedia("(hover: hover)");

  let reduced = reduceMQ.matches;
  let ripples = readRipples(); // the visitor's own ripples; the koi's always run
  const waterOn = () => !reduced;
  let theme = THEMES.light;
  let bg = null;

  const query = new URLSearchParams(window.location.search);
  const wantsVector = query.get("koi") === "vector";
  let ink = wantsVector ? null : createInkKoi(dropInk); // null = vector koi
  let grain = null; // the paper's fibre tile, once loaded
  let pelletArt = []; // the painted food; its ring of paper follows the theme
  function dropInk() {
    if (!ink) return;
    ink.destroy();
    ink = null;
    if (W) paintBg();
  }

  let W = 0;
  let H = 0;
  let S = 1;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let koi = [];

  // pointer
  let px = -9999;
  let py = -9999;
  let lastMove = -1e9;
  let lastMoveT = 0;
  let pointerSpeed = 0; // smoothed, px/s
  let skittishUntil = 0;
  let press = null; // a touch that may become a tap (startle) or a two-finger tap (food)

  // Food pellets. `age` is seconds since landing (negative while in the
  // air); `eaten` is seconds since a koi took it (-1 = not yet).
  const pellets = [];

  let raf = 0;
  let last = 0;
  let running = false;
  let visible = true;
  const frameTimes = [];
  let slowSteps = 0; // 0: none, 1: coarser water, 2: also 1x pixels

  // Water height field: two buffers (previous, current) of gw x gh cells,
  // with a one-cell border that never moves. Plus the image the shading is
  // written into, through a Uint32Array view, and an offscreen canvas to
  // scale it up from.
  let cell = WATER_CELL;
  let gw = 0;
  let gh = 0;
  let prevH = new Float32Array(0);
  let curH = new Float32Array(0);
  let tmpH = new Float32Array(0); // scratch for the viscosity pass
  let dampMap = new Float32Array(0); // per-cell damping, lower near edges
  let dither = new Float32Array(0); // fixed 0..1 per cell, so it never flickers
  let waterImg = null;
  let waterPx = new Uint32Array(0);
  const waterCanvas = document.createElement("canvas");
  const waterCtx = waterCanvas.getContext("2d");
  let waterAcc = 0;
  // Pixel-packing: ImageData is RGBA bytes, so a Uint32 is A<<24|B<<16|G<<8|R
  // on little-endian machines (all browsers in practice).
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  const pack = littleEndian
    ? (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0
    : (r, g, b, a) => ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;

  /* ----- setup ----- */

  function paintBg() {
    if (ink) {
      bg = `rgb(${theme.paper})`;
      pelletArt = paintPellets(theme === THEMES.dark ? FOOD.dark : FOOD.light, theme.paper);
      if (!grain) return;
      const tile = tintPaper(grain, theme.paper);
      bg = ctx.createPattern(tile, "repeat");
      ink.setPaper(tile, theme === THEMES.dark);
      return;
    }
    bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
    bg.addColorStop(0, theme.bgIn);
    bg.addColorStop(1, theme.bgOut);
  }

  function readTheme() {
    theme = document.documentElement.dataset.theme === "dark" ? THEMES.dark : THEMES.light;
    if (W) paintBg();
  }

  // Where koi have been lately: an 8x5 grid over the viewport, decaying
  // with a 30 s time constant. Targets avoid hot cells, so the koi keep
  // visiting parts of the pond nobody has been to.
  const HEAT_COLS = 8;
  const HEAT_ROWS = 5;
  const heat = new Float32Array(HEAT_COLS * HEAT_ROWS);
  let heatCW = 1;
  let heatCH = 1;
  const heatAt = (x, y) =>
    heat[
      clamp(Math.floor(y / heatCH), 0, HEAT_ROWS - 1) * HEAT_COLS +
        clamp(Math.floor(x / heatCW), 0, HEAT_COLS - 1)
    ];

  /**
   * Choose a point for a koi to swim to (or, with `self` null, a spawn
   * point): the best of 12 random candidates, scored for room from the
   * other koi and their targets, for cold parts of the pond, and for a
   * sensible hop length, with a little randomness so it never looks planned.
   */
  function pick(self, fromX, fromY) {
    const inset = 60 * S;
    let meanHeat = 0;
    for (let i = 0; i < heat.length; i++) meanHeat += heat[i];
    meanHeat = Math.max(meanHeat / heat.length, 1e-3);
    let bestX = W / 2;
    let bestY = H / 2;
    let best = -Infinity;
    for (let n = 0; n < 12; n++) {
      const x = inset + Math.random() * Math.max(1, W - inset * 2);
      const y = inset + Math.random() * Math.max(1, H - inset * 2);
      let d = Infinity;
      for (const o of koi) {
        if (o === self) continue;
        d = Math.min(d, Math.hypot(x - o.spine[0], y - o.spine[1]), Math.hypot(x - o.tx, y - o.ty));
      }
      let score = Math.min(d, 420) / 420 - (1.3 * heatAt(x, y)) / meanHeat;
      if (self) {
        const hop = Math.hypot(x - fromX, y - fromY) / S;
        score -= 0.9 * Math.max(0, (hop - 450) / 450) + (hop < 160 ? 1 : 0);
        // Somewhere ahead, so it takes a long curve and not a hairpin.
        score -= 0.35 * (1 - Math.cos(Math.atan2(y - fromY, x - fromX) - self.heading));
      }
      score += Math.random() * 0.45;
      if (score > best) {
        best = score;
        bestX = x;
        bestY = y;
      }
    }
    return [bestX, bestY];
  }

  function retarget(k) {
    const hx = k.spine[0];
    const hy = k.spine[1];
    k.targetLeft = 28 + Math.random() * 14;
    if (k.trip === 1) {
      // Off the page: carry on along that side, to come back somewhere else.
      k.trip = 2;
      const far = (OFF_PAGE - 30) * S;
      const along = (Math.random() < 0.5 ? -1 : 1) * (250 + Math.random() * 350) * S;
      const beside = hx < 0 || hx > W;
      k.tx = clamp(beside ? k.tx : hx + along, -far, W + far);
      k.ty = clamp(beside ? hy + along : k.ty, -far, H + far);
      return;
    }
    if (k.trip === 2) k.trip = 3;
    else if (!k.trip && !reduced && Math.random() < TRIP_CHANCE && mayLeave()) {
      // Out over whichever edge it is heading for.
      const cos = Math.cos(k.heading);
      const sin = Math.sin(k.heading);
      const toX = (cos > 0 ? W - hx : hx) / Math.max(1e-3, Math.abs(cos));
      const toY = (sin > 0 ? H - hy : hy) / Math.max(1e-3, Math.abs(sin));
      const far = (OFF_PAGE - 30) * S;
      const reach = Math.min(toX, toY);
      k.trip = 1;
      k.buddy = null;
      k.buddyLeft = COMPANY_EVERY;
      k.tx = toX < toY ? (cos > 0 ? W + far : -far) : clamp(hx + cos * reach, 0, W);
      k.ty = toX < toY ? clamp(hy + sin * reach, 0, H) : sin > 0 ? H + far : -far;
      return;
    }
    const [x, y] = pick(k, hx, hy);
    k.tx = x;
    k.ty = y;
  }

  function mayLeave() {
    let home = 0;
    for (const k of koi) if (!k.trip) home++;
    return home > MIN_IN_VIEW[W < 768 ? 1 : 0];
  }

  /** Bring a koi the new page size left behind back within reach. */
  function gather(k) {
    const out = k.trip ? OFF_PAGE * S : 0;
    const dx = clamp(k.spine[0], -out, W + out) - k.spine[0];
    const dy = clamp(k.spine[1], -out, H + out) - k.spine[1];
    for (let j = 0; j < N; j++) {
      k.spine[j * 2] += dx;
      k.spine[j * 2 + 1] += dy;
    }
    if (!k.trip) retarget(k);
    else if (k.tx < -out || k.tx > W + out || k.ty < -out || k.ty > H + out) {
      k.trip = 2; // its next waypoint is on the page
      retarget(k);
    }
  }

  /* ----- moods ----- */

  function nextMood(k) {
    const dart = Math.random() < (MOOD_TIME / DART_EVERY);
    if (dart && !k.trip) {
      k.mood = "dart";
      k.moodLeft = 0.35 + Math.random() * 0.3;
      k.curveTo = (Math.random() - 0.5) * 2.4;
    } else if (k.trip !== 2 && (k.mood === "swim" || k.mood === "dart")) {
      k.mood = "glide";
      k.moodLeft = between(GLIDE_TIME);
    } else if (k.mood === "glide" && !k.trip && Math.random() < REST_CHANCE * k.restful) {
      k.mood = "hover";
      k.moodLeft = between(REST_TIME) * (0.6 + 0.4 * k.restful);
    } else {
      k.mood = "swim";
      k.moodLeft = between(SWIM_TIME);
    }
  }

  /** Look for a nearby koi to swim with. Never one that is already following
      this one, or two would chase each other round. */
  function findCompany(k) {
    let bestD = 600 * S;
    for (const o of koi) {
      if (o === k || o.trip || o.buddy) continue;
      const d = Math.hypot(o.spine[0] - k.spine[0], o.spine[1] - k.spine[1]);
      if (d < bestD) {
        bestD = d;
        k.buddy = o;
      }
    }
    if (!k.buddy) {
      k.buddyLeft = 4 + Math.random() * 6;
      return;
    }
    k.buddyLeft = between(COMPANY_TIME);
    const o = k.buddy;
    const side =
      Math.cos(o.heading) * (k.spine[1] - o.spine[1]) - Math.sin(o.heading) * (k.spine[0] - o.spine[0]);
    // Alongside, a little behind; or trailing past its tail.
    const beside = Math.random() < 0.6;
    k.slotBack = beside ? 30 + Math.random() * 80 : 290 + Math.random() * 50;
    k.slotSide = (side > 0 ? 1 : -1) * (beside ? 85 + Math.random() * 35 : 25);
  }

  function leaveCompany(k) {
    k.buddy = null;
    k.buddyLeft = COMPANY_EVERY * (0.4 + Math.random() * 1.2);
  }

  function initKoi() {
    const extra = wantsVector ? 0 : 1; // the orange one, on phones too
    const count = (W < 768 ? 4 : 6) + extra;
    heat.fill(0);
    koi = [];
    // One at a time, so each spawn point accounts for the ones before it.
    for (let i = 0; i < count; i++) {
      const [x, y] = pick(null, 0, 0);
      const k = makeKoi(extra && i === count - 1 ? TYPES.length - 1 : i, x, y, S);
      koi.push(k);
      ink?.load(k.type.ink);
    }
    for (const k of koi) retarget(k);
  }

  /** Heat bookkeeping, once per frame. */
  function stepHeat(dt) {
    const decay = Math.exp(-dt / 30);
    for (let i = 0; i < heat.length; i++) heat[i] *= decay;
    for (const k of koi) {
      if (k.trip) continue;
      const c =
        clamp(Math.floor(k.spine[1] / heatCH), 0, HEAT_ROWS - 1) * HEAT_COLS +
        clamp(Math.floor(k.spine[0] / heatCW), 0, HEAT_COLS - 1);
      heat[c] += dt;
    }
  }

  function resize(force = false) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    // Re-read on every resize: browser zoom changes it. Not once the slow-
    // device fallback has pinned it to 1.
    if (slowSteps < 2) dpr = Math.min(window.devicePixelRatio || 1, 2);
    const big = Math.abs(w - W) > 200 || Math.abs(h - H) > 200;
    const countChanged = w < 768 !== W < 768;
    W = w;
    H = h;
    S = clamp(W / 1440, 0.65, 1.25);
    heatCW = W / HEAT_COLS;
    heatCH = H / HEAT_ROWS;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ink?.resize(W, H, dpr);
    if (!ink || !bg) paintBg(); // the paper is a repeating tile: any size fits
    initWater();
    if (force || big || countChanged || koi.length === 0) initKoi();
    else for (const k of koi) gather(k);
  }

  function initWater() {
    gw = Math.ceil(W / cell) + 2;
    gh = Math.ceil(H / cell) + 2;
    prevH = new Float32Array(gw * gh);
    curH = new Float32Array(gw * gh);
    tmpH = new Float32Array(gw * gh);
    dampMap = new Float32Array(gw * gh);
    dither = new Float32Array(gw * gh).map(Math.random);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const d = Math.min(x, y, gw - 1 - x, gh - 1 - y); // cells to nearest edge
        dampMap[y * gw + x] =
          d < WATER_SPONGE ? WATER_DAMP - 0.2 * (1 - d / WATER_SPONGE) ** 2 : WATER_DAMP;
      }
    }
    waterCanvas.width = gw;
    waterCanvas.height = gh;
    waterImg = waterCtx.createImageData(gw, gh);
    waterPx = new Uint32Array(waterImg.data.buffer);
    waterAcc = 0;
  }

  /** Push the surface at (x, y) CSS px: a smooth cosine bump of `amp`
      (negative = down) over `radius` cells, clamped to ±2.5. */
  function poke(x, y, amp, radius) {
    if (!waterOn() || !gw) return;
    const cx = x / cell + 1;
    const cy = y / cell + 1;
    const r = Math.ceil(radius);
    const x0 = Math.max(1, Math.floor(cx - r));
    const x1 = Math.min(gw - 2, Math.ceil(cx + r));
    const y0 = Math.max(1, Math.floor(cy - r));
    const y1 = Math.min(gh - 2, Math.ceil(cy + r));
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const d = Math.hypot(gx - cx, gy - cy);
        if (d > radius) continue;
        const i = gy * gw + gx;
        const v = curH[i] + amp * (0.5 + 0.5 * Math.cos((Math.PI * d) / radius));
        curH[i] = v > 2.5 ? 2.5 : v < -2.5 ? -2.5 : v;
      }
    }
  }

  /** One step of the discrete wave equation (written over `prevH`), a
      viscosity pass into `tmpH`, then rotate the three buffers. Border
      cells are never written, so they stay at rest. */
  function stepWater() {
    for (let y = 1; y < gh - 1; y++) {
      const row = y * gw;
      for (let x = 1; x < gw - 1; x++) {
        const i = row + x;
        prevH[i] =
          ((curH[i - 1] + curH[i + 1] + curH[i - gw] + curH[i + gw]) * 0.5 - prevH[i]) *
          dampMap[i];
      }
    }
    for (let y = 1; y < gh - 1; y++) {
      const row = y * gw;
      for (let x = 1; x < gw - 1; x++) {
        const i = row + x;
        tmpH[i] =
          prevH[i] * WATER_SELF +
          (prevH[i - 1] + prevH[i + 1] + prevH[i - gw] + prevH[i + gw]) * WATER_NEIGHBOUR;
      }
    }
    const next = tmpH;
    tmpH = prevH;
    prevH = curH;
    curH = next;
  }

  /** Shade each cell by its slope toward a top-left light, then scale the
      little image up over the whole pond. */
  function paintWater(reshade) {
    // The surface only changes on a water tick (60 Hz); on the extra frames of
    // a 120/144 Hz screen the last shading is drawn again as is.
    if (reshade) shadeWater();
    // "medium" (bilinear), not "high": "high" is a bicubic resample of the
    // whole viewport every frame, which alone held a 2x screen at ~30 fps.
    // On this already-smooth image the two differ by at most 3/255.
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "medium";
    ctx.drawImage(waterCanvas, -cell, -cell, gw * cell, gh * cell);
  }

  function shadeWater() {
    const { eps, hiGain, hiMax, shadeMax } = theme;
    const [hr, hg, hb] = theme.hi;
    const [sr, sg, sb] = ink ? theme.paperShade : theme.shade;
    for (let y = 1; y < gh - 1; y++) {
      const row = y * gw;
      for (let x = 1; x < gw - 1; x++) {
        const i = row + x;
        const v = -(curH[i + 1] - curH[i - 1] + (curH[i + gw] - curH[i - gw])) * WATER_K;
        // Alpha ramps up from the dead zone rather than jumping, so faint
        // swells fade in smoothly instead of showing a hard edge. The
        // dither rounds alpha up or down per cell instead of always down,
        // so those faint fades don't step into visible bands.
        if (v > eps) {
          const s1 = (v - eps) * hiGain;
          const a = s1 < hiMax ? s1 : hiMax;
          waterPx[i] = pack(hr, hg, hb, (a * 255 + dither[i]) | 0);
        } else if (v < -eps) {
          const s2 = (-v - eps) * 0.55;
          const a = s2 < shadeMax ? s2 : shadeMax;
          waterPx[i] = pack(sr, sg, sb, (a * 255 + dither[i]) | 0);
        } else {
          waterPx[i] = 0;
        }
      }
    }
    waterCtx.putImageData(waterImg, 0, 0);
  }

  /* ----- food ----- */

  /** Scatter 6–9 pellets around (x, y); they land over 220 ms and drift out. */
  function dropFood(x, y) {
    window.dispatchEvent(new Event(KOI_EVENT));
    const n = 6 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const d = Math.random() ** 0.6 * 42 * S;
      const v = 20 + Math.random() * 30;
      pellets.push({
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: (3.4 + Math.random() * 1.4) * S,
        age: -0.001 - Math.random() * 0.22,
        eaten: -1,
        seed: ((i + Math.random()) / 8) * TAU, // deals the eight paintings out, so all three colours show
      });
    }
    if (pellets.length > PELLET_MAX) pellets.splice(0, pellets.length - PELLET_MAX);
  }

  function stepPellets(dt) {
    const drag = Math.exp(-dt * 2.2);
    for (let i = pellets.length - 1; i >= 0; i--) {
      const p = pellets[i];
      const was = p.age;
      p.age += dt;
      if (p.age < 0) continue; // still in the air
      if (was < 0 && ripples) poke(p.x, p.y, -0.22, 3.2);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.eaten >= 0) p.eaten += dt;
      if (p.eaten > PELLET_EAT || p.age > PELLET_LIFE) pellets.splice(i, 1);
    }
  }

  /** The closest landed, uneaten pellet within 650*S of (x, y), or null. */
  function nearestFood(x, y) {
    let best = null;
    let bestD = 650 * S;
    for (const p of pellets) {
      if (p.age < 0 || p.eaten >= 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function drawPellets() {
    for (const p of pellets) {
      if (p.age < 0) continue;
      // Pop in over 170 ms with a little overshoot, shrink away once
      // eaten, fade over the last 2 s.
      const t = Math.min(1, p.age / 0.17);
      let s = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
      if (p.eaten >= 0) s *= 1 - p.eaten / PELLET_EAT;
      if (s <= 0) continue;
      const r = p.r * s;
      const bob = Math.sin(p.age * 2.4 + p.seed);
      ctx.globalAlpha = clamp((PELLET_LIFE - p.age) / 2, 0, 1);
      if (ink) {
        // Nearly one size: p.r varies by a third, these by a tenth.
        const w = pelletWidth((3.4 * S + p.r * 0.3) * s);
        const art = pelletArt[Math.floor((p.seed / TAU) * pelletArt.length) % pelletArt.length];
        ctx.drawImage(art, p.x - w / 2, p.y + bob - w / 2, w, w);
        continue;
      }
      ctx.fillStyle = "rgba(32, 48, 56, 0.18)";
      ctx.beginPath();
      ctx.arc(p.x + 3 * S, p.y + 4 * S, r * 1.1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#a86f36";
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#d6a466";
      ctx.beginPath();
      ctx.arc(p.x - 0.3 * r, p.y + bob - 0.3 * r, 0.42 * r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ----- simulation ----- */

  function step(k, dt, now) {
    const sc = S * k.size;
    const spacing = 17 * sc;
    const hx = k.spine[0];
    const hy = k.spine[1];
    // Reduced motion slows what can be seen; one caught off the page still
    // swims back at full speed.
    const slow = reduced && hx > 0 && hx < W && hy > 0 && hy < H;

    // Start a pending startle once its reaction delay has passed.
    if (k.fleeDelay >= 0) {
      k.fleeDelay -= dt * 1000;
      if (k.fleeDelay < 0) {
        k.fleeLeft = k.fleeDur;
        const side =
          Math.cos(k.heading) * (k.fleeY - hy) - Math.sin(k.heading) * (k.fleeX - hx);
        // C-bend away from the side the disturbance came from.
        k.bend = side > 0 ? -1 : 1;
      }
    }
    k.bend *= Math.exp(-dt * 4.2);

    // Back on the page: the trip is over.
    const inset = 40 * S;
    if (k.trip === 3 && hx > inset && hx < W - inset && hy > inset && hy < H - inset) k.trip = 0;

    let vx = 0;
    let vy = 0;
    let target; // speed to reach, px/s
    let push; // effort to reach, 0..1
    let ease; // how fast the speed follows, per second
    let turnRate; // most it turns, rad/s
    let turnEase; // how fast the turn follows, per second
    const fleeing = k.fleeLeft > 0;

    // Soft walls: a push back that ramps up (squared) from 70*S inside a line.
    // The line is the page's edge, or well outside it for a koi on a trip.
    const wall = 70 * S;
    const out = k.trip ? (OFF_PAGE + 60) * S : fleeing ? 0 : 25 * S;
    const pushL = hx + out < wall ? ((wall - hx - out) / wall) ** 2 : 0;
    const pushR = W - hx + out < wall ? ((wall - (W - hx) - out) / wall) ** 2 : 0;
    const pushT = hy + out < wall ? ((wall - hy - out) / wall) ** 2 : 0;
    const pushB = H - hy + out < wall ? ((wall - (H - hy) - out) / wall) ** 2 : 0;
    const wallX = pushL - pushR;
    const wallY = pushT - pushB;

    if (fleeing) {
      // Flee straight away from the startle point, fast, decaying.
      k.fleeLeft -= dt * 1000;
      const u = clamp(k.fleeLeft / k.fleeDur, 0, 1);
      const ax = hx - k.fleeX;
      const ay = hy - k.fleeY;
      const d = Math.hypot(ax, ay) || 1;
      vx += (ax / d) * 3 + wallX * 2.5;
      vy += (ay / d) * 3 + wallY * 2.5;
      target = (45 + 520 * Math.pow(u, 1.6)) * sc;
      push = u > 0.3 ? 1 : 0.2;
      turnRate = 7.5 * u + 1.4;
      turnEase = 18;
      ease = 9;
      if (k.buddy) leaveCompany(k);
      k.mood = "glide";
      k.moodLeft = 1.5;
    } else {
      const food = nearestFood(hx, hy);
      if (food) {
        // Go for the food, slowing as it gets close, then eat it.
        const fdx = food.x - hx;
        const fdy = food.y - hy;
        const fd = Math.hypot(fdx, fdy) || 1;
        vx += (fdx / fd) * 3 + wallX * 1.2;
        vy += (fdy / fd) * 3 + wallY * 1.2;
        target = (fd < 60 * S ? 30 : fd < 160 * S ? 55 : 85) * sc;
        push = fd < 60 * S ? 0.45 : 0.9;
        turnRate = 2.8;
        turnEase = 10;
        ease = 1.5;
        if (fd < 15 * S) {
          food.eaten = 0;
          poke(food.x, food.y, -0.35, 4);
        }
      } else {
        k.moodLeft -= dt;
        if (k.moodLeft <= 0) nextMood(k);
        const cruise = CRUISE_SPEED * k.cruise * sc;
        // Coasting loses speed slowly; pushing gains it.
        ease = 0.3 + 1.1 * k.effort;
        push = 0;
        if (reduced) {
          target = 0.8 * cruise;
          push = 0.5;
        } else if (k.mood === "swim") {
          target = cruise;
          push = 0.85;
        } else if (k.mood === "glide") {
          target = 0.3 * cruise;
        } else if (k.mood === "hover") {
          target = 3 * sc;
          ease = 0.8;
        } else {
          target = DART_SPEED * sc;
          push = 1;
          ease = 5;
        }

        // Its own path: toward the waypoint, bent by a slow irregular drift.
        k.curveLeft -= dt;
        if (k.curveLeft <= 0) {
          k.curveTo = (Math.random() * 2 - 1) * CURVE;
          k.curveLeft = 3 + Math.random() * 7;
        }
        k.curve += (k.curveTo - k.curve) * easing(dt, 0.5);
        k.targetLeft -= dt;
        const tdx = k.tx - hx;
        const tdy = k.ty - hy;
        const td = Math.hypot(tdx, tdy) || 1;
        const line = Math.atan2(tdy, tdx);
        // Arrived, out of time, or it slipped past: circling it looks lost.
        const passed = td < 220 * S && Math.cos(line - k.heading) < 0;
        if (td < (k.trip ? 60 : 100) * S || passed || k.targetLeft <= 0) retarget(k);
        const way = line + k.curve * Math.min(1, td / (300 * S));
        let own = 1;

        // Company: keep a loose place beside or behind the other koi.
        k.buddyLeft -= dt;
        if (!reduced && !k.trip && !k.buddy && k.buddyLeft <= 0) findCompany(k);
        const b = k.buddy;
        if (b && (k.buddyLeft <= 0 || b.trip || b.fleeLeft > 0 || reduced)) leaveCompany(k);
        else if (b) {
          const cos = Math.cos(b.heading);
          const sin = Math.sin(b.heading);
          let gx = b.spine[0] - (cos * k.slotBack + sin * k.slotSide) * S - hx;
          let gy = b.spine[1] - (sin * k.slotBack - cos * k.slotSide) * S - hy;
          const ahead = (gx * cos + gy * sin) / S;
          // Its place is behind it: slow down and wait, don't turn back.
          if (ahead < 0) {
            gx -= ahead * S * cos;
            gy -= ahead * S * sin;
          }
          const gd = Math.hypot(gx, gy) || 1;
          const near = Math.min(1, gd / (150 * S));
          own = 0.3;
          vx += COMPANY_PULL * ((gx / gd) * near + cos * (1 - near));
          vy += COMPANY_PULL * ((gy / gd) * near + sin * (1 - near));
          // Fall in with its pace, a little quicker while catching up.
          target = clamp(b.speed + ahead * 0.35 * sc, 3 * sc, 1.7 * CRUISE_SPEED * sc);
          push = clamp((target - k.speed) / (12 * sc), 0, 0.9);
        }
        vx += Math.cos(way) * own + wallX * 2.4;
        vy += Math.sin(way) * own + wallY * 2.4;

        // Keep off the others, measured to the nearest part of their body.
        let crowd = 0;
        for (const o of koi) {
          if (o === k) continue;
          const sep = (o === b || o.buddy === k ? 95 : 190) * S;
          let dx = 0;
          let dy = 0;
          let d = Infinity;
          for (let j = 0; j < N; j += 4) {
            const ox = hx - o.spine[j * 2];
            const oy = hy - o.spine[j * 2 + 1];
            const od = Math.hypot(ox, oy);
            if (od < d) {
              d = od;
              dx = ox;
              dy = oy;
            }
          }
          if (d > 0 && d < sep) {
            const f = (1 - d / sep) ** 2;
            crowd = Math.max(crowd, f);
            vx += (dx / d) * f * 2.2;
            vy += (dy / d) * f * 2.2;
          }
        }

        // Curiosity toward a recently moved pointer.
        let curious = 0;
        if (!reduced && now - lastMove < 2500 && now > skittishUntil) {
          const dx = px - hx;
          const dy = py - hy;
          const d = Math.hypot(dx, dy);
          if (d < 420 && d > 0) {
            curious = 1;
            const close = 110 * S;
            const f = d < close ? -0.9 : 1.8;
            vx += (dx / d) * f;
            vy += (dy / d) * f;
            // A sideways pull so they circle instead of stacking.
            if (d < close * 1.6) {
              vx += (-dy / d) * 0.8;
              vy += (dx / d) * 0.8;
            }
          }
        }

        // Something to turn away from or go and see: wake up and swim.
        const urge = Math.min(1, Math.max(Math.abs(wallX), Math.abs(wallY), crowd * 1.5, curious));
        if (urge > 0.25) {
          target = Math.max(target, cruise * (0.6 + 0.5 * urge));
          push = Math.max(push, 0.4 + 0.5 * urge);
        }
        // Long curves; tighter only for a reason, and hardly any while still.
        turnRate = (0.45 + 1.05 * urge) * clamp(k.speed / (22 * sc), 0.15, 1);
        turnEase = 2.5;
      }

      // Crowd in round the food, only just apart.
      if (food) {
        const sep = 55 * S;
        for (const o of koi) {
          if (o === k) continue;
          const dx = hx - o.spine[0];
          const dy = hy - o.spine[1];
          const d = Math.hypot(dx, dy);
          if (d > 0 && d < sep) {
            const f = 1.5 * (1 - d / sep) ** 2;
            vx += (dx / d) * f;
            vy += (dy / d) * f;
          }
        }
      }
    }

    // Turn toward the desired direction. The turn itself eases in and out.
    const diff = wrap(Math.atan2(vy, vx) - k.heading);
    const turn = clamp(diff * turnEase * 0.4, -turnRate, turnRate);
    k.turn += (turn - k.turn) * easing(dt, turnEase);
    k.heading = wrap(k.heading + k.turn * dt);
    // The head can't point further off the body's line than a real fish's
    // neck allows — it has to swim the body round, not spin in place.
    const bodyDir = Math.atan2(k.spine[1] - k.spine[3], k.spine[0] - k.spine[2]);
    k.heading = wrap(bodyDir + clamp(wrap(k.heading - bodyDir), -HEAD_LIMIT, HEAD_LIMIT));
    k.speed += (target * (slow ? 0.15 : 1) - k.speed) * easing(dt, ease);
    k.effort += (push - k.effort) * easing(dt, fleeing || k.mood === "dart" ? 14 : 2.5);

    // Move the head, then let the chain follow — with a joint limit, so each
    // segment can only angle so far from the one ahead of it. Without it a
    // hard turn folds the body back on itself into a loop.
    k.spine[0] += Math.cos(k.heading) * k.speed * dt;
    k.spine[1] += Math.sin(k.heading) * k.speed * dt;
    let prevAngle = k.heading + Math.PI; // tailward direction of the head
    for (let j = 1; j < N; j++) {
      const ax = k.spine[(j - 1) * 2];
      const ay = k.spine[(j - 1) * 2 + 1];
      const raw = Math.atan2(k.spine[j * 2 + 1] - ay, k.spine[j * 2] - ax);
      const angle = prevAngle + clamp(wrap(raw - prevAngle), -JOINT_LIMIT, JOINT_LIMIT);
      k.spine[j * 2] = ax + Math.cos(angle) * spacing;
      k.spine[j * 2 + 1] = ay + Math.sin(angle) * spacing;
      prevAngle = angle;
    }

    // Swim wave: rigid front, swinging tail. It beats with the effort, and all
    // but stops while the koi coasts.
    const amp = sc * (0.8 + k.effort * (8 + 15 * Math.min(1, k.speed / (200 * sc))));
    const beat = 0.5 + k.effort * (TAIL_BEAT * 0.6 + k.speed / (18 * sc));
    k.phase += dt * beat * k.beat * (reduced ? 0.4 : 1);
    // The side fins keep sculling, slowly, to hold it still.
    k.finPhase += dt * (1.8 + 4 * k.effort) * k.beat * (reduced ? 0.4 : 1);

    // Sideways offsets the swim wave and the startle C-bend ask for.
    for (let j = 0; j < N; j++) {
      const t = j / (N - 1);
      k.off[j] =
        Math.sin(k.phase - j * 0.3) * amp * Math.pow(t, 2.2) +
        Math.sin(k.phase - j * 0.3 + 3.14) * amp * 0.14 * Math.pow(1 - t, 2) +
        k.bend * Math.pow(t, 1.5) * 26 * sc;
    }

    // Rebuild the drawn body from the head, turning those offsets into bend
    // angles at each joint instead of pushing points sideways. Segments keep
    // their length (no stretched or crossed-over tail), and every joint's
    // bend is capped, so wave + C-bend + a tight turn still can't loop.
    const hnx = Math.sin(k.heading);
    const hny = -Math.cos(k.heading);
    k.pts[0] = k.spine[0] + hnx * k.off[0];
    k.pts[1] = k.spine[1] + hny * k.off[0];
    let drawPrev = k.heading + Math.PI;
    for (let j = 1; j < N; j++) {
      const spineA = Math.atan2(
        k.spine[j * 2 + 1] - k.spine[(j - 1) * 2 + 1],
        k.spine[j * 2] - k.spine[(j - 1) * 2],
      );
      const waveA = Math.atan2(k.off[j] - k.off[j - 1], spacing);
      const ang =
        drawPrev + clamp(wrap(spineA - waveA - drawPrev), -DRAW_LIMIT, DRAW_LIMIT);
      k.pts[j * 2] = k.pts[(j - 1) * 2] + Math.cos(ang) * spacing;
      k.pts[j * 2 + 1] = k.pts[(j - 1) * 2 + 1] + Math.sin(ang) * spacing;
      drawPrev = ang;
    }

    // Normals from the drawn body, so the outline width follows its shape.
    for (let j = 0; j < N; j++) {
      const a = Math.max(0, j - 1);
      const b = Math.min(N - 1, j + 1);
      const dx = k.pts[a * 2] - k.pts[b * 2];
      const dy = k.pts[a * 2 + 1] - k.pts[b * 2 + 1];
      const d = Math.hypot(dx, dy) || 1;
      k.nrm[j * 2] = -dy / d;
      k.nrm[j * 2 + 1] = dx / d;
    }
  }

  /* ----- drawing ----- */

  // Trace the smoothed closed body outline into the current path.
  function traceBody(k, ox = 0, oy = 0) {
    const sp = 17 * S * k.size;
    const o = k.outline;
    let n = 0;
    // Nose, ahead of the first joint.
    const hdx = k.pts[0] - k.pts[2];
    const hdy = k.pts[1] - k.pts[3];
    const hd = Math.hypot(hdx, hdy) || 1;
    o[n++] = k.pts[0] + (hdx / hd) * sp * 0.65;
    o[n++] = k.pts[1] + (hdy / hd) * sp * 0.65;
    for (let j = 0; j < N; j++) {
      const w = WIDTH[j] * sp;
      o[n++] = k.pts[j * 2] + k.nrm[j * 2] * w;
      o[n++] = k.pts[j * 2 + 1] + k.nrm[j * 2 + 1] * w;
    }
    for (let j = N - 1; j >= 0; j--) {
      const w = WIDTH[j] * sp;
      o[n++] = k.pts[j * 2] - k.nrm[j * 2] * w;
      o[n++] = k.pts[j * 2 + 1] - k.nrm[j * 2 + 1] * w;
    }
    const count = n / 2;
    // Quadratic curves through the midpoints of the closed polygon.
    ctx.beginPath();
    const lx = (o[(count - 1) * 2] + o[0]) / 2 + ox;
    const ly = (o[(count - 1) * 2 + 1] + o[1]) / 2 + oy;
    ctx.moveTo(lx, ly);
    for (let i = 0; i < count; i++) {
      const nI = (i + 1) % count;
      ctx.quadraticCurveTo(
        o[i * 2] + ox,
        o[i * 2 + 1] + oy,
        (o[i * 2] + o[nI * 2]) / 2 + ox,
        (o[i * 2 + 1] + o[nI * 2 + 1]) / 2 + oy,
      );
    }
    ctx.closePath();
  }

  function drawTail(k) {
    const sp = 17 * S * k.size;
    const bx = k.pts[(N - 1) * 2];
    const by = k.pts[(N - 1) * 2 + 1];
    let dx = bx - k.pts[(N - 2) * 2];
    let dy = by - k.pts[(N - 2) * 2 + 1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    const nx = -dy;
    const ny = dx;
    const sway = Math.sin(k.phase - N * 0.3) * 0.35 * (0.15 + 0.85 * k.effort);
    const L = sp * 2.3;
    const Wd = sp * 1.15;
    const tx = bx + dx * L;
    const ty = by + dy * L;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(
      bx + dx * L * 0.5 + nx * Wd * (1 + sway),
      by + dy * L * 0.5 + ny * Wd * (1 + sway),
      tx + nx * Wd * (0.9 + sway),
      ty + ny * Wd * (0.9 + sway),
    );
    ctx.quadraticCurveTo(
      tx - dx * L * 0.25,
      ty - dy * L * 0.25,
      tx - nx * Wd * (0.9 - sway),
      ty - ny * Wd * (0.9 - sway),
    );
    ctx.quadraticCurveTo(
      bx + dx * L * 0.5 - nx * Wd * (1 - sway),
      by + dy * L * 0.5 - ny * Wd * (1 - sway),
      bx,
      by,
    );
    ctx.closePath();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = k.type.body;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawFins(k) {
    const sp = 17 * S * k.size;
    const j = 2;
    const x = k.pts[j * 2];
    const y = k.pts[j * 2 + 1];
    const nx = k.nrm[j * 2];
    const ny = k.nrm[j * 2 + 1];
    // Unit vector pointing back along the body.
    let bx = k.pts[(j + 1) * 2] - x;
    let by = k.pts[(j + 1) * 2 + 1] - y;
    const bd = Math.hypot(bx, by) || 1;
    bx /= bd;
    by /= bd;
    const flap = Math.sin(k.finPhase) * 0.2;
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = k.type.body;
    for (let s = -1; s <= 1; s += 2) {
      const out = 0.85 + flap;
      const angle = Math.atan2(by * 0.6 + ny * s * out, bx * 0.6 + nx * s * out);
      const reach = WIDTH[j] * sp;
      ctx.beginPath();
      ctx.ellipse(
        x + nx * s * reach * 0.9 + Math.cos(angle) * sp * 0.5,
        y + ny * s * reach * 0.9 + Math.sin(angle) * sp * 0.5,
        sp * 0.95,
        sp * 0.42,
        angle,
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawKoi(k) {
    const sp = 17 * S * k.size;

    // Soft shadow on the pond floor: two offset silhouettes.
    ctx.fillStyle = theme.shadow;
    traceBody(k, 7 * S, 11 * S);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    traceBody(k, 10 * S, 15 * S);
    ctx.fill();
    ctx.globalAlpha = 1;

    drawTail(k);
    drawFins(k);

    // Body, then patches and sheen clipped to it.
    traceBody(k);
    ctx.fillStyle = k.type.body;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (const p of k.type.patches) {
      const j = Math.min(N - 1, Math.floor(p.at));
      const f = p.at - j;
      const j2 = Math.min(N - 1, j + 1);
      const x = k.pts[j * 2] + (k.pts[j2 * 2] - k.pts[j * 2]) * f;
      const y = k.pts[j * 2 + 1] + (k.pts[j2 * 2 + 1] - k.pts[j * 2 + 1]) * f;
      const nx = k.nrm[j * 2];
      const ny = k.nrm[j * 2 + 1];
      const half = WIDTH[j] * sp;
      ctx.beginPath();
      ctx.ellipse(
        x + nx * p.off * half,
        y + ny * p.off * half,
        (p.len * sp) / 2,
        p.wid * half,
        Math.atan2(-nx, ny),
        0,
        TAU,
      );
      ctx.fillStyle = p.c;
      ctx.fill();
    }
    // Sheen across the back.
    const j = 4;
    const cx = k.pts[j * 2];
    const cy = k.pts[j * 2 + 1];
    const half = WIDTH[j] * sp;
    const g = ctx.createLinearGradient(
      cx + k.nrm[j * 2] * half,
      cy + k.nrm[j * 2 + 1] * half,
      cx - k.nrm[j * 2] * half,
      cy - k.nrm[j * 2 + 1] * half,
    );
    g.addColorStop(0, "rgba(255,255,255,0.22)");
    g.addColorStop(0.45, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(0,0,0,0.08)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - sp * 12, cy - sp * 12, sp * 24, sp * 24);
    ctx.restore();

    // Eyes, a third of the way from the first joint to the second.
    const ex = k.pts[0] + (k.pts[2] - k.pts[0]) * 0.35;
    const ey = k.pts[1] + (k.pts[3] - k.pts[1]) * 0.35;
    const ew = ((WIDTH[0] + WIDTH[1]) / 2) * sp * 0.55;
    ctx.fillStyle = theme.eye;
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.arc(ex + k.nrm[0] * ew * s, ey + k.nrm[1] * ew * s, 1.7 * S * k.size, 0, TAU);
      ctx.fill();
    }
  }

  /* ----- loop ----- */

  function frame(ts) {
    raf = 0;
    if (!running) return;
    // Not laid out yet (a 0x0 embed): wait, or the first paint throws and the
    // loop never restarts.
    if (!W) {
      raf = requestAnimationFrame(frame);
      return;
    }
    // Moved to a screen of another pixel density: the size in CSS px is the
    // same, so the ResizeObserver stays quiet.
    if (slowSteps < 2 && dpr !== Math.min(window.devicePixelRatio || 1, 2)) resize();
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    const now = performance.now();

    stepPellets(dt);
    for (const k of koi) step(k, dt, now);
    stepHeat(dt);

    let ticks = 0;
    if (waterOn()) {
      // Swimming koi stir the surface: a trough at the tail, a little at the head.
      for (const k of koi) {
        const sc = S * k.size;
        if (k.speed <= 0.15 * 66 * sc) continue; // 66*sc = top cruising speed
        const q = Math.min(1, k.speed / (150 * sc));
        poke(k.pts[(N - 1) * 2], k.pts[(N - 1) * 2 + 1], -0.03 * q * q, 3.5);
        poke(k.pts[0], k.pts[1], -0.015 * q, 3.2);
      }
      // Fixed timestep, so wave speed doesn't depend on the refresh rate.
      waterAcc += dt;
      while (waterAcc >= WATER_TICK && ticks < WATER_MAX_TICKS) {
        stepWater();
        waterAcc -= WATER_TICK;
        ticks++;
      }
      if (ticks === WATER_MAX_TICKS) waterAcc = 0;
    }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (!ink) {
      drawPellets();
      for (const k of koi) drawKoi(k);
    } else {
      if (grain) {
        ink.draw(koi, S);
        ctx.drawImage(ink.canvas, 0, 0, W, H);
      }
      drawPellets(); // floating, so a koi passing under doesn't hide them
    }
    if (waterOn()) paintWater(ticks > 0);

    // Too slow? First coarsen the water grid, then drop to 1x pixels.
    if (slowSteps < 2) {
      frameTimes.push(performance.now() - now);
      if (frameTimes.length >= 30) {
        const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
        frameTimes.length = 0;
        if (avg > 24) {
          if (slowSteps === 0) {
            cell = WATER_CELL_SLOW;
            initWater();
            slowSteps = 1;
          } else {
            slowSteps = 2; // before resize(), which re-reads dpr only below 2
            if (dpr > 1) {
              dpr = 1;
              resize();
            }
          }
        }
      }
    }

    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || document.hidden || !visible) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ----- input ----- */

  function onMove(e) {
    // A first finger that wanders more than 10px won't become a two-finger
    // tap: startle now.
    if (press && e.pointerId === press.id) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) tapIfPending();
    }
    if (reduced || e.pointerType === "touch" || !hoverMQ.matches) return;
    const x = e.clientX;
    const y = e.clientY;
    const t = performance.now();
    const fromX = px;
    const fromY = py;
    const dist = Math.hypot(x - fromX, y - fromY);
    const dtMs = t - lastMoveT;
    px = x;
    py = y;
    lastMove = t;
    lastMoveT = t;
    // First event, or back after a pause: no speed to speak of yet.
    if (fromX < -9000 || dtMs > 250 || dtMs <= 0) {
      pointerSpeed = 0;
      return;
    }
    pointerSpeed = pointerSpeed * 0.6 + (dist / (dtMs / 1000)) * 0.4;

    // A hand dragged through the water: slow movement leaves almost
    // nothing, fast movement a real wake. Interpolate along the path, but
    // never more than 260px per event so a jumping pointer can't draw a
    // streak across the pond.
    const k = Math.min(1, pointerSpeed / 1100);
    if (!ripples || k <= 0.02 || dist === 0) return;
    const span = Math.min(dist, 260);
    const ux = (x - fromX) / dist;
    const uy = (y - fromY) / dist;
    const amp = -0.04 * Math.pow(k, 1.2);
    const radius = 4 + 2 * k;
    for (let d = 0; d <= span; d += 3.6) {
      poke(x - ux * (span - d), y - uy * (span - d), amp, radius);
    }
  }

  function onDown(e) {
    if (reduced) return;
    const x = e.clientX;
    const y = e.clientY;
    // Touch: one finger is a tap (startle on release); a second finger
    // landing while the first is still down is a two-finger tap, which
    // drops food between the two and cancels the startle.
    if (e.pointerType === "touch") {
      if (press) {
        press.ids.add(e.pointerId);
        if (!press.done) {
          press.done = true;
          dropFood((press.x + x) / 2, (press.y + y) / 2);
        }
        return;
      }
      if (e.target.closest?.(NATIVE_TARGETS)) return startle(x, y);
      press = { id: e.pointerId, x, y, ids: new Set([e.pointerId]), done: false };
      return;
    }
    // Right (or ctrl-) click is for feeding, below.
    if (e.button !== 0 || e.ctrlKey) return;
    startle(x, y);
  }

  /** A finger lifting (or the browser taking over the touch): a lone
      finger that hasn't fed is a tap. The press ends once all are up. */
  function onUp(e) {
    if (!press || !press.ids.has(e.pointerId)) return;
    tapIfPending();
    press.ids.delete(e.pointerId);
    if (press.ids.size === 0) press = null;
  }

  function tapIfPending() {
    if (press.done) return;
    press.done = true;
    startle(press.x, press.y);
  }

  function onContextMenu(e) {
    if (reduced || e.target.closest?.(NATIVE_TARGETS)) return;
    e.preventDefault();
    // A touch long-press can fire this too; on touch, food is a two-finger tap.
    if (press || e.pointerType === "touch") return;
    dropFood(e.clientX, e.clientY);
  }

  function startle(x, y) {
    // Splash: a sharp dip with a broader lift around it.
    if (ripples) {
      poke(x, y, -0.9, 7);
      poke(x, y, 0.25, 11);
    }
    skittishUntil = performance.now() + 3800;
    for (const k of koi) {
      const d = Math.hypot(k.spine[0] - x, k.spine[1] - y);
      if (d >= 950) continue;
      k.fleeX = x;
      k.fleeY = y;
      k.fleeDelay = d * 0.22 + Math.random() * 60;
      k.fleeDur = 520 + (1 - Math.min(1, d / 950)) * 620;
    }
  }

  const onVisibility = () => (document.hidden ? stop() : start());
  // Reduced motion flattens the water, so it comes back calm.
  const onWaterChange = () => {
    reduced = reduceMQ.matches;
    ripples = readRipples();
    if (!waterOn()) {
      prevH.fill(0);
      curH.fill(0);
      tmpH.fill(0);
    }
  };

  /* ----- wire up ----- */

  readTheme();
  resize(true);
  if (ink) {
    loadImage("/koi/paper.webp").then((img) => {
      grain = img;
      if (ink) paintBg();
    }, dropInk);
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
    else stop();
  });
  io.observe(canvas);

  const mo = new MutationObserver(readTheme);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "class"],
  });

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onUp, { passive: true });
  window.addEventListener("contextmenu", onContextMenu);
  document.addEventListener("visibilitychange", onVisibility);
  reduceMQ.addEventListener("change", onWaterChange);
  const unsubscribeRipples = subscribeRipples(onWaterChange);

  start();

  return () => {
    stop();
    ink?.destroy();
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("contextmenu", onContextMenu);
    document.removeEventListener("visibilitychange", onVisibility);
    press = null;
    reduceMQ.removeEventListener("change", onWaterChange);
    unsubscribeRipples();
  };
}
