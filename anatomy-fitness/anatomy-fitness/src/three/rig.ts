import * as THREE from 'three'
import type { Muscle } from '../data/exercises'

/* Muñeco articulado: la pelvis, el torso y los objetivos de manos y pies definen cada postura;
   codos y rodillas se calculan con cinemática inversa. Unidades en metros, mira hacia +z. */
export type V3 = [number, number, number]
export interface Pose {
  hip: V3; p?: number; c?: number; tw?: number; roll?: number; yaw?: number
  /** Manos: relativas al centro de los hombros, salvo que abs sea true. Derecha; la izquierda se espeja. */
  h?: V3; lh?: V3; rh?: V3; abs?: boolean
  /** Pies (tobillos), en coordenadas del piso. */
  f?: V3; lf?: V3; rf?: V3
  ep?: V3; kp?: V3; lkp?: V3; rkp?: V3
  /** Elevación de hombros, punta de pie hacia abajo (grados) y desplazamiento final. */
  sg?: number; tip?: number
}
export const LEN = { thigh: 0.44, shin: 0.44, spine: 0.26, upper: 0.3, fore: 0.31, shoulder: 0.2, hip: 0.105 }
export interface Joints {
  hip: THREE.Vector3; mid: THREE.Vector3; chest: THREE.Vector3; head: THREE.Vector3
  front: THREE.Vector3; side: THREE.Vector3; up: THREE.Vector3; tip: number
  sh: THREE.Vector3[]; el: THREE.Vector3[]; ha: THREE.Vector3[]; hp: THREE.Vector3[]; kn: THREE.Vector3[]; an: THREE.Vector3[]
}
const v = (a: V3) => new THREE.Vector3(...a)
const rad = THREE.MathUtils.degToRad
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)

function ik(a: THREE.Vector3, target: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) {
  const dir = target.clone().sub(a)
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.005, l1 + l2 - 0.001)
  dir.normalize()
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  const perp = pole.clone().addScaledVector(dir, -pole.dot(dir))
  if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).addScaledVector(dir, -dir.z)
  perp.normalize()
  return { joint: a.clone().addScaledVector(dir, along).addScaledVector(perp, h), end: a.clone().addScaledVector(dir, d) }
}

export function solve(pose: Pose): Joints {
  const p = rad(pose.p ?? 0), pc = p + rad(pose.c ?? 0)
  const hip = v(pose.hip)
  const low = new THREE.Vector3(0, Math.cos(p), Math.sin(p)), up = new THREE.Vector3(0, Math.cos(pc), Math.sin(pc))
  const mid = hip.clone().addScaledVector(low, LEN.spine)
  const chest = mid.clone().addScaledVector(up, LEN.spine)
  const front = new THREE.Vector3(0, -Math.sin(pc), Math.cos(pc))
  const side = X.clone().applyAxisAngle(up, rad(pose.tw ?? 0))
  front.applyAxisAngle(up, rad(pose.tw ?? 0))
  const head = chest.clone().addScaledVector(up, 0.21)
  const sh = [-1, 1].map((s) => chest.clone().addScaledVector(side, s * LEN.shoulder).addScaledVector(up, -0.03 + (pose.sg ?? 0)))
  const hp = [-1, 1].map((s) => hip.clone().addScaledVector(X, s * LEN.hip))
  const mirror = (a: V3, s: number): V3 => [a[0] * s, a[1], a[2]]
  const el: THREE.Vector3[] = [], ha: THREE.Vector3[] = [], kn: THREE.Vector3[] = [], an: THREE.Vector3[] = []
  ;[-1, 1].forEach((s, i) => {
    const own = i ? pose.rh : pose.lh
    const raw = own ?? mirror(pose.h ?? [0.26, -0.6, 0.02], s)
    const target = pose.abs ? v(raw) : chest.clone().add(v(raw))
    const arm = ik(sh[i], target, LEN.upper, LEN.fore, v(mirror(pose.ep ?? [0.35, -0.3, -1], s)))
    el.push(arm.joint); ha.push(arm.end)
    const foot = (i ? pose.rf : pose.lf) ?? mirror(pose.f ?? [0.14, 0.07, 0], s)
    const knee = (i ? pose.rkp : pose.lkp) ?? mirror(pose.kp ?? [0.08, 0, 1], s)
    const leg = ik(hp[i], v(foot), LEN.thigh, LEN.shin, v(knee))
    kn.push(leg.joint); an.push(leg.end)
  })
  const J: Joints = { hip, mid, chest, head, front, side, up, sh, el, ha, hp, kn, an, tip: pose.tip ?? 0 }
  if (pose.roll || pose.yaw) {
    const q = new THREE.Quaternion().setFromAxisAngle(Y, rad(pose.yaw ?? 0)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, rad(pose.roll ?? 0)))
    ;[hip, mid, chest, head, ...sh, ...el, ...ha, ...hp, ...kn, ...an].forEach((x) => x.applyQuaternion(q))
    ;[front, side, up].forEach((x) => x.applyQuaternion(q))
  }
  return J
}

