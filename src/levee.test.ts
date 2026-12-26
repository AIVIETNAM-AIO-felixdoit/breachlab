import { expect, test } from 'vitest'
import { Valley } from './valley'
const s = { depth: 22, breach: 160, manning: 0.035 }
const run = (v: Valley, t: number) => { while (v.sw.time < t) v.advance(2) }

test('town levee reduces flooded buildings', () => {
  const a = new Valley(s), b = new Valley(s); b.townLevee(); a.break(); b.break(); run(a, 400); run(b, 400)
  console.log('no levee', a.stats(), 'levee', b.stats()); expect(b.hit.size).toBeLessThan(a.hit.size)
})
