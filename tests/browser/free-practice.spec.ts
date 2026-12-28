import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {AxeBuilder} from '@axe-core/playwright';
test('Редактор · ввод табов, история, печать, 4 обратных импорта локально',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const btn=(name:string)=>page.getByRole('button',{name,exact:true});
 await page.goto('/school/score/');
 await expect(page.locator('.sc-paper .at-surface-svg').last()).toBeVisible();
 for(const width of [320,390,768,1366]){
 await page.setViewportSize({width,height:810});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
 }
 await btn('Лад 5').click();
 await expect(page.locator('.sc-caption')).toContainText('5 лад');
 await btn('↶ Отменить').click();await expect(page.locator('.sc-caption')).toContainText('0 лад');
 await btn('↷ Вернуть').click();await btn('Дублировать такт').click();await page.reload();
 await expect(page.locator('.sc-caption')).toContainText('5 лад');
 await btn('▶ Играть').click();await btn('■ Стоп').click();
 await btn('Партитура и печать ↓').click();
 await expect(page.locator('#export-score svg .at').first()).toBeVisible();
 await page.emulateMedia({media:'print'});await expect(page.locator('.sc-tools').first()).toBeHidden();await expect(page.locator('#export-score svg .at').first()).toBeVisible();
 await page.emulateMedia({media:'screen'});
 for(const name of ['Проект','MIDI','MusicXML','Guitar Pro 7']){
 const job=page.waitForEvent('download');await btn(name).click();const file=await job;
 const buffer=await readFile(await file.path());
 await page.getByLabel('Импорт партитуры').setInputFiles({name:file.suggestedFilename(),buffer,mimeType:'application/octet-stream'});
 await expect(page.locator('.sc-prompt')).toContainText('5 такт.');
 await btn('Оставить текущую').click()
 }
 await page.getByLabel('Импорт партитуры').setInputFiles({name:'broken.json',buffer:Buffer.from('{"format":"other"}'),mimeType:'application/json'});
 await expect(page.locator('.sc-caption')).toContainText('Некорректный проект');
 expect(errors).toEqual([]);
 const {violations}=await new AxeBuilder({page}).include('.score-editor').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(violations.map(v=>[v.id,v.nodes[0]?.target,v.nodes[0]?.failureSummary])).toEqual([]);
});
test('Игровая дорожка · ритм касаниями и рекорд отдельно от микрофона',async({page})=>{
 await page.setViewportSize({width:375,height:800});
 await page.goto('/school/race/?exercise=single&tempo=100');
 await expect(page.getByLabel('Темп',{exact:true})).toHaveValue('100');
 await page.getByRole('button',{name:/Ритм на экране/}).click();
 await page.evaluate(()=>new Promise<void>(resolve=>{
 const hits=new Set<Element>();
 const loop=()=>{
 const b=document.querySelector<HTMLButtonElement>('.run-stripe button');
 if(!b||b.disabled){resolve();return}
 document.querySelectorAll('.run-chip.now').forEach(x=>{if(!hits.has(x)){hits.add(x);b.click()}});
 requestAnimationFrame(loop);
 };loop()
 }));
 await expect(page.locator('.run-final')).toContainText(/Попадания [1-7] из 7/);
 await expect(page.locator('.run-best')).toContainText('микрофон 0');
 await expect(page.locator('.run-best')).toContainText(/экран [1-9]/);
 await page.reload();await expect(page.locator('.run-best')).toContainText(/экран [1-9]/);
});
test('Атлас, генератор и слух · переход между инструментами',async({page})=>{
 await page.goto('/school/chords/');
 await page.getByText('Узнать аккорд по нотам').click();
 await page.locator('.ax-tones button').nth(9).click();
 await expect(page.locator('.ax-guess')).toContainText('Am7');
 await page.getByRole('button',{name:/Записать в редактор/}).click();
 await expect(page.locator('.sc-prompt')).toContainText('2 такт.');
 await page.goto('/school/generator/?tech=slide&level=2&root=5&seed=152');
 await expect(page.getByRole('combobox',{name:'Приём',exact:true})).toHaveValue('slide');
 await page.getByRole('button',{name:'Проверить такт'}).click();
 await expect(page.getByRole('combobox',{name:'Упражнение'})).toHaveValue('mine');
 await page.goto('/school/ear/?mode=bank&level=2&seed=512');
 await expect(page.locator('.ear-pick button')).toHaveCount(3);
 await page.getByRole('button',{name:'▶ Послушать',exact:true}).click();
 await page.locator('.ear-pick button').first().click();await page.getByRole('button',{name:'Проверить',exact:true}).click();
 await expect(page.locator('.ear-result')).toBeVisible();
 await page.getByRole('button',{name:'Ритмический диктант'}).click();await expect(page.locator('.ear-pick button')).toHaveCount(16);
});
test('Новые партитуры · 25 в стиле, фильтрация и импровизация',async({page})=>{
 await page.goto('/school/band/?piece=prog-session-b');
 await expect(page.locator('.bn-bars')).toBeVisible();
 await page.getByRole('combobox',{name:'Стиль',exact:true}).selectOption('prog');
 const picker=page.getByRole('combobox',{name:'Пьеса',exact:true});
 await expect(picker.locator('option:not([disabled])')).toHaveCount(25);
 await page.getByRole('combobox',{name:'Размер',exact:true}).selectOption('5/4');
 await picker.selectOption('prog-session-b');
 await expect(page.locator('.rp-top h2')).toHaveText('Пятый пассажир');
 await page.getByRole('combobox',{name:'Режим',exact:true}).selectOption('jam');
 await expect(page.locator('.bn-jam')).toContainText('На смене');
 for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:820});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
 }
});
