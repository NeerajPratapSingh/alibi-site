/* Alibi's body: the person in 3D with coloured muscles, level labels, and the
   exercises they can do. The app says what to show with set({...}); the page
   answers with 'ready', 'tap 6', 'side back', 'shown <move>', 'lost <move>', 'fail'.
   Bodies and moves: TalktoFit 3D Exercises, MIT (licences.txt). */
const T = THREE, $ = id => document.getElementById(id), cl = (x, a, b) => Math.min(b, Math.max(a, x));
const tell = m => { if (window.Body) Body.postMessage(m); else (window.told ||= []).push(m); };
window.addEventListener('error', e => tell('fail ' + e.message));
// The same order as BodyMuscle in body_muscle.dart: the app sends and gets numbers.
const N = ['Front Delts', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Forearms', 'Chest', 'Core', 'Obliques', 'Traps', 'Upper Back', 'Lats', 'Lower Back', 'Glutes', 'Hip Flexors', 'Adductors', 'Quads', 'Hamstrings', 'Abductors', 'Calves', 'Tibialis'];
// label, camera turn, which side the label is on from the front, and from the back
const M = {'Front Delts': ['Front shoulder', '', .35, 'l'], 'Side Delts': ['Side shoulder', '', .75, 'r'], 'Rear Delts': ['Rear shoulder', '', 2.6, '', 'l'], Biceps: ['Biceps', '', .25, 'l'], Triceps: ['Triceps', '', 2.6, '', 'r'], Forearms: ['Forearms', '', .3, 'l', 'r'], Chest: ['Chest', '', .2, 'r'], Core: ['Abs', '', .1, 'l'], Obliques: ['Side abs', '', .6, 'r'], Traps: ['Traps', '', 2.9, '', 'l'], 'Upper Back': ['Upper back', '', 2.95, '', 'r'], Lats: ['Lats', '', 2.8, '', 'l'], 'Lower Back': ['Lower back', '', 3, '', 'l'], Glutes: ['Glutes', '', 2.8, '', 'l'], 'Hip Flexors': ['Front hip', '', .3, 'l'], Adductors: ['Inner thigh', '', .1, 'r'], Quads: ['Front thigh', '', .3, 'l'], Hamstrings: ['Back thigh', '', 2.9, '', 'r'], Abductors: ['Outer hip', '', 1.9, '', 'r'], Calves: ['Calves', '', 2.8, '', 'l'], Tibialis: ['Shins', '', .45, 'r']};
const HUE = {Chest: '#F4503A', 'Front Delts': '#FFAE2B', 'Side Delts': '#4D9BFF', 'Rear Delts': '#FF86B6', Biceps: '#5FD068', Triceps: '#B57BFF', Forearms: '#F6E04A', Core: '#25C9B4', Obliques: '#E26BE0', Traps: '#FF7A3D', 'Upper Back': '#A6DC3C', Lats: '#38BDF2', 'Lower Back': '#F0559A', Glutes: '#FFC94D', 'Hip Flexors': '#FF8F4A', Adductors: '#C3E85A', Quads: '#6D8BFF', Hamstrings: '#35CF8C', Abductors: '#45D6F5', Calves: '#FF6B6B', Tibialis: '#4FE0D0'};

// What the app asked for last.
let st = {}, still = false, running = false, round = false, idle = false;
let sex = 'male', S = null, geo = null, lab = null, props = [], parts = [], rigid = [], clock = 0, weights = {good: 1}, change = null, job = 0, dirty = true, frameNo = -1, anchors = {}, C0 = null;
const texs = {}, cam0 = {x: 0, y: .93, z: 0, a: 0, p: .04, v: 2.1, dx: 0, dy: 0}, goal = {...cam0}; let box = {x: 0, y: 0, w: 1, h: 1}, W = 0, H = 0;
const canvas = $('c'); let R;
try { R = new T.WebGLRenderer({canvas, antialias: true, alpha: true}); } catch (e) { tell('fail no webgl'); throw e; }
// How sharp to draw, from the phone's graphics chip (as on the plates, assets/plates/plates.html); slow() lowers it a
// step at a time when the phone still can't keep up.
function tier(gpu) { const g = gpu.toLowerCase(), n = re => +((re.exec(g) || [0, 0])[1]);
  if (/apple|immortalis|xclipse|nvidia|geforce/.test(g)) return 2.5;
  if (/adreno/.test(g)) { const a = n(/adreno[^0-9]*(\d+)/); return a >= 640 ? 2 : a >= 618 ? 1.75 : a >= 600 ? 1.5 : 1.25; }
  if (/mali-g/.test(g)) { const m = n(/mali-g(\d+)/); return m >= 610 ? 2 : m >= 510 ? 1.75 : m >= 300 ? 1.5 : m >= 77 ? 2 : m >= 57 ? 1.75 : m >= 51 ? 1.5 : 1.25; }
  if (/powervr/.test(g)) return /dxt|dxd|cxt/.test(g) ? 2 : /bxm|bxe|b-series|maca/.test(g) ? 1.5 : 1.25; // web views call a moto g54's chip "SGX Maca"
  return /mali/.test(g) ? 1.25 : 1.75; }
const gl = R.getContext(), gpuInfo = gl.getExtension('WEBGL_debug_renderer_info'), GPU = String(gl.getParameter(gpuInfo ? gpuInfo.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
let SHARP = tier(GPU), calmFrom = 0; /* loading is slow on any phone: not counted */ const fast = {n: 0, t: 0, low: 0}; const sharpen = () => R.setPixelRatio(Math.min(SHARP, devicePixelRatio));
/** Called after each drawn frame; a second of steady drawing under 45 a second, twice, lowers the sharpness. */
function slow(t, gap) { if (gap > 120 || t < calmFrom) { fast.n = 0; fast.t = t; return; } fast.n++; const ms = t - fast.t; if (ms < 1000) return; window.fps = fast.n * 1000 / ms; fast.n = 0; fast.t = t; fast.low = window.fps < 45 ? fast.low + 1 : 0; if (window.perf) tell(`perf fps=${window.fps.toFixed(1)} sharp=${R.getPixelRatio()}`);
  if (fast.low >= 2 && SHARP > 1) { fast.low = 0; SHARP -= .25; sharpen(); dirty = true; tell('sharp lowered to ' + SHARP); } }
sharpen(); R.toneMapping = T.NoToneMapping;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); tell('gone'); });
const scene = new T.Scene(), cam = new T.PerspectiveCamera(14, 1, .1, 100); scene.add(new T.HemisphereLight(0xfff4f0, 0x2a1815, .75));
const light = (c, p, x, y, z) => { const l = new T.DirectionalLight(c, p); l.position.set(x, y, z); return l; }, rig3 = new T.Group(); rig3.add(light(0xffffff, 2.05, -2.6, 3.4, 2.4), light(0xffd9cf, .4, 3, .6, 2.4), light(0xff8a70, 1.5, 2.6, 2, -3.4), light(0xffffff, .8, -3, 2.5, -2.5)); scene.add(rig3);
const NJ = 19, U = {uSkin: {value: new T.Color(0xe9e1de)}, uDeep: {value: new T.Vector3(.045, .03, .028)}, uTone: {value: new T.Vector4()}, uScan: {value: -9}, uShow: {value: 0}, uBeam: {value: 0}, uPulse: {value: 1}, uMix: {value: 1}, uSpot: {value: 0}, uM: {value: Array.from({length: NJ * 3}, () => new T.Vector4(1, 0, 0, 0))}, uQ: {value: Array.from({length: NJ * 2}, () => new T.Vector4(0, 0, 0, 1))}};
const stage = new T.Group(); scene.add(stage);
const tex = async s => texs[s] ??= (async () => { const i = new Image(); i.src = await need('b/skin-' + s); await i.decode(); const t = new T.Texture(i); t.colorSpace = T.NoColorSpace; t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; return t; })();
// the graphics chip moves the skin: joints blend as matrices, arms as dual quaternions (keeps shoulders and elbows round)
const MOVE = `uniform vec4 uM[${NJ * 3}], uQ[${NJ * 2}]; attribute vec4 bw; attribute vec2 bx; vec3 sP, sN;
  void moveSkin() { vec4 a = vec4(0.), b = vec4(0.), c = vec4(0.), r = vec4(0.), d = vec4(0.);
    for (int i = 0; i < 5; i++) { float v = i < 4 ? bw[i] : bx.x; int j = int(v); float w = (v - float(j)) / .99; if (w <= 0.) continue;
      if (bx.y > .5) { vec4 q = uQ[2 * j]; float s = dot(r, q) < 0. ? -w : w; r += s * q; d += s * uQ[2 * j + 1]; } else { a += w * uM[3 * j]; b += w * uM[3 * j + 1]; c += w * uM[3 * j + 2]; } }
    if (bx.y > .5) { float l = length(r); r /= l; d /= l; sP = position + 2. * cross(r.xyz, cross(r.xyz, position) + r.w * position) + 2. * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz)); sN = normal + 2. * cross(r.xyz, cross(r.xyz, normal) + r.w * normal); }
    else { vec4 p = vec4(position, 1.); sP = vec3(dot(a, p), dot(b, p), dot(c, p)); sN = normalize(vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal))); } }`;

