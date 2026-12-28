import { describe, it, expect } from 'vitest';
import { processStudy, type StudyProcess } from '../server/press/study-effects';
import { playExample } from '../server/press/audio';
import { clip, notes } from '../server/press/kit';
const rate = 24000;
describe('Запись и прослушивание', () => {
  it('Сравнивает одно исполнение на единой шкале с тем же отсчётом', () => {
    const base = notes('Три ноты', [45, 57, 60], 2, 60);
    const plain = playExample(base);
    for (const process of [
      ['gain', -6],
      ['hum', 50],
      ['noise', -34],
      ['delay', 28],
      ['blend', 34],
      ['clip', 0.12],
      ['grit', 5],
      ['low', 1200],
      ['high', 160],
      ['bits', 5],
      ['gap', 0.4],
      ['end', 0.5],
      ['start', 0.1],
      ['fade', 0.5],
      ['gate', 0.08],
      ['compress', 0.13],
      ['reflection', 8],
      ['speed', 1.04],
      ['double', 6],
      ['tremolo', 6],
      ['chorus', 0.9],
      ['echo', 200],
      ['sag', 0.1],
      ['swell', 0.21],
      ['pitch', 15],
      ['rattle', 2000],
      ['damp', 3],
      ['buzz', 110],
      ['offcentre', 440],
      ['resonance', 140],
      ['pulse', 70],
      ['pulse', 84, 0.19],
      ['wow', 4],
      ['wash', 39],
      ['taps', 50, 0.55],
      ['copy', 1, -1],
      ['drop', 0.15, 0.26],
      ['wah', 0.65],
      ['stack', 0.5],
      ['cab', 2700],
      ['grindEcho', 260],
      ['echoGrind', 260],
    ] as StudyProcess[]) {
      const trial = playExample({ ...base, process });
      expect(trial.subarray(0, 44).equals(plain.subarray(0, 44))).toBe(true);
      expect(trial.equals(plain)).toBe(false);
      expect(
        trial.subarray(44).some((v) => v !== 0),
        process[0],
      ).toBe(true);
      expect(playExample({ ...base, process }).equals(trial)).toBe(true);
    }
  });
  it('Сохраняет время задержки и не меняет исходный массив', () => {
    const impulse = new Float32Array(rate);
    impulse[100] = 0.5;
    const test = processStudy(impulse, rate, ['delay', 25]);
    expect(test[100]).toBe(0);
    expect(test[700]).toBe(0.5);
    expect(impulse[100]).toBe(0.5);
  });
  it('Вставляет метроном после обработки', () => {
    const c = { ...clip('Пульс', [[[59], 8]], 60), process: ['end', 0.25] as StudyProcess };
    const tail = 44 + 2 * rate * 2;
    expect(
      playExample(c)
        .subarray(tail)
        .every((v) => v === 0),
    ).toBe(true);
    expect(
      playExample(c, 'both', 60, 2)
        .subarray(tail)
        .some((v) => v !== 0),
    ).toBe(true);
  });
});
