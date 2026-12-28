import {pieceGrade} from '../../src/school/band/model';
import type { FastifyInstance } from 'fastify';
import { missing } from '../common';
import { throttle } from '../http';
import type { Title } from '../../src/school/band/model';
import { pieces } from './pieces';
export function registerBand(app: FastifyInstance) {
  app.get('/api/school/band', throttle(120), async () => {
    return pieces.map((p): Title => {
const { id, title, style, key, meter, swing, bpm, chords }=p;
      return {
        id,
        title,
        style,
        key,
        meter,
        swing,
        bpm,
        size: chords.length,grade:pieceGrade(p),
      };
    });
  });
  app.get<{ Params: { id: string } }>('/api/school/band/:id', throttle(120), async (req) => {
    const piece = pieces.find((p) => p.id === req.params.id);
    if (!piece) throw missing();
    return piece;
  });
}
