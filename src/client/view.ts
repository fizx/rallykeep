import * as T from 'three';
import { Model, actor, capes, turret } from './models';
import { valley } from './valley';
import {
  cells,
  range,
  distance,
  online,
  blocked,
  towers,
  pt,
  STEP,
  entry,
  fronts,
  land,
  index,
  EDGE,
  field,
  path,
  durability,
  type World,
  type Point,
  type Breed,
  type Kind,
  type Fx,
} from '../shared/game';

export type Selection = {
  kind?: Kind;
  spot?: number;
  ping?: boolean;
  meteor?: boolean;
  aim?: Point;
};
type Figure = { mesh: T.Group; tag: HTMLDivElement };
const color = (v: number) => '#' + v.toString(16).padStart(6, '0');
export class View {
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-12, 12, 8, -8, 0.1, 120);
  renderer: T.WebGLRenderer;
  terrain: (t: number) => void;
  ray = new T.Raycaster();
  plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  marker = new T.Mesh(
    new T.RingGeometry(0.85, 1, 40),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }),
  );
  area = new T.Mesh(
    new T.CircleGeometry(1, 72),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.23, depthWrite: false }),
  );
  outline = new T.Mesh(
    new T.RingGeometry(0.98, 1, 72),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.91, depthWrite: false }),
  );
  figures = new Map<string, Figure>();
  assets = new Map<string, T.Group>();
  // Reuse one GPU instance buffer per part of each enemy species.
  batches = new Map<Breed, T.InstancedMesh[]>();
  private projected = new T.Vector3();
  private batch(type: Breed, mesh: T.Group) {
    if (!this.batches.has(type)) {
      const group = mesh.children.map((part) => {
        if (!(part instanceof T.Mesh)) throw Error('Missing actor geometry');
        const instances = new T.InstancedMesh(part.geometry, part.material, 400);
        instances.count = 0;
        instances.frustumCulled = false;
        instances.instanceMatrix.setUsage(T.DynamicDrawUsage);
        instances.receiveShadow = part.receiveShadow;
        this.scene.add(instances);
        return instances;
      });
      this.batches.set(type, group);
    }
    mesh.updateMatrixWorld(true);
    this.batches.get(type)!.forEach((batch, i) => {
      batch.setMatrixAt(batch.count++, mesh.children[i].matrixWorld);
    });
  }
  placed = new Map<string, T.Mesh>();
  buildings = new Map<string, T.Mesh>();
  labels = new Map<number, HTMLButtonElement>();
  pings = new Map<string, HTMLDivElement>();
  grid = new T.GridHelper(62, 31, 0xfcffdd, 0xfcffdd);
  cursor = new T.Mesh(
    new T.BoxGeometry(1.97, 0.09, 1.97),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.55 }),
  );
  trail?: T.Mesh;
  layout = '';
  map = document.querySelector<HTMLCanvasElement>('#map')!;
  mapTime = 0;
  shots = new Map<number, T.Mesh[]>();
  footprint = new T.CircleGeometry(0.54, 10);
  shade = new T.MeshBasicMaterial({
    color: 0x2e1724,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  spark = new T.OctahedronGeometry(0.105);
  orb = new T.IcosahedronGeometry(0.165);
  ring = new T.RingGeometry(0.9, 1, 28);
  dyes = new Map<string, T.MeshBasicMaterial>();
  width = 1;
  height = 1;
  portrait = false;
  entrance = document.createElement('button');
  lastRun = 0;
  lastTime = 0;
  zoom = 1;
  offset = new T.Vector3(-2, 0, 0);
  constructor(
    public canvas: HTMLCanvasElement,
    public layer: HTMLElement,
    public choose: (i: number) => void,
  ) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    }));
    renderer.setClearColor(0x8cc649);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    const sun = new T.DirectionalLight(0xfff2da, 2.14);
    sun.position.set(-26, 58, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -40,
      right: 40,
      top: 41,
      bottom: -41,
      near: 0.1,
      far: 128,
    });
    sun.shadow.normalBias = 0.038;
    sun.shadow.bias = -0.00012;
    sun.shadow.radius = 2;
    this.scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffdeb3, 1.69));
    this.terrain = valley(this.scene);
    // Cache static landscape shadows. Animated actors use contact shadows.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    for (const mesh of [this.area, this.outline, this.marker]) {
      mesh.visible = false;
      mesh.rotation.x = -Math.PI * 0.5;
      this.scene.add(mesh);
    }
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.42;
    this.grid.position.y = 0.052;
    this.scene.add(this.grid, this.cursor);
    this.map.onpointerdown = (e) => {
      const rect = this.map.getBoundingClientRect();
      this.center(
        pt(
          ((e.clientX - rect.left) / rect.width - 0.5) * 62,
          ((e.clientY - rect.top) / rect.height - 0.5) * 62,
        ),
      );
    };
    this.entrance.title = 'Jump to the incoming swarm';
    this.entrance.className = 'entrance';
    layer.append(this.entrance);
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }
  resize() {
    const w = (this.width = this.canvas.clientWidth),
      h = (this.height = this.canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8, Math.sqrt(3100000 / (w * h))));
    this.renderer.setSize(w, h, false);
    this.portrait = h > w * 1.13;
    this.reframe();
  }
  reframe() {
    const w = this.width,
      h = this.height,
      vertical = this.portrait;
    const scale =
      (vertical ? Math.min(w / 15.6, h / 26) : Math.min(w / 24.5, h / 15.6)) * this.zoom;
    const size = h / scale;
    const lift = (vertical ? 46 : 25) / scale;
    const cam = this.camera;
    cam.left = -w / (2 * scale);
    cam.right = -cam.left;
    cam.top = size / 2 - lift;
    cam.bottom = -size / 2 - lift;
    const pivot = new T.Vector3(0, 0.71, 0).add(this.offset);
    cam.position.copy(pivot).add(new T.Vector3(4.8, 31, 21));
    cam.lookAt(pivot);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.layer.style.setProperty('--unit', scale + 'px');
    this.layer.style.setProperty('--pad', Math.max(16, Math.min(62, scale * 1.24)) + 'px');
  }
  center(p: Point) {
    this.offset.set(T.MathUtils.clamp(p.x, -EDGE, EDGE), 0, T.MathUtils.clamp(p.z, -EDGE, EDGE));
    this.reframe();
  }
  zoomBy(value: number) {
    this.zoom = T.MathUtils.clamp(value, 0.46, 1.65);
    this.reframe();
  }
  pan(dx: number, dy: number) {
    const a = this.toGround(0, 0),
      b = this.toGround(dx, dy);
    if (a && b) this.center(pt(this.offset.x + a.x - b.x, this.offset.z + a.z - b.z));
  }
  radar(w: World, me: string, t: number) {
    if (t - this.mapTime < 0.1) return;
    this.mapTime = t;
    const c = this.map.getContext('2d')!;
    c.fillStyle = '#578545';
    c.fillRect(0, 0, 320, 320);
    const dot = (p: Point, r: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(160 + p.x * 5.1, 160 + p.z * 5.1, r, 0, Math.PI * 2);
      c.fill();
    };
    for (const [i, k] of land) dot(cells[i], 6, k === 'water' ? '#72c5ed' : '#32663e');
    for (const s of fronts(w.wave))
      for (let l = -2; l < 3; l++) dot(cells[entry(s, l)], 8, '#ff643f');
    dot(pt(0, 0), 18, '#70252b');
    dot(pt(0, 0), 13, '#ffdd85');
    for (const a of w.towers)
      dot(cells[a.spot], a.kind === 'wall' ? 5 : 7, a.kind === 'wall' ? '#aeb5ce' : '#eee1c7');
    for (const m of w.enemies) dot(m, 6, '#ff371d');
    for (const p of online(w)) {
      dot(p, 10, '#173150');
      dot(p, 7, p.name === me ? '#5ae3ff' : color(capes[p.slot]));
      if (p.ping && p.until! > w.time) dot(p.ping, 13, '#ffe443');
    }
    c.beginPath();
    c.strokeStyle = '#fff';
    c.lineWidth = 4;
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const v = this.toGround(x * this.width, y * this.height)!;
      c.lineTo(160 + v.x * 5.1, 160 + v.z * 5.1);
    }
    c.closePath();
    c.stroke();
  }
  route(w: World, preview?: number) {
    const key = w.wave + ';' + w.towers.map((t) => t.spot).join(',') + ';' + preview;
    if (this.layout === key) return;
    this.layout = key;
    if (this.trail) {
      this.scene.remove(this.trail);
      this.trail.geometry.dispose();
    }
    const model = new Model();
    const { next } = field(preview === undefined ? w.towers : [...w.towers, { spot: preview }]);
    const seen = new Set<number>();
    for (const side of fronts(w.wave)) {
      const start = entry(side, 0);
      for (const i of [start, ...path(start, next)]) {
        if (seen.has(i) || next[i] === -1) break;
        seen.add(i);
        const p = cells[i],
          q = cells[next[i]],
          a = Math.atan2(q.x - p.x, q.z - p.z);
        for (let j = 0; j < 2; j++) {
          const x = p.x + Math.sin(a) * j,
            z = p.z + Math.cos(a) * j;
          for (const sign of [-1, 1])
            model.box(
              preview === undefined ? 0xffda7b : 0xfff7d8,
              x + Math.cos(a) * sign * 0.137,
              0.054,
              z - Math.sin(a) * sign * 0.137,
              0.385,
              0.025,
              0.135,
              0,
              a + sign * 0.67,
            );
        }
      }
    }
    this.trail = model.mesh(false);
    this.scene.add(this.trail);
  }
  toGround(x: number, y: number) {
    this.ray.setFromCamera(
      new T.Vector2((2 * x) / this.width - 1, 1 - (2 * y) / this.height),
      this.camera,
    );
    const p = this.ray.ray.intersectPlane(this.plane, new T.Vector3());
    return p ? pt(p.x, p.z) : undefined;
  }
  project(el: HTMLElement, p: Point, h: number) {
    const v = new T.Vector3(p.x, h, p.z).project(this.camera);
    el.style.transform =
      'translate(' +
      Math.round(((v.x + 1) * this.width) / 2) +
      'px,' +
      Math.round(((1 - v.y) * this.height) / 2) +
      'px) translate(-50%,-50%)';
  }
  figure(key: string, type: number | Breed, alive: Set<string>) {
    alive.add(key);
    let item = this.figures.get(key);
    if (!item) {
      const asset = String(type);
      if (!this.assets.has(asset)) this.assets.set(asset, actor(type));
      const mesh = this.assets.get(asset)!.clone();
      mesh.children.forEach((o) => (o.castShadow = false));
      const shadow = new T.Mesh(this.footprint, this.shade);
      shadow.rotation.x = -Math.PI * 0.5;
      shadow.position.y = 0.053;
      mesh.add(shadow);
      const tag = document.createElement('div');
      tag.className = typeof type === 'number' ? 'tag' : 'health';
      this.layer.append(tag);
      if (typeof type === 'number') this.scene.add(mesh);
      item = { mesh, tag };
      this.figures.set(key, item);
    }
    return item;
  }
  walk(
    obj: T.Group,
    x: number,
    z: number,
    angle: number,
    t: number,
    s: number,
    bob: number,
    dt: number,
  ) {
    const move = Math.sin(t * 12 + obj.id);
    if (obj.position.lengthSq() === 0 || Math.hypot(obj.position.x - x, obj.position.z - z) > 1.5)
      obj.position.set(x, 0, z);
    const k = 1 - Math.exp(-dt * 26);
    obj.position.x += (x - obj.position.x) * k;
    obj.position.z += (z - obj.position.z) * k;
    obj.position.y = 0.035 + Math.abs(move) * 0.09 * bob;
    obj.scale.setScalar(s);
    obj.rotation.y = angle;
    obj.children[0].rotation.z = move * 0.063 * bob;
    obj.children[1].position.z = move * 0.135 * bob;
    obj.children[2].position.z = -move * 0.135 * bob;
  }
  draw(w: World, me: string, sel: Selection, t: number) {
    const dt = Math.min(0.1, t - this.lastTime);
    this.lastTime = t;
    if (w.run !== this.lastRun) {
      this.lastRun = w.run;
      for (const v of this.shots.values()) this.scene.remove(...v);
      this.shots.clear();
      for (const f of this.figures.values()) {
        this.scene.remove(f.mesh);
        f.tag.remove();
      }
      this.figures.clear();
    }
    this.terrain(t);
    const hover = sel.kind && sel.aim ? index(sel.aim) : -1;
    const valid = hover >= 0 && !blocked(w, hover);
    this.route(w, valid ? hover : undefined);
    this.radar(w, me, t);
    this.grid.visible = !!sel.kind;
    this.cursor.visible = hover >= 0;
    if (hover >= 0) {
      const p = cells[hover];
      this.cursor.position.set(p.x, 0.09, p.z);
      this.cursor.material.color.set(valid ? 0xa6ff75 : 0xf22c22);
    }
    const placed = new Set<string>(),
      labels = new Set<number>();
    for (const tower of w.towers) {
      const spot = tower.spot,
        p = cells[spot];
      const key = spot + ':' + tower.kind + tower.level;
      placed.add(key);
      const unit = tower.kind + tower.level;
      let mesh = this.placed.get(key);
      if (!mesh) {
        if (!this.buildings.has(unit)) this.buildings.set(unit, turret(tower.kind, tower.level));
        mesh = this.buildings.get(unit)!.clone();
        this.placed.set(key, mesh);
        mesh.position.set(p.x, 0.035, p.z);
        this.scene.add(mesh);
        this.renderer.shadowMap.needsUpdate = true;
      }
      if (tower.kind === 'wall' && sel.spot !== spot && tower.hp === durability(tower)) continue;
      let label = this.labels.get(spot);
      if (!label) {
        label = document.createElement('button');
        label.onclick = () => this.choose(spot);
        this.layer.append(label);
        this.labels.set(spot, label);
      }
      labels.add(spot);
      label.className = 'spot built' + (sel.spot === spot ? ' selected' : '');
      label.setAttribute(
        'aria-label',
        towers[tower.kind].name + ' level ' + tower.level + ', at ' + p.x + ',' + p.z,
      );
      label.dataset.level =
        tower.hp < durability(tower)
          ? Math.ceil((100 * tower.hp) / durability(tower)) + '%'
          : '★'.repeat(tower.level);
      this.project(label, p, 1.12);
      label.disabled = !!(sel.meteor || sel.ping || sel.kind);
    }
    for (const [i, label] of this.labels)
      if (!labels.has(i)) {
        label.remove();
        this.labels.delete(i);
      }
    for (const [key, mesh] of this.placed)
      if (!placed.has(key)) {
        this.scene.remove(mesh);
        this.placed.delete(key);
        this.renderer.shadowMap.needsUpdate = true;
      }
    const pinged = new Set<string>();
    for (const p of online(w)) {
      if (!p.ping || !p.until || p.until <= w.time) continue;
      pinged.add(p.name);
      let tag = this.pings.get(p.name);
      if (!tag) {
        tag = document.createElement('div');
        tag.className = 'tag';
        this.layer.append(tag);
        this.pings.set(p.name, tag);
      }
      tag.textContent = '⚑ ' + p.name;
      tag.style.setProperty('--cape', color(capes[p.slot]));
      this.project(tag, p.ping, 1 + 0.15 * Math.sin(t * 5));
    }
    for (const [k, v] of this.pings)
      if (!pinged.has(k)) {
        v.remove();
        this.pings.delete(k);
      }
    const alive = new Set<string>();
    this.marker.visible = false;
    for (const p of online(w)) {
      const { mesh, tag } = this.figure('p' + p.slot, p.slot, alive);
      const moving = distance(p, p.target) > 0.03;
      const target = moving ? cells[p.route[0]] : w.enemies.find((m) => distance(p, m) < 5.5);
      const angle = target ? Math.atan2(target.x - p.x, target.z - p.z) : -0.26;
      this.walk(mesh, p.x, p.z, angle, t, 1.07, moving ? 1 : 0.12, dt);
      this.project(tag, mesh.position, 2.04);
      const self = me === p.name;
      const label = self ? 'YOU' : p.name;
      if (tag.textContent !== label) tag.textContent = label;
      tag.style.setProperty('--cape', color(capes[p.slot]));
      if (self && moving) {
        this.marker.position.set(p.target.x, 0.067, p.target.z);
        this.marker.visible = true;
        this.marker.scale.setScalar(0.37 + 0.05 * Math.sin(t * 15));
      }
    }
    for (const parts of this.batches.values()) for (const part of parts) part.count = 0;
    for (const e of w.enemies) {
      const ndc = this.projected.set(e.x, 0.56, e.z).project(this.camera);
      if (Math.abs(ndc.x) > 1.2 || Math.abs(ndc.y) > 1.22) continue;
      const { mesh, tag } = this.figure('e' + e.id, e.kind, alive);
      const a = e,
        b = cells[e.to] ?? pt(0, 0);
      const size =
        (e.kind === 'b' ? 1.48 : e.kind === 'a' ? 1.04 : 0.85) * (w.tick - e.hit < 2 ? 1.1 : 1);
      this.walk(mesh, e.x, e.z, Math.atan2(b.x - a.x, b.z - a.z), t, size, 1, dt);
      this.batch(e.kind, mesh);
      tag.hidden = e.hp === e.max && e.kind !== 'b';
      if (tag.hidden) continue;
      this.project(tag, mesh.position, size * 1.65 + mesh.position.y);
      tag.style.setProperty('--hp', Math.ceil((100 * e.hp) / e.max) + '%');
      tag.style.setProperty('--bar', w.tick < e.chill ? '#46efff' : '#fc5450');
    }
    for (const parts of this.batches.values())
      for (const part of parts) if (part.count) part.instanceMatrix.needsUpdate = true;
    for (const [key, f] of this.figures)
      if (!alive.has(key)) {
        f.tag.remove();
        this.scene.remove(f.mesh);
        this.figures.delete(key);
      }
    const tower = w.towers.find((t) => t.spot === sel.spot);
    const focus = sel.spot === undefined ? (sel.kind ? cells[hover] : sel.aim) : cells[sel.spot];
    const kind = tower?.kind ?? sel.kind;
    this.area.visible = this.outline.visible = !!focus && (!!kind || !!sel.meteor);
    if (focus && this.area.visible) {
      for (const m of [this.area, this.outline]) {
        m.position.set(focus.x, 0.065, focus.z);
        m.scale.setScalar(kind ? range(kind, tower?.level) : 3.8);
        m.material.color.set(kind ? towers[kind].color : '#ff6024');
      }
    }
    this.fx(w);
    this.renderer.render(this.scene, this.camera);
  }
  fx(w: World) {
    const used = new Set<number>();
    for (const f of w.effects.slice(-55)) {
      const age = ((w.tick - f.at) * STEP) / 1000;
      const time = f.type === 'meteor' ? 0.69 : f.from ? 0.27 : 0.5;
      if (age >= time) continue;
      const u = age / time;
      used.add(f.id);
      let list = this.shots.get(f.id);
      if (!list) {
        list = this.particles(f);
        this.shots.set(f.id, list);
        this.scene.add(...list);
      }
      if (f.from) {
        const from = f.from;
        const y =
          f.type === 'bolt'
            ? 1.1
            : f.type === 'storm' && !w.towers.some((t) => distance(cells[t.spot], from) < 0.01)
              ? 0.8
              : 2.4;
        list.forEach((o, i) => {
          const progress = Math.max(0, u - i * 0.068);
          o.position.set(
            from.x + (f.x - from.x) * progress,
            y +
              (0.67 - y) * progress +
              (f.type === 'cannon' ? Math.sin(progress * Math.PI) * 1.38 : 0),
            from.z + (f.z - from.z) * progress,
          );
          o.scale.setScalar((1 - (i / list.length) * 0.7) * (f.type === 'cannon' ? 1.55 : 1.13));
        });
      } else {
        for (let i = 0; i < list.length; i++) {
          const a = i * 2.4,
            r = u * (f.type === 'meteor' ? 2.7 : 0.83);
          if (i === 0) {
            list[i].position.set(f.x, 0.27, f.z);
            list[i].rotation.x = -Math.PI / 2;
            list[i].scale.setScalar(r);
          } else {
            list[i].position.set(
              f.x + r * Math.sin(a),
              0.25 + Math.sin(u * Math.PI) * (1 + (i % 4) * 0.34),
              f.z + r * Math.cos(a),
            );
            list[i].scale.setScalar((1 - u) * (f.type === 'meteor' ? 3 : 1.6));
          }
        }
      }
    }
    for (const [id, v] of this.shots)
      if (!used.has(id)) {
        this.scene.remove(...v);
        this.shots.delete(id);
      }
  }
  particles(f: Fx) {
    const color = {
      wall: '#cccccc',
      meteor: '#ff5e1f',
      death: '#ffdf44',
      leak: '#ff2222',
      build: '#fff685',
      reward: '#ffdc33',
      bolt: '#fffc9e',
      cannon: '#362633',
      ranger: '#ffec86',
      storm: '#db74ff',
      frost: '#80ffff',
    }[f.type];
    if (!this.dyes.has(color))
      this.dyes.set(color, new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
    return Array.from(
      { length: f.from ? 6 : f.type === 'meteor' ? 25 : 9 },
      (_, i) =>
        new T.Mesh(f.from ? this.orb : i === 0 ? this.ring : this.spark, this.dyes.get(color)),
    );
  }
}
