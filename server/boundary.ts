import { createHash } from 'node:crypto';
import { readFile, glob } from 'node:fs/promises';

// Hashed inline bootstrap scripts are emitted by Astro. Do not enable unsafe-inline for scripts.
export async function publicCSP() {
  const scripts = new Set<string>();
  for await (const file of glob('dist/**/*.html')) {
    const text = await readFile(file, 'utf8');
    for (const [, attributes, source] of text.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (!source || attributes.includes('src=') || attributes.includes('ld+json')) continue;
      const hash = createHash('sha256').update(source.replace(/\r\n?/g, '\n')).digest('base64');
      scripts.add("'sha256-" + hash + "'");
    }
  }
  return [
    "default-src 'self'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' " + [...scripts].join(' '),
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
