# Сборка для GitHub Pages

Сначала соберите материалы по инструкции в [README](../README.md). Блокноты используют `DM_READER_URL` для QR-кодов. В опубликованном комплекте адрес читалки совпадает с публичным адресом проекта.

```sh
npx tsx scripts/voice/check.ts --text
DM_READER_URL=https://denispopkov.github.io/double-marker npm run books:notebooks
DM_LIBRARY_VOLUMES=1 npm run books:library
DM_LIBRARY_VOLUMES=1 npm run verify:downloads
npm run verify:left
npm run build
npm run verify:month
npm run verify:listening
PUBLIC_SITE_URL=https://denispopkov.github.io \
PUBLIC_PAGES_BASE=/double-marker \
PUBLIC_RELEASE=https://github.com/DenisPopkov/double-marker/releases/download/school-500 \
PUBLIC_STUDIES=https://github.com/DenisPopkov/double-marker/releases/download/practice-400 \
PUBLIC_WORKBOOKS=https://github.com/DenisPopkov/double-marker/releases/download/workbooks-3 \
PUBLIC_VOLUMES=https://github.com/DenisPopkov/double-marker/releases/download/workbooks-3 \
npm run build:pages
```

Если на диске мало места, сначала выполните `npm run books:library` без переменной, затем соберите A и B по очереди. Перед заменой каждого тома программа сверяет основной архив с источниками. Предыдущий том доступен до завершения проверки нового.

```sh
DM_LIBRARY_VOLUMES=A npx tsx scripts/pdfs/library.ts
DM_LIBRARY_VOLUMES=B npx tsx scripts/pdfs/library.ts
DM_LIBRARY_VOLUMES=1 npm run verify:downloads
```

Команда `npm run build:pages` только собирает каталог `.work/pages`. Проверьте его с префиксом `/double-marker/` через локальный HTTP-сервер. В корне публикуемой ветки должны находиться `index.html`, файл `.nojekyll`, ресурсы Astro и учебные материалы. Не добавляйте туда рабочий каталог проекта или его историю.

