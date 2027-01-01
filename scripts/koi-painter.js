/* The brush behind static/koi/*.webp, taken from the approved "bold brush" mockup.
   Runs in a page opened by bake-koi.mjs, which asks for one image part at a time. */

/* ---------- the paper: a seamless fibre tile ---------- */
let seed=1; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const j=a=>(rnd()-.5)*2*a;
const N=new Float32Array(65536);for(let i=0;i<65536;i++)N[i]=rnd();
function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y);let a=x-xi,b=y-yi;a=a*a*(3-2*a);b=b*b*(3-2*b);
  const X=xi&255,X1=(xi+1)&255,Y=(yi&255)<<8,Y1=((yi+1)&255)<<8;
  const p=N[Y+X],q=N[Y+X1],r=N[Y1+X],s=N[Y1+X1];return p+(q-p)*a+(r-p)*b+(p-q-r+s)*a*b}

const TS=1024,tile=new Float32Array(TS*TS);
{const c=new OffscreenCanvas(TS,TS),g=c.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,TS,TS);
 for(let i=0;i<5200;i++){const x=rnd()*TS,y=rnd()*TS,a=j(.9)+(rnd()<.25?1.5:0),l=12+rnd()*60;
  g.strokeStyle=rnd()<.5?'rgba(255,255,255,.2)':'rgba(0,0,0,.17)';g.lineWidth=.8+rnd()*1.6;
  for(const ox of[-TS,0,TS])for(const oy of[-TS,0,TS]){if(x+ox<-90||x+ox>TS+90||y+oy<-90||y+oy>TS+90)continue;
   g.beginPath();g.moveTo(x+ox,y+oy);g.quadraticCurveTo(x+ox+Math.cos(a)*l*.5+6,y+oy+Math.sin(a)*l*.5-5,x+ox+Math.cos(a)*l,y+oy+Math.sin(a)*l);g.stroke()}}
 const d=g.getImageData(0,0,TS,TS).data;
 for(let i=0;i<TS*TS;i++){const x=i%TS,y=i/TS|0;tile[i]=d[i*4]/255*.6+vn(x*.25,y*.25)*.25+vn(x*.5+5,y*.5)*.15}}
const grain=(x,y)=>tile[((y&1023)<<10)+(x&1023)];

