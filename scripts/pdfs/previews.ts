// Only separately composed, two-page workbook excerpts are public.
if (!process.argv.slice(2).length) process.argv.push('packs');
await import('./editions');

export {};
