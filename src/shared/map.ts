export type Point = { x: number; z: number };
export const pt = (x: number, z: number): Point => ({ x, z });
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const SIDE = 31,
  CELL = 2,
  EDGE = ((SIDE - 1) / 2) * CELL;
export const cells = Array.from({ length: SIDE * SIDE }, (_, i) =>
  pt((i % SIDE) * CELL - EDGE, Math.floor(i / SIDE) * CELL - EDGE),
);
export function index(p: Point) {
  const x = Math.round((p.x + EDGE) / CELL),
    z = Math.round((p.z + EDGE) / CELL);
  return x >= 0 && x < SIDE && z >= 0 && z < SIDE ? z * SIDE + x : -1;
}
export const home = index(pt(0, 0));
export const castleTiles = cells.flatMap(({ x, z }, i) =>
  Math.max(Math.abs(x), Math.abs(z)) <= 2 ? [i] : [],
);
export const gates = ['West', 'North', 'East', 'South'];
export function entry(side: number, lane: number) {
  const n = lane * CELL;
  return index([pt(-EDGE, n), pt(n, -EDGE), pt(EDGE, n), pt(n, EDGE)][side]);
}
export const portals = gates.flatMap((_, s) => [-2, -1, 0, 1, 2].map((lane) => entry(s, lane)));
export function fronts(wave: number) {
  const n = wave - 1;
  if (wave < 3) return [n];
  if (wave < 5) return [n % 4, (n + 2) % 4];
  if (wave < 8) return [n % 4, (n + 1) % 4, (n + 3) % 4];
  return [0, 1, 2, 3];
}
export type Terrain = 'pine' | 'oak' | 'stone' | 'water';
export function random(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
const rng = random(5721);
export const land = new Map<number, Terrain>();
for (const [i, p] of cells.entries()) {
  const x = Math.abs(p.x),
    z = Math.abs(p.z);
  if (portals.includes(i) || Math.min(x, z) <= 2 || Math.max(x, z) < 9) continue;
  const pond = [pt(17, 13), pt(-15, -19), pt(21, -17), pt(-21, 15)].some(
    (a) => distance(p, a) < 3.6,
  );
  if (pond) land.set(i, 'water');
  else if (rng() < (Math.max(x, z) >= 28 ? 0.35 : 0.094))
    land.set(i, rng() > 0.36 ? 'pine' : rng() > 0.5 ? 'oak' : 'stone');
}
for (const [x, z, k] of [
  [-10, -6, 'pine'],
  [-8, -6, 'oak'],
  [-12, 4, 'pine'],
  [-10, 6, 'stone'],
  [8, 6, 'pine'],
  [10, -4, 'pine'],
  [6, -6, 'oak'],
  [-12, -4, 'pine'],
  [8, -4, 'pine'],
  [10, 4, 'oak'],
  [6, 8, 'pine'],
  [-6, -6, 'pine'],
  [4, -8, 'pine'],
  [-4, 8, 'pine'],
  [-6, 8, 'stone'],
] as const)
  land.set(index(pt(x, z)), k);
const adjacent = cells.map(({ x, z }) =>
  [pt(x - CELL, z), pt(x + CELL, z), pt(x, z - CELL), pt(x, z + CELL)]
    .map(index)
    .filter((i) => i >= 0 && !land.has(i)),
);
// One reverse flood fill serves the entire horde. Normal steps cost 1.
// A breach costs more than any open detour, so even a long maze works.
export function field(buildings: { spot: number }[], goal?: number) {
  const cost = new Int32Array(cells.length).fill(1);
  for (const t of buildings) cost[t.spot] = goal === undefined ? cells.length : InfinityCost;
  if (goal !== undefined) for (const i of castleTiles) cost[i] = InfinityCost;
  const dist = new Int32Array(cells.length).fill(InfinityCost);
  const next = new Int32Array(cells.length).fill(-1);
  const queue = goal === undefined ? [...castleTiles] : [goal];
  for (const i of queue) dist[i] = 0;
  for (let n = 0; n < queue.length; n++) {
    const i = queue[n];
    for (const j of adjacent[i]) {
      const v = dist[i] + cost[j];
      if (dist[j] <= v) continue;
      dist[j] = v;
      next[j] = i;
      queue.push(j);
    }
  }
  return { next, dist };
}
const InfinityCost = 10000000;
export function path(start: number, next: Int32Array) {
  const steps: number[] = [];
  for (let i = next[start]; i >= 0 && steps.length < cells.length; i = next[i]) steps.push(i);
  return steps;
}

// Fill isolated edge pockets, so every patch of grass is reachable at the start.
const reachable = field([]).dist;
for (let i = 0; i < cells.length; i++)
  if (reachable[i] === InfinityCost && !land.has(i)) land.set(i, 'stone');
