import { expect, test } from 'vitest';
import {
  advance,
  allowance,
  apply,
  blocked,
  castleTiles,
  cells,
  count,
  entry,
  field,
  fronts,
  GRACE,
  HEARTS,
  index,
  initial,
  land,
  online,
  path,
  portals,
  pt,
  seat,
  SEATS,
  spawn,
  STEP,
  type Action,
  type Tower,
} from '../src/shared/game';

function make() {
  const w = initial(100000);
  const a = seat(w, 'Ana', w.time)!;
  let id = 0;
  function act(action: Action, player = a) {
    return apply(w, player, { id: 'order' + ++id, run: w.run, wave: w.wave, action });
  }
  function run(seconds: number) {
    for (let j = 0; j < seconds; j++) {
      for (const p of w.players) p.seen = w.time;
      advance(w, w.time + 1000);
    }
  }
  return { w, a, act, run };
}
const wall = (spot: number): Tower => ({
  spot,
  kind: 'wall',
  owner: 'Bob',
  hp: 200,
  id: spot,
  kills: 0,
  ready: 0,
  paid: 8,
  level: 1,
});

test('every landing and patch of open ground has a route to the keep', () => {
  const { next, dist } = field(initial(0).towers);
  for (const i of cells.keys()) if (!land.has(i)) expect(dist[i]).toBeLessThan(10000);
  for (const i of portals) {
    expect(land.has(i)).toBe(false);
    const route = path(i, next);
    expect(castleTiles).toContain(route.at(-1));
    expect(route.some((j) => land.has(j))).toBe(false);
  }
  expect(fronts(8)).toHaveLength(4);
  for (const wave of [1, 2, 5, 12, 26]) {
    for (let i = 0; i < count(wave); i++) expect(portals).toContain(spawn(wave, i));
  }
});
test('a wall diverts the actual field, and sale reopens the route', () => {
  const { w, act } = make();
  const west = entry(0, 0),
    spot = index(pt(-12, 0));
  const route = () => path(west, field(w.towers).next);
  const before = route();
  expect(before).toContain(spot);
  expect(act({ type: 'build', kind: 'wall', spot })).toBeUndefined();
  expect(route()).not.toContain(spot);
  expect(route().length).toBeGreaterThan(before.length);
  expect(act({ type: 'sell', id: w.towers.at(-1)!.id, level: 1 })).toBeUndefined();
  expect(route()).toEqual(before);
});
test('a sealed perimeter is breached instead of locking the next wave', () => {
  const { w, act, run, a } = make();
  a.x = 8;
  a.z = 8;
  a.target = pt(8, 8);
  w.towers = cells.flatMap((p, i) =>
    Math.max(Math.abs(p.x), Math.abs(p.z)) === 4 ? [wall(i)] : [],
  );
  const size = w.towers.length;
  act({ type: 'start' });
  run(45);
  expect(w.towers.length).toBeLessThan(size);
  expect(w.life).toBeLessThan(HEARTS);
  expect(w.phase).toBe('build');
});
test('knights route around terrain and cannot walk through the castle', () => {
  const { w, act, run, a } = make();
  expect(act({ type: 'move', point: pt(0, 0) })).toBeTruthy();
  expect(act({ type: 'move', point: pt(6, -4) })).toBeUndefined();
  expect(a.route.some((i) => castleTiles.includes(i) || land.has(i))).toBe(false);
  run(5);
  expect(a).toMatchObject({ x: 6, z: -4 });
  expect(blocked(w, index(a))).toBeTruthy();
});
test('two players racing for a tile only spend once, and cannot sell a teammate’s defense', () => {
  const { w, a, act } = make(),
    b = seat(w, 'Brynn', w.time)!;
  const spot = index(pt(-10, 0));
  const start = w.gold;
  const purchase: Action = { type: 'build', spot, kind: 'ranger' };
  expect(act(purchase)).toBeUndefined();
  expect(act(purchase, b)).toMatch(/taken/);
  expect(allowance(a)).toBe(0);
  expect(allowance(b)).toBe(60);
  expect(act({ type: 'sell', id: w.towers.at(-1)!.id, level: 1 }, b)).toBeTruthy();
  expect(w.gold).toBe(start - 60);
  expect(act({ type: 'build', kind: 'wall', spot: index(pt(-10, 2)) })).toMatch(/spending power/);
  expect(w.gold).toBe(start - 60);
});
test('a purchase also requires enough shared gold even when both limits allow it', () => {
  const { w, a, act } = make(),
    b = seat(w, 'Brynn', w.time)!;
  w.gold = 61;
  expect(act({ type: 'build', kind: 'ranger', spot: index(pt(-8, 0)) })).toBeUndefined();
  expect(act({ type: 'build', kind: 'ranger', spot: index(pt(8, 0)) }, b)).toMatch(/treasury/);
  expect([w.gold, allowance(a), allowance(b)]).toEqual([1, 0, 60]);
});
test('a knight earns only effective damage and a clear bonus, idle players do not', () => {
  const { w, a, act, run } = make();
  const b = seat(w, 'Bea', w.time)!;
  w.towers = [];
  b.x = 20;
  b.z = 16;
  b.target = pt(20, 16);
  act({ type: 'start' });
  advance(w, w.time + STEP);
  const first = w.enemies[0];
  expect(act({ type: 'meteor', point: pt(20, 20) })).toMatch(/closer/);
  expect(act({ type: 'meteor', point: pt(first.x, first.z) })).toBeUndefined();
  expect(a.credit).toBe(600 + first.max);
  expect(act({ type: 'meteor', point: pt(first.x, first.z) })).toMatch(/ready/);
  run(32);
  expect(w.best).toBe(1);
  expect(allowance(a)).toBeGreaterThanOrEqual(103);
  expect(allowance(b)).toBe(60);
});
test('tower contribution restores buying power, never above the banked limit', () => {
  const { w, a, act, run } = make();
  act({ type: 'build', spot: index(pt(-12, 2)), kind: 'ranger' });
  expect(a.credit).toBe(0);
  act({ type: 'start' });
  run(30);
  expect(w.towers[1].kills).toBeGreaterThan(0);
  expect(allowance(a)).toBeGreaterThan(40);
  a.credit = 1790;
  act({ type: 'start' });
  run(30);
  expect(allowance(a)).toBeLessThanOrEqual(180);
});
test('rejoin works at capacity, and eviction cannot replenish a spent balance', () => {
  const { w, a, act } = make();
  for (let i = 1; i < SEATS; i++) seat(w, 'Peer' + i, w.time);
  expect(seat(w, 'Full', w.time)).toBeUndefined();
  expect(seat(w, a.name, w.time)).toBe(a);
  act({ type: 'build', kind: 'ranger', spot: index(pt(6, 2)) });
  advance(w, w.time + GRACE + 100);
  seat(w, 'New', w.time);
  const back = seat(w, a.name, w.time)!;
  expect(allowance(back)).toBe(0);
  expect(online(w)).toHaveLength(2);
});
test('an empty battle sleeps and does not simulate the entire absence', () => {
  const { w, act, a } = make();
  act({ type: 'start' });
  advance(w, w.time + 3600_000);
  expect(w.tick).toBe(8000 / STEP);
  expect(w.life).toBe(HEARTS);
  const pos = w.enemies[0].x;
  advance(w, w.time + 3600_000);
  expect(w.enemies[0].x).toBe(pos);
  seat(w, a.name, w.time);
  advance(w, w.time + 500);
  expect(w.enemies[0].x).toBeGreaterThan(pos);
});
test('fixed-step prediction matches a server catch-up after a JSON round trip', () => {
  const { w, act } = make();
  act({ type: 'start' });
  const clone = JSON.parse(JSON.stringify(w));
  for (let i = 0; i < 130; i++) advance(w, w.time + STEP);
  advance(clone, clone.time + 130 * STEP);
  expect(clone).toEqual(w);
});
test('large swarm finishes, record persists, and old actions cannot restart the new run', () => {
  const { w, a, act, run } = make();
  w.best = 17;
  w.wave = 25;
  w.towers = [];
  expect(count(w.wave)).toBe(400);
  act({ type: 'start' });
  run(7);
  expect(w.enemies.length).toBeGreaterThan(200);
  run(65);
  expect(w.phase).toBe('lost');
  expect(act({ type: 'restart' })).toBeUndefined();
  expect(w.best).toBe(17);
  expect(w.run).toBe(2);
  expect(apply(w, a, { id: 'oldrun1234', run: 1, wave: 1, action: { type: 'start' } })).toMatch(
    /moved on/,
  );
  expect(w.phase).toBe('build');
});
