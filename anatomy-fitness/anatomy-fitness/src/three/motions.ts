import * as P from './props'
import type { Pose, V3 } from './rig'

/* Cada movimiento es una función del tiempo (0 a 1) que devuelve la postura, más su equipamiento.
   `view` es el ángulo de cámara inicial en grados (0 = de frente, 90 = de perfil). */
export interface Motion { dur: number; pose: (t: number) => Pose; props?: P.Prop[]; view?: number; labels?: [string, string] }

const VEC = ['hip', 'h', 'lh', 'rh', 'f', 'lf', 'rf', 'ep', 'kp', 'lkp', 'rkp'] as const
const NUM = ['p', 'c', 'tw', 'roll', 'yaw', 'sg', 'tip'] as const
const STAND: Pose = { hip: [0, 0.93, 0], h: [0.26, -0.6, 0.02], f: [0.14, 0.07, 0] }
const mirrored = (v: V3, s: number): V3 => [v[0] * s, v[1], v[2]]
/** Completa manos y pies izquierdo/derecho para poder interpolar posturas asimétricas. */
function full(p: Pose): Pose {
  const h = p.h ?? STAND.h!, f = p.f ?? STAND.f!, ep = p.ep ?? [0.35, -0.3, -1], kp = p.kp ?? [0.08, 0, 1]
  return { ...p, h, f, ep, kp, lh: p.lh ?? mirrored(h, -1), rh: p.rh ?? h, lf: p.lf ?? mirrored(f, -1), rf: p.rf ?? f, lkp: p.lkp ?? mirrored(kp, -1), rkp: p.rkp ?? kp }
}
function mix(a: Pose, b: Pose, k: number): Pose {
  const out: any = { abs: a.abs }
  for (const key of VEC) { const x = a[key], y = b[key]; if (x && y) out[key] = x.map((n, i) => n + (y[i] - n) * k) }
  for (const key of NUM) out[key] = (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * k
  return out
}
const ease = (k: number) => k * k * (3 - 2 * k)
/** Ida y vuelta entre dos posturas con una pausa en cada extremo. */
function reps(a: Pose, b: Pose, dur = 3.2) {
  const A = full(a), B = full(b)
  const pose = (t: number) => {
    const k = t < 0.08 ? 0 : t < 0.46 ? ease((t - 0.08) / 0.38) : t < 0.56 ? 1 : t < 0.96 ? 1 - ease((t - 0.56) / 0.4) : 0
    return mix(A, B, k)
  }
  return { dur, pose }
}
/** Secuencia de varias posturas en bucle. */
function seq(frames: Pose[], dur: number) {
  const F = frames.map(full)
  return { dur, pose: (t: number) => { const x = t * F.length, i = Math.floor(x) % F.length; return mix(F[i], F[(i + 1) % F.length], ease(Math.min(1, (x - Math.floor(x)) * 1.25))) } }
}
const m = (base: { dur: number; pose: (t: number) => Pose }, o: Partial<Motion> = {}): Motion => ({ ...base, view: 65, ...o })
const S = (o: Partial<Pose>): Pose => ({ ...STAND, ...o })
const sin = (x: number) => Math.sin(x * Math.PI * 2), cos = (x: number) => Math.cos(x * Math.PI * 2)
const D2R = Math.PI / 180

/* ---------- Posturas base ---------- */
const HINGE_BAR: V3 = [0.24, -0.57, 0.03]
/** Acostado boca arriba sobre banco; `p` inclina el torso. */
const LIE = (o: Partial<Pose>): Pose => ({ hip: [0, 0.6, 0.1], p: -90, f: [0.3, 0.07, 0.55], kp: [0.5, 1, 0.3], ep: [1, -0.6, 0.2], ...o })
/** Sentado: cadera a la altura del asiento y pies adelante. */
const SIT = (o: Partial<Pose>): Pose => ({ hip: [0, 0.55, 0], f: [0.16, 0.07, 0.42], kp: [0.15, 1, 0.5], ...o })
/** Cuerpo en línea apoyado en pies y manos (boca abajo), según la altura de los hombros. */
function prone(shoulder: number, o: Partial<Pose> = {}, ankle = -0.9): Pose {
  const a = Math.asin(Math.min(0.9, (shoulder - 0.1) / 1.4))
  return { hip: [0, 0.1 + 0.88 * Math.sin(a), ankle + 0.88 * Math.cos(a)], p: 90 - a / D2R, abs: true, f: [0.12, 0.1, ankle], kp: [0, -1, 0.3], h: [0.3, 0.04, ankle + 1.32], ep: [1, 0, -0.8], ...o }
}
/** Cuerpo en línea boca arriba, colgado de una barra o TRX. */
function hang(shoulder: number, o: Partial<Pose> = {}): Pose {
  const a = Math.asin((shoulder - 0.08) / 1.4)
  return { hip: [0, 0.08 + 0.88 * Math.sin(a), 0.8 - 0.88 * Math.cos(a)], p: -(90 - a / D2R), abs: true, f: [0.12, 0.08, 0.8], kp: [0, 1, 0], h: [0.3, 1.02, -0.45], ep: [1, -0.3, 0.3], ...o }
}
const QUAD = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 0.52, -0.3], p: 88, abs: true, h: [0.2, 0.05, 0.23], f: [0.12, 0.08, -0.72], kp: [0, -1, 0.3], ep: [0.4, 0, -1], ...o })
const SUPINE = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 0.13, 0.05], p: -90, f: [0.14, 0.07, 0.55], kp: [0.1, 1, 0], h: [0.28, -0.05, 0.5], ep: [1, 0, 0], ...o })
/** Rodillas en el piso, cuerpo erguido. */
const KNEEL = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 0.52, 0], f: [0.13, 0.08, -0.44], kp: [0, -0.6, 1], ...o })
const HANGING = (y: number, o: Partial<Pose> = {}): Pose => ({ hip: [0, y, 0], abs: true, h: [0.36, 2.25, 0], f: [0.1, y - 0.68, -0.34], kp: [0, -0.2, 1], ep: [1, -0.4, -0.1], ...o })

const squat = (top: Partial<Pose>, low: Partial<Pose>, props: P.Prop[] = [], view = 65) => m(reps(S(top), S({ hip: [0, 0.52, -0.22], p: 35, ...low })), { props, view })
const SQ_BACK: Partial<Pose> = { h: [0.4, -0.01, -0.09], ep: [0.3, -1, -0.5] }
const SQ_FRONT: Partial<Pose> = { h: [0.21, -0.01, 0.15], ep: [0.4, -0.1, 1] }
const GOBLET: Partial<Pose> = { h: [0.07, -0.17, 0.23], ep: [0.6, -1, 0.1] }

const press = (a: Partial<Pose>, b: Partial<Pose>, props: P.Prop[], view = 60) => m(reps(LIE(a), LIE(b)), { props: [P.backpad(), ...props], view })
const curl = (props: P.Prop[], view = 60, grip: Partial<Pose> = {}) => m(reps(S({ h: [0.27, -0.6, 0.08], ep: [0.05, -0.6, -1], ...grip }), S({ h: [0.24, -0.1, 0.2], ep: [0.05, -0.6, -1], ...grip })), { props, view })
const pushdown = (props: P.Prop[], x = 0.14, extra: Partial<Pose> = {}) => m(reps(S({ p: 10, h: [x, -0.2, 0.26], ep: [0.15, -0.3, -1], ...extra }), S({ p: 10, h: [x, -0.57, 0.14], ep: [0.15, -0.3, -1], ...extra }), 2.8), { props, view: 70 })
const ohp = (props: P.Prop[], extra: Partial<Pose> = {}) => m(reps(S({ h: [0.3, 0.05, 0.13], ep: [1, -0.8, 0.5], ...extra }), S({ h: [0.22, 0.55, 0.03], ep: [1, -0.4, 0.3], ...extra })), { props, view: 30 })
const raise = (up: V3, props: P.Prop[], view = 20, extra: Partial<Pose> = {}) => m(reps(S({ h: [0.27, -0.58, 0.04], ep: [0.4, 0.2, -1], ...extra }), S({ h: up, ep: [0.4, 0.2, -1], ...extra })), { props, view })
const pulldown = (x: number, props: P.Prop[] = []) => m(reps(SIT({ p: -6, abs: true, h: [x, 1.6, 0.06], ep: [1, -0.6, -0.1] }), SIT({ p: -16, abs: true, h: [x - 0.02, 1.08, 0.1], ep: [1, -0.8, -0.2] })), { props: [P.seat(0.44), P.roller(P.K(0), 0.001), P.cable([0, 2.35, 0.25]), P.handle(x + 0.1), ...props], view: 40 })
const bentRow = (a: V3, b: V3, props: P.Prop[], view = 75, dur = 3) => {
  const base: Partial<Pose> = { hip: [0, 0.8, -0.27], p: 65, ep: [0.35, 0.6, -1] }
  return m(reps(S({ ...base, h: a }), S({ ...base, h: b }), dur), { props, view })
}
const cardio = (dur: number, pose: (t: number) => Pose, props: P.Prop[] = [], view = 70): Motion => ({ dur, pose, props, view })
const walk = (amp: number, lift: number, lean: number, dur: number, props: P.Prop[] = [], arms: 'swing' | 'carry' | 'high' = 'swing'): Motion => cardio(dur, (t) => {
  const leg = (ph: number): V3 => [0, 0.07 + lift * Math.max(0, cos(ph)), amp * sin(ph)]
  const l = leg(t), r = leg(t + 0.5)
  const arm = (ph: number, s: number): V3 => (arms === 'carry' ? [0.3 * s, -0.59, 0.02] : [0.25 * s, -0.42 + 0.14 * Math.max(0, sin(ph)), 0.06 + 0.26 * sin(ph)])
  return { hip: [0, 0.9 + 0.025 * cos(t * 2), 0], p: lean, lf: [-0.11, l[1], l[2]], rf: [0.11, r[1], r[2]], lh: arm(t + 0.5, -1), rh: arm(t, 1), ep: [0.2, -0.2, -1], kp: [0.05, 0, 1] }
}, props)

