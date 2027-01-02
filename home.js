// alibi.fit: a cut-paper film you scroll. Leo and friends are drawn live by puppets.js
const el = id => document.getElementById(id), M = Math, P = Puppets, {C, POSE} = P;
const lim = (x, a = 0, b = 1) => M.max(a, M.min(b, x)), mixn = (a, b, k) => a + (b - a) * k, ease = k => 1 - (1 - lim(k)) ** 3;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; if (calm) document.documentElement.classList.add('calm');

// paper grain, drawn once, and a hand-cut top edge for every section
{ const c = document.createElement('canvas'); c.width = c.height = 220; const x = c.getContext('2d'), d = x.createImageData(220, 220); for (let i = 0; i < d.data.length; i += 4) { const v = M.random(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > .5 ? 255 : 0; d.data[i + 3] = v > .985 ? 60 : M.random() * 17; } x.putImageData(d, 0, 0); el('grain').style.backgroundImage = `url(${c.toDataURL()})`; }
document.querySelectorAll('.cut-top').forEach((s, n) => { const p = []; const E = innerWidth < 700 ? 20 : 46; for (let i = 0; i <= E; i++) p.push(`${(i / E * 100).toFixed(2)}% ${(13 + 9 * M.sin(i * .42 + n * 2) + 5 * M.sin(i * 1.7 + n) + (i % 2) * 2).toFixed(1)}px`); s.style.setProperty('--edge', `polygon(${p.join(',')},100% 100%,0 100%)`); });

// a stage = one canvas that only draws while you can see it, 12 pictures a second like the film
const stages = [];
function stage(c, draw, smooth) { const s = {c, draw, smooth, on: false, W: 0, H: 0, last: -1}; stages.push(s); s.fit = () => { const r = c.getBoundingClientRect(), d = M.min(devicePixelRatio || 1, innerWidth < 900 ? 2 : 1.5); s.W = r.width; s.H = r.height; s.d = d; c.width = M.round(r.width * d); c.height = M.round(r.height * d); s.last = -1; if (calm || !s.on) paint(s, 2.5); }; new IntersectionObserver(l => { s.on = l.at(-1).isIntersecting; }, {rootMargin: '80px'}).observe(c); new ResizeObserver(() => s.fit()).observe(c); return s; }
function paint(s, t) { if (!s.W) return; const g = s.c.getContext('2d'); g.setTransform(s.d, 0, 0, s.d, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, s.W, s.H); P.use(g); s.draw(g, t, s.W, s.H); }
const under = (g, f) => { g.save(); g.globalCompositeOperation = 'destination-over'; f(); g.restore(); };
const shape = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const ring = P.roughC('web-disc', () => P.circP(0, 0, 300, 90), 3, 2.4, 12), disc = (g, x, y, r, col) => shape(g, ring.map(([a, b]) => [x + a * r / 300, y + b * r / 300]), col);
const clock = () => performance.now() / 1000;

// 1. the dark room: Leo sneaks, the light hunts him
const hunt = {x: 0, y: 0, tx: 0, r: 0, leo: 0, goal: 0, lit: 0, face: 1, t: 0, user: 0, scare: 0, born: clock()};
const heroStage = stage(document.querySelector('#hero canvas'), (g, t, W, H) => {
  const small = W < 900, s = small ? M.min(H * .00062, W * .0014) : M.min(H * .00108, W * .0007), R = 262 * s * (small ? .92 : 1.05), lo = small ? R : M.min(W * .57, W / 2 + 130) + R, hi = W - R * (small ? 1 : .6), gy = H - (small ? 62 : H * .15), h = hunt;
  if (!h.ready || h.W !== W) { h.ready = 1; h.W = W; h.leo = h.goal = h.x = h.tx = small ? W * .62 : (lo + hi) / 2; }
  const dt = lim(t - h.t, 0, .2), age = calm ? 9 : t - h.born; h.t = t;
  if (!calm) {
    if (!h.user || t - h.user > 6) { if (t - h.lost > .9 || !h.lost) h.tx = h.leo; }
    h.tx = lim(h.tx, lo, hi); h.x += (h.tx - h.x) * (1 - M.exp(-dt * 7));
    const far = M.abs(h.x - h.leo); if (far < R * .62) { h.lit += dt; h.lost = t; } else h.lit = 0;
    if (h.lit > 1.7 && age > 3.4) { h.goal = h.x > (lo + hi) / 2 ? mixn(lo, h.x - R * .9, M.random() * .6) : mixn(hi, h.x + R * .9, M.random() * .6); if (hi - lo < R * 1.6) h.goal = h.x > (lo + hi) / 2 ? lo : hi; h.goal = lim(h.goal, lo, hi); h.lit = -9; h.run = 1; h.lost = t + .5; }
  }
  const gap = h.goal - h.leo, going = M.abs(gap) > 6; if (going) { const v = h.run ? 620 * s : 120 * s; h.leo += M.sign(gap) * M.min(M.abs(gap), v * dt); h.face = M.sign(gap); } else { if (h.run) h.lit = 0; h.run = 0; }
  const on = calm ? 1 : lim((age - 1.3) / .16), r = R * (on ? ease(on) * (1 + .05 * M.exp(-(age - 1.46) * 6)) : 0), cy = gy - 232 * s;
  const pose = going ? {...P.run(t * 1.9, .3)} : {...POSE.sneak, bob: 16 + (age < 1.3 ? 3 * M.sin(t * 9) : 0)}, look = !going, blink = (t % 3.1) < .12, flip = h.face < 0;
  // he only shows inside the light
  if (r > 1) { g.save(); g.beginPath(); ring.forEach(([a, b], i) => i ? g.lineTo(h.x + a * r / 300, cy + b * r / 300) : g.moveTo(h.x + a * r / 300, cy + b * r / 300)); g.clip(); P.person('leo', h.leo, gy, s, pose, {front: look, blink, box: !going, flip}); under(g, () => { shape(g, [[h.x - r, gy + 6 * s], [h.x + r, gy + 3 * s], [h.x + r, gy + r], [h.x - r, gy + r]], C.musD); disc(g, h.x, cy, r, C.mus); }); g.restore(); }
  // in the dark you only see two eyes
  if (!going && M.abs(h.x - h.leo) > r * .8 || age < 1.3) { const [ex, ey, es] = P.headAt(pose, 0, gy, s), x = h.leo + ex * (flip ? -1 : 1); g.save(); g.translate(x, ey); g.scale(es * (flip ? -1 : 1), es); P.eyeShapes(blink ? .15 : 1).forEach(q => shape(g, q, C.paper)); g.restore(); }
});
{ const h = document.getElementById('hero'), aim = e => { const r = h.getBoundingClientRect(); if (e.target.closest('a')) return; hunt.tx = e.clientX - r.left; hunt.user = clock(); }; h.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim(e); }); h.addEventListener('pointerdown', aim); }

