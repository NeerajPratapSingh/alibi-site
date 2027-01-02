// Leo and friends, cut from paper. Same puppets as the film. Walk and run maths and paper cutting adapted from Lemo-Opuscar (MIT).
const Puppets = (() => {
const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
const vnoise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = hash(i); return a + (hash(i + 1) - a) * u; };
// Paper-cut + flat screen-print engine: 4 paper colours, scissor-rough edges (cut once in local coords, so the shape travels with the piece and does not "boil"), cut slits, paper shadows, paper texture
const C = {
  ink: '#1f110e', paper: '#f4e3cc', red: '#c9301c', mus: '#eaa62c',
  redD: '#9c2213', musD: '#c58418', paperD: '#dcc7a8', inkL: '#3b231d', hot: '#ec4d33',
};
let g = null;   // live binding: temporarily points at the layer while drawing a silhouette layer
function setG(c) { g = c; }

// ── scene state: slit colour = current scene background (the backing board showing between pieces) ──
const S = { bg: C.paper, gap: 2.4, shadow: true, shAlpha: .30 };
// scale of the current transform (slits/outlines must keep their width in screen pixels)
function curScale(ctx = g) { const m = ctx.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; }

// ── scissor-rough edge: resample along the contour, low-frequency wobble by arc length + an occasional small nick; fixed seed → the same piece always has the same cut edge ──
const cache = new Map();
function rough(pts, seed = 1, amp = 1.3, step = 10, closed = true) {
  const n = pts.length, out = [];
  let s = 0;
  const E = closed ? n : n - 1;
  for (let i = 0; i < E; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6;
    const nx = -dy / L, ny = dx / L;
    const k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) {
      const u = j / k, ss = s + u * L;
      // corners are not displaced (scissors are accurate at corners); the middle of each edge wobbles
      const w = j === 0 ? .25 : 1;
      let o = (vnoise(ss / (step * 2.3) + seed * 17.13) * 2 - 1) * amp * w;
      o += (vnoise(ss / (step * .55) + seed * 5.7) * 2 - 1) * amp * .35 * w;
      if (hash(Math.floor(ss / (step * 3)) + seed * 91.7) > .965 && j > 0) o -= amp * 1.6; // small nick
      out.push([a[0] + dx * u + nx * o, a[1] + dy * u + ny * o]);
    }
    s += L;
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
function roughC(key, fn, seed, amp, step) {  // cached version (for pieces whose shape never changes)
  let r = cache.get(key); if (!r) { r = rough(fn(), seed, amp, step); cache.set(key, r); } return r;
}
function pathPoly(ctx, pts) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }

// draw one paper piece: polys = one or more contours (evenodd cut-outs). opt: gap (slit in pixels, 0 = off), shadow, gapCol
function piece(polys, col, opt = {}, ctx = g) {
  if (!Array.isArray(polys[0][0])) polys = [polys];
  const sc = curScale(ctx);
  ctx.beginPath(); for (const p of polys) pathPoly(ctx, p);
  if (S.inLayer && !opt.force) {   // inside a silhouette layer: pieces merge straight into one outer contour; opt.cut = cut a transparent slit all round
    if (opt.cut) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.lineJoin = 'round'; ctx.lineWidth = opt.cut * 2 / sc; ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = col; ctx.fill('evenodd'); return;
  }
  const gap = opt.gap ?? S.gap;
  if (gap > 0 && opt.gapCol !== null) {
    ctx.lineJoin = 'round'; ctx.lineWidth = gap * 2 / sc; ctx.strokeStyle = opt.gapCol || S.bg; ctx.stroke();
  }
  if ((opt.shadow ?? S.shadow) && !ctx.__noShadow) {
    ctx.save();
    ctx.shadowColor = `rgba(20,12,6,${opt.shA ?? S.shAlpha})`; ctx.shadowBlur = (opt.shB ?? 5);
    ctx.shadowOffsetX = opt.shX ?? 2.5; ctx.shadowOffsetY = opt.shY ?? 3.5;
    ctx.fillStyle = col; ctx.fill('evenodd'); ctx.restore();
  } else { ctx.fillStyle = col; ctx.fill('evenodd'); }
}

// basic shapes (local coords, edges not yet cut)
function rectP(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
function circP(cx, cy, r, n = 0, a0 = 0) { n = n || Math.max(18, Math.round(r * .9)); const o = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
function ellP(cx, cy, rx, ry, n = 40, rot = 0) { const o = [], c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; o.push([cx + x * c - y * s, cy + x * s + y * c]); } return o; }
function arcP(cx, cy, r, a0, a1, n = 24) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
// smoothed polyline (Chaikin); paper cut-outs need curves too
function smooth(pts, it = 2, closed = true) {
  for (let k = 0; k < it; k++) {
    const o = [], n = pts.length, E = closed ? n : n - 1;
    if (!closed) o.push(pts[0]);
    for (let i = 0; i < E; i++) { const a = pts[i], b = pts[(i + 1) % n]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
    if (!closed) o.push(pts[n - 1]);
    pts = o;
  }
  return pts;
}
function xf(pts, x = 0, y = 0, s = 1, r = 0) { const c = Math.cos(r), sn = Math.sin(r); return pts.map(([a, b]) => [x + (a * c - b * sn) * s, y + (a * sn + b * c) * s]); }

// ── silhouette layer: a character's pieces first merge into one outer contour in the layer (only the joint slits stay inside), then the whole is pasted onto the main canvas:
//    an outer 2.4px slit in the background colour (separating it from the letters/set behind) + one paper shadow ──
function silhouette(fn) { fn(); }
// joint slit: cut a thin transparent slit in the layer (x,y local coords; ang = slit direction; len in local units; w in screen pixels)
function slit(x, y, ang, len, w = 1.7) {
  const sc = curScale();
  g.save(); g.translate(x, y); g.rotate(ang); g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000'; g.fillRect(-len / 2, -w / 2 / sc, len, w / sc); g.restore();
}
// Leo, his friends and the dog: paper-cut puppets. Walk and run maths adapted from Lemo-Opuscar (MIT).
const M = Math, K = (k, f, seed, a = 1.2, st = 9) => roughC(k, f, seed, a, st);
const limb = (len, a, b) => { a /= 2; b /= 2; return smooth([[-a, -a * .5], [0, -a * .9], [a, -a * .5], [b * 1.08, len * .55], [b, len], [0, len + b * .8], [-b, len], [-a * 1.05, len * .45]], 1); };
function at(poly, col, x, y, r, o) { g.save(); g.translate(x, y); g.rotate(r); piece(poly, col, o); g.restore(); }
const flat = { gap: 0, shadow: false };

const POSE = {
  stand: { lean: 0, bob: 0, head: 0, thF: .07, knF: .02, ftF: 0, thB: -.07, knB: .02, ftB: 0, shF: .08, elF: .2, shB: -.08, elB: .15, fly: .08, ph: 0 },
  sneak: { lean: .2, bob: 16, head: -.1, thF: 1.15, knF: 1.25, ftF: .5, thB: -.12, knB: .35, ftB: .5, shF: .95, elF: .75, shB: .8, elB: .8, fly: .15, ph: 0 },
  cower: { lean: -.14, bob: 26, head: .1, thF: .5, knF: .75, ftF: .05, thB: .1, knB: .8, ftB: .1, shF: 1.9, elF: .7, shB: 1.5, elB: .9, fly: -.1, ph: 1 },
  leap: { lean: .35, bob: -30, head: -.15, thF: 1.3, knF: 1.2, ftF: .1, thB: -.95, knB: .6, ftB: .5, shF: 2.3, elF: .3, shB: -1.2, elB: .5, fly: 1, ph: 2 },
  torch: { lean: .03, bob: 0, head: 0, thF: .12, knF: .03, ftF: 0, thB: -.14, knB: .03, ftB: 0, shF: 1.25, elF: .2, shB: -.1, elB: .25, fly: .1, ph: 0 },
  cheer: { lean: 0, bob: 0, head: -.08, thF: .14, knF: .03, ftF: 0, thB: -.16, knB: .03, ftB: 0, shF: 1.72, elF: 1.5, shB: -1.72, elB: -1.5, fly: .1, ph: 0 },
};
const mix = (a, b, u) => { const o = {}; for (const k in POSE.stand) o[k] = (a[k] ?? 0) * (1 - u) + (b[k] ?? 0) * u; return o; };
function run(p, lean = .3) {
  const f = p * M.PI * 2;
  const leg = q => { const s = M.sin(q); return [.18 + .8 * s, .12 + 1.5 * M.pow(M.max(0, M.sin(q + 2.1)), 1.4) + .15 * M.max(0, -s), -.05 + .7 * M.max(0, M.sin(q + 2.6))]; };
  const [thF, knF, ftF] = leg(f), [thB, knB, ftB] = leg(f + M.PI);
  return { lean, bob: -16 * M.abs(M.cos(f)) + 6, head: -.12, thF, knF, ftF, thB, knB, ftB, shF: .1 - .8 * M.sin(f), elF: 1.6, shB: .1 + .8 * M.sin(f), elB: 1.6, fly: .95, ph: f * 1.3 };
}
function walk(p) {
  const f = p * M.PI * 2;
  const leg = q => { const s = M.sin(q); return [.02 + .46 * s, .1 + .75 * M.pow(M.max(0, M.sin(q + 1.7)), 2), -.05 + .3 * M.max(0, M.sin(q + 2.4))]; };
  const [thF, knF, ftF] = leg(f), [thB, knB, ftB] = leg(f + M.PI);
  return { lean: .05, bob: -7 * M.abs(M.cos(f)) + 3, head: 0, thF, knF, ftF, thB, knB, ftB, shF: .05 - .5 * M.sin(f), elF: .4, shB: .05 + .5 * M.sin(f), elB: .4, fly: .3, ph: f };
}
// ribbon that streams behind (headband tails, scarf, ponytail)
function ribbon(fly, ph, len, w0, w1) {
  let x = 0, y = 0; const n = 9, A = [], B = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, w = (w0 * (1 - u) + w1 * u) / 2, a = .15 + fly * 1.3 + M.sin(ph * 2 - u * 5) * (.12 + M.abs(fly) * .35) * u;
    const dx = -M.sin(a), dy = M.cos(a); if (i) { x += dx * len / n; y += dy * len / n; }
    A.push([x + dy * w, y - dx * w]); B.push([x - dy * w, y + dx * w]);
  }
  return A.concat(B.reverse());
}
const R = { hip: -268, th: 134, sh: 128, ua: 106, fa: 92 };
const tee = () => [[-38, 16], [-32, -50], [-44, -118], [-34, -152], [-12, -166], [16, -168], [38, -152], [46, -112], [36, -50], [36, 16]];
const coat = (fl, ph) => smooth([[24, -172], [42, -150], [48, -96], [38, -20], [56 + M.sin(ph) * 6 * fl, 112 - fl * 14], [0, 118 - fl * 16], [-62 - fl * 72, 112 - fl * 62], [-40, -24], [-44, -110], [-34, -152], [-10, -174]], 1);
const headP = () => [[-11, 6], [-14, -14], [-27, -30], [-28, -56], [-14, -72], [10, -74], [24, -64], [28, -48], [39, -37], [29, -31], [28, -20], [20, -10], [10, -7], [9, 6]];
const hairLeo = () => [[-28, -44], [-32, -66], [-20, -82], [-8, -79], [-4, -93], [8, -83], [20, -92], [22, -78], [34, -79], [27, -63], [0, -66], [-20, -56]];
const faceP = () => smooth([[-13, 6], [-15, -12], [-28, -26], [-32, -50], [-22, -74], [0, -80], [22, -74], [32, -50], [28, -26], [15, -12], [13, 6]], 1);
const hairF = () => [[-31, -46], [-37, -66], [-27, -72], [-27, -89], [-13, -82], [-5, -97], [5, -84], [17, -95], [20, -80], [34, -82], [31, -66], [33, -46], [0, -62]];
const EYE = { s: .9, y: -40 };
const eyeShapes = (k = 1) => [[[-25, -8 * k], [-6, -10 * k], [-7, 9 * k], [-24, 9 * k]], [[7, -10 * k], [26, -8 * k], [25, 9 * k], [8, 9 * k]]];
function headAt(pose, x, y, s) { const q = { ...POSE.stand, ...pose }, L = q.lean, hx = 8 * M.cos(L) + 164 * M.sin(L), hy = R.hip + q.bob + 8 * M.sin(L) - 164 * M.cos(L), a = q.head + L * .4; return [x + (hx - EYE.y * M.sin(a)) * s, y + (hy + EYE.y * M.cos(a)) * s, s * EYE.s, a]; }
const shoe = () => [[-13, -9], [-15, 10], [39, 11], [44, 3], [30, -5], [13, -10]];
const sole = () => [[-15, 7], [-15, 12], [40, 13], [44, 6]];
const hand = () => [[-9, -3], [9, -3], [10, 14], [2, 27], [-7, 18]];

function person(who, x, y, s, pose, o = {}) { let r; silhouette(() => { r = draw(who, x, y, s, pose, o); }, o.sil || {}); return r; }
function draw(who, x, y, s, pose, o) {
  const p = { ...POSE.stand, ...pose }, ink = o.col || C.ink, leo = who === 'leo', acc = o.acc || (leo ? C.red : who === 'maya' ? C.paper : C.mus);
  g.save(); g.translate(x, y); g.scale(s * (o.flip ? -1 : 1), s);
  const h = [0, R.hip + p.bob], L = p.lean, T = (a, b) => [h[0] + a * M.cos(L) - b * M.sin(L), h[1] + a * M.sin(L) + b * M.cos(L)];
  const sh = T(2, -142), nk = T(8, -164);
  const leg = (th, kn, ft, f) => {
    const k = [h[0] + M.sin(th) * R.th, h[1] + M.cos(th) * R.th], a = th - kn, an = [k[0] + M.sin(a) * R.sh, k[1] + M.cos(a) * R.sh];
    at(K('th' + leo, () => limb(R.th, leo ? 40 : 34, 24), 11), ink, h[0], h[1], -th);
    at(K('sn', () => limb(R.sh, 25, 14), 12), ink, k[0], k[1], -a);
    at(K('shoe', shoe, 13), ink, an[0], an[1], -a + ft); if (leo) at(K('sole', sole, 14, .5), acc, an[0], an[1], -a + ft, flat);
    if (leo) at(K('short', () => [[-25, -8], [25, -8], [29, 78], [-27, 82]], 15), ink, h[0], h[1], -th);
    if (leo) slit(h[0] + M.sin(th) * 82, h[1] + M.cos(th) * 82, -th, 60, 2.2); slit(k[0], k[1], -a, 32);
  };
  const arm = (a, e, f) => {
    const el = [sh[0] + M.sin(a) * R.ua, sh[1] + M.cos(a) * R.ua], b = a + e, w = [el[0] + M.sin(b) * R.fa, el[1] + M.cos(b) * R.fa];
    at(K('ua' + leo, () => limb(R.ua, leo ? 30 : 34, leo ? 22 : 28), 21), ink, sh[0], sh[1], -a); at(K('fa' + leo, () => limb(R.fa, leo ? 22 : 27, leo ? 15 : 22), 22), ink, el[0], el[1], -b); at(K('hand', hand, 23), ink, w[0], w[1], -b);
    if (f) { slit(sh[0] + M.sin(a) * 12, sh[1] + M.cos(a) * 12, -a, 36); if (leo) at(K('wb', () => [[-10, -10], [10, -10], [10, -1], [-10, -1]], 24, .5), acc, w[0], w[1], -b, flat); }
    slit(el[0], el[1], -b, 30); return w;
  };
  const wb = arm(p.shB, p.elB, false); leg(p.thB, p.knB, p.ftB);
  leg(p.thF, p.knF, p.ftF);
  g.save(); g.translate(h[0], h[1]); g.rotate(L); piece(leo ? K('tee', tee, 31) : rough(coat(M.max(0, p.fly), p.ph), 32, 1.2, 9), ink);
  if (!leo) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(-60, -44, 130, 3); g.restore(); } g.restore();
  g.save(); g.translate(nk[0], nk[1]); g.rotate(p.head + L * .4); if (o.look) g.scale(-1, 1);
  if (who === 'maya') piece(rough(ribbon(p.fly * .9, p.ph, 74, 26, 9).map(([a, b]) => [a - 24, b - 50]), 45, .8, 7), ink);
  if (leo && o.front) {
    piece(K('face', faceP, 53, .8, 7), ink); piece(K('hairF', hairF, 54, .8, 7), ink); piece(K('bandF', () => [[-32, -66], [32, -66], [33, -55], [-33, -55]], 55, .5), acc, flat);
    for (const [d, l] of [[0, 58], [.35, 44]]) piece(rough(ribbon(p.fly + d * .5, p.ph + d * 3, l, 9, 7).map(([a, b]) => [a - 31, b - 58]), 44, .5, 6), acc, flat);
    g.save(); g.translate(0, EYE.y); g.scale(EYE.s, EYE.s); eyeShapes(o.blink ? .15 : 1).forEach(e => piece(e, C.paper, flat)); g.restore();
  } else { piece(K('head', headP, 41, .9, 7), ink);
  if (leo) {
    piece(K('hair', hairLeo, 42, .8, 7), ink);
    piece(K('band', () => [[-29, -57], [26, -63], [27, -53], [-28, -46]], 43, .5), acc, flat);
    for (const [d, l] of [[0, 62], [.35, 48]]) piece(rough(ribbon(p.fly + d * .5, p.ph + d * 3, l, 9, 7).map(([a, b]) => [a - 27, b - 51]), 44, .5, 6), acc, flat);
  } else if (who === 'maya') piece(K('beret', () => smooth([[-34, -58], [-36, -74], [-10, -90], [22, -84], [40, -66], [28, -60], [0, -64]], 1), 46, .8, 7), ink);
  else { piece(K('brim', () => [[-54, -66], [-24, -71], [28, -73], [66, -70], [66, -63], [28, -63], [-26, -60], [-52, -59]], 47, .8, 7), ink); piece(K('crown', () => [[-28, -68], [-25, -102], [-3, -96], [20, -104], [26, -70]], 48, .8, 7), ink); piece([[-28, -76], [26, -79], [26, -72], [-28, -69]], acc, flat); }
  const ey = leo ? -43 : -48; piece([[13, ey], [25, ey - 2], [24, ey + 4 + (o.wide ? 5 : 0)], [13, ey + 5 + (o.wide ? 5 : 0)]], C.paper, flat);
  }
  g.restore();
  if (!leo) { const q = T(20, -158); g.save(); g.translate(q[0], q[1]); piece(rough(ribbon(p.fly, p.ph, 78, 15, 12), 49, .6, 6), acc, flat); piece([[-26, -8], [13, -10], [14, 5], [-26, 7]], acc, flat); g.restore(); }
  if (o.box) { const q = [(wb[0] + 40), wb[1] - 6]; at(K('box', () => [[-76, -30], [76, -30], [76, 4], [-76, 4]], 51), C.red, q[0], q[1], .03, { gap: 0 }); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(q[0] - 76, q[1] - 11, 152, 2); g.restore(); }
  const w = arm(p.shF, p.elF, true);
  if (o.torch) { const b = p.shF + p.elF; at(K('tor', () => [[-7, -6], [7, -6], [8, 30], [15, 48], [-15, 48], [-8, 30]], 52, .6), ink, w[0] + M.sin(b) * 12, w[1] + M.cos(b) * 12, -b); at([[-15, 48], [15, 48], [15, 53], [-15, 53]], C.paper, w[0] + M.sin(b) * 12, w[1] + M.cos(b) * 12, -b, flat); }
  g.restore(); const fx = o.flip ? -1 : 1, b = p.shF + p.elF;
  return { hand: [x + (w[0] + M.sin(b) * 62) * s * fx, y + (w[1] + M.cos(b) * 62) * s], ang: o.flip ? -b : b };
}
// seen from the front, bar on the shoulders. d = 0 up, 1 down. n = plates each side
function squat(x, y, s, d, n, pop = 1) {
  const hipY = -262 + d * 128, kx = 52 + d * 62, kY = -136 + d * 6, top = hipY - 156 + d * 14, bar = top - 2;
  g.save(); g.translate(x, y); g.scale(s, s);
  const X = [150, 186, 218, 246], HH = [150, 150, 118, 88], bend = d * 9 + n * 2;
  silhouette(() => {
    piece([[-300, bar - 6 + bend], [-130, bar - 6], [130, bar - 6], [300, bar - 6 + bend], [300, bar + 6 + bend], [130, bar + 6], [-130, bar + 6], [-300, bar + 6 + bend]], C.ink);
    for (const q of [-1, 1]) {
      const Lm = (a, b, w0, w1, k) => { const an = M.atan2(b[0] - a[0], b[1] - a[1]), l = M.hypot(b[0] - a[0], b[1] - a[1]); at(rough(limb(l, w0, w1), k, 1, 9), C.ink, a[0], a[1], -an); };
      Lm([q * 20, hipY], [q * kx, kY], 54, 40, 61); Lm([q * kx, kY], [q * 74, -18], 36, 20, 62);
      piece(K('fs' + q, () => [[q * 58, -20], [q * 86, -20], [q * 112, 6], [q * 56, 6]], 63), C.ink); piece([[q * 56, 2], [q * 112, 2], [q * 112, 8], [q * 56, 8]], C.red, flat);
      Lm([q * 50, top + 8], [q * 96, top + 62], 32, 26, 64); Lm([q * 96, top + 62], [q * 92, bar - 2], 26, 18, 65);
      piece([[q * 84, bar + 6], [q * 102, bar + 6], [q * 102, bar + 15], [q * 84, bar + 15]], C.red, flat);
      for (let i = 0; i < n; i++) { const e = i === n - 1 ? pop : 1, xx = q * (X[i] + (1 - e) * 220), hh = HH[i], yy = bar + bend * (X[i] - 130) / 170; piece(K(`pl${i}${q}`, () => [[-14, -hh * .5], [-9, -hh * .56], [9, -hh * .56], [14, -hh * .5], [14, hh * .5], [9, hh * .56], [-9, hh * .56], [-14, hh * .5]], 66 + i).map(([a, b]) => [a + xx, b + yy]), i % 2 ? C.paper : C.ink, { cut: 2 }); }
    }
    piece(rough([[-62, top + 14], [-30, top - 4], [30, top - 4], [62, top + 14], [44, hipY - 50], [42, hipY + 26], [-42, hipY + 26], [-44, hipY - 50]], 67, 1.2, 9), C.ink);
    piece(rough(smooth([[-22, top - 24], [-27, top - 52], [-12, top - 78], [12, top - 78], [27, top - 52], [22, top - 24], [13, top - 2], [-13, top - 2]], 1), 68, .8, 7), C.ink);
    piece([[-27, top - 60], [27, top - 60], [27, top - 50], [-27, top - 50]], C.red, flat);
    piece([[-14, top - 42], [-5, top - 42], [-5, top - 37], [-14, top - 37]], C.paper, flat); piece([[5, top - 42], [14, top - 42], [14, top - 37], [5, top - 37]], C.paper, flat);
  });
  g.restore();
}
function dog(x, y, s, p) {
  const f = p * M.PI * 2; silhouette(() => {
    g.save(); g.translate(x, y - 12 * M.abs(M.sin(f)) * s); g.scale(s, s); g.rotate(M.sin(f) * .07);
    const lg = (lx, ly, a) => at(K('dl', () => smooth([[-13, -8], [13, -8], [8, 44], [18, 84], [2, 88], [-9, 46]], 1), 71), C.ink, lx, ly, a);
    lg(-58, -92, .9 * M.sin(f)); lg(-44, -92, .9 * M.sin(f + .7)); lg(52, -94, -.9 * M.sin(f + .3)); lg(66, -94, -.9 * M.sin(f + 1));
    at(K('tail', () => smooth([[0, 8], [-30, -14], [-62, -52], [-52, -56], [-22, -26], [8, -8]], 1), 72), C.ink, -74, -124, .35 * M.sin(f * 2));
    piece(K('db', () => smooth([[-86, -128], [-40, -142], [40, -146], [88, -150], [92, -104], [54, -80], [-10, -96], [-70, -84], [-92, -100]], 2), 73), C.ink);
    piece(K('dh', () => smooth([[70, -140], [84, -190], [112, -204], [140, -190], [176, -178], [178, -160], [140, -150], [112, -118], [84, -106]], 1), 74), C.ink);
    at(K('ear', () => smooth([[0, 0], [-30, 12], [-44, 48], [-26, 52], [-4, 26]], 1), 75), C.ink, 104, -198, .5 * M.sin(f) + .3, { cut: 2 });
    piece([[126, -184], [134, -185], [134, -179], [126, -178]], C.paper, flat); piece([[72, -146], [94, -122], [88, -112], [66, -134]], C.mus, flat);
    at(K('shoeb', () => shoe().map(([a, b]) => [a * 1.5, b * 1.5]), 76), C.red, 172, -142, .5, { gap: 0 });
    g.restore();
  });
}

S.inLayer = true;
return { use: c => { g = c; }, C, S, piece, rough, roughC, smooth, circP, rectP, POSE, mix, run, walk, person, squat, dog, headAt, eyeShapes };
})();