const pedals = (t: number, i: number): V3 => [i ? 0.14 : -0.14, 0.46 + 0.17 * cos(t + i * 0.5), 0.15 + 0.17 * sin(t + i * 0.5)]
const cycling = (p: number, dur: number): Motion => cardio(dur, (t) => ({ hip: [0, 0.93, -0.22], p, abs: true, h: [0.2, 1.02, 0.5], lf: pedals(t, 0), rf: pedals(t, 1), kp: [0.05, 0.3, 1], ep: [0.4, -1, -0.2] }), [P.bike(pedals)])
const pushup = (knees = false, narrow = false): Motion => {
  const x = narrow ? 0.08 : 0.32, ep: V3 = narrow ? [0.5, 0.2, -1] : [1, 0, -0.8]
  if (!knees) return m(reps(prone(0.62, { h: [x, 0.04, 0.42], ep }), prone(0.25, { h: [x, 0.04, 0.42], ep })), { view: 70 })
  const k = (a: number): Pose => ({ hip: [0, 0.08 + 0.44 * Math.sin(a), -0.45 + 0.44 * Math.cos(a)], p: 90 - a / D2R, abs: true, f: [0.12, 0.45, -0.72], kp: [0, -1, 0.4], h: [0.32, 0.04, 0.43], ep })
  return m(reps(k(36 * D2R), k(10 * D2R)), { view: 70 })
}
const plank = (y: number) => prone(y, { h: [0.2, 0.05, 0.72], ep: [0.2, -1, -0.3] })
const legExt = (a: number): Pose => ({ hip: [0, 0.62, -0.1], p: -10, abs: true, h: [0.28, 0.6, -0.05], f: [0.12, 0.62 - 0.44 * Math.cos(a), 0.34 + 0.44 * Math.sin(a)], kp: [0, 1, 1], ep: [1, 0, -0.5] })
const lyingCurl = (a: number): Pose => ({ hip: [0, 0.64, 0], p: 90, abs: true, h: [0.22, 0.42, 0.72], f: [0.12, 0.64 + 0.44 * Math.sin(a), -0.44 - 0.44 * Math.cos(a)], kp: [0, -1, 0.1], ep: [1, 0, 0] })
const standingCurl = (a: number): Pose => ({ hip: [0, 0.93, 0], p: 15, h: [0.22, -0.28, 0.42], lf: [-0.14, 0.07, 0], rf: [0.12, 0.49 - 0.44 * Math.cos(a), -0.02 - 0.44 * Math.sin(a)], rkp: [0, -0.3, 1] })
const nordic = (a: number): Pose => ({ hip: [0, 0.08 + 0.44 * Math.cos(a), 0.44 * Math.sin(a)], p: a / D2R, h: [0.2, -0.25, 0.3], f: [0.12, 0.08, -0.44], kp: [0, -0.5, 1], ep: [1, -0.5, -0.3] })
const thrust = (p: number): Pose => { const c: V3 = [0, 0.52, -0.35]; const hip: V3 = [0, c[1] - 0.52 * Math.cos(p * D2R), c[2] - 0.52 * Math.sin(p * D2R)]; return { hip, p, abs: true, h: [0.34, hip[1] + 0.13, hip[2]], f: [0.18, 0.07, 0.6], kp: [0.15, 1, 0.3], ep: [1, 0, -0.3] } }
const bridge = (y: number, one = false): Pose => SUPINE({ hip: [0, y, 0.05], p: -90 - Math.asin((y - 0.12) / 0.52) / D2R, f: [0.14, 0.07, 0.48], ...(one ? { rf: [0.12, y + 0.55, 0.65] as V3 } : {}), h: [0.3, -0.05, 0.45] })
const wheel = (a: number, p: number, z: number): Pose => ({ hip: [0, 0.08 + 0.44 * Math.cos(a), 0.44 * Math.sin(a)], p, abs: true, h: [0.14, 0.11, z], f: [0.12, 0.08, -0.44], kp: [0, -1, 0.4], ep: [0.6, 0.6, -0.4] })

