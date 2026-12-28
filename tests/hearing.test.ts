import { it, expect } from 'vitest';
import { makeTrial, topics, voice, verdict, sheet, choiceAt, type Topic } from '../src/performance/hearing';
import { safeScore } from '../src/score/model';
import { readFileSync } from 'node:fs';
const banks = ['nylon', 'electric', 'direct'].map((bank) => {
  const bytes = readFileSync('server/press/instruments/' + bank + '/55.pcm');
  return Float32Array.from({ length: bytes.length / 2 }, (_, i) => bytes.readInt16LE(i * 2) / 32768);
});
it('9 режимов слуха, 3 уровня · ответы и звуковые образцы работают на одной сетке', () => {
  for (const topic of Object.keys(topics) as Topic[])
    for (let level = 0; level <= 2; level++) {
      const q = makeTrial(topic, level, 9922842);
      expect(q.answer.length).toBeGreaterThan(0);
      expect(q.answer.every((a) => !!q.names[a])).toBe(true);
      expect(verdict(q, q.answer).score).toBe(100);
      expect(verdict(q, []).score).toBe(0);
      expect(safeScore(sheet(q, 80))).toBe(true);
      const signal = voice(q, q.answer, 24000, 80, banks);
      let energy = 0,
        peak = 0;
      for (const x of signal) {
        energy += x * x;
        peak = Math.max(peak, Math.abs(x));
      }
      expect(peak).toBeLessThanOrEqual(1);
      expect(energy).toBeGreaterThan(1);
    }
});
it('для подбора важна нота и октава, гитарист может предложить другую струну', () => {
  const q = makeTrial('find', 1, 5827);
  expect(choiceAt(q, 1, 0)).toBe(choiceAt(q, 2, 5));
  expect(choiceAt(q, 4, 2)).not.toBe(choiceAt(q, 1, 0));
  const rhythm = makeTrial('pulse', 2, 7782);
  expect(verdict(rhythm, rhythm.answer.slice(1)).misses).toEqual([1]);
});

import { cadence, degreeAudio } from '../src/performance/degrees';
import { pitch } from '../src/academy/model';
import { singleton } from '../src/performance/hearing';
it('ступени · диктант имеет слышимую тональность, тишину и независимый нотный ответ', () => {
  const scaleMajor = [0, 2, 4, 5, 7, 9, 11],
    scaleMinor = [0, 2, 3, 5, 7, 8, 11];
  const found = new Set<string>();
  for (let i = 0; i < 160; i++)
    for (let j = 0; j < 3; j++) {
      const q = makeTrial('degree', j, 80131 * i + 78);
      const { root, minor } = q.centre!;
      found.add([root, minor].join(':'));
      expect(cadence(root, minor)[2].at(-1)).toBe(root + 12);
      expect(q.names).toEqual(j ? ['1', '2', '3', '4', '5', '6', minor ? '♯7' : '7'] : ['1', '3', '5']);
      expect(q.answer.length).toBe(j === 2 ? 4 : 1);
      expect(singleton(q)).toBe(j < 2);
      if (minor && root === 50 && q.answer.includes(5)) expect(q.clue).toContain('B♭');
      const bar = sheet(q, 80).tracks[0].bars[0];
      expect(bar.map((b) => pitch(...b.fingers[0]))).toEqual(
        q.answer.map(
          (n) => root + 12 + (minor ? scaleMinor : scaleMajor)[Number(q.names[n].replace('♯', '')) - 1],
        ),
      );
      if (i > 1) continue;
      const pcm = voice(q, q.answer, 16000, 60);
      expect(pcm.subarray(3 * 16000, 4 * 16000).every((n) => n === 0)).toBe(true);
      expect(pcm.subarray(4 * 16000).some((n) => Math.abs(n) > 0.04)).toBe(true);
      const next = degreeAudio(q.centre!, q.answer, 60, 16000, 2);
      expect(next.length).toBe(pcm.length);
      expect(next.subarray(4 * 16000).some((n, k) => Math.abs(n - pcm[k + 4 * 16000]) > 0.04)).toBe(true);
    }
  expect(found.size).toBe(10);
});
