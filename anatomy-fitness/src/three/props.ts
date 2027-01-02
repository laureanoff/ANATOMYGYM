import * as THREE from 'three'
import { ball, bone, mat, span, type Joints, type V3 } from './rig'

/* Equipamiento: cada fábrica agrega sus piezas y devuelve una función que las acomoda en cada cuadro. */
export type Prop = (g: THREE.Object3D) => (J: Joints, t: number) => void
type At = (J: Joints, t: number) => THREE.Vector3
const METAL = () => mat(0x8b8f99, 0.3, 0.8), DARK = () => mat(0x1c1d22, 0.6, 0.4), PAD = () => mat(0x24252c, 0.8), IRON = () => mat(0x32343c, 0.4, 0.7), ACCENT = () => mat(0xc0121a, 0.5, 0.2)
const V = (a: V3) => new THREE.Vector3(...a)
const add = <T extends THREE.Object3D>(g: THREE.Object3D, o: T) => { g.add(o); return o }
export const hands: At = (J) => J.ha[0].clone().add(J.ha[1]).multiplyScalar(0.5)
export const feet: At = (J) => J.an[0].clone().add(J.an[1]).multiplyScalar(0.5)

function rod(g: THREE.Object3D, a: V3, b: V3, r = 0.022, m: THREE.Material = DARK()) { const o = add(g, bone(r, r, m)); span(o, V(a), V(b)); return o }
function box(g: THREE.Object3D, size: V3, at: V3, m: THREE.Material = PAD(), rx = 0) {
  const o = add(g, new THREE.Mesh(new THREE.BoxGeometry(...size), m)); o.position.set(...at); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; return o
}
function disc(r: number, w: number, m: THREE.Material) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28), m); o.castShadow = true; return o }

/** Barra olímpica con discos, centrada en un punto (por defecto, entre las manos). */
export const barbell = (at: At = hands, plate = 0.17, half = 0.72): Prop => (g) => {
  const grp = add(g, new THREE.Group())
  const shaft = add(grp, disc(0.016, half * 2, METAL())); shaft.rotation.z = Math.PI / 2
  for (const s of [-1, 1]) {
    const p = add(grp, disc(plate, 0.05, IRON())); p.rotation.z = Math.PI / 2; p.position.x = s * (half - 0.09)
    const c = add(grp, disc(plate * 0.35, 0.062, ACCENT())); c.rotation.z = Math.PI / 2; c.position.x = p.position.x
  }
  return (J, t) => grp.position.copy(at(J, t))
}
export const dumbbells = (axis: 'x' | 'y' | 'z' = 'x', which: number[] = [0, 1]): Prop => (g) => {
  const make = () => {
    const d = add(g, new THREE.Group())
    add(d, disc(0.014, 0.2, METAL()))
    for (const s of [-1, 1]) add(d, disc(0.058, 0.055, IRON())).position.y = s * 0.085
    if (axis === 'x') d.rotation.z = Math.PI / 2
    if (axis === 'z') d.rotation.x = Math.PI / 2
    return d
  }
  const list = which.map(make)
  return (J) => which.forEach((h, i) => list[i].position.copy(J.ha[h]))
}
export const kettlebell = (at: At = hands, drop = 0.09): Prop => (g) => {
  const k = add(g, new THREE.Group())
  add(k, ball(0.1, IRON())).position.y = -drop
  const ring = add(k, new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 24), IRON())); ring.position.y = -drop + 0.1
  return (J, t) => k.position.copy(at(J, t))
}
export const sphere = (r: number, color: number, at: At): Prop => (g) => { const b = add(g, ball(r, mat(color, 0.6))); return (J, t) => b.position.copy(at(J, t)) }
export const plateProp = (at: At = hands): Prop => (g) => { const d = add(g, disc(0.14, 0.05, IRON())); d.rotation.x = Math.PI / 2; return (J, t) => d.position.copy(at(J, t)) }

