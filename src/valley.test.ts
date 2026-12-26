import { expect, test } from 'vitest'
import { Valley } from './valley'
const s = { depth: 22, breach: 160, manning: 0.035 }
const run = (v: Valley, t: number) => { while (v.sw.time < t) v.advance(2) }

test('intact dam holds, and broken valley conserves mass', () => {
  const v = new Valley(s); run(v, 60); expect(v.arrival).toBeNull()
  v.break(); run(v, 400); console.log('open', v.stats()); expect(v.stats().massErr).toBeLessThan(1e-3); expect(v.arrival).not.toBeNull()
})
