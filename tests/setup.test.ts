import { it, expect } from 'vitest';
import {
  patchInventory,
  planRoutes,
  goals,
  sources,
  paths,
  restoreKit,
  defaultKit,
  blueprints,
  leads,
  ports,
  equipment,
  capabilities,
  kitNote,
} from '../src/school/setup/plan';

it('Для каждого способа и каждого прибора проверяются концы кабелей и число соединений', () => {
  const seen = new Set<string>();
  for (const goal of Object.keys(goals))
    for (const source of Object.keys(sources))
      for (const inChain of [0, 1, 3, 8])
        for (const extra of [true, false]) {
          const kit = restoreKit({ goal, source, inChain, needs48: extra, smallPlug: extra });
          const { options, plan } = planRoutes(kit);
          if (!plan) {
            expect(source).toBe('wood');
            expect(['mic', 'group']).not.toContain(goal);
          }
          for (const r of options) {
            seen.add(r.route);
            expect(r.gear).toContain('guitar');
            expect(r.gear).toHaveLength(new Set(r.gear).size);
            expect(r.ports.every((k) => r.gear.includes(ports[k].of))).toBe(true);
            for (const c of leads) {
              expect(r.cables[c]).toBe(r.runs.filter((v) => v.via === c).length);
              expect(r.short[c]).toBe(r.cables[c]);
            }
            expect(r.runs.every((v) => v.to && v.from && !/speaker out/i.test(v.to + v.from))).toBe(true);
            expect(r.settings.length).toBeGreaterThan(0);
            if (r.gear.includes('amp')) expect(r.cautions[0]).toContain('Speaker Out');
            expect(r.cables.patch).toBe(Math.max(0, r.pedals - 1));
            expect(r.ports.some((p) => p === 'phantom' || p === 'mixerPower')).toBe(
              extra && r.gear.includes('microphone'),
            );
            if (source === 'wood') {
              expect(r.cables.ts).toBe(0);
              expect(r.cables.xlr).toBe(1);
            }
            const complete = restoreKit({
              ...kit,
              route: r.route,
              own: r.gear,
              confirmed: r.ports,
              stock: r.cables,
              pedals: r.pedals,
            });
            expect(planRoutes(complete).plan?.missingCount).toBe(0);
            expect(kitNote(kit, r)).toContain(paths[r.route]);
          }
        }
  expect([...seen].sort()).toEqual(Object.keys(paths).sort());
});
it('План учитывает неполный комплект, в том числе патчи и переходник', () => {
  const kit = restoreKit(blueprints.amp[1]);
  expect(planRoutes(kit).plan?.short.ts).toBe(1);
  const big = patchInventory(kit, { inChain: 4, stock: { ...kit.stock, patch: 1 } });
  const plan = planRoutes(big).plan!;
  expect(plan.shortPedals).toBe(3);
  expect(plan.short.patch).toBe(2);
  expect(plan.cables.ts).toBe(2);
  const loop = planRoutes(restoreKit(blueprints.stage[1])).plan!;
  expect(loop.runs.map((s) => s.to)).toEqual([
    'Процессор · Guitar In',
    'Комбик · Input',
    'Процессор · Return',
    'Комбик · FX Return',
  ]);
  expect(loop.short.ts).toBe(2);
  expect(planRoutes(restoreKit(blueprints.phones[1])).plan?.missingCount).toBe(0);
});
it('Автоподбор использует подтверждённый способ и сохраняет ручной выбор', () => {
  const kit = restoreKit({ ...defaultKit, goal: 'wet', own: equipment, confirmed: ['ampUSB', 'ampPhones'] });
  expect(planRoutes(kit).plan?.route).toBe('usbamp');
  const chosen = patchInventory(kit, { route: 'line' });
  expect(planRoutes(chosen).plan?.unchecked).toContain('lineIn');
  expect(planRoutes(chosen).plan?.unchecked).toContain('ampLine');
  const next = patchInventory(chosen, { goal: 'dry', inChain: 4 });
  expect(next.route).toBe('auto');
  expect(planRoutes(next).plan?.pedals).toBe(0);
  const removed = patchInventory(kit, { own: ['guitar'] });
  expect(removed.confirmed).toHaveLength(0);
  expect(
    restoreKit({
      confirmed: capabilities,
      own: [],
      goal: 'constructor',
      source: 7,
      stock: { ts: -1 },
      inChain: 1.9,
    }),
  ).toEqual(defaultKit);
});