- Адреса ссылок и ресурсов вычисляются при сборке. Для другого владельца задайте адрес сайта, путь к проекту и каталог релиза в `PUBLIC_RELEASE`. Для отдельных выпусков можно указать `PUBLIC_WORKBOOKS` для тетрадей и программ с ними, `PUBLIC_VOLUMES` для томов A и B и `PUBLIC_STUDIES` для видеопрактикума. При переносе с собственным адресом релиза без этих параметров все шесть ZIP берутся из одного места.
- Статическая версия использует общие учебные обработчики в браузере. Книги, тетради, аудио для быстрого прослушивания и ролики выдаются как обычные файлы. Печатные развороты рисуются из PDF.
- В [основном релизе](https://github.com/DenisPopkov/double-marker/releases/tag/school-500) находятся `DoubleMarker-Books.zip`, `DoubleMarker-Notebooks.zip`, записи и программы. [В третьей редакции тетрадей](https://github.com/DenisPopkov/double-marker/releases/tag/workbooks-3) обновлены `DoubleMarker-Workbooks.zip`, полка для левшей, оба тома и программы `first-set`, `tone-set`, `studio-set`, `all-set`. Каждая из четырёх программ доступна в виде сборника PDF и интерактивного курса. За выбор выпуска отвечает [таблица ссылок](../src/lib/material-releases.ts). Список `courses.sha256` объединяет все 30 интерактивных архивов из двух выпусков. [Видеопрактикум с подробными описаниями нот](https://github.com/DenisPopkov/double-marker/releases/tag/practice-400) распространяется отдельно в файле `DoubleMarker-Studies.zip`. [Тома с обновлёнными практикумами](https://github.com/DenisPopkov/double-marker/releases/tag/workbooks-3) называются `DoubleMarker-Complete-A.zip` и `DoubleMarker-Complete-B.zip`. В обоих томах лежат книги, дополнительные файлы, видео, блокноты и автономные практикумы. Из распакованной папки откройте `index.html`. В P86 доступна лаборатория импульсов, в P89 сессия из четырёх дорожек, в P91 ансамбль с партитурой, в P96 пюпитр, в P97 микшер ритм-секции. В поиске можно ввести `P100 бенд` или `Р100 196`. В A записи к P01–P58, в B к остальным книгам. Каждый том открывается сам по себе. Единый локальный `DoubleMarker-Complete.zip` остаётся доступным через Fastify. Для книги P01 архив записей называется `p01-audio.zip`, для программы first-set — `DoubleMarker-first-set.zip`. Файл `SHA256SUMS.txt` содержит контрольные суммы.
- На вложенных страницах используется общая карточка школы для предпросмотра ссылок. Обложки в каталоге и развороты для увеличения остаются у каждой книги. Кнопки скачивания открывают полные PDF. Печатные версии остаются отдельными файлами.
- Сцена P78 в главах 18–20 строится по кадрам из исходника `src/school/film/harbour.ts`. Для обновления скачиваемой копии выполните `npm run books:film`. Для проверки потока MP4 используйте `npm run books:film -- --verify`. Две партии играют по тому же нотному тексту, что и редактор. В полной библиотеке есть немое видео и WAV в папке `film`.
- В сборнике Studies находятся занятия 101–500 с оригинальными анимированными табулатурами, режимами чтения с листа и слуховой проверки. Для обновления выполните `npm run books:studies -- --refresh`, затем `npm run books:study-library` и `npm run verify:studies`. В распакованной папке открывайте `index.html`. Для статической версии в каталоге `api/studies` лежат MP4, доступные по отдельности.
- Для проверки существующих фильмов и замены устаревших запустите `npm run books:demos -- --refresh`. Команда `npm run books:demos -- --verify` сверяет монтаж, звук, кадры и указатели в готовых роликах.
- Сборка не создаёт публикаций или задач по расписанию. В учебных страницах оставлена директива `noindex, nofollow`.

Проверяйте в браузере главную страницу, вход в главу, ответ и подсказку, озвучку с изменением темпа, появление листа PDF и запуск автономной полки. Для проверки переноса на другой адрес выгрузите тестовые отметки отдельным файлом.

## Как открывается глава

Учебный модуль запрашивает только данные нужной книги. Например, для книги «Интервалы на грифе» браузер получает `school-engine.js` и `study/p04.bin`. По запросу подключаются звук и проверка ответов (`school-practice.js`), партитуры и аппликатуры. В пределах страницы повторные запросы к одной книге используют общую загрузку. В памяти остаются до пяти последних наборов данных.

При переходе к помощнику из главы или по запросу вроде «P100 гл. 33» браузер получает данные выбранной книги и модуль упражнений. Десять встроенных вопросов и восемь подсказок на странице поиска используют общий файл `study/questions.bin`. Свободный поиск по всей библиотеке загружает полную версию (`school-full.js`). Она же откроет книгу, если основной файл повреждён или ещё не появился на сервере. По сети передаются имена статических ресурсов. Текст вопроса, выбранные варианты и заметки остаются в браузере. Ключи доступны в материалах открытого проекта. В самой читалке их показывает действие проверки или разбора.

После `npm run build:pages` выполните `npm run verify:pages`. Проверка сравнит данные глав, партитуры, задания, подсказки и ответы с локальным изданием. Для полной сверки звука запустите `DM_VERIFY_WAV=all npm run verify:pages`. Понадобятся исходные архивы `private/audio/`. В завершение Chromium и WebKit запросят одну книгу десять раз параллельно и откроют другую при имитации повреждённого файла. Проверка использует временный сервер на петлевом интерфейсе.

## Листы для занятий

В каталоге `handouts/` находятся [тетрадь первого месяца](https://denispopkov.github.io/double-marker/handouts/first-month.pdf), [слуховые задания](https://denispopkov.github.io/double-marker/handouts/listening-sheets.pdf), [ответы](https://denispopkov.github.io/double-marker/handouts/listening-answers.pdf) и [архив с записями](https://denispopkov.github.io/double-marker/handouts/listening.zip). PDF входят в исходники. Для обновления печатных листов выполните `npm run pdf:month` и `npm run pdf:listening` перед сборкой. ZIP из 135 WAV, двух PDF и автономной страницы собирается автоматически из локальных архивов книг. Обе версии сайта получают одинаковый ZIP.

В напечатанных листах ссылки и QR-коды указывают на публичную школу. На локальном сайте подборка для ученика тоже открывается по этому адресу. Если меняете владельца или имя проекта, проверьте адреса в `scripts/listening/`, `scripts/pdfs/` и заново выпустите PDF.

## Издания для левшей и размер сайта

Команда `npm run prepare:library` включает `npm run prepare:left`. Если исходная библиотека собрана ранее, можно отдельно [собрать адаптированные PDF](academy/left.md). Выгрузка для Pages сверяет каждый файл с индексом. Расположение отдельной полки в GitHub Releases задано в `src/components/books/LeftFiles.astro`.

Чтобы обе постановки поместились на Pages, `scripts/pages/compact.ts` объединяет потоки с одинаковым словарём и байтами и упаковывает таблицы PDF. Все 200 исходных файлов остаются в библиотеке на диске. Сайт получает точные размеры своих копий при сборке. Кэш `.work/compact` можно удалить после экспорта. Он восстанавливается из PDF и проверяется по SHA-256.

## Английские программы

На работающем локальном сайте запустите `npm run build:english`. Команда работает и с локальной копией Pages, если передать адрес с префиксом проекта через `DM_LOCAL_URL`. Проверка откроет все программы без сети в Chromium и WebKit. Результаты для GitHub Releases находятся в `private/english/`. Ссылки на комплект и практикум задаются в `src/lib/english.ts`. Сборка не загружает файлы на GitHub.

[Как пользоваться программами](academy/english.md) · [PDF, ZIP и контрольные суммы](https://github.com/DenisPopkov/double-marker/releases/tag/english-30)
