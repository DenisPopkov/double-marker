"""Render the guitar dictionary with the same local model as the books."""
import argparse
import json
import multiprocessing as mp
import subprocess
import tempfile
from pathlib import Path

import render as speech

RATE = speech.RATE


def synthesize(item):
    target = speech.destination / (item["id"] + ".mp3")
    cache = speech.home / 'terms' / (item["id"] + ".json")
    if target.exists() and cache.exists():
        last = json.loads(cache.read_text())
        if last.get('source') == item['source'] and last.get('sha256') == speech.digest(target):
            return last
    parts = []
    for line in item["lines"]:
        chunks = [speech.pcm(s) for s in speech.voice.synthesize(line, speech.SETTINGS)]
        raw = bytes(2 * round(.18 * RATE)).join(chunks)
        duration = len(raw) / 2 / RATE
        if not .21 < duration < 60 or duration < .022 * len(line):
            raise ValueError((item["id"], line, duration))
        parts.append(raw)
    samples = bytes(2 * round(.38 * RATE)).join(parts) + bytes(2 * round(.22 * RATE))
    with tempfile.TemporaryDirectory(dir=speech.home) as d:
        mp3 = Path(d) / target.name
        subprocess.run([
            'ffmpeg', '-nostdin', '-v', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:',
            '-metadata', 'title=' + item['name'], '-metadata', 'album=Музыкальный словарь',
            '-metadata', 'artist=Двойная метка', '-metadata', 'genre=Speech',
            '-metadata', 'comment=Синтез речи Piper Dmitri',
            '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-id3v2_version', '3',
            '-write_xing', '1', str(mp3)
        ], input=samples, check=True)
        entry = {"source": item["source"], "sha256": speech.digest(mp3),
                 "ms": round(len(samples) * 500 / RATE), "size": mp3.stat().st_size}
        mp3.replace(target)
        cache.write_text(json.dumps(entry))
        return entry


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--work', type=Path, default=Path('.work/voice'))
    p.add_argument('--out', type=Path, default=Path('public/terms'))
    p.add_argument('--jobs', type=int, default=2)
    p.add_argument('--threads', type=int, default=2)
    args = p.parse_args()
    if (speech.digest(args.work / speech.MODEL) != speech.SHA or
            speech.digest(args.work / (speech.MODEL + '.json')) != speech.JSON_SHA):
        raise ValueError('Проверьте локальную модель и конфигурацию голоса')
    terms = json.loads((args.work / 'terms.json').read_text())
    (args.work / 'terms').mkdir(exist_ok=True)
    args.out.mkdir(exist_ok=True, parents=True)
    manifest = {}
    with mp.get_context('spawn').Pool(args.jobs, speech.start, (args.work, args.out, args.threads)) as pool:
        for item, result in zip(terms, pool.imap(synthesize, terms)):
            manifest[item['id']] = result
            print(item['id'], result['ms'], result['size'], flush=True)
    (args.work / 'terms-index.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(len(manifest), sum(v['size'] for v in manifest.values()), sum(v['ms'] for v in manifest.values()))