/** Cables desde un punto fijo hasta las manos (o los pies). */
export const cable = (anchor: V3, to: At[] = [hands], post = true): Prop => (g) => {
  const lines = to.map(() => add(g, bone(0.006, 0.006, METAL())))
  add(g, ball(0.035, ACCENT())).position.set(...anchor)
  if (post) { rod(g, [anchor[0], 0, anchor[2]], [anchor[0], anchor[1] + 0.05, anchor[2]], 0.035); box(g, [0.4, 0.04, 0.4], [anchor[0], 0.02, anchor[2]], DARK()) }
  return (J, t) => to.forEach((f, i) => span(lines[i], V(anchor), f(J, t)))
}
export const handle = (half = 0.25, at: At = hands): Prop => (g) => {
  const h = add(g, disc(0.016, half * 2, METAL())); h.rotation.z = Math.PI / 2
  return (J, t) => h.position.copy(at(J, t))
}
export const rope: Prop = (g) => {
  const a = add(g, bone(0.014, 0.014, ACCENT())), b = add(g, bone(0.014, 0.014, ACCENT()))
  return (J) => { const m = hands(J, 0).add(new THREE.Vector3(0, 0.08, 0.03)); span(a, m, J.ha[0]); span(b, m, J.ha[1]) }
}
export const band = (ends: [At, At][]): Prop => (g) => {
  const lines = ends.map(() => add(g, bone(0.012, 0.012, ACCENT())))
  return (J, t) => ends.forEach(([a, b], i) => span(lines[i], a(J, t), b(J, t)))
}
export const H = (i: number): At => (J) => J.ha[i]
export const F = (i: number): At => (J) => J.an[i]
export const K = (i: number): At => (J) => J.kn[i]
export const fixed = (p: V3): At => () => V(p)

