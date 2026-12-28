# Сборка для GitHub Pages

Сначала соберите материалы по инструкции в [README](../README.md). Блокноты используют `DM_READER_URL` для QR-кодов. В опубликованном комплекте адрес читалки совпадает с публичным адресом проекта.

```sh
DM_READER_URL=https://denispopkov.github.io/double-marker npm run books:notebooks
npm run books:library
npm run build
PUBLIC_SITE_URL=https://denispopkov.github.io \
PUBLIC_PAGES_BASE=/double-marker \
PUBLIC_RELEASE=https://github.com/DenisPopkov/double-marker/releases/download/school-59 \
npm run build:pages
```

Команда только собирает каталог `.work/pages`. Проверьте его с префиксом `/double-marker/` через локальный HTTP-сервер. В корне публикуемой ветки должны находиться `index.html`, файл `.nojekyll`, ресурсы Astro и учебные материалы. Не добавляйте туда рабочий каталог проекта или его историю.

- Адреса ссылок и ресурсов вычисляются при сборке. Для другого владельца или репозитория задайте все три параметра. Параметр `PUBLIC_RELEASE` указывает на каталог скачивания файлов конкретного релиза.
- Статическая версия использует общие учебные обработчики в браузере. Книги, тетради, аудио для быстрого прослушивания и ролики выдаются как обычные файлы. Печатные развороты рисуются из PDF.
- В отдельном релизе находятся четыре подборки `DoubleMarker-Books.zip`, `DoubleMarker-Notebooks.zip`, `DoubleMarker-Workbooks.zip` и `DoubleMarker-Complete.zip`. Для книги P01 архив записей называется `p01-audio.zip`, для программы first-set — `DoubleMarker-first-set.zip`. Файл `SHA256SUMS.txt` содержит контрольные суммы.
- Сборка не создаёт публикаций или задач по расписанию. В учебных страницах оставлена директива `noindex, nofollow`.

Проверяйте в браузере главную страницу, вход в главу, ответ и подсказку, озвучку с изменением темпа, появление листа PDF и запуск автономной полки. Для проверки переноса на другой адрес выгрузите тестовые отметки отдельным файлом.
