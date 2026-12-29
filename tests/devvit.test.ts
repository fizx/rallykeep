import { createDevvitTest } from '@devvit/test/server/vitest';
import { expect, vi } from 'vitest';
import { redis } from '@devvit/web/server';
import { play, routes, keyFor } from '../src/server/battle';
import { storage } from '../src/server/devvit';
import { index, pt, initial, seat, apply } from '../src/shared/game';
import { parseAppConfig } from '@devvit/shared-types/schemas/config-file.v1.js';
import { readFileSync } from 'node:fs';
const test = createDevvitTest({});
const who = { post: 't3_alpha', name: 'Aster' };
const order = {
  id: 'command1',
  run: 1,
  wave: 1,
  action: { type: 'build', kind: 'ranger', spot: index(pt(-10, 0)) },
} as const;
test('commits a purchase once and keeps separate posts isolated', async () => {
  const first = await play(storage, who);
  const result = await play(storage, who, order);
  expect(result.world.gold).toBe(first.world.gold - 60);
  const retry = await play(storage, who, order);
  expect(retry.world.gold).toEqual(result.world.gold);
  expect(retry.world.towers).toHaveLength(2);
  expect((await play(storage, { ...who, post: 't3_beta' })).world.towers).toHaveLength(1);
});
test('a Redis WATCH conflict re-evaluates a purchase against the winning placement', async () => {
  // The SDK mock does not model WATCH conflicts. Inject one aborted EXEC.
  const key = keyFor(who.post);
  const tx = await redis.watch(key);
  const other = initial(Date.now());
  const p = seat(other, 'Other', other.time)!;
  apply(other, p, order);
  vi.spyOn(tx, 'exec').mockImplementationOnce(async () => {
    await tx.discard();
    await redis.set(key, JSON.stringify(other));
    return [];
  });
  const watch = vi.spyOn(redis, 'watch').mockResolvedValueOnce(tx);
  try {
    const response = await play(storage, who, order);
    expect(watch).toHaveBeenCalledTimes(2);
    expect(response.error).toMatch(/taken/);
    expect(response.world.towers[1].owner).toBe('Other');
    expect(response.world.gold).toBe(130);
    expect(response.world.players.find((p) => p.name === who.name)?.credit).toBe(600);
  } finally {
    vi.restoreAllMocks();
  }
});
test('HTTP validates actions, derives identity, and keeps spectators read-only', async () => {
  const app = routes(storage, () => who);
  const request = (body: unknown) =>
    app.request('/api/play', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  expect((await request({ order, name: 'Override' })).status).toBe(400);
  expect(
    (await request({ order: { ...order, action: { type: 'damage', damage: 500 } } })).status,
  ).toBe(400);
  expect(
    (await request({ order: { ...order, action: { ...order.action, spot: 9999 } } })).status,
  ).toBe(400);
  const preview = await app.request('/api/preview');
  expect(await preview.json()).toMatchObject({ count: 0, wave: 1 });
  expect((await play(storage, { ...who, name: '' }, order)).world.towers).toHaveLength(1);
  const response = await request({ order });
  expect(await response.json()).toMatchObject({ name: who.name, world: { gold: 130 } });
});
test('the SDK accepts the post, menu and permissions', () => {
  const config = parseAppConfig(readFileSync('devvit.json', 'utf8'), false);
  expect(config.permissions).toMatchObject({ redis: true, realtime: true, menu: true });
  expect(config.post?.entrypoints.game?.entry).toBe('index.html');
  expect(config.post?.entrypoints.default?.entry).toBe('splash.html');
});
