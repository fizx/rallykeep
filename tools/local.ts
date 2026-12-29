// Desktop development transport. Never included in the Reddit build.
import { createServer, type ServerResponse } from 'node:http';
import { getRequestListener } from '@hono/node-server';
import { createServer as viteServer } from 'vite';
import { routes, type Storage } from '../src/server/battle';

const rooms = new Map<string, string>();
const streams = new Map<string, Set<ServerResponse>>();
const store: Storage = {
  async read(key) {
    return rooms.get(key);
  },
  async change(key, mutate) {
    // Synchronous compare-and-write within one Node event loop turn.
    const result = mutate(rooms.get(key));
    if (result.save) rooms.set(key, JSON.stringify(result.world));
    return result;
  },
  async publish(channel, value) {
    for (const client of streams.get(channel) ?? []) client.write('data: ' + value + '\n\n');
  },
};
function localId(input: string | null, fallback: string) {
  return input && /^[a-z0-9_-]{1,20}$/i.test(input) ? input : fallback;
}
const api = getRequestListener(
  routes(store, (req) => ({
    post: localId(req.headers.get('x-room'), 'meadow'),
    name: localId(req.headers.get('x-knight'), 'Scout'),
  })).fetch,
);
const port = Number(process.env.PORT ?? 5173);
const server = createServer();
const vite = await viteServer({
  configFile: false,
  root: 'src/client',
  server: { middlewareMode: true, hmr: { server }, host: '127.0.0.1' },
});
server.on('request', (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/events') {
    const channel = 'keep_' + localId(url.searchParams.get('room'), 'meadow');
    const listeners = streams.get(channel) ?? new Set<ServerResponse>();
    streams.set(channel, listeners);
    listeners.add(res);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(': connected\n\n');
    res.on('close', () => listeners.delete(res));
  } else if (url.pathname.startsWith('/api/')) void api(req, res);
  else vite.middlewares(req, res);
});
server.listen(port, '127.0.0.1', () => console.log('Rallykeep http://127.0.0.1:' + port));
