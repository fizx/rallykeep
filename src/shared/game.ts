import {
  pt,
  cells,
  index,
  entry,
  field,
  fronts,
  distance,
  castleTiles,
  land,
  portals,
  path,
  type Point,
} from './map';
export * from './map';
export const types = ['ranger', 'cannon', 'frost', 'storm', 'wall'] as const;
export type Kind = (typeof types)[number];
export const towers = {
  wall: {
    name: 'Wall',
    cost: 8,
    damage: 0,
    range: 0,
    reload: 0,
    info: 'Diverts the swarm',
    color: '#f1ccb1',
  },
  ranger: {
    name: 'Archer',
    cost: 60,
    damage: 19,
    range: 6.8,
    reload: 10,
    info: 'Rapid arrows • single target',
    color: '#9cea56',
  },
  cannon: {
    name: 'Cannon',
    cost: 95,
    damage: 55,
    range: 5.85,
    reload: 31,
    info: 'Explosive shots • area damage',
    color: '#ff9963',
  },
  frost: {
    name: 'Frost',
    cost: 80,
    damage: 13,
    range: 5.8,
    reload: 17,
    info: 'Ice blast • slows groups 45%',
    color: '#74e5ff',
  },
  storm: {
    name: 'Storm',
    cost: 130,
    damage: 31,
    range: 6.1,
    reload: 18,
    info: 'Lightning • chains to 3 foes',
    color: '#d292ff',
  },
};
export type Tower = {
  id: number;
  spot: number;
  kind: Kind;
  owner: string;
  level: number;
  ready: number;
  paid: number;
  kills: number;
  hp: number;
};
export const upgradeCost = (t: Tower) =>
  Math.round(towers[t.kind].cost * (t.level === 1 ? 0.85 : 1.35));
export const range = (k: Kind, level = 1) => towers[k].range + (level - 1) * 0.38;
export const damage = (k: Kind, level = 1) =>
  Math.round(towers[k].damage * [1, 1.75, 2.9][level - 1]);
export const refund = (t: Tower) => Math.floor(t.paid * 0.75);
export const foes = {
  g: { name: 'Goblin', hp: 32, speed: 2.45, harm: 1 },
  w: { name: 'Wolf', hp: 29, speed: 3.8, harm: 1 },
  a: { name: 'Iron guard', hp: 94, speed: 1.95, harm: 2 },
  b: { name: 'Ogre king', hp: 405, speed: 1.56, harm: 8 },
};
export type Breed = keyof typeof foes;
export type Enemy = Point & {
  id: number;
  kind: Breed;
  hp: number;
  max: number;
  node: number;
  to: number;
  offset: Point;
  attack: number;
  d: number;
  chill: number;
  hit: number;
};
export const count = (wave: number) =>
  Math.min(400, 10 + Math.floor(3.2 * wave + 0.65 * wave * wave));
export const breed = (wave: number, i: number): Breed =>
  wave % 5 === 0 && i % 50 === 8
    ? 'b'
    : wave >= 3 && i % 6 === 4
      ? 'a'
      : wave >= 2 && i % 4 === 2
        ? 'w'
        : 'g';
export const durability = (t: Tower) => (t.kind === 'wall' ? 200 : 100 * t.level);
export function spawn(wave: number, i: number) {
  const sides = fronts(wave);
  return entry(sides[i % sides.length], [-1, 1, 0, -2, 2][Math.floor(i / sides.length) % 5]);
}
export const STEP = 50,
  HEARTS = 25,
  SEATS = 8,
  GRACE = 18000,
  METEOR = 240;
