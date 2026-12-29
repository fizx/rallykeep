import { context, redis, realtime, reddit } from '@devvit/web/server';
import { routes, type Storage } from './battle';

export const storage: Storage = {
  read: (key) => redis.get(key),
  publish: (channel, value) => realtime.send(channel, value),
  async change(key, mutate) {
    for (let attempt = 0; attempt < 6; attempt++) {
      if (attempt)
        await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * attempt * 35));
      const tx = await redis.watch(key);
      let multi = false;
      try {
        // TxClient.get queues a command. Read through the main client after WATCH.
        const result = mutate(await redis.get(key));
        if (!result.save) {
          await tx.unwatch();
          return result;
        }
        await tx.multi();
        multi = true;
        await tx.set(key, JSON.stringify(result.world));
        const writes = await tx.exec();
        if (writes.length && writes[0] != null) return result;
      } catch (e) {
        try {
          if (multi) await tx.discard();
          else await tx.unwatch();
        } catch {
          /* Already closed by Redis. */
        }
        if (attempt === 5) throw e;
      }
    }
    throw Error('Busy battle, please retry');
  },
};
export const app = routes(storage, () => ({
  post: context.postId ?? '',
  name: context.userId ? (context.username ?? '') : '',
}));
app.post('/internal/menu/create-post', async (c) => {
  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: 'Rallykeep • How many waves can we survive?',
    entry: 'default',
  });
  return c.json({ navigateTo: 'https://www.reddit.com' + post.permalink });
});