// Every surface adds its light to what is behind it, so nothing hides anything and drawing order doesn't matter.
const LIGHT = {transparent: true, depthWrite: false, forceSinglePass: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor};
/** Equipment as glass: bright along its edges, nearly clear in the middle. */
function glass(s) { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <project_vertex>', '#include <project_vertex>\nvY = (modelMatrix * vec4(transformed, 1.)).y;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY; uniform float uScan, uBeam;').replace('#include <opaque_fragment>', `{ vec3 n = normalize(vNormal); float rim = 1. - abs(dot(n, normalize(vViewPosition))), edge = smoothstep(.12, .7, length(fwidth(n)));
    outgoingLight = (diffuseColor.rgb * (.012 + pow(rim, 3.) * .3 + edge * .3) + vec3(.45, .85, 1.) * exp(-abs(vY - uScan) * 60.) * .35 * uBeam) * diffuseColor.a * diffuseColor.a * (gl_FrontFacing ? 1. : .4); diffuseColor.a *= gl_FrontFacing ? .22 : 0.; }
    #include <opaque_fragment>`); }
function skinMat(map) {
  const m = new T.MeshStandardMaterial({map, color: 0xe9e1de, roughness: .52, side: T.DoubleSide, ...LIGHT});
  m.userData.on = {value: 1}; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, {uOn: m.userData.on});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pa; varying vec4 vPa; attribute vec4 mc, mo; varying vec4 vMc, vMo; varying float vY;\n' + MOVE).replace('#include <beginnormal_vertex>', 'moveSkin(); vec3 objectNormal = sN;').replace('#include <begin_vertex>', 'vec3 transformed = sP; vPa = pa; vMc = mc; vMo = mo; vY = sP.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      varying vec4 vPa, vMc, vMo; uniform float uMix, uSpot, uOn, uScan, uShow, uBeam, uPulse; varying float vY; uniform vec3 uSkin, uDeep; uniform vec4 uTone; float lm(vec2 u) { return texture2D(map, u).g; } float ls(vec2 u) { return smoothstep(.45, .95, texture2D(map, u, 1.3).g); }`)
      .replace('#include <map_fragment>', `float tx = lm(vMapUv), fine = pow(mix(tx, texture2D(map, vMapUv, 1.).g, .3), 3.3); vec4 e = smoothstep(.3, .7, vPa); vec2 w = mix(e.xy, e.zw, uMix); w.y *= 1. - w.x; if (!gl_FrontFacing) { w = vec2(0.); fine = .9; }
        vec3 base = uSkin * mix(uDeep, vec3(.86), fine); float ma = 0.; vec3 mh = vec3(0.);
        vec3 red = mix(vec3(.13, .004, .002), vec3(.93, .055, .025), fine), yel = mix(vec3(.20, .06, .0), vec3(.93, .46, .03), fine);
        if (gl_FrontFacing) { vec4 mu = mix(vMo, vMc, uMix); ma = smoothstep(.3, .7, mu.a); mh = mix(mu.rgb / max(mu.a, .01), uTone.rgb, uTone.a); base = mix(base, mix(mh * mh * .1, mh * .92, fine), ma); }
        base = mix(base, red, w.x * (1. - uSpot)); base = mix(base, yel, w.y); base = mix(base, vec3(.93, .055, .025), smoothstep(0., 1., vPa.z) * .9 * uSpot); diffuseColor.rgb = base * uOn;`)
      .replace('#include <opaque_fragment>', `{ float face = abs(dot(normalize(gl_FrontFacing ? normal : vNormal), normalize(vViewPosition))), rim = 1. - face, at = mix(2.3, -.15, uOn), here = smoothstep(at - .06, at + .06, vY);
        vec3 ray = mix(vec3(.0002, .0015, .004), vec3(.0008, .008, .022), fine) + vec3(.26, .72, 1.) * (pow(rim, 3.2) * .42 + pow(rim, 9.) * .95);
        float seen = ma * mix(1., smoothstep(uScan - .02, uScan + .05, vY), uShow); vec3 hot = mh * mh * mix(.10, 1., fine) * uPulse + mh * pow(rim, 3.) * .8; ray = mix(ray, hot, seen * .92);
        ray += vec3(.45, .85, 1.) * (exp(-abs(vY - uScan) * 60.) * .8 + step(uScan, vY) * exp((uScan - vY) * 7.) * .07) * uBeam; ray *= mix(.13, 1., here); ray += vec3(.45, .85, 1.) * exp(-abs(vY - at) * 60.) * .8 * step(.001, uOn) * step(uOn, .999);
        if (!gl_FrontFacing) ray *= .16; outgoingLight = ray; diffuseColor.a = gl_FrontFacing ? .34 : 0.; }
        #include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', `{ vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv); float k = min(1., .012 / max(1e-6, max(length(dx), length(dy)))); float hx = (ls(vMapUv + dx) - ls(vMapUv - dx)) * .5, hy = (ls(vMapUv + dy) - ls(vMapUv - dy)) * .5; hx = clamp(hx, -.2, .2) * k; hy = clamp(hy, -.2, .2) * k;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2) * .0055; normal = normalize(abs(det) * normal - g); if (!gl_FrontFacing) normal = normalize(vec3(-.15, .25, 1.)); }`); };
  return m;
}

function equipment(a) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a.floats('positions'), 3)); g.setIndex(new T.BufferAttribute(a.array('indices', Uint16Array), 1)); g.computeVertexNormals(); let s = 0;
  return new T.Mesh(g, a.header.colors.map((c, i) => { g.addGroup(s, a.header.counts[i], i); s += a.header.counts[i]; return gear(c, .5); })); }
const gear = (c, r) => { const k = new T.Color(c), h = {}; k.getHSL(h); if (h.l < .22) k.setHSL(h.h, h.s * .5, .22); const m = new T.MeshStandardMaterial({color: k, roughness: r, side: T.DoubleSide, ...LIGHT}); m.onBeforeCompile = glass; return m; };
function primitive([sh, w, d, c]) { const m = new T.Mesh(sh === 0 ? new T.CylinderGeometry(.5, .5, 1, 24) : sh === 1 ? new T.BoxGeometry() : new T.SphereGeometry(.5, 24, 16), gear(c, .55)); m.scale.set(w, 1, d); return m; }
const up = new T.Vector3(0, 1, 0), hd = new T.Vector3(), tl = new T.Vector3();
function stretch(m, e, i) { tl.set(e[i], e[i + 1], e[i + 2]); hd.set(e[i + 3], e[i + 4], e[i + 5]); const l = tl.distanceTo(hd); if (!(m.visible = l > 1e-4)) return; m.position.lerpVectors(tl, hd, .5); m.scale.y = l; m.quaternion.setFromUnitVectors(up, hd.sub(tl).divideScalar(l)); }
const place = (m, a, i) => { m.position.set(a[i], a[i + 1], a[i + 2]); m.quaternion.set(a[i + 3], a[i + 4], a[i + 5], a[i + 6]).normalize(); };
function shade(spots) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (const [a, b, r, o] of spots) { const g = x.createRadialGradient((a + 1.5) * 85.3, (b + 1.5) * 85.3, 0, (a + 1.5) * 85.3, (b + 1.5) * 85.3, r * 105); g.addColorStop(0, `rgba(0,0,0,${Math.min(1, o * 2.6)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const m = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({map: new T.CanvasTexture(c), transparent: true, depthWrite: false})); m.rotation.x = -Math.PI / 2; m.position.y = .001; return m; }


