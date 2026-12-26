/** 2D shallow-water equations: finite volume, HLL flux, hydrostatic
 *  reconstruction (Audusse et al. 2004), semi-implicit Manning friction. */
export const G = 9.81
const DRY = 1e-3

export class ShallowWater {
  h: Float64Array; hu: Float64Array; hv: Float64Array; z: Float64Array
  private dh: Float64Array; private du: Float64Array; private dv: Float64Array
  private f = new Float64Array(3)
  time = 0
  /** Volume that left through the open downstream edge, m^3 */
  outflow = 0
  constructor(readonly nx: number, readonly ny: number, readonly dx: number, public manning = 0) {
    const n = nx * ny
    this.h = new Float64Array(n); this.hu = new Float64Array(n); this.hv = new Float64Array(n); this.z = new Float64Array(n)
    this.dh = new Float64Array(n); this.du = new Float64Array(n); this.dv = new Float64Array(n)
  }
  volume() { let s = 0; for (const v of this.h) s += v; return s * this.dx * this.dx }

  stableDt(cfl = 0.45) {
    let m = 1e-6
    for (let i = 0; i < this.h.length; i++) {
      const h = this.h[i]
      if (h > DRY) m = Math.max(m, (Math.abs(this.hu[i]) + Math.abs(this.hv[i])) / h + 2 * Math.sqrt(G * h))
    }
    return Math.min(1, cfl * this.dx * (this.ny > 1 ? 1 : 2) / m)
  }

  /** HLL flux for normal velocity u and transverse velocity v */
  private hll(hl: number, ul: number, vl: number, hr: number, ur: number, vr: number) {
    const f = this.f
    if (hl <= 0 && hr <= 0) { f[0] = f[1] = f[2] = 0; return }
    const cl = Math.sqrt(G * hl), cr = Math.sqrt(G * hr)
    const sl = hl <= 0 ? ur - 2 * cr : hr <= 0 ? ul - cl : Math.min(ul - cl, ur - cr)
    const sr = hr <= 0 ? ul + 2 * cl : hl <= 0 ? ur + cr : Math.max(ul + cl, ur + cr)
    const ql = hl * ul, qr = hr * ur
    const pl = ql * ul + G * hl * hl / 2, pr = qr * ur + G * hr * hr / 2
    if (sl >= 0) { f[0] = ql; f[1] = pl }
    else if (sr <= 0) { f[0] = qr; f[1] = pr }
    else {
      f[0] = (sr * ql - sl * qr + sl * sr * (hr - hl)) / (sr - sl)
      f[1] = (sr * pl - sl * pr + sl * sr * (qr - ql)) / (sr - sl)
    }
    f[2] = f[0] * (f[0] > 0 ? vl : vr)
  }

  private face(a: number, b: number, n: Float64Array, t: Float64Array, dn: Float64Array, dt_: Float64Array) {
    const { h, z, dh, f } = this
    const ha = h[a], hb = h[b]
    if (ha <= DRY && hb <= DRY) return
    const zf = Math.max(z[a], z[b])
    const hl = Math.max(0, ha + z[a] - zf), hr = Math.max(0, hb + z[b] - zf)
    const ia = ha > DRY ? 1 / ha : 0, ib = hb > DRY ? 1 / hb : 0
    this.hll(hl, n[a] * ia, t[a] * ia, hr, n[b] * ib, t[b] * ib)
    dh[a] -= f[0]; dh[b] += f[0]
    dn[a] -= f[1] + G / 2 * (ha * ha - hl * hl)
    dn[b] += f[1] + G / 2 * (hb * hb - hr * hr)
    dt_[a] -= f[2]; dt_[b] += f[2]
  }

  step(dt: number) {
    const { nx, ny, h, hu, hv, dh, du, dv, dx } = this
    dh.fill(0); du.fill(0); dv.fill(0)
    for (let j = 0; j < ny; j++) {
      const r = j * nx
      for (let i = 0; i < nx - 1; i++) this.face(r + i, r + i + 1, hu, hv, du, dv)
      du[r] += G / 2 * h[r] * h[r]                       // left wall
      const e = r + nx - 1                               // open right edge
      if (h[e] > DRY) {
        const u = Math.max(0, hu[e] / h[e])
        dh[e] -= h[e] * u; du[e] -= h[e] * u * u + G / 2 * h[e] * h[e]; dv[e] -= u * hv[e]
        this.outflow += h[e] * u * dt * dx
      }
    }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny - 1; j++) this.face(j * nx + i, (j + 1) * nx + i, hv, hu, dv, du)
      const b = (ny - 1) * nx + i
      dv[i] += G / 2 * h[i] * h[i]; dv[b] -= G / 2 * h[b] * h[b]
    }
    const k = dt / dx, n2 = this.manning ** 2
    for (let c = 0; c < h.length; c++) {
      h[c] = Math.max(0, h[c] + k * dh[c])
      if (h[c] <= DRY) { hu[c] = hv[c] = 0; continue }
      hu[c] += k * du[c]; hv[c] += k * dv[c]
      if (n2 > 0) {
        const d = 1 + dt * G * n2 * Math.hypot(hu[c], hv[c]) / Math.pow(h[c], 7 / 3)
        hu[c] /= d; hv[c] /= d
      }
    }
    this.time += dt
  }
}

/** Exact dam-break depth at x (dam at 0): Ritter (dry bed) or Stoker (wet bed). */
export function exactDamBreak(x: number, t: number, hl: number, hr: number) {
  const c = Math.sqrt(G * hl), xi = x / t
  const fan = () => (2 * c - xi) ** 2 / (9 * G)
  if (hr <= 0) return xi <= -c ? hl : xi >= 2 * c ? 0 : fan()
  let lo = hr, hi = hl
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2
    if (2 * (c - Math.sqrt(G * m)) > (m - hr) * Math.sqrt(G / 2 * (1 / m + 1 / hr))) lo = m; else hi = m
  }
  const hm = (lo + hi) / 2, um = 2 * (c - Math.sqrt(G * hm)), s = hm * um / (hm - hr)
  return xi <= -c ? hl : xi < um - Math.sqrt(G * hm) ? fan() : xi < s ? hm : hr
}

export function validate(hl: number, hr: number, n = 400, t = 30) {
  const L = 2000, s = new ShallowWater(n, 1, L / n)
  for (let i = 0; i < n; i++) s.h[i] = i < n / 2 ? hl : hr
  while (s.time < t - 1e-9) s.step(Math.min(s.stableDt(), t - s.time))
  const pts = Array.from(s.h, (h, i) => { const x = (i + 0.5) * L / n - L / 2; return { x, h, exact: exactDamBreak(x, t, hl, hr) } })
  const err = pts.reduce((a, p) => a + Math.abs(p.h - p.exact), 0) / pts.reduce((a, p) => a + p.exact, 0)
  return { pts, err }
}