// 2. the film
el('play').onclick = () => { const b = el('play'); if (b.classList.contains('on')) return; b.classList.add('on'); const v = document.createElement('video'), tall = innerWidth <= 700; Object.assign(v, {src: `film/leo-${tall ? 'tall' : 'wide'}.mp4`, poster: `film/leo-${tall ? 'tall' : 'wide'}.jpg`, controls: true, playsInline: true}); const d = document.createElement('div'); d.id = 'play'; d.className = 'on'; d.append(v); b.replaceWith(d); v.play().catch(() => {}); v.focus(); };

// 3. the chase: the page scrolls sideways under Leo, letters dip where anyone steps
const chase = el('chase'), track = chase.querySelector('.track'), lastP = chase.querySelector('.last'); let letters = [], span = 0, X = 0, chaseVH = 0;
chase.querySelectorAll('.huge').forEach(h => { h.setAttribute('aria-label', h.textContent); const wrap = n => { [...n.childNodes].forEach(k => { if (k.nodeType === 3) { const f = document.createDocumentFragment(); [...k.data].forEach(ch => { if (ch === ' ') f.append(' '); else { const s = document.createElement('span'), i = document.createElement('i'); i.textContent = ch; s.append(i); s.ariaHidden = true; f.append(s); } }); k.replaceWith(f); } else wrap(k); }); }; if (!calm) wrap(h); });
function measure() { if (calm) return; span = track.scrollWidth - innerWidth; chaseVH = chase.querySelector('.stick').clientHeight; chase.style.height = span / 1.45 + chaseVH * 1.75 + 'px'; const o = track.getBoundingClientRect().left; letters = [...chase.querySelectorAll('.huge span')].map(s => { const r = s.getBoundingClientRect(); return {s, x: r.left - o + r.width / 2, w: r.width, dip: 0, was: 0}; }); }
const chaseStage = stage(chase.querySelector('canvas'), (g, t, W, H) => {
  const small = W < 900, s = M.min(H * .0008, W * .0019), cap = small && W <= 700 ? M.min(H * .44, W * .92) * .735 : M.min(H * .58, W * .62) * .735, gy = H - H * .09 - cap + 5, end = lim(chase.end || 0), stop = end > 0, ph = X / (430 * s);
  const lx = small ? W * .68 : W * .6, fx = small ? -W * .04 : W * .2, tt = P.run(ph, .3);
  // at the end he is cornered: friends close in, the light finds him, he turns to us
  const near = ease(end * 1.6) * (small ? W * .2 : W * .1);
  const hold = {...POSE.torch, shF: 1.42}, arm = p => ({...p, shF: 1.42, elF: .18}), fr = stop && end > .5 ? hold : arm(P.run(ph + .35, .2)), fr2 = stop && end > .5 ? hold : arm(P.run(ph + .8, .2));
  const dip = x => { let d = 0; for (const l of letters) if (M.abs(l.x - X - x) < l.w / 2 + 4) d = l.dip; return d; }, dog = lim((X - chase.dogIn) / 200) * (1 - lim((X - chase.dogOut) / 300));
  P.person('leo', lx, gy + dip(lx), s, stop ? P.mix(tt, {...POSE.cower, bob: 26 + 3 * M.sin(t * 26)}, ease(end * 3)) : tt, {front: end > .3, wide: true, blink: (t % 2.4) < .12, box: false});
  const a = P.person('alex', fx + near, gy + dip(fx + near), s, fr, {torch: 1}), m = P.person('maya', fx - 190 * s + near, gy + dip(fx - 190 * s + near), s, fr2, {torch: 1});
  if (dog > 0 && !stop) P.dog(mixn(-300 * s, (lx + fx) / 2 + 20 * s, ease(dog)), gy + 4, s * .8, ph * 1.3);
  under(g, () => { if (end > .3) disc(g, lx, gy - 230 * s, 300 * s * ease((end - .3) * 5), C.mus); const q = (h, l) => { const A = h.ang, k = .15; g.globalAlpha = .55; shape(g, [h.hand, [h.hand[0] + M.sin(A - k) * l, h.hand[1] + M.cos(A - k) * l], [h.hand[0] + M.sin(A + k) * l, h.hand[1] + M.cos(A + k) * l]], '#f8cf7a'); g.globalAlpha = 1; }; q(a, 520 * s); });
  chase.feet = [lx, fx + near, fx - 190 * s + near];
}, true);
function slide(dt) { const r = chase.getBoundingClientRect(), y = -r.top; if (r.bottom < -50 || r.top > innerHeight + 50) return; X = lim(y * 1.45, 0, span); chase.end = lim((y - span / 1.45) / (chaseVH * .62)); track.style.transform = `translate3d(${-X}px,0,0)`;
  for (const l of letters) { let on = 0; for (const f of chase.feet || []) on = M.max(on, 1 - M.abs(l.x - X - f) / (l.w * .8)); l.dip += (lim(on) * M.min(26, innerHeight * .03) - l.dip) * (1 - M.exp(-dt * 14)); if (M.abs(l.dip - l.was) > .15) { l.was = l.dip; l.s.style.transform = `translateY(${l.dip.toFixed(1)}px)`; } } }

