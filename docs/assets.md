# Двойная метка · визуальная система

[Галерея проекта](../README.md#внутри-школы) · [Как запустить сайт](../README.md) · [Проверка](qa.md)

## Новые обложки серии P

Для P07, P11, P12, P19, P22 и P23 созданы шесть отдельных иллюстраций в технике чёрно-белой гравюры с помощью ImageGen. В проекте они сохранены в `public/assets/cut-p*.webp`. За цвет, сетку и сопоставление с выпуском отвечает [карта обложек](../src/data/presentation.ts). Схемы, аппликатуры и ноты в учебном тексте строятся по музыкальным данным отдельно от декоративной графики через [Figure.tsx](../src/academy/Figure.tsx). Их используют и читалка, и печатное издание.

## Откуда взялся знак

На многих гитарах две точки отмечают двенадцатый лад. Здесь открытая струна повторяется октавой выше. Пара точек внутри силуэта медиатора связывает знак издательства с темой октав. На внутренних страницах эти же две точки открывают рубрики, в печатной карте они стоят у названия издательства.

Вариант **FRET PRESS** хорошо помещался на узком корешке. **DOUBLE MARKER** сохранял отсылку к инкрустации, но требовал перевода. Выбранное название **«Двойная метка»** сразу произносится по-русски и получает объяснение на гитаре за несколько секунд.

### Композиция

| Рассмотренное направление | Что проверяли | Решение |
| --- | --- | --- |
| Студия усилителей | Контровой свет и крупные планы инструментов | В главе об оборудовании видны новый комбик и две яркие педали. В истории издательства освещение теплее и больше деталей дерева. |
| Белая галерея инструментов | Чистый фон и точные технические подписи | На бумаге хорошо читаются схемы и задания. В читалке вокруг листа остаётся тёмное поле. |
| Концертная афиша и упаковка струн | Пересечения планов, крупные буквы, контрастные краски, серия узнаваемых обложек | Основное направление. Электрогитара занимает правую часть афиши на большом экране и самостоятельную диагональную полосу на телефоне. |

Витрина показывает обложки в разном масштабе и ракурсе. Здесь видны торцы страниц, краска и индивидуальная гравюра. Для обучения палитра сужается до бумаги, тёмного текста, одного цвета темы и выделения важных деталей.

### Референсы

В [Ernie Ball](https://www.ernieball.com/) меня интересовали цветовые серии упаковок и самостоятельный сюжет каждого выпуска. У [Music Man](https://www.music-man.com/) — крупный план инструмента. В [Marshall](https://www.marshall.com/) — свет, дерево, металл, соседство каталога с редакционными историями. У [Fender](https://www.fender.com/) — логика презентации модельного ряда. В [Apple](https://www.apple.com/) — смена масштаба при прокрутке и ясный порядок действий.

Все пять адресов открывались для исследования. В браузере удалось полноценно рассмотреть Marshall и Apple. На других трёх адресах мешали тайм-ауты и проверка браузера. Для них использовались также доступные официальные материалы и индексированные страницы, в том числе [анонс продуктовых серий Fender](https://www.fender.com/newsroom/270267-eight-decades-in-fender-unveils-2026-product-line-as-landmark-anniversary-year-begins/). Внешние страницы и их графика в локальную поставку не входят.

### Как обновили оборудование

В [главном кадре](../public/assets/boss-1536.avif) две новые компактные педали с чёрными площадками стоят перед чёрным комбиком. Жёлтый и оранжевый корпуса поддерживают цвета заголовка и кнопки. У мобильной версии [отдельная компоновка](../public/assets/boss-720.avif). Сначала видно оборудование целиком, затем заголовок, вводный вопрос и ссылки.

Визуальными ориентирами служили официальные изображения [BOSS Katana-50 Gen 3](https://www.boss.info/global/products/katana-50_gen_3/), [SD-1 Super OverDrive](https://www.boss.info/global/products/sd-1/) и [DS-1 Distortion](https://www.boss.info/global/products/ds-1/). Изображение сгенерировано для локального макета, поэтому компоновка, мелкие надписи и пропорции могут отличаться от серийной техники. Для подключения ориентируйтесь на схему и руководство к конкретной модели. Связь издательства с BOSS или Roland не предполагается. Перед публичным выпуском нужно согласовать использование марки и кадра или подготовить свою съёмку.

## Цвет и шрифт

Основные значения собраны в [tokens.css](../src/styles/tokens.css). В [type.css](../src/styles/type.css) объявлены пять локальных файлов WOFF2.

| Цвет | Роль |
| --- | --- |
| `#171A1D` и `#121212` | Основной текст, тёмная сцена и читалка |
| `#F6F1E5` | Тёплая бумага |
| `#FF632E` | Основной жест, выделенная нота и атлас интервалов |
| `#2046A8` и `#253BE8` | Издательский синий и краска афиши |
| `#D1EC56` | Квинтовый круг |
| `#FFD600` | Комплект, трезвучия, стартовая тетрадь и активная схема подключения |

| Гарнитура | Использование | Лицензия |
| --- | --- | --- |
| Oswald | Заголовки и крупные цифры | [SIL OFL 1.1](../public/fonts/oswald-LICENSE.txt) |
| Golos Text | Объяснения, интерфейс и задания | [SIL OFL 1.1](../public/fonts/golos-LICENSE.txt) |
| Alumni Sans | Двухстрочный логотип, корешки и бегущая строка | [SIL OFL 1.1](../public/fonts/alumni-LICENSE.txt) |
| Caveat | Пометки от руки | [SIL OFL 1.1](../public/fonts/caveat-LICENSE.txt) |
| IBM Plex Mono | Номера выпусков, струны и выходные данные | [SIL OFL 1.1](../public/fonts/plex-mono-LICENSE.txt) |

Для ввода ответов в [тетради на 30 дней](https://denispopkov.github.io/double-marker/handouts/first-month.pdf) встроен Liberation Sans Regular с кириллицей, © 2007–2011 Red Hat, Inc. Файл шрифта и условия его использования входят в `pdfjs-dist/standard_fonts` под именами `LiberationSans-Regular.ttf` и `LICENSE_LIBERATION`. Шрифт встроен без изменений.

Шрифты таблицы получены из [Google Fonts](https://github.com/google/fonts). В архиве сохранены тексты лицензий и сведения об авторах. При запуске сайта внешние серверы шрифтов не используются.

## Исходники и сборка изображений

- Сцены с инструментами и оборудованием, иллюстрации посадки и хвата медиатора, синяя краска, гравюры и медиатор созданы для проекта генератором изображений. В архиве находятся готовые локальные версии для сайта. Это художественные изображения. Геометрию учебных схем и высоту звуков задаёт [музыкальный модуль](../src/music/guitar.ts).
- Логотип, стрелки, звёзды, винил, схемы и штампы собраны в SVG и CSS. См. [компоненты](../src/components/) и [значок вкладки](../public/mark.svg). Макеты обложек содержат живой текст из [каталога](../src/data/catalog.ts).
- Печатные фактуры `press.webp`, `paper.webp` и `grain.webp` воспроизводятся командой `node scripts/print-textures.mjs`. Это локальная процедура с фиксированным начальным состоянием генератора.
- Готовые обложки и развороты берутся из [макетов книг](../scripts/pdfs/editions.tsx) и [рукописей](../server/press/). Указатель исходников и команды для пересборки приведены в [инструкции владельца](owner.md).
- Обложки программ используют гравюры соответствующих книг. [Цвет и иллюстрация](../src/data/program-art.ts) привязаны к коду программы.
- Обложки тетрадей используют отдельную серию из двенадцати [гравюр](../public/assets/). Сайт и тетради используют общие [рисунки гитары и штекеров](../src/components/learn/Drawings.tsx), [схемы](../src/data/study-diagrams.ts) и [подписи](../src/data/lesson-photos.ts). Для аккордов [аппликатуры](../src/music/open-chords.ts) записаны от толстой струны к тонкой. В тетрадях повторяющиеся фото появляются в ключевом уроке. После замены иллюстраций выполните `npm run pdf:packs`, затем `npm run pdf:previews` и `npm run build`.
- Снимки хранятся отдельно от веб-сборки в локальной галерее `site-review/index.html`. Сжатые превью загружаются по мере прокрутки. Полный размер открывается по нажатию. В [парном просмотре](qa.md#галереи) можно листать страницы стрелками и сравнивать телефон с компьютером.

### Как заменить название

Измените `brand.name` и описание в [brand.ts](../src/config/brand.ts). Надписи в шапке и подвале, на виниле, обложках, в статьях и заголовках страниц обновятся из конфигурации. Слова логотипа автоматически разбиваются на две строки после первого пробела. Проверьте длину нового названия в узкой шапке и смысл истории о двенадцатом ладу.

В печатных макетах и готовых файлах надписи сохраняются при выпуске. После смены названия пересоберите издания, архивы и сайт.

## Запросы для создания визуальных материалов

Ниже сохранены исходные запросы к встроенному генератору и пути к используемым версиям. Параметр прозрачного фона применялся для электрогитары и медиатора. Повторный запуск генератора даст другую интерпретацию. Для воспроизведения текущей версии пользуйтесь файлами из архива.

### Электрогитара

[hero-540.webp](../public/assets/hero-540.webp) · [hero-820.webp](../public/assets/hero-820.webp) · [hero-1122.webp](../public/assets/hero-1122.webp)

```text
Use case: product-mockup.
Create one extremely detailed photoreal studio photograph, transparent background cutout, for an upscale electric guitar campaign. Nearly square portrait 4:5. The subject is a magnificent road-worn vintage hot vermilion red-orange solid body six-string electric guitar, classic asymmetric vintage double cutaway silhouette with long upper horn, aged warm ivory 3-ply pickguard, three cream single coil pickups each with SIX pole pieces, six bright nickel strings, chrome screws, three ivory numbered skirted knobs, a gleaming authentic chrome six-saddle synchronized tremolo bridge with no tremolo arm, chrome oval jack plate. Rosewood fingerboard, well-defined steel frets and pearl dot inlays. Realistic tiny nicks in the nitrocellulose red finish revealing bare tan wood on the worn edges. IMPORTANT composition: very large and boldly diagonal, the big rounded guitar body at lower center-left, the neck runs diagonally upwards to the TOP RIGHT and is cut off by the top edge of the image at about the eighth fret. Do NOT show a headstock. Show the full guitar body including lower edge and both horns without clipping, very little margin. The body dominates the frame, the total visible subject should fill at least 95% of image width. View from directly above with a very slight 3/4 perspective revealing the thickness of the glossy dark red edge of the body. Authentic materials and realistic hardware aligned correctly. Moody high contrast, brilliant directional hard white key light from upper left catches the wound strings, hardware and nitro lacquer, a narrow warm rim light to right. A little analog 35mm film grain, dramatic and tangible. Only the single object isolated in real alpha transparency. NO shadow on a floor, NO background or other objects, absolutely NO typography, lettering, logos, stickers, hands or straps.
```

### Медиатор

[pick.webp](../public/assets/pick.webp)

```text
Use case: product-mockup. Transparent background, single realistic vintage yellow guitar pick, nearly triangular 351 shape with soft rounded corners, rounded wide top edge, big rounded tip pointing down. Top down view almost flat. Bright saturated golden lemon yellow plastic. Tangible bevel slightly scuffed, small scratches on the surface, with stylish black screen print in its center: a single original bold vintage 1970s tattoo engraving of a right skeleton hand making the rock horns gesture (index and pinky raised, thumb tucked over middle and ring fingers), a black lightning bolt on each side, two black round inlay dots below it. Original collectible expressive graphic in solid black ink, slight worn print. No type, absolutely no text, no words. Single plectrum isolated on true transparent alpha. Leave a small margin around entire edge. Nothing else, no shadows on the background. Completely visible.
```

### Плашка синей краски

[inkfield.webp](../public/assets/inkfield.webp)

```text
Use case: stylized-concept. Create a high-resolution square screen print texture asset for layering a guitar cutout in a concert poster. Only one diagonal band of rough thick vibrant intensely saturated ULTRAMARINE BLUE ink across a PITCH BLACK background. A real giant dry brush and silk-screen blue ink slash rising from bottom left toward top right crossing most of the width, with a compact opaque vivid royal cobalt solid middle and bristly, very raw distressed broken edges, some ink splatter, small areas of dramatic black halftone dots and underprinting towards the left edge; heavy flecks of black scratch through the ink, analogue Xerox punk zine and letterpress ink roller texture. Let the stripe occupy two thirds of the frame with black empty corners upper left and lower right. It must read like one large angular band slightly ragged, tapering to bristle marks at far left, bleeding off the edge on the right. Purely a flat authentic scanned printed texture. Very saturated rich electric blue, otherwise pure black, NO white or any other color. Absolutely no text, icons, objects, symbols, words, letters, instruments or lighting effects. Not 3D. Detailed, slightly irregular, sophisticated.
```

### Акустика и усилитель

[acoustic-640.avif](../public/assets/acoustic-640.avif) · [acoustic-1312.avif](../public/assets/acoustic-1312.avif)

```text
Use case: photorealistic-natural, product editorial photography. Edit the supplied square warm rehearsal studio photograph. Preserve the treasured composition, the amber light from the window, golden wooden acoustic steel-string guitar at left, shaft of sunlight across the top, dramatic dark negative space, glossy natural materials and the close crop. Update the guitar amplifier at right to a BRAND NEW modern matte black combo amp with perfect black leather-textured covering and spotless tight black woven speaker grille with a subtle fine silver trim and an elegant silver corner screw. Only the left half of that contemporary amp is visible in the frame. No brand name or emblem in the frame. Clean and new guitar finish lit naturally with beautiful spruce wood grain, detailed tortoiseshell pickguard, beautiful rosette, clearly defined ebony bridge with exactly SIX bridge pins in a row, pale ivory narrow compensated bridge saddle in the bridge in front of the pins, exactly six taut steel strings properly aligned over it. One pristine black cable with a silver plug lies coiled on the clean hard dark wood floor. Overall tone remains rich, warm and three-dimensional like a guitar magazine. No additional objects, no text, no logos, no wear, no dust or scratches or chipping. Follow the original framing, orientation, colour palette and lighting as closely as possible.
```

### Двойная инкрустация

[macro-780.avif](../public/assets/macro-780.avif) · [macro-1540.avif](../public/assets/macro-1540.avif)

```text
Use case: photorealistic-natural. High-contrast, extremely photorealistic macro commercial photograph for a premium guitar equipment magazine. Very wide horizontal panoramic composition 3:1. Across the whole frame running left to right is the fingerboard of a vintage acoustic six-string guitar, very dark brown open-grain rosewood, fine polished nickel silver frets. Exactly SIX real steel strings run left to right, parallel at equal spacing, three smooth strings toward top, three visibly thicker wound strings toward bottom. TWO round white mother of pearl dot inlays, placed vertically one above the other in the SAME space between the same two frets, clearly visible centered on the twelfth fret near middle of the frame between strings (the classic double dot marking). Other frets blank. Close crop including only 4–5 fret spaces, low grazing perspective, string windings and guitar frets catch the light. A strip of dark black studio background along the top edge. Warm ivory raking highlights on strings. Deep cinematic black shadows and warm amber highlights. Slight diagonal slope rising from lower left to upper right. Premium real photographic microtexture, focus falls off gracefully, extremely sharp around the two dots and middle strings. No diagram, no captions, no other objects, no hands, no logos. No writing.
```

### Шесть гравюр серии

[ink-1.webp](../public/assets/ink-1.webp) · [ink-2.webp](../public/assets/ink-2.webp) · [ink-3.webp](../public/assets/ink-3.webp) · [ink-4.webp](../public/assets/ink-4.webp) · [ink-5.webp](../public/assets/ink-5.webp) · [ink-6.webp](../public/assets/ink-6.webp)

```text
Use case: illustration-story. One wide 3:2 illustration asset sheet, specifically six DIFFERENT intricate vintage rock 'n' roll woodcut engravings printed in BLACK ink on pure WHITE paper. Organize in exactly 3 columns and 2 rows of equal imaginary square cells, generous consistent clear white margins around each isolated illustration. Do not draw any dividing lines, cell borders, shadows or paper grain. Each illustration centered and self-contained, never cropped, occupying 78 percent of its square. Absolutely no text, no letters, no numbering, no words anywhere. A masterful American rock gig poster etching artist, 1970s–80s silk-screen. Strong brush outlines, deep carved shadows, rough hatching, crisp white cuts into black, limited halftone, tattoo flash energy. Strong bold focal silhouette in each, no floating specks around.
Top left: a vintage amplified electric guitar headstock with six tuning pegs bursting out of a fierce pair of dramatically spread hawk wings, tiny flying lightning rays. Top center: retro boxy mechanical wind-up metronome on fire, pendulum leaning, old school racing flames flowing backwards, small four point sparkle. Top right: a glorious circular vinyl record with bold black and white grooves, radiating jagged sun rays like a psychedelic seventies starburst, a single all-seeing eye in the middle of the record. 
Bottom left: two elegant open human hands each creating a spark of crackling lightning between their extended index fingertips, expressive and punchy with an explosion in between, anatomy correct. Bottom center: dramatic coiled viper wrapping around a single tall vintage chrome microphone on its stand. Bottom right: Three overlapping classic black and white triangular guitar plectrums like a stack of playing cards, a flowering rose and stems, accent lightning bolts. Print-ready extremely finely detailed one-colour isolated engraved graphic elements for six collectible guitar journals. White background only. Do not include a poster layout or writing.
```


### Комбик и педали

[boss-720.avif](../public/assets/boss-720.avif) · [boss-1536.avif](../public/assets/boss-1536.avif)

Запрос на замену исходной студийной сцены по образцам техники BOSS.

```text
Use case: product-mockup. Edit the first image into a high-end modern 2026 BOSS equipment campaign photograph. Landscape 3:2 photographic frame, no overlays or surrounding website. Replace ALL the beat-up vintage gear with stunning, BRAND NEW, MINT, factory-fresh BOSS guitar equipment in pristine condition. The remaining references show the exact real equipment, NOT the desired composition. Match the look, printed type, logo and shape carefully.
Behind the pedals place an immaculate modern BLACK BOSS Katana-50 Gen 3 combo amplifier matching the centered amp in reference 2, near frontal perspective with slight three quarter angle, beautifully textured all black woven speaker grille, thin bright silver piping top and bottom, four screws, centered near the top of the grille the precise white "BOSS" badge with the small Japanese Katana silver emblem underneath. No vintage knobs on front. Position the amp logo fully visible around x=60%, y=22% of the resulting photo. Top edge of amp can be cropped. 
Two mint classic BOSS compact stompboxes in the foreground filling lower half at an attractive diagonal angle, in front of the black grille. The left dominant hero pedal is the brand new sunny YELLOW SD-1 SUPER OverDrive as shown in reference 3, the other is the tangy ORANGE DS-1 Distortion in reference 4. Exact new and clean hard enamel cast metal housings, each with a row of three small black knobs with radial brushed silver caps in a shallow triangle, a small red LED, the exact clean minimal product type printed on painted yellow surface "SUPER OverDrive SD-1" and on orange "Distortion DS-1", large black spring-loaded treadle pad with black raised BOSS logo in lower half on each one, thumb screw at the front. No round footswitches. Instruments are sparkling NEW and impeccable. Brand new black instrument cable with shiny nickel jack coming from viewer left plugs into side of yellow pedal. One tidy black patch cable between pedals. Both complete pedals entirely within frame, centered at 55% and 78% of width. 
Elegant black charcoal dense fabric floor, no clutter. Deep black left edge with a very slim sliver of blurred new red electric guitar at the far left. No other pedals. Sumptuous clean lighting from warm white above left and striking electric cobalt blue rim light on right. Very real, sharp premium product photography, 50mm, natural perspective, directional highlights and shadows, no fake dust, no grunge, no scratches, no scuffs, no dirt, no paint chips, no rust, no wear, no watermark, no people. No text or logos outside of the equipment itself. Do not copy graphics or poster from reference sheets, only provide the final new photo.
```

### Посадка с гитарой

[seat-720.avif](../public/assets/seat-720.avif) · [seat-1536.avif](../public/assets/seat-1536.avif)

```text
Use case: editorial photography. Landscape 3:2, single cinematic analog editorial photograph for a professional guitar magazine teaching 'how to hold a guitar sitting down'. A relaxed adult 30-year-old beginning guitarist with short dark hair, worn plain black t-shirt, blue jeans and black canvas sneakers, full figure sitting on front edge of a backless simple low black wooden stool in a cosy rehearsal room, busy amps in dark background, deep warm orange rug. Natural ordinary build, sitting comfortably upright, shoulders relaxed, both FEET PLANTED ON THE FLOOR, knees bent at approximately a right angle. Camera faces the person directly from in front, chest level, all of the guitarist and guitar fits in the horizontal frame with tight margins including head and feet. Holding a beautiful classic full-size natural wood amber steel string acoustic dreadnought guitar with correct proportions. CRUCIAL right-handed player posture. Guitar body on viewer's left has its waist resting securely on the player's RIGHT thigh, on the left side of the photograph. Soundhole facing camera. The right forearm rests gently over the upper edge of the body, right hand plucking near soundhole, the left hand around the neck by the first three frets. Neck points SLIGHTLY diagonally UP towards viewer's RIGHT. Six single strings, exactly 3 silver tuning pegs on each side of headstock, plain no logo. The musician looks down at the hands. Highly realistic, anatomically plausible. Moody side lighting, burning orange key light, cobalt blue accent from dark background. Fine film grain, expressive and tactile, same old school rock art direction as a vintage electric instrument photography campaign. No text, no logos, no cables crossing foreground.
```

### Хват медиатора

[pluck-720.avif](../public/assets/pluck-720.avif) · [pluck-1536.avif](../public/assets/pluck-1536.avif)

```text
Use case: editorial photography. Landscape 3:2. An exceptionally beautiful photoreal analog macro photo for a guitar magazine, diagonally composed. A right-handed guitarist playing an electric guitar. Only a tight crop of a relaxed warm-skinned adult human right hand holding a slightly worn opaque butter-yellow triangular guitar pick correctly, between their thumb pad on top and the SIDE of their gently curled index finger underneath. The right thumb crosses the plectrum and the pointed tip sticks out only a few millimeters towards the string; the pick brushes one of the six bright taut parallel steel strings on a glossy orange-red vintage electric guitar with an aged ivory pickguard and a cream single coil pickup, printed piece of dark shirt in background. Hand enters from the top left, strings angled upwards from lower left to upper right. No face or whole guitar. Center focus is pick tip and textured string windings; paper thin depth of field, ideal physical anatomy, believable contact and perspective. A lovely spontaneous honest photo as if taken in rehearsal by a rock documentary photographer with a real film camera, fine film grain. Rich deep black shadows, saturated orange light on knuckles and ivory pickguard and intense blue reflected stage light on edge, dimensional and luxurious tactile detail, intimate shot full bleed. No graphics or words anywhere, no logos, no typography. No extra fingers or hands.
```

### Учебные темы

[sound](../public/assets/etch-sound.webp) · [guitars](../public/assets/etch-guitars.webp) · [hands](../public/assets/etch-hands.webp) · [rhythm](../public/assets/etch-rhythm.webp) · [notes](../public/assets/etch-notes.webp) · [harmony](../public/assets/etch-harmony.webp)

```text
Use case: illustration-story. One wide 3:2 illustration asset sheet, specifically six DIFFERENT intricate vintage rock 'n' roll woodcut engravings printed in BLACK ink on pure WHITE paper. Organize in exactly 3 columns and 2 rows of equal imaginary square cells, generous consistent clear white margins around each isolated illustration. Do not draw any dividing lines, cell borders, shadows or paper grain. Each illustration centered and self-contained, never cropped, occupying 78 percent of its square. Absolutely no text, no letters, no numbering, no words anywhere. A masterful American rock gig poster etching artist, 1970s–80s silk-screen. Strong brush outlines, deep carved shadows, rough hatching, crisp white cuts into black, limited halftone, tattoo flash energy. Strong bold focal silhouette in each, no floating specks around.
Top left: a big shiny metal 2-pronged tuning fork at an angle with expanding sound waves and a crackling lightning bolt, action lines. Top center: TWO crossed six-string guitars as a dramatic symmetrical emblem, one vintage acoustic steel string guitar and one classic solid body electric guitar. Both are fully visible including their necks. Tiny radiant starburst behind. Top right: a classic tattoo engraving of a HUMAN HAND holding a single triangular guitar pick in a perfect grip between a thumb and a curled index finger, side view, tiny lightning sparks, realistic human anatomy.
Bottom left: vintage mechanical metronome with a swinging pendulum and long speed lines evoking intense motion. Bottom center: tall treble clef and a couple of isolated flying notes dissolving into shooting stars. Bottom right: a stylized sun emerging from abstract overlapping harmonic sound waves in a circular rosette, with thick wavy rays radiating from the center. High resolution intricate gig poster illustrations for each chapter of an electric guitar course. NO letters, text, words, borders, numbers. Pure white background.
```

### Серия об оборудовании

[cables](../public/assets/etch-cables.webp) · [amps](../public/assets/etch-amps.webp) · [pedals](../public/assets/etch-pedals.webp) · [processors](../public/assets/etch-processors.webp) · [tape](../public/assets/etch-tape.webp) · [broadcast](../public/assets/etch-broadcast.webp)

```text
Use case: illustration-story. One wide 3:2 illustration asset sheet, specifically six DIFFERENT intricate vintage rock 'n' roll woodcut engravings printed in BLACK ink on pure WHITE paper. Organize in exactly 3 columns and 2 rows of equal imaginary square cells, generous consistent clear white margins around each isolated illustration. Do not draw any dividing lines, cell borders, shadows or paper grain. Each illustration centered and self-contained, never cropped, occupying 78 percent of its square. Absolutely no text, no letters, no numbering, no words anywhere. A masterful American rock gig poster etching artist, 1970s–80s silk-screen. Strong brush outlines, deep carved shadows, rough hatching, crisp white cuts into black, limited halftone, tattoo flash energy. Strong bold focal silhouette in each, no floating specks around.
Top left: neatly coiled black electric guitar cable with two large single 1/4-inch TS jack plugs pointing out at different angles, tiny lightning sparks at one of the plugs. Top center: vintage 60s combo guitar amplifier angled with a handle, black tolex, knobs and a woven grille cloth, ornate western filigree, three thunder rays behind it. Top right: one classic rectangular overdrive pedal seen from above at an angle, three big control knobs at top, round metallic footswitch at bottom, a jagged lightning bolt design running through it and racing flames off to the side.
Bottom left: modern guitar multi-effects processor angled, a floor pedalboard device that contains an LCD waveform screen, 6 metal footswitches, several rotary dials and one expression pedal. Bottom center: an old school audio cassette at an angle with tape unfurling in loops above and below, sparkles. Bottom right: a miniature radio broadcast tower emitting loud circular waves from the peak, a few stars. High resolution, visually balanced, isolated technical gig poster illustrations for guitarists. NO logos, no text or lines or marks in the white gaps between illustrations, NO borders, no lettering, no numbers.
```
