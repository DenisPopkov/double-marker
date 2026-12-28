import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
const logo = await readFile('public/mark.svg');
for (const size of [180, 192, 512]) {
  const icon = await sharp(logo, { density: 800 })
    .resize({ width: Math.round(size * 0.62) })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: '#121212' } })
    .composite([{ input: icon, gravity: 'centre' }])
    .png({ palette: true })
    .toFile('public/school-icon-' + size + '.png');
}