/** Banco o respaldo que acompaña el torso (se calcula con la primera postura). */
export const backpad = (side: 'back' | 'chest' = 'back', legs = true): Prop => (g) => {
  const pad = add(g, new THREE.Mesh(new THREE.BoxGeometry(0.3, 1, 0.08), PAD())); pad.castShadow = pad.receiveShadow = true
  let done = false
  return (J) => {
    if (done) return; done = true
    const dir = side === 'back' ? -1 : 1
    const a = J.hip.clone().addScaledVector(J.front, dir * 0.17).addScaledVector(J.up, -0.06), b = J.head.clone().addScaledVector(J.front, dir * 0.17).addScaledVector(J.up, 0.08)
    if (side === 'chest') b.copy(J.chest).addScaledVector(J.front, 0.17)
    span(pad, a, b)
    if (legs) for (const t of [0.12, 0.85]) { const m = a.clone().lerp(b, t); rod(g, [0, 0, m.z], [0, Math.max(0.02, m.y - 0.03), m.z], 0.03) }
  }
}
export const seat = (y: number, z = 0, depth = 0.36): Prop => (g) => { box(g, [0.34, 0.07, depth], [0, y, z]); rod(g, [0, 0, z], [0, y, z], 0.035); box(g, [0.45, 0.04, 0.5], [0, 0.02, z], DARK()); return () => {} }
export const bench = (x: number, z: number, y = 0.48, len = 1.1, wide = 0.3): Prop => (g) => {
  box(g, [wide, 0.08, len], [x, y - 0.04, z])
  for (const s of [-1, 1]) rod(g, [x, 0, z + s * len * 0.4], [x, y - 0.06, z + s * len * 0.4], 0.03)
  return () => {}
}
export const block = (size: V3, at: V3): Prop => (g) => { box(g, size, at, DARK()); box(g, [size[0], 0.012, size[2]], [at[0], at[1] + size[1] / 2, at[2]], ACCENT()); return () => {} }
export const pullbar = (y: number, z = 0): Prop => (g) => { rod(g, [-0.75, y, z], [0.75, y, z], 0.022, METAL()); for (const s of [-1, 1]) rod(g, [s * 0.75, 0, z], [s * 0.75, y + 0.04, z], 0.03); return () => {} }
export const lowbar = (y: number, z: number): Prop => pullbar(y, z)
export const dipbars = (y: number): Prop => (g) => { for (const s of [-1, 1]) { rod(g, [s * 0.29, y, -0.35], [s * 0.29, y, 0.3], 0.022, METAL()); for (const z of [-0.35, 0.3]) rod(g, [s * 0.29, 0, z], [s * 0.29, y, z], 0.028) } return () => {} }
export const rails = (x: number, z: number, y = 2): Prop => (g) => { for (const s of [-1, 1]) rod(g, [s * x, 0, z], [s * x, y, z], 0.02, METAL()); rod(g, [-x, y, z], [x, y, z], 0.03); return () => {} }
export const wall = (z: number, h = 1.9): Prop => (g) => { box(g, [1.4, h, 0.06], [0, h / 2, z], mat(0x2a2c35, 0.95)); return () => {} }
/** Almohadilla redonda que sigue a un punto del cuerpo. */
export const roller = (at: At, r = 0.06, w = 0.42): Prop => (g) => { const o = add(g, disc(r, w, ACCENT())); o.rotation.z = Math.PI / 2; return (J, t) => o.position.copy(at(J, t)) }
export const platform = (tilt: number): Prop => (g) => {
  const p = box(g, [0.55, 0.06, 0.42], [0, 0, 0], IRON(), tilt)
  const n = new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt))
  return (J) => p.position.copy(feet(J, 0)).addScaledVector(n, 0.09)
}
export const straps = (anchor: V3): Prop => (g) => {
  const a = add(g, bone(0.012, 0.012, ACCENT())), b = add(g, bone(0.012, 0.012, ACCENT()))
  rod(g, [-0.5, anchor[1], anchor[2]], [0.5, anchor[1], anchor[2]], 0.025)
  return (J) => { span(a, V(anchor), J.ha[0]); span(b, V(anchor), J.ha[1]) }
}
export const treadmill: Prop = (g) => {
  box(g, [0.62, 0.06, 1.7], [0, -0.035, 0], DARK())
  for (const s of [-1, 1]) { rod(g, [s * 0.4, 0, 0.75], [s * 0.4, 1.05, 0.7], 0.025); rod(g, [s * 0.4, 1.05, 0.7], [s * 0.4, 1.05, 0.25], 0.02, METAL()) }
  box(g, [0.6, 0.16, 0.08], [0, 1.15, 0.74], PAD(), -0.4)
  return () => {}
}
export const bike = (pedal: (t: number, s: number) => V3): Prop => (g) => {
  const wheel = add(g, disc(0.26, 0.07, IRON())); wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.34, 0.42)
  rod(g, [0, 0.4, 0.15], [0, 0.82, -0.24], 0.035); box(g, [0.18, 0.06, 0.28], [0, 0.84, -0.26])
  rod(g, [0, 0.4, 0.15], [0, 1.0, 0.5], 0.035); rod(g, [-0.24, 1.0, 0.5], [0.24, 1.0, 0.5], 0.018, METAL())
  rod(g, [0, 0.03, -0.35], [0, 0.4, 0.15], 0.03); box(g, [0.5, 0.05, 0.1], [0, 0.025, -0.35], DARK()); box(g, [0.5, 0.05, 0.1], [0, 0.025, 0.6], DARK())
  const cranks = [0, 1].map(() => add(g, bone(0.014, 0.014, METAL())))
  return (_J, t) => cranks.forEach((c, i) => { const p = pedal(t, i); span(c, new THREE.Vector3(i ? 0.08 : -0.08, 0.4, 0.15), V([p[0], p[1] - 0.06, p[2]])) })
}
export const custom = (fn: Prop) => fn
