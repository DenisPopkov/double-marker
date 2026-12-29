import { registerStudy } from '../../server/study';
import { registerSchool } from '../../server/school';
import { editions, sku } from '../../src/data/catalog';
import { packs } from '../../src/data/packs';
import { createRouter } from './router';

const { app, handle } = createRouter();
app.get('/api/editions', async () => [
  ...editions.map((b) => ({ id: sku(b), title: b.title, kind: 'book' })),
  ...packs.map((b) => ({ id: b.id, title: b.title, kind: 'workbook' })),
]);
await registerStudy(app);
await registerSchool(app);

export { handle };
