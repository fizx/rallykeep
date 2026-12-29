import './style.css';
import { Session } from './session';
import { View, type Selection } from './view';
import { brand, html, button, el, icon, coin, pictures, safe } from './ui';
import { capes } from './models';
import {
  types,
  towers,
  foes,
  online,
  over,
  maySell,
  refund,
  upgradeCost,
  range,
  damage,
  fronts,
  count,
  entry,
  gates,
  allowance,
  available,
  blocked,
  index,
  STEP,
  HEARTS,
  SEATS,
  cells,
  type Action,
  type Kind,
  type Breed,
} from '../shared/game';
const hint = el('hint'),
  panel = el('panel'),
  shade = el('shade'),
  dialog = el('dialog'),
  spell = button('spell'),
  start = button('start');
let sel: Selection = {},
  modal = '',
  lastNews = '',
  lastState = '',
  toastUntil = 0,
  started = false;
let audio: AudioContext | undefined,
  sound = false,
  fx = 0;
const notify = (s: string) => {
  el('notification').textContent = s;
  el('notification').hidden = false;
  toastUntil = performance.now() + 2400;
};
const canvas = document.querySelector<HTMLCanvasElement>('#land')!;
function createView() {
  if (!(canvas instanceof HTMLCanvasElement)) throw Error('Missing game canvas');
  try {
    return new View(canvas, el('labels'), choose);
  } catch (error) {
    el('loading').innerHTML =
      '<b>Rallykeep</b><span>Unable to start 3D. Open in a WebGL 2 browser.</span>';
    throw error;
  }
}
const view = createView();
const session = new Session(notify);
const toggle = () => {
  sound = !sound;
  if (sound) {
    audio ??= new AudioContext();
    void audio.resume();
    tone(510, 0.08);
    tone(770, 0.12, 0.07);
  }
  html(el('mute'), icon(sound ? 'audio' : 'muted'));
  el('mute').setAttribute('aria-label', sound ? 'Mute sound' : 'Enable sound');
};
function tone(hz: number, duration: number, delay = 0, end = hz, type: OscillatorType = 'sine') {
  if (!sound || !audio || document.hidden) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    now = audio.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(hz, now);
  o.frequency.exponentialRampToValueAtTime(end, now + duration);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.043, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  o.connect(g);
  g.connect(audio.destination);
  o.start(now);
  o.stop(now + duration + 0.02);
}
function playEffects() {
  for (const f of session.world.effects.slice(-10)) {
    if (f.id <= fx) continue;
    fx = f.id;
    if (f.type === 'death') tone(720, 0.07, 0, 1240);
    if (f.type === 'cannon' || f.type === 'meteor') tone(159, 0.26, 0, 37, 'triangle');
    if (f.type === 'frost' || f.type === 'storm') tone(760, 0.11, 0, 290, 'triangle');
    if (f.type === 'ranger' || f.type === 'bolt') tone(360, 0.055, 0, 173);
    if (f.type === 'build' || f.type === 'reward')
      [440, 554, 660, 880].forEach((v, i) => tone(v, 0.16, i * 0.055));
    if (f.type === 'leak') tone(246, 0.38, 0, 75, 'triangle');
  }
}
function act(action: Action) {
  if (!session.online || session.pending) return;
  started = true;
  sel = action.type === 'build' && action.kind === 'wall' ? { kind: 'wall' } : {};
  void session.send(action);
}
function choose(spot: number) {
  if (!canAct()) return;
  const w = session.world;
  const tower = w.towers.find((t) => t.spot === spot);
  if (!tower && sel.kind) {
    act({ type: 'build', spot, kind: sel.kind });
    return;
  }
  sel = sel.spot === spot ? {} : { spot };
  tone(520, 0.066);
}
function pick(kind: Kind) {
  if (!canAct()) return;
  const w = session.world;
  const p = w.players.find((p) => p.name === session.name);
  if (sel.kind === kind) {
    sel = {};
    return;
  }
  if (available(w, p) < towers[kind].cost) {
    notify(
      w.gold < towers[kind].cost
        ? 'The treasury needs more gold'
        : 'Your limit is ' + allowance(p) + '. Fight to raise it.',
    );
    return;
  }
  sel = { kind };
  tone(620, 0.065);
}
function canAct() {
  if (!session.online || session.pending || modal || over(session.world)) return false;
  return !!online(session.world).find((p) => p.name === session.name);
}
function setModal(name = '') {
  modal = name;
  sel = {};
  shade.hidden = !name;
  if (name) renderModal();
}
function renderModal() {
  const w = session.world,
    players = online(w);
  const names = players
    .map(
      (p) =>
        '<div class="player"><i style="background:#' +
        capes[p.slot].toString(16).padStart(6, '0') +
        '"></i><b>' +
        safe(p.name) +
        (p.name === session.name ? ' (you)' : '') +
        '</b><span>' +
        p.builds +
        ' built</span><span>' +
        allowance(p) +
        ' limit</span></div>',
    )
    .join('');
  let title = '',
    body = '';
  if (modal === 'party') {
    title = 'Castle guard';
    body =
      '<p>' +
      players.length +
      ' of ' +
      SEATS +
      ' defenders. Tap the flag to signal a position to your team.</p>' +
      names +
      '<p>Treasury &nbsp; ' +
      coin(w.gold) +
      ' &nbsp; Your limit &nbsp; ' +
      coin(allowance(players.find((p) => p.name === session.name))) +
      '</p><p>Each defender starts with 60 spending power. Deal 10 damage to earn 1 more. Help clear a wave to earn 40. Your limit tops out at 180. Every purchase draws from both your limit and the shared gold.</p><div class="row"><b>' +
      w.kills +
      ' team KOs</b><b>Best wave ' +
      w.best +
      '</b></div>';
  } else if (modal === 'help') {
    title = 'How to defend';
    body =
      '<p><strong>Keep the castle standing.</strong> Swarms get bigger every wave. The map shows the incoming sides in red. Drag to explore or tap the minimap to jump.</p><p><strong>Build anywhere open.</strong> Pick a defense and tap the grass. Tap the same card to stop building. Walls reroute attackers. Seal every path and they break through. Tap a tower to upgrade or sell.</p><p><strong>Fight.</strong> Tap to move your knight. Attacks are automatic. Use Meteor on a crowd and the flag to signal teammates.</p><p><strong>Gold is shared.</strong> Your spending limit starts at 60. Earn 1 per 10 damage and 40 for helping clear a wave. Tap the gold counter for details.</p><button id="ok" class="green">Got it</button>';
  } else {
    title = 'The gate fell';
    body =
      '<p>Wave ' +
      w.wave +
      ' &nbsp; • &nbsp; ' +
      w.kills +
      ' foes defeated &nbsp; • &nbsp; ' +
      w.life +
      ' hearts left</p>' +
      names +
      '<p>Post record &nbsp; • &nbsp; ' +
      w.best +
      ' waves cleared</p>' +
      (players.some((p) => p.name === session.name)
        ? '<button id="again" class="green">Play again together</button>'
        : '<p>Waiting for the next battle…</p>');
  }
  html(
    dialog,
    (modal === 'end' ? '' : '<button id="close" class="close" aria-label="Close">×</button>') +
      '<h2 id="title">' +
      title +
      '</h2>' +
      body,
  );
}
dialog.onclick = (e) => {
  if (!(e.target instanceof Element)) return;
  const id = e.target.closest('button')?.id;
  if (id === 'close' || id === 'ok') setModal();
  if (id === 'again') act({ type: 'restart' });
};
shade.onclick = (e) => {
  if (e.target === shade && modal !== 'end') setModal();
};
el('guide').innerHTML = brand;
el('guide').onclick = el('help').onclick = () => setModal('help');
el('party').onclick = () => setModal('party');
el('mute').innerHTML = icon('muted');
el('mute').onclick = toggle;
el('gold').onclick = () => setModal('party');
el('ping').innerHTML = icon('flag');
el('ping').onclick = () => {
  if (canAct()) sel = sel.ping ? {} : { ping: true };
};
el('home').innerHTML = icon('shield');
el('home').onclick = () => view.center({ x: 0, z: 0 });
el('zoom').innerHTML = icon('minus');
el('zoom').setAttribute('aria-label', 'Zoom out');
el('zoom').onclick = () => {
  const reset = view.zoom < 1;
  view.zoomBy(reset ? 1 : 0.5);
  html(el('zoom'), icon(reset ? 'minus' : 'plus'));
  el('zoom').setAttribute('aria-label', reset ? 'Zoom out' : 'Zoom in');
};
const cards = types.map((k) => {
  const b = document.createElement('button');
  b.className = 'card';
  b.style.setProperty('--accent', towers[k].color);
  b.innerHTML =
    '<img src="' +
    pictures[k] +
    '" alt=""><div><b>' +
    towers[k].name +
    '</b>' +
    coin(towers[k].cost) +
    '</div>';
  b.title = towers[k].info;
  b.onclick = () => pick(k);
  el('shop').append(b);
  return b;
});
start.onclick = () => {
  if (canAct() && session.world.phase === 'build') {
    tone(295, 0.2);
    tone(440, 0.24, 0.1);
    act({ type: 'start' });
  }
};
spell.onclick = () => {
  if (!canAct()) return;
  if (session.world.phase !== 'battle') {
    notify('Meteor unlocks during a wave');
    return;
  }
  sel = sel.meteor ? {} : { meteor: true };
};
panel.onclick = (e) => {
  if (!(e.target instanceof Element)) return;
  const id = e.target.closest('button')?.id;
  const t = session.world.towers.find((t) => t.spot === sel.spot);
  if (t && (id === 'sell' || id === 'upgrade')) act({ type: id, id: t.id, level: t.level });
  if (id === 'cancel') sel = {};
};
let drag: { x: number; y: number; moved: boolean; id: number } | undefined;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
};
canvas.onpointermove = (e) => {
  if (drag && drag.id === e.pointerId) {
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (drag.moved || Math.hypot(dx, dy) > 6) {
      view.pan(dx, dy);
      drag = { x: e.clientX, y: e.clientY, moved: true, id: e.pointerId };
    }
  }
  if (sel.meteor) sel.aim = view.toGround(e.clientX, e.clientY);
  if (sel.kind) {
    const target = view.toGround(e.clientX, e.clientY);
    sel.aim = target;
  }
};
canvas.onpointercancel = () => {
  drag = undefined;
};
canvas.onpointerup = (e) => {
  const tap = drag?.id === e.pointerId && !drag.moved;
  drag = undefined;
  if (!tap || !canAct()) return;
  const point = view.toGround(e.clientX, e.clientY);
  if (!point) return;
  if (sel.meteor) {
    act({ type: 'meteor', point });
    return;
  }
  if (sel.ping) {
    act({ type: 'ping', point });
    return;
  }
  const spot = index(point);
  if (sel.kind) {
    const reason = blocked(session.world, spot);
    if (reason) {
      notify(reason);
      return;
    }
    if (
      towers[sel.kind].cost >
      available(
        session.world,
        session.world.players.find((p) => p.name === session.name),
      )
    ) {
      notify('Not enough spending power');
      sel = {};
      return;
    }
    act({ type: 'build', kind: sel.kind, spot });
    return;
  }
  if (session.world.towers.some((t) => t.spot === spot)) {
    choose(spot);
    return;
  }
  if (sel.spot !== undefined) {
    sel = {};
    return;
  }
  act({ type: 'move', point });
};
window.onkeydown = (e) => {
  if (e.key === 'Escape') {
    if (modal !== 'end') setModal();
    return;
  }
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || modal) return;
  const k = types[Number(e.key) - 1];
  if (k) pick(k);
  if (e.key.toLowerCase() === 'm') spell.click();
  if (e.key.toLowerCase() === 'f') el('ping').click();
  if (e.key.toLowerCase() === 'c') el('home').click();
  if (e.key === ' ' && document.activeElement === document.body) {
    e.preventDefault();
    start.click();
  }
};
function drawPanel() {
  const w = session.world,
    t = w.towers.find((v) => v.spot === sel.spot);
  const k = sel.kind ?? t?.kind;
  panel.hidden = !k;
  if (!k) return;
  const info = towers[k];
  const lv = t?.level ?? 1;
  let actions = '';
  if (t) {
    const cost = upgradeCost(t);
    if (maySell(w, t, session.name) && w.phase === 'build')
      actions += '<button id="sell">Sell ' + coin(refund(t)) + '</button>';
    if (k !== 'wall' && lv < 3)
      actions +=
        '<button id="upgrade" class="green" ' +
        (available(
          w,
          w.players.find((p) => p.name === session.name),
        ) < cost
          ? 'disabled'
          : '') +
        '>Upgrade ' +
        coin(cost) +
        '</button>';
    else if (k !== 'wall') actions += '<b>Max level</b>';
  }
  html(
    panel,
    '<div><b style="color:' +
      info.color +
      '">' +
      info.name +
      (t ? ' · Lv ' + lv : '') +
      '</b> &nbsp; ' +
      (k === 'wall'
        ? (t ? t.hp : 200) + ' HP'
        : damage(k, lv) + ' dmg · ' + range(k, lv).toFixed(1) + ' range') +
      '<small>' +
      (t ? (t.owner ? safe(t.owner) : 'Castle guard') + ' · ' + t.kills + ' KOs' : info.info) +
      '</small></div>' +
      actions +
      '<button class="close" id="cancel" aria-label="Cancel">×</button>',
  );
}
function drawHud() {
  const w = session.world,
    players = online(w),
    me = players.find((p) => p.name === session.name);
  const running = w.phase === 'battle',
    total = count(w.wave),
    left = total - w.spawned + w.enemies.length;
  const state = w.run + ':' + w.phase;
  if (lastState !== state) {
    if (lastState.split(':')[0] !== String(w.run)) {
      view.center({ x: -2, z: 0 });
      fx = 0;
      started = w.wave > 1 || running;
    }
    lastState = state;
    if (over(w)) {
      setModal('end');
      tone(150, 0.65);
    } else if (modal === 'end') setModal();
    if (!running) sel = {};
  }
  if (w.news && lastNews !== w.news + w.newsAt && w.time - w.newsAt < 2500) {
    lastNews = w.news + w.newsAt;
    if (!w.news.startsWith(session.name + ' ')) notify(w.news);
  }
  if (performance.now() > toastUntil) el('notification').hidden = true;
  html(el('life'), icon('heart') + w.life + '<small>/' + HEARTS + '</small>');
  html(
    el('gold'),
    icon('coin') +
      '<span>' +
      w.gold +
      '<small>Shared</small></span><span>' +
      allowance(me) +
      '<small>Limit</small></span>',
  );
  html(el('wave'), icon('flag') + '<b>Wave</b> ' + w.wave);
  html(el('party'), icon('party') + players.length + '<small>/' + SEATS + '</small>');
  for (const [i, k] of types.entries()) {
    const b = cards[i];
    b.classList.toggle('chosen', sel.kind === k);
    b.classList.toggle('poor', available(w, me) < towers[k].cost);
    b.setAttribute('aria-pressed', String(sel.kind === k));
  }
  const cooldown = me ? Math.max(0, Math.ceil(((me.spell - w.tick) * STEP) / 1000)) : 0;
  spell.className = sel.meteor ? 'chosen' : '';
  html(spell, icon('meteor') + '<b>' + (cooldown ? cooldown + 's' : 'Meteor') + '</b>');
  spell.disabled = !!cooldown || !me;
  start.disabled = running || !session.online || session.pending || !me;
  start.className = running ? 'running' : 'green';
  html(
    start,
    running
      ? '<b>' + left + ' left</b><small>Wave ' + w.wave + '</small>'
      : icon('play') + '<b>Start wave</b>',
  );
  const sides = fronts(w.wave);
  const kind: Breed = w.wave % 5 === 0 ? 'b' : w.wave >= 3 ? 'a' : w.wave === 2 ? 'w' : 'g';
  view.entrance.hidden = over(w);
  html(
    view.entrance,
    '<img src="' +
      pictures[kind] +
      '" alt="' +
      foes[kind].name +
      '"><span>×' +
      (running ? left : total) +
      ' &nbsp; ' +
      (sides.length === 4 ? 'All sides' : sides.map((i) => gates[i]).join(' + ')) +
      '</span>',
  );
  view.entrance.onclick = () => {
    const m = w.enemies[0];
    const p = m ?? cells[entry(sides[0], 0)];
    view.center({ x: p.x * 0.8, z: p.z * 0.8 });
  };
  el('ping').classList.toggle('chosen', !!sel.ping);
  let s = '';
  if (!session.online) s = 'Reconnecting…';
  else if (!me)
    s = session.name
      ? 'Watching • waiting for a free seat'
      : 'Watching • sign in on Reddit to play';
  else if (sel.meteor) s = 'Tap enemies to call a meteor • tap Meteor to cancel';
  else if (sel.ping) s = 'Tap the map to signal your team';
  else if (sel.kind || sel.spot !== undefined) s = '';
  else if (!started && !running) s = 'Pick a defense to build  •  Drag to explore';
  else if (!running) s = 'Tap to move  •  Drag to explore';
  else if (w.wave === 1) s = 'Tap to move • Your knight fires automatically';
  hint.hidden = !s;
  if (hint.textContent !== s) hint.textContent = s;
  drawPanel();
  if (modal) renderModal();
}
let last = 0,
  ui = 0;
function animate(time: number) {
  requestAnimationFrame(animate);
  if (time - last < (session.world.phase === 'battle' ? 1000 / 55 : 1000 / 32) || document.hidden)
    return;
  last = time;
  if (!session.ready) {
    if (time > 5800)
      el('loading').innerHTML = '<b>Rallykeep</b><span>Reconnecting to the battle…</span>';
    return;
  }
  el('loading').hidden = true;
  session.predict();
  if (time - ui > 66) {
    drawHud();
    ui = time;
  }
  playEffects();
  view.draw(session.world, session.name, sel, time / 1000);
}
requestAnimationFrame(animate);
