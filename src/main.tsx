import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createScene } from './scene'
import { validate } from './solver'
import { Valley, HOUSES, type Settings, type Stats } from './valley'
import './style.css'

const START: Settings = { depth: 22, breach: 160, manning: 0.035 }
const clock = (t: number | null) => t === null ? 'not reached' : `${Math.floor(t / 60)} min ${String(Math.floor(t % 60)).padStart(2, '0')} s`

function Slider(p: { label: string; value: number; min: number; max: number; step: number; unit: string; set: (n: number) => void }) {
  return <label className="slider"><span>{p.label}<b>{p.value} {p.unit}</b></span>
    <input type="range" aria-label={p.label} min={p.min} max={p.max} step={p.step} value={p.value} onChange={e => p.set(+e.target.value)} /></label>
}

function Check() {
  const [wet, setWet] = useState(false)
  const { pts, err } = useMemo(() => validate(10, wet ? 2 : 0), [wet])
  const path = (k: 'h' | 'exact') => pts.map((p, i) => `${i ? 'L' : 'M'}${(40 + (p.x + 1000) * 0.28).toFixed(1)},${(150 - p[k] * 13).toFixed(1)}`).join('')
  return <section className="check" aria-labelledby="ck"><h2 id="ck">Is the solver right?</h2>
    <p>The same code runs a 1D dam break that has an exact answer. Your browser just computed this one.</p>
    <div className="row"><button aria-pressed={!wet} onClick={() => setWet(false)}>Dry bed (Ritter)</button><button aria-pressed={wet} onClick={() => setWet(true)}>Wet bed (Stoker)</button></div>
    <svg viewBox="0 0 610 180" role="img" aria-label={`Water depth 30 seconds after the break. Mean error ${(err * 100).toFixed(2)} percent.`}>
      {[0, 5, 10].map(y => <g key={y}><line x1="40" x2="600" y1={150 - y * 13} y2={150 - y * 13} stroke="#cfc8b8" /><text x="32" y={154 - y * 13} textAnchor="end">{y} m</text></g>)}
      <path d={path('exact')} fill="none" stroke="#b3461a" strokeWidth="6" opacity=".45" /><path d={path('h')} fill="none" stroke="#12395b" strokeWidth="2" />
      <text x="40" y="173">-1000 m</text><text x="320" y="173" textAnchor="middle">dam</text><text x="600" y="173" textAnchor="end">+1000 m</text></svg>
    <p className="key"><i className="a" />exact <i className="b" />BreachLab <strong>mean error {(err * 100).toFixed(2)}%</strong></p></section>
}

function App() {
  const host = useRef<HTMLDivElement>(null), valley = useRef<Valley>(null!)
  valley.current ??= new Valley(START)
  const scene = useRef<ReturnType<typeof createScene> | null>(null), play = useRef(false)
  const [set, setSet] = useState(START), [running, setRunning] = useState(false), [broken, setBroken] = useState(false), [paint, setPaint] = useState(false)
  const [levees, setLevees] = useState(0), [st, setSt] = useState<Stats>(() => valley.current.stats()), [prev, setPrev] = useState<(Stats & { levees: number }) | null>(null), [noGl, setNoGl] = useState(false)
  play.current = running
  useEffect(() => {
    const v = valley.current
    try { scene.current = createScene(host.current!, v, (i, j) => { v.addLevee(i, j); setLevees(v.levees.size) }) } catch { setNoGl(true) }
    let id = 0, last = performance.now(), n = 0
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      if (play.current) { v.advance(dt * 30); if (n % 8 === 0) setSt(v.stats()); if (v.sw.time > 900) setRunning(false) }
      n++; scene.current?.draw(); id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(id); scene.current?.dispose() }
  }, [])
  useEffect(() => scene.current?.setPaint(paint), [paint])
  const reset = (s = set) => {
    const v = valley.current
    if (v.broken && v.sw.time > 30) setPrev({ ...v.stats(), levees: v.levees.size })
    v.reset(s); setSet(s); setRunning(false); setBroken(false); setSt(v.stats())
  }
  const change = (p: Partial<Settings>) => reset({ ...set, ...p })
  const rows: [string, (s: Stats) => string][] = [['Flood reaches town', s => clock(s.arrival)], ['Buildings flooded', s => `${s.flooded} of ${HOUSES.length}`], ['Deepest water in town', s => `${s.peakDepth.toFixed(1)} m`], ['Fastest water in town', s => `${s.peakSpeed.toFixed(1)} m/s`]]
  return <main>
    <div className="view" ref={host} role="img" aria-label="3D view of a river valley with a dam, a town and flood water" />
    {noGl && <p className="nogl" role="alert">WebGL is off in this browser, so the 3D view is hidden. The numbers still work.</p>}
    <header><h1>BreachLab</h1><p>Break the dam. Protect the town.</p></header>
    <aside tabIndex={0} role="region" aria-label="Controls and results">
      <div className="row">
        {!broken ? <button className="go" onClick={() => { valley.current.break(); setBroken(true); setRunning(true); setPaint(false) }}>Break the dam</button>
          : <button className="go" onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Resume'}</button>}
        <button onClick={() => reset()}>Reset valley</button></div>
      <h2>Levees <small>10 m high</small></h2>
      <div className="row"><button aria-pressed={paint} onClick={() => setPaint(!paint)}>{paint ? 'Done drawing' : 'Draw a levee'}</button>
        <button onClick={() => { valley.current.townLevee(); setLevees(valley.current.levees.size) }}>Shield the town</button>
        <button disabled={!levees} onClick={() => { valley.current.levees.clear(); setLevees(0); reset() }}>Clear</button></div>
      {paint && <p>Drag on the ground to raise a wall. The camera is locked while you draw.</p>}
      <h2>Results <small>{clock(st.t)} simulated, 30x speed</small></h2>
      <table><thead><tr><th scope="col">Measure</th><th scope="col">This run</th><th scope="col">Last run</th></tr></thead>
        <tbody>{rows.map(([l, f]) => <tr key={l}><th scope="row">{l}</th><td>{f(st)}</td><td>{prev ? f(prev) : '-'}</td></tr>)}
          <tr><th scope="row">Levee cells</th><td>{levees}</td><td>{prev ? prev.levees : '-'}</td></tr></tbody></table>
      <p>Water volume error: {(st.massErr * 100).toFixed(4)}%</p>
      <h2>Scenario</h2>
      <Slider label="Reservoir depth" value={set.depth} min={10} max={30} step={1} unit="m" set={depth => change({ depth })} />
      <Slider label="Breach width" value={set.breach} min={40} max={400} step={40} unit="m" set={breach => change({ breach })} />
      <Slider label="Ground roughness (Manning n)" value={set.manning} min={0.02} max={0.1} step={0.005} unit="" set={manning => change({ manning })} />
      <Check />
      <p>Synthetic valley for learning. Not for real evacuation planning.</p>
    </aside></main>
}
createRoot(document.getElementById('root')!).render(<App />)
