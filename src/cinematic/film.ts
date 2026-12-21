// Pure cinematic choreography: the camera is a deterministic function of film progress `w`
// (w = u + post, u: 0..1 exterior->plan, post: 0..1 plan->Great Room push).
// The tower and floor never move; only the camera, FOV and view offset change.
import * as THREE from 'three'
import { ENTER_FLOOR_CONFIG } from '../config/scenes'
import { FILM_TRANSITION_CONFIG } from '../config/stage'
import { THREE_CONFIG } from '../config/three'

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / Math.max(b - a, 1e-6))
  return t * t * (3 - 2 * t)
}

export function floorToWorldY(floor: number): number {
  const { min, max, featured, towerBaseY, towerTopY } = THREE_CONFIG.towerFloors
  const f = Number.isFinite(floor) ? floor : featured
  const t = (Math.max(min, Math.min(max, f)) - min) / Math.max(max - min, 1)
  return towerBaseY + t * (towerTopY - towerBaseY)
}

/** Interior placement inside the tower: uniform scale and eye height (local units above floor base) */
export const INTERIOR = {
  scale: 0.78,
  eyeLocalY: 0.55,
  /** Tower-space z of the glazing line at residence level (calibrated visually) */
  facadeZ: 2.0,
} as const

export function interiorGroupY(fy: number): number {
  return fy - INTERIOR.eyeLocalY * INTERIOR.scale
}

/** Fritsch-Carlson monotone cubic: velocity-continuous, never overshoots, zero slope at both ends */
function monotone(xs: number[], ys: number[]): (x: number) => number {
  const n = xs.length
  const d: number[] = []
  const m: number[] = new Array(n).fill(0)
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
    } else {
      const a = m[i] / d[i]
      const b = m[i + 1] / d[i]
      const s = a * a + b * b
      if (s > 9) {
        const tau = 3 / Math.sqrt(s)
        m[i] = tau * a * d[i]
        m[i + 1] = tau * b * d[i]
      }
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (x > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i]
    const t = (x - xs[i]) / h
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    )
  }
}

export interface FilmPose {
  position: THREE.Vector3
  target: THREE.Vector3
  fov: number
  /** Frustum shift as a fraction of viewport (x: tower framing beside the copy, y: plan framing) */
  offsetX: number
  offsetY: number
  roll: number
}

export function createPose(): FilmPose {
  return {
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    fov: 35,
    offsetX: 0,
    offsetY: 0,
    roll: 0,
  }
}

export interface FilmPhases {
  /** 0..1 facade opening around the selected floor */
  reveal: number
  /** 0..1 dissolve spreading over the whole tower */
  engulf: number
  /** 0..1 daylight -> dusk grade (also sky dome opacity) */
  dusk: number
  /** 0..1 interior light gain */
  interior: number
}

export function samplePhases(u: number, out: FilmPhases): FilmPhases {
  const { windows } = ENTER_FLOOR_CONFIG
  out.reveal = smoothstep(windows.reveal.start, windows.reveal.end, u)
  out.engulf = smoothstep(windows.engulf.start, windows.engulf.end, u)
  out.dusk = smoothstep(windows.dusk.start, windows.dusk.end, u)
  out.interior = smoothstep(windows.interiorLights.start, windows.interiorLights.end, u)
  return out
}

export interface RigParams {
  fy: number
  aspect: number
  isMobile: boolean
  /** Floor model bounding radius in its normalized local space */
  floorRadius: number
}

interface Station {
  u: number
  pos: THREE.Vector3
  tgt: THREE.Vector3
  fov: number
  offX: number
  offY: number
}

const AZ_PLAN = -0.1745
const AZ_GREAT = -FILM_TRANSITION_CONFIG.greatRoomTarget.rotationY

export class FilmRig {
  private posCurve: THREE.CatmullRomCurve3
  private tgtCurve: THREE.CatmullRomCurve3
  private optCurve: THREE.CatmullRomCurve3
  private mapW: (w: number) => number
  private tmpA = new THREE.Vector3()
  private tmpB = new THREE.Vector3()
  private tmpOpt = new THREE.Vector3()
  private tmpM = new THREE.Matrix4()
  private up = new THREE.Vector3(0, 1, 0)
  private qa = new THREE.Quaternion()
  private qb = new THREE.Quaternion()

