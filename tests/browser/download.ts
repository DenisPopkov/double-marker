import { expect, type Locator } from '@playwright/test';

export async function download(control: Locator, extension: 'pdf' | 'zip') {
  const [file] = await Promise.all([control.page().waitForEvent('download'), control.click()]);
  expect(
    file
      .suggestedFilename()
      .toLowerCase()
      .endsWith('.' + extension),
  ).toBe(true);
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(Buffer.from(chunk));
  expect(await file.failure()).toBeNull();
  await file.delete();
  return Buffer.concat(chunks);
}