let skinOnce = null; // the skin's shader is slow to build: kept from one exercise to the next
async function show(id, idle) {
  const my = ++job, clip = await need(`m/${id}-${sex}`), h = clip.header, pcs = h.pieces || [], rg = h.rigid || [];
  const [bones, mv, fx, map, ...mach] = await Promise.all([need('b/' + h.rig), !idle && h.prop ? need('e/' + h.prop) : null, !idle && h.stationary ? need('e/' + h.stationary) : null, tex(sex), ...(idle ? [] : [...pcs.map(p => p[0]), ...rg]).map(n => need('e/' + n))]);
  if (my !== job) return false; if (!idle) used(`m/${id}-${sex}`); const from = S && !still && lastSex === sex ? DM.slice() : null; if (!from) { canvas.classList.add('off'); await new Promise(r => setTimeout(r, S && !still ? 150 : 0)); if (my !== job) return false; } lastSex = sex; const oldPa = from && geo.attributes.pa.array, oldW = from && S.weld;
  stage.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [o.material].flat().forEach(m => { if (m === skinOnce) return; if (m.isMeshBasicMaterial) m.map?.dispose(); m.dispose(); }); } }); stage.clear();
  S = new Skin(clip, bones); S.pose(0); lab = Uint8Array.from(atob(LABELS[sex]), c => c.charCodeAt(0)); const n = S.weld.length; geo = new T.BufferGeometry();
  skinAttributes(n); geo.setAttribute('pa', new T.BufferAttribute(oldPa && oldW.length === n ? oldPa.slice() : new Float32Array(n * 4), 4)); for (const a of ['mc', 'mo']) geo.setAttribute(a, new T.BufferAttribute(new Float32Array(n * 4), 4)); geo.setAttribute('uv', new T.BufferAttribute(bones.array('uv', Uint16Array), 2, true)); geo.setIndex(new T.BufferAttribute(S.indices, 1));
  const fig = new T.Mesh(geo, skinOnce ||= skinMat(map)); fig.frustumCulled = false; stage.add(fig); props = []; parts = []; rigid = [];
  if (fx) stage.add(equipment(fx)); if (mv) { const m = equipment(mv); (S.propJoints.length ? S.propJoints : [null]).forEach((j, i) => props.push([j, i ? m.clone() : m])); stage.add(...props.map(p => p[1])); }
  if (!idle) for (const p of h.parts || []) { const m = primitive(p); stage.add(m); if (p.length === 4) parts.push(m); else stretch(m, p, 4); }
  mach.forEach((a, i) => { const m = equipment(a); if (i < pcs.length) place(m, pcs[i], 1); else rigid.push(m); stage.add(m); });
  stage.add(shade(idle ? [[-.13, .03, .3, .3], [.13, .03, .3, .3], [0, 0, .7, .14]] : h.shadows || [])); if (!idle && h.water) { const w = new T.Mesh(new T.PlaneGeometry(1.6, 3.3), new T.MeshStandardMaterial({color: 0x4aa3d8, transparent: true, opacity: .3, depthWrite: false})); w.rotation.x = -Math.PI / 2; w.position.y = h.water; stage.add(w); }
  weights = {good: 1}; change = mistake = null; clock = 0; frameNo = -1; C0 = h; morph = from ? {from, t: 0} : null; gearFade = from ? 0 : 1; fadeGear(gearFade); pose(0); if (idle) findAnchors(); else S.pose(0, weights); canvas.classList.remove('off'); dirty = true; calmFrom = performance.now() + 1500; return true;
}

