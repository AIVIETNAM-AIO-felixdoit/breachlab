import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { DAM, DX, HOUSES, NX, NY, Valley } from './valley'
const S = 1 / DX, VZ = 2.4 / DX // vertical exaggeration 2.4
export function createScene(host: HTMLElement, v: Valley, onPaint: (i: number, j: number) => void) {
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); host.appendChild(r.domElement)
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe9ee'); scene.fog = new THREE.Fog('#dfe9ee', 170, 330)
  const cam = new THREE.PerspectiveCamera(42, 1, 1, 600); cam.position.set(62, 68, 92)
  const ctl = new OrbitControls(cam, r.domElement); ctl.target.set(6, 0, 4); ctl.maxPolarAngle = 1.45; ctl.minDistance = 25; ctl.maxDistance = 190; ctl.enableDamping = true
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a5c', 1.7)); const sun = new THREE.DirectionalLight('#fff1d6', 2.4); sun.position.set(-60, 80, 30); scene.add(sun)
  const grid = () => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(NX * NY * 3), idx: number[] = []
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const c = j * NX + i; p[c * 3] = i - NX / 2; p[c * 3 + 2] = j - NY / 2
      if (i < NX - 1 && j < NY - 1) idx.push(c, c + NX, c + 1, c + 1, c + NX, c + NX + 1)
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); return g
  }
  const land = grid(), water = grid(), lc = new Float32Array(NX * NY * 3), wc = new Float32Array(NX * NY * 4)
  land.setAttribute('color', new THREE.BufferAttribute(lc, 3)); water.setAttribute('color', new THREE.BufferAttribute(wc, 4))
  const landMesh = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
  const waterMesh = new THREE.Mesh(water, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.25, metalness: 0.1 }))
  landMesh.frustumCulled = waterMesh.frustumCulled = false; scene.add(landMesh, waterMesh)
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 1.5, 1.5), new THREE.MeshStandardMaterial(), HOUSES.length); houses.frustumCulled = false; scene.add(houses)
  const col = new THREE.Color(), low = new THREE.Color('#7f9f5a'), high = new THREE.Color('#c9b78d'), shallow = new THREE.Color('#7cc9e8'), deep = new THREE.Color('#0e4a80')
  let ver = -1; const m4 = new THREE.Matrix4()
  const paintLand = () => {
    const p = land.attributes.position as THREE.BufferAttribute
    for (let c = 0; c < NX * NY; c++) {
      const i = c % NX, z = v.sw.z[c]; p.setY(c, z * VZ)
      if (v.levees.has(c)) col.set('#d9622b'); else if (i === DAM || i === DAM + 1) col.set('#8d9299'); else col.copy(low).lerp(high, Math.min(1, Math.max(0, (z - 40 + 0.24 * i) / 32)))
      col.toArray(lc, c * 3)
    }
    p.needsUpdate = true; land.attributes.color.needsUpdate = true; land.computeVertexNormals(); land.computeBoundingSphere()
  }
  const size = () => { const w = host.clientWidth, h = host.clientHeight; r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() }
  const ro = new ResizeObserver(size); ro.observe(host); size()
  const ray = new THREE.Raycaster(); let paint = false, down = false
  const hit = (e: PointerEvent) => {
    const b = r.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam)
    const q = ray.intersectObject(landMesh)[0]; if (q) onPaint(Math.round(q.point.x + NX / 2), Math.round(q.point.z + NY / 2))
  }
  const pd = (e: PointerEvent) => { if (paint) { down = true; hit(e) } }, pm = (e: PointerEvent) => { if (paint && down) hit(e) }, pu = () => { down = false }
  r.domElement.addEventListener('pointerdown', pd); r.domElement.addEventListener('pointermove', pm); addEventListener('pointerup', pu)
  return {
    setPaint(b: boolean) { paint = b; ctl.enabled = !b },
    draw() {
      if (ver !== v.version) { paintLand(); ver = v.version }
      const p = water.attributes.position as THREE.BufferAttribute
      for (let c = 0; c < NX * NY; c++) {
        const h = v.sw.h[c], wet = h > 0.05
        p.setY(c, (v.sw.z[c] + (wet ? h : -1.5)) * VZ)
        col.copy(shallow).lerp(deep, Math.min(1, h / 14)).toArray(wc, c * 4); wc[c * 4 + 3] = wet ? Math.min(0.93, 0.6 + h / 12) : 0
      }
      p.needsUpdate = true; water.attributes.color.needsUpdate = true; water.computeVertexNormals()
      HOUSES.forEach((b, k) => { m4.makeTranslation(b.i - NX / 2, v.sw.z[b.c] * VZ + 0.7, b.j - NY / 2); houses.setMatrixAt(k, m4); houses.setColorAt(k, col.set(v.hit.has(b.c) ? '#c8202f' : '#fffaf0')) })
      houses.instanceMatrix.needsUpdate = true; if (houses.instanceColor) houses.instanceColor.needsUpdate = true
      ctl.update(); r.render(scene, cam)
    },
    dispose() { ro.disconnect(); removeEventListener('pointerup', pu); ctl.dispose(); r.dispose(); r.domElement.remove() },
  }
}
