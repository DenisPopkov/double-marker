import * as T from 'three';
import {
  box,
  contact,
  disc,
  group,
  ring,
  surface,
  tube,
  norm,
  disposeTree,
  studio,
  frameCamera,
  type Point,
} from '../models/world';
import { amp, stomp, type Device, type Port } from './device';
import { setRoom } from './materials';
import { chain, preamp, type Rig } from '../../music/rig';
import { cabling, dials, type Action, type RoomView } from '../../music/room';

export type Setup = { rig: Rig; view: RoomView; selected: number; patch?: number[]; angle: number };
function jackEnd(root: T.Group, port: Port) {
  const p = group(root, port.at.toArray());
  p.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), port.dir);
  const metal = surface('#bdb8b1', 0.29, 0.91);
  const rubber = surface('#111217', 0.6, 0.06);
  disc(p, 0.068, 0.081, [0, 0, 0.039], metal, 'z');
  disc(p, 0.091, 0.082, [0, 0, 0.103], metal, 'z', 0.08, 24);
  disc(p, 0.076, 0.118, [0, 0, 0.202], rubber, 'z', 0.049);
  for (let i = 0; i < 4; i++) ring(p, 0.067 - 0.005 * i, 0.006, [0, 0, 0.16 + i * 0.023], rubber);
  return port.at.clone().addScaledVector(port.dir, 0.243);
}
function cables(root: T.Group, rig: Rig, kit: Device[], draft?: number[]) {
  const wires = cabling(rig, draft);
  const ink = surface('#171620', 0.44, 0.22);
  const amber = surface('#cd6427', 0.52, 0.12);
  const turquoise = surface('#2497a5', 0.44, 0.1);
  for (const [index, { left, right, loop }] of wires.entries()) {
    const device = kit[left as number];
    const receiver = right === 'return' ? kit[rig.split].back! : kit[right as number].input;
    const end = jackEnd(root, receiver);
    const start = left === 'guitar' ? new T.Vector3(14.7, 0.07, 5.1) : jackEnd(root, device.output);
    const q: Point[] = [start.toArray()];
    const down = (p: T.Vector3, d: T.Vector3, offset: number): Point =>
      p.clone().addScaledVector(d, offset).toArray();
    const high = left === rig.split,
      into = right === rig.split || right === 'return';
    const s = left === 'guitar' ? start.toArray() : down(start, device.output.dir, 0.07);
    if (left === 'guitar') {
      if (into) {
        q.push(
          [5.2, 0.074, 4.4],
          [1.2, 0.074, 4],
          [-4.37, 0.077, 3.21],
          [-5.04, 0.175, 1.32],
          [end.x - 0.53, 0.991, end.z + 0.58],
        );
      } else {
        q.push(
          [8.42, 0.081, 4.12],
          [Math.max(end.x + 1.77, 5.18), 0.1, end.z + 1.47],
          [end.x + 1, 0.143, end.z + 0.19],
          [end.x + 0.34, 0.46, end.z + 0.033],
        );
      }
    } else if (high) {
      q.push(
        s,
        [start.x + 0.16, start.y - 0.26, start.z + 0.24],
        [start.x + 0.24, 1.27, start.z + 0.29],
        [start.x + 0.331, 0.46, start.z + 0.35],
        [end.x + 0.16, 0.343, end.z - 0.88],
        [end.x + 0.13, end.y - 0.02, end.z - 0.2],
      );
    } else if (into) {
      const away = -0.137;
      q.push(
        s,
        [start.x + away, start.y - 0.07, start.z - 0.153],
        [start.x - 0.16, 0.345, start.z - 0.86],
        [(start.x + end.x) * 0.5, 0.11, end.z + 0.944],
        [end.x - 0.45, 0.154, end.z + 0.55],
        [end.x - 0.375, 0.8, end.z + 0.43],
        [end.x - 0.13, end.y - 0.83, end.z + 0.35],
      );
    } else if (Math.abs(start.z - end.z) < 0.16 && start.x > end.x && start.x - end.x < 1) {
      q.push(
        [start.x - 0.052, start.y, start.z - 0.04],
        [(end.x + start.x) / 2, end.y - 0.06, end.z - 0.202],
        [end.x + 0.052, end.y, end.z - 0.04],
      );
    } else {
      q.push(
        s,
        [start.x - 0.24, start.y + 0.06, start.z - 0.25],
        [start.x - 0.35, 0.84, Math.min(start.z, end.z) - 0.88 - index * 0.035],
        [end.x + 0.27, 0.87, Math.min(start.z, end.z) - 0.93 - index * 0.035],
        [end.x + 0.17, end.y + 0.048, end.z - 0.27],
      );
    }
    if (into) q.push([end.x, end.y - 0.11, end.z + 0.146]);
    q.push(end.toArray());
    tube(
      root,
      q,
      left === 'guitar' ? 0.045 : 0.035,
      loop ? turquoise : left === 'guitar' ? amber : ink,
      Math.max(48, q.length * 12),
      false,
      0.052,
    );
  }
}
function cabinetBase(parent: T.Group, w: number, d: number, x: number, z: number) {
  const rail = surface('#212128', 0.37, 0.55),
    edge = surface('#696872', 0.43, 0.72);
  box(parent, [w, 0.16, d], [x, 0.107, z], rail, 0.065);
  for (let j = 0; j <= 6; j++)
    box(
      parent,
      [w - 0.09, 0.073, (d - 0.45) / 7],
      [x, 0.195, z + ((j - 3) * (d - 0.11)) / 7],
      surface('#262529', 0.85, 0.06),
      0.016,
    );
  for (const sign of [-1, 1]) {
    box(parent, [w, 0.174, 0.05], [x, 0.135, z + (sign * d) / 2], edge, 0.02);
    box(parent, [0.081, 0.18, d - 0.02], [x + (sign * w) / 2, 0.14, z], edge, 0.02);
    for (const s of [-1, 1])
      box(
        parent,
        [0.25, 0.184, 0.278],
        [x + s * (w / 2 - 0.062), 0.146, z + sign * (d / 2 - 0.071)],
        rail,
        0.039,
      );
  }
  contact(parent, [x, 0.016, z], w * 1.55, d * 1.55, 0.94);
}
function assembly(parent: T.Object3D, rig: Rig) {
  const root = group(parent);
  const board = chain(rig);
  const slots = board.length - 1;
  const cols = Math.min(4, Math.max(2, slots <= 4 ? slots : Math.ceil(slots / 2)));
  const rows = slots > 4 ? 2 : 1;
  const cx = cols === 2 ? 2.01 : cols === 3 ? 1.82 : 1.44;
  const cz = rows > 1 ? 2.18 : cols === 2 ? 0.98 : 1.53;
  const width = cols * 2.015 - 0.34,
    depth = 2.68 * rows;
  const center: Point = [-1.76, 0, -1.49];
  let j = 0;
  const devices = board.map((item, i) => {
    if (item === preamp) return amp(root, i, rig, center);
    const col = j % cols,
      row = Math.floor(j / cols);
    const inRow = Math.min(cols, slots - row * cols);
    const x = cx + ((inRow - 1) / 2 - col) * 2.015;
    const z = cz + (row - (rows - 1) / 2) * 2.65;
    j++;
    return stomp(root, i, item, [x, 0.237, z]);
  });
  cabinetBase(root, width, depth, cx, cz);
  const leads = group(root);
  return { root, leads, devices, width, depth, cx, cz, center };
}

