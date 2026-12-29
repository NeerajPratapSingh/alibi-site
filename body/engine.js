/*! Body movement code from TalktoFit 3D Exercises, MIT License, Copyright (c) 2026 Mustafa Cihat Aykas. github.com/cihataykas/talktofit-3d-exercises */
(()=>{const {Matrix4,Quaternion,Vector3}=THREE;
// The files hold whole numbers, column by column, each as the change from the one before (tool/body/pack.js).
class Asset {
  constructor({h, b}) { this.header = h; const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); this.bytes = u.buffer; this.memo = {}; }
  has(k) { return k in this.header.layout || !!this.base?.has(k); }
  raw(k) { const [o, n, t, c, d] = this.header.layout[k], r = n / 2 / c, u = new Uint8Array(this.bytes, o, n), out = t[0] === 'q' ? new Int16Array(n / 2) : new Uint16Array(n / 2), v = new Int32Array(r);
    for (let j = 0; j < c; j++) { for (let i = 0; i < r; i++) v[i] = (u[j * r + i] | u[n / 2 + j * r + i] << 8) << 16 >> 16; for (let q = d - 1; q >= 0; q--) for (let i = q + 1; i < r; i++) v[i] = (v[i] + v[i - 1]) << 16 >> 16; for (let i = 0; i < r; i++) out[i * c + j] = v[i]; }
    if (t[1] === '+') { const from = this.base.raw(k); for (let i = 0; i < out.length; i++) out[i] += from[i]; } return out; }
  array(k, T) { const L = this.header.layout[k]; if (!L) { if (this.base) return this.base.array(k, T); throw Error('Missing ' + k); } if (this.memo[k]) return this.memo[k]; return this.memo[k] = L[2] ? this.raw(k) : new T(this.bytes, L[0], L[1] / T.BYTES_PER_ELEMENT); }
  floats(k) { const L = this.header.layout[k]; if (!L) { if (this.base) return this.base.floats(k); throw Error('Missing ' + k); } const m = k + '.f'; return this.memo[m] ??= L[2] ? Float32Array.from(this.raw(k), x => x / 8000) : new Float32Array(this.bytes, L[0], L[1] / 4); }
}

/** Share of each form ("good" or a mistake) in the pose. They add up to 1. */

const matrix = new Matrix4()
const qa = new Quaternion()
const qb = new Quaternion()
const va = new Vector3()
const vb = new Vector3()

function rotation(m                   , k        , out            ) {
  matrix.set(m[k], m[k + 1], m[k + 2], 0, m[k + 4], m[k + 5], m[k + 6], 0, m[k + 8], m[k + 9], m[k + 10], 0, 0, 0, 0, 1)
  return out.setFromRotationMatrix(matrix).normalize()
}

function apply(m                   , k        , p         , out         ) {
  return out.set(
    m[k] * p.x + m[k + 1] * p.y + m[k + 2] * p.z + m[k + 3],
    m[k + 4] * p.x + m[k + 5] * p.y + m[k + 6] * p.z + m[k + 7],
    m[k + 8] * p.x + m[k + 9] * p.y + m[k + 10] * p.z + m[k + 11],
  )
}

/** Blend around the joint centre. A plain lerp of two rotations would shrink the limb. */
function blend(a                   , i        , b                   , j        , t        , pivot         , out              , k        ) {
  if (t <= 0 || t >= 1) {
    const [from, at] = t <= 0 ? [a, i] : [b, j]
    for (let c = 0; c < 12; c++) out[k + c] = from[at + c]
    return
  }
  rotation(a, i, qa)
  rotation(b, j, qb)
  apply(a, i, pivot, va)
  apply(b, j, pivot, vb)
  qa.slerp(qb, t)
  va.lerp(vb, t).sub(vb.copy(pivot).applyQuaternion(qa))
  const e = matrix.makeRotationFromQuaternion(qa).elements
  for (let r = 0; r < 3; r++) {
    out[k + 4 * r] = e[r]
    out[k + 4 * r + 1] = e[4 + r]
    out[k + 4 * r + 2] = e[8 + r]
    out[k + 4 * r + 3] = va.getComponent(r)
  }
}

function makeJoint(name        , rig        , torso         )        {
  const female = rig.endsWith('-female')
  const open = rig.includes('-palm-')
  const height = female ? 1.71 : 1.82
  const s = name.endsWith('L') ? -1 : 1
  const at = (x        , y        , z        ) => new Vector3(s * x, y, z).multiplyScalar(height)
  const joint        = { name, pivot: null, rest: new Quaternion(), origin: new Vector3() }
  if (name.startsWith('upper')) joint.pivot = female ? at(0.081, 0.795, -0.039) : at(0.106, 0.782, -0.029)
  if (name.startsWith('fore')) joint.pivot = female ? at(0.132, 0.646, -0.035) : at(0.162, 0.641, -0.032)
  if (name.startsWith('grip')) {
    // Hands are sculpted in their own axes, so they turn about their own origin.
    const along = new Vector3(s * (open ? 0.38 : female ? 0.43 : 0.35), -1, open ? 0.12 : 0.1).normalize()
    const side = new Vector3().crossVectors(along, new Vector3(0, 0, open ? -1 : 1)).normalize()
    joint.rest.setFromRotationMatrix(new Matrix4().makeBasis(side, along, new Vector3().crossVectors(side, along)))
    joint.origin
      .copy(female ? at(0.184, 0.541, 0) : at(0.212, 0.52, -0.004))
      .add(new Vector3(0, 0.09, open ? 0 : 0.015).applyQuaternion(joint.rest))
    joint.pivot = new Vector3()
  }
  if (torso && (name === 'spine' || name === 'pelvis')) joint.origin.y = 0.6 * height
  return joint
}

/**
 * The body of one clip. `pose` moves the skin and the equipment to a frame.
 * It knows nothing about the scene, so it also runs in tests and workers.
 */
class Skin {
           frames        
  /** Vertices of the seamless skin, three numbers each. */
           points              
           normals              
  /** For every drawn vertex, the vertex of the seamless skin below it. */
           weld             
  /** Drawn triangles, with those of each muscle group together. */
           indices             
  /** The same triangles on the seamless skin. */
           triangles             
  /** Position of the bar, for clips with one bar. */
           bar = new Vector3()
  /** Both ends of every moving part, six numbers each. */
           ends              
  /** Position and turn of every moving machine part, seven numbers each. */
           places              
           propJoints          

                   depth              
                   timings = new Map                      ()
                   paths = new Map              ()
                   ramps = new Map                      ()
                   joints         
                   now              
                   spans            
                   bones            
                   bind              
                   arm            
                   rest              
                   real              
                   dual              

  constructor(clip, rig) {
    this.clip = clip
    const h = clip.header
    const names = rig.header.joints
    const n = names.length
    this.joints = names.map((name) => makeJoint(name, h.rig, names.includes('spine')))
    this.propJoints = (h.propJoints ?? []).map((name) => {
      const index = names.indexOf(name)
      if (index < 0) throw new Error(`Unknown joint "${name}"`)
      this.joints[index].pivot ??= new Vector3()
      return index
    })
    this.now = new Float64Array(n * 12)
    this.real = new Float64Array(n * 4)
    this.dual = new Float64Array(n * 4)

    this.depth = clip.floats('depth')
    this.frames = this.depth.length
    for (const [mode, key] of Object.entries(h.timings ?? {})) this.timings.set(mode, clip.floats(key))
    const moving = (h.parts ?? []).filter((p) => p.length === 4).length
    this.ends = new Float32Array(moving * 6)
    this.places = new Float32Array((h.rigid ?? []).length * 7)
    for (const [mode, key] of Object.entries(h.paths)) {
      const samples = clip.floats(key)
      const keys = samples.length / (12 * n)
      if (!Number.isInteger(keys) || keys < 2) throw new Error(`Damaged path "${key}"`)
      this.paths.set(mode, {
        samples,
        keys,
        bar: h.prop && !h.propJoints ? clip.floats(key + 'Bar') : null,
        parts: moving ? clip.floats(key + 'Parts') : null,
        rigid: h.rigid ? clip.floats(key + 'Rigid') : null,
      })
    }
    for (const mode of h.offsets ?? []) {
      // From no offset, over the steps in between, to the whole offset.
      const middle = clip.has(mode + 'Ramp') ? clip.floats(mode + 'Ramp') : new Float32Array()
      const end = clip.floats(mode)
      const ramp = new Float32Array(end.length + middle.length + end.length)
      ramp.set(middle, end.length)
      ramp.set(end, end.length + middle.length)
      this.ramps.set(mode, ramp)
    }

    this.spans = rig.array('spans', Uint8Array)
    this.bones = rig.array('bones', Uint8Array)
    this.bind = rig.floats('bind')
    this.weld = rig.array('weld', Uint16Array)
    this.points = new Float32Array(this.spans.length * 3)
    this.normals = new Float32Array(this.spans.length * 3)
    this.arm = new Uint8Array(this.spans.length)
    this.rest = new Float32Array(this.spans.length * 3)
    for (let i = 0, c = 0; i < this.spans.length; i++) {
      va.set(0, 0, 0)
      for (let j = 0; j < this.spans[i]; j++, c++) {
        const joint = this.joints[this.bones[c]]
        const w = this.bind[4 * c + 3]
        va.add(vb.fromArray(this.bind, 4 * c).applyQuaternion(joint.rest)).addScaledVector(joint.origin, w)
        if (this.spans[i] > 1 && w > 0 && /^(upper|fore)/.test(joint.name)) this.arm[i] = 1
      }
      va.toArray(this.rest, 3 * i)
    }

    const source = rig.array('indices', Uint16Array)
    this.indices = source.slice()
    this.triangles = this.indices.map((i) => this.weld[i])
  }

  /** Forms this clip can show besides "good". */
  get modes() {
    const { paths, offsets, timings } = this.clip.header
    return [...new Set([...Object.keys(paths), ...(offsets ?? []), ...Object.keys(timings ?? {})])].filter((m) => m !== 'good')
  }

  /** A "tempo" mistake without its own timing is the good form at double speed. */
  get rushes() {
    return this.paths.has('tempo') && !this.timings.has('tempo')
  }

  pose(frame, weights = { good: 1 }, full = true) {
    const { joints, now, ends, places } = this
    const n = joints.length
    now.fill(0)
    ends.fill(0)
    places.fill(0)
    this.bar.set(0, 0, 0)
    let total = 0
    for (const [mode, weight] of Object.entries(weights)) {
      if (!(weight > 0)) continue
      const path = this.paths.get(mode) ?? this.paths.get('good') 
      const x = this.depthAt(mode, frame, weights) * (path.keys - 1)
      const key = Math.min(Math.floor(x), path.keys - 2)
      const t = x - key
      for (let i = 0; i < n; i++) {
        const a = 12 * (n * key + i)
        const b = a + 12 * n
        const k = 12 * i
        const pivot = joints[i].pivot
        if (pivot && total === 0) {
          blend(path.samples, a, path.samples, b, t, pivot, now, k)
        } else if (pivot) {
          blend(path.samples, a, path.samples, b, t, pivot, scratch, 0)
          blend(now, k, scratch, 0, weight / (total + weight), pivot, now, k)
        } else {
          for (let c = 0; c < 12; c++) {
            now[k + c] += weight * (path.samples[a + c] + t * (path.samples[b + c] - path.samples[a + c]))
          }
        }
      }
      total += weight
      if (path.bar) {
        va.fromArray(path.bar, 3 * key).lerp(vb.fromArray(path.bar, 3 * key + 3), t)
        this.bar.addScaledVector(va, weight)
      }
      if (path.parts) {
        const start = ends.length * key
        for (let c = 0; c < ends.length; c++) {
          const a = path.parts[start + c]
          ends[c] += weight * (a + t * (path.parts[start + ends.length + c] - a))
        }
      }
      if (path.rigid) {
        const start = places.length * key
        for (let c = 0; c < places.length; c++) {
          const a = path.rigid[start + c]
          places[c] += weight * (a + t * (path.rigid[start + places.length + c] - a))
        }
      }
      const ramp = this.ramps.get(mode)
      if (ramp) {
        const size = 12 * n
        const progress = weight * (ramp.length / size - 1)
        const step = Math.min(Math.floor(progress), ramp.length / size - 2)
        for (let c = 0; c < size; c++) {
          const a = ramp[step * size + c]
          now[c] += a + (progress - step) * (ramp[(step + 1) * size + c] - a)
        }
      }
    }
    if (full) { this.bend(); this.shade() }
  }

  /** Where a hand holds its dumbbell. */
  hold(joint        , position         , turn            ) {
    const k = 12 * joint
    position.set(this.now[k + 3], this.now[k + 7], this.now[k + 11])
    rotation(this.now, k, turn)
  }

          depthAt(mode        , frame        , weights         ) {
    const dd = this.timings.get(mode) ?? this.depth, f0 = Math.floor(frame) % dd.length, a0 = dd[f0]; let b0 = dd[(f0 + 1) % dd.length]; if (Math.abs(b0 - a0) > .5) b0 = a0 > .5 ? 1 : 0; const value = a0 + (b0 - a0) * (frame - Math.floor(frame))
    // Lift the bar clear of the head before it changes sides.
    const amount = weights[this.clip.header.overheadSwitch ?? ''] ?? 0
    if (amount <= 0 || amount >= 1) return value
    const t = Math.min(1, Math.min(amount, 1 - amount) / 0.29)
    return value * (1 - t * t * (3 - 2 * t))
  }

          deform(out) {
    const m = matrix, k4 = new Matrix4(), one = new Vector3(1, 1, 1)
    this.joints.forEach((j, i) => { const k = 12 * i, n = this.now; m.set(n[k], n[k + 1], n[k + 2], n[k + 3], n[k + 4], n[k + 5], n[k + 6], n[k + 7], n[k + 8], n[k + 9], n[k + 10], n[k + 11], 0, 0, 0, 1); m.multiply(k4.compose(j.origin, j.rest, one).invert()); const e = m.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[k + 4 * r + c] = e[4 * c + r] })
    return out
  }

  bend() {
    const { joints, now, real, dual, spans, bones, bind, arm, rest, points } = this
    for (let i = 0; i < joints.length; i++) {
      const k = 12 * i
      rotation(now, k, qa).multiply(qb.copy(joints[i].rest).conjugate())
      va.set(now[k + 3], now[k + 7], now[k + 11]).sub(vb.copy(joints[i].origin).applyQuaternion(qa))
      qa.toArray(real, 4 * i)
      qb.set(va.x / 2, va.y / 2, va.z / 2, 0).multiply(qa).toArray(dual, 4 * i)
    }
    for (let i = 0, c = 0; i < spans.length; i++) {
      const end = c + spans[i]
      let x = 0
      let y = 0
      let z = 0
      if (arm[i]) {
        // Dual quaternions keep the shoulder and elbow round.
        let rx = 0, ry = 0, rz = 0, rw = 0, dx = 0, dy = 0, dz = 0, dw = 0
        for (; c < end; c++) {
          const b = 4 * bones[c]
          let w = bind[4 * c + 3]
          if (rx * real[b] + ry * real[b + 1] + rz * real[b + 2] + rw * real[b + 3] < 0) w = -w
          rx += w * real[b]
          ry += w * real[b + 1]
          rz += w * real[b + 2]
          rw += w * real[b + 3]
          dx += w * dual[b]
          dy += w * dual[b + 1]
          dz += w * dual[b + 2]
          dw += w * dual[b + 3]
        }
        const length = Math.hypot(rx, ry, rz, rw) || 1
        qa.set(rx / length, ry / length, rz / length, rw / length)
        va.fromArray(rest, 3 * i).applyQuaternion(qa)
        qb.set(dx / length, dy / length, dz / length, dw / length).multiply(qa.conjugate())
        x = va.x + 2 * qb.x
        y = va.y + 2 * qb.y
        z = va.z + 2 * qb.z
      } else {
        for (; c < end; c++) {
          const k = 12 * bones[c]
          const bx = bind[4 * c]
          const by = bind[4 * c + 1]
          const bz = bind[4 * c + 2]
          const w = bind[4 * c + 3]
          x += now[k] * bx + now[k + 1] * by + now[k + 2] * bz + now[k + 3] * w
          y += now[k + 4] * bx + now[k + 5] * by + now[k + 6] * bz + now[k + 7] * w
          z += now[k + 8] * bx + now[k + 9] * by + now[k + 10] * bz + now[k + 11] * w
        }
      }
      points[3 * i] = x
      points[3 * i + 1] = y
      points[3 * i + 2] = z
    }
  }

          shade() {
    const { points: p, normals: n, triangles } = this
    n.fill(0)
    for (let i = 0; i < triangles.length; i += 3) {
      const a = 3 * triangles[i]
      const b = 3 * triangles[i + 1]
      const c = 3 * triangles[i + 2]
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const x = uy * vz - uz * vy
      const y = uz * vx - ux * vz
      const z = ux * vy - uy * vx
      for (const k of [a, b, c]) {
        n[k] += x
        n[k + 1] += y
        n[k + 2] += z
      }
    }
    for (let i = 0; i < n.length; i += 3) {
      const length = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
      n[i] /= length
      n[i + 1] /= length
      n[i + 2] /= length
    }
  }
}

const scratch = new Float64Array(12)

// Files load as scripts (GOT hands them over), so they work from inside the app with no internet.
const wait = {}, got = {}, slot = k => { if (!wait[k]) { const w = wait[k] = {}; w.p = new Promise((ok, no) => { w.ok = ok; w.no = no; }); } return wait[k]; };
window.GOT = (k, v) => { if (!got[k]) { got[k] = typeof v === 'string' ? v : new Asset(v); slot(k).ok(got[k]); } };
const file = k => { if (wait[k]) return wait[k].p; const w = slot(k), t = document.createElement('script'); t.src = 'body/' + k + '.js'; t.onload = () => t.remove(); t.onerror = () => { delete wait[k]; t.remove(); w.no(Error('Could not load ' + k)); }; document.head.append(t); return w.p; };
window.need = async k => { const a = await file(k), b = a.header?.base; if (b && !a.base) a.base = await file(b); return a; };
// Moves already looked at are let go once there are many, so a long browse doesn't fill the phone's memory.
const order = []; window.used = k => { const i = order.indexOf(k); if (i >= 0) order.splice(i, 1); order.push(k); while (order.length > 6) { const o = order.shift(); delete wait[o]; delete got[o]; } };
window.Skin = Skin; window.blendJoint = blend; window.turnOf = (m, k, q) => rotation(m, k, q); })();