export function mat(color: number, rough = 0.55, metal = 0.05) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }) }
const BODY = 0xb9bcc6, RED = 0xe31b24, SHORT = 0x2a2b33

/** Cilindro que se estira entre dos puntos. */
export function bone(r1: number, r2: number, m: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, 1, 16), m)
  mesh.castShadow = true
  return mesh
}
const tmp = new THREE.Vector3()
export function span(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  tmp.copy(b).sub(a)
  const len = tmp.length()
  mesh.position.copy(a).addScaledVector(tmp, 0.5)
  mesh.scale.y = Math.max(len, 0.001)
  if (len > 0) mesh.quaternion.setFromUnitVectors(Y, tmp.divideScalar(len))
}
export function ball(r: number, m: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m)
  mesh.castShadow = true
  return mesh
}

export function createBody(scene: THREE.Object3D, active: Muscle[]) {
  const on = (...m: Muscle[]) => m.some((x) => active.includes(x))
  const skin = mat(BODY), red = mat(RED, 0.45), short = mat(SHORT, 0.7)
  red.emissive = new THREE.Color(0x4a0306)
  const pick = (hot: boolean, base = skin) => (hot ? red : base)
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); return o }

  const pelvis = add(bone(0.115, 0.1, short)), belly = add(bone(0.1, 0.13, pick(on('Core')))), thorax = add(bone(0.12, 0.155, skin))
  const neck = add(bone(0.045, 0.045, skin)), head = add(ball(0.105, skin)), nose = add(ball(0.025, skin))
  const top = add(ball(0.15, skin))
  const pecs = [0, 1].map(() => add(ball(0.085, pick(on('Pecho')))))
  const lats = [0, 1].map(() => add(ball(0.09, pick(on('Espalda')))))
  const glutes = [0, 1].map(() => add(ball(0.095, pick(on('Glúteos'), short))))
  const limbs = [0, 1].map(() => ({
    shoulder: add(ball(0.072, pick(on('Hombros')))),
    upper: add(bone(0.055, 0.043, skin)), bi: add(ball(0.056, pick(on('Bíceps')))), tri: add(ball(0.056, pick(on('Tríceps')))),
    elbow: add(ball(0.043, skin)), fore: add(bone(0.043, 0.032, skin)), hand: add(ball(0.045, skin)),
    thigh: add(bone(0.082, 0.056, skin)), quad: add(ball(0.078, pick(on('Cuádriceps')))), ham: add(ball(0.078, pick(on('Isquios')))),
    knee: add(ball(0.056, skin)), shin: add(bone(0.055, 0.036, skin)), calf: add(ball(0.056, pick(on('Gemelos')))),
    foot: add(bone(0.048, 0.04, short)), hipBall: add(ball(0.09, short)),
  }))
  const basis = new THREE.Matrix4(), q = new THREE.Quaternion()
  /** Aplasta un torso de cilindro: más ancho que profundo. */
  const trunk = (mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, J: Joints, wide: number, deep: number) => {
    const y = b.clone().sub(a); const len = y.length(); y.normalize()
    const z = J.front.clone().addScaledVector(y, -J.front.dot(y)).normalize()
    const x = y.clone().cross(z)
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z))
    mesh.position.copy(a).add(b).multiplyScalar(0.5)
    mesh.scale.set(wide, len, deep)
  }
  const oval = (mesh: THREE.Mesh, at: THREE.Vector3, J: Joints, s: V3) => {
    mesh.position.copy(at)
    const z = J.front.clone().addScaledVector(J.up, -J.front.dot(J.up)).normalize()
    mesh.quaternion.copy(q.setFromRotationMatrix(basis.makeBasis(J.up.clone().cross(z), J.up, z)))
    mesh.scale.set(...s)
  }
  const muscle = (mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, t: number, dir: THREE.Vector3, off: number, long: number) => {
    const axis = b.clone().sub(a).normalize()
    const side = dir.clone().addScaledVector(axis, -dir.dot(axis)).normalize()
    mesh.position.copy(a).lerp(b, t).addScaledVector(side, off)
    mesh.quaternion.setFromUnitVectors(Y, axis)
    mesh.scale.set(0.85, long, 0.85)
  }
  return (J: Joints) => {
    const waist = J.hip.clone().lerp(J.mid, 0.35)
    trunk(pelvis, J.hip.clone().addScaledVector(J.up, -0.03), waist, J, 1.3, 0.92)
    trunk(belly, waist, J.mid.clone().lerp(J.chest, 0.15), J, 1.12, 0.78)
    trunk(thorax, J.mid, J.chest, J, 1.28, 0.76)
    oval(top, J.chest.clone().addScaledVector(J.up, -0.045), J, [1.32, 0.55, 0.77])
    span(neck, J.chest, J.head); head.position.copy(J.head)
    nose.position.copy(J.head).addScaledVector(J.front, 0.104)
    ;[-1, 1].forEach((s, i) => {
      const l = limbs[i], c = J.chest.clone().addScaledVector(J.side, s * 0.08).addScaledVector(J.up, -0.1)
      oval(pecs[i], c.clone().addScaledVector(J.front, 0.068), J, [1, 0.75, 0.55])
      oval(lats[i], c.clone().addScaledVector(J.front, -0.062).addScaledVector(J.up, -0.04), J, [0.9, 1.3, 0.5])
      oval(glutes[i], J.hip.clone().addScaledVector(J.side, s * 0.075).addScaledVector(J.front, -0.06), J, [1, 1, 0.75])
      l.shoulder.position.copy(J.sh[i]); l.elbow.position.copy(J.el[i]); l.hand.position.copy(J.ha[i]); l.knee.position.copy(J.kn[i]); l.hipBall.position.copy(J.hp[i])
      span(l.upper, J.sh[i], J.el[i]); span(l.fore, J.el[i], J.ha[i]); span(l.thigh, J.hp[i], J.kn[i]); span(l.shin, J.kn[i], J.an[i])
      const armFront = J.front.clone().addScaledVector(J.up, 0.001)
      const upperAxis = J.el[i].clone().sub(J.sh[i]).normalize()
      const fold = J.ha[i].clone().sub(J.el[i]); fold.addScaledVector(upperAxis, -fold.dot(upperAxis))
      const biDir = fold.length() > 0.08 ? fold : armFront
      muscle(l.bi, J.sh[i], J.el[i], 0.55, biDir, 0.012, 1.7)
      muscle(l.tri, J.sh[i], J.el[i], 0.45, biDir.clone().negate(), 0.014, 1.7)
      const thighAxis = J.kn[i].clone().sub(J.hp[i]).normalize()
      const shinDir = J.an[i].clone().sub(J.kn[i]); shinDir.addScaledVector(thighAxis, -shinDir.dot(thighAxis))
      const quadDir = shinDir.length() > 0.08 ? shinDir.negate() : J.front
      muscle(l.quad, J.hp[i], J.kn[i], 0.5, quadDir, 0.02, 2.3)
      muscle(l.ham, J.hp[i], J.kn[i], 0.52, quadDir.clone().negate(), 0.022, 2.1)
      const shinAxis = J.an[i].clone().sub(J.kn[i]).normalize()
      // El pie apunta hacia adelante del cuerpo; si la canilla está acostada, sigue la punta hacia abajo.
      let toe = Math.abs(shinAxis.y) > 0.55 ? Z.clone() : new THREE.Vector3(0, -1, 0)
      toe.addScaledVector(shinAxis, -toe.dot(shinAxis)).normalize()
      if (J.tip) toe.applyAxisAngle(X, rad(J.tip))
      span(l.foot, J.an[i].clone().addScaledVector(toe, -0.04), J.an[i].clone().addScaledVector(toe, 0.15))
      muscle(l.calf, J.kn[i], J.an[i], 0.3, toe.clone().negate(), 0.022, 1.8)
    })
  }
}