  constructor(p: RigParams) {
    const { fy, isMobile } = p
    const S = INTERIOR.scale
    const gy = interiorGroupY(fy)
    const world = (x: number, y: number, z: number, az = 0) =>
      new THREE.Vector3(x, y, z).applyAxisAngle(this.up, az).multiplyScalar(S).add(new THREE.Vector3(0, gy, 0))
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    const offX = (v: number) => (isMobile ? 0 : v)
    const heroOff = THREE_CONFIG.heroViewOffsetX
    const { planFov, eyeFov } = ENTER_FLOOR_CONFIG.insideFloor

    // --- plan view fit (same optics maths as the former floor stage, in world units) ---
    const elev = THREE.MathUtils.degToRad(FILM_TRANSITION_CONFIG.floorCameraAngleDeg)
    const halfV = THREE.MathUtils.degToRad(planFov) / 2
    const halfH = Math.atan(Math.tan(halfV) * p.aspect)
    const minHalf = Math.max(Math.min(halfV, halfH), 0.1)
    const margin = FILM_TRANSITION_CONFIG.floorFitMargin
    const fitDist =
      (p.floorRadius * S / Math.max(1 - margin * 2, 0.5) / Math.sin(minHalf)) * (isMobile ? 0.95 : 0.8)
    const planDirLocal = V(0, Math.sin(elev), Math.cos(elev)).normalize()
    const planTgtLocal = V(0, 0.15, 0)
    const planPosWorld = (az: number) =>
      new THREE.Vector3()
        .copy(planTgtLocal)
        .applyAxisAngle(this.up, az)
        .multiplyScalar(S)
        .add(new THREE.Vector3(0, gy, 0))
        .addScaledVector(planDirLocal.clone().applyAxisAngle(this.up, az), fitDist)
    const planOffX = offX(FILM_TRANSITION_CONFIG.floorViewOffsetX)
    const planOffY = isMobile
      ? FILM_TRANSITION_CONFIG.floorViewOffsetY * 0.4
      : 0

    const gr = FILM_TRANSITION_CONFIG.greatRoomTarget
    const greatPos = world(gr.position[0], gr.position[1], gr.position[2], AZ_GREAT)
    const greatTgt = world(gr.target[0], gr.target[1], gr.target[2], AZ_GREAT)
    const planPos = planPosWorld(AZ_PLAN)
    const planTgt = world(0, 0.15, 0, AZ_PLAN)

    // Cylindrical (orbit) midpoint so the push to the Great Room arcs around the floor, not through it
    const cyl = (v: THREE.Vector3) => {
      const dx = v.x
      const dz = v.z
      return { r: Math.hypot(dx, dz), az: Math.atan2(dx, dz), y: v.y }
    }
    const a = cyl(planPos)
    const b = cyl(greatPos)
    let dAz = b.az - a.az
    while (dAz > Math.PI) dAz -= Math.PI * 2
    while (dAz < -Math.PI) dAz += Math.PI * 2
    const midAz = a.az + dAz * 0.5
    const midR = (a.r + b.r) / 2
    const greatMid = V(Math.sin(midAz) * midR, (a.y + b.y) / 2, Math.cos(midAz) * midR)
    const greatMidTgt = planTgt.clone().lerp(greatTgt, 0.5)

    // --- exterior stations (all relative to the selected floor height fy) ---
    const S_: Station[] = [
      // 1. Cinematic opening: distant, wide, complete tower in its surroundings
      { u: 0, pos: V(10.4, 3.5, 19.0), tgt: V(0, 3.7, 0), fov: 34, offX: offX(heroOff), offY: 0 },
      { u: 0.07, pos: V(9.7, 3.3, 17.4), tgt: V(0, 3.75, 0), fov: 34, offX: offX(heroOff * 0.95), offY: 0 },
      // 2. Forward descent in a curved flight toward the glazing line
      { u: 0.2, pos: V(6.9, fy - 0.9, 12.2), tgt: V(-0.2, fy + 0.7, 0), fov: 32, offX: offX(heroOff * 0.55), offY: 0 },
      { u: 0.34, pos: V(3.6, fy - 0.55, 7.8), tgt: V(-0.8, fy + 0.3, 1.4), fov: 30, offX: offX(heroOff * 0.1), offY: 0 },
      // 3. Architectural reveal: close lateral glide along the facade (balconies, glass, curves)
      { u: 0.46, pos: V(0.9, fy - 0.25, 5.2), tgt: V(-1.2, fy + 0.12, 1.9), fov: 30, offX: 0, offY: 0 },
      { u: 0.57, pos: V(-1.5, fy + 0.02, 4.5), tgt: V(-1.9, fy, 1.9), fov: 31, offX: 0, offY: 0 },
      // 4. Controlled turn back to the opened residence line, push to the glazing
      { u: 0.64, pos: V(-0.8, fy, 3.55), tgt: V(-0.4, fy, 1.0), fov: 36, offX: 0, offY: 0 },
      { u: 0.7, pos: world(0, INTERIOR.eyeLocalY, 2.95), tgt: world(0, 0.4, 0.2), fov: 40, offX: 0, offY: 0 },
      // 5. Interior walk-in at eye level (continuous with exterior, no cut)
      { u: 0.78, pos: world(0, 0.65, 1.55), tgt: world(0, 0.38, -1.2), fov: eyeFov, offX: 0, offY: 0 },
      // 6. Rise and tilt into the floor plan
      { u: 0.88, pos: world(0, 2.8, 5.4, AZ_PLAN * 0.5), tgt: world(0, 0.25, 0, AZ_PLAN * 0.5), fov: (eyeFov + planFov) / 2 + 2, offX: planOffX * 0.35, offY: planOffY * 0.35 },
      { u: 1, pos: planPos, tgt: planTgt, fov: planFov, offX: planOffX, offY: planOffY },
      // 7. Smooth descent from plan view into eye-level Great Room composition (post: plan hold then arc)
      { u: 1.7, pos: greatMid, tgt: greatMidTgt, fov: (planFov + eyeFov) / 2, offX: planOffX * 0.4, offY: planOffY * 0.4 },
      { u: 2, pos: greatPos, tgt: greatTgt, fov: eyeFov, offX: 0, offY: 0 },
    ]

    const n = S_.length
    this.posCurve = new THREE.CatmullRomCurve3(S_.map((s) => s.pos), false, 'centripetal')
    this.tgtCurve = new THREE.CatmullRomCurve3(S_.map((s) => s.tgt), false, 'centripetal')
    this.optCurve = new THREE.CatmullRomCurve3(S_.map((s) => V(s.fov, s.offX, s.offY)), false, 'catmullrom', 0.5)
    // Station i sits at curve parameter i/(n-1); hold at plan (u 1 -> 1.35) before the Great Room push
    const xs: number[] = []
    const ys: number[] = []
    S_.forEach((s, i) => {
      if (i === 10) {
        xs.push(1)
        ys.push(i / (n - 1))
        xs.push(1.35)
        ys.push(i / (n - 1))
      } else if (i !== 10) {
        xs.push(s.u)
        ys.push(i / (n - 1))
      }
    })
    this.mapW = monotone(xs, ys)
  }

