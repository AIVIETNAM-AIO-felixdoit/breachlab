import { ShallowWater } from './solver'
export const NX = 160, NY = 100, DX = 20, DAM = 40, LEVEE = 10
const centre = (i: number) => 48 + 9 * Math.sin((i - DAM) / 20)
const ground = (i: number, j: number) => {
  const d = j - centre(i)
  return 40 - 0.24 * i + 0.02 * d * d - 3 * Math.exp(-((d / 2.5) ** 2)) + 0.7 * Math.sin(i / 5) * Math.cos(j / 6)
}
export const DAM_BASE = ground(DAM, 48)
export const HOUSES = Array.from({ length: 48 }, (_, k) => {
  const i = 113 + (k % 8) * 2, j = 54 + Math.floor(k / 8) * 3
  return { i, j, c: j * NX + i }
})
const TOWN = HOUSES.map(h => h.c)
export interface Settings { depth: number; breach: number; manning: number }
export interface Stats { t: number; arrival: number | null; peakDepth: number; peakSpeed: number; flooded: number; massErr: number }

export class Valley {
  sw: ShallowWater; broken = false; levees = new Set<number>()
  arrival: number | null = null; peakDepth = 0; peakSpeed = 0; hit = new Set<number>(); v0 = 1; version = 0
  constructor(public s: Settings) { this.sw = this.build() }
  private build() {
    const sw = new ShallowWater(NX, NY, DX, this.s.manning), level = DAM_BASE + this.s.depth
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const c = j * NX + i, g = ground(i, j)
      sw.z[c] = g + (this.levees.has(c) ? LEVEE : 0)
      if (i < DAM) sw.h[c] = Math.max(0, level - g)
      if (i === DAM || i === DAM + 1) sw.z[c] = Math.max(g, level + 3)
    }
    this.v0 = sw.volume(); return sw
  }
  reset(s = this.s) {
    this.s = s; this.sw = this.build(); this.broken = false; this.arrival = null
    this.peakDepth = this.peakSpeed = 0; this.hit.clear(); this.version++
  }
  break() {
    if (this.broken) return
    const half = this.s.breach / DX / 2
    for (let j = 0; j < NY; j++) if (Math.abs(j + 0.5 - centre(DAM)) <= half)
      for (const i of [DAM, DAM + 1]) this.sw.z[j * NX + i] = ground(i, j)
    this.broken = true; this.version++
  }
  addLevee(i: number, j: number) {
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      const c = b * NX + a
      if (a <= DAM + 2 || a >= NX || b < 0 || b >= NY || this.levees.has(c) || this.sw.h[c] > 0.01) continue
      this.levees.add(c); this.sw.z[c] += LEVEE
    }
    this.version++
  }
  townLevee() {
    for (let j = 50; j <= 80; j++) this.addLevee(109, j)
    for (let i = 109; i <= 131; i++) this.addLevee(i, 50)
  }
  advance(seconds: number) {
    const end = this.sw.time + seconds
    for (let n = 0; n < 14 && this.sw.time < end - 1e-9; n++) {
      this.sw.step(Math.min(this.sw.stableDt(), end - this.sw.time))
      for (const c of TOWN) {
        const h = this.sw.h[c]
        if (h < 0.1) continue
        this.arrival ??= this.sw.time
        this.peakDepth = Math.max(this.peakDepth, h)
        this.peakSpeed = Math.max(this.peakSpeed, Math.hypot(this.sw.hu[c], this.sw.hv[c]) / h)
        if (h >= 0.5) this.hit.add(c)
      }
    }
  }
  stats(): Stats {
    return { t: this.sw.time, arrival: this.arrival, peakDepth: this.peakDepth, peakSpeed: this.peakSpeed, flooded: this.hit.size,
      massErr: Math.abs(this.sw.volume() + this.sw.outflow - this.v0) / this.v0 }
  }
}