// 4. the two gym photos
document.querySelectorAll('[data-pic]').forEach(c => { const two = c.dataset.pic === 'two'; stage(c, (g, t, W, H) => { const k = W / 420; if (two) P.squat(W / 2, H * .94, k * .82, .55, 2); else P.person('leo', W / 2, H * .97, k * .68, POSE.cheer, {front: true}); under(g, () => { disc(g, W / 2, H * .52, W * .4, two ? C.red : C.mus); g.fillStyle = two ? C.mus : C.red; g.fillRect(0, 0, W, H); }); }); });

// 5. nudge Leo
const deed = {step: 0, t: 0};
stage(document.querySelector('.stage canvas'), (g, t, W, H) => {
  const s = M.min(H * .00162, W * .0019), sq = M.min(H * .0016, W * .00148), gy = H * .95, cx = W / 2, R = M.min(W * .46, H * .44), q = t - deed.t, st = deed.step;
  if (st === 0 || st === 1 && q < .35) { const j = st ? -60 * M.sin(q / .35 * M.PI) * s : 0; P.person('leo', cx, gy + j, s, st ? POSE.leap : {...POSE.stand, head: .12 + .05 * M.sin(t * 2), shF: .3, elF: .4, lean: .04}, {front: !st, blink: (t % 2.8) < .12, box: !st}); }
  else if (st === 1) P.person('leo', cx + (q - .35) * W * .95, gy, s, P.run(q * 2.1, .32), {});
  else { const n = M.min(4, 1 + M.floor(q / .95)), c = (q % .95) / .95, d = st === 3 ? 0 : c < .5 ? 2 * c : 2 - 2 * c; if (st === 2 && q >= 3.8) { deed.step = 3; deed.t = t; finish(); } P.squat(cx, gy, sq, st === 3 ? .5 - .5 * M.cos(t * 2.2) : d * d * (3 - 2 * d), st === 3 ? 4 : n, ease(c * 3)); }
  under(g, () => { g.fillStyle = C.ink; g.fillRect(0, gy + 4, W, H); disc(g, cx, gy - R * .82, R, st >= 2 ? C.red : C.paper); });
});
const word = (id, h) => { el(id).innerHTML = h; };
function finish() { word('count', 'All 3<br>trained.'); word('say', 'He even stayed for the second photo.'); el('leo').textContent = 'Done'; el('leo').className = 'done'; el('stamp').classList.add('on'); el('nudge').disabled = false; el('nudge').textContent = 'Skip another day'; }
el('nudge').onclick = () => { if (deed.step === 3) { deed.step = 0; word('count', '2 of 3<br>trained.'); word('say', 'Leo says he will start Monday.'); el('leo').textContent = 'Not yet today'; el('leo').className = ''; el('stamp').classList.remove('on'); el('nudge').textContent = 'Nudge Leo'; redraw(); return; } el('nudge').disabled = true; el('nudge').textContent = 'Leo is on his way'; el('leo').textContent = 'Training'; el('leo').className = 'go'; word('say', 'That did it.'); if (calm) { deed.step = 3; finish(); redraw(); return; } deed.step = 1; deed.t = clock(); setTimeout(() => { deed.step = 2; deed.t = clock(); }, 1000); };
const redraw = () => { if (calm) stages.forEach(s => paint(s, 2.5)); };

