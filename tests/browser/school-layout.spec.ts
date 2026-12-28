import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { schoolIndex } from '../../src/school/directory';
import { academySets, setLink } from '../../src/data/academy-sets';
import { ready, schoolScreens as screens } from './pages';

test('Программы и школа · ширина, доступность, заголовки и названия элементов управления', async ({ page }) => {
  test.setTimeout(200000);
  const issues: string[] = [];
  page.on('pageerror', (e) => issues.push(page.url() + ' ' + e.message));
  expect([...screens.keys()].sort()).toEqual(schoolIndex.map((x) => x.href).sort());
  const groups = [...screens, ...academySets.map((s) => [setLink(s.id), '#program .pr-work'])];
  for (const [url, selector] of groups) {
    const path = url === '/school/doctor/' ? url + '?issue=buzz' : url;
    const response = await page.goto(path);
    expect(response?.status(), url).toBe(200);
    await page.locator(selector).first().waitFor({ state: 'visible' });
    await expect(page.locator('main h1')).toHaveCount(1);
    for (const w of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width: w, height: 868 });
      await ready(page);
      const problem = await page.evaluate(() => {
        const out: string[] = [];
        if (document.documentElement.scrollWidth > innerWidth + 1)
          out.push('Ширина ' + document.documentElement.scrollWidth);
        for (const e of document.querySelectorAll<HTMLElement>('main button,main a.btn,main summary')) {
          if (e.offsetWidth < 5 || e.getBoundingClientRect().height < 3 || e.hidden) continue;
          if (
            e.scrollWidth > e.clientWidth + 3 &&
            !e.closest('[role="tablist"],.rp-roll,.rp-track,.bn-bars,[aria-hidden=true]')
          )
            out.push(
              (e.className || e.tagName) +
                ' ' +
                e.innerText.slice(0, 30) +
                ' ' +
                e.clientWidth +
                '/' +
                e.scrollWidth,
            );
        }
        return out;
      });
      if (problem.length) issues.push(path + ' ' + w + ' ' + [...new Set(problem)].slice(0, 5).join(' · '));
      if (w === 390) {
        const axe = await new AxeBuilder({ page })
          .include('main')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        for (const v of axe.violations)
          issues.push(
            path +
              ' ' +
              v.id +
              ' · ' +
              v.nodes.length +
              ' × ' +
              v.nodes[0].target.join(' ') +
              ' ' +
              v.nodes[0].failureSummary?.slice(0, 210),
          );
      }
    }
  }
  expect(issues).toEqual([]);
});
