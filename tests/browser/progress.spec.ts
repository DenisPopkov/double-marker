import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { practiceExample, phrases } from '../../src/performance/phrases';
import { pcmWav } from '../../src/school/practice/recording';
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const report = '/school/progress/';
const scope = '.gp-wrap';
async function fixture() {
  const wave = practiceExample(phrases[0], 60);
  const blob = pcmWav({ rate: wave.rate, samples: wave.pcm });
  return { buffer: Buffer.from(await blob.arrayBuffer()), name: 'take-private.wav', mimeType: 'audio/wav' };
}
async function audit(p: Page) {
  for (const width of [320, 390, 768, 1044, 1420]) {
    await p.setViewportSize({ width, height: 828 });
    await expect
      .poll(() =>
        p.evaluate(() =>
          Math.max(
            0,
            document.documentElement.scrollWidth - innerWidth,
            ...Array.from(
              document.querySelectorAll<HTMLButtonElement>('.gp-wrap button'),
              (el) => el.scrollWidth - el.clientWidth,
            ),
          ),
        ),
      )
      .toBeLessThanOrEqual(2);
  }
  const scan = await new AxeBuilder({ page: p })
    .include(scope)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(scan.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
}
test('Динамика · пустой журнал, учебный отчёт, темп, месяцы и доступность', async ({ page: p }) => {
  await p.goto(report);
  await expect(p.locator('.gp-blank')).toBeVisible();
  await audit(p);
  const start = await p.evaluate(() => localStorage.getItem('dm.school.run.v1'));
  await btn(p, 'Посмотреть пример отчёта').click();
  await expect(p.locator('.gp-plot')).toHaveCount(2);
  await expect(p.locator('.gp-demo')).toContainText('вымышленные');
  await expect(p.locator('.gp-plot[data-kind=bpm]')).toContainText('80');
  const slider = p.getByRole('slider', { name: 'Дата на графике · Темп' });
  await slider.press('Home');
  await expect(p.locator('.gp-plot[data-kind=bpm] .gp-big')).toContainText('60');
  await expect(p.locator('.gp-coach')).toContainText('Стоит повторить');
  await expect(p.locator('.gp-next')).toContainText('примерно');
  await p.locator('.gp-table summary').click();
  await audit(p);
  await p.locator('.gp-filter select').last().selectOption('72');
  await expect(p.locator('.gp-table tbody tr')).toHaveCount(4);
  await btn(p, '7 дней').click();
  await expect(p.locator('.gp-months')).toHaveCount(0);
  await btn(p, 'Вернуться к моим данным').click();
  await expect(p.locator('.gp-blank')).toBeVisible();
  expect(await p.evaluate(() => localStorage.getItem('dm.school.run.v1'))).toBe(start);
});
test('Динамика · результат и аудиодубль сохраняются отдельно, без отправки. Сравнение по месяцам', async ({
  page: p,
}) => {
  const errors: string[] = [],
    posts: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (r.method() === 'POST' || r.url().includes('take-private')) posts.push(new URL(r.url()).pathname);
  });
  await p.goto('/school/listener/?exercise=single&tempo=60');
  const file = await fixture();
  await p.getByLabel('Запись исполнения').setInputFiles(file);
  await btn(p, 'В журнал').click();
  await expect(btn(p, 'В журнале')).toBeDisabled();
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('dm.school.run.v1') ?? '[]'));
  expect(saved).toHaveLength(1);
  expect(saved[0].execution).toMatchObject({ ref: 'single', tolerance: 95, count: 7, uncertain: false });
  expect(JSON.stringify(saved)).not.toContain('take-private');
  await btn(p, 'Сохранить звук на устройстве').click();
  await expect(p.locator('.pf-save')).toContainText('Сохранено');
  await p.locator('.pf-save a').click();
  await expect(p.locator('.gp-record')).toContainText('из 7 ожидаемых атак');
  const a = p.locator('.gp-slot').first();
  const b = p.locator('.gp-slot').last();
  const source = a.getByRole('combobox', { name: /Открыть на устройстве/ });
  await expect(source.locator('option')).toHaveCount(2);
  await source.selectOption({ index: 1 });
  await expect(a.locator('.gp-wave')).toBeVisible();
  await b.locator('input[type=file]').setInputFiles(file);
  await expect(b.locator('.gp-wave')).toBeVisible();
  await b.locator('input[type=date]').fill('2023-02-15');
  await expect(p.locator('.gp-player')).toContainText('февраль 2023');
  await b.locator('input[type=number]').fill('0.2');
  await btn(p, 'Слушать А').click();
  await expect(btn(p, 'Слушать А')).toHaveAttribute('aria-pressed', 'true');
  await btn(p, 'Слушать Б').click();
  await expect(btn(p, 'Слушать Б')).toHaveAttribute('aria-pressed', 'true');
  await btn(p, 'Остановить сравнение').click();
  await audit(p);
  const download = p.waitForEvent('download');
  await b.getByText('Скачать WAV').click();
  expect((await download).suggestedFilename()).toBe('take-B.wav');
  await btn(p, 'Удалить с устройства…').click();
  await btn(p, 'Отмена').click();
  await btn(p, 'Удалить с устройства…').click();
  await btn(p, 'Удалить запись').click();
  await expect(p.locator('.gp-player')).toHaveCount(0);
  await expect(p.locator('.gp-wave')).toHaveCount(1);
  await p.reload();
  await expect(p.locator('.gp-record')).toBeVisible();
  await expect(p.locator('.gp-wave')).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(posts).toEqual([]);
});
test('Динамика · старый журнал и неточные записи, сравнимые условия', async ({ page: p }) => {
  await p.addInitScript(() => {
    const now = Date.now();
    const attempts = [
      { at: now - 1000, tool: 'listener', score: 95, bpm: 60, exercise: 'Одна струна', detail: 'Чисто' },
      {
        at: now - 900,
        tool: 'listener',
        score: 0,
        exercise: 'Одна струна',
        bpm: 60,
        detail: 'Шум',
        execution: {
          ref: 'single',
          count: 7,
          inTune: 0,
          judged: 7,
          pulse: 1,
          missed: 6,
          extra: 1,
          tolerance: 95,
          uncertain: true,
        },
      },
      { at: now - 400, tool: 'practice', exercise: 'Мой план', bpm: 142, detail: 'Только план' },
    ];
    localStorage.setItem('dm.school.run.v1', JSON.stringify(attempts));
  });
  await p.goto(report);
  await expect(p.locator('.gp-layout')).toContainText('Исключено из-за качества сигнала · 1');
  await expect(p.locator('.gp-plots')).toContainText('95');
  await expect(p.locator('.gp-plots')).not.toContainText('142');
  await expect(p.locator('.gp-record')).toHaveCount(0);
  await p
    .locator('.gp-upload input')
    .first()
    .setInputFiles({ name: 'unknown.wav', mimeType: 'audio/wav', buffer: Buffer.from('not a wav') });
  await expect(p.locator('.gp-slot [role=alert]')).toBeVisible();
});
