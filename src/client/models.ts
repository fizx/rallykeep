import * as T from 'three';
import type { Breed, Kind } from '../shared/game';

const base = new T.MeshLambertMaterial({
  vertexColors: true,
  flatShading: true,
  side: T.DoubleSide,
});
const shapes = new Map<string, T.BufferGeometry>();
function shape(key: string, make: () => T.BufferGeometry) {
  let g = shapes.get(key);
  if (!g) {
    g = make();
    shapes.set(key, g);
  }
  return g;
}
export const gold = 0xffbf36,
  iron = 0x364256,
  dark = 0x252437,
  stone = 0x98a3b5,
  white = 0xffecc5,
  roof = 0xd73232,
  wood = 0x9d532c;
export const capes = [
  0x3f8bff, 0xf15055, 0x8e4bed, 0x27d6ba, 0xffad13, 0xff65bd, 0x74c934, 0xfe6d2c,
];
// Batch once at creation, so hundreds of stones and tufts share one draw call.
export class Model {
  positions: number[] = [];
  colors: number[] = [];
  color = new T.Color();
  matrix = new T.Matrix4();
  vector = new T.Vector3();
  origin = new T.Vector3();
  scale = new T.Vector3();
  rotation = new T.Quaternion();
  add(
    geometry: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.color.set(c);
    this.rotation.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    this.matrix.compose(this.origin.set(x, y, z), this.rotation, this.scale.set(w, h, d));
    const pos = geometry.getAttribute('position'),
      idx = geometry.index;
    for (let i = 0; i < (idx?.count ?? pos.count); i++) {
      this.vector.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(this.matrix);
      this.positions.push(this.vector.x, this.vector.y, this.vector.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.add(
      shape('box', () => new T.BoxGeometry()),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      rx,
      ry,
      rz,
    );
  }
  cyl(
    c: number,
    x: number,
    y: number,
    z: number,
    bottom: number,
    top: number,
    h: number,
    n = 10,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const ratio = top / bottom;
    this.add(
      shape('c' + n + ':' + ratio.toFixed(2), () => new T.CylinderGeometry(ratio, 1, 1, n)),
      c,
      x,
      y,
      z,
      bottom,
      h,
      bottom,
      rx,
      ry,
      rz,
    );
  }
  rock(c: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, angle = 0) {
    this.add(
      shape('rock', () => new T.DodecahedronGeometry(1)),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      0,
      angle,
    );
  }
  gem(c: number, x: number, y: number, z: number, r: number, h: number, angle = 0) {
    this.add(
      shape('gem', () => new T.OctahedronGeometry(1)),
      c,
      x,
      y,
      z,
      r,
      h,
      r,
      0,
      0,
      angle,
    );
  }
  tri(c: number, ...v: number[]) {
    this.positions.push(...v);
    this.color.set(c);
    for (let i = 0; i < v.length; i += 3)
      this.colors.push(this.color.r, this.color.g, this.color.b);
  }
  mesh(shadows = true) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, base);
    m.castShadow = shadows;
    m.receiveShadow = true;
    return m;
  }
}
export function castle() {
  const m = new Model();
  const cream = 0xffedce,
    sand = 0xd5b798,
    blue = 0x45435b;
  m.box(0x807582, 0, 0.17, 0, 3.69, 0.38, 3.36);
  m.box(sand, 0, 0.4, 0, 3.46, 0.42, 3.14);
  m.box(cream, 0, 1.12, 0, 3.25, 1.45, 2.95);
  for (let i = -3; i <= 3; i++) {
    m.box(cream, i * 0.45, 2, 1.37, 0.28, 0.4, 0.25);
    m.box(cream, -1.51, 2, i * 0.42, 0.25, 0.42, 0.26);
  }
  m.box(sand, 0, 1.69, 1.5, 3.31, 0.14, 0.13);
  function spire(x: number, z: number, h: number, r: number) {
    m.cyl(sand, x, 0.53, z, r * 1.09, r, 0.65, 12);
    m.cyl(cream, x, (h + 0.6) / 2, z, r, 0.93 * r, h - 0.6, 12);
    m.cyl(sand, x, h - 0.24, z, r * 0.93, r * 1.1, 0.24, 12);
    m.cyl(cream, x, h - 0.07, z, r * 1.13, r * 1.13, 0.19, 12);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      m.box(
        blue,
        x + Math.sin(a) * r * 0.97,
        h - 0.77,
        z + Math.cos(a) * r * 0.97,
        0.13,
        0.41,
        0.048,
        0,
        a,
      );
    }
    m.cyl(0x782941, x, h + 0.08, z, r * 1.26, r * 1.26, 0.16, 12);
    m.cyl(roof, x, h + 0.42 * r, z, 1.27 * r, 0.84 * r, 0.8 * r, 12);
    m.cyl(0xf54732, x, h + 1.36 * r, z, 0.96 * r, 0.045, 1.45 * r, 12);
    m.rock(gold, x, h + 2.09 * r, z, 0.105, 0.14, 0.105);
  }
  spire(0, -0.34, 3.08, 0.9);
  for (const x of [-1.36, 1.36])
    for (const z of [-1.22, 1.22]) spire(x, z, z < 0 ? 2.48 : 2.23, 0.535);
  for (const a of [-Math.PI / 2, 0]) {
    const s = Math.sin(a),
      c = Math.cos(a);
    const gate = (
      k: number,
      y: number,
      l: number,
      w: number,
      h: number,
      d: number,
      color: number,
    ) => m.box(color, k * c + s * l, y, l * c - k * s, w, h, d, 0, a);
    gate(0, 0.86, 1.64, 1.21, 1.55, 0.22, sand);
    gate(0, 0.69, 1.78, 0.93, 1.32, 0.075, 0x3d2431);
    gate(0, 0.67, 1.83, 0.78, 1.19, 0.1, 0x914222);
    for (let i = -2; i < 3; i++) gate(i * 0.16, 0.69, 1.9, 0.027, 1.15, 0.035, 0x5a2b26);
    for (const i of [-1, 1]) {
      gate(i * 0.55, 0.82, 1.77, 0.2, 1.49, 0.25, cream);
      gate(i * 0.86, 1.3, 1.65, 0.29, 0.73, 0.07, roof);
      gate(i * 0.86, 1.49, 1.7, 0.35, 0.06, 0.06, gold);
    }
    gate(0, 1.57, 1.79, 1.3, 0.18, 0.28, cream);
    gate(0, 1.78, 1.95, 0.41, 0.53, 0.08, roof);
    gate(0, 1.84, 2, 0.22, 0.23, 0.06, gold);
  }
  m.cyl(wood, 0, 5.38, -0.34, 0.042, 0.04, 1.01);
  m.rock(gold, 0, 5.91, -0.34, 0.095, 0.11, 0.095);
  return m.mesh();
}
export function turret(kind: Kind, level: number) {
  const m = new Model();
  if (kind === 'wall') {
    m.box(iron, 0, 0.18, 0, 2, 0.36, 2);
    for (let j = 0; j < 2; j++) {
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          m.box(
            (j + a + b) % 2 ? 0xb7bdc7 : 0x8f9aa8,
            0.495 * a,
            0.51 + j * 0.42,
            0.495 * b,
            0.96,
            0.402,
            0.96,
          );
    }
    m.box(0xddd2c5, 0, 1.22, 0, 1.99, 0.21, 1.99);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) m.box(0xbabcca, 0.71 * a, 1.47, 0.71 * b, 0.52, 0.34, 0.52);
    return m.mesh();
  }
  const accent = { ranger: 0x69b526, cannon: 0xec5026, frost: 0x3acaff, storm: 0x9746ec }[kind];
  const body = kind === 'ranger' ? wood : kind === 'storm' ? 0x4c4779 : stone;
  const height = 1.06 + 0.18 * (level - 1);
  m.cyl(iron, 0, 0.14, 0, 0.83, 0.83, 0.27);
  m.cyl(stone, 0, 0.32, 0, 0.77, 0.69, 0.26);
  m.cyl(body, 0, 0.44 + height / 2, 0, 0.64, 0.53, height);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 0.2,
      x = Math.sin(a),
      z = Math.cos(a);
    m.box(
      i % 2 ? accent : dark,
      0.6 * x,
      height * 0.5 + 0.42,
      0.6 * z,
      i % 2 ? 0.23 : 0.08,
      height * 0.66,
      0.075,
      0,
      a,
    );
    if (i % 2) m.box(gold, 0.65 * x, height * 0.5 + 0.51, 0.65 * z, 0.13, 0.13, 0.04, 0, a, 0.78);
  }
  const y = height + 0.38;
  m.cyl(level > 1 ? gold : iron, 0, y, 0, 0.66, 0.8, 0.25);
  m.cyl(level > 2 ? gold : white, 0, y + 0.16, 0, 0.8, 0.8, 0.115);
  if (kind === 'ranger') {
    m.cyl(dark, 0, y + 0.38, 0, 0.5, 0.5, 0.4);
    for (const s of [-1, 1])
      for (const v of [-1, 1]) m.box(wood, 0.4 * s, y + 0.38, 0.4 * v, 0.13, 0.46, 0.13);
    m.cyl(0x296438, 0, y + 0.68, 0, 0.94, 0.6, 0.32);
    m.cyl(accent, 0, y + 1.01, 0, 0.75, 0.08, 0.6);
    m.gem(gold, 0, y + 1.37, 0, 0.135, 0.23);
  } else if (kind === 'cannon') {
    m.cyl(0x75352d, 0, y + 0.37, 0, 0.63, 0.59, 0.37);
    m.rock(iron, 0, y + 0.62, 0.03, 0.51, 0.47, 0.52);
    m.cyl(dark, -0.32, y + 0.83, 0, 0.39, 0.31, 1.16, 12, 0, 0, 1.04);
    m.cyl(gold, -0.72, y + 1.07, 0, 0.37, 0.37, 0.19, 12, 0, 0, 1.04);
    m.cyl(0x151525, -0.83, y + 1.14, 0, 0.28, 0.28, 0.05, 12, 0, 0, 1.04);
  } else if (kind === 'frost') {
    m.gem(0x4adfff, 0, y + 1, 0, 0.59, 1.09);
    for (let i = 0; i < 6; i++)
      m.gem(
        i % 2 ? 0xb4faff : 0x438efc,
        Math.sin(i * 1.047) * 0.47,
        y + 0.51,
        Math.cos(i * 1.047) * 0.47,
        0.27,
        0.61,
        -Math.sin(i * 1.047) * 0.47,
      );
  } else {
    for (const i of [-1, 1]) m.cyl(gold, 0.57 * i, y + 0.7, 0, 0.22, 0.03, 1.2, 7, 0, 0, -0.19 * i);
    m.cyl(accent, 0, y + 0.39, 0, 0.53, 0.35, 0.43);
    m.rock(0xca65ff, 0, y + 1.06, 0, 0.535, 0.55, 0.53);
    m.gem(0xffddff, 0, y + 1.57, 0, 0.13, 0.21);
  }
  return m.mesh();
}
export function actor(kind: Breed | number) {
  const m = new Model();
  if (typeof kind === 'number') {
    const cloth = capes[kind];
    m.box(cloth, 0, 0.55, -0.22, 0.55, 0.71, 0.125, -0.26);
    m.cyl(cloth, 0, 0.48, 0, 0.31, 0.23, 0.55, 8);
    m.cyl(gold, 0, 0.37, 0, 0.305, 0.31, 0.105);
    m.box(iron, 0, 0.92, 0, 0.64, 0.57, 0.54);
    m.cyl(0xe6f1ff, 0, 1.12, 0, 0.43, 0.34, 0.27, 8);
    m.box(cloth, 0, 1.34, -0.065, 0.16, 0.23, 0.46, 0.15);
    m.box(cloth, 0, 1.22, -0.35, 0.16, 0.23, 0.23);
    m.box(dark, 0, 0.94, 0.284, 0.58, 0.15, 0.06);
    for (const i of [-1, 1]) {
      m.box(white, i * 0.14, 0.94, 0.32, 0.073, 0.069, 0.022);
      m.box(stone, i * 0.27, 0.875, 0.19, 0.09, 0.35, 0.26);
      m.rock(stone, 0.31 * i, 0.6, 0.03, 0.15, 0.17, 0.17);
    }
    m.box(gold, 0, 0.91, 0.33, 0.069, 0.31, 0.047);
    m.box(0xd3edff, 0.46, 0.8, 0.21, 0.104, 0.74, 0.096, 0, 0, -0.21);
    m.box(gold, 0.4, 0.51, 0.21, 0.32, 0.078, 0.11);
    m.cyl(cloth, -0.33, 0.49, 0.26, 0.26, 0.26, 0.1, 8, Math.PI / 2);
    m.gem(gold, -0.33, 0.5, 0.34, 0.115, 0.135);
  } else if (kind === 'w') {
    m.box(iron, 0, 0.41, 0, 0.44, 0.4, 0.84);
    m.box(0x56647a, 0, 0.61, 0.37, 0.57, 0.51, 0.51);
    m.box(white, 0, 0.52, 0.65, 0.36, 0.21, 0.27);
    m.box(dark, 0, 0.58, 0.79, 0.2, 0.15, 0.1);
    m.box(roof, 0, 0.5, 0.1, 0.51, 0.45, 0.13);
    for (const s of [-1, 1]) {
      m.box(0xff9327, s * 0.17, 0.69, 0.633, 0.1, 0.08, 0.035);
      m.cyl(iron, s * 0.2, 0.93, 0.3, 0.165, 0, 0.34, 4);
    }
    m.box(iron, 0, 0.65, -0.55, 0.2, 0.2, 0.57, 0.62);
  } else {
    const armored = kind === 'a',
      king = kind === 'b';
    m.cyl(armored ? iron : king ? roof : wood, 0, 0.39, 0, 0.31, 0.265, 0.43, 8);
    m.box(0x7bb62f, 0, 0.78, 0, 0.66, 0.55, 0.57);
    for (const s of [-1, 1]) {
      m.gem(0x78bb38, 0.38 * s, 0.85, 0, 0.128, 0.27, -s * 0.91);
      m.box(dark, 0.155 * s, 0.813, 0.299, 0.175, 0.087, 0.045, 0, 0, s * 0.23);
      m.box(white, 0.167 * s, 0.574, 0.299, 0.072, 0.113, 0.048);
      m.rock(armored ? stone : 0x8bc63b, 0.3 * s, 0.45, 0, 0.13, 0.14, 0.13);
    }
    m.box(0x58921e, 0, 0.685, 0.317, 0.116, 0.086, 0.077);
    if (king) {
      m.cyl(gold, 0, 1.05, 0, 0.44, 0.46, 0.19, 8);
      for (let i = 0; i < 7; i++)
        m.cyl(gold, 0.37 * Math.sin(i * 0.9), 1.22, 0.37 * Math.cos(i * 0.9), 0.124, 0, 0.31, 4);
      m.cyl(wood, 0.5, 0.62, 0.16, 0.065, 0.111, 0.98);
      m.rock(iron, 0.5, 1.11, 0.16, 0.225, 0.28, 0.225);
    } else {
      m.cyl(armored ? iron : 0xa73a28, 0, 1.03, 0, 0.47, 0.28, 0.265, 8);
      m.cyl(armored ? stone : roof, 0, 0.94, 0, 0.468, 0.46, 0.08, 8);
      if (armored) {
        for (const s of [-1, 1]) m.cyl(white, 0.36 * s, 1.18, 0, 0.115, 0, 0.38, 6, 0, 0, -s * 0.6);
        m.cyl(iron, -0.28, 0.4, 0.32, 0.295, 0.295, 0.12, 8, Math.PI / 2);
      }
    }
  }
  const group = new T.Group();
  group.add(m.mesh());
  for (const s of [-1, 1]) {
    const boot = new Model();
    boot.box(dark, 0.155 * s, 0.126, 0.055, 0.185, 0.25, 0.27);
    if (kind === 'w') boot.box(iron, 0.155 * s, 0.125, -0.28, 0.15, 0.25, 0.15);
    group.add(boot.mesh());
  }
  return group;
}
