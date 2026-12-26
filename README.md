![Blue and white tile painting of a broken dam, with an orange levee keeping the flood out of a village](docs/banner.jpg)

# BreachLab

**BreachLab breaks a dam in your browser and shows when the flood reaches town, and whether your levee holds.**

[![Live demo](https://img.shields.io/badge/demo-live-a83a10)](https://aivietnam-aio-felixdoit.github.io/breachlab/) [![Demo video](https://img.shields.io/badge/video-1%20min%2041%20s-c4302b?logo=youtube&logoColor=white)](https://youtu.be/LrYUio8GaI0) ![TypeScript](https://img.shields.io/badge/TypeScript-solver-3178c6?logo=typescript&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-3D-black?logo=threedotjs) [![MIT](https://img.shields.io/badge/license-MIT-12395b)](LICENSE)

- **[Live demo](https://aivietnam-aio-felixdoit.github.io/breachlab/)**: runs in the browser, no install
- **[Demo video](https://youtu.be/LrYUio8GaI0)** (1 min 41 s)
- Built for the Computational Science Challenge 2026 on Devpost

## The problem

In the default scenario a 160 m breach opens under 22 m of water. The flood reaches town, about 1.4 km away, in 2 min 23 s and floods 20 of 48 buildings. Add the preset levee and none flood. Those outcomes are hard to guess, and hydraulic software takes time to learn. BreachLab lets a student test the idea in seconds.

| No levee | With levee | Solver check |
|---|---|---|
| ![Flooded town](docs/02-flood.png) | ![Protected town](docs/04-protected.png) | ![Exact solution comparison](docs/05-validation.png) |

## Use it

1. Set the reservoir depth, breach width and ground roughness.
2. Draw a levee on the ground, or press Shield the town.
3. Break the dam and watch the flood at 30x speed.
4. Reset, change something, and compare with your last run.

## The science

The solver ([src/solver.ts](src/solver.ts)) integrates the 2D shallow-water (Saint-Venant) equations on a 160 x 100 grid of 20 m cells. It is a first-order finite-volume scheme with an HLL Riemann flux, hydrostatic reconstruction over uneven ground (Audusse et al., 2004), semi-implicit Manning friction and a CFL-limited time step.

## Tests

`npm test` runs six tests: Ritter's dry-bed and Stoker's wet-bed exact dam-break solutions (mean error under 2% each), smaller error on a finer grid, a lake that stays at rest over a bump, conservation of water volume, and the levee scenario. All six pass. `node scripts/check.mjs` runs axe on six screens against the preview server and needs Chrome.

## Run it

Needs Node 22.

```
npm install
npm run dev
npm test
npm run build && npm run preview
```

## Limits

- **Synthetic valley.** The terrain and town are generated, so this is for learning and not for evacuation planning.
- **Instant breach.** Real dams erode over minutes or hours.
- **Simple walls and buildings.** Levees never fail, and buildings do not block water.

## What's next

1. Load real elevation data.
2. Model a breach that grows with time.
3. Move the solver to WebGPU for finer grids.

## Credits

React, Three.js, Vite, Vitest, Playwright and axe-core. MIT license.