export type Player = Point & {
  credit: number;
  helped: boolean;
  name: string;
  slot: number;
  route: number[];
  target: Point;
  ping?: Point;
  until?: number;
  seen: number;
  ready: number;
  spell: number;
  kills: number;
  builds: number;
};
export type Phase = 'build' | 'battle' | 'lost';
export type Fx = Point & {
  id: number;
  at: number;
  type: Kind | 'bolt' | 'meteor' | 'build' | 'death' | 'leak' | 'reward';
  from?: Point;
  value?: number;
};
export type World = {
  run: number;
  rev: number;
  time: number;
  tick: number;
  seq: number;
  phase: Phase;
  wave: number;
  life: number;
  gold: number;
  players: Player[];
  towers: Tower[];
  enemies: Enemy[];
  effects: Fx[];
  next: number;
  spawned: number;
  power: number;
  kills: number;
  best: number;
  reserves: Record<string, number>;
  news: string;
  newsAt: number;
  requests: string[];
};
export type Action =
  | { type: 'build'; spot: number; kind: Kind }
  | { type: 'upgrade' | 'sell'; id: number; level: number }
  | { type: 'move' | 'meteor' | 'ping'; point: Point }
  | { type: 'start' | 'restart' };
export type Order = { run: number; wave: number; id: string; action: Action };
export type Reply = { world: World; name: string; channel: string; error?: string };
export const initial = (time: number): World => ({
  run: 1,
  rev: 0,
  tick: 0,
  time,
  seq: 1,
  phase: 'build',
  wave: 1,
  life: HEARTS,
  gold: 190,
  players: [],
  enemies: [],
  towers: [
    {
      id: 1,
      kind: 'ranger',
      hp: 100,
      spot: index(pt(-6, -2)),
      level: 1,
      ready: 0,
      paid: 0,
      owner: '',
      kills: 0,
    },
  ],
  next: 0,
  spawned: 0,
  power: 1,
  kills: 0,
  effects: [],
  best: 0,
  reserves: {},
  news: '',
  newsAt: 0,
  requests: [],
});
export const active = (w: World, p: Player) => w.time - p.seen < GRACE;
export const online = (w: World) => w.players.filter((p) => active(w, p));
export const over = (w: World) => w.phase === 'lost';
export const maySell = (w: World, t: Tower, name: string) =>
  !!t.owner && (t.owner === name || !online(w).some((p) => p.name === t.owner));