// 6. the walk home
stage(document.querySelector('#join canvas'), (g, t, W, H) => { const s = M.min(H * .00158, W * .0013), gy = H * .9, cx = W < 900 ? W / 2 : W * .5, d = 250 * s; ['alex', 'leo', 'maya'].forEach((w, i) => P.person(w, cx + (i - 1) * d, gy, s, P.walk(t * .8 + i * .31), {})); under(g, () => { g.fillStyle = C.ink; g.fillRect(0, gy + 2, W, H); disc(g, cx, gy - 150 * s, 430 * s, C.mus); const sky = 180 * s, o = (t * 26) % (sky * 8); for (let i = -1; i < W / sky + 10; i++) { const k = ((i % 8) + 8) % 8, h = [150, 240, 110, 190, 280, 130, 210, 90][k] * s; g.fillStyle = C.redD; g.fillRect(i * sky - o, gy - h, sky + 1, h + 4); } }); });

// one clock for everything
let was = 0, seenY = 0; function tick(ms) { const t = ms / 1000, dt = M.min(.1, t - was); was = t; slide(dt); const f = M.floor(t * 12); for (const s of stages) if (s.on && (s.last !== f || s.smooth && X !== s.X)) { s.last = f; s.X = X; paint(s, s.smooth ? t : f / 12); } requestAnimationFrame(tick); }
if (!calm) requestAnimationFrame(tick);
addEventListener('scroll', () => { const y = scrollY; if (M.abs(y - seenY) > 8) { document.body.classList.toggle('down', y > seenY && y > 300); seenY = y; } }, {passive: true});
const ready = () => { measure(); const p = chase.querySelectorAll('.panel'); if (p[1]) { chase.dogIn = p[1].offsetLeft - innerWidth * .6; chase.dogOut = p[2].offsetLeft - innerWidth * .55; } }; document.fonts.ready.then(ready); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(ready, 150); });

