import { registerAtlas } from '../../server/press/atlas-query';
import { registerInteractive } from '../../server/interactive';
import { missing } from '../../server/common';
import { createRouter, type Query } from './router';
import type { Package } from './packages';

export function practice(query: Query, source?: Package) {
  // A route closes over just this request's book. Parallel visits to two
  // chapters, or a cache eviction during playback, cannot swap the keys.
  const { app, handle } = createRouter();
  registerAtlas(app, source?.atlas);
  registerInteractive(
    app,
    (req) => {
      const { id, n } = req.params as { id: string; n: string };
      const unit = source?.name === id ? source?.chapters?.[Number(n) - 1] : undefined;
      if (!unit) throw missing();
      return { entry: unit.entry, lab: () => unit.lab };
    },
    (id) => (source?.keys && Object.hasOwn(source.keys, id) ? source.keys[id] : undefined),
  );
  return handle(query);
}