function news(w: World, message: string) {
  w.news = message;
  w.newsAt = w.time;
}
export function seat(w: World, name: string, now: number) {
  if (!name) return;
  const existing = w.players.find((p) => p.name === name);
  if (existing) {
    existing.seen = now;
    return existing;
  }
  for (const old of w.players) if (!active(w, old)) w.reserves['@' + old.name] = old.credit;
  w.players = w.players.filter((p) => active(w, p));
  if (w.players.length >= SEATS) return;
  let slot = 0;
  while (w.players.some((p) => p.slot === slot)) slot++;
  const preferred = pt(-4 + (slot % 4) * 2, 4 + Math.floor(slot / 4) * 2);
  const spawn =
    cells
      .filter((_, i) => !blocked(w, i))
      .sort((a, b) => distance(a, preferred) - distance(b, preferred))[0] ?? preferred;
  const p = {
    name,
    slot,
    credit: w.reserves['@' + name] ?? 600,
    helped: false,
    ...spawn,
    route: [],
    target: spawn,
    seen: now,
    ready: 0,
    spell: 0,
    kills: 0,
    builds: 0,
  };
  w.players.push(p);
  if (w.players.length > 1) news(w, name + ' joined the guard');
  return p;
}
function effect(w: World, type: Fx['type'], pos: Point, from?: Point, value?: number) {
  w.effects.push({
    id: ++w.seq,
    at: w.tick,
    type,
    x: pos.x,
    z: pos.z,
    from: from && pt(from.x, from.z),
    value,
  });
}
// Credit units are tenths of one gold. Only effective damage counts.
export const allowance = (p?: Player) => Math.floor((p?.credit ?? 0) / 10);
export const available = (w: World, p?: Player) => Math.min(w.gold, allowance(p));
function pay(w: World, p: Player, amount: number) {
  if (w.gold < amount) return 'The treasury needs ' + (amount - w.gold) + ' more gold.';
  if (allowance(p) < amount)
    return 'Earn ' + (amount - allowance(p)) + ' more spending power by fighting.';
  w.gold -= amount;
  p.credit -= amount * 10;
}
function strike(w: World, m: Enemy, n: number, source: Player | Tower) {
  if (m.hp <= 0) return;
  const name = 'owner' in source ? source.owner : source.name;
  const p = w.players.find((u) => u.name === name);
  const earned = Math.min(m.hp, n);
  if (p) {
    p.credit = Math.min(1800, p.credit + earned);
    p.helped = true;
  } else if (name) w.reserves['@' + name] = Math.min(1800, (w.reserves['@' + name] ?? 0) + earned);
  m.hp -= n;
  m.hit = w.tick;
  if (m.hp > 0) return;
  const reward = m.kind === 'b' ? 22 : m.kind === 'a' ? 3 : 1;
  w.gold += reward;
  w.kills++;
  source.kills++;
  effect(w, 'death', m, undefined, reward);
}
function fire(w: World, t: Tower) {
  if (t.kind === 'wall' || t.ready > w.tick) return;
  const origin = cells[t.spot],
    kind = t.kind,
    r = range(kind, t.level);
  const first = w.enemies.find((m) => m.hp > 0 && distance(origin, m) <= r);
  if (!first) return;
  t.ready = w.tick + towers[kind].reload;
  const n = damage(kind, t.level);
  effect(w, kind, first, origin);
  strike(w, first, n, t);
  if (kind === 'cannon' || kind === 'frost') {
    for (const m of w.enemies) {
      if (distance(first, m) > 2.35) continue;
      if (kind === 'frost') m.chill = w.tick + 32;
      if (m !== first) strike(w, m, Math.round(n * 0.72), t);
    }
  }
  if (kind === 'storm') {
    let last = first;
    const hit = [first];
    for (let i = 0; i < 2; i++) {
      const next = w.enemies.find((m) => m.hp > 0 && !hit.includes(m) && distance(last, m) < 2.65);
      if (!next) break;
      effect(w, 'storm', next, last);
      strike(w, next, n, t);
      hit.push(next);
      last = next;
    }
  }
}
const routes = new WeakMap<
  World,
  { signature: string; grid: ReturnType<typeof field>; blocks: Map<number, Tower> }
