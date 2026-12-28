import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rename, rm } from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';
import { harbour } from '../../src/school/film/harbour';
import { fps, frames } from '../../src/school/film/signal';

const dir = 'public/films',
  target = dir + '/signal.mp4',
  part = dir + '/.signal-' + process.pid + '.mp4';
const w = 1280,
  h = 720;
function verify(file: string) {
  const details = JSON.parse(
    execFileSync(process.env.DM_FFPROBE || 'ffprobe', ['-v', 'error', '-of', 'json', '-show_streams', file], {
      encoding: 'utf8',
    }),
  );
  const [video] = details.streams;
  if (
    details.streams.length !== 1 ||
    video.codec_name !== 'h264' ||
    video.r_frame_rate !== fps + '/1' ||
    video.width !== w ||
    video.height !== h ||
    Number(video.nb_frames) !== frames ||
    Number(video.duration) !== frames / fps
  )
    throw Error('Проверьте параметры фильма');
  console.log('Сигнал у мола ·', video.nb_frames, 'кадров ·', video.duration, 'с · без аудио');
}
if (process.argv.includes('--verify')) verify(target);
else {
  await mkdir(dir, { recursive: true });
  const canvas = createCanvas(w, h);
  const child = spawn(
    process.env.DM_FFMPEG || 'ffmpeg',
    [
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      w + 'x' + h,
      '-framerate',
      String(fps),
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-threads',
      '3',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '17',
      '-preset',
      'medium',
      '-g',
      '24',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=Сигнал у мола',
      part,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  const done = once(child, 'close');
  try {
    const ctx = canvas.getContext('2d');
    for (let f = 0; f < frames; f++) {
      harbour(ctx as unknown as CanvasRenderingContext2D, f);
      if (!child.stdin.write(Buffer.from(canvas.data()))) await once(child.stdin, 'drain');
    }
    child.stdin.end();
    if ((await done)[0] !== 0) throw Error('Не удалось записать сцену');
    verify(part);
    await rename(part, target);
  } finally {
    child.kill();
    await rm(part, { force: true });
  }
}