let morph = null, gearFade = 1, lastSex = null; const DM = new Float64Array(NJ * 12), TO = new Float64Array(NJ * 12), qq = new T.Quaternion(), q2 = new T.Quaternion(), vv = new T.Vector3();

// rest pose, smooth normals and joint weights: sent to the graphics chip once
function skinAttributes(n) { const P = S.rest, t = S.triangles, k = P.length, N3 = new Float32Array(k), W = S.weld; for (let i = 0; i < t.length; i += 3) { const a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N3[q] += x; N3[q + 1] += y; N3[q + 2] += z; } }
  for (let i = 0; i < k; i += 3) { const l = Math.hypot(N3[i], N3[i + 1], N3[i + 2]) || 1; N3[i] /= l; N3[i + 1] /= l; N3[i + 2] /= l; }
  const nv = k / 3, J = new Float32Array(nv * 6); for (let i = 0, c = 0; i < nv; i++) { let s = 0; const c0 = c; for (let j = 0; j < S.spans[i]; j++, c++) s += S.bind[4 * c + 3]; for (let j = 0; j < 5; j++) J[6 * i + j] = j < S.spans[i] ? S.bones[c0 + j] + .99 * S.bind[4 * (c0 + j) + 3] / s : 0; J[6 * i + 5] = S.arm[i]; }
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), b = new Float32Array(n * 4), x = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const w = W[i]; for (let j = 0; j < 3; j++) { p[3 * i + j] = P[3 * w + j]; q[3 * i + j] = N3[3 * w + j]; } for (let j = 0; j < 4; j++) b[4 * i + j] = J[6 * w + j]; x[2 * i] = J[6 * w + 4]; x[2 * i + 1] = J[6 * w + 5]; }
  geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('normal', new T.BufferAttribute(q, 3)); geo.setAttribute('bw', new T.BufferAttribute(b, 4)); geo.setAttribute('bx', new T.BufferAttribute(x, 2)); }

// turning point of each joint in the rest pose, for gliding between two exercises
const PIV = {pelvis: [0, .53, 0], chest: [0, .6, 0], head: [0, .85, 0], thigh: [.05, .5, 0], shin: [.065, .28, 0], foot: [.07, .05, 0]};
function pivotOf(j) { const s = j.name.endsWith('L') ? -1 : 1, b = j.name.replace(/[LR]$/, ''), h = sex === 'female' ? 1.71 : 1.82; if (PIV[b]) return new T.Vector3(PIV[b][0] * s * h, PIV[b][1] * h, PIV[b][2] * h); return j.name.startsWith('grip') ? j.origin : S.joints.find(x => x.name === (b.startsWith('fore') ? 'fore0' : 'upper') + j.name.slice(-1)).pivot; }
function upload() { S.deform(TO); if (morph) { const e = morph.t * morph.t * (3 - 2 * morph.t); S.joints.forEach((j, i) => blendJoint(morph.from, 12 * i, TO, 12 * i, e, pivotOf(j), DM, 12 * i)); } else DM.set(TO);
  for (let i = 0; i < NJ; i++) { const k = 12 * i; for (let r = 0; r < 3; r++) U.uM.value[3 * i + r].set(DM[k + 4 * r], DM[k + 4 * r + 1], DM[k + 4 * r + 2], DM[k + 4 * r + 3]); turnOf(DM, k, qq); U.uQ.value[2 * i].set(qq.x, qq.y, qq.z, qq.w); q2.set(DM[k + 3] / 2, DM[k + 7] / 2, DM[k + 11] / 2, 0).multiply(qq); U.uQ.value[2 * i + 1].set(q2.x, q2.y, q2.z, q2.w); } }
function fadeGear(o) { stage.children.forEach((c, i) => { if (!i) return; c.traverse(m => { if (m.isMesh) [m.material].flat().forEach(x => { x.userData.o ??= x.opacity; x.userData.t ??= x.transparent; x.opacity = x.userData.o * o; x.transparent = o < 1 || x.userData.t; x.needsUpdate = false; }); }); }); }
function pose(f) { S.pose(f, weights, false); upload();
  for (const [j, o] of props) j === null ? o.position.copy(S.bar) : S.hold(j, o.position, o.quaternion); parts.forEach((m, i) => stretch(m, S.ends, 6 * i)); rigid.forEach((m, i) => place(m, S.places, 7 * i)); }


function soft(v, n) { const t = S.triangles, k = v.length; for (let q = 0; q < n; q++) { const s = new Float32Array(k), c = new Float32Array(k); for (let i = 0; i < t.length; i += 3) { const m = (v[t[i]] + v[t[i + 1]] + v[t[i + 2]]) / 3; for (let j = 0; j < 3; j++) { s[t[i + j]] += m; c[t[i + j]]++; } } for (let i = 0; i < k; i++) v[i] = s[i] / Math.max(1, c[i]); } return v; }