// ---------- seeded noise ----------
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, y, s) => {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// ---------- the brush ----------
const PAPER = [240, 238, 229];
// what full-strength ink lets through of the paper, per channel
const INK = { k: [23, 22, 26], r: [203, 38, 20], o: [226, 88, 8] };
const LOG = Object.fromEntries(Object.entries(INK).map(([k, c]) => [k, c.map((v, i) => Math.log(v / PAPER[i]))]));

// A stroke is a path of [x, y, width]. Every bristle runs the full path, carries its own ink,
// lands and lifts at its own moment, and skips over the paper tooth once it runs low.
function stroke(tile, pts, o, seed) {
  const { W, H, map, k, tex, C } = tile;
  const wet = o.wet ?? 1, dry = o.dry ?? .5, tone = o.tone ?? 1, side = o.side ?? 0;
  const fray = o.fray ?? 1, blunt = o.blunt ?? 1, pool = o.pool ?? .34, wob = o.wob ?? .16;
  // Catmull-Rom through the points, in tile pixels
  const P = pts.map(([x, y, w]) => [...map(x, y), Math.max(w * k * tile.bold, tile.min) / 2]);
  const raw = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let q = 0; q < 60; q++) {
      const t = q / 60, t2 = t * t, t3 = t2 * t;
      raw.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  raw.push(P[P.length - 1]);
  const at = [0];
  for (let i = 1; i < raw.length; i++) at.push(at[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const nrm = raw.map((_, i) => { const a = raw[Math.max(0, i - 2)], b = raw[Math.min(raw.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const L = at[at.length - 1], hm = Math.max(...P.map(p => p[2]));
  const K = Math.max(hm / tex, 1.2);            // bristle clumps across half the brush
  const buf = new Float32Array(W * H);
  const step = .45, u = tile.u;
  for (let s = 0, i = 0; s <= L; s += step) {
    while (i < raw.length - 2 && at[i + 1] < s) i++;
    const f = clamp((s - at[i]) / (at[i + 1] - at[i] || 1)), A = raw[i], B = raw[i + 1];
    const h0 = Math.max(.4, A[2] + (B[2] - A[2]) * f);
    const dx = nrm[i][0] + (nrm[i + 1][0] - nrm[i][0]) * f, dy = nrm[i][1] + (nrm[i + 1][1] - nrm[i][1]) * f;
    const cx = A[0] + (B[0] - A[0]) * f, cy = A[1] + (B[1] - A[1]) * f, t = s / L;
    // the two edges of a stroke never move together
    const hl = h0 * (1 + wob * 2 * (noise(s / (26 * u), 1.5, seed) - .5) + wob * .4 * (noise(s / (9 * u), 9.5, seed) - .5));
    const hr = h0 * (1 + wob * 2 * (noise(s / (31 * u), 3.5, seed) - .5) + wob * .4 * (noise(s / (8 * u), 5.5, seed) - .5));
    const hand = (noise(s / (90 * u), 20.5, seed) - .5) * .35; // speed changes under the hand
    for (let v = -1; v <= 1; v += step / h0) {
      const h = v < 0 ? hl : hr, av = Math.abs(v), b = v * K;
      const s0 = blunt * hm * .55 * (1 - Math.sqrt(1 - v * v)) + hm * (.4 * noise(v * 1.6, 40.5, seed) + .07 * noise(b * .9, 41.5, seed));
      if (s < s0) continue;
      const s1 = L - fray * hm * (1.9 * noise(v * 2.2, 50.5, seed) + .55 * noise(b * 1.7, 60.5, seed) - .6 + .4 * v * v);
      if (s > s1) continue;
      const x0 = cx - dy * v * h, y0 = cy + dx * v * h;
      const x = x0 + (noise(x0 / (4 * u), y0 / (4 * u), 71) - .5) * 1.3 * u, y = y0 + (noise(x0 / (4 * u), y0 / (4 * u), 72) - .5) * 1.3 * u;
      const xi = x | 0, yi = y | 0;
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) continue;
      // Everything the brush passed over hides what swims below, dry gaps included.
      if (av < .93) C[yi * W + xi] = 1;
      if (o.blank) continue;
      const r = .55 * noise(b * 1.0 + 100, s / (260 * u), seed + 1) + .45 * noise(b * 2.6 + 100, s / (90 * u), seed + 2);
      const tooth = .6 * noise(x / (1.7 * u), y / (1.7 * u), 81) + .4 * noise(x / (4.5 * u), y / (4.5 * u), 82);
      const load = wet - dry * Math.pow(t, 1.4) + hand * dry - .22 * Math.pow(av, 5) - .25 * smooth(s1 - hm * 1.2, s1, s) * fray;
      const cov = smooth(-.05, .07, load - .5 + (r - .5) * 1.5 + (tooth - .5) * .75);
      if (!cov) continue;
      const blot = noise(x / (38 * u), y / (38 * u), seed + 3) * .6 + noise(x / (13 * u), y / (13 * u), seed + 4) * .4;
      let d = tone * (.5 + .34 * r + .5 * (blot - .5));
      const sp = s + (blot - .5) * hm * 1.1; // pools have a ragged margin
      d += tone * pool * (1.5 * smooth(s0 + hm * .8, s0 + hm * .45, sp) + .8 * smooth(.88, .96, av + (blot - .5) * .1) * clamp(load) + 1.2 * (1 - dry) * smooth(s1 - hm * .5, s1 - hm * .25, sp));
      d *= 1 + side * v;
      d = Math.max(tone * .25, d) * cov;
      const q = yi * W + xi;
      if (d > buf[q]) buf[q] = d;
    }
  }
  if (o.blank) return;
  const c = LOG[o.ink ?? 'k'], T = tile.T;
  for (let q = 0; q < buf.length; q++) if (buf[q]) for (let j = 0; j < 3; j++) T[q * 3 + j] += c[j] * buf[q];
}

// ---------- the fish: every one painted from its own list of strokes ----------
// x runs from the nose (0) to the tail tip (about 830), y is across the back.
const RAD = Math.PI / 180;
// one press-and-flick from a root: lands on the tip, spreads, lifts
const ray = (x, y, ang, len, w, curl, o) => {
  const p = (t, ww) => { const a = (ang + curl * t) * RAD; return [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t, ww]; };
  const part = x > 600 ? 'tail' : x > 200 ? 'body' : y < 0 ? 'fin-upper' : 'fin';
  return [[p(0, w * .26), p(.3, w * .55), p(.72, w * 1.2), p(1.12, w * 1.05)], { tone: .34, wet: 1, dry: .5, fray: .9, blunt: .5, side: .35, part, ...o }];
};
// line strokes get their pressure exaggerated: thin stays thin, thick gets thicker
const K = (pts, o) => [pts.map(([x, y, w]) => [x, y, w > 6 && w < 21 ? w + (w - 6) * .8 : w]), { tone: 1.3, ...o }];
const R = (pts, o) => [pts, { ink: 'r', tone: .95, wet: 1.12, dry: .45, pool: .3, fray: .7, ...o }];
// the orange: a wash as wide as the fish
const O = (pts, o) => [pts, { ink: 'o', tone: .9, wet: 1.2, dry: .62, pool: .24, fray: .5, blunt: .25, wob: .07, ...o }];
const eye = (x, y, w, a = 0) => [[[x - w * .7, y * .8 - a, w * .5], [x, y * .8, w * 1.25], [x + w * .8, y * .8 + a, w * .45]], { tone: 1.4, dry: 0, wet: 1.5, fray: 0, blunt: .3, wob: .3 }];
const hair = (...pts) => K(pts, { tone: .85, dry: .25, wet: 1.2, fray: .2, wob: .3 });

const FISH = {
  kohaku: [
    ray(150, -70, -66, 104, 20, 14, { tone: .62, side: -.4 }), ray(158, -70, -50, 124, 44, 14, {}),
    ray(156, 70, 62, 112, 38, -16, { tone: .4, side: .5 }), ray(166, 70, 38, 128, 42, -10, { tone: .26 }),
    ray(648, -6, -27, 176, 34, 6, { tone: .7, side: -.35, dry: .65 }), ray(648, 8, 30, 158, 40, -10, { tone: .5, side: .4, dry: .6 }),
    R([[60, -2, 40], [108, -10, 98], [166, -20, 128], [222, -14, 112]], { wet: 1.2 }), R([[150, 34, 40], [210, 34, 34], [286, 26, 16]], { dry: .8 }),
    R([[306, -4, 66], [362, 8, 98], [430, 0, 64], [486, -8, 20]], { dry: .6 }),
    R([[506, -34, 18], [540, -6, 28], [622, 6, 16]], { dry: .75 }),
    K([[-2, 14, 6], [1, -14, 15], [30, -44, 17], [84, -60, 8], [128, -66, 3]]),
    K([[122, -76, 5], [200, -75, 16], [320, -64, 8], [430, -50, 4]], { dry: .75 }),
    K([[486, -40, 4], [585, -27, 11], [664, -21, 7]], { dry: .6 }),
    K([[8, 24, 6], [32, 50, 18], [82, 66, 10], [134, 70, 4]]),
    K([[196, 76, 4], [290, 70, 13], [430, 47, 6], [560, 33, 9], [656, 24, 4]], { dry: .7 }),
    K([[236, -2, 7], [300, 2, 14], [380, -3, 10], [462, -12, 3]], { dry: .55 }),
    K([[122, 62, 4], [138, 44, 8], [126, 20, 3]]),
    ray(350, -62, -34, 66, 15, 20, { tone: .6 }),
    eye(52, -44, 12, 2), eye(56, 45, 13, -1),
    hair([4, -20, 3], [-12, -34, 3], [-14, -58, 1.5]), hair([6, 24, 4], [-10, 36, 3], [-22, 54, 1.5]),
  ],
  kohaku2: [
    ray(154, -66, -74, 112, 34, 22, { tone: .44, side: -.5 }), ray(168, -68, -44, 126, 46, 16, { tone: .26 }),
    ray(150, 70, 74, 106, 18, -12, { tone: .7, side: .3 }), ray(158, 70, 55, 120, 40, -14, { tone: .32 }),
    ray(650, -4, -34, 182, 30, 12, { tone: .62, dry: .7, side: -.4 }), ray(652, -2, -16, 130, 30, 8, { tone: .25 }), ray(650, 6, 24, 172, 42, -4, { tone: .55, side: .4, dry: .7 }),
    R([[62, 4, 54], [88, 1, 64], [122, -4, 46]], { dry: .2, wet: 1.25, fray: .35 }),
    R([[190, -78, 46], [198, -10, 76], [212, 74, 60]], { wet: 1.2, dry: .35, fray: .4 }), R([[222, -14, 70], [290, 0, 78], [352, 6, 48], [404, 2, 14]], { dry: .7 }),
    R([[424, 40, 18], [474, 14, 34], [574, -6, 22]], { dry: .95 }),
    K([[6, 6, 8], [6, -20, 18], [44, -52, 14], [112, -66, 5]]),
    K([[96, -72, 4], [178, -72, 9], [262, -69, 17], [352, -56, 6]], { dry: .8 }),
    K([[402, -50, 5], [500, -34, 5], [612, -24, 12], [668, -20, 8]], { dry: .55 }),
    K([[3, 18, 9], [22, 44, 13], [66, 62, 20], [128, 72, 5]]),
    K([[226, 76, 8], [320, 65, 12], [462, 43, 4], [590, 27, 11], [660, 20, 5]], { dry: .7 }),
    K([[226, 4, 5], [300, -3, 12], [372, 2, 15], [440, 8, 4]], { dry: .5 }),
    K([[116, -62, 4], [136, -46, 9], [130, -22, 3]]),
    ray(366, -58, -48, 62, 16, 34, { tone: .5 }),
    eye(50, -48, 13, -1), eye(54, 48, 11, 2),
    hair([6, -22, 4], [-8, -40, 3], [-22, -52, 1.5]), hair([4, 22, 3], [-12, 32, 3], [-12, 60, 1.5]),
  ],
  tancho: [
    ray(150, -68, -60, 132, 46, 12, { tone: .36, side: -.55 }), ray(166, -68, -34, 108, 34, 18, { tone: .24 }),
    ray(152, 68, 66, 122, 28, -20, { tone: .6, side: .4 }), ray(164, 70, 44, 122, 46, -8, { tone: .24 }),
    ray(646, -4, -24, 196, 36, 2, { tone: .55, side: -.4, dry: .75 }), ray(654, 0, 2, 110, 36, 4, { tone: .2 }), ray(648, 6, 28, 176, 34, 2, { tone: .68, side: .3, dry: .7 }),
    R([[64, -5, 56], [92, 0, 72], [124, 4, 54]], { dry: .15, wet: 1.3, fray: .3 }),
    K([[22, 46, 8], [2, 22, 12], [2, -12, 19], [36, -48, 12], [104, -66, 4]]),
    K([[120, -70, 6], [186, -76, 20], [270, -68, 10], [420, -48, 5], [540, -32, 2.5]], { dry: .7 }),
    K([[560, -30, 3], [620, -24, 10], [676, -22, 5]]),
    K([[34, 56, 7], [94, 70, 16], [188, 76, 5]]),
    K([[214, 78, 3], [300, 68, 9], [410, 53, 14], [560, 32, 6], [660, 21, 4]], { dry: .8 }),
    K([[232, 2, 9], [290, -2, 17], [370, 4, 9], [478, 0, 3]], { dry: .6 }),
    K([[128, 60, 5], [142, 40, 9], [126, 14, 3]]),
    ray(344, 64, 44, 58, 16, -28, { tone: .4 }),
    eye(54, -45, 13, 1), eye(50, 48, 13, 1),
    hair([5, -18, 3], [-14, -28, 3], [-24, -48, 1.5]), hair([6, 28, 4], [-6, 44, 3], [-20, 58, 1.5]),
  ],
  showa: [
    ray(152, -68, -68, 126, 30, 20, { tone: .7, side: -.4 }), ray(164, -68, -44, 128, 42, 10, { tone: .34 }),
    ray(150, 70, 58, 134, 44, -10, { tone: .5, side: .5 }), ray(168, 70, 32, 106, 32, -8, { tone: .28 }),
    ray(648, -6, -32, 172, 38, 14, { tone: .75, side: -.35, dry: .7 }), ray(648, 8, 26, 166, 32, 0, { tone: .6, side: .4, dry: .6 }),
    R([[78, 2, 68], [126, 10, 98], [186, 0, 82]], { wet: 1.2, dry: .35 }), R([[322, -20, 74], [376, -14, 88], [442, -6, 60]], { wet: 1.15, dry: .5 }),
    K([[16, -34, 26], [66, -48, 52], [146, -56, 38]], { dry: .5, wet: 1.1 }),
    K([[282, -78, 40], [246, -26, 62], [196, 26, 62], [152, 78, 34]], { dry: .6, wet: 1.12 }), K([[218, 56, 38], [272, 40, 44], [336, 34, 18]], { dry: .85 }),
    K([[428, 46, 22], [470, 14, 34], [536, -4, 26]], { dry: .55 }), K([[552, -30, 12], [596, -10, 20], [662, 4, 9]], { dry: .7 }),
    K([[10, 26, 4], [1, 2, 13], [14, -34, 10]]), K([[176, -78, 5], [260, -72, 11], [360, -60, 15], [480, -40, 4]], { dry: .8 }),
    K([[6, 24, 8], [36, 52, 19], [90, 66, 7], [140, 72, 4]]), K([[330, 62, 5], [440, 48, 11], [560, 31, 5], [664, 22, 9]], { dry: .7 }),
    ray(360, 60, 30, 64, 16, -10, { tone: .55 }),
    eye(46, 47, 13, 1), eye(40, -64, 12, -2),
    hair([4, -20, 4], [-14, -34, 3], [-12, -56, 1.5]), hair([6, 24, 3], [-14, 34, 3], [-24, 50, 1.5]),
  ],
  sumi: [
    ray(152, -66, -62, 124, 42, 16, { tone: .7, side: -.4 }), ray(168, -66, -36, 112, 34, 12, { tone: .42 }),
    ray(150, 66, 70, 116, 24, -18, { tone: .9, side: .3 }), ray(160, 68, 48, 128, 42, -12, { tone: .5 }),
    ray(644, -4, -28, 178, 38, 8, { tone: .9, side: -.3, dry: .75 }), ray(652, -2, -12, 124, 26, 4, { tone: .5 }), ray(652, 2, 10, 104, 28, 6, { tone: .4 }), ray(646, 6, 32, 166, 40, -6, { tone: .8, side: .3, dry: .7 }),
    K([[14, 2, 44], [56, -2, 66], [106, 2, 104], [140, 2, 92]], { wet: 1.2, dry: .3, fray: .3, tone: .95 }),
    K([[152, -36, 46], [230, -36, 66], [380, -28, 50], [540, -15, 28], [668, -8, 16]], { dry: .75, wet: 1.12, tone: .95 }),
    K([[156, 34, 40], [250, 36, 60], [400, 26, 46], [530, 16, 26], [640, 10, 14]], { dry: .9, wet: 1.08, tone: .85 }),
    K([[172, 2, 14], [280, 2, 26], [420, -2, 18], [560, 0, 8]], { dry: .45 }),
    K([[4, 14, 6], [4, -14, 9], [26, -42, 8]]),
    K([[96, -62, 5], [122, -60, 12], [142, -44, 5]]), K([[92, 66, 7], [124, 62, 9], [146, 40, 4]]),
    ray(352, -58, -36, 72, 18, 20, { tone: .85 }),
    eye(52, -52, 14, -2), eye(56, 54, 13, 2),
    hair([6, -22, 4], [-10, -34, 3], [-22, -54, 1.5]), hair([6, 26, 4], [-14, 38, 3], [-16, 60, 1.5]),
  ],
  bekko: [
    ray(150, -70, -72, 114, 26, 26, { tone: .55, side: -.4 }), ray(162, -70, -48, 134, 46, 12, { tone: .28 }),
    ray(154, 68, 60, 118, 46, -20, { tone: .34, side: .55 }), ray(170, 68, 34, 116, 28, -6, { tone: .5 }),
    ray(648, -4, -22, 170, 40, -4, { tone: .55, side: -.45, dry: .65 }), ray(650, 6, 34, 182, 32, -8, { tone: .72, side: .3, dry: .7 }),
    K([[146, -56, 50], [204, -38, 92], [298, -56, 48]], { wet: 1.18, dry: .55, fray: .6 }),
    K([[278, 48, 38], [334, 36, 66], [408, 22, 46]], { wet: 1.1, dry: .7 }), K([[396, -46, 14], [440, -20, 26], [528, -10, 12]], { dry: .85 }), K([[520, 28, 8], [556, 10, 18], [612, 6, 8]], { dry: .8 }),
    K([[-1, 8, 7], [4, -20, 14], [48, -52, 18], [120, -68, 5]]),
    K([[270, -68, 6], [350, -58, 5], [480, -41, 13], [610, -27, 6], [668, -22, 4]], { dry: .75 }),
    K([[0, -8, 5], [4, 22, 12], [28, 50, 20], [80, 66, 8], [150, 74, 3]]),
    K([[158, 74, 7], [240, 74, 15], [340, 62, 6], [390, 58, 3]], { dry: .8 }), K([[426, 52, 6], [540, 35, 10], [654, 21, 5]], { dry: .6 }),
    K([[228, 2, 6], [310, -4, 13], [420, 4, 6], [470, 3, 2]], { dry: .6 }),
    K([[120, -62, 6], [138, -40, 8], [126, -20, 2]]),
    ray(352, 62, 38, 66, 14, -24, { tone: .6 }),
    eye(56, -45, 12, 2), eye(52, 46, 14, 0),
    hair([4, -24, 3], [-16, -36, 3], [-18, -56, 1.5]), hair([4, 24, 4], [-8, 42, 3], [-24, 52, 1.5]),
  ],
  orenji: [
    ray(152, -68, -56, 128, 46, 16, { ink: 'o', tone: .55, side: -.3 }), ray(160, -70, -72, 108, 18, 18, { tone: .5, side: -.4 }),
    ray(154, 70, 50, 128, 48, -14, { ink: 'o', tone: .55, side: .3 }), ray(152, 70, 70, 116, 20, -14, { tone: .55, side: .4 }),
    ray(646, -4, -26, 178, 44, 8, { ink: 'o', tone: .65, side: -.3, dry: .6 }), ray(646, 6, 26, 168, 46, -6, { ink: 'o', tone: .6, side: .3, dry: .6 }),
    ray(648, -8, -36, 168, 18, 10, { tone: .6, dry: .7 }), ray(648, 8, 36, 160, 20, -8, { tone: .55, dry: .7 }),
    O([[-22, 2, 40], [6, 1, 70], [44, 0, 102], [104, -1, 130], [200, -2, 148], [310, 0, 130], [430, 1, 98], [550, 0, 68], [684, 0, 42]]),
    K([[0, 12, 6], [3, -16, 17], [38, -50, 15], [110, -67, 4]]),
    K([[132, -72, 6], [236, -73, 13], [352, -60, 20], [470, -41, 6]], { dry: .8 }),
    K([[520, -35, 4], [600, -26, 13], [668, -21, 6]], { dry: .6 }),
    K([[5, 22, 8], [24, 47, 12], [70, 64, 19], [140, 73, 6]]),
    K([[204, 76, 5], [270, 73, 9], [392, 54, 17], [500, 39, 5]], { dry: .75 }), K([[548, 34, 4], [612, 27, 10], [664, 21, 5]], { dry: .6 }),
    K([[252, 0, 6], [330, -4, 16], [404, -2, 11], [500, 2, 3]], { dry: .55 }),
    K([[120, 60, 5], [140, 42, 10], [132, 16, 3]]), K([[122, -62, 3], [138, -46, 7], [134, -30, 3]]),
    ray(356, 62, 36, 62, 16, -18, { tone: .6 }),
    eye(54, -46, 13, 1), eye(52, 47, 13, -1),
    hair([5, -20, 4], [-12, -32, 3], [-20, -56, 1.5]), hair([5, 24, 3], [-12, 38, 3], [-16, 60, 1.5]),
  ],
};

// The white inside of the fish: nose to wrist, [x, y, width]. The outline is broken on
// purpose, so this is what keeps a koi underneath from showing through the gaps.
const INSIDE = [[[2, 0, 34], [16, 0, 72], [44, 0, 100], [100, 0, 128], [200, 0, 146], [320, 0, 126], [430, 0, 96], [560, 0, 62], [656, 0, 42]], { blank: true, fray: 0, blunt: 0, wob: 0 }];

// ---------- one image part ----------
const WRIST = 650;
// [how much the belly swells, how far the straight line wanders, how far the shoulders sit back]
const BUILD = { kohaku: [.13, 5, 8], kohaku2: [.1, -6, -26], tancho: [.02, 4, 24], showa: [.19, -4, -8], sumi: [.16, 6, 14], bekko: [.08, -7, -20], orenji: [.11, -5, 32] };
const NAMES = Object.keys(BUILD); // the order gives each fish its seed
const build = (n, x, y) => {
  const [belly, wander, back] = BUILD[n], w = x => wander * Math.sin(x / 210 + belly * 9), f = clamp(x / WRIST);
  // Nose and wrist stay on the line, so every fish hangs on the same two points.
  return [x + back * Math.sin(f * Math.PI), y * (1 + belly * Math.exp(-(((x - 250) / 150) ** 2)) - .2 * Math.exp(-(((x - 545) / 80) ** 2))) + w(x) - w(0) * (1 - f) - w(WRIST) * f];
};
const PAGE = { w: 930, h: 420, nose: [65, 212], k: .98 };

/** Paints the strokes of one part, three times oversampled. `t` is what the ink lets
    through (rgb), `cover` where the fish hides what is below it. */
function paintPart(name, part) {
  const S = 3, { w, h, k, nose } = PAGE, W = w * S, H = h * S, T = new Float32Array(W * H * 3), C = new Uint8Array(W * H);
  const map = (x, y) => build(name, x, y).map((v, i) => (nose[i] + v * k) * S);
  const tile = { W, H, T, C, map, k: k * S, tex: 3.4 * S, bold: 1.06, min: 1.6 * S, u: S };
  const seed = (11 + NAMES.indexOf(name)) * 100;
  if (part === 'body') stroke(tile, ...INSIDE, 1);
  FISH[name].forEach(([pts, o], i) => { if ((o.part ?? 'body') === part) stroke(tile, pts, o, seed + i * 7); });
  const t = new Float32Array(w * h * 3), cover = new Float32Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = y * W + x, i = (y / S | 0) * w + (x / S | 0);
    for (let j = 0; j < 3; j++) t[i * 3 + j] += Math.exp(T[q * 3 + j]) / (S * S);
    cover[i] += C[q] / (S * S);
  }
  return { t, cover };
}
