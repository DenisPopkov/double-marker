import type { APIRoute } from 'astro';
import { textbookIndex, batches } from '../../../../server/school/textbook';

export function getStaticPaths() {
  const files = new Map<string, unknown>(batches());
  files.set('catalog', textbookIndex());
  return Array.from(files, ([part, value]) => ({ params: { part }, props: { value } }));
}
export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(props.value), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
