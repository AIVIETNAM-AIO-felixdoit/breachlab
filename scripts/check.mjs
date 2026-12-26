import { chromium } from 'playwright'
import Axe from '@axe-core/playwright'
import { mkdirSync } from 'fs'
mkdirSync('shots', { recursive: true })
const url = process.argv[2] ?? 'http://localhost:4173', b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11'] })
const errs = []
let bad = 0
async function open() {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 960 }, bypassCSP: true }), p = await ctx.newPage()
  p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(String(e)))
  await p.goto(url); await p.waitForTimeout(800)
  return { p, click: n => p.getByRole('button', { name: n }).click(), scan: async n => {
    const r = await new Axe({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze(); bad += r.violations.length
    console.log(n, r.violations.length, r.violations.map(v => v.id + ' ' + v.nodes[0].html.slice(0, 90))); await p.screenshot({ path: `shots/${n}.png` })
  } }
}
async function flood() {
  const { p, click, scan } = await open()
  await scan('01-valley'); await click('Break the dam'); await p.waitForTimeout(13000); await click('Pause'); await scan('02-flood')
  console.log(await p.locator('table').innerText())
  await click('Wet bed (Stoker)'); await p.getByText('mean error').scrollIntoViewIfNeeded(); await scan('05-validation')
}
async function levee() {
  const { p, click, scan } = await open()
  await click('Shield the town'); await click('Draw a levee'); await p.mouse.move(500, 600); await p.mouse.down(); await p.mouse.move(560, 640, { steps: 5 }); await p.mouse.up()
  await scan('03-levee'); await click('Done drawing'); await click('Clear'); await click('Shield the town')
  await click('Break the dam'); await p.waitForTimeout(13000); await click('Pause'); await scan('04-protected')
  console.log(await p.locator('table').innerText()); await click('Reset valley')
  await p.setViewportSize({ width: 390, height: 844 }); await scan('06-mobile')
}
await Promise.all([flood(), levee()])
console.log('violations', bad, 'console errors', errs); await b.close(); process.exit(bad || errs.length ? 1 : 0)