function tint(o) { const list = Object.keys(o); const k = lab.length, ch = [0, 1, 2, 3].map(() => new Float32Array(k)), C = N.map(m => o[m] || null); for (let i = 0; i < k; i++) { const c = lab[i] && C[lab[i] - 1]; if (c) { ch[0][i] = c.r; ch[1][i] = c.g; ch[2][i] = c.b; ch[3][i] = 1; } } if (list.length) ch.forEach(c => soft(c, 1)); const a = geo.attributes.mc.array, w = S.weld; geo.attributes.mo.array.set(a); for (let i = 0; i < w.length; i++) for (let j = 0; j < 4; j++) a[4 * i + j] = ch[j][w[i]]; geo.attributes.mc.needsUpdate = geo.attributes.mo.needsUpdate = true; }
function put(r, y, fade) { const p = geo.attributes.pa.array, w = S.weld; for (let i = 0, j = 0; i < w.length; i++, j += 4) { p[j] = p[j + 2]; p[j + 1] = p[j + 3]; p[j + 2] = r[w[i]]; p[j + 3] = y[w[i]]; } geo.attributes.pa.needsUpdate = true; U.uMix.value = fade && !still ? 0 : 1; dirty = true; }
function spot(region, radius) { S.pose(clock, weights); const {points: p, triangles: t, clip} = S, k = p.length / 3, d = new Float32Array(k).fill(1e9), E = Array.from({length: k}, () => []); let f = []; for (const s of 'LR') if (clip.has(region + s)) f.push(...clip.array(region + s, Uint16Array)); f.forEach(i => d[i] = 0); for (let i = 0; i < t.length; i += 3) { E[t[i]].push(t[i + 1]); E[t[i + 1]].push(t[i + 2]); E[t[i + 2]].push(t[i]); }
  while (f.length) { const n = []; for (const a of f) for (const b of E[a]) { const e = d[a] + Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]); if (e < radius && e < d[b]) { d[b] = e; n.push(b); } } f = n; } put(d.map(x => Math.max(0, 1 - x / radius) * 1.2), new Float32Array(k), false); U.uSpot.value = 1; }


let seen = {}; function findSeen() { const p = S.points, t = S.triangles, q = .006, w = 200, hh = 340; for (const [side, s] of [['l', 1], ['r', -1]]) { const Z = new Float32Array(w * hh).fill(-9), I = new Uint8Array(w * hh); for (let i = 0; i < t.length; i += 3) { const a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2], X = [a, b, c].map(o => p[o] * s / q + w / 2), Y = [a, b, c].map(o => p[o + 1] / q), D = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(D) < 1e-6) continue; const n = lab[t[i]] || lab[t[i + 1]] || lab[t[i + 2]];
      for (let y = Math.max(0, Math.ceil(Math.min(...Y))); y <= Math.min(hh - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.ceil(Math.min(...X))); x <= Math.min(w - 1, Math.max(...X)); x++) { const u = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / D, v = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / D; if (u < -.01 || v < -.01 || u + v > 1.01) continue; const z = s * (p[a + 2] + u * (p[b + 2] - p[a + 2]) + v * (p[c + 2] - p[a + 2])), g = y * w + x; if (z > Z[g]) { Z[g] = z; I[g] = n; } } }
    const o = seen[s] = {}; N.forEach((m, n) => { o[m] = {}; for (const h of ['l', 'r']) { const rows = []; for (let y = 0; y < hh; y++) { let best = null, x0 = -1; const lo = h === 'l' ? 0 : w / 2, hi = lo + w / 2; for (let x = lo; x <= hi; x++) { const is = x < hi && I[y * w + x] === n + 1; if (is && x0 < 0) x0 = x; if (!is && x0 >= 0) { if (!best || x - x0 > best[1] - best[0]) best = [x0, x]; x0 = -1; } } if (best) rows.push([y, ...best]); }
        const wide = Math.max(0, ...rows.map(r => r[2] - r[1])); let run = [], top = []; for (const r of rows) { if (r[2] - r[1] < wide * .55) continue; if (run.length && r[0] - run.at(-1)[0] > 2) run = []; run.push(r); if (run.length > top.length) top = run; } const cut = Math.floor(top.length * .15); top = top.slice(cut, top.length - cut); o[m][h] = top.map(([y, a, b]) => { const x = Math.round((a + b) / 2); return new T.Vector3((x - w / 2) * q * s, y * q, Z[y * w + Math.min(b - 1, x)] * s); }); } }); if (side === 'r') break; } }
const kept = {}; function findAnchors() { S.pose(0); if (kept[sex]) { ({anchors, seen} = kept[sex]); return; } seen = {}; findSeen(); anchors = {}; const p = S.points; N.forEach((m, n) => { anchors[m] = [-1, 1].map(s => { let x = 0, y = 0, z = 0, c = 0; for (let i = 0; i < lab.length; i++) if (lab[i] === n + 1 && p[3 * i] * s > 0) { x += p[3 * i]; y += p[3 * i + 1]; z += p[3 * i + 2]; c++; } x /= c; y /= c; z /= c; let b = 0, bd = 9; for (let i = 0; i < lab.length; i++) if (lab[i] === n + 1 && p[3 * i] * s > 0) { const d = Math.hypot(p[3 * i] - x, p[3 * i + 1] - y, p[3 * i + 2] - z) - .03 * (S.normals[3 * i + 2] * (M[m][2] > 1.7 ? -1 : 1)); if (d < bd) { bd = d; b = i; } } return new T.Vector3(p[3 * b], p[3 * b + 1], p[3 * b + 2]); }); }); kept[sex] = {anchors, seen}; }

const near = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b)), aim = (a, p) => { goal.a = near(a, goal.a); goal.p = p; };
function jump() { Object.assign(cam0, goal); for (const q in vel) vel[q] = 0; }


