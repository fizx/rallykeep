import { advance, initial, type Action, type Order, type Reply, type World } from '../shared/game';
import { local } from './ui';

export class Session {
  world = initial(Date.now());
  name = '';
  online = false;
  pending = false;
  ready = false;
  private linked = false;
  private seenAt = 0;
  private clockAt = 0;
  private sequence = -1;
  private syncing = false;
  constructor(private notice: (s: string) => void) {
    void this.sync();
    setInterval(() => {
      if (!document.hidden) void this.sync();
    }, 3200);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void this.sync();
    });
  }
  private accept(world: World, latency = 0) {
    if (world.rev < this.sequence) return;
    this.sequence = world.rev;
    this.world = world;
    this.seenAt = performance.now();
    this.clockAt = world.time + latency;
  }
  predict() {
    if (!this.ready) return;
    const elapsed = Math.min(8000, performance.now() - this.seenAt);
    advance(this.world, this.clockAt + elapsed);
  }
  async send(action: Action) {
    if (!this.online || this.pending) return false;
    this.pending = true;
    const order: Order = {
      run: this.world.run,
      wave: this.world.wave,
      id: crypto.randomUUID(),
      action,
    };
    try {
      return await this.sync(order);
    } finally {
      this.pending = false;
    }
  }
  private async listen(channel: string) {
    if (this.linked) return;
    this.linked = true;
    const receive = (value: string) => {
      this.accept(JSON.parse(value));
    };
    if (import.meta.env.DEV) {
      const s = new EventSource('/events?room=' + encodeURIComponent(local().room));
      s.onmessage = (e) => receive(e.data);
    } else {
      try {
        const { connectRealtime } = await import('@devvit/web/client');
        connectRealtime<string>({
          channel,
          onMessage: receive,
          onConnect: () => {
            void this.sync();
          },
        });
      } catch {
        this.linked = false;
      }
    }
  }
  private async sync(order?: Order) {
    if (!order && this.syncing) return false;
    if (!order) this.syncing = true;
    const start = performance.now();
    try {
      const headers = new Headers({ 'Content-Type': 'application/json' });
      if (import.meta.env.DEV) {
        headers.set('x-knight', local().name);
        headers.set('x-room', local().room);
      }
      const response = await fetch('/api/play', {
        method: 'POST',
        headers,
        body: JSON.stringify({ order }),
        signal: AbortSignal.timeout(5500),
      });
      if (!response.ok) throw Error('Server unavailable');
      const reply: Reply = await response.json();
      this.name = reply.name;
      this.accept(reply.world, Math.min(275, (performance.now() - start) / 2));
      this.online = true;
      this.ready = true;
      void this.listen(reply.channel);
      if (reply.error && order) this.notice(reply.error);
      return !reply.error;
    } catch {
      this.online = false;
      if (order) this.notice('Checking the last move…');
      return false;
    } finally {
      if (!order) this.syncing = false;
    }
  }
}
