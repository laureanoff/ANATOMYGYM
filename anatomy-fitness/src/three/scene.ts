import * as THREE from 'three'
import { createBody, mat, solve } from './rig'
import { MOTIONS } from './motions'
import type { Muscle } from '../data/exercises'

export interface Viewer {
  draw: (t: number, angle: number, elevation?: number) => void
  resize: (w: number, h: number) => void
  snapshot: () => string
  dispose: () => void
}

/** Arma la escena de un movimiento en el canvas indicado. Devuelve null si no hay WebGL. */
export function createViewer(canvas: HTMLCanvasElement, motionKey: string, muscles: Muscle[], ratio = Math.min(devicePixelRatio, 2)): Viewer | null {
  const motion = MOTIONS[motionKey]
  let renderer: THREE.WebGLRenderer
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true }) } catch { return null }
  renderer.setPixelRatio(ratio)
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x121317)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x30303a, 1.5))
  const sun = new THREE.DirectionalLight(0xffffff, 1.9)
  sun.position.set(2.5, 5, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -2.5 })
  scene.add(sun)
  const rim = new THREE.DirectionalLight(0xff2b33, 1.4); rim.position.set(-3, 2, -3); scene.add(rim)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), mat(0x1a1b21, 0.95))
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.07; floor.receiveShadow = true; scene.add(floor)
  const grid = new THREE.GridHelper(4, 16, 0x3a3b45, 0x26272e); grid.position.y = -0.065; scene.add(grid)

  const body = createBody(scene, muscles)
  const props = (motion.props ?? []).map((p) => p(scene))
  const frame = (t: number) => { const J = solve(motion.pose(t)); body(J); props.forEach((p) => p(J, t)); return J }

  // Encuadre: se recorre el movimiento completo para que nada quede afuera.
  const bounds = new THREE.Box3()
  for (let i = 0; i < 24; i++) {
    const J = frame(i / 24)
    ;[J.head.clone().addScalar(0.14), J.head.clone().addScalar(-0.14), ...J.ha, ...J.an, ...J.el, ...J.kn, J.hip].forEach((p) => bounds.expandByPoint(p))
  }
  bounds.min.y = Math.min(bounds.min.y, 0)
  const center = bounds.getCenter(new THREE.Vector3())
  const radius = Math.max(0.8, bounds.getSize(new THREE.Vector3()).length() / 2)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)

  return {
    draw(t, angle, elevation = 12) {
      frame(t)
      const a = THREE.MathUtils.degToRad(angle), e = THREE.MathUtils.degToRad(elevation)
      const half = THREE.MathUtils.degToRad(camera.fov / 2)
      const dist = (radius * 0.98) / Math.sin(Math.min(half, Math.atan(Math.tan(half) * camera.aspect)))
      camera.position.set(center.x + dist * Math.sin(a) * Math.cos(e), center.y + dist * Math.sin(e), center.z + dist * Math.cos(a) * Math.cos(e))
      camera.lookAt(center)
      renderer.render(scene, camera)
    },
    resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() },
    snapshot: () => canvas.toDataURL('image/jpeg', 0.86),
    dispose() {
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const list = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; list.forEach((x) => x.dispose()) })
      renderer.dispose(); renderer.forceContextLoss()
    },
  }
}

/** Imágenes de inicio y final de un movimiento, para el PDF. */
export function stills(motionKey: string, muscles: Muscle[]): [string, string] | null {
  const canvas = document.createElement('canvas')
  const v = createViewer(canvas, motionKey, muscles, 1)
  if (!v) return null
  v.resize(480, 400)
  const view = MOTIONS[motionKey].view ?? 65
  v.draw(0, view); const a = v.snapshot()
  v.draw(0.5, view); const b = v.snapshot()
  v.dispose()
  return [a, b]
}
export { MOTIONS }
