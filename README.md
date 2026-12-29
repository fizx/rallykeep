# Rallykeep

An open-field, live co-op tower defense game for Reddit. Each post has its own island, shared treasury, castle, and survival record. One to eight players can defend together. Additional visitors can watch until a spot opens.

**[Play on Reddit](https://www.reddit.com/r/mafiatestcommunity/comments/1yw8v2m/rallykeep_how_many_waves_can_we_survive/)** · **[Watch the full match clip (36 seconds, MP4)](docs/gameplay.mp4)**

[![Three knights defend the castle as a swarm detours around a wall. Watch the full wave.](docs/preview.webp)](docs/gameplay.mp4)

The clip starts on wave 8 of a local game with scripted players. Watch the west wall divert the swarm, then see how a well-placed Meteor earns back spending power.

## How to play

Pick Archer or Wall and tap grass to place it. Use walls to force a detour past your towers. Attackers will break a way through a sealed perimeter. Tap a tower for its range and upgrades. You can sell your own defenses between waves for 75% of their cost. The free starting archer stays with the castle.

Tap the ground to send your knight there. It attacks automatically. Select Meteor and tap an enemy cluster. Tap the flag button and then the map to signal your team. Drag to pan, use the minimap to jump, or tap the red enemy count to see the front. The shield centers on the castle. Use keys 1–5 for defenses, M for Meteor, F to signal and C to center.

Anyone can start a wave. Red markers on the minimap indicate the incoming sides. Every fifth wave brings ogres. A wave ends when the last attacker is gone. Surviving defenses repair between waves. There is no final wave. Enemy numbers grow to 400 per wave, then health keeps increasing.

## Shared gold

Everyone spends from the same treasury. Kills and completed waves add gold to it. Your individual limit starts at 60. Every 10 points of actual damage by your knight, spells or towers add 1 to your limit. Helping damage enemies in a cleared wave adds another 40. Bank up to 180. Each purchase costs both treasury gold and personal spending power. Selling your own defense restores both by the refund amount. After its owner goes offline, a teammate can salvage it for the treasury.

## Local multiplayer

Use Node 22.12+ and npm. Run these commands inside the project folder.

```sh
npm ci
npm run local
```

Open [Scout](http://127.0.0.1:5173/?name=Scout) and [Piper](http://127.0.0.1:5173/?name=Piper) in separate windows. Both join the same battle. Change the room query parameter to start a separate island. The [feed preview](http://127.0.0.1:5173/splash.html) opens the game without a Reddit login. Use a WebGL 2 capable browser.

The loopback server uses memory and server-sent events. Stopping the process clears its state. Local names and rooms are development-only. In Reddit, the server uses the request's Reddit username and post ID.

## Devvit

The game uses Devvit Web, Three.js and Hono. Run `npm run check` for strict TypeScript checks, the simulation and Devvit tests, and a production build. On the owning developer account, run `npm run login` and `npm run dev` to [playtest](https://developers.reddit.com/docs/guides/tools/playtest). Choose **Create a Rallykeep battle** from the test subreddit's moderator menu to create a game post. Open that post and tap **Join battle**. The [Devvit CLI](https://developers.reddit.com/docs/guides/tools/devvit_cli) handles uploads with `npm run upload`.

## Implementation notes

- The shared simulation uses 50 ms ticks. The server checks purchases, damage, movement, spells and wave changes. Clients predict between authoritative updates. The battle stops ticking eight seconds after the last heartbeat.
- The server saves one versioned snapshot per post using Redis WATCH and MULTI. It publishes updates over Realtime when a defender joins or acts. Periodic sync repairs missed messages. The server preserves spending limits for returning players during a run.
- The island has 31 × 31 cells. A reverse flood fill directs enemies to the castle. Occupied tiles cost more than any free detour, so a closed maze produces a breach instead of a deadlock. The client previews the central route from each active edge. Individual attackers can enter on five different tiles per side.
- All world models are procedural. The small hand-painted-style HUD illustrations were generated for this game. The feed image comes from the 3D renderer. The open-map co-op concept was inspired by [knutsynstad/td](https://github.com/knutsynstad/td).
