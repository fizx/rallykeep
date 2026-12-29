import * as T from 'three';
import { cells, land, random } from '../shared/game';
import { Model, castle, iron, wood, gold, roof } from './models';

export function valley(scene: T.Scene) {
  const rand = random(99);
  const pick = (list: number[]) => list[Math.floor(rand() * list.length)];
  const ground = new Model(),
    m = new Model(),
    small = new Model(),
    water = new Model();
  ground.box(0x20b5cd, 0, -1.74, 0, 250, 1, 250);
  ground.box(0x54dace, 0, -1.24, 0, 66.5, 0.08, 66.5);
  ground.box(0xb68255, 0, -0.95, 0, 62.7, 1.6, 62.7);
  ground.box(0x86be46, 0, -0.21, 0, 62.46, 0.42, 62.46);
  for (let i = 0; i < 2300; i++)
    water.box(
      i % 2 ? 0x79f5fd : 0x6bdfeb,
      rand() * 110 - 55,
      -1.183,
      rand() * 110 - 55,
      0.2 + rand() * 0.63,
      0.013,
      0.077,
    );
  function pine(x: number, z: number, size: number) {
    const c = pick([0x287748, 0x247355, 0x297d47, 0x37974a, 0x458b3d]);
    m.cyl(wood, x, size * 0.38, z, 0.136 * size, 0.12 * size, size * 0.74, 6);
    for (let k = 0; k < 3; k++)
      m.cyl(
        c + 0x101002 * k,
        x,
        (1.05 + 0.52 * k) * size,
        z,
        (0.774 - 0.125 * k) * size,
        0.027 * size,
        1.39 * size,
        7,
        0,
        k * 1.8,
      );
  }
  function oak(x: number, z: number, size: number) {
    m.cyl(wood, x, 0.68 * size, z, 0.16 * size, 0.12 * size, size * 1.36, 7);
    const color = pick([0x61a831, 0x8eb62f, 0xf59127, 0xffb62d, 0x599f22]);
    for (let i = -1; i <= 1; i++)
      m.rock(
        color,
        x + 0.5 * i * size,
        (i === 0 ? 1.87 : 1.49) * size,
        z + i * 0.24,
        0.75 * size,
        0.82 * size,
        0.78 * size,
        rand(),
      );
  }

  for (const [i, kind] of land) {
    const { x, z } = cells[i];
    if (kind === 'pine') {
      pine(x, z, 1.22);
      pine(x + 0.58, z + 0.36, 0.59);
    } else if (kind === 'oak') oak(x, z, 1.07);
    else if (kind === 'stone') {
      for (let n = 0; n < 3; n++)
        m.rock(
          n === 1 ? 0x9ca0ab : 0x73767e,
          x + Math.sin(2 * n) * 0.5,
          0.35,
          z + Math.cos(2 * n) * 0.52,
          0.8,
          n === 0 ? 1.03 : 0.63,
          0.74,
          rand(),
        );
    } else {
      ground.box(0x1caec4, x, 0.024, z, 2.008, 0.02, 2.008);
      for (let n = 0; n < 3; n++)
        water.box(
          0x9cf4eb,
          x + rand() * 1.2 - 0.6,
          0.067,
          z + rand() * 1.2 - 0.6,
          0.31,
          0.019,
          0.06,
        );
      if (rand() < 0.4) m.cyl(0x4fa34a, x, 0.07, z, 0.37, 0.36, 0.05, 7);
    }
    if (kind !== 'water') {
      for (let j = 0; j < 3; j++)
        m.rock(
          pick([0x479030, 0x5c9e2c, 0x76b536]),
          x + rand() * 1.17 - 0.55,
          0.2,
          z + rand() - 0.4,
          0.42,
          0.32,
          0.38,
          rand(),
        );
    }
  }
  for (let i = 0; i < 5700; i++) {
    const x = rand() * 62 - 31,
      z = rand() * 62 - 31;
    const u = rand();
    if (u < 0.06) {
      const r = 0.085 + rand() * 0.14;
      small.rock(pick([0x95948f, 0xb0a6a0, 0x858589]), x, 0.05, z, r, r * 0.6, r * 0.8, rand() * 3);
    } else if (u < 0.128) {
      const color = pick([0xffee75, 0xffd135, 0xffffff, 0xff8a39, 0xe287ef]);
      for (let j = 0; j < 3; j++)
        small.cyl(color, x + rand() * 0.32, 0.105, z + rand() * 0.32, 0.054, 0.083, 0.078, 5);
    } else if (u < 0.49) {
      for (let j = -1; j <= 1; j++)
        small.tri(
          j === 1 ? 0xadd549 : 0x609c30,
          x - 0.04,
          0,
          z,
          x + j * 0.142,
          0.097 + rand() * 0.13,
          z - 0.04,
          x + 0.05,
          0,
          z + 0.05,
        );
    } else {
      const r = 0.16 + rand() * 0.55;
      small.cyl(pick([0x90c44c, 0x81b749, 0x9acb51, 0x7cb446]), x, 0.005, z, r, r, 0.005, 6);
    }
  }
  // Castle court, gates, and landing bridges.
  ground.cyl(0xbd8e50, 0, 0.018, 0, 3.09, 3.09, 0.02, 12);
  ground.cyl(0xf3c675, 0, 0.038, 0, 2.96, 2.96, 0.02, 12);
  for (let d = 0; d < 4; d++) {
    const angle = (d * Math.PI) / 2,
      s = Math.sin(angle),
      c = Math.cos(angle);
    for (let j = 0; j < 17; j++) {
      const u = (j - 8) * 0.75;
      if (Math.abs(u) > 2.26)
        m.box(j % 2 ? 0xb8ac8d : 0xe2bd82, c * u, 0.066, s * u, 0.65, 0.05, 0.52, 0, angle);
    }
    for (let j = 0; j < 13; j++) {
      const r = 31.22 + 0.4 * j;
      m.box(
        pick([0xc3773b, 0xe0984a, 0xbb683a]),
        r * s,
        -0.06,
        r * c,
        10.13,
        0.25,
        0.365,
        0,
        angle,
      );
    }
    for (const q of [-1, 1]) {
      const x = 31.27 * s + 5.17 * q * c,
        z = 31.27 * c - 5.17 * q * s;
      m.cyl(wood, x, 0.97, z, 0.16, 0.137, 4);
      m.cyl(iron, x, 1.28, z, 0.173, 0.17, 0.27);
      m.box(roof, x, 2.31, z, 0.158, 1.08, 1.44, 0, angle);
      m.rock(gold, x, 3, z, 0.17, 0.16, 0.17);
    }
    for (let j = -30; j < 31; j++) {
      if (Math.abs(j) < 5) continue;
      const x = 31.37 * s + j * c,
        z = 31.37 * c - j * s;
      m.rock(
        pick([0x777678, 0x828184, 0xafaaa0]),
        x,
        -0.74,
        z,
        0.76,
        0.62 + rand() * 0.42,
        0.76,
        rand(),
      );
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    if (i % 3 !== 0)
      for (let j = 0; j < 3; j++)
        m.rock(
          pick([0x418c32, 0x78b337, 0x579d32]),
          Math.cos(a) * 2.41 + rand() * 0.45 - 0.25,
          0.2,
          Math.sin(a) * 2.41 + rand() * 0.45 - 0.25,
          0.42,
          0.35,
          0.42,
          rand(),
        );
  }
  const keep = castle(),
    ripples = water.mesh(false);
  scene.add(ground.mesh(false), m.mesh(), small.mesh(false), keep, ripples);
  const flags = new Model();
  for (let i = 0; i < 7; i++) {
    const h = i < 4 ? 0.62 : 0.61 - (i - 3) * 0.15;
    flags.box(roof, 0.072 + i * 0.153, 0, 0.068 * Math.sin(i), 0.175, h, 0.057, 0, 0);
    if (i === 2) flags.box(gold, 0.36, 0, 0.06, 0.22, 0.22, 0.09, 0, 0, 0.77);
  }
  const flag = flags.mesh();
  flag.position.set(0, 5.5, -0.34);
  scene.add(flag);

  return (t: number) => {
    ripples.position.z = 0.13 * Math.sin(t * 2);
    flag.rotation.y = 0.39 + 0.31 * Math.sin(4 * t);
  };
}
