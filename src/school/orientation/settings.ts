import { switchFiles } from './files';
import { profile, setHand } from '../profile';
import './settings.css';
export function viewSettings() {
  const english = document.documentElement.lang.startsWith('en');
  const t = (ru: string, en: string) => (english ? en : ru);
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dm-view]'));
  if (!triggers.length) return;
  let panel: HTMLDialogElement | undefined;
  function update() {
    const left = profile().hand === 'left';
    for (const trigger of triggers) {
      trigger.dataset.left = String(left);
      trigger.title = left
        ? t('Леворукая гитара', 'Left-handed guitar')
        : t('Праворукая гитара', 'Right-handed guitar');
    }
    switchFiles(left);
    if (!panel) return;
    const control = panel.querySelector<HTMLInputElement>('#dm-view-left')!;
    control.checked = left;
    panel.querySelector<HTMLElement>('#dm-view-side')!.textContent = left
      ? t(
          'Гриф уходит вправо. Правая рука зажимает струны, левая извлекает звук. В вертикальной схеме аккорда шестая струна справа. Где нужна адаптация, кнопки скачивания и печати откроют PDF для левшей.',
          'The neck points to your right. Fret with your right hand and pick with your left. In vertical chord boxes, string 6 is on the right.',
        )
      : t(
          'Гриф уходит влево. Левая рука зажимает струны, правая извлекает звук. В вертикальной схеме аккорда шестая струна слева.',
          'The neck points to your left. Fret with your left hand and pick with your right. In vertical chord boxes, string 6 is on the left.',
        );
  }
  function open() {
    if (!panel) {
      panel = document.createElement('dialog');
      panel.className = 'dm-read-settings';
      panel.setAttribute('aria-labelledby', 'dm-view-title');
      panel.innerHTML = `<form method="dialog"><header><h2 id="dm-view-title">${t('Вид материалов', 'Reading settings')}</h2><button type="submit" aria-label="${t('Закрыть настройки', 'Close settings')}">×</button></header>
      <section><label><input type="checkbox" id="dm-view-left" aria-describedby="dm-view-side dm-view-notation"/>${t('Леворукая гитара', 'Left-handed guitar')}</label>
      <p id="dm-view-side" aria-live="polite"></p><p id="dm-view-notation">${t('Ноты и табулатуру читайте слева направо. В записи аппликатуры цифрами первой всегда идёт шестая струна.', 'Read music and TAB from left to right. Numeric chord shapes always start with string 6.')}</p></section>
      <p role="status" class="dm-view-message"></p><button type="submit" class="btn ink">${t('Готово', 'Done')}</button></form>`;
      document.body.append(panel);
      panel.querySelector<HTMLInputElement>('#dm-view-left')!.addEventListener('change', (e) => {
        const saved = setHand((e.currentTarget as HTMLInputElement).checked);
        panel!.querySelector<HTMLElement>('.dm-view-message')!.textContent = saved
          ? t('Сохранено в этом браузере.', 'Saved in this browser.')
          : t(
              'До перезагрузки страницы. Хранилище недоступно.',
              'Storage unavailable. This setting will reset on reload.',
            );
      });
    }
    update();
    panel.showModal();
  }
  triggers.forEach((b) => {
    b.hidden = false;
    b.setAttribute('aria-haspopup', 'dialog');
    b.addEventListener('click', open);
  });
  window.addEventListener('dm:hand', update);
  window.addEventListener('pageshow', update);
  update();
}
