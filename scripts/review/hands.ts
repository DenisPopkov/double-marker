import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { shots, sessions, shotFor } from '../../src/school/hands/scenes';
import { fps } from '../../src/school/hands/timeline';

const root = process.argv[2] || 'public';
let frames = 0,
  bytes = 0,
  points = 0;
for (const shot of shots) {
  const file = root + shot.src;
  const { streams } = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', file], {
      encoding: 'utf8',
    }),
  );
  assert.equal(streams.length, 1, file);
  const [video] = streams;
  assert.equal(video.codec_type, 'video', file);
  assert.equal(video.codec_name, 'h264', file);
  assert.equal(video.r_frame_rate, fps + '/1', file);
  assert.equal(video.avg_frame_rate, fps + '/1', file);
  assert.equal(Number(video.nb_read_frames), shot.frames, file);
  assert(Math.abs(Number(video.duration) * fps - shot.frames) < 0.01, file);
  assert.equal(readFileSync(file).indexOf('soun'), -1, file);
  const poster = await sharp(root + shot.poster).metadata();
  assert.equal(poster.width, video.width, file);
  assert.equal(poster.height, video.height, file);
  frames += shot.frames;
  bytes += statSync(file).size + statSync(root + shot.poster).size;
  for (const cue of shot.cues) {
    assert(cue.frame >= 0 && cue.frame < shot.frames && cue.text.length > 15, file);
    points++;
  }
}
for (const session of sessions) assert.equal(new Set(session.views.map((v) => shotFor(v).src)).size, 3);
console.log({ sessions: sessions.length, films: shots.length, points, frames, bytes });