>();
export function navigation(w: World) {
  const signature = w.towers.map((t) => t.id).join(',');
  let n = routes.get(w);
  if (!n || n.signature !== signature) {
    n = { signature, grid: field(w.towers), blocks: new Map(w.towers.map((t) => [t.spot, t])) };
    routes.set(w, n);
  }
  return n;
}
function walk(p: Point, dest: Point, speed: number) {
  const d = distance(p, dest);
  if (d <= speed) {
    Object.assign(p, dest);
    return true;
  }
  p.x += ((dest.x - p.x) * speed) / d;
  p.z += ((dest.z - p.z) * speed) / d;
  return false;
}
function step(w: World) {
  w.tick++;
  w.effects = w.effects.filter((f) => w.tick - f.at <= 18);
  if (over(w)) return;
  const battle = w.phase === 'battle',
    total = count(w.wave);
  if (battle && w.spawned < total && w.tick >= w.next) {
    const batch = Math.min(total - w.spawned, 1 + Math.floor(w.wave * 0.45));
    for (let j = 0; j < batch; j++) {
      const i = w.spawned++,
        kind = breed(w.wave, i),
        node = spawn(w.wave, i);
      const hp = Math.round(foes[kind].hp * w.power),
        p = cells[node];
      const offset = pt(Math.sin(i * 3.75) * 0.41, Math.cos(i * 2.95) * 0.39);
      w.enemies.push({
        x: p.x + offset.x,
        z: p.z + offset.z,
        node,
        to: node,
        offset,
        attack: 0,
        d: 0,
        kind,
        id: ++w.seq,
        max: hp,
        hp,
        chill: 0,
        hit: -100,
      });
    }
    w.next = w.tick + Math.max(6, 14 - Math.floor(w.wave * 0.61));
  }
  const { grid, blocks } = navigation(w);
  for (const m of w.enemies) {
    if (m.to === m.node) m.to = grid.next[m.node];
    if (m.to < 0 && !castleTiles.includes(m.node)) {
      m.to = m.node;
      continue;
    }
    if (m.to < 0) {
      m.hp = 0;
      w.life = Math.max(0, w.life - foes[m.kind].harm);
      effect(w, 'leak', m);
      continue;
    }
    const block = blocks.get(m.to);
    if (block) {
      m.to = m.node;
      if (m.attack <= w.tick && block.hp > 0) {
        m.attack = w.tick + 15;
        block.hp -= m.kind === 'b' ? 55 : 12;
        effect(w, 'leak', cells[block.spot]);
        if (block.hp <= 0) {
          w.towers = w.towers.filter((t) => t !== block);
          news(w, 'Breach! A ' + towers[block.kind].name.toLowerCase() + ' fell.');
        }
      }
      continue;
    }
    const dest = cells[m.to];
    const speed =
      foes[m.kind].speed * (STEP / 1000) * (m.chill > w.tick ? (m.kind === 'b' ? 0.78 : 0.55) : 1);
    const next = pt(dest.x + m.offset.x, dest.z + m.offset.z);
    m.d = grid.dist[m.to] + distance(m, next) / 2;
    if (walk(m, next, speed)) m.node = m.to;
  }
  w.enemies.sort((a, b) => a.d - b.d || a.id - b.id);
  for (const p of w.players) {
    if (!active(w, p)) continue;
    const stop = p.route[0];
    if (stop !== undefined) {
      if (blocks.has(stop)) {
        p.route = [];
        p.target = pt(p.x, p.z);
      } else if (walk(p, cells[stop], 0.4)) p.route.shift();
    }
    if (!battle || p.ready > w.tick) continue;
    const m = w.enemies.find((m) => m.hp > 0 && distance(p, m) <= 5.5);
    if (m) {
      p.ready = w.tick + 10;
      effect(w, 'bolt', m, p);
      strike(w, m, 13, p);
    }
  }
  if (!battle) return;
  for (const t of w.towers) fire(w, t);
  w.enemies = w.enemies.filter((m) => m.hp > 0);
  if (w.life <= 0) {
    w.phase = 'lost';
    return;
  }
  if (w.enemies.length === 0 && w.spawned === total) {
    w.best = Math.max(w.wave, w.best);
    for (const t of w.towers) t.hp = durability(t);
    for (const p of w.players) {
      if (p.helped && active(w, p)) p.credit = Math.min(1800, p.credit + 400);
      p.helped = false;
    }
    const bonus = 55 + Math.min(4, online(w).length - 1) * 15;
    w.gold += bonus;
    news(w, 'Wave ' + w.wave + ' cleared!  +' + bonus + ' gold');
    effect(w, 'reward', pt(0, 0), undefined, bonus);
    w.wave++;
    w.phase = 'build';
    w.spawned = 0;
  }
}
// Only simulate up to the last heartbeat plus a short grace interval.
// Preserve fractional ticks across requests. A long absence never runs a full siege.
export function advance(w: World, to: number) {
  const last = Math.max(0, ...w.players.map((p) => p.seen));
  const limit = Math.min(to, last + 8000);
  while (w.time + STEP <= limit) {
    w.time += STEP;
    step(w);
  }
  if (to > limit) w.time = Math.max(w.time, to);
}
export function apply(w: World, p: Player, order: Order): string | undefined {
  const a = order.action;
  if (w.run !== order.run || w.wave !== order.wave) return 'The battle moved on. Try again.';
  const key = p.name + ':' + order.id;
  if (w.requests.includes(key)) return;
  w.requests.push(key);
  if (w.requests.length > 80) w.requests.shift();
  if (a.type === 'restart') {
    if (!over(w)) return 'This battle is still going.';
    const next = initial(w.time);
    next.run = w.run + 1;
    next.rev = w.rev;
    next.best = w.best;
    for (const peer of online(w)) seat(next, peer.name, peer.seen);
    Object.assign(w, next);
    return;
  }
  if (over(w)) return 'This battle is over.';
  switch (a.type) {
    case 'start':
      if (w.phase !== 'build') return 'The wave is already underway.';
      w.phase = 'battle';
      w.next = w.tick + 1;
      w.power =
        (1 + (w.wave - 1) * 0.115 + Math.max(0, w.wave - 9) ** 2 * 0.008) *
        (1 + (online(w).length - 1) * 0.15);
      news(w, p.name + ' called wave ' + w.wave);
      return;
    case 'ping': {
      if (!cells[index(a.point)]) return 'Choose a point on the island.';
      p.ping = a.point;
      p.until = w.time + 9000;
      news(w, p.name + ' marked the map');
      return;
    }
    case 'move': {
      const tile = index(a.point);
      if (
        !cells[tile] ||
        castleTiles.includes(tile) ||
        land.has(tile) ||
        w.towers.some((t) => t.spot === tile)
      )
        return 'Choose open ground.';
      const from = index(p),
        to = field(w.towers, tile);
      if (from !== tile && to.next[from] < 0) return 'Your knight cannot reach that spot.';
      p.route = path(from, to.next);
      if (from === tile) p.route.push(tile);
      p.target = cells[tile];
      return;
    }
    case 'meteor': {
      if (w.phase !== 'battle' || p.spell > w.tick) return 'Meteor is not ready.';
      const victims = w.enemies.filter((m) => m.hp > 0 && distance(a.point, m) <= 3.8);
      if (!victims.length) return 'Aim closer to an enemy.';
      p.spell = w.tick + METEOR;
      effect(w, 'meteor', a.point);
      for (const m of victims) strike(w, m, 75 + w.wave * 14, p);
      w.enemies = w.enemies.filter((m) => m.hp > 0);
      return;
    }
    case 'build': {
      const reason = blocked(w, a.spot);
      if (reason) return reason;
      const { cost, name } = towers[a.kind];
      const reasonToStop = pay(w, p, cost);
      if (reasonToStop) return reasonToStop;
      w.towers.push({
        id: ++w.seq,
        level: 1,
        hp: a.kind === 'wall' ? 200 : 100,
        spot: a.spot,
        owner: p.name,
        kind: a.kind,
        ready: 0,
        paid: cost,
        kills: 0,
      });
      p.builds++;
      effect(w, 'build', cells[a.spot]);
      news(w, p.name + ' built ' + name);
      return;
    }
    case 'upgrade':
    case 'sell': {
      const t = w.towers.find((t) => t.id === a.id);
      if (!t || t.level !== a.level) return 'That tower has changed.';
      if (a.type === 'sell') {
        if (w.phase !== 'build' || !maySell(w, t, p.name)) return 'Sell your towers between waves.';
        w.gold += refund(t);
        if (t.owner === p.name) p.credit = Math.min(1800, p.credit + refund(t) * 10);
        w.towers = w.towers.filter((v) => v !== t);
        news(w, p.name + ' sold ' + towers[t.kind].name);
        return;
      }
      if (t.kind === 'wall' || t.level >= 3) return 'Already at max level.';
      const cost = upgradeCost(t);
      const reasonToStop = pay(w, p, cost);
      if (reasonToStop) return reasonToStop;
      t.paid += cost;
      t.level++;
      t.hp += 100;
      effect(w, 'build', cells[t.spot]);
      news(w, p.name + ' upgraded ' + towers[t.kind].name);
    }
  }
}

export function blocked(w: World, i: number) {
  if (!cells[i] || castleTiles.includes(i) || land.has(i) || portals.includes(i))
    return 'Choose open ground.';
  if (w.towers.some((t) => t.spot === i)) return 'This space is taken.';
  if (online(w).some((p) => index(p) === i || p.route[0] === i))
    return 'A knight is standing here.';
  if (w.enemies.some((e) => e.node === i || e.to === i)) return 'Too close to the swarm.';
}