export const MOTIONS: Record<string, Motion> = {
  /* ---------- Piernas ---------- */
  squatBar: squat(SQ_BACK, SQ_BACK, [P.barbell()]),
  squatFront: squat(SQ_FRONT, { ...SQ_FRONT, p: 18, hip: [0, 0.5, -0.17] }, [P.barbell()]),
  squatGoblet: squat(GOBLET, { ...GOBLET, p: 22 }, [P.kettlebell()]),
  squatBody: squat({ h: [0.24, -0.55, 0.08] }, { h: [0.18, -0.12, 0.55] }),
  squatSmith: squat({ ...SQ_BACK, f: [0.16, 0.07, 0.12] }, { ...SQ_BACK, f: [0.16, 0.07, 0.12], hip: [0, 0.52, -0.16], p: 24 }, [P.barbell(), P.rails(0.68, -0.08)]),
  squatHack: m(reps(S({ hip: [0, 0.9, -0.05], p: -22, f: [0.16, 0.16, 0.34], h: [0.3, 0.06, 0.1], ep: [1, -1, 0] }), S({ hip: [0, 0.56, -0.2], p: -22, f: [0.16, 0.16, 0.34], h: [0.3, 0.06, 0.1], ep: [1, -1, 0] })), { props: [P.block([0.6, 0.06, 0.5], [0, 0.06, 0.38]), P.rails(0.4, -0.55, 1.6), P.roller((J) => J.chest.clone().addScaledVector(J.front, -0.18).addScaledVector(J.up, -0.2), 0.08, 0.34)], view: 80 }),
  squatSumo: squat({ f: [0.38, 0.07, 0], h: [0.04, -0.6, 0.06], kp: [0.6, 0, 1] }, { f: [0.38, 0.07, 0], h: [0.04, -0.57, 0.12], hip: [0, 0.55, -0.1], p: 28, kp: [1, 0, 0.7] }, [P.dumbbells('y', [1])], 20),
  wallSit: m(reps(S({ hip: [0, 0.53, -0.02], f: [0.14, 0.07, 0.43], h: [0.25, -0.5, 0.12] }), S({ hip: [0, 0.515, -0.02], f: [0.14, 0.07, 0.43], h: [0.25, -0.5, 0.12] }), 4), { props: [P.wall(-0.18)], view: 75 }),
  legPress: m(reps({ hip: [0, 0.42, -0.3], p: -48, abs: true, h: [0.3, 0.38, -0.25], f: [0.17, 0.9, 0.38], kp: [0.25, 1, -0.6], ep: [1, 0, -0.6] }, { hip: [0, 0.42, -0.3], p: -48, abs: true, h: [0.3, 0.38, -0.25], f: [0.17, 0.72, 0.18], kp: [0.25, 1, -0.6], ep: [1, 0, -0.6] }), { props: [P.backpad(), P.platform(-0.9)], view: 80 }),
  calfPress: m(reps({ hip: [0, 0.42, -0.3], p: -48, abs: true, h: [0.3, 0.38, -0.25], f: [0.15, 0.9, 0.38], kp: [0.25, 1, -0.6], tip: -18 }, { hip: [0, 0.42, -0.3], p: -48, abs: true, h: [0.3, 0.38, -0.25], f: [0.15, 0.93, 0.42], kp: [0.25, 1, -0.6], tip: 28 }, 2.4), { props: [P.backpad(), P.platform(-0.9)], view: 85 }),
  legExt: m(reps(legExt(0.05), legExt(1.45)), { props: [P.seat(0.52, -0.02, 0.5), P.backpad('back', false), P.roller((J) => P.feet(J, 0).add(J.front.clone().set(0, 0.02, 0.08)))], view: 80 }),
  legCurlSeated: m(reps(legExt(1.4), legExt(-0.35)), { props: [P.seat(0.52, -0.02, 0.5), P.backpad('back', false), P.roller((J) => P.feet(J, 0).add(J.front.clone().set(0, -0.08, -0.03)))], view: 80 }),
  legCurlLying: m(reps(lyingCurl(0.03), lyingCurl(1.9)), { props: [P.bench(0, 0.22, 0.52, 0.95), P.roller((J) => P.feet(J, 0).add(J.up.clone().set(0, 0.08, 0)))], view: 85 }),
  legCurlStanding: m(reps(standingCurl(0.05), standingCurl(1.95)), { props: [P.block([0.5, 0.9, 0.08], [0, 0.45, 0.48])], view: 85 }),
  nordic: m(reps(nordic(0.03), nordic(1.05), 5), { props: [P.roller((J) => P.feet(J, 0).add(J.up.clone().set(0, 0.07, 0)))], view: 85 }),
  fitballCurl: m(reps({ ...bridge(0.3), f: [0.12, 0.5, 0.88], kp: [0.05, 1, 0] }, { ...bridge(0.46), f: [0.12, 0.5, 0.48], kp: [0.05, 1, 0] }, 3.6), { props: [P.sphere(0.22, 0x8a1016, (J) => P.feet(J, 0).add(J.up.clone().set(0, -0.27, 0.03)))], view: 85 }),
  lunge: m(reps(S({ hip: [0, 0.9, 0], lf: [-0.13, 0.09, -0.4], rf: [0.13, 0.07, 0.34], h: [0.3, -0.59, 0.02] }), S({ hip: [0, 0.53, -0.04], lf: [-0.13, 0.14, -0.5], rf: [0.13, 0.07, 0.34], h: [0.3, -0.59, 0.02], lkp: [0, -0.5, 1] })), { props: [P.dumbbells('z')], view: 80 }),
  lungeWalk: m(seq([S({ lf: [-0.12, 0.09, -0.35], rf: [0.12, 0.07, 0.3], hip: [0, 0.88, 0], h: [0.3, -0.59, 0.02] }), S({ lf: [-0.12, 0.15, -0.46], rf: [0.12, 0.07, 0.36], hip: [0, 0.53, 0], h: [0.3, -0.59, 0.02], lkp: [0, -0.5, 1] }), S({ rf: [0.12, 0.09, -0.35], lf: [-0.12, 0.07, 0.3], hip: [0, 0.88, 0], h: [0.3, -0.59, 0.02] }), S({ rf: [0.12, 0.15, -0.46], lf: [-0.12, 0.07, 0.36], hip: [0, 0.53, 0], h: [0.3, -0.59, 0.02], rkp: [0, -0.5, 1] })], 5), { props: [P.dumbbells('z')], view: 80 }),
  lungeBack: m(reps(S({ h: [0.27, -0.55, 0.08] }), S({ hip: [0, 0.54, -0.2], rf: [0.14, 0.07, 0.08], lf: [-0.13, 0.14, -0.68], lkp: [0, -0.5, 1], h: [0.22, -0.3, 0.25] })), { view: 80 }),
  bulgarian: m(reps(S({ hip: [0, 0.88, 0], rf: [0.12, 0.07, 0.26], lf: [-0.12, 0.55, -0.55], lkp: [0, -1, 0.4], h: [0.3, -0.59, 0.02], p: 8 }), S({ hip: [0, 0.55, -0.08], rf: [0.12, 0.07, 0.26], lf: [-0.12, 0.55, -0.55], lkp: [0, -1, 0.4], h: [0.3, -0.59, 0.02], p: 14 })), { props: [P.dumbbells('z'), P.bench(-0.12, -0.68, 0.48, 0.3, 0.6)], view: 80 }),
  stepUp: m(reps(S({ hip: [0, 0.9, -0.1], rf: [0.12, 0.47, 0.22], lf: [-0.12, 0.07, -0.15], p: 12, h: [0.3, -0.59, 0.02] }), S({ hip: [0, 1.32, 0.2], rf: [0.12, 0.47, 0.22], lf: [-0.12, 0.47, 0.2], h: [0.3, -0.59, 0.02] })), { props: [P.dumbbells('z'), P.block([0.6, 0.4, 0.42], [0, 0.2, 0.28])], view: 80 }),
  deadlift: m(reps(S({ hip: [0, 0.6, -0.28], p: 58, h: HINGE_BAR, f: [0.16, 0.07, 0] }), S({ h: [0.26, -0.59, 0.08] })), { props: [P.barbell()], view: 80 }),
  deadliftSumo: m(reps(S({ hip: [0, 0.58, -0.2], p: 45, h: [0.16, -0.57, 0.04], f: [0.4, 0.07, 0], kp: [0.9, 0, 1] }), S({ h: [0.16, -0.59, 0.08], f: [0.4, 0.07, 0], hip: [0, 0.89, 0], kp: [0.5, 0, 1] })), { props: [P.barbell()], view: 30 }),
  rdl: m(reps(S({ h: [0.25, -0.59, 0.09] }), S({ hip: [0, 0.86, -0.3], p: 75, h: [0.25, -0.57, -0.03] }), 3.6), { props: [P.barbell()], view: 85 }),
  rdlDb: m(reps(S({ h: [0.25, -0.59, 0.09] }), S({ hip: [0, 0.86, -0.3], p: 75, h: [0.25, -0.57, -0.03] }), 3.6), { props: [P.dumbbells('x')], view: 85 }),
  rdlOne: m(reps(S({ h: [0.25, -0.59, 0.06], rf: [0.11, 0.08, -0.04] }), S({ hip: [0, 0.89, -0.14], p: 82, h: [0.22, -0.57, 0], lf: [-0.11, 0.07, 0], rf: [0.11, 0.85, -0.98], rkp: [0, -1, 0.1] }), 3.6), { props: [P.dumbbells('x')], view: 85 }),
  goodMorning: m(reps(S(SQ_BACK), S({ ...SQ_BACK, hip: [0, 0.87, -0.28], p: 72 }), 3.6), { props: [P.barbell()], view: 80 }),
  swing: m(reps(S({ hip: [0, 0.74, -0.25], p: 55, f: [0.25, 0.07, 0], h: [0.04, -0.5, -0.22], kp: [0.3, 0, 1] }), S({ f: [0.25, 0.07, 0], h: [0.04, -0.06, 0.56], p: -3 }), 2.2), { props: [P.kettlebell()], view: 80 }),
  pullThrough: m(reps(S({ hip: [0, 0.8, -0.26], p: 62, f: [0.24, 0.07, 0], h: [0.04, -0.52, -0.22] }), S({ f: [0.24, 0.07, 0], h: [0.04, -0.55, 0.06] }), 3), { props: [P.cable([0, 0.15, -1.1]), P.rope], view: 80 }),
  hyper: m(reps({ hip: [0, 0.95, 0], p: 108, h: [0.06, -0.12, -0.14], f: [0.13, 0.38, -0.65], kp: [0, -1, 0.3], ep: [1, -0.3, -0.3] }, { hip: [0, 0.95, 0], p: 50, h: [0.06, -0.2, 0.14], f: [0.13, 0.38, -0.65], kp: [0, -1, 0.3], ep: [1, -0.5, 0] }), { props: [P.block([0.42, 0.14, 0.24], [0, 0.72, 0.02]), P.block([0.1, 0.7, 0.1], [0, 0.35, -0.05]), P.roller((J) => P.feet(J, 0).add(J.up.clone().set(0, 0.1, 0)))], view: 85 }),
  hipThrust: m(reps(thrust(-52), thrust(-90), 3), { props: [P.bench(0, -0.6, 0.42, 0.32, 1), P.barbell((J) => J.hip.clone().add(J.front.clone().multiplyScalar(0.14)))], view: 75 }),
  bridge: m(reps(bridge(0.13), bridge(0.4), 3), { view: 75 }),
  bridgeOne: m(reps(bridge(0.13, true), bridge(0.38, true), 3), { view: 75 }),
  kickCable: m(reps(S({ p: 30, hip: [0, 0.9, -0.05], h: [0.2, -0.25, 0.42], lf: [-0.12, 0.07, 0], rf: [0.12, 0.1, 0.06] }), S({ p: 35, hip: [0, 0.9, -0.05], h: [0.2, -0.25, 0.42], lf: [-0.12, 0.07, 0], rf: [0.14, 0.4, -0.66] }), 2.6), { props: [P.cable([0, 0.12, 0.95], [P.F(1)]), P.block([0.6, 0.05, 0.06], [0, 1.05, 0.5])], view: 80 }),
  kickQuad: m(reps(QUAD(), QUAD({ rf: [0.14, 0.92, -0.72], rkp: [0, -0.4, -1] }), 2.6), { view: 80 }),
  abductMachine: m(reps(SIT({ p: -5, f: [0.1, 0.07, 0.42], kp: [0.05, 1, 0.6], h: [0.24, -0.5, 0.02] }), SIT({ p: -5, f: [0.38, 0.07, 0.38], kp: [0.9, 1, 0.5], h: [0.24, -0.5, 0.02] })), { props: [P.seat(0.44), P.backpad('back', false), P.roller(P.K(0), 0.07, 0.07), P.roller(P.K(1), 0.07, 0.07)], view: 15 }),
  abductBand: m(reps(S({ h: [0.2, -0.45, 0.08], rf: [0.12, 0.09, 0], lf: [-0.12, 0.07, 0] }), S({ h: [0.2, -0.45, 0.08], rf: [0.55, 0.24, 0], lf: [-0.12, 0.07, 0] }), 2.6), { props: [P.band([[P.F(0), P.F(1)]])], view: 0 }),
  lateralWalk: m(seq([S({ hip: [0, 0.78, -0.1], p: 22, f: [0.17, 0.07, 0], h: [0.18, -0.32, 0.28] }), S({ hip: [0.1, 0.78, -0.1], p: 22, lf: [-0.17, 0.07, 0], rf: [0.4, 0.07, 0], h: [0.18, -0.32, 0.28] }), S({ hip: [0, 0.78, -0.1], p: 22, f: [0.17, 0.07, 0], h: [0.18, -0.32, 0.28] }), S({ hip: [-0.1, 0.78, -0.1], p: 22, lf: [-0.4, 0.07, 0], rf: [0.17, 0.07, 0], h: [0.18, -0.32, 0.28] })], 3), { props: [P.band([[P.F(0), P.F(1)]])], view: 10 }),
  calfStand: m(reps(S({ hip: [0, 0.94, 0], f: [0.12, 0.12, 0], tip: -14, h: [0.3, -0.59, 0.02] }), S({ hip: [0, 1.03, 0.02], f: [0.12, 0.21, 0.02], tip: 38, h: [0.3, -0.59, 0.02] }), 2.4), { props: [P.block([0.5, 0.07, 0.14], [0, 0.035, 0.1]), P.dumbbells('z')], view: 85 }),
  calfSeated: m(reps(SIT({ f: [0.13, 0.11, 0.42], tip: -15, h: [0.14, -0.38, 0.38], p: 5 }), SIT({ f: [0.13, 0.19, 0.42], tip: 35, h: [0.14, -0.3, 0.38], p: 5 }), 2.4), { props: [P.seat(0.44), P.roller((J) => J.kn[0].clone().add(J.kn[1]).multiplyScalar(0.5).add(J.up.clone().set(0, 0.1, -0.05))), P.block([0.5, 0.06, 0.14], [0, 0.03, 0.52])], view: 85 }),
  calfOne: m(reps(S({ hip: [0, 0.94, 0], lf: [-0.06, 0.12, 0], rf: [0.08, 0.4, -0.2], tip: -12, h: [0.22, -0.2, 0.45] }), S({ hip: [0, 1.03, 0.02], lf: [-0.06, 0.21, 0.02], rf: [0.08, 0.49, -0.18], tip: 35, h: [0.22, -0.29, 0.43] }), 2.4), { props: [P.block([0.4, 0.07, 0.14], [0, 0.035, 0.1]), P.block([0.5, 1.2, 0.08], [0, 0.6, 0.52])], view: 85 }),
  jumpRope: cardio(0.7, (t) => { const up = 0.09 * Math.max(0, sin(t)); return { hip: [0, 0.9 + up, 0], lf: [-0.08, 0.07 + up, 0], rf: [0.08, 0.07 + up, 0], h: [0.38 + 0.02 * cos(t), -0.48, 0.12 + 0.02 * sin(t)], tip: 20, ep: [0.3, -0.5, -1] } }, [P.custom((g) => {
    const line = P.band(Array.from({ length: 16 }, (_, i) => {
      const at = (k: number) => (J: any, t: number) => { const a = J.ha[0].clone().lerp(J.ha[1], k), r = Math.sin(k * Math.PI), ang = t * Math.PI * 2; a.y += -Math.cos(ang - Math.PI / 2) * r * 0.95; a.z += Math.sin(ang - Math.PI / 2) * r * 0.95; a.x *= 1 + r * 0.1; a.y = Math.max(0.01, a.y); return a }
      return [at(i / 16), at((i + 1) / 16)] as [any, any]
    }))
    return line(g)
  })], 40),

  /* ---------- Pecho ---------- */
  bench: press({ h: [0.3, 0.55, 0.04] }, { h: [0.38, 0.1, 0.12] }, [P.barbell()]),
  benchDb: press({ h: [0.21, 0.56, 0.04] }, { h: [0.4, 0.1, 0.1] }, [P.dumbbells('x')]),
  inclineBar: press({ p: -58, h: [0.3, 0.55, 0] }, { p: -58, h: [0.38, 0.06, 0.16] }, [P.barbell()]),
  inclineDb: press({ p: -58, h: [0.21, 0.56, 0] }, { p: -58, h: [0.4, 0.07, 0.12] }, [P.dumbbells('x')]),
  decline: press({ p: -106, h: [0.3, 0.55, 0.05] }, { p: -106, h: [0.38, 0.1, 0.14] }, [P.barbell()]),
  closeBench: press({ h: [0.15, 0.55, 0.05], ep: [0.4, -0.5, 1] }, { h: [0.15, 0.1, 0.16], ep: [0.4, -0.5, 1] }, [P.barbell()]),
  fly: press({ h: [0.14, 0.56, 0.04], ep: [0.3, -1, 0.2] }, { h: [0.74, 0.06, 0.05], ep: [0.3, -1, 0.2] }, [P.dumbbells('z')], 30),
  flyIncline: press({ p: -58, h: [0.14, 0.56, 0], ep: [0.3, -1, 0.2] }, { p: -58, h: [0.74, 0.06, 0.03], ep: [0.3, -1, 0.2] }, [P.dumbbells('z')], 30),
  pullover: press({ h: [0.06, 0.54, -0.08], ep: [1, 0.2, 0] }, { h: [0.06, 0.06, -0.57], ep: [1, 0.2, 0] }, [P.dumbbells('y', [1])], 75),
  french: press({ h: [0.14, 0.55, -0.04], ep: [0.2, 0.4, 1] }, { h: [0.12, 0.17, -0.3], ep: [0.2, 0.9, 0.5] }, [P.barbell(P.hands, 0.09, 0.42)], 75),
  chestMachine: m(reps(SIT({ p: -6, h: [0.34, -0.14, 0.17], ep: [1, -0.4, -0.5] }), SIT({ p: -6, h: [0.22, -0.12, 0.56], ep: [1, -0.4, -0.5] })), { props: [P.seat(0.44), P.backpad('back', false), P.dumbbells('y')], view: 50 }),
  pecDeck: m(reps(SIT({ p: -4, h: [0.72, -0.08, 0.06], ep: [0.5, -1, -0.3] }), SIT({ p: -4, h: [0.07, -0.1, 0.52], ep: [1, -0.6, 0] })), { props: [P.seat(0.44), P.backpad('back', false), P.dumbbells('y')], view: 20 }),
  reversePec: m(reps(SIT({ p: 5, h: [0.08, -0.1, 0.54], ep: [1, -0.3, 0] }), SIT({ p: 5, h: [0.74, -0.06, 0.02], ep: [0.4, -0.3, -1] })), { props: [P.seat(0.44), P.backpad('chest', false), P.dumbbells('y')], view: 20 }),
  cableCross: m(reps(S({ p: 14, lf: [-0.14, 0.07, -0.18], rf: [0.14, 0.07, 0.18], h: [0.7, -0.02, 0.04], ep: [0.4, -0.2, -1] }), S({ p: 18, lf: [-0.14, 0.07, -0.18], rf: [0.14, 0.07, 0.18], h: [0.05, -0.42, 0.42], ep: [1, 0, -0.3] })), { props: [P.cable([1.15, 2.05, -0.1], [P.H(1)]), P.cable([-1.15, 2.05, -0.1], [P.H(0)])], view: 15 }),
  pushup: pushup(), pushupKnees: pushup(true), pushupDiamond: pushup(false, true),
  dips: m(reps({ hip: [0, 1.13, 0], p: 20, abs: true, h: [0.29, 1.1, 0.03], f: [0.1, 0.62, -0.38], kp: [0, -0.2, 1], ep: [0.6, 0, -1] }, { hip: [0, 0.82, -0.05], p: 28, abs: true, h: [0.29, 1.1, 0.03], f: [0.1, 0.34, -0.45], kp: [0, -0.2, 1], ep: [0.6, 0, -1] }), { props: [P.dipbars(1.08)], view: 70 }),
  dipsTri: m(reps({ hip: [0, 1.13, 0], p: 5, abs: true, h: [0.29, 1.1, 0], f: [0.1, 0.6, -0.34], kp: [0, -0.2, 1], ep: [0.2, 0, -1] }, { hip: [0, 0.83, 0], p: 8, abs: true, h: [0.29, 1.1, 0], f: [0.1, 0.32, -0.36], kp: [0, -0.2, 1], ep: [0.2, 0, -1] }), { props: [P.dipbars(1.08)], view: 70 }),
  benchDips: m(reps({ hip: [0, 0.54, 0.02], abs: true, h: [0.24, 0.5, -0.14], f: [0.14, 0.07, 0.82], kp: [0, 1, 0.2], ep: [0.2, 0, -1] }, { hip: [0, 0.27, 0.06], abs: true, h: [0.24, 0.5, -0.14], f: [0.14, 0.07, 0.82], kp: [0, 1, 0.2], ep: [0.2, 0, -1] }), { props: [P.bench(0, -0.3, 0.48, 0.32, 0.9)], view: 80 }),

  /* ---------- Espalda ---------- */
  pullup: m(reps(HANGING(1.2), HANGING(1.6, { p: -8 })), { props: [P.pullbar(2.25)], view: 25 }),
  chinup: m(reps(HANGING(1.2, { h: [0.2, 2.25, 0], ep: [0.4, -0.5, 1] }), HANGING(1.6, { p: -6, h: [0.2, 2.25, 0], ep: [0.4, -0.5, 1] })), { props: [P.pullbar(2.25)], view: 40 }),
  pullupAssist: m(reps(HANGING(1.2, { f: [0.1, 0.62, -0.38], kp: [0, -0.5, 1] }), HANGING(1.6, { f: [0.1, 1.02, -0.38], kp: [0, -0.5, 1] })), { props: [P.pullbar(2.25), P.roller((J) => J.kn[0].clone().add(J.kn[1]).multiplyScalar(0.5).add(J.up.clone().set(0, -0.1, 0)), 0.08, 0.5)], view: 55 }),
  pulldown: pulldown(0.42),
  pulldownClose: pulldown(0.14),
  pulldownStraight: m(reps(S({ p: 18, h: [0.24, 0.18, 0.52], ep: [0.4, -1, 0] }), S({ p: 22, h: [0.27, -0.55, 0.12], ep: [0.4, -0.2, -1] })), { props: [P.cable([0, 2.2, 1]), P.handle(0.3)], view: 75 }),
  rowBar: bentRow([0.28, -0.57, 0.02], [0.3, -0.25, -0.14], [P.barbell()]),
  rowPendlay: m(reps(S({ hip: [0, 0.72, -0.34], p: 84, h: [0.3, -0.59, 0], ep: [0.35, 0.6, -1] }), S({ hip: [0, 0.72, -0.34], p: 84, h: [0.3, -0.18, -0.08], ep: [0.35, 0.6, -1] }), 2.6), { props: [P.barbell()], view: 80 }),
  rowT: bentRow([0.08, -0.56, 0.02], [0.14, -0.23, -0.12], [P.barbell((J) => P.hands(J, 0), 0.15, 0.2), P.band([[P.hands, P.fixed([0, 0.05, -1.1])]])]),
  rowDb: m(reps({ hip: [0, 0.86, -0.26], p: 82, abs: true, lh: [-0.22, 0.55, 0.3], rh: [0.28, 0.38, 0.24], lf: [-0.2, 0.62, -0.72], rf: [0.3, 0.07, -0.26], lkp: [0, -1, 0.4], rkp: [0.1, 0, 1], ep: [0.4, 0.6, -1] }, { hip: [0, 0.86, -0.26], p: 82, abs: true, lh: [-0.22, 0.55, 0.3], rh: [0.3, 0.84, 0.02], lf: [-0.2, 0.62, -0.72], rf: [0.3, 0.07, -0.26], lkp: [0, -1, 0.4], rkp: [0.1, 0, 1], ep: [0.4, 0.6, -1] }), { props: [P.dumbbells('z', [1]), P.bench(-0.22, -0.15, 0.52, 1.1)], view: 65 }),
  rowCable: m(reps(SIT({ p: 12, f: [0.14, 0.34, 0.74], kp: [0.1, 1, 0], h: [0.09, -0.24, 0.52], ep: [0.4, -0.3, -1] }), SIT({ p: -6, f: [0.14, 0.34, 0.74], kp: [0.1, 1, 0], h: [0.13, -0.3, 0.1], ep: [0.4, -0.3, -1] })), { props: [P.seat(0.44, -0.05, 0.6), P.cable([0, 0.72, 1.2]), P.handle(0.14), P.block([0.5, 0.3, 0.06], [0, 0.33, 0.86])], view: 75 }),
  rowMachine: m(reps(SIT({ p: 8, h: [0.24, -0.16, 0.54], ep: [0.6, -0.2, -1] }), SIT({ p: 8, h: [0.3, -0.18, 0.1], ep: [0.6, -0.2, -1] })), { props: [P.seat(0.44), P.backpad('chest', false), P.dumbbells('y')], view: 65 }),
  rowInverted: m(reps(hang(0.46), hang(0.84)), { props: [P.lowbar(1.02, -0.45)], view: 75 }),
  rowTrx: m(reps(hang(0.55, { h: [0.24, 1.08, -0.4] }), hang(0.92, { h: [0.28, 0.98, -0.28] })), { props: [P.straps([0, 2.2, -0.1])], view: 75 }),
  facePull: m(reps(S({ h: [0.07, 0.1, 0.55], ep: [1, 0, -0.2], lf: [-0.14, 0.07, -0.12], rf: [0.14, 0.07, 0.15] }), S({ h: [0.3, 0.18, 0.06], ep: [1, 0.2, -0.3], lf: [-0.14, 0.07, -0.12], rf: [0.14, 0.07, 0.15] })), { props: [P.cable([0, 1.65, 1.15]), P.rope], view: 55 }),

  /* ---------- Hombros ---------- */
  ohpBar: ohp([P.barbell()]),
  ohpDb: ohp([P.dumbbells('x')]),
  arnold: m(reps(S({ h: [0.1, -0.02, 0.26], ep: [0.4, -1, 0.5] }), S({ h: [0.22, 0.55, 0.03], ep: [1, -0.4, 0.3] })), { props: [P.dumbbells('x')], view: 20 }),
  ohpMachine: m(reps(SIT({ h: [0.32, 0.05, 0.08], ep: [1, -0.8, 0.4] }), SIT({ h: [0.24, 0.55, 0.03], ep: [1, -0.4, 0.3] })), { props: [P.seat(0.44), P.backpad('back', false), P.dumbbells('x')], view: 30 }),
  pushPress: m(seq([S({ h: [0.3, 0.05, 0.13], ep: [1, -0.8, 0.5] }), S({ hip: [0, 0.76, -0.08], p: 8, h: [0.3, 0.04, 0.13], ep: [1, -0.8, 0.5] }), S({ h: [0.22, 0.55, 0.03], ep: [1, -0.4, 0.3] }), S({ h: [0.22, 0.55, 0.03], ep: [1, -0.4, 0.3] })], 3.2), { props: [P.barbell()], view: 55 }),
  lateral: raise([0.74, -0.03, 0.08], [P.dumbbells('z')], 10),
  lateralCable: m(reps(S({ lh: [-0.24, -0.55, 0.06], rh: [-0.08, -0.52, 0.16] }), S({ lh: [-0.24, -0.55, 0.06], rh: [0.74, -0.03, 0.06] })), { props: [P.cable([-1, 0.2, 0.1], [P.H(1)])], view: 10 }),
  front: raise([0.22, -0.02, 0.57], [P.dumbbells('x')], 70),
  rearFly: m(reps(S({ hip: [0, 0.84, -0.24], p: 74, h: [0.13, -0.58, 0.04], ep: [0.3, 1, -0.3] }), S({ hip: [0, 0.84, -0.24], p: 74, h: [0.74, -0.1, 0], ep: [0.3, 1, -0.3] })), { props: [P.dumbbells('z')], view: 25 }),
  upright: m(reps(S({ h: [0.11, -0.55, 0.12], ep: [1, 0.3, -0.2] }), S({ h: [0.12, -0.08, 0.17], ep: [1, 0.6, 0] })), { props: [P.barbell(P.hands, 0.13, 0.55)], view: 25 }),
  shrug: m(reps(S({ h: [0.3, -0.61, 0.02], sg: -0.02 }), S({ h: [0.3, -0.52, 0.02], sg: 0.085 }), 2.4), { props: [P.dumbbells('z')], view: 10 }),
  extRotation: m(reps(S({ lh: [-0.26, -0.58, 0.02], rh: [0.02, -0.32, 0.3], ep: [0.1, -1, -0.1] }), S({ lh: [-0.26, -0.58, 0.02], rh: [0.5, -0.32, 0.12], ep: [0.1, -1, -0.1] }), 2.8), { props: [P.band([[P.H(1), P.fixed([-0.9, 1.12, 0.15])]])], view: 20 }),

  /* ---------- Brazos ---------- */
  curlBar: curl([P.barbell(P.hands, 0.11, 0.55)]),
  curlW: curl([P.barbell(P.hands, 0.11, 0.45)]),
  curlHammer: curl([P.dumbbells('z')]),
  curlAlt: m(seq([S({ h: [0.27, -0.6, 0.06], ep: [0.05, -0.6, -1] }), S({ lh: [-0.27, -0.6, 0.06], rh: [0.24, -0.1, 0.2], ep: [0.05, -0.6, -1] }), S({ h: [0.27, -0.6, 0.06], ep: [0.05, -0.6, -1] }), S({ rh: [0.27, -0.6, 0.06], lh: [-0.24, -0.1, 0.2], ep: [0.05, -0.6, -1] })], 4.4), { props: [P.dumbbells('x')], view: 55 }),
  curlCable: curl([P.cable([0, 0.1, 0.85]), P.handle(0.28)], 65),
  curlBand: curl([P.band([[P.H(0), P.F(0)], [P.H(1), P.F(1)]])], 45),
  curlConc: m(reps(SIT({ p: 32, lh: [-0.2, -0.4, 0.14], rh: [0.04, -0.55, 0.14], f: [0.32, 0.07, 0.36], kp: [0.6, 1, 0.4], ep: [0.1, -0.3, -1] }), SIT({ p: 32, lh: [-0.2, -0.4, 0.14], rh: [-0.06, -0.12, 0.24], f: [0.32, 0.07, 0.36], kp: [0.6, 1, 0.4], ep: [0.1, -0.6, -1] })), { props: [P.seat(0.44), P.dumbbells('x', [1])], view: 25 }),
  curlIncline: m(reps(SIT({ p: -42, h: [0.3, -0.58, 0], ep: [0.2, -0.2, -1] }), SIT({ p: -42, h: [0.28, -0.2, 0.22], ep: [0.2, -1, -0.5] })), { props: [P.seat(0.44), P.backpad('back', false), P.dumbbells('x')], view: 65 }),
  curlScott: m(reps(SIT({ p: 12, h: [0.18, -0.3, 0.52], ep: [0.2, -1, 0.2] }), SIT({ p: 12, h: [0.16, 0.03, 0.22], ep: [0.2, -1, 0.2] })), { props: [P.seat(0.44), P.barbell(P.hands, 0.1, 0.42), P.block([0.5, 0.05, 0.25], [0, 0.72, 0.36]), P.block([0.1, 0.72, 0.1], [0, 0.36, 0.42])], view: 70 }),
  curlSpider: m(reps({ hip: [0, 0.72, -0.18], p: 48, h: [0.24, -0.57, 0.04], f: [0.16, 0.07, -0.55], ep: [0.3, -0.2, -1] }, { hip: [0, 0.72, -0.18], p: 48, h: [0.24, -0.2, 0.22], f: [0.16, 0.07, -0.55], ep: [0.1, -1, -0.5] }), { props: [P.backpad('chest'), P.dumbbells('x')], view: 75 }),
  pushdown: pushdown([P.cable([0, 2.2, 0.55]), P.handle(0.22)]),
  pushdownRope: m(reps(S({ p: 10, h: [0.08, -0.2, 0.27], ep: [0.15, -0.3, -1] }), S({ p: 10, h: [0.26, -0.56, 0.12], ep: [0.15, -0.3, -1] }), 2.8), { props: [P.cable([0, 2.2, 0.55]), P.rope], view: 50 }),
  pushdownOne: m(reps(S({ p: 8, lh: [-0.27, -0.58, 0.02], rh: [0.2, -0.2, 0.26], ep: [0.15, -0.3, -1] }), S({ p: 8, lh: [-0.27, -0.58, 0.02], rh: [0.24, -0.58, 0.12], ep: [0.15, -0.3, -1] }), 2.8), { props: [P.cable([0.2, 2.2, 0.55], [P.H(1)])], view: 55 }),
  overheadExt: m(reps(S({ h: [0.06, 0.06, -0.22], ep: [0.3, 1, 0.5] }), S({ h: [0.06, 0.55, 0], ep: [0.3, 0.6, 0.8] })), { props: [P.dumbbells('y', [1])], view: 70 }),
  kickbackArm: m(reps(S({ hip: [0, 0.84, -0.24], p: 74, h: [0.26, -0.3, -0.18], ep: [0.15, 1, -0.8] }), S({ hip: [0, 0.84, -0.24], p: 74, h: [0.26, -0.08, -0.56], ep: [0.15, 1, -0.4] }), 2.8), { props: [P.dumbbells('z')], view: 80 }),

  /* ---------- Core ---------- */
  plank: m(reps(plank(0.36), plank(0.345), 4), { view: 75 }),
  sidePlank: m(reps({ hip: [0, 0.93, 0], roll: 68, f: [0.04, 0.07, 0], lh: [-0.5, -0.02, 0.28], rh: [0.24, -0.52, 0.04], ep: [1, 0, -0.2] }, { hip: [0.03, 0.93, 0], roll: 68, f: [0.04, 0.07, 0], lh: [-0.52, -0.02, 0.28], rh: [0.25, -0.52, 0.04], ep: [1, 0, -0.2] }, 4), { view: 15 }),
  crunch: m(reps(SUPINE({ h: [0.13, 0.03, -0.2], ep: [1, 0.2, 0] }), SUPINE({ c: 42, h: [0.13, 0.14, -0.15], ep: [1, 0.2, 0] }), 2.8), { view: 80 }),
  cableCrunch: m(reps(KNEEL({ p: 12, h: [0.08, 0.12, 0.12], ep: [0.5, -1, 0.3] }), KNEEL({ p: 45, c: 55, h: [0.08, -0.06, 0.22], ep: [0.5, -1, 0.3] }), 3), { props: [P.cable([0, 2.1, 0.75]), P.rope], view: 80 }),
  legRaise: m(reps(SUPINE({ f: [0.1, 0.16, 0.92], h: [0.28, -0.05, 0.45] }), SUPINE({ f: [0.1, 0.98, 0.14], h: [0.28, -0.05, 0.45] })), { view: 85 }),
  hangRaise: m(reps(HANGING(1.2, { f: [0.1, 0.34, 0.02] }), HANGING(1.25, { f: [0.1, 1.28, 0.86], kp: [0, 1, 0], p: -12 })), { props: [P.pullbar(2.25)], view: 75 }),
  bicycle: m(seq([SUPINE({ c: 35, tw: 28, h: [0.16, 0.15, -0.13], ep: [1, 0.2, 0], rf: [0.12, 0.36, 0.86], lf: [-0.12, 0.45, 0.22] }), SUPINE({ c: 35, tw: -28, h: [0.16, 0.15, -0.13], ep: [1, 0.2, 0], lf: [-0.12, 0.36, 0.86], rf: [0.12, 0.45, 0.22] })], 2), { view: 60 }),
  russian: m(seq([{ hip: [0, 0.13, 0], p: -38, lh: [0.24, -0.3, 0.3], rh: [0.36, -0.3, 0.3], tw: 30, f: [0.12, 0.24, 0.62], kp: [0.1, 1, 0], ep: [0.6, -0.5, -0.4] }, { hip: [0, 0.13, 0], p: -38, lh: [-0.36, -0.3, 0.3], rh: [-0.24, -0.3, 0.3], tw: -30, f: [0.12, 0.24, 0.62], kp: [0.1, 1, 0], ep: [0.6, -0.5, -0.4] }], 2.4), { props: [P.plateProp()], view: 25 }),
  deadBug: m(seq([SUPINE({ h: [0.2, 0.57, 0], f: [0.12, 0.57, 0.46] }), SUPINE({ lh: [-0.2, 0.06, -0.57], rh: [0.2, 0.57, 0], lf: [-0.12, 0.57, 0.46], rf: [0.12, 0.2, 0.9] }), SUPINE({ h: [0.2, 0.57, 0], f: [0.12, 0.57, 0.46] }), SUPINE({ rh: [0.2, 0.06, -0.57], lh: [-0.2, 0.57, 0], rf: [0.12, 0.57, 0.46], lf: [-0.12, 0.2, 0.9] })], 5), { view: 65 }),
  birdDog: m(seq([QUAD(), QUAD({ lh: [-0.18, 0.58, 0.8], rh: [0.2, 0.05, 0.23], rf: [0.12, 0.56, -1.15], lf: [-0.12, 0.08, -0.72] }), QUAD(), QUAD({ rh: [0.18, 0.58, 0.8], lh: [-0.2, 0.05, 0.23], lf: [-0.12, 0.56, -1.15], rf: [0.12, 0.08, -0.72] })], 5.5), { view: 75 }),
  abWheel: m(reps(wheel(0, 76, 0.5), wheel(1.05, 88, 1.3), 4), { props: [P.custom((g) => P.roller((J) => P.hands(J, 0), 0.1, 0.06)(g)), P.handle(0.2)], view: 85 }),
  climbers: m(seq([prone(0.62, { h: [0.24, 0.04, 0.42], rf: [0.12, 0.16, -0.12], rkp: [0, -1, 0.6] }), prone(0.62, { h: [0.24, 0.04, 0.42], lf: [-0.12, 0.16, -0.12], lkp: [0, -1, 0.6] })], 1), { view: 75 }),
  pallof: m(reps(S({ hip: [0, 0.88, 0], f: [0.24, 0.07, 0], h: [0.03, -0.22, 0.2], ep: [1, -0.6, -0.2] }), S({ hip: [0, 0.88, 0], f: [0.24, 0.07, 0], h: [0.03, -0.18, 0.56], ep: [1, -0.6, -0.2] }), 3.4), { props: [P.cable([-1.2, 1.2, 0.15])], view: 25 }),
  hollow: m(reps(SUPINE({ c: 24, f: [0.08, 0.36, 0.92], h: [0.18, 0.2, -0.56], ep: [1, 0, 0] }), SUPINE({ c: 27, f: [0.08, 0.4, 0.92], h: [0.18, 0.23, -0.55], ep: [1, 0, 0] }), 4), { view: 80 }),

  /* ---------- Cardio y funcional ---------- */
  walkIncline: walk(0.28, 0.13, 10, 1.3, [P.treadmill]),
  jog: walk(0.34, 0.28, 12, 0.8, [P.treadmill]),
  sprint: walk(0.42, 0.36, 16, 0.6, [P.treadmill]),
  bikeEasy: cycling(28, 1.4),
  spinning: cycling(46, 0.8),
  elliptical: cardio(1.5, (t) => {
    const foot = (k: number): V3 => [0, 0.2 + 0.08 * Math.max(0, cos(k)), 0.28 * sin(k)]
    const l = foot(t), r = foot(t + 0.5)
    return { hip: [0, 1.02 + 0.02 * cos(t * 2), 0], p: 6, abs: true, lf: [-0.13, l[1], l[2]], rf: [0.13, r[1], r[2]], lh: [-0.28, 1.3, 0.36 - 0.18 * sin(t)], rh: [0.28, 1.3, 0.36 + 0.18 * sin(t)], ep: [0.3, -1, -0.2] }
  }, [P.band([[P.H(0), P.fixed([-0.28, 0.2, 0.55])], [P.H(1), P.fixed([0.28, 0.2, 0.55])]]), P.roller((J) => J.an[0].clone().add(J.up.clone().set(0, -0.08, 0.04)), 0.05, 0.14), P.roller((J) => J.an[1].clone().add(J.up.clone().set(0, -0.08, 0.04)), 0.05, 0.14), P.block([0.5, 0.1, 1.2], [0, 0.03, 0.05])]),
  rower: m(seq([{ hip: [0, 0.36, 0.22], p: 26, abs: true, h: [0.1, 0.72, 0.98], f: [0.13, 0.28, 0.66], kp: [0.15, 1, 0], ep: [0.4, -0.5, -1] }, { hip: [0, 0.36, -0.14], p: 6, abs: true, h: [0.1, 0.74, 0.62], f: [0.13, 0.28, 0.66], kp: [0.15, 1, 0], ep: [0.4, -0.5, -1] }, { hip: [0, 0.36, -0.18], p: -18, abs: true, h: [0.12, 0.66, 0.02], f: [0.13, 0.28, 0.66], kp: [0.15, 1, 0], ep: [0.4, -0.5, -1] }, { hip: [0, 0.36, -0.12], p: 10, abs: true, h: [0.1, 0.74, 0.64], f: [0.13, 0.28, 0.66], kp: [0.15, 1, 0], ep: [0.4, -0.5, -1] }], 2.8), { props: [P.block([0.12, 0.1, 1.6], [0, 0.14, 0.1]), P.roller((J) => J.hip.clone().add(J.up.clone().set(0, -0.14, 0)), 0.07, 0.3), P.cable([0, 0.62, 1.15], [P.hands], false), P.handle(0.22), P.block([0.36, 0.3, 0.2], [0, 0.5, 1.22])], view: 85 }),
  stairs: cardio(1.4, (t) => {
    const foot = (k: number): V3 => [0, 0.34 + 0.16 * cos(k), 0.08 + 0.09 * sin(k)]
    const l = foot(t), r = foot(t + 0.5)
    return { hip: [0, 1.14 + 0.02 * cos(t * 2), -0.08], p: 12, abs: true, lf: [-0.13, l[1], l[2]], rf: [0.13, r[1], r[2]], h: [0.32, 1.3, 0.3], ep: [0.5, -0.5, -1] }
  }, [P.block([0.14, 0.08, 0.32], [-0.13, 0.1, 0.1]), P.block([0.14, 0.08, 0.32], [0.13, 0.1, 0.1]), P.block([0.6, 0.5, 0.3], [0, 0.25, 0.5]), P.lowbar(1.28, 0.34)]),
  jacks: m(seq([S({ f: [0.1, 0.07, 0], h: [0.26, -0.6, 0.02], ep: [1, 0, -0.5] }), S({ hip: [0, 0.98, 0], f: [0.28, 0.17, 0], h: [0.72, 0.06, 0.02], ep: [1, -0.3, -0.5] }), S({ hip: [0, 0.9, 0], f: [0.42, 0.07, 0], h: [0.28, 0.54, 0.04], ep: [1, 0, -0.2] }), S({ hip: [0, 0.98, 0], f: [0.28, 0.17, 0], h: [0.72, 0.06, 0.02], ep: [1, -0.3, -0.5] })], 1.4), { view: 0 }),
  skipping: walk(0.1, 0.48, 3, 0.75),
  burpee: m(seq([S({}), S({ hip: [0, 0.44, -0.25], p: 70, abs: true, h: [0.26, 0.05, 0.3] }), prone(0.62, { h: [0.28, 0.04, 0.34] }, -0.98), S({ hip: [0, 0.44, -0.25], p: 70, abs: true, h: [0.26, 0.05, 0.3] }), S({ hip: [0, 1.2, 0], f: [0.14, 0.34, 0], h: [0.24, 0.54, 0.05], tip: 40 })], 4), { view: 75 }),
  thruster: m(seq([S({ hip: [0, 0.52, -0.2], p: 22, h: [0.26, -0.01, 0.13], ep: [0.4, -0.5, 1] }), S({ h: [0.27, 0.04, 0.12], ep: [0.8, -0.6, 0.8] }), S({ h: [0.22, 0.55, 0.02], ep: [1, -0.4, 0.3] }), S({ h: [0.27, 0.02, 0.12], ep: [0.8, -0.6, 0.8] })], 3.4), { props: [P.dumbbells('z')], view: 60 }),
  clean: m(seq([S({ hip: [0, 0.62, -0.28], p: 55, h: [0.24, -0.55, 0.08] }), S({ h: [0.28, -0.4, 0.14], ep: [1, 0.5, -0.3], sg: 0.06 }), S({ hip: [0, 0.76, -0.1], p: 10, h: [0.24, 0.02, 0.12], ep: [0.4, -0.3, 1] }), S({ h: [0.24, 0.02, 0.12], ep: [0.4, -0.3, 1] })], 3.4), { props: [P.dumbbells('z')], view: 70 }),
  wallBall: (() => {
    const base = seq([S({ hip: [0, 0.52, -0.2], p: 20, h: [0.12, -0.08, 0.3], ep: [1, -1, 0] }), S({ h: [0.14, 0.34, 0.32], ep: [1, -0.5, 0] }), S({ h: [0.18, 0.5, 0.26], ep: [1, -0.5, 0] }), S({ h: [0.14, 0.24, 0.32], ep: [1, -0.5, 0] })], 3.2)
    return m(base, { props: [P.wall(0.75, 2.8), P.sphere(0.15, 0x8a1016, (J, t) => { const p = P.hands(J, t); p.y += 0.04; p.z += 0.08; if (t > 0.3 && t < 0.8) { const k = (t - 0.3) / 0.5; p.y += Math.sin(k * Math.PI) * 0.75; p.z += Math.sin(k * Math.PI) * 0.14 } return p })], view: 75 })
  })(),
  slamBall: (() => {
    const base = seq([S({ h: [0.15, 0.52, 0.08], ep: [1, 0, 0], f: [0.18, 0.07, 0] }), S({ hip: [0, 0.56, -0.24], p: 55, h: [0.15, -0.45, 0.3], f: [0.18, 0.07, 0] }), S({ hip: [0, 0.54, -0.24], p: 60, h: [0.15, -0.55, 0.15], f: [0.18, 0.07, 0] }), S({ h: [0.15, -0.3, 0.3], f: [0.18, 0.07, 0] })], 2.6)
    return m(base, { props: [P.sphere(0.15, 0x8a1016, (J, t) => { const p = P.hands(J, t); if (t > 0.25 && t < 0.5) p.y = Math.min(p.y, Math.max(0.15, p.y - (t - 0.25) * 2.4)); p.y = Math.max(0.15, p.y); return p })], view: 75 })
  })(),
  boxJump: m(seq([S({ hip: [0, 0.68, -0.2], p: 35, h: [0.28, -0.45, -0.3] }), S({ hip: [0, 1.5, 0.25], f: [0.14, 0.82, 0.3], h: [0.24, 0.1, 0.5] }), S({ hip: [0, 1.15, 0.45], p: 35, f: [0.14, 0.57, 0.62], h: [0.22, -0.2, 0.45] }), S({ hip: [0, 1.43, 0.62], f: [0.14, 0.57, 0.62] }), S({ hip: [0, 0.9, 0], f: [0.14, 0.07, 0] })], 4), { props: [P.block([0.7, 0.5, 0.5], [0, 0.25, 0.72])], view: 80 }),
  farmer: walk(0.24, 0.1, 2, 1.4, [P.dumbbells('z')], 'carry'),
  battleRope: cardio(0.9, (t) => ({ hip: [0, 0.72, -0.15], p: 24, f: [0.24, 0.07, 0], lh: [-0.2, -0.3 + 0.18 * sin(t), 0.34], rh: [0.2, -0.3 - 0.18 * sin(t), 0.34], ep: [0.6, -0.8, -0.5] }), [P.custom((g) => {
    const seg = (hand: number, k: number) => (J: any, t: number) => { const end = J.an[0].clone().set(hand ? 0.15 : -0.15, 0.04, 1.9), a = J.ha[hand].clone().lerp(end, k); a.y = Math.max(0.03, J.ha[hand].y * (1 - k) + 0.04 * k + Math.sin((k * 2 - t * 1 + hand * 0.5) * Math.PI * 2) * 0.16 * k * (1 - k) * 3); return a }
    return P.band([0, 1].flatMap((h) => Array.from({ length: 14 }, (_, i) => [seg(h, i / 14), seg(h, (i + 1) / 14)] as [any, any])))(g)
  })], 60),
  getUp: m(seq([
    { hip: [0, 0.13, 0.1], p: -90, abs: true, rh: [0.22, 0.7, -0.42], lh: [-0.55, 0.05, -0.15], rf: [0.2, 0.07, 0.55], lf: [-0.35, 0.07, 0.9], kp: [0.1, 1, 0], ep: [1, 0, 0] },
    { hip: [0, 0.14, 0.1], p: -48, tw: -18, abs: true, rh: [0.18, 1.08, -0.2], lh: [-0.42, 0.05, -0.28], rf: [0.2, 0.07, 0.55], lf: [-0.35, 0.07, 0.9], kp: [0.1, 1, 0], ep: [1, 0, -0.3] },
    { hip: [0, 0.52, 0.12], p: -6, abs: true, rh: [0.22, 1.57, 0.1], lh: [-0.3, 0.46, 0.06], rf: [0.2, 0.07, 0.5], lf: [-0.16, 0.08, -0.32], rkp: [0.1, 0, 1], lkp: [0, -0.5, 1], ep: [1, 0, -0.3] },
    { hip: [0, 0.93, 0.18], abs: true, rh: [0.22, 2.0, 0.18], lh: [-0.27, 0.86, 0.2], rf: [0.15, 0.07, 0.18], lf: [-0.15, 0.07, 0.18], kp: [0.08, 0, 1], ep: [1, 0, -0.3] },
    { hip: [0, 0.52, 0.12], p: -6, abs: true, rh: [0.22, 1.57, 0.1], lh: [-0.3, 0.46, 0.06], rf: [0.2, 0.07, 0.5], lf: [-0.16, 0.08, -0.32], rkp: [0.1, 0, 1], lkp: [0, -0.5, 1], ep: [1, 0, -0.3] },
    { hip: [0, 0.14, 0.1], p: -48, tw: -18, abs: true, rh: [0.18, 1.08, -0.2], lh: [-0.42, 0.05, -0.28], rf: [0.2, 0.07, 0.55], lf: [-0.35, 0.07, 0.9], kp: [0.1, 1, 0], ep: [1, 0, 0] },
  ], 10), { props: [P.kettlebell((J) => J.ha[1].clone(), -0.02)], view: 60 }),
  trxSquat: m(reps(S({ hip: [0, 0.92, -0.05], h: [0.2, -0.15, 0.5] }), S({ hip: [0, 0.5, -0.3], p: 14, h: [0.2, 0.05, 0.55] })), { props: [P.straps([0, 2.3, 0.9])], view: 80 }),

  /* ---------- Movilidad ---------- */
  hip9090: m(reps({ hip: [0, 0.14, 0], p: -8, abs: true, h: [0.34, 0.05, -0.36], f: [0.34, 0.07, 0.4], lkp: [-1, 0.15, 0.3], rkp: [-1, 0.6, 0.3] }, { hip: [0, 0.14, 0], p: -8, abs: true, h: [0.34, 0.05, -0.36], f: [0.34, 0.07, 0.4], lkp: [1, 0.6, 0.3], rkp: [1, 0.15, 0.3] }, 5), { view: 25 }),
  catCow: m(reps(QUAD({ p: 68, c: 48 }), QUAD({ p: 106, c: -40 }), 4.5), { view: 85 }),
  thoracic: m(reps(QUAD({ abs: false, lh: [-0.2, -0.47, 0.02], rh: [0.15, 0, 0.16], tw: 30, ep: [1, -0.2, 0] }), QUAD({ abs: false, lh: [-0.2, -0.47, 0.02], rh: [0.2, 0.22, 0.14], tw: -42, ep: [1, 0.6, 0] }), 4), { view: 35 }),
  stretchHam: m(reps(SUPINE({ rf: [0.11, 0.9, 0.34], lf: [-0.11, 0.1, 0.92], h: [0.14, 0.3, 0.3], ep: [1, -0.5, 0] }), SUPINE({ rf: [0.11, 1.0, 0.06], lf: [-0.11, 0.1, 0.92], h: [0.14, 0.3, 0.2], ep: [1, -0.5, 0] }), 6), { props: [P.band([[P.H(0), P.F(1)], [P.H(1), P.F(1)]])], view: 80 }),
  stretchQuad: m(reps({ hip: [0, 0.93, 0], abs: true, lh: [-0.5, 1.15, 0.3], rh: [0.2, 0.74, -0.14], lf: [-0.07, 0.07, 0], rf: [0.13, 0.68, -0.26], rkp: [0, -1, 0.5], ep: [0.4, 0, -1] }, { hip: [0, 0.93, 0.03], abs: true, lh: [-0.5, 1.15, 0.3], rh: [0.2, 0.86, -0.14], lf: [-0.07, 0.07, 0], rf: [0.13, 0.84, -0.18], rkp: [0, -1, 0.25], ep: [0.4, 0, -1] }, 6), { props: [P.lowbar(1.12, 0.32)], view: 80 }),
  stretchFlexor: m(reps(KNEEL({ hip: [0, 0.53, -0.04], lf: [-0.13, 0.08, -0.48], rf: [0.13, 0.07, 0.42], rkp: [0, 0.3, 1], h: [0.16, -0.38, 0.14] }), KNEEL({ hip: [0, 0.48, 0.12], lf: [-0.13, 0.08, -0.48], rf: [0.13, 0.07, 0.48], rkp: [0, 0.3, 1], h: [0.16, -0.38, 0.14] }), 5), { view: 80 }),
  childPose: m(reps(QUAD({ hip: [0, 0.34, -0.5], p: 100, h: [0.2, 0.05, 0.45], f: [0.12, 0.08, -0.76], kp: [0.3, -0.3, 1] }), QUAD({ hip: [0, 0.26, -0.56], p: 100, h: [0.2, 0.05, 0.43], f: [0.12, 0.08, -0.76], kp: [0.3, -0.3, 1] }), 6), { view: 80 }),
  dislocates: m(seq([S({ h: [0.46, -0.36, 0.34], ep: [0.4, -0.2, -1] }), S({ h: [0.45, 0.46, 0.06], ep: [1, 0, -0.3] }), S({ h: [0.46, -0.16, -0.4], ep: [1, 0, -0.3] }), S({ h: [0.45, 0.46, 0.06], ep: [1, 0, -0.3] })], 7), { props: [P.band([[P.H(0), P.H(1)]])], view: 55 }),
  ankle: m(reps(KNEEL({ hip: [0, 0.52, -0.08], lf: [-0.12, 0.08, -0.52], rf: [0.12, 0.07, 0.34], rkp: [0, 0.2, 1], h: [0.2, -0.12, 0.5] }), KNEEL({ hip: [0, 0.5, 0.12], lf: [-0.12, 0.08, -0.34], rf: [0.12, 0.07, 0.34], rkp: [0, 0.2, 1], h: [0.2, -0.12, 0.34] }), 4), { props: [P.wall(0.72, 1.6)], view: 85 }),
  foamRoll: m(reps(SUPINE({ hip: [0, 0.22, 0.2], p: -96, h: [0.06, 0.1, -0.05], f: [0.15, 0.07, 0.72], ep: [1, 0.4, 0] }), SUPINE({ hip: [0, 0.22, -0.04], p: -96, h: [0.06, 0.1, -0.05], f: [0.15, 0.07, 0.6], ep: [1, 0.4, 0] }), 4), { props: [P.roller(P.fixed([0, 0.09, -0.3]), 0.09, 0.55)], view: 80 }),
}
