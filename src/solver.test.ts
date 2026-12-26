import { expect, test } from 'vitest'
import { ShallowWater, validate } from './solver'

test('Ritter dry-bed dam break within 2%', () => expect(validate(10, 0).err).toBeLessThan(0.02))
test('Stoker wet-bed dam break within 2%', () => expect(validate(10, 2).err).toBeLessThan(0.02))
test('error shrinks when the grid is refined', () => expect(validate(10, 2, 800).err).toBeLessThan(validate(10, 2, 200).err * 0.6))
test('lake at rest over a bump stays at rest', () => {
  const w = new ShallowWater(40, 30, 10)
  for (let c = 0; c < 1200; c++) { w.z[c] = 6 * Math.exp(-(((c % 40) - 15) ** 2 + (Math.floor(c / 40) - 15) ** 2) / 30); w.h[c] = Math.max(0, 4 - w.z[c]) }
  for (let j = 0; j < 30; j++) { w.z[j * 40 + 39] = 9; w.h[j * 40 + 39] = 0 }
  for (let k = 0; k < 300; k++) w.step(w.stableDt())
  expect(Math.max(...w.hu.map(Math.abs), ...w.hv.map(Math.abs))).toBeLessThan(1e-9)
})