// turn the camera to the side where the main muscles can be seen
function bestTurn(c) { const a0 = Math.atan2(c.from[0], c.from[2]), p = Math.asin(c.from[1] / Math.hypot(...c.from)), red = (st.main || []).map(i => i + 1), t = S.triangles, u = S.points, n = S.normals; S.pose(S.frames / 2); let best = [a0, p], bs = -1; for (const [a, p1] of [a0, -a0, Math.PI - a0, a0 - Math.PI].flatMap(a => [[a, p], [a, Math.max(p, .62)]])) { const v = [Math.sin(a) * Math.cos(p1), Math.sin(p1), Math.cos(a) * Math.cos(p1)]; let s = 0, all = 1e-9; for (let i = 0; i < u.length; i += 3) if (red.includes(lab[i / 3])) { const d = n[i] * v[0] + n[i + 1] * v[1] + n[i + 2] * v[2]; all++; if (d > 0) s += d; } s = s / all * (a === a0 ? 1.6 : 1) * (p1 === p ? 1.25 : 1); if (s > bs) { bs = s; best = [a, p1]; } } pose(0); return best; }
const home = (c, [a, p] = []) => { shot = {c: c.center, h: c.height * .94, w: c.width * .96}; const l = Math.hypot(...c.from); frame(); aim(a ?? Math.atan2(c.from[0], c.from[2]), p ?? Math.asin(c.from[1] / l)); };

// The lines are drawn on their own canvas: as page elements they had to be painted again with every step of the camera,
// which held a moto g54 at 37 frames a second instead of 60.
const tagEl = {}, pen = $('lines').getContext('2d'), INK = Math.min(2.5, devicePixelRatio);
function drawLines(all) { const w = Math.round(W * INK), h = Math.round(H * INK), c = $('lines'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } pen.setTransform(INK, 0, 0, INK, 0, 0); pen.clearRect(0, 0, W, H); const under = st.sheet || '#470000';
  for (const o of all) { pen.globalAlpha = o.off ? .5 : 1; pen.beginPath(); pen.moveTo(o.x1, o.y); pen.lineTo(o.x2, o.y); pen.strokeStyle = under; pen.lineWidth = 5; pen.stroke(); pen.strokeStyle = HUE[o.m]; pen.lineWidth = 2.5; pen.stroke();
    pen.beginPath(); pen.arc(o.x2, o.y, 5, 0, 2 * Math.PI); pen.fillStyle = HUE[o.m]; pen.fill(); pen.strokeStyle = under; pen.stroke(); } }
for (const m of N) { const b = document.createElement('button'); b.textContent = M[m][0]; b.onclick = () => tell('tap ' + N.indexOf(m)); $('tags').append(b); tagEl[m] = b; }
const v3 = new T.Vector3(); let fonts = 0;
// tallest gap that still lets every label sit level with its own muscle
function spread(g, top, bot) { g.forEach(o => { o.lo = Math.max(top, o.p[0][1]); o.hi = Math.min(bot, o.p.at(-1)[1]); if (o.hi < o.lo) o.hi = o.lo; }); g.sort((a, b) => a.lo + a.hi - b.lo - b.hi);
  // On tiny screens, up to 60 px off its muscle rather than on top of another label.
  for (let off = 0; off <= 60; off += 4) { if (off) for (const o of g) { o.lo = Math.max(top, o.lo - 4); o.hi = Math.max(o.lo, Math.min(bot, o.hi + 4)); }
  for (let gap = 46; gap > 16; gap--) { let t = -1e9, ok = true; for (const o of g) { t = Math.max(o.lo, t + gap); if (t > o.hi + .01) { ok = false; break; } } if (!ok) continue; let e = 1e9; for (let i = g.length - 1; i >= 0; i--) g[i].end = e = Math.min(g[i].hi, e - gap); t = -1e9; for (const o of g) o.t = t = cl((o.lo + o.hi) / 2, Math.max(o.lo, t + gap), o.end); return gap; } }
  g.forEach(o => o.t = (o.lo + o.hi) / 2); return 0; }
function tags() { if (!labelled() || !S || !idle || !seen[1]) return; const c = Math.cos(cam0.a), show = Math.abs(c) > .9 && box.h > 130, fr = c > 0; $('tags').classList.toggle('hide', !show); $('lines').classList.toggle('hide', !show); if (!show) return; const G = {l: [], r: []};
  for (const m of N) { const s = st.labels.includes(N.indexOf(m)) && M[m][fr ? 3 : 4], e = tagEl[m], pts = s && seen[fr ? 1 : -1][m][s]; e.style.display = pts?.length ? '' : 'none'; if (!pts?.length) continue; e.dataset.s = s; const n = N.indexOf(m), off = st.focus != null ? n !== st.focus : st.dim?.includes(n); e.classList.toggle('now', n === st.focus); e.classList.toggle('off', !!off); const P0 = pts.map(q => { v3.copy(q).project(cam); return (1 - v3.y) / 2 * H; }); if (Math.max(...P0) < box.y + 12 || Math.min(...P0) > box.y + box.h - 12) { e.style.display = 'none'; continue; } G[s].push({m, e, off, p: pts.map(q => { v3.copy(q).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }).sort((a, b) => a[1] - b[1])}); }
  const gaps = window.gaps = {}; const one = box.h < 450 || textSize() > 1.1; $('tags').classList.toggle('one', one); for (const s of 'lr') { const g = G[s]; gaps[s] = spread(g, box.y + 22, box.y + box.h - 22); const cx = box.x + box.w / 2, reach = Math.min(box.w / 2 - 12, 330);
    // Measured only when a label's own look changes: asking for sizes makes the page work them all out again.
    const high = Math.min(44, Math.max(20, gaps[s])), changed = g.filter(o => { const b = o.e, k = [high, one, b.classList.contains('now'), fonts].join(); if (b.look === k) return false; b.look = k; b.style.minHeight = high + 'px'; return true; });
    for (const o of changed) { const b = o.e; b.wide = b.offsetWidth; b.high = b.offsetHeight; }
    for (const o of g) { const b = o.e, w = b.wide, x = s === 'l' ? cx - reach : cx + reach - w, e = s === 'l' ? x + w + 4 : x - 4; let i = o.p.findIndex(q => q[1] >= o.t); if (i < 0) i = o.p.length - 1; o.x1 = e; o.x2 = o.p[i][0]; o.y = o.t; b.style.transform = `translate(${x}px,${o.t - b.high / 2}px)`; } } drawLines([...G.l, ...G.r]); }

