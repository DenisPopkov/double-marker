import { ampKeys, ampKnobs, chain, change, effects, preamp, type Rig, type Pedal } from './rig';

export type RoomView = 'room' | 'board' | 'amp';
export type Action =
  { kind: 'dial'; slot: number; index: number } | { kind: 'switch' | 'select'; slot: number };
export const orderOf = (rig: Rig) => chain(rig).map((_, i) => i);
export const deviceName = (rig: Rig, i: number) => {
  const item = chain(rig)[i];
  return item === preamp ? 'Преамп' : item ? effects[item.type].name : '';
};
export function dials(rig: Rig, slot: number) {
  const entry = chain(rig)[slot];
  if (!entry) return [];
  if (entry === preamp)
    return ampKeys.map((k) => ({
      name: ampKnobs[k][0],
      description: ampKnobs[k][1],
      min: 0,
      max: 10,
      step: 0.1,
      unit: '',
      value: rig.amp[k],
    }));
  return effects[entry.type].knobs.map((k, i) => ({
    ...k,
    value: entry.values[i],
    description: effects[entry.type].name + ' · ' + k.name,
  }));
}
export function turn(rig: Rig, slot: number, index: number, value: number) {
  const target = chain(rig)[slot];
  const knob = dials(rig, slot)[index];
  if (!target || !knob || !Number.isFinite(value)) return rig;
  const { min, max, step } = knob;
  const snapped = Number(
    Math.min(max, Math.max(min, min + Math.round((value - min) / step) * step)).toFixed(4),
  );
  if (knob.value === snapped) return rig;
  if (target === preamp) return { ...rig, amp: { ...rig.amp, [ampKeys[index]]: snapped } };
  const values = [...target.values] as Pedal['values'];
  values[index] = snapped;
  return change(rig, slot, { ...target, values });
}
export function togglePedal(rig: Rig, slot: number) {
  const item = chain(rig)[slot];
  if (item && item !== preamp) return change(rig, slot, { ...item, on: !item.on });
  return rig;
}
// Slots identify physical units even if the player uses two identical delays.
// A finished cable run is one directed path, with the preamp exactly once.
export function patch(rig: Rig, slots: number[]) {
  const board = chain(rig);
  if (
    slots.length !== board.length ||
    new Set(slots).size !== board.length ||
    slots.some((x) => !Number.isInteger(x) || !board[x])
  )
    return rig;
  const devices = slots.map((i) => board[i]);
  return { ...rig, split: devices.indexOf(preamp), pedals: devices.filter((item) => item !== preamp) };
}
export function relocate(rig: Rig, index: number, destination: number) {
  const slots = orderOf(rig);
  if (
    [index, destination].some((x) => !Number.isInteger(x) || x < 0 || x >= slots.length) ||
    index === destination
  )
    return rig;
  slots.splice(destination, 0, slots.splice(index, 1)[0]);
  return patch(rig, slots);
}
export type Jack = 'guitar' | 'return' | number;
export type Lead = { left: Jack; right: Jack; loop: boolean };
export function cabling(rig: Rig, draft?: number[]): Lead[] {
  const slots = draft ?? orderOf(rig);
  const wires: Lead[] = [];
  let left: Jack = 'guitar';
  for (const right of slots) {
    wires.push({ left, right, loop: wires.some((w) => w.right === rig.split) });
    left = right;
  }
  // No exposed lead is needed when the internal send/return link is in use.
  if (!draft && left !== rig.split) wires.push({ left, right: 'return', loop: true });
  return wires;
}
