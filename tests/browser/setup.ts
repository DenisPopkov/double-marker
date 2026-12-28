import { request, type FullConfig } from '@playwright/test';

// Keep every browser context anonymous. Ensure the loopback target serves
// the library before exercising hundreds of pages and downloads.
export default async function checkLibrary(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL!;
  const client = await request.newContext({ baseURL });
  try {
    const res = await client.get('/api/health', { maxRedirects: 0 });
    if (res.status() !== 200) throw Error('Сайт не отвечает по адресу ' + baseURL);
    const health = await res.json();
    if (health.ok !== true || health.mode !== 'free')
      throw Error('Проверьте адрес библиотеки для браузерных тестов.');
  } finally {
    await client.dispose();
  }
}
