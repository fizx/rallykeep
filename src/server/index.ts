import { createServer, getServerPort } from '@devvit/web/server';
import { getRequestListener } from '@hono/node-server';
import { app } from './devvit';
createServer(getRequestListener(app.fetch)).listen(getServerPort());
