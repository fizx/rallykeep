import { z } from 'zod';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  initial,
  advance,
  apply,
  seat,
  online,
  cells,
  types,
  type World,
  type Order,
  type Reply,
} from '../shared/game';

const point = z.object({ x: z.number().min(-31).max(31), z: z.number().min(-31).max(31) });
const index = z.int().nonnegative();
const schema = z.object({
  run: index,
  wave: index,
  id: z.string().regex(/^[a-z0-9-]{8,48}$/i),
  action: z.discriminatedUnion('type', [
    z.strictObject({ type: z.enum(['start', 'restart']) }),
    z.strictObject({ type: z.enum(['move', 'meteor', 'ping']), point }),
    z.strictObject({ type: z.enum(['sell', 'upgrade']), id: index, level: index }),
    z.strictObject({
      type: z.literal('build'),
      spot: index.max(cells.length - 1),
      kind: z.enum(types),
    }),
  ]),
});
export type Update = { world: World; error?: string; publish: boolean; save: boolean };
export type Storage = {
  read: (key: string) => Promise<string | undefined>;
  change: (key: string, mutate: (raw: string | undefined) => Update) => Promise<Update>;
  publish: (channel: string, value: string) => Promise<void>;
};
export type Identity = { post: string; name: string };
export const keyFor = (post: string) => 'keep:v1:' + post;
export function readWorld(raw: string | undefined, now: number): World {
  const world: World = raw ? JSON.parse(raw) : initial(now);
  advance(world, now);
  return world;
}
function update(raw: string | undefined, name: string, order: Order | undefined): Update {
  const now = Date.now();
  const world = readWorld(raw, now);
  const joined = !online(world).some((p) => p.name === name);
  const defender = seat(world, name, now);
  if (!defender)
    return {
      world,
      publish: false,
      save: false,
      error: name
        ? 'All seats taken. Watching until a spot opens.'
        : 'Sign in on Reddit to join the guard.',
    };
  const error = order ? apply(world, defender, order) : undefined;
  world.rev++;
  return { world, error, publish: joined || (!!order && !error), save: true };
}
export async function play(
  store: Storage,
  { post, name }: Identity,
  order?: Order,
): Promise<Reply> {
  const channel = 'keep_' + post;
  const key = keyFor(post);
  const { world, publish, error } = !name
    ? update(await store.read(key), name, order)
    : await store.change(key, (raw) => update(raw, name, order));
  // Keep retired balances and retry records on the server.
  const snapshot = { ...world, requests: [], reserves: {} };
  // A committed purchase must still be acknowledged if delivery fails.
  if (publish)
    try {
      await store.publish(channel, JSON.stringify(snapshot));
    } catch {
      console.warn('Realtime unavailable. Clients will reconcile on heartbeat.');
    }
  return { world: snapshot, name, channel, error };
}
export function routes(store: Storage, identity: (r: Request) => Identity) {
  const app = new Hono();
  app.use('/api/*', bodyLimit({ maxSize: 1024 }));
  app.get('/api/preview', async (c) => {
    const { post } = identity(c.req.raw);
    if (!post) return c.json({ error: 'Missing post' }, 400);
    const w = readWorld(await store.read(keyFor(post)), Date.now());
    return c.json({
      wave: w.wave,
      life: w.life,
      count: online(w).length,
      phase: w.phase,
      best: w.best,
    });
  });
  app.post('/api/play', async (c) => {
    const who = identity(c.req.raw);
    if (!who.post) return c.json({ error: 'Missing post' }, 400);
    const body = await c.req.json().catch(() => null);
    const result = z.strictObject({ order: schema.optional() }).safeParse(body);
    if (!result.success) return c.json({ error: 'Invalid request' }, 400);
    return c.json(await play(store, who, result.data.order));
  });
  return app;
}
