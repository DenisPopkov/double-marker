import { Buffer } from '../pages/bytes';
declare const DM_WAVES: Record<string, string>;
const loaded = new Map<string, Buffer>();
export function readFileSync(address: URL) {
  const name = address.pathname.slice(1);
  if (!Object.hasOwn(DM_WAVES, name)) throw Error('Этого образца нет в курсе');
  if (!loaded.has(name)) {
    const raw = atob(DM_WAVES[name]);
    const data = new Buffer(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    loaded.set(name, data);
  }
  return loaded.get(name)!;
}
// All films and PDFs in the kit are ordinary files next to the player.
export class SampleNeeded extends Error {
  async load() {
    throw this;
  }
}
export async function open() {
  throw Error('Откройте файл из распакованной папки.');
}
export const readFile = open;