export function mountRoom(canvas: HTMLCanvasElement, pick: (a: Action, delta?: number) => void) {
  let state: Setup | undefined;
  let setup: ReturnType<typeof assembly> | undefined;
  let layoutKey = '',
    leadsKey = '';
  const stage = studio(canvas, '#201918', resize);
  const { scene, paint, camera } = stage;
  setRoom(scene);
  function resize() {
    if (!setup || !state) return;
    const { cx, cz, depth, width, center } = setup;
    const { view, angle } = state;
    const look = new T.Vector3();
    const corners: T.Vector3[] = [];
    function bounds(x: number, y: number, z: number, w: number, h: number, d: number) {
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          for (const c of [-1, 1])
            corners.push(new T.Vector3(x + a * w * 0.5, y + b * h * 0.5, z + c * d * 0.5));
    }
    if (view !== 'board') bounds(center[0], 2.041, center[2], 5.12, 4, 2.31);
    if (view !== 'amp') bounds(cx, 0.57, cz, width + 0.05, 1.06, depth + 0.07);
    new T.Box3().setFromPoints(corners).getCenter(look);
    const slope = view === 'amp' ? 0.23 : view === 'board' ? 2.6 : 0.72;
    const yaw = (angle * Math.PI) / 180 + (view === 'room' ? -0.125 : view === 'amp' ? -0.11 : 0);
    const dir = new T.Vector3(Math.sin(yaw), slope, Math.cos(yaw));
    const z = dir.clone().normalize(),
      x = new T.Vector3(0, 1, 0).cross(z).normalize(),
      y = z.clone().cross(x);
    // Recenter the asymmetric silhouette before fitting the camera.
    for (const axis of [x, y]) {
      const l = corners.map((p) => p.clone().sub(look).dot(axis));
      look.addScaledVector(axis, (Math.min(...l) + Math.max(...l)) / 2);
    }
    camera.fov = view === 'room' ? 27 : 24;
    camera.updateProjectionMatrix();
    frameCamera(camera, corners, look, dir, view === 'room' ? 1.025 : 1.067);
    paint();
  }
  function render(next: Setup) {
    state = next;
    const { rig, patch } = state;
    const key = JSON.stringify([rig.split, rig.pedals.map((x) => x.type), rig.amp.type, rig.cabinet]);
    if (!setup || layoutKey !== key) {
      if (setup) {
        scene.remove(setup.root);
        disposeTree(setup.root);
      }
      setup = assembly(scene, rig);
      layoutKey = key;
      leadsKey = '';
    }
    const key2 = JSON.stringify([key, patch]);
    if (key2 !== leadsKey) {
      disposeTree(setup.leads);
      cables(setup.leads, rig, setup.devices, patch);
      leadsKey = key2;
    }
    const list = chain(rig);
    setup.devices.forEach((dev, i) => {
      const item = list[i];
      const controls = dials(rig, i);
      for (const [n, knob] of dev.knobs.entries()) {
        const v = controls[n];
        knob.rotation.y = (0.5 - (v.value - v.min) / (v.max - v.min)) * 1.5 * Math.PI;
      }
      const active = item === preamp ? rig.amp.type !== 'off' : item.on;
      dev.lamp.color.set(patch ? (patch.includes(i) ? '#4efbc6' : '#332627') : active ? '#ff351b' : '#661b15');
      if (active && !patch) dev.lamp.color.multiplyScalar(2.65);
    });
    resize();
  }
  function target(e: PointerEvent): Action | undefined {
    if (!setup) return;
    const hits = stage.pick(
      e.clientX,
      e.clientY,
      setup.devices.map((d) => d.root),
    );
    let o: T.Object3D | null = hits[0]?.object ?? null;
    while (o && !o.userData.action) o = o.parent;
    return o?.userData.action;
  }
  let drag:
    { action: Action; x: number; y: number; initial: number; pointer: number; changed: boolean } | undefined;
  const down = (e: PointerEvent) => {
    if (!state || e.button !== 0 || drag) return;
    const a = target(e);
    if (!a) return;
    const action: Action = state.patch ? { slot: a.slot, kind: 'select' } : a;
    const k = action.kind === 'dial' ? dials(state.rig, a.slot)[action.index] : undefined;
    const initial = k ? (k.value - k.min) / (k.max - k.min) : 0;
    drag = { action, x: e.clientX, y: e.clientY, initial, pointer: e.pointerId, changed: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag) {
      if (e.pointerType === 'mouse') {
        const a = target(e);
        canvas.style.cursor = a ? (a.kind === 'dial' && !state?.patch ? 'ns-resize' : 'pointer') : '';
      }
      return;
    }
    if (drag.pointer !== e.pointerId) return;
    const { action, initial, x, y } = drag;
    if (Math.hypot(e.clientX - x, e.clientY - y) > 4) drag.changed = true;
    if (action.kind === 'dial' && drag.changed)
      pick(action, norm(initial + (y - e.clientY + (e.clientX - x) * 0.38) / 145));
  };
  const release = (e: PointerEvent) => {
    if (drag?.pointer !== e.pointerId) return;
    if (!drag.changed && e.type === 'pointerup') pick(drag.action);
    drag = undefined;
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  return {
    render,
    dispose() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', release);
      canvas.removeEventListener('pointercancel', release);
      canvas.removeEventListener('lostpointercapture', release);
      stage.dispose();
    },
  };
}
