import type { APIRoute } from 'astro';
import { materials } from '../../../../server/school/english/files';
export function getStaticPaths() {
  return Array.from(materials().files.keys(), (file) => ({ params: { file } }));
}
export const GET: APIRoute = ({ params }) => {
  const data = materials().files.get(params.file!);
  if (!data) throw Error('No such classroom file');
  return new Response(data, { headers: { 'Content-Type': data.type } });
};