// touch
let drag = null; canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); round = false; drag = {x: e.clientX, y: e.clientY, m: 0}; spin = 0; };
canvas.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m < 7) return; drag.x = e.clientX; drag.y = e.clientY; goal.a -= dx * .0085; cam0.a -= dx * .0085; vel.a = 0; const now = e.timeStamp, sp = -dx * .0085 / Math.max(.004, (now - (drag.t || now - 16)) / 1000); drag.v = (drag.v || 0) * .6 + cl(sp, -9, 9) * .4; drag.t = now; if (st.tilt) goal.p = cl(goal.p + dy * .005, -.25, 1.2); dirty = true; };
canvas.onpointerup = e => { const d = drag; drag = null; if (!d) return; if (d.m < 7) { const m = idle && st.taps ? hit(e.clientX, e.clientY) : null; if (m) tell('tap ' + N.indexOf(m)); } else { spin = !still && e.timeStamp - (d.t || 0) < 60 ? d.v || 0 : 0; if (Math.abs(spin) < .02) side(); } }; canvas.onpointercancel = () => { drag = null; };
function hit(x, y) { if (!S) return null; const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), h = new T.Vector3(), {points: p, triangles: t} = S; let best = 1e9, f = -1; for (let i = 0; i < t.length; i += 3) { a.fromArray(p, 3 * t[i]); b.fromArray(p, 3 * t[i + 1]); c.fromArray(p, 3 * t[i + 2]); if (r.ray.intersectTriangle(a, b, c, false, h)) { const d = h.distanceTo(r.ray.origin); if (d < best) { best = d; f = i; } } } if (f < 0) return null; let l = [0, 1, 2].map(k => lab[t[f + k]]).find(Boolean);
  // Between two muscles: the nearest one, up to 5 cm away.
  if (!l) { r.ray.at(best, h); let near = .05; for (let i = 0; i < lab.length; i++) if (lab[i]) { const d = Math.hypot(p[3 * i] - h.x, p[3 * i + 1] - h.y, p[3 * i + 2] - h.z); if (d < near) { near = d; l = lab[i]; } } }
  return l ? N[l - 1] : null; }

let last = 0, due = 0, spin = 0, turned = 0, drawnAt = 0; const vel = {x: 0, y: 0, z: 0, a: 0, p: 0, v: 0, dx: 0, dy: 0};
function tick(t) { if (!running) return; requestAnimationFrame(tick); if (t < due - 2) return; due = Math.max(due + 1000 / 60, t + 4); /* 60 a second, also after a late one */ const gap = t - last, dt = Math.min(.08, gap / 1000 || 0); last = t; if (!S) return; let mv = false; if (!drag && Math.abs(spin) > .02) { goal.a += spin * dt; cam0.a += spin * dt; spin *= Math.exp(-dt * 3.6); mv = true; if (Math.abs(spin) <= .02) side(); }
  if (round && !drag) { goal.a += dt * .55; cam0.a += dt * .55; mv = true; if ((turned += dt * .55) > 2 * Math.PI) round = false; } for (const q in goal) { const d = cam0[q] - goal[q], px = q === 'dx' || q === 'dy' || 0; if (still || (Math.abs(d) < (px ? .2 : .0002) && Math.abs(vel[q]) < (px ? 1 : .002))) { cam0[q] = goal[q]; vel[q] = 0; continue; } const o = 7.5, e = Math.exp(-o * dt), t2 = (vel[q] + o * d) * dt; vel[q] = (vel[q] - o * t2) * e; cam0[q] = goal[q] + (d + t2) * e; mv = true; }
  if (morph) { morph.t = Math.min(1, morph.t + dt / .7); if (morph.t === 1) morph = null; frameNo = -1; if (idle) pose(clock); dirty = true; } else if (gearFade < 1) { gearFade = Math.min(1, gearFade + dt * 4); fadeGear(gearFade); dirty = true; }
  if (U.uMix.value < 1) { U.uMix.value = Math.min(1, U.uMix.value + dt * 4.5); dirty = true; }
  if (!idle) { if (change) { change.t = Math.min(1, change.t + dt / .6); const e = change.t * change.t * (3 - 2 * change.t); weights = Object.fromEntries(Object.entries(change.from).map(([a, w]) => [a, w * (1 - e)])); weights[change.to] = (weights[change.to] || 0) + e; if (change.t === 1) { weights = {[change.to]: 1}; change = null; } frameNo = -1; }
    if (st.frame != null) clock = st.frame % S.frames; else if (st.play !== false && !morph && gearFade > .6) clock = (clock + dt * C0.fps * (st.slow ? .4 : 1) * (1 + (S.rushes ? weights.tempo || 0 : 0))) % S.frames; const f = clock; if (f !== frameNo) { frameNo = f; pose(f); dirty = true; } }
  if (!mv && !dirty || !W || !H) return; dirty = false; const c = cam0, d = c.v / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(c.x + d * Math.sin(c.a) * Math.cos(c.p), c.y + d * Math.sin(c.p), c.z + d * Math.cos(c.a) * Math.cos(c.p)); cam.lookAt(c.x, c.y, c.z); cam.near = Math.max(.1, d - 4); cam.far = d + 6; cam.setViewOffset(W, H, -c.dx, -c.dy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); rig3.rotation.y = c.a; R.render(scene, cam); tags(); slow(t, t - drawnAt); drawnAt = t; window.drawn = (window.drawn || 0) + 1; }

// ---------- what the app asks for ----------
const labelled = () => !!st.labels?.length;
const facing = () => Math.cos(goal.a) > 0 ? 'front' : 'back';
let lastSide = ''; function side(force) { const s = facing(); if (s !== lastSide || force) { lastSide = s; tell('side ' + s); } }
const SKIN = new T.Color('#b8a8a2'), hue = (i, k) => SKIN.clone().lerp(new T.Color(HUE[N[i]]), k), PALE = .38;
/** main: full colour; help: pale; rest: dark; fill: {muscle: 0 to 1}; focus: the one picked (the rest step back). */
function colours() { const o = {}; for (const i of st.rest || []) o[N[i]] = new T.Color('#5a2a22'); for (const i of st.help || []) o[N[i]] = hue(i, PALE); for (const i of st.main || []) o[N[i]] = hue(i, st.shot === 'live' ? .22 : 1);
  if (st.focus != null) { for (const i of [...(st.main || []), ...(st.help || [])]) if (i !== st.focus) o[N[i]] = hue(i, st.main?.includes(i) ? .5 : .2); o[N[st.focus]] = hue(st.focus, 1); }
  for (const [i, k] of Object.entries(st.fill || {})) if (k > 0) o[N[i]] = hue(+i, k); tint(o); const z = new Float32Array(lab.length); put(z, z, true); U.uSpot.value = 0; }