// 7. joining. Android: two links. iPhone: an email.
const pick = ios => { el('android').hidden = ios; el('form').hidden = !ios; el('ok').hidden = true; el('t-android').setAttribute('aria-pressed', !ios); el('t-iphone').setAttribute('aria-pressed', ios); }; el('t-android').onclick = () => pick(false); el('t-iphone').onclick = () => pick(true); if (/iPhone|iPad/.test(navigator.userAgent)) pick(true);
// The key is the public one: all it can do here is hand in an entry.
const SIGNUPS = {url: 'https://atbxbtaohylydkmwqqnt.supabase.co', key: 'sb_publishable_q7MTcBAPmEz9H5ea0eHNnQ_oY02oNS0'};
el('form').onsubmit = async e => { e.preventDefault(); const m = el('email'), v = m.value.trim(), go = el('send'); if (!/^\S+@\S+\.\S{2,}$/.test(v)) { el('err').textContent = v ? 'That email is not complete. It should look like you@gmail.com.' : 'Add your email first.'; m.setAttribute('aria-invalid', 'true'); m.focus(); return; } el('err').textContent = ''; if (el('site').value || go.disabled) return; go.disabled = true; go.textContent = 'Sending'; m.removeAttribute('aria-invalid');
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 15000); let sent = false, why = '';
  try { const r = await fetch(SIGNUPS.url + '/rest/v1/rpc/join_test', {method: 'POST', headers: {apikey: SIGNUPS.key, 'Content-Type': 'application/json'}, body: JSON.stringify({p_email: v, p_phone: 'iphone', p_friends: false}), signal: stop.signal}); sent = r.ok; if (!sent) why = (await r.json()).message; } catch {} clearTimeout(late); go.disabled = false; go.textContent = 'Tell me when it is ready';
  if (!sent) { el('err').textContent = why === 'bad_email' ? 'That email does not look right. Check it and try again.' : why === 'busy' ? 'A lot of people asked today. Try again tomorrow, or write to hello@alibi.fit.' : 'That did not go through. Check your internet and try again, or write to hello@alibi.fit.'; return; }
  el('form').hidden = true; el('ok').hidden = false; el('ok').focus({preventScroll: true}); };
