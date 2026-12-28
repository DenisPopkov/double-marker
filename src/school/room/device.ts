import * as T from 'three';
import {
  box,
  contact,
  decal,
  disc,
  group,
  map,
  noise,
  panel,
  ring,
  surface,
  tint,
  tube,
  type Point,
} from '../models/world';
import {
  cabinetColors,
  controlXs,
  fascia,
  grille,
  jackPositions,
  lettering,
  pedalLabel,
  shell,
} from './materials';
import { effects, type Pedal, type Rig } from '../../music/rig';
import type { Action } from '../../music/room';

export type Port = { at: T.Vector3; dir: T.Vector3 };
export type Device = {
  root: T.Group;
  knobs: T.Group[];
  lamp: T.MeshBasicMaterial;
  input: Port;
  output: Port;
  back?: Port;
};
export function position(root: T.Group, at: Point, dir: Point): Port {
  return {
    at: root.localToWorld(new T.Vector3(...at)),
    dir: new T.Vector3(...dir).transformDirection(root.matrixWorld),
  };
}
function control(parent: T.Group, at: Point, slot: number, index: number, face = false) {
  const shaft = group(parent, at);
  if (face) shaft.rotation.x = Math.PI / 2;
  else shaft.scale.setScalar(0.89);
  shaft.userData.action = { kind: 'dial', slot, index } satisfies Action;
  const grip = surface('#121316', 0.5, 0.18),
    alloy = surface('#bcbec1', 0.31, 0.88);
  disc(shaft, 0.148, 0.031, [0, 0.013, 0], alloy);
  disc(shaft, 0.146, 0.025, [0, 0.036, 0], grip);
  const knob = group(shaft, [0, 0.05, 0]);
  disc(knob, 0.13, 0.136, [0, 0.064, 0], grip, 'y', 0.112, 36);
  const ribs = new T.InstancedMesh(new T.BoxGeometry(0.012, 0.116, 0.011), grip, 28);
  const t = new T.Object3D();
  for (let i = 0; i < 28; i++) {
    const a = (i * Math.PI) / 14;
    t.position.set(0.121 * Math.sin(a), 0.063, 0.121 * Math.cos(a));
    t.rotation.set(-0.115, a, 0, 'YXZ');
    t.updateMatrix();
    ribs.setMatrixAt(i, t.matrix);
  }
  knob.add(ribs);
  disc(knob, 0.114, 0.012, [0, 0.139, 0], alloy);
  disc(knob, 0.103, 0.012, [0, 0.145, 0], surface(face ? '#342f2b' : '#2e2e30', 0.33, 0.61));
  box(knob, [0.023, 0.009, 0.091], [0, 0.154, -0.07], tint('#fff4ce'), 0.004, false);
  return knob;
}
function screw(root: T.Object3D, at: Point, front: boolean, amount = 0.038) {
  const g = group(root, at);
  if (front) g.rotation.x = Math.PI / 2;
  disc(g, amount, 0.013, [0, 0, 0], surface('#888a8a', 0.29, 0.87), 'y', amount, 12);
  g.rotation.y = 0.52;
  for (const angle of [0, Math.PI / 2])
    box(g, [amount * 1.5, 0.006, amount * 0.27], [0, 0.008, 0], '#17191d', 0, false).rotation.y = angle;
}
function jack(parent: T.Group, at: Point, axis: 'x' | 'z', sign = 1): Port {
  const g = group(parent, at);
  g.rotation.y = axis === 'x' ? (sign * Math.PI) / 2 : 0;
  const metal = surface('#d4ccc0', 0.29, 0.82);
  disc(g, 0.119, 0.027, [0, 0, 0], surface('#09090b', 0.72), 'z');
  disc(g, 0.108, 0.052, [0, 0, 0.033], metal, 'z', 0.107, 6);
  disc(g, 0.082, 0.013, [0, 0, 0.064], surface('#0f1113', 0.45), 'z');
  ring(g, 0.073, 0.011, [0, 0, 0.075], metal);
  return position(g, [0, 0, 0.07], [0, 0, 1]);
}
export function amp(parent: T.Group, slot: number, rig: Rig, at: Point): Device {
  const root = group(parent, at);
  root.rotation.y = 0.145;
  root.userData.action = { kind: 'select', slot } satisfies Action;
  const head = rig.amp.type;
  const warm = head === 'edge';
  const black = surface('#15161a', 0.43, 0.15),
    plastic = surface('#242328', 0.42, 0.26);
  const trim = surface(warm ? '#d5ad65' : '#bebdba', 0.34, 0.75),
    chrome = surface('#b7b8bc', 0.24, 0.9);
  contact(root, [0, 0.009, 0], 7.46, 3.94, 0.97);
  contact(root, [0, 0.012, 0.8], 6.9, 1.65, 0.92);
  for (const x of [-1.87, 1.87]) for (const z of [-0.68, 0.68]) disc(root, 0.167, 0.2, [x, 0.105, z], black);
  box(root, [4.96, 3.56, 2], [0, 1.96, 0], shell(cabinetColors[head]), 0.13);
  box(root, [4.64, 2.48, 0.067], [0, 1.56, 1], trim, 0.033);
  box(root, [4.586, 2.427, 0.077], [0, 1.56, 1.009], black, 0.033);
  panel(root, [0, 1.56, 1.05], 4.506, 2.362, grille(rig.cabinet, head));
  box(root, [4.66, 0.802, 0.08], [0, 3.164, 1], black, 0.034);
  panel(root, [0, 3.164, 1.043], 4.54, 0.706, fascia(warm));
  box(root, [4.52, 0.027, 0.035], [0, 2.788, 1.057], trim, 0.01);
  const knobs = controlXs.map((x, i) => control(root, [x, 3.17, 1.047], slot, i, true));
  ring(root, 0.069, 0.015, [1.28, 3.17, 1.062], chrome);
  const lamp = tint('#ff4c1f');
  meshLamp(root, [1.28, 3.17, 1.065], lamp, 0.065);
  const input = jack(root, [jackPositions.in, 3.17, 1.05], 'z');
  const output = jack(root, [jackPositions.send, 3.17, 1.05], 'z');
  const back = jack(root, [jackPositions.out, 3.17, 1.05], 'z');
  // Recessed metal badge and raised logo.
  box(root, [1.42, 0.377, 0.047], [0, 2.127, 1.075], black, 0.022);
  const plate = map(840, 206, (c, w, h) => {
    c.strokeStyle = '#c6b78f';
    c.lineWidth = 6;
    c.strokeRect(7, 7, w - 14, h - 14);
    c.fillStyle = '#ff5934';
    for (const x of [92, 148]) {
      c.beginPath();
      c.arc(x, 99, 21, 0, Math.PI * 2);
      c.fill();
    }
    lettering(c, 'DOUBLE MARK', 485, 99, 88, '#fdf8ec', 566, 900);
  });
  decal(root, [0, 2.127, 1.103], 1.379, 0.335, plate);
  box(root, [0.8, 0.197, 0.043], [1.676, 0.602, 1.075], black, 0.019);
  const model = {
    open: 'ONE  •  12',
    pair: 'TWIN  •  12',
    stack: 'QUAD  •  12',
    ir: 'CAB  •  IR',
    off: 'AMP  •  OUT',
  }[rig.cabinet];
  decal(
    root,
    [1.676, 0.602, 1.105],
    0.746,
    0.163,
    map(510, 110, (c, w, h) => lettering(c, model, w / 2, h / 2, 61, '#f3dfaa', 455)),
  );
  for (const x of [-2.277, 2.277])
    for (const y of [0.361, 3.545]) {
      box(root, [0.362, 0.356, 0.302], [x, y, 0.873], plastic, 0.061);
      screw(root, [x, y, 1.029], true, 0.045);
    }
  for (const x of [-0.868, 0.868]) {
    box(root, [0.36, 0.071, 0.46], [x, 3.764, 0], chrome, 0.033);
    box(root, [0.211, 0.098, 0.306], [x, 3.813, 0], black, 0.03);
    for (const z of [-0.167, 0.167]) screw(root, [x, 3.804, z], false, 0.032);
  }
  for (const z of [-0.065, 0, 0.065])
    tube(
      root,
      [
        [-0.88, 3.83, z],
        [-0.74, 3.972, z],
        [-0.49, 4.012, z],
        [0.49, 4.012, z],
        [0.74, 3.972, z],
        [0.88, 3.83, z],
      ],
      0.073,
      black,
      24,
    );
  for (const s of [-1, 1]) {
    box(root, [0.026, 0.83, 1.15], [s * 2.48, 2.4, 0], plastic, 0.01);
    for (let i = 0; i < 7; i++)
      box(root, [0.02, 0.04, 1], [s * 2.497, 2.11 + 0.097 * i, 0], black, 0.009, false);
    for (const z of [-0.7, 0.7])
      for (const y of [0.49, 3.427]) disc(root, 0.044, 0.03, [s * 2.48, y, z], chrome, 'x');
  }
  return { root, input, output, back, knobs, lamp };
}
function meshLamp(root: T.Group, at: Point, paint: T.Material, r: number) {
  const led = new T.Mesh(new T.SphereGeometry(r, 16, 8), paint);
  led.position.set(...at);
  root.add(led);
}
export function stomp(parent: T.Group, slot: number, unit: Pedal, at: Point): Device {
  const root = group(parent, at);
  root.userData.action = { kind: 'select', slot } satisfies Action;
  const color = effects[unit.type].color;
  const enamel = surface(color, 0.34, 0.25),
    grip = surface('#18191d', 0.79, 0.01),
    nickel = surface('#c4bdb4', 0.25, 0.84);
  contact(root, [0, 0.011, 0.056], 1.895, 3.1, 0.86);
  box(root, [1.134, 0.09, 2.02], [0, 0.071, 0], grip, 0.042);
  box(root, [1.14, 0.413, 2.04], [0, 0.3, 0], enamel, 0.061);
  box(root, [1.138, 0.262, 1.16], [0, 0.416, 0.407], grip, 0.028);
  const pad = group(root, [0, 0.575, 0.398]);
  pad.userData.action = { kind: 'switch', slot } satisfies Action;
  pad.rotation.x = -0.12;
  box(pad, [1.081, 0.214, 1.159], [0, 0, 0], enamel, 0.043);
  box(pad, [0.995, 0.059, 0.969], [0, 0.125, 0.014], grip, 0.025);
  const padTex = map(520, 488, (c, w, h) => {
    const rng = noise(28);
    for (let y = 26; y < h - 17; y += 12) {
      c.fillStyle = 'rgba(230,230,230,' + (0.077 + rng() * 0.06) + ')';
      c.fillRect(18, y, w - 36, 3);
      c.fillStyle = '#0009';
      c.fillRect(18, y + 4, w - 36, 4);
    }
    c.fillStyle = '#1d1c22';
    c.fillRect(75, 136, 370, 195);
    c.strokeStyle = '#39383d';
    c.lineWidth = 6;
    c.strokeRect(75, 136, 370, 195);
    lettering(c, '● ●', 260, 183, 42, '#99989c');
    lettering(c, 'DM', 260, 259, 102, '#5a595d', 250, 900);
  });
  decal(pad, [0, 0.156, 0.014], 0.978, 0.957, padTex, true);
  disc(root, 0.074, 1.16, [0, 0.436, -0.09], nickel, 'x');
  for (const s of [-1, 1]) disc(root, 0.054, 0.012, [s * 0.584, 0.436, -0.09], grip, 'x');
  disc(root, 0.083, 0.074, [0, 0.424, 1.037], grip, 'z', 0.083, 20);
  const plate = pedalLabel(unit.type);
  decal(root, [0, 0.509, -0.571], 1.095, 0.788, plate, true);
  const knobs = [-0.344, 0, 0.344].map((x, i) => control(root, [x, 0.513, -0.707], slot, i));
  const lamp = tint('#ff3424');
  ring(root, 0.04, 0.009, [0, 0.518, -0.271], nickel, 'y');
  meshLamp(root, [0, 0.525, -0.271], lamp, 0.037);
  const input = jack(root, [0.567, 0.286, -0.38], 'x');
  const output = jack(root, [-0.567, 0.286, -0.38], 'x', -1);
  return { root, knobs, lamp, input, output };
}