let shot = {c: [0, .92, 0], h: 1.9, w: .95};
// How much bigger the phone's text setting makes the labels: the body steps back to leave them room.
let zoomed = 1, zoomFor = -1; function textSize() { if (zoomFor === fonts) return zoomed; zoomFor = fonts; const e = document.createElement('span'), f = '600 60px Fredoka,system-ui,sans-serif'; e.textContent = 'Front shoulder'; e.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${f}`; document.body.append(e); pen.font = f; const w = window.labelZoom || e.offsetWidth / pen.measureText(e.textContent).width; e.remove(); return zoomed = cl(w || 1, 1, 1.8); }
function frame() { const s = shot, wide = labelled() ? 1.45 * textSize() : 1.06; goal.x = s.c[0]; goal.y = s.c[1]; goal.z = s.c[2]; goal.v = Math.max(s.h * 1.05 * H / box.h, s.w * wide * H / box.w); goal.dx = box.x + box.w / 2 - W / 2; goal.dy = box.y + box.h / 2 - H / 2; }
function room() { const w = canvas.clientWidth, h = canvas.clientHeight, b = st.box || [0, 0, w, h]; if (!w || !h) return; if (H && h !== H) { cam0.v *= h / H; } W = w; H = h; box = {x: b[0], y: b[1], w: Math.max(40, b[2]), h: Math.max(40, b[3])}; if (R.domElement.width !== Math.round(W * R.getPixelRatio()) || R.domElement.height !== Math.round(H * R.getPixelRatio())) R.setSize(W, H, false); cam.aspect = W / H; frame(); dirty = true; }
const cameraOf = (c, [a, p]) => { shot = {c: c.center, h: c.height * .94, w: c.width * .96}; frame(); aim(a, p); };
function pickShot(first, turned) { const at = st.focus ?? st.main?.[0], m = N[at], an = m && anchors[m];
  if (st.shot === 'half' && an) { shot = {c: [0, cl(an[0].y, .5, 1.36), 0], h: .92, w: .95}; frame(); const f = facing(); aim((turned ? st.face === 'front' : f === 'front' ? !!M[m][3] : !M[m][4]) ? 0 : Math.PI, .04); }
  else if (st.shot === 'near' && an) { shot = {c: [an[0].x + an[1].x, an[0].y + an[1].y, an[0].z + an[1].z].map(x => x / 2), h: .72, w: Math.max(.74, Math.abs(an[1].x - an[0].x) + .2)}; frame(); aim(M[m][2], .05); }
  else if (st.shot === 'live' && an) { shot = {c: [0, cl(an[0].y, .35, 1.42), 0], h: .74, w: .72}; frame(); aim(M[m][3] ? .22 : Math.PI - .22, .04); }
  else { shot = {c: [0, .92, 0], h: 1.9, w: .95}; frame(); aim((st.face || facing()) === 'front' ? 0 : Math.PI, .04); } side(first); }
let asked = 0, cam1 = null, began = false, loading = false, opened;
/** Everything the app wants on screen, in one go. Only what changed is redone. */
window.set = async o => { const was = st, my = ++asked; st = o; still = !!o.calm; for (const k of ['sheet', 'soft']) if (o[k]) document.documentElement.style.setProperty('--' + k, o[k]); const body = o.sex === 'female' ? 'female' : 'male', other = body !== sex || !S; sex = body; if (!!o.round !== !!was.round) turned = 0; round = !!o.round && !still && turned < 2 * Math.PI; run(o.run !== false);
  $('tags').style.visibility = $('lines').style.visibility = labelled() ? '' : 'hidden'; if (!labelled()) { $('tags').classList.add('hide'); $('lines').classList.add('hide'); }
  const same = (...k) => k.every(x => JSON.stringify(was[x]) === JSON.stringify(o[x])); room();
  try {
    if (o.move) { const fresh = other || idle || was.move !== o.move;
      if (!fresh && loading) return; // the one loading picks up what changed
      if (fresh) { idle = false; loading = true; const ok = await show(o.move, false).catch(e => { console.error(e); return null; }); if (ok === false || st.move !== o.move) return; loading = false; o = st; if (!ok) { if (ok === null) { tell('lost ' + o.move); st = {...o, move: null}; if (await stand()) { colours(); pickShot(); } } return; } cam1 = bestTurn(C0.camera); cameraOf(C0.camera, cam1); if (!morph) jump(); tell('shown ' + o.move); }
      if (fresh || !same('bad', 'main', 'help')) { const b = o.bad, g = b && C0.guides?.[b.id], to = b ? b.id : 'good'; if (still) { weights = {[to]: 1}; frameNo = -1; } else if (!weights[to] || Object.keys(weights).length > 1) change = {from: {...weights}, to, t: 0};
        if (g) { cameraOf(C0.camera, [Math.atan2(g.from[0], g.from[2]), Math.asin(g.from[1] / Math.hypot(...g.from))]); tint({}); spot(b.region, g.radius || .12); } else { if (!fresh) cameraOf(C0.camera, cam1); colours(); } }
    } else { loading = false; if (other || !idle) { if (!await stand() || my !== asked) return; }
      const moved = other || was.move || !same('shot', 'turn') || (o.shot !== 'whole' && (!same('focus') || (o.focus == null && was.main?.[0] !== o.main?.[0]))) || (o.shot === 'live' && !same('main')); if (moved) pickShot(!began, !other && !was.move && was.shot === o.shot && !same('turn')); colours(); }
  } catch (e) { console.error(e); tell('fail ' + e.message); return; }
  if (!began || opened !== o.open) { began = true; opened = o.open; morph = null; spin = 0; frameNo = -1; if (idle) pose(clock); jump(); tell('ready'); } dirty = true; };
async function stand() { if (await show('bodyweight-squat', true)) { idle = true; return true; } return false; }
function run(on) { if (on === running) return; running = on; if (on) { last = due = 0; dirty = true; requestAnimationFrame(tick); } }
window.setFont = async b64 => { try { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), f = new FontFace('Fredoka', u, {weight: '300 700'}); await f.load(); document.fonts.add(f); fonts++; dirty = true; } catch (e) { console.error(e); } };
new ResizeObserver(room).observe(document.documentElement);
window.ready = 1; tell('loaded');
