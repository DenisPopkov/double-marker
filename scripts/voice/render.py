"""Local build of the audiobook edition. No text is sent to a speech service."""
import argparse
import hashlib
import json
import multiprocessing
import subprocess
import time
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import onnxruntime as ort
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.config import PiperConfig

MODEL = 'ru_RU-dmitri-medium.onnx'
SHA = '9ed9941bac7373f2ec1be36627e0e71a349a59ca5522d4363fd50701db05193a'
JSON_SHA = 'c3741c9c1558fc38e902fd80d39155c32a7d019d7d17e3a43eac66b7bd3fbe09'
RATE = 22050
SETTINGS = SynthesisConfig(noise_scale=.44, noise_w_scale=.28, length_scale=1.11, normalize_audio=False)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def start(work, output, threads):
    global voice, destination, home
    destination, home = output, work
    opt = ort.SessionOptions()
    opt.intra_op_num_threads = threads
    opt.inter_op_num_threads = 1
    opt.add_session_config_entry("session.intra_op.allow_spinning", "0")
    opt.add_session_config_entry("session.inter_op.allow_spinning", "0")
    model = ort.InferenceSession(str(work / MODEL), opt, providers=['CPUExecutionProvider'])
    cfg = PiperConfig.from_dict(json.loads((work / (MODEL + '.json')).read_text()))
    if cfg.sample_rate != RATE:
        raise ValueError('Неожиданная частота дискретизации')
    voice = PiperVoice(session=model, config=cfg)


def pcm(fragment):
    x = fragment.audio_float_array
    active = np.flatnonzero(np.abs(x) > .003)
    if not np.isfinite(x).all() or not len(active):
        raise ValueError('Пустой ответ синтезатора')
    x = x[max(0, active[0] - int(.045 * RATE)):active[-1] + int(.080 * RATE)]
    rms = np.sqrt(np.mean(x**2))
    gain = min(.93 / float(np.abs(x).max()), 1.8, .084 / max(.001, float(rms)))
    return (x * gain * 32767).round().astype('<i2').tobytes()


def escape(text):
    for c in '\\=;#\n':
        text = text.replace(c, '\\' + c)
    return text


def cut(book):
    code = book['id']
    mp3, meta = destination / (code + '.mp3'), destination / (code + '.json')
    if meta.is_file() and mp3.is_file():
        old = json.loads(meta.read_text())
        if old.get('source') == book['source'] and old.get('sha256') == digest(mp3):
            return code + ' сохранено'
    now = time.monotonic()
    offsets = []
    with TemporaryDirectory(dir=home) as tmp:
        raw, chapters, encoded = [Path(tmp) / name for name in ('voice.pcm','chapters.txt','book.mp3')]
        with raw.open('wb') as stream:
            def stamp():
                return round(stream.tell() * 500 / RATE)

            for n, chapter in enumerate(book['chapters']):
                marks = []
                for i, line in enumerate(chapter):
                    marks.append(stamp())
                    parts = [pcm(sentence) for sentence in voice.synthesize(line, SETTINGS)]
                    signal = bytes(2 * round(.205 * RATE)).join(parts)
                    length = len(signal) / 2 / RATE
                    if length < .24 or length > 95 or length < .022 * len(line):
                        raise ValueError((code, n, i, line, length))
                    stream.write(signal)
                    gap = (.46, .42, .53, .59, .94)[i]
                    stream.write(bytes(2 * round(gap * RATE)))
                offsets.append(marks)
            duration = stamp()
        tags = [';FFMETADATA1', 'artist=Двойная метка', 'album=Гитарная библиотека',
                'title=' + escape(book['title']), 'genre=Speech', 'track=' + code[1:],
                'comment=Русская синтезированная речь. Голос Piper Dmitri.']
        for i, title in enumerate(book['titles']):
            end = offsets[i+1][0] if i+1 < len(offsets) else duration
            tags.extend(['[CHAPTER]', 'TIMEBASE=1/1000', 'START=' + str(offsets[i][0]),
                         'END=' + str(end), 'title=' + str(i+1) + '. ' + escape(title)])
        chapters.write_text('\n'.join(tags)+'\n')
        subprocess.run(['ffmpeg','-nostdin','-v','error','-f','s16le','-ar',str(RATE),'-ac','1',
                        '-i',str(raw),'-f','ffmetadata','-i',str(chapters),'-map','0:a',
                        '-map_metadata','1','-map_chapters','1','-ar','24000','-c:a','libmp3lame',
                        '-b:a','56k','-id3v2_version','3','-write_xing','1',str(encoded)],check=True)
        info = {'id':code, 'source':book['source'], 'offsets':offsets, 'duration':duration,
                'size':encoded.stat().st_size, 'sha256':digest(encoded)}
        encoded.replace(mp3)
        meta.write_text(json.dumps(info,separators=(',',':'))+'\n')
    return f'{code} | {len(offsets)} глав | {duration / 1000:.1f} c речи за {time.monotonic()-now:.1f} с'


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--work', type=Path, default=Path('.work/voice'))
    parser.add_argument('--out', type=Path, default=Path('private/voice'))
    parser.add_argument('--jobs', type=int, default=2)
    parser.add_argument('--threads', type=int, default=2)
    parser.add_argument('volumes', nargs='*')
    args = parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    if digest(args.work / MODEL) != SHA or digest(args.work / (MODEL + '.json')) != JSON_SHA:
        raise ValueError('Модель не совпадает с проверенной редакцией')
    catalog = json.loads((args.work/'catalog.json').read_text())
    selected = [b for b in catalog if not args.volumes or b['id'] in args.volumes]
    if not selected or set(args.volumes) - {b['id'] for b in selected}:
        raise ValueError('Проверьте номера книг')
    with multiprocessing.get_context('spawn').Pool(args.jobs, start, (args.work,args.out,args.threads)) as pool:
        for result in pool.imap_unordered(cut, selected):
            print(result,flush=True)