  private lookQuat(pos: THREE.Vector3, tgt: THREE.Vector3, out: THREE.Quaternion) {
    this.tmpM.lookAt(pos, tgt, this.up)
    out.setFromRotationMatrix(this.tmpM)
  }

  sample(w: number, out: FilmPose) {
    const t = clamp01(this.mapW(w))
    this.posCurve.getPoint(t, out.position)
    this.tgtCurve.getPoint(t, out.target)
    this.optCurve.getPoint(t, this.tmpOpt)
    out.fov = this.tmpOpt.x
    out.offsetX = this.tmpOpt.y
    out.offsetY = this.tmpOpt.z

    // Banking from yaw rate: finite difference of the look direction along the path
    const dt = 0.004
    const t0 = clamp01(this.mapW(w - dt))
    this.posCurve.getPoint(t0, this.tmpA)
    this.tgtCurve.getPoint(t0, this.tmpB)
    this.lookQuat(this.tmpA, this.tmpB, this.qa)
    this.lookQuat(out.position, out.target, this.qb)
    const yaw = (q: THREE.Quaternion) => new THREE.Euler().setFromQuaternion(q, 'YXZ').y
    let dy = yaw(this.qb) - yaw(this.qa)
    while (dy > Math.PI) dy -= Math.PI * 2
    while (dy < -Math.PI) dy += Math.PI * 2
    out.roll = THREE.MathUtils.clamp(dy * 3.2, -0.045, 0.045)
  }

  /** Orientation for a pose: look-at with banking, as a quaternion (slerped by the director) */
  orientation(pose: FilmPose, out: THREE.Quaternion) {
    this.lookQuat(pose.position, pose.target, out)
    if (pose.roll !== 0) {
      this.qa.setFromAxisAngle(this.tmpA.set(0, 0, 1), pose.roll)
      out.multiply(this.qa)
    }
  }
}
