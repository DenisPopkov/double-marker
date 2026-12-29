# Guitar practice in English

[Choose a program](https://denispopkov.github.io/double-marker/en/programs/) · [Print the handbook](https://github.com/DenisPopkov/double-marker/releases/download/english-30/DoubleMarker-EN.pdf) · [Take all 30 programs offline](https://github.com/DenisPopkov/double-marker/releases/download/english-30/DoubleMarker-EN.zip)

Each of the 201 steps gives you something to play or investigate, a detail to listen for and a way to check the result. You can complete the programs in English. The optional chapters link to the full books in Russian. No account or payment is required.

[![Program directory with search and filters](../screenshots/english.webp)](https://denispopkov.github.io/double-marker/en/programs/)

## Try a short exercise

1. [Tune the open strings](https://denispopkov.github.io/double-marker/en/#play). Count the thinnest string as 1.
2. Open [Make a clear note](https://denispopkov.github.io/double-marker/en/programs/first-set/#step-3). Choose **Listen**. Sing the higher note. Set the player to **¾×** and turn on **Loop** to hear the change again.
3. Play string 3 open, then press at fret 2 and play again. Listen for G and A. Use just enough pressure for the note to ring.
4. Play three clean pairs. Release the pressure each time you return to G. Choose **Mark complete** when you can hear both notes clearly.

The sound examples use a model of the instruments. **Notes and timing** gives the sounding pitches and durations in quarter-note beats. For two-part examples, try playing along with one part at a time. The comparison buttons let you hear a change in a single setting. **Backing** leaves room for your part.

[![Practice player with speed and repeat controls](../screenshots/english-lesson.webp)](https://denispopkov.github.io/double-marker/en/programs/first-set/#step-1)

## Pick your next project

| Goal | What to try |
| --- | --- |
| Start from scratch | [Your first guitar](https://denispopkov.github.io/double-marker/en/programs/first-set/) takes seven weeks and ends with a recording and a record of your setup. |
| Build a routine | Try [90 days of guitar](https://denispopkov.github.io/double-marker/en/programs/days-set/) or [A year of guitar](https://denispopkov.github.io/double-marker/en/programs/all-set/). |
| Read music | Use [three four-bar studies](https://denispopkov.github.io/double-marker/en/programs/sight-set/#files). Start on the first note after four clicks. Check the tab and written and sounding pitches after playing. |
| Score a film | Import the [silent film and stems](https://denispopkov.github.io/double-marker/en/programs/cinema-set/#files) at zero. Match your first cue to a frame in the 24-second picture. |
| Record one part | Compare the [direct signal, amp sound, backing and mix](https://denispopkov.github.io/double-marker/en/programs/take-set/#files). All four mono tracks last 25 seconds at 48 kHz, 24-bit. |
| Hear a handover | Follow the melody between six players in [Tram on the Bridge](https://denispopkov.github.io/double-marker/en/programs/voices-set/#files). Open the full MusicXML score or a single part in a notation editor. |
| Play in a trio | Listen to the kick and bass [on the grid and 40 ms apart](https://denispopkov.github.io/double-marker/en/programs/trio-set/#files). Try the guitar part with just the backing track. |

[![Four bars at the sight-reading stand](../screenshots/english-sight.webp)](https://denispopkov.github.io/double-marker/en/programs/sight-set/#files)

## Save a lesson

- **In the browser**. The two languages use the same completed steps in local storage on the same site. Reloading a program opens the next unfinished step. A link ending in `#step-3` opens that exact step. Use **Undo completion** to remove a mark. Deleting site data clears local progress.
- **On paper**. Choose **Print or save PDF** to expand the whole program. The [126-page handbook](https://github.com/DenisPopkov/double-marker/releases/download/english-30/DoubleMarker-EN.pdf) has two contents pages and room for notes. Click or scan a code to open the relevant step or its practice files online.
- **Without internet**. Choose **Download ZIP** in a program or [download the complete collection](https://github.com/DenisPopkov/double-marker/releases/download/english-30/DoubleMarker-EN.zip). Extract everything and open `index.html` in a browser. Keep the folders together. The collection includes the handbook. The HTML pages use native audio and video players and no scripts. Downloads contain no personal progress. External reading and QR links need internet access.

![The offline program directory](../screenshots/english-kit.webp)

## Build and check

The English instructions are in [english-programs.ts](../../src/data/english-programs.ts). Each step declares the book and chapter it follows. The [course builder](../../server/school/english/index.ts) checks the order against the Russian plan. Scores, instrument parts, film cues and listening files come from [the same teaching examples](../../server/school/english/files.ts) as the school tools.

Use a running local production build with Chromium and WebKit available. The verification script accepts a loopback address only.

```sh
DM_LOCAL_URL=http://127.0.0.1:4321 npm run verify:english
DM_LOCAL_URL=http://127.0.0.1:4321 npm run build:english
```

The first command downloads all 30 individual programs in both browsers, opens them without network access and checks the file lists, media and layout. It respects the local server’s rate limit. The second also writes the handbook, the combined ZIP and a SHA-256 manifest to `private/english/`. It does not publish files. [Checksums for the public release](https://github.com/DenisPopkov/double-marker/releases/download/english-30/SHA256SUMS.txt).
