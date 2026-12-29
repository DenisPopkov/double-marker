// These are independent practice instructions, in the same order as the Russian plans.
// A book.chapter reference protects the alignment if either plan changes.
import type { academySets } from './academy-sets';

export type ProgramId = (typeof academySets)[number]['id'];
export const categories = [
  'Foundations',
  'Lead & technique',
  'Rhythm & styles',
  'Sound & gear',
  'Recording & stage',
  'Writing & harmony',
] as const;
export type EnglishStep = { ref: string; name: string; task: string; check: string; listen: string };
export type EnglishPlan = {
  title: string;
  category: (typeof categories)[number];
  about: string;
  who: string;
  aim: string;
  steps: EnglishStep[];
};
export const englishPrograms: Record<ProgramId, EnglishPlan> = {
  'first-set': {
    title: 'Your first guitar',
    category: 'Foundations',
    about: 'Find a comfortable guitar, tune it and play a two-chord change in time.',
    who: 'Start here with a steel-string acoustic, classical or electric guitar. You can do the first test in a shop. Bring a tuner and a way to record yourself.',
    aim: 'Keep a four-bar take of E minor and A minor. In a month, record the same change again and compare the time between chords.',
    steps: [
      {
        ref: 'p24.1',
        name: 'Find a good fit',
        task: 'Sit with both feet supported. Rest the guitar on your thigh, with the neck angled up a little. Reach for the first fret, next to the nut. Pluck the thickest string and then the thinnest. Relax your grip on the neck.',
        check:
          'The instrument stays put when you open your fretting hand. Name one thing that feels easy and one reach to compare on another guitar.',
        listen: 'Hear the two outer strings in both orders. Both are E, two octaves apart.',
      },
      {
        ref: 'p24.3',
        name: 'Tune from low to high',
        task: 'Play one open string at a time, with no frets pressed. Trace it to its tuning peg before turning anything. From thickest to thinnest, aim for E2, A2, D3, G3, B3 and E4. Use small turns, watching which way the tuner moves. Stop if the string feels unusually tight.',
        check:
          'Say all six names without looking. Check every string again from the same end. Each one settles on the centre mark.',
        listen: 'Follow the six rising pitches. Try saying the next letter before it sounds.',
      },
      {
        ref: 'p24.4',
        name: 'Make a clear note',
        task: 'Count the thinnest string as 1. Play string 3 open for G, then press it at fret 2 for A. Place your fingertip just behind the second wire, on the side nearer the tuning pegs. Ease off until you hear a buzz, then add just enough pressure to clear it.',
        check:
          'Play three clean G–A pairs in a row. Release the grip between pairs and let the open G ring freely.',
        listen: 'Sing the higher note each time. The pitch goes up and returns without a change of string.',
      },
      {
        ref: 'p26.3',
        name: 'Give each finger a string',
        task: 'Play strings 4, 3, 2 and 1 open, in order. Use your picking thumb, index, middle and ring finger. Curl each fingertip towards your palm so it clears the next string. Rest your hand after each group.',
        check: 'On a recording you can point to four distinct starts. Each string sounds exactly once.',
        listen: 'Listen for D, G, B and high E. Tap once for each new sound.',
      },
      {
        ref: 'p25.7',
        name: 'Fit six notes into four beats',
        task: 'Count “one and two and three and four and”. On string 4 play frets 5, 5, 7, 7 on the first four syllables. Play fret 5 on three and fret 7 on four. Let those last two notes fill a beat each. Use fingers or a pick.',
        check:
          'There are six attacks in one bar. Loop the bar twice and check that the next “one” arrives without a pause.',
        listen: 'Tap four steady beats while the first four short notes give way to two longer ones.',
      },
      {
        ref: 'p24.8',
        name: 'Change between two chords',
        task: 'Read these shapes from string 6 to 1. Zero means open and x means skip. Check E minor (0 2 2 0 0 0), then A minor (x 0 2 2 1 0), one string at a time. Record four bars, alternating chords. Strum on beat one and count all four beats aloud.',
        check:
          'All three changes happen without an extra beat. Each E minor starts with low E and each A minor with the open fifth string.',
        listen: 'Pick out the bottom note as it moves up from E to A. The high E stays in place.',
      },
      {
        ref: 'p47.1',
        name: 'Keep a starting point',
        task: 'Write down the model, tuning and string set. Mark anything you do not know. Attach the date and filename of your four-bar recording. Choose one specific check to repeat, such as how softly you can fret A on string 3.',
        check:
          'Give your card to a friend or put it away overnight. Can you recreate the test from the card alone and find the original take?',
        listen: 'The short climb starts on G. Try it on string 3 at frets 0, 2, 4 and 5 as a second check.',
      },
    ],
  },
  'days-set': {
    title: '90 days of guitar',
    category: 'Foundations',
    about: 'Build a piece in short daily sessions and hear your progress in four matching takes.',
    who: 'Choose this if a daily target helps you pick up the guitar. Have a metronome, tuner, recorder and a notebook ready. The final week lasts six days.',
    aim: 'Finish an original four-bar piece. Compare your playing on days 1, 30, 60 and 90, then pick one skill for next month.',
    steps: [
      {
        ref: 'p21.5',
        name: 'Keep the first take',
        task: 'On day 1, set a metronome to 60 beats per minute. Play G, A, B, G on string 3 at frets 0, 2, 4, 0. Give each note one click. Save the first take. Use the remaining days to work on starting and stopping cleanly.',
        check:
          'Log the tempo, the number of complete repeats and the time of one difficult spot. Keep the file even if you prefer a later take.',
        listen: 'Use this six-string tuning reference before each check. The fourth sound is your starting G.',
      },
      {
        ref: 'p05.5',
        name: 'Find three identical Cs',
        task: 'Find C on string 2 at fret 1, string 3 at fret 5 and string 4 at fret 10. Change the order each day. Follow each C with A on string 3 at fret 2.',
        check: 'All three Cs match in pitch. Find two from memory and describe which move to A feels shortest.',
        listen: 'All three notes have the same pitch. If your last C is much higher, check the string number.',
      },
      {
        ref: 'p02.3',
        name: 'Count through silence',
        task: 'On string 2, play open B on beat one. Play C at fret 1 on two and D at fret 3 on the “and” of two. Touch the string to stop D exactly on three. Say “three, four” aloud while the guitar stays silent.',
        check: 'Loop three bars. Each has two full beats of silence and the next B lands on the click.',
        listen: 'Tap through the gap. Where would the next B fall?',
      },
      {
        ref: 'p07.1',
        name: 'Pick up into a bar',
        task: 'Count four beats in. Play the open second string on the “and” after four, then frets 1 and 3 on beats one and two. Repeat without the opening B. That short lead-in is a pickup.',
        check:
          'C lands on exactly the same click both times. The pickup takes the last half of the previous beat.',
        listen: 'Use the four high ticks as a count-in. Listen for the lower note just before the downbeat.',
      },
      {
        ref: 'p21.7',
        name: 'Compare day 30 with day 1',
        task: 'On day 30, record G, A, B, G again, one note per click at 60. Play both files at the same volume. Separately, try sounding strings 3 and 2 together and stopping them together.',
        check:
          'Keep both unedited files. For each, note the spacing of the four starts and any unwanted ringing between notes.',
        listen:
          'The example leaves a gap before G returns. Your four-note test keeps an even pulse all the way through.',
      },
      {
        ref: 'p20.1',
        name: 'Read two chord shapes',
        task: 'Read from the thickest string to the thinnest. In E minor (0 2 2 0 0 0) and A minor (x 0 2 2 1 0), zero means open and x means leave out. Name the lowest note, pluck each string separately, then strum.',
        check:
          'You can predict E and A as the two bass notes. The sixth string stays silent throughout A minor.',
        listen: 'Isolate the bottom note of A minor by singing it. Match it to your open fifth string.',
      },
      {
        ref: 'p27.1',
        name: 'Cover two strings',
        task: 'At fret 5, try string 2 and then string 1. Briefly cover both with the side of one index finger just behind the fret. Release after each attempt and stop if it feels uncomfortable.',
        check:
          'You can identify E and A separately. If one fades in the pair, log which string to try alone next time.',
        listen: 'Two single notes come first. Identify both pitches again in the last sound.',
      },
      {
        ref: 'p06.1',
        name: 'Turn major into minor',
        task: 'Use only strings 3, 2 and 1. Play frets 5, 5, 3 for C major. Change to 5, 4, 3 for C minor. Hold the outside notes still and sound the middle voice on its own.',
        check:
          'C and G stay fixed. You can sing E moving down one fret to E flat and find that change without moving the other two fingers.',
        listen: 'This is the major version. Match the middle note before lowering it.',
      },
      {
        ref: 'p21.10',
        name: 'Take the day 60 snapshot',
        task: 'Record G, A, B, G at 60 again on day 60. In a separate file play E minor, A minor and E minor for four beats each. Circle the change with the longest hesitation.',
        check:
          'Check the pitches and tempo against days 1 and 30. Write down which finger will move first on the more difficult change.',
        listen: 'Follow the low line as it moves every two beats. Count the space you have for each new shape.',
      },
      {
        ref: 'p15.1',
        name: 'Trace a tune by ear',
        task: 'Listen before looking at the pitch list. Move your hand up, down or level from one sound to the next. Hum the shape, then try the first pair on string 3, starting at the open string.',
        check: 'Check for two rises followed by two falls. The first pair goes from open G to B at fret 4.',
        listen: 'Find the highest point and count how many sounds come after it.',
      },
      {
        ref: 'p11.1',
        name: 'Give the band sounding names',
        task: 'Write C, G, Am and F as the shapes you play. A capo at fret 2 raises each by two semitones. Walk two places around C, C♯, D, D♯, E, F, F♯, G, G♯, A, A♯, B, keeping major or minor. Check the roots on a guitar or with the capo tool.',
        check: 'Tell a partner both rows. The chords they hear are D, A, Bm and G.',
        listen:
          'These shapes sound without a capo. Sing the lowest note of each and then move it up two frets.',
      },
      {
        ref: 'p21.12',
        name: 'Plan a four-bar duet',
        task: 'Draw four boxes with four beats each. Give a bass part the first beat and a short answer the third. Decide where the harmony changes and mark the exact beat both parts stop. Record one part and play the other with it.',
        check:
          'Save the harder line separately. A partner can point to both entrances, the change and the final release on your plan.',
        listen: 'Track the low part once, then listen again for the answer above it.',
      },
      {
        ref: 'p21.13',
        name: 'Finish on day 90',
        task: 'Spend two days joining bars in pairs, two playing the whole form and one recording the piece. On day 90 play your G, A, B, G test at 60 one last time. Compare all four test files in date order.',
        check:
          'The piece runs without a restart. Keep the four dated takes and write one audible difference and one precise target for next month.',
        listen: 'Use the slow take to practise hearing an ending. Count out loud and stop with both parts.',
      },
    ],
  },
  'solo-set': {
    title: 'Your first blues solo',
    category: 'Lead & technique',
    about: 'Land a phrase on a chord change and leave space for an answer.',
    who: 'You can follow short tabs and want to hear where a solo belongs over a changing bass. A phone recorder can play the backing part.',
    aim: 'Record two twelve-bar solos. Aim for the same three notes both times and change one reply in the second take.',
    steps: [
      {
        ref: 'p04.4',
        name: 'Give D two colours',
        task: 'Hold D on string 2 at fret 3. Play it with F on string 1 at fret 1, then with F sharp at fret 2. Sing each top note before playing the pair again.',
        check:
          'D stays in place. The gap to F is three semitones, a minor third. The gap to F sharp is four, a major third.',
        listen: 'You hear D followed by F. Hum what the other version will sound like.',
      },
      {
        ref: 'p14.5',
        name: 'Leave room for a breath',
        task: 'On string 3 play A at fret 2 and C at fret 5 on “one and”, then D at fret 7 on two. Rest for beats three and four. In the answer, repeat A and C, leave beat two empty for half a beat and come in with E on the “and” of two. Try the open first string for E.',
        check: 'The opening pair matches. You can tap the missing eighth note before the answer lands.',
        listen: 'Count the silence in the second bar. Does the last note arrive on a beat or between beats?',
      },
      {
        ref: 'p36.2',
        name: 'Find the late hand',
        task: 'Alternate down and up strokes on string 1. Record eight even notes on the open string, then record frets 0, 0, 2, 0 twice in the same rhythm. Slow both down on playback. Is the upstroke late even without the fret change?',
        check:
          'Mark one problem attack and rehearse just the two notes around it. The pick and fingertip now produce a single clear start.',
        listen:
          'Listen for the higher third sound in each group of four. The distance in time between attacks stays the same.',
      },
      {
        ref: 'p37.2',
        name: 'Connect with a hammer-on',
        task: 'Try C to D on string 2, frets 1 and 3. Pick both notes first. Repeat, picking C once and dropping a fingertip firmly onto fret 3 to sound D. Use this change in a short reply and keep the next beat in place.',
        check: 'You hear two pitches and one pick stroke. The next note still lands on its click.',
        listen: 'All three pairs start on C. Hear the second note move one, two and then three frets above it.',
      },
      {
        ref: 'p38.1',
        name: 'Hear the bend target first',
        task: 'On string 2 play F at fret 6. Return to fret 5 and gradually bend E up to that sound, supporting the finger with a neighbour. If this feels awkward, play E and F separately and judge the example by ear.',
        check:
          'You can tell whether the moving sound has stopped below F or reached the target. Check against fret 6 each time.',
        listen: 'Memorise the first steady note and compare it with the end of the bend.',
      },
      {
        ref: 'p29.4',
        name: 'Map twelve bars',
        task: 'Record a four-beat count-in, then one bass note on beat one of each bar. Follow A A A A / D D A A / E D A E. Use open strings 5, 4 and 6. Predict the first D and E a bar ahead. Keep the file.',
        check: 'The first D is in bar 5 and E in bar 9. The loop returns to A after bar 12 with no spare beat.',
        listen: 'Speak the letter at each change. Each sound here stands for a whole bar.',
      },
      {
        ref: 'p14.12',
        name: 'Make two takes',
        task: 'Play over your bass track. Land on C in bar 5, D in bar 9 and A in bar 11. Try frets 1 and 3 on string 2 and fret 2 on string 3. Fill the spaces with short questions and rests. Replace one reply in take two.',
        check:
          'Both takes hit all three targets. Point to the reply you changed and count the rest just before it.',
        listen:
          'Follow the chord part on the first pass, then pick out where the higher line leaves room for an answer.',
      },
    ],
  },
  'acoustic-set': {
    title: 'Acoustic accompaniment',
    category: 'Rhythm & styles',
    about: 'Build two fingerpicking patterns and move the part into a comfortable vocal range.',
    who: 'You know a few open chords and want to carry bass and melody on one classical or acoustic guitar. A capo is useful but optional.',
    aim: 'Record eight bars, play the bass on its own and keep a chord chart that fits your voice.',
    steps: [
      {
        ref: 'p24.8',
        name: 'Call the bass string',
        task: 'Alternate E minor and A minor, one four-beat bar each. Name the lowest string before changing. Play four bars with the thumb alone, then the same four with the full chords.',
        check: 'The first bass notes are on strings 6, 5, 6 and 5. Low E stays quiet under A minor.',
        listen: 'Trace the lowest note as the chords change. The highest open string can keep ringing.',
      },
      {
        ref: 'p26.12',
        name: 'Open up three chords',
        task: 'Hold Am, C and Em in turn. Play the root with the thumb, then strings 3, 2 and 1 with index, middle and ring fingers. The bass starts on string 5 for Am and C, then string 6 for Em.',
        check:
          'Each pattern ends on the open high E. Reverse the chord order while keeping the picking fingers in the same sequence.',
        listen: 'There are three groups of four. Listen for the same high note at the end of each.',
      },
      {
        ref: 'p24.14',
        name: 'Bring out the top E',
        task: 'On Am play strings 5, 3, 2, 1, 4, 2, 3, 2 as steady eighths. Move the thumb from string 5 to 4 for the second half. Let the ring finger give the high E a little extra weight.',
        check:
          'The high E appears just once, on the “and” of two. The new bass arrives on three without slowing the pattern.',
        listen: 'Follow the one high point, then tap where the thumb returns.',
      },
      {
        ref: 'p27.11',
        name: 'Keep the harmony, change the grip',
        task: 'To accompany F, B flat and C without a full barre, put a capo at fret 3. Play D, G and A shapes relative to it. If you have no capo, draw the shape roots and move each up three frets on paper.',
        check:
          'The bass notes rise from D to F, G to B flat and A to C. Write both the shape and the sounding name over each bar.',
        listen: 'Check each sounding chord against the example. Hum the bass before playing the shape.',
      },
      {
        ref: 'p11.2',
        name: 'Choose a key for a voice',
        task: 'Sing a short line over the same shapes in two positions, for instance with no capo and at fret 2. Try the first and highest notes before singing the whole line. Log the chosen position, shapes, sounding chords and top note.',
        check:
          'You can sing the opening and the high point in the same octave as planned and reproduce the accompaniment from your chart.',
        listen:
          'Use the three rising pitches as a trial line. Sing them within your own range, then move all three together.',
      },
      {
        ref: 'p39.9',
        name: 'Float a tune over D',
        task: 'Hear the low D in the alternate tuning D A D G A D. Stay in standard tuning and move both parts up an octave. Let open string 4 ring while you play frets 5, 7, 8 and 10 on string 1. Practise the top alone first.',
        check:
          'A, B, C and D are distinct above one continuous low D. Check that your picking thumb does not silence the bass.',
        listen:
          'Listen for the sustained note under four separate starts. Match its letter name on the open fourth string.',
      },
      {
        ref: 'p24.19',
        name: 'Shape an eight-bar verse',
        task: 'Write two groups of four bars. Start with a simple bass-to-top pattern. In the second group use the eight-note pattern with a clear high point. Mark the last beat where both hands stop. Record the whole verse, then only the bass.',
        check:
          'A listener can hear the two halves. On the bass-only pass every change falls in its original place and the ending is clean.',
        listen: 'Notice how giving the highest notes more time makes a melody stand out.',
      },
    ],
  },
  'rock-set': {
    title: 'Rock band rehearsal',
    category: 'Rhythm & styles',
    about: 'Take a riff through a verse, a chorus and a short solo to a full rehearsal take.',
    who: 'You can strum in time and want to play with a bass player or a recorded lower part. Use a clean sound first and add a little drive later.',
    aim: 'Make a run sheet and a recording that covers the count-in, changes of sound, a lead reply and a shared cut-off.',
    steps: [
      {
        ref: 'p25.8',
        name: 'Keep five strings quiet',
        task: 'Play G on string 4 at fret 5. Rest the picking hand lightly across the two thicker strings. Let the fretting finger touch the three thinner strings without pressing them. Play clean, release G, then repeat with light drive at the same listening level.',
        check:
          'Both groups stay quiet at the release. If something rings, touch each suspect string in turn to locate it.',
        listen: 'Copy the three short Gs followed by the longer one. Check the gaps before you add gain.',
      },
      {
        ref: 'p22.2',
        name: 'Separate a click from a rest',
        task: 'On string 2, play C at fret 1 on beat one, a muted stroke on two, silence on three and D at fret 3 on four. For the muted stroke, touch the string lightly in several places. Repeat with open B instead of the muted hit.',
        check:
          'The first version has a dry click without a definite pitch on two. Neither version makes a sound on three.',
        listen: 'Count four beats. Separate the sound of contact on two from the empty beat that follows.',
      },
      {
        ref: 'p19.1',
        name: 'Colour a power chord',
        task: 'Play A5 on strings 6, 5 and 4 at frets 5, 7 and 7. Add string 3 at fret 6 for C sharp, then lower it to fret 5 for C. Choose one of these fuller sounds for your chorus.',
        check:
          'The bottom A, E and A remain unchanged. The added third gives you A major with C sharp and A minor with C.',
        listen:
          'Hear the bare A5 and the short break after the second attack. Sing each possible third over it.',
      },
      {
        ref: 'p30.1',
        name: 'Use a gap as a hook',
        task: 'Count eight equal slots on string 6. Play open E, rest, G at fret 3, A at fret 5, hold A, G, rest, E. Repeat for four verse bars. Go straight into four bars of power chords, for example A5, G5, E5 and E5.',
        check:
          'A starts on the “and” of two and rings into beat three. The first chord of the chorus lands on the very next downbeat.',
        listen: 'Tap through both gaps. The final short E leads directly back to the start.',
      },
      {
        ref: 'p38.11',
        name: 'Let the last note settle',
        task: 'Record the chorus. Over it, play a short reply that ends on a sustained note. Hold a steady pitch first, add a small even vibrato, then stop before the riff returns.',
        check:
          'You can hear a stable beginning and a later change in pitch movement. The returning riff has a clean entrance.',
        listen: 'Compare the straight G with the moving G. Hum the centre pitch through both.',
      },
      {
        ref: 'p43.4',
        name: 'Meet the bass',
        task: 'Play along with the lower line in the example. Record your own bass outline, or ask a partner for it. Choose three points where both parts attack together, including one after a rest. Rehearse those points in isolation.',
        check:
          'All three shared hits line up. After each gap you hear one start instead of two staggered attacks.',
        listen: 'Listen twice at 92 BPM. Tap the lower part first and then mark where the guitar joins it.',
      },
      {
        ref: 'p44.13',
        name: 'Run the whole number',
        task: 'Write a count-in, bar counts for every section, a sound change, a solo cue and an ending sign. Play from the count-in through the last few seconds of silence without stopping the recorder.',
        check:
          'Another player can follow the form. Locate the first shared hit, chorus, lead reply and final release on the recording.',
        listen: 'Count how long the last note is held and how much of the bar is left after it stops.',
      },
    ],
  },
  'metal-set': {
    title: 'Metal rhythm guitar',
    category: 'Rhythm & styles',
    about: 'Play gallops, control rests and put together a sixteen-bar study.',
    who: 'You play with a pick. A six-string in standard tuning covers the whole study. Explore the lower tuning by ear if you want to leave your setup alone.',
    aim: 'Record a gallop and a sparse breakdown at one steady tempo. Sketch where the same accents would sit on a lower string.',
    steps: [
      {
        ref: 'p25.9',
        name: 'Shorten the low E',
        task: 'Play open string 6 near the bridge. Repeat with the edge of the picking palm just touching the string by its saddle. Move a few millimetres at a time until the note is shorter but still pitched.',
        check:
          'At one gain setting you can produce two lengths of E. The damped note still has a pitch you can hum.',
        listen: 'Compare the decay after each attack. Match the shorter sound with the lightest touch you can.',
      },
      {
        ref: 'p36.12',
        name: 'Make space between bursts',
        task: 'Count “one e and a, two, three e and a, four”. Play four alternating sixteenths on beats one and three. On two and four stop the sound and loosen the grip. Find a tempo for three even bars.',
        check:
          'Each bar has eight clear starts and two full beats of silence. Each burst begins with the click.',
        listen: 'Hear where each run of four ends. Tap through the entire gap without adding a fifth note.',
      },
      {
        ref: 'p31.7',
        name: 'Turn the gallop around',
        task: 'Divide a beat into four equal slots. Tap on 1, 3 and 4 for an eighth and two sixteenths. Reverse the durations by tapping 1, 2 and 3. Put two forward and two reverse gallops in one bar.',
        check:
          'Hear three attacks per beat. The long value moves from the first half of the beat to the second half midway through the bar.',
        listen: 'Follow the two groups on E, then notice the rhythm reverse as the pitch changes.',
      },
      {
        ref: 'p37.4',
        name: 'Answer on an open string',
        task: 'On string 1 pick open E on beat one and hammer onto fret 2 for F sharp on two. Pick that F sharp on three and pull off gently to open E on four. Keep other strings quiet.',
        check: 'You hear E, F sharp, F sharp and E in equal time, with pick contact only on one and three.',
        listen: 'Listen to one rising pair and one falling pair. Identify the two picked starts.',
      },
      {
        ref: 'p39.3',
        name: 'Draw a drop D map',
        task: 'Write down normal tuning first. In drop D only string 6 moves, down a whole step from E2 to D2. With a tuner, or just on paper and against the clip, compare it with open strings 4 and 5. Restore standard tuning for the study.',
        check:
          'The low D sits an octave below string 4. Fret 7 on the retuned string matches open string 5, A2.',
        listen: 'The first sound is low D. Compare it with the third sound and sing their octave.',
      },
      {
        ref: 'p41.7',
        name: 'Move a low accent pattern',
        task: 'Play eight even eighths in groups of 3 + 3 + 2. Use three Bs, three Ds and two Cs. On a standard six-string play one octave above the example on string 5 at frets 2, 5 and 3. Stress the start of each group.',
        check:
          'Your accents land on one, the “and” of two and four. A partner can tap those points even if you repeat a single pitch.',
        listen:
          'Count three sounds on the lowest pitch before the move up. Keep the same spacing through the short last group.',
      },
      {
        ref: 'p31.24',
        name: 'Play the sixteen-bar study',
        task: 'In standard tuning use low E, F and G. Bars 1–4 use eight slots per bar, E E rest F G hold E rest. Split the first two Es into four sixteenths in bars 3–4. Gallop on E, E, G, F in bars 5–8 and reverse the last beat in 7–8. Hit E on the 3 + 3 + 2 accents in 9–12, dropping the last hit in 12. Return to the original riff for 13–15. End with E5 on beat one of bar 16.',
        check:
          'The gallop starts in bar 5. Keep one pulse through the breakdown. Stop the final E5 after one beat, then count three beats of silence.',
        listen: 'These are bars 1, 5, 9 and 16 in sequence. Use them as four landmarks when you practise.',
      },
    ],
  },
  'tone-set': {
    title: 'Build your guitar tone',
    category: 'Sound & gear',
    about: 'Trace a signal from the guitar to the speaker and save two repeatable sounds.',
    who: 'Start with your first electric guitar, amp, pedal or processor. Use the reference clips for listening practice and sketch any blocks you do not own.',
    aim: 'Keep a labelled signal diagram, a short test phrase and two sounds you can switch between at a similar listening level.',
    steps: [
      {
        ref: 'p25.2',
        name: 'Follow the cable',
        task: 'Draw guitar output, instrument cable, amp input, preamp, power amp and speaker in order. Locate the instrument input in the manual. On a quiet clean setting play two short Gs and one long G on the open third string. Stop it with your hand.',
        check:
          'Both ends of the instrument cable are labelled. After the last G stops, you can describe the background sound separately.',
        listen: 'Listen for the two short gaps. Compare them with the silence you create at the end.',
      },
      {
        ref: 'p47.14',
        name: 'Move one thing',
        task: 'Record the same test with two pickup positions and leave the amp controls alone. With one pickup, change only where you pluck. Match the playback levels before comparing the files.',
        check:
          'Name the single variable. Describe the very start of the note and the part that lingers in each take.',
        listen:
          'Use the six attacks as a second balance test. Listen across the strings for a note that stands out.',
      },
      {
        ref: 'p25.4',
        name: 'Find the edge of breakup',
        task: 'Repeat a quiet and a strong attack on a clean channel. Increase input gain a little at a time, lowering output volume to compensate. Stop where only the stronger stroke takes on a rough edge.',
        check:
          'Write down two gain and output pairs. You can return to a clean attack or bring out grit by playing harder.',
        listen: 'Compare the two low Es and then the two As. Use the clean attacks as a reference.',
      },
      {
        ref: 'p25.16',
        name: 'Compare drive and bypass',
        task: 'Add one drive block. Play the same phrase with the block bypassed and engaged. Adjust its output until neither version seems louder. Compare the leading edge and the decay into a gap.',
        check:
          'The change of texture survives the level match. You can still hear exactly where you stopped the strings.',
        listen:
          'Hear the pattern twice. Use the first two notes and the space after them as comparison points.',
      },
      {
        ref: 'p25.17',
        name: 'Time a repeat',
        task: 'Set a pulse of 60 BPM. Try one delay with the first repeat on the next beat and one halfway there. Then reduce feedback to thin out later repeats while keeping the first one in place.',
        check:
          'At 60 BPM a quarter note takes 1,000 ms and an eighth takes 500 ms. You can change the repeat count independently of the first delay.',
        listen:
          'Tap once per second. The first echo follows the pulse, then the shorter echo falls between taps.',
      },
      {
        ref: 'p25.18',
        name: 'Save two sounds',
        task: 'Build a clean sound and a driven one. Use the same short phrase at both the low and high end of the guitar. Save two presets, or photograph the controls and write the block order beside each photo.',
        check:
          'Recall both settings a day later. You can switch between them without a distracting jump in level.',
        listen:
          'Compare the low pair, the rising single notes and the ringing chords. Which exposes a difference most clearly?',
      },
      {
        ref: 'p48.23',
        name: 'Draw a four-cable loop',
        task: 'On paper, number four paths. Guitar to processor input, processor send to amp input, amp effects send to processor return, processor output to amp effects return. Circle the amp preamp. Place delay after the processor return and draw a fallback from guitar straight to amp input.',
        check:
          'Trace each line from source to destination. The amp speaker output is outside this signal loop. Use only connections documented for your own devices.',
        listen:
          'The dry pairs leave beats two and four free. Play the pattern with delay before and after drive and compare what fills those spaces.',
      },
    ],
  },
  'studio-set': {
    title: 'Record at home',
    category: 'Recording & stage',
    about: 'Capture two parts, balance them and deliver a mix and an isolated guitar track.',
    who: 'Use a recorder or interface and an editor that can play several tracks together. A simple two-track project is enough.',
    aim: 'Keep your raw takes and project. Reimport the stereo mix and a mono guitar file to check that both start and finish in sync.',
    steps: [
      {
        ref: 'p45.1',
        name: 'Listen to the room',
        task: 'Try two positions in the room. At each, record ten seconds of room tone and the same short phrase, keeping the microphone distance fixed. With a direct input, compare two guitar orientations instead.',
        check:
          'Choose a position from the recordings. Point to a hum, reflection or other interference that is more evident in the rejected take.',
        listen: 'The last E rings out. Listen beyond the initial attack and use that space to judge your room.',
      },
      {
        ref: 'p45.8',
        name: 'Leave headroom',
        task: 'Select the input suited to your source. Play the strongest part of the planned take and set input gain with room above its peaks. Record a very quiet phrase at that same setting.',
        check:
          'There is no clip indication at the loudest moment. At the quiet end, you can distinguish attacks and gaps.',
        listen:
          'Listen for the two stronger plucks. Use accented notes like these when setting the input level.',
      },
      {
        ref: 'p45.11',
        name: 'Choose one monitoring path',
        task: 'Bypass effects. Record short separated strokes using two different audio buffer sizes. Monitor through either the interface or the recording software, using one path at a time. Listen for delayed copies and dropouts.',
        check:
          'Keep one setting that gives a single clear attack without gaps in playback. Write down the buffer, project sample rate and monitoring path.',
        listen: 'The gaps after these short notes make a second attack easy to detect.',
      },
      {
        ref: 'p42.1',
        name: 'Record two endings',
        task: 'Invent a three-note idea. Make two versions with a shared opening and different endings. Put them on separate tracks with the same count-in. Solo each in turn and choose a lead line.',
        check:
          'Both takes begin at the same grid point. You can hum the shared idea and mark where the endings split.',
        listen: 'Compare the two opening pairs. Sing the final note of each version.',
      },
      {
        ref: 'p18.9',
        name: 'Make room for an answer',
        task: 'Stretch your idea into a four-bar question and a four-bar reply. Mark the line between bars 4 and 5. Record a second part that uses gaps left by the first, then play each track alone and both together.',
        check:
          'Each line stands up on its own. With the screen turned away you can still tap the beginning of the reply.',
        listen:
          'Count two groups of four bars. Follow the upper part across the point where the harmony starts again.',
      },
      {
        ref: 'p45.18',
        name: 'Balance from silence',
        task: 'Start with both track faders down. Bring up the lead, then add the accompaniment until its bass supports the phrase. Check the mix at low listening volume. Save a project copy including the original audio and reopen it.',
        check:
          'The motif and bass are both distinct. The copy contains both raw files, the count-in and the final gap.',
        listen:
          'Listen to the way the bass and higher notes take turns. Compare that separation with your mix.',
      },
      {
        ref: 'p45.21',
        name: 'Deliver a pair of files',
        task: 'Select one range from the agreed start through the final silence. Export a stereo mix and an isolated mono guitar track with the click muted. Open a blank project and import both at the same point.',
        check:
          'The files share both boundaries. Solo the guitar file to check for spill or a printed click. The mix contains both parts.',
        listen: 'Keep listening after the rising notes stop. Leave that space when you set the export range.',
      },
    ],
  },
  'composer-set': {
    title: 'From motif to piece',
    category: 'Writing & harmony',
    about: 'Turn a small melodic idea into a complete sixteen-bar form.',
    who: 'You can invent a promising pair of bars and want a practical way to continue them. Work with a guitar, your voice and a simple recorder.',
    aim: 'Keep two complete versions of a piece and a map a partner can follow. Decide which edit changes the way the chorus arrives.',
    steps: [
      {
        ref: 'p42.1',
        name: 'Find an idea you remember',
        task: 'Pick three notes on adjacent strings. Sing two endings with the same opening gesture. Record both now, then put the files away until you have tried recalling the opening tomorrow.',
        check: 'You can play the start from memory. Identify the one melodic turn that separates your endings.',
        listen: 'Listen for A and C in both versions. Does the long note bring you back to the starting pitch?',
      },
      {
        ref: 'p08.3',
        name: 'Ask and answer over C',
        task: 'Hold a low C on string 5 at fret 3, or loop it. Sing D, B, C and then D, C, B above it. Decide which ending sounds open. Sing that one first and let the other reply.',
        check:
          'Over the same bass you can recognise and sing the ending that returns to C. Label the two endings in your sketch.',
        listen: 'Listen past the sustained low note. Where does the upper voice come to rest?',
      },
      {
        ref: 'p10.13',
        name: 'Keep one pitch over four chords',
        task: 'Let a high E ring over Em, C, Am and Dm. Write the notes of each triad. Try holding E into Dm and then stepping down to D on the second beat. Choose the moment for that move in your motif.',
        check:
          'E belongs to the first three triads. You can play both the tension over Dm and the step down to D.',
        listen: 'Hum the top note continuously. Listen for the chord that changes its role.',
      },
      {
        ref: 'p12.12',
        name: 'Move the outside voices',
        task: 'Read from string 6 to 1, with x silent. Move from G7/F (1 x 0 0 0 x) to C/E (0 x 2 0 1 x). Record the lowest notes and the top notes separately before playing the four strings together.',
        check: 'The bass falls F to E while the top rises B to C. The open G stays in both chords.',
        listen: 'This is the first chord. Sing the next bass note, then repeat and sing the next top note.',
      },
      {
        ref: 'p16.5',
        name: 'Borrow a minor chord',
        task: 'Play C, F, F minor, C. Trace A, A flat, G over the last three chords on string 1 at frets 5, 4, 3. Compare with a version that holds F major for both middle bars. Choose one ending for your second phrase.',
        check: 'Point to the exact moment of A flat and explain what the falling line adds to your motif.',
        listen: 'Follow the middle part while the bass repeats F. The colour changes above that repeated root.',
      },
      {
        ref: 'p18.11',
        name: 'Make a chorus sound different',
        task: 'Loop the same chords for a verse and a chorus. Move the melody entrance in the chorus, for example from beat one to the “and” of two. Reserve two beats for a guitar reply. Write down both cues.',
        check:
          'A listener can point to the new section while the chords stay the same. Your chart specifies when voice and guitar enter.',
        listen:
          'Follow the bass as its rhythm becomes more active. How does that affect your sense of a new section?',
      },
      {
        ref: 'p42.24',
        name: 'Test one edit',
        task: 'Draw four boxes of four bars each. Label the sections, then record all sixteen bars without stopping. In a second take change just one detail, such as the rest before the chorus. Hide the filenames and compare.',
        check:
          'Keep both takes and a complete chart. Locate the edit by ear and reproduce the chosen version from the chart.',
        listen:
          'The same opening gesture comes back. Compare how the two endings divide up the available time.',
      },
    ],
  },
  'resonance-set': {
    title: 'Why guitars sound different',
    category: 'Foundations',
    about: 'Test what string length, plucking position and the guitar body do to a note.',
    who: 'Bring a guitar, a phone recorder and a ruler. Begin with a prediction you can check by changing just one thing.',
    aim: 'Collect four comparable takes and explain how the pitch you measured and the sound you heard relate to your prediction.',
    steps: [
      {
        ref: 'p50.1',
        name: 'Trace one string',
        task: 'Follow string 6 from its tuning post, across the nut and saddle to its anchor. Draw those four points. Highlight the section free to vibrate when the string is open. Press a fret and mark the new end of that section.',
        check:
          'You can distinguish both sounding boundaries from the attachment points. When fretted, the string speaks from the fret wire to the saddle.',
        listen:
          'Hear a rise and return. Try it on string 2 at frets 0, 3 and 0 while watching the free length change.',
      },
      {
        ref: 'p49.5',
        name: 'Cut the length in half',
        task: 'Measure the open speaking length and the distance from fret 12 to the saddle. Draw both to scale. Predict the higher pitch, then compare the open string and the fretted note with a tuner.',
        check:
          'About half the vibrating length gives roughly twice the frequency. You can sing the octave between the two notes.',
        listen: 'Compare the first and last notes. They are the low E and the E an octave above it.',
      },
      {
        ref: 'p52.12',
        name: 'Predict two octaves',
        task: 'Start at 110 Hz on the open fifth string. Double the frequency once and then again on paper. Find the higher As on string 3 at fret 2 and string 1 at fret 5. Check the tuner only after writing your predictions.',
        check:
          'You calculated 220 Hz and 440 Hz. Record the measured values separately, along with the string and fret for each.',
        listen:
          'The first pitch here is A at 220 Hz. The next notes move by semitones, much smaller steps than an octave.',
      },
      {
        ref: 'p49.11',
        name: 'Move the plucking point',
        task: 'Record the same open note close to the bridge and again over the end of the fingerboard. Make a second pair. Keep the plucking angle and force as similar as possible. Listen without watching your hand.',
        check:
          'Describe one difference in tone colour and one other factor that could have changed, such as pick depth.',
        listen: 'Use the first sustained D as a pitch reference. Repeat that pitch from two picking positions.',
      },
      {
        ref: 'p50.7',
        name: 'Follow vibration into the air',
        task: 'On an acoustic guitar or a sketch, label the top, back and sides. Draw a path from string to saddle, bridge, soundboard and surrounding air. Compare what you hear close to the strings with the sound a short distance away.',
        check:
          'Identify the bridge as the link to the top. Explain how two instruments with similar string lengths can colour the same pitch differently.',
        listen:
          'Listen across the register. Choose one low and one high note for your test on a real instrument.',
      },
      {
        ref: 'p49.20',
        name: 'Make the test repeatable',
        task: 'Choose positions A and B for the picking hand. Fix the phone, distance, note and recording level. Predict the difference. Record A then B, followed by B then A. Have someone play back the four files in a hidden order.',
        check:
          'Report one variable, your prediction, four files and a conclusion another player can test. Keep any result that contradicts your guess.',
        listen:
          'Learn the short five-note pattern by ear. Use it unchanged if you repeat the experiment with a phrase.',
      },
    ],
  },
  'rehearse-set': {
    title: 'Get past a sticking point',
    category: 'Foundations',
    about: 'Find the first slip and practise a passage from three different starting points.',
    who: 'Choose a four- or eight-bar passage you can start easily but often lose halfway through. Have three small cards and a recorder ready.',
    aim: 'Keep a repeatable week of practice and a way to test what you remember after time away.',
    steps: [
      {
        ref: 'p56.4',
        name: 'Find the earliest slip',
        task: 'Record the whole passage once. Listen back slowly and mark the first change of timing, even if a wrong note later on attracts more attention. Write down what you did just before it.',
        check:
          'Name the bar, beat and action. On a slower pass you can separate the first shift from the eventual stop.',
        listen:
          'Tap the two groups of three rising notes. Notice how each longer note can affect the next start.',
      },
      {
        ref: 'p51.14',
        name: 'Shift as a unit',
        task: 'Find the position change immediately before your mark. Release the previous grip and move the hand as a unit instead of reaching with one finger. Use a comfortable distance and stop at any discomfort.',
        check:
          'Show the departure and arrival frets. Three easy passes leave the old position behind without holding a stretch.',
        listen: 'Hear the gap after A. Practise moving during it and arriving in time for the next note.',
      },
      {
        ref: 'p57.9',
        name: 'Loop across a bar line',
        task: 'Treat the clip as the end of bar 2 and the start of bar 3. Play G B A / F A C as short, short, long in each group. Loop just the last A and the next F. Choose an equivalent join in your own piece.',
        check:
          'Your loop includes a note on each side of the join. When you restore the rest of the bar, the space between those notes stays the same.',
        listen: 'Tap a new downbeat on F, halfway through the example.',
      },
      {
        ref: 'p55.7',
        name: 'Make three starting cards',
        task: 'Name three places inside the phrase, such as “low reply”, “long note” and “return”. Put one cue on each card. Shuffle, draw and say the first pitch and beat before you play from that point.',
        check: 'You can enter at all three places without playing a lead-in from the beginning.',
        listen: 'Try starting at the highest sound, then at the sound that follows it on the way down.',
      },
      {
        ref: 'p58.3',
        name: 'Measure a typical take',
        task: 'Make three recordings with the same count-in and tempo. Count clean transitions in each, sort the scores and circle the middle one. For 2, 5 and 3 clean joins the middle result is 3.',
        check:
          'Log the best score and the middle score. Base your next tempo on the middle one so a single lucky take does not set the pace.',
        listen:
          'Choose the turn after the long B as your test join. Listen for a pause creeping in before the next A.',
      },
      {
        ref: 'p55.17',
        name: 'Return after a break',
        task: 'Save a reference take. Seven days later draw the three cards before playing the file. Test each entrance, then compare with the recording. Write another check in your notebook for a month after the original take.',
        check:
          'For each card, log what you recalled immediately, where you needed a cue and what to try next. Keep both review dates.',
        listen: 'Hum the opening descent after one listen. Test the final rise later without replaying it.',
      },
    ],
  },
  'roots-set': {
    title: 'A history in six sounds',
    category: 'Rhythm & styles',
    about: 'Curate a small listening exhibition about the guitar and its changing role.',
    who: 'Explore instrument design and history through pictures and short studies. Use a notebook, headphones and a guitar if you have one. The clips are modern exercises.',
    aim: 'Make six labelled exhibits. Distinguish what a listener can hear from what takes a collection record, a place or a performer’s account to establish.',
    steps: [
      {
        ref: 'p53.3',
        name: 'Read a vihuela description',
        task: 'A course is a string or group of strings played as one. Read the museum account of the Renaissance vihuela. Sketch the outline, note the number of courses it describes and ask two questions about how a player might have used them.',
        check:
          'Your label separates the number of courses from the number of individual strings. Mark details missing from your source as unknown.',
        listen:
          'Listen for the repeated B flat. This modern study demonstrates an interval pattern, so keep the instrument attribution open.',
      },
      {
        ref: 'p53.9',
        name: 'Compare six and seven strings',
        task: 'Write two low-to-high rows. A common Russian seven-string tuning is D G B D G B D. Standard six-string tuning is E A D G B E. Circle the G, B and D that form a G major chord and note the seven-string bass.',
        check:
          'A reader can reconstruct both orders. Your caption separates string count, tuning and the way the notes are played in the example.',
        listen: 'The study leaves out the lowest D. Follow G B D G B D and listen for the octave pairs.',
      },
      {
        ref: 'p54.8',
        name: 'Leave the reply to a guitar',
        task: 'Read about the roots of the blues in African American music. Speak an original short line, repeat it with a different inflection and leave room for a guitar reply. Draw a timeline marked A, A and B and record it.',
        check:
          'You can locate both calls and the reply. Credit the history source and label your own recording as an exercise.',
        listen:
          'The short phrase leaves the last beat empty. Try putting a spoken response there before making your longer version.',
      },
      {
        ref: 'p53.17',
        name: 'Sketch two pickup layouts',
        task: 'Draw a neck and bridge pickup, then add a middle one to a second sketch. Keep one pitch, rhythm and fingering while recording two selector settings. With no selector, compare two plucking points and label that change precisely.',
        check:
          'Your caption identifies the variable. A change of tone alone cannot identify an instrument model.',
        listen:
          'Compare the two consecutive Bs. Try string 3 at fret 4 and open string 2 to hear the same pitch in two places.',
      },
      {
        ref: 'p54.15',
        name: 'Hear the spaces in Kingston',
        task: 'Read about reggae in Jamaica. Count “one and two and three and four and”. Play short G, B, D and B notes only on the “ands”. Mark where a bass part could answer or sustain.',
        check:
          'Write a caption naming Kingston, reggae and the offbeat guitar. With the screen hidden, locate each entry between beats.',
        listen: 'The first slot is silent. Tap on the beats while every guitar attack falls between taps.',
      },
      {
        ref: 'p54.21',
        name: 'Test a genre guess',
        task: 'For exhibit six, play one idea over footsteps and then over a regular electronic pulse, or draw both settings on paper. Hide the six captions and ask someone to group the examples. Compare their reason for each group with yours.',
        check:
          'Each exhibit has a short sound and a traceable source. For an ambiguous case give two possible settings and one clue that could distinguish them.',
        listen:
          'Listen to the short pause inside this phrase. Imagine how a different underlying pulse might change its role.',
      },
    ],
  },
  'pick-set': {
    title: 'Crossing strings with a pick',
    category: 'Lead & technique',
    about: 'Map the direction of a pick stroke and compare two ways across the same strings.',
    who: 'You can pick a steady line on one string but sometimes catch its neighbour. Use a pick, a steady pulse and a recorder.',
    aim: 'Make two versions of a short study at the same speed. Keep an arrow chart for the one that gives you cleaner changes.',
    steps: [
      {
        ref: 'p59.2',
        name: 'Expose a little tip',
        task: 'Rest the pick on the side of a bent index finger and hold it lightly with the thumb. Leave a small tip showing. Alternate eight strokes on one open string. Repeat with the tip travelling slightly deeper past the string.',
        check:
          'Count eight clear attacks in each take. Choose the depth where the return stroke feels easy and makes less scraping noise.',
        listen:
          'Use the four short Bs and the long B to hear the difference between the start and the body of a note.',
      },
      {
        ref: 'p68.10',
        name: 'Prepare the next string',
        task: 'Play D on string 2 at fret 3, then F on string 1 at fret 1. Silently prepare the finger for F before changing strings. Move the preparation later in small steps until you find the latest reliable moment.',
        check:
          'F speaks on the first stroke. D lasts to the planned crossing point without being cut short by the other finger.',
        listen: 'Follow the climb and return. Try to sing it with no break at the top.',
      },
      {
        ref: 'p59.9',
        name: 'Draw the route',
        task: 'Draw strings 3 and 2. Start between them. Pick open G with an upstroke, open B with a downstroke. Repeat twice, then use A and C at frets 2 and 1 for two pairs. Reverse the string order on a second pass.',
        check:
          'Your arrows have a start and an end. You can show the difference between reversing the stroke and carrying the pick to another string.',
        listen: 'The pitches change halfway through while the pattern of crossings stays the same.',
      },
      {
        ref: 'p60.6',
        name: 'Cross after three notes',
        task: 'Play frets 0, 2, 3 on string 5 and the same frets on string 4. First alternate down and up throughout. Then try down, up, down / down, up, down, letting one downward motion cross the boundary.',
        check:
          'You hear six separate notes in both takes. Point to the fourth note and identify which direction changed.',
        listen:
          'Use the first six notes of the run. Say the stroke directions over them before trying either version.',
      },
      {
        ref: 'p62.10',
        name: 'Hear a muted hit',
        task: 'Count eight slots. Play E, E, G, a muted hit, E, E, A, rest. Lightly touch the strings for the hit. Replace only that hit with silence on the next pass. Keep the fifth slot fixed.',
        check:
          'With the click muted you can tell the dry contact from the gap. Both second groups begin on beat three.',
        listen:
          'In this model the muted hits come inside the groups. Compare their short noise with the empty space after G and A.',
      },
      {
        ref: 'p60.18',
        name: 'Test two stroke maps',
        task: 'Play A C E G G E C A using string 5 frets 0 and 3, string 4 fret 2 and open string 3, then return. Compare strict alternation with up, down, down, down, up, up, up, down. Record A then B, then B then A at one tempo.',
        check:
          'Count clean crossings in all four takes. Keep the map that balances clear gaps, quiet neighbours and easy movement in both hands.',
        listen:
          'The pair of Gs is the turn. Follow the two string crossings on the way up and the return to the low A.',
      },
    ],
  },
  'independent-set': {
    title: 'Bass, fingers and percussion',
    category: 'Lead & technique',
    about: 'Play bass with the pick, answer with a free finger and add a quiet rhythmic layer.',
    who: 'You can hold a pick and play steady quarter notes. Practise the entire percussion part on your knee or a soft pad.',
    aim: 'Arrange three independent parts. Take out any one and keep the other two on time through the last rest.',
    steps: [
      {
        ref: 'p61.1',
        name: 'Free the middle finger',
        task: 'Keep the pick between thumb and index. Pick open string 5 on the beat and answer with the middle finger on open string 2 on the “and”. Alternate these jobs over four beats.',
        check:
          'Your middle finger returns in time for the next B. The pick still rests comfortably in the same grip after the bar.',
        listen:
          'The example separates low A and high B into full beats. Learn that sound, then halve the spacing.',
      },
      {
        ref: 'p61.11',
        name: 'Line up two starts',
        task: 'Pick a bass A and pluck a high B with the middle finger together. On the next beat, delay B by one eighth. Bring them together again on the following beat. Keep the counting hand or foot steady.',
        check: 'You hear a shared start, two distinct starts and another shared start at one pulse.',
        listen:
          'Hear the upper line move from B to C. Add a bass and try the same timing exercise under each note.',
      },
      {
        ref: 'p68.16',
        name: 'Let the bass outlast the tune',
        task: 'Start a long open A. Above it play two short notes, E and F on string 1. Stop the melody with a fingertip and leave the bass ringing. Try frets 5 and 6 on string 2 for the same pair.',
        check:
          'The top line finishes first in both fingerings. Count the beat where you finally release the low A.',
        listen: 'The example gives you a top line to borrow. Hum its first two notes over your sustained bass.',
      },
      {
        ref: 'p65.1',
        name: 'Take the guitar out',
        task: 'Tap beats two and four gently on one knee. Mark all four beats with the other hand. Repeat for two bars, swap roles and then drop one hand for a bar.',
        check:
          'Eight beats contain four moments when the hands meet. Either hand can stop while the other keeps its own pattern.',
        listen:
          'Follow the contrast between the short and longer contacts. Tap the backbeat once you can hear the pulse.',
      },
      {
        ref: 'p65.9',
        name: 'Answer in the second half',
        task: 'Write two melody notes on beats three and four. Sing them over a light tapping pattern. Record the taps alone and play the melody with them. Leave beats one and two clear for a bass entrance.',
        check:
          'Both top notes arrive in the second half without crowding the bass. You can sing their count before playing.',
        listen:
          'Listen for a high sound between lower hits. Choose two of those high notes for your own reply.',
      },
      {
        ref: 'p65.20',
        name: 'Finish together',
        task: 'Invent a two-bar answer to this ending. Record bass and upper line on one pass and soft percussion on another. Mark the same cut-off in both and leave the last beat of the second bar empty.',
        check:
          'After the joint release you hear one full beat of silence. Mute the taps and check that the bass still defines the pulse.',
        listen: 'Tap through the opening gap. Decide which two sounds you want to answer in your take.',
      },
    ],
  },
  'color-set': {
    title: 'Six ways to shape a note',
    category: 'Lead & technique',
    about: 'Build a listening guide to harmonics, slides, taps and changes of pitch.',
    who: 'You can play single notes cleanly. For slide and vibrato-arm exercises, the audio examples let you work by ear without special hardware.',
    aim: 'Collect five sound tests and an original reply. Reach the same melodic peak in two different ways.',
    steps: [
      {
        ref: 'p63.1',
        name: 'Find the octave chime',
        task: 'Play the open fifth string. Touch the string lightly directly above fret 12, pluck it and immediately lift the touching finger. Compare the chime with the note fretted normally at 12.',
        check:
          'The open A is an octave lower. The harmonic and fretted A share the upper pitch. Describe the start and decay of each.',
        listen: 'Hear low A and then its octave. Listen for how long the upper sound remains clear.',
      },
      {
        ref: 'p63.11',
        name: 'Move the midpoint',
        task: 'Fret a note at 3. Find the midpoint of the remaining string by counting twelve frets above it. If reachable, touch that point with the picking index and pluck with another finger while the fretted note stays down.',
        check:
          'The new node is near fret 15. Explain why the old open-string midpoint at fret 12 no longer divides the sounding length in half.',
        listen:
          'The example starts at fret 2 and uses fret 14 for the octave. Transfer that distance one fret higher.',
      },
      {
        ref: 'p64.5',
        name: 'Join two pitches',
        task: 'Sing C to D in one breath. Play string 2 at fret 1 and slide the finger to fret 3 without a second stroke. Compare with a version that picks both notes. A slide tube is optional.',
        check:
          'Both versions end on the same D. In one you can hear the continuous journey, in the other a fresh attack marks the arrival.',
        listen: 'Listen for the slide and held D. The D after the rest has a separate start.',
      },
      {
        ref: 'p66.5',
        name: 'Leave a note under the tap',
        task: 'Hold string 3 at fret 5 for C. Tap fret 12 with a fingertip of the other hand for high G, then release it with a small sideways motion. Let the lower C sound without picking again.',
        check: 'You hear the return to C clearly. No open G slips in between the two pitches.',
        listen:
          'The second pair starts later in the beat. Listen for the same lower destination after both taps.',
      },
      {
        ref: 'p67.13',
        name: 'Trace a pitch dip',
        task: 'Listen to a note bent down and brought back by a vibrato arm. Hum the curve and draw its lowest point. Compare with separate plucks of the starting pitch. You can complete this test entirely by ear.',
        check:
          'Mark the return to the original pitch on both drawings. Distinguish the moving pitch from the sound of a new attack.',
        listen: 'Count three plucks. During the middle one E dips a semitone and returns before the last E.',
      },
      {
        ref: 'p67.18',
        name: 'Reach one peak twice',
        task: 'Make a card for each of the five tests. Record a sixth example answering the four short Es. Approach the same high G on the same beat twice, once with a slide and once with a hammer-on. Shuffle the examples.',
        check:
          'Name at least four by a specific audible clue. On the two replies you can tap the target beat without moving it.',
        listen: 'Count four short Es before the longer moving pitch. Let the return to E cue your answer.',
      },
    ],
  },
  'dance-set': {
    title: 'Inside the dance pulse',
    category: 'Rhythm & styles',
    about: 'Keep a steady step while moving guitar accents between the beats.',
    who: 'You can count evenly but find it hard to leave the strong beat empty. Begin with claps and one familiar chord.',
    aim: 'Keep three short rhythm studies, one for each tradition. Mark the pulse, the guitar entrance and the gaps that carry the movement.',
    steps: [
      {
        ref: 'p69.2',
        name: 'Step through tangos',
        task: 'Take four steady steps for this flamenco tangos exercise. Leave the first beat empty. Say A A on “two and”, C B on “three and” and a longer A on four. Accentuate the first and last A. Then speak only the accents.',
        check:
          'A listener can count the two accents from your steps. After two rounds you return to beat one at the original speed.',
        listen: 'Nod through the initial rest. Hear the first attack on two and the longer last one on four.',
      },
      {
        ref: 'p69.11',
        name: 'Walk a twelve-count cycle',
        task: 'Lay out cards 1 to 12 in a circle. Group them as 3 + 3 + 2 + 2 + 2. Accent the last card of every group. Start once at 1 and once at 7, keeping the numbers and accents in place.',
        check:
          'Each circuit takes twelve steps. Both starts visit accents 3, 6, 8, 10 and 12 in their cyclic order.',
        listen: 'Hear quiet Bs lead to stronger Cs. Count the two longer groups and three shorter ones.',
      },
      {
        ref: 'p70.3',
        name: 'Put a chord between steps',
        task: 'Sing two even bass pulses. Clap exactly halfway between them. Replace the clap with a short upper chord, for example the three thin strings of Am. Record this small bossa nova study and keep the bass even.',
        check:
          'The upper sound falls halfway between the bass attacks. Waiting for it does not shorten the bar.',
        listen: 'The clip gives just the low A and E. Use the space between them for your own answer.',
      },
      {
        ref: 'p70.9',
        name: 'Let the chord arrive first',
        task: 'Loop two bars of two beats each. In the first, play low C then G. In the second, play A then E. Move the upper change from C to Am to the final “and” before the bar line. Keep the A bass on the new downbeat.',
        check:
          'You hear the harmony change above the old bass. With the bass muted, the upper change still lands on that same offbeat.',
        listen: 'Use the four low notes as a clock. Sing the new chord just before the third attack.',
      },
      {
        ref: 'p71.7',
        name: 'Trim the ska offbeats',
        task: 'Keep four steady steps. Play only on the “and” after each number. Stop each chord quickly with a light touch. Slow down the last two responses to check the gaps. Record a short ska version.',
        check: 'All four replies leave space. You can say the next beat without striking the strings on it.',
        listen: 'Count the four brief attacks. Each is followed by a gap before the next one.',
      },
      {
        ref: 'p71.12',
        name: 'Hear beat three in one drop',
        task: 'Play D on string 2 at fret 3 on every “and”. Say “boom” on beat three and keep the hand moving. Compare this reggae study with your ska take. File a Jamaican rhythm example beside your flamenco and bossa nova recordings.',
        check:
          'Each of the three cards names the pulse, characteristic entrance and a rest. Separate the drum cue on three from the guitar answers around it.',
        listen: 'Listen for the low hit on three. The guitar waits until the following “and”.',
      },
    ],
  },
  'space-set': {
    title: 'Layer a guitar part',
    category: 'Recording & stage',
    about: 'Build a small piece out of three notes, a second take and the space around them.',
    who: 'You have a short idea and want to try effects or looping. Use a multitrack editor and the sound comparisons if you have no pedals.',
    aim: 'Make a clear and a dense mix with a shared ending. Explain which differences come from playing twice and which come from processing one take.',
    steps: [
      {
        ref: 'p72.1',
        name: 'Begin with your voice',
        task: 'Hum three notes into a recorder. Find them on two neighbouring strings and copy the rhythm. After every second repeat, leave a measured gap long enough for a reply. Save the guitar alone.',
        check:
          'Play the voice memo and the unaccompanied guitar back to back. You can recognise both pitch and rhythm and count the gap.',
        listen: 'The example climbs G, A, B, then leaves a beat. Tap the entrance that could follow.',
      },
      {
        ref: 'p72.13',
        name: 'Play it a second time',
        task: 'Record the motif again to the same count-in. Compare two performances layered together with one performance plus an exact, time-aligned copy. Match listening levels, using the same pan position and no effects.',
        check:
          'Mark small disagreements at starts and endings in the two performances. The exact copy has no independent timing differences.',
        listen:
          'Learn the short rise and fall. The comparison clips use delayed copies, a useful contrast with two actual performances.',
      },
      {
        ref: 'p73.3',
        name: 'Measure the room tail',
        task: 'Record one pluck with a full empty bar after it. Apply two different reverb decay settings to that same take. Count the last beat at which the tail is still audible at a steady listening level.',
        check:
          'Mark the stopped string and the end of the audible tail separately. The dry recording stays the same in both trials.',
        listen:
          'Notice where the second note stops. Listen into the space after it on both processed versions.',
      },
      {
        ref: 'p73.13',
        name: 'Swap the effects',
        task: 'Use one recorded phrase with drive followed by reverb, then reverb followed by drive. Match the output levels before comparing. Write each chain in the order the signal travels.',
        check:
          'Choose one order for the verse and point to a particular gap that tells you why it works there.',
        listen: 'The space after D is useful. Does the tail stay separate from the following attack?',
      },
      {
        ref: 'p74.4',
        name: 'Give the second part a slot',
        task: 'Play a short answer in the gaps of the first line. Make four passes of one loop. Start with the main part, add the answer, add one sustained layer and remove the answer. Change only one layer on each return.',
        check:
          'Mute either main part. The other still has a rhythm you can follow. Count across the first loop boundary to rule out an extra beat.',
        listen: 'The two short notes leave large openings. Hum a reply that ends before each new attack.',
      },
      {
        ref: 'p74.20',
        name: 'Let the layers recede',
        task: 'Design an ending that removes one part at a time. Save a full version and a version with one layer muted. Check both on a single speaker at the same level. Leave time for the final reverb to fade before the file ends.',
        check:
          'Point out your original three notes in both versions. The last tail finishes naturally with a little silence left over.',
        listen: 'The line descends into a rest. Count the rest as part of the ending.',
      },
    ],
  },
  'odd-set': {
    title: 'Riffs across the bar line',
    category: 'Rhythm & styles',
    about: 'Combine groups of five and seven with a pulse that stays put.',
    who: 'You can keep steady eighths and mute all six strings. Start on one note in standard tuning. The low-register examples can be played higher.',
    aim: 'Map guitar and kick together and record a moving accent pattern. Come back in after two silent bars without losing the beat.',
    steps: [
      {
        ref: 'p75.3',
        name: 'Give seven three shapes',
        task: 'Line up seven eighth notes. Group them as 2 + 2 + 3, 2 + 3 + 2 and 3 + 2 + 2. Play one pitch throughout and stress the first note of each group. Record each version at the same tempo.',
        check:
          'All three last equally long. Mark the start of each group of three at slot 5, 3 or 1 respectively.',
        listen:
          'Hear the accents on G, B and D in the first model. Tap its groups, then compare the other grouping.',
      },
      {
        ref: 'p75.8',
        name: 'Find the next meeting point',
        task: 'Draw three bars of 4/4 with eight eighth-note slots per bar. Repeat a three-note cell continuously over the bar lines. Circle every bar start and underline every cell start.',
        check:
          'You mark 24 eighths before both patterns restart together. That is three bars and eight cells, with the next shared start at slot 25.',
        listen:
          'The three pitches begin again inside the bar. Continue the cell across the end of the example.',
      },
      {
        ref: 'p76.8',
        name: 'Map the kick',
        task: 'Number eight equal slots. Tap a kick on 1 and 5. Pick a low note on 1, 2, 4 and 5. Circle the shared hits, then add a guitar note in slot 6. Try it with two recorded tracks.',
        check:
          'The shared slots are still 1 and 5. You can identify the new guitar attack without a kick under it.',
        listen:
          'The guitar example skips slots 3 and 7. Mark its attacks before listening to the kick comparisons.',
      },
      {
        ref: 'p76.12',
        name: 'Come back from silence',
        task: 'Play two groups of a riff in 4/4. Stop every string at the end of the second group. Keep your foot moving in eighths through two complete bars of silence and return on the next one. Repeat with the click muted in the gap.',
        check:
          'There is no stray low string in the rest. The new attack lines up with the marked return after sixteen silent eighths.',
        listen:
          'Listen to the gap after the last low F. Practise extending that silence without slowing the count.',
      },
      {
        ref: 'p77.9',
        name: 'Fit fives against four',
        task: 'Draw four rows of sixteen sixteenth notes. Mark slot 1 and every fifth slot after it. Continue into a fifth row. Use a low note to play only the marks while tapping four even beats per row.',
        check:
          'The pattern needs 80 sixteenths to reset. Five bars contain sixteen groups of five. Four bars leave the two starts out of line.',
        listen:
          'Listen for the equal space between the moving attacks. Count small subdivisions through the longer gaps.',
      },
      {
        ref: 'p77.20',
        name: 'Build a moving riff',
        task: 'Write a short riff that lets one accent cycle cross the bar line. Combine it with a seven-note grouping or a five-slot pulse and plan a shared stop. Record a spoken count and guitar separately. Mute the voice on playback.',
        check:
          'Both passes have the same length, last accent and cut-off. Point to the first group spanning a bar line and explain where it finishes.',
        listen:
          'Tap the attacks and the rests separately. Use one break as an ending cue for your own pattern.',
      },
    ],
  },
  'cinema-set': {
    title: 'Score a short film',
    category: 'Writing & harmony',
    about:
      'Try two readings of the same silent scene, one that guides the viewer and one that leaves a question open.',
    who: 'You can record a short motif. Use the silent film Signal at the Pier and its example parts, plus an editor with a timeline for your own version.',
    aim: 'Make two 24-second cues, export layers from the same start and keep a cue sheet with frame numbers.',
    steps: [
      {
        ref: 'p78.2',
        name: 'Count in frames',
        task: 'Draw a ruler with 24 divisions per second. Label the first frame zero. Find two and a half seconds from the start and write it as whole seconds plus frames.',
        check:
          'The address is 2 seconds and 12 frames, or 60 frames from zero. Frame 24 begins the next second.',
        listen: 'Tap the attacks and imagine placing one exactly on your marked frame. Which lasts longest?',
      },
      {
        ref: 'p78.3',
        name: 'Spot the scene',
        task: 'Watch once in silence. Choose three visual changes and note their frame numbers. Decide which moment should have no musical hint. For each choice write what you expect the viewer to notice.',
        check:
          'A second viewer can stop the picture at your three events using the sheet alone. Keep the undecorated moment on the list.',
        listen:
          'Try placing the strongest note near an action, then near the reaction to it. The two accent versions give you a starting point.',
      },
      {
        ref: 'p78.6',
        name: 'Give an object a motif',
        task: 'Choose an object such as the lamp. Sing a three-note signature and record it. Change only the final pitch for its second appearance. Place both versions on the scene timeline.',
        check:
          'The opening remains recognisable. Underline the shared notes and circle the pitch that changes the meaning on its return.',
        listen:
          'The first two pitches are a semitone apart. Notice how the longer third pitch changes direction.',
      },
      {
        ref: 'p78.9',
        name: 'Leave space for a line',
        task: 'Remove a guitar answer in the middle of the cue. Mark both ends of the gap. Watch the same section with the continuous version and then the sparse one. Mute the lead and follow the lower part alone.',
        check:
          'The sheet gives exact in and out frames for the rest. You can tell whether the lower part carries the intended pulse on its own.',
        listen: 'Choose one of the four evenly spaced notes to leave out. Tap where it would have been.',
      },
      {
        ref: 'p78.14',
        name: 'Move a cue by eight frames',
        task: 'Choose an entrance followed by a rest longer than eight frames. Move the entrance eight frames later and shorten that internal rest by eight. Keep the file boundaries fixed. For example, move frame 288 to 296.',
        check:
          'The change is one third of a second at 24 fps. Every event after the shortened gap keeps its original address.',
        listen:
          'Compare the spacing of the first attacks with their echoes. Mark the direct sound as the sync point.',
      },
      {
        ref: 'p78.18',
        name: 'Deliver two versions',
        task: 'Compare the bed, theme and mix with the picture. In your editor make one version that follows the boat and another that leaves its entrance open. Export both and their component tracks from frame zero. Replace one mix with the other without moving it.',
        check:
          'Each file spans 576 frames, from 0 through 575. Both versions stay in sync and the last note dies away before the cut.',
        listen:
          'At 80 BPM the first beat lasts 18 frames. The first A follows that beat of silence as the boat appears.',
      },
    ],
  },
  'chain-set': {
    title: 'From pickup to speaker',
    category: 'Sound & gear',
    about: 'Follow a guitar signal one block at a time and compare two amplifier sounds.',
    who: 'Start here if you are choosing electric gear. Use labelled panel photos and the modelled examples at a comfortable level. All the comparisons can be done without physical equipment.',
    aim: 'Keep two repeatable sound cards, each tracing the path from the pickup to the listener and using the same test phrase.',
    steps: [
      {
        ref: 'p79.3',
        name: 'Read the selector',
        task: 'On a picture, mark the pickup near the neck, the one near the bridge and the selector. Check the switching chart for the exact guitar. Give each position a row listing the active pickups and any documented coil options.',
        check:
          'The rows cover all positions. If two layouts look alike, you can point to the model documentation that resolves the difference.',
        listen:
          'Hear the same short rise through two frequency limits. Describe the brighter edge without assigning it to a particular guitar.',
      },
      {
        ref: 'p79.5',
        name: 'Separate string and hum',
        task: 'Draw two coils in a simplified humbucker. Show string contributions adding and a common interference component entering with opposite signs at the output. Compare the two modelled residual levels in the gap.',
        check:
          'Use separate arrows for string and interference. Explain why noise introduced later in the signal path can still be present.',
        listen:
          'Listen past B and E. Compare the remaining sound in the second half of the two processed clips.',
      },
      {
        ref: 'p80.6',
        name: 'Locate the gain stage',
        task: 'Draw a preamp that shapes and raises the input signal, then an output stage driving the speaker. Compare the example at two amounts of gain before limiting. Mark the first attack whose shape changes noticeably.',
        check:
          'Each stage has a role on the drawing. Give a playback position and a setting for the contrast you hear.',
        listen: 'The three As grow in emphasis. Which pair becomes harder to tell apart with more gain?',
      },
      {
        ref: 'p81.9',
        name: 'Save a controlled test',
        task: 'Use the lower-gain model as the reference. Change only the gain before limiting. Match the listening level afterwards. Replay in reverse order without changing the start point and describe the decay as well as the attack.',
        check:
          'A listener can repeat the comparison from your notes and identify one difference in either order.',
        listen: 'Follow the turn on G and the return down to B. Compare the edges of the first two notes.',
      },
      {
        ref: 'p82.13',
        name: 'Draw the speaker axis',
        task: 'Draw a speaker from above with a line perpendicular to the grille through its centre. Mark three positions on an arc centred on the speaker. Keep the radius fixed. Then draw the microphone rotating at just one of those positions.',
        check:
          'The angle changes with constant distance along the arc. You can distinguish moving the capsule from turning it in place.',
        listen:
          'Listen to the 65° and 35° models on the same rising line. Compare the upper overtones near the end.',
      },
      {
        ref: 'p82.20',
        name: 'Write two listening cards',
        task: 'Choose a system for quiet backing and one for a clear lead answer. List the pickup, amp, speaker or model, room and listening position for each. Choose one short test phrase and note all shared settings before listing the changes.',
        check:
          'Someone can follow both cards and repeat the test from the external controls alone. You can say which setting helps the reply come through.',
        listen:
          'Use the same low opening and high point to judge both examples. Listen for what changes when the rear contribution is reduced.',
      },
    ],
  },
  'microphone-set': {
    title: 'Mic a guitar cabinet',
    category: 'Sound & gear',
    about: 'Compare microphone positions and save two impulse responses for your own editor.',
    who: 'Try this with a guitar cabinet or entirely on a computer. A microphone is optional. To load the supplied impulse responses, use a convolution plug-in in an editor.',
    aim: 'Map the capsule position and prepare two repeatable versions of the same guitar track. Keep the settings for both.',
    steps: [
      {
        ref: 'p83.5',
        name: 'Draw three pickup patterns',
        task: 'Sketch an ideal omnidirectional circle, forward cardioid and figure of eight. Place a speaker in front and a second source to the side or rear. Check the working face of a real microphone in its manual.',
        check:
          'The ideal omni has no preferred null. The cardioid is least sensitive from behind and the figure of eight at its sides. Mark these directions on the drawings.',
        listen: 'Compare the directional models at the same level. Which part of the sound recedes?',
      },
      {
        ref: 'p83.8',
        name: 'Move from centre to edge',
        task: 'Draw the grille and speaker. Keep the microphone facing straight in and slide it from the centre toward the rim without changing its distance from the grille. Mark two capsule positions and compare one phrase at both.',
        check:
          'Your drawing gives both sideways offset and distance. Name one difference in the upper overtones on the same note.',
        listen:
          'Use the bright and dark filter examples to practise describing colour. Actual cabinet positions need their own test.',
      },
      {
        ref: 'p83.15',
        name: 'Tell polarity from delay',
        task: 'Draw a short waveform and two copies. Flip one vertically with its first sample still in place. Move the other a little to the right. Solo the channels before comparing the original added to and subtracted from a delayed copy.',
        check:
          'Only the horizontal move changes the time of arrival. The polarity flip changes the signs of the samples while preserving the first attack time.',
        listen:
          'Listen to D, E and D first. Compare what survives when the delayed channel is subtracted or added.',
      },
      {
        ref: 'p86.2',
        name: 'Move one impulse',
        task: 'Draw four cells. Convolve a unit impulse with the response [0.5, −0.25] by writing those two values starting at the impulse. Fill empty cells with zeros. Repeat with the impulse one cell later.',
        check:
          'Your first row is [0.5, −0.25, 0, 0]. The second is [0, 0.5, −0.25, 0]. Every nonzero sample moved together.',
        listen:
          'The audio comparisons use longer responses. Listen for the effect of keeping a shorter or longer window.',
      },
      {
        ref: 'p86.18',
        name: 'Save a filter pair',
        task: 'Play the same test bar with the 700 Hz and 4,300 Hz models. Match the listening levels. Download both impulse responses and load each into the same convolution slot in turn, with its own filename.',
        check:
          'Keep the two files and the unchanged guitar source. Identify how the opening E and the following G differ at the two settings.',
        listen:
          'Compare the first pluck and the small noise at the repeated E. Focus on a single moment each time.',
      },
      {
        ref: 'p87.10',
        name: 'Separate cabinet and room',
        task: 'Build a path from amp model to one cabinet response to room ambience. Switch between your two filters one at a time, keeping the other blocks fixed. Save a version with the room bypassed.',
        check:
          'Each card lists just one active cabinet. You can compare early colour against the later room tail using the dry-room pass.',
        listen:
          'The examples apply a response once and twice. Use that contrast to spot an unintended second cabinet.',
      },
    ],
  },
  'switch-set': {
    title: 'Switch sounds on stage',
    category: 'Recording & stage',
    about: 'Lay out a compact pedalboard and rehearse a sound change inside a rest.',
    who: 'You know what the effects do but keep looking at your feet. Work with paper cut-outs, photographs, manuals and the listening examples.',
    aim: 'Prepare a routing sketch, a footswitch map and a short note for the sound engineer. Keep a one-sound fallback.',
    steps: [
      {
        ref: 'p85.3',
        name: 'Lay out the board at full size',
        task: 'Draw each pedal at actual size on paper. Mark its switches and leave space for plugs, patch leads and power connectors. Arrange the cut-outs on the floor. Try reaching the most important switch in the shoes you play in.',
        check:
          'The drawing covers the plugs as well as the cases. You can reach one target without covering its neighbour.',
        listen: 'Use the repeated figure as a timing cue. Move your foot during the same part of each loop.',
      },
      {
        ref: 'p85.9',
        name: 'Read the power labels',
        task: 'Make a paper inventory from the manuals. Copy voltage, AC or DC, polarity where applicable, current requirement and connector type. Keep everything disconnected for this exercise. Mark missing information as unknown.',
        check:
          'Each row has a manual reference for the exact model. Matching plug shapes alone do not establish compatibility.',
        listen:
          'Compare the two added hum frequencies. Treat the sound as a listening exercise, never as evidence that a supply fits.',
      },
      {
        ref: 'p84.4',
        name: 'Choose the destination',
        task: 'Draw two possible signal routes, one to a venue line input and one to a documented compatible input on your combo. Label the output mode and where the physical or modelled cabinet enters each route. Leave uncertain connections on paper.',
        check:
          'Someone can follow both routes and identify which cabinet processing is active. All uncertain inputs have a note to check the manual.',
        listen: 'Compare the two colour models. Use the same phrase to check each route at rehearsal.',
      },
      {
        ref: 'p84.9',
        name: 'Put an echo between notes',
        task: 'At 100 BPM draw four sixteenths per beat. Mark a pluck at the first slot and its first echo three slots later. Convert the interval into milliseconds or select a dotted eighth on a tempo-synced delay.',
        check:
          'A quarter is 600 ms, so three sixteenths take 450 ms. Mark the attack and the first echo separately.',
        listen:
          'The comparison uses 96 BPM. Hear the longer dotted eighth against a straight eighth, then recalculate for 100.',
      },
      {
        ref: 'p84.12',
        name: 'Label two switches',
        task: 'Write two states, verse and solo. List the blocks that change and those that stay on. Mark a rest for each press. Rehearse the route on your paper board while counting and simplify any unnecessary steps.',
        check:
          'Every switch fits a gap. One clear movement brings you back to the verse sound and you can say what stays unchanged.',
        listen:
          'Hear the same notes with two amounts of driven signal. Choose the one that suits the verse before planning the switch.',
      },
      {
        ref: 'p98.19',
        name: 'Give the engineer a cue sheet',
        task: 'Describe both sounds, who changes them and the precise point of return after the solo. Record one run with the transition and a second with one sound throughout. Compare at a fixed playback level.',
        check:
          'Both runs start and finish together without an accidental level jump. The note separates your switch cue from the engineer’s level check.',
        listen: 'Use the rise to F and return to E as a short test. Do the notes stay clear across the change?',
      },
    ],
  },
  'take-set': {
    title: 'Your first session take',
    category: 'Recording & stage',
    about: 'Read a brief, fit a guitar to a backing track and hand over an edit that lines up.',
    who: 'You can record and import audio in a multitrack editor. Use your own playing and the four supplied Rain Band practice tracks.',
    aim: 'Deliver a clean guitar, a processed guitar and a reference mix from a shared zero. Keep the first version and document one edit in the middle.',
    steps: [
      {
        ref: 'p89.1',
        name: 'Write the brief',
        task: 'For eight bars in 4/4 at 96 BPM, describe a guitar part that answers the bass. Specify where it should enter, its tone, which bars may change, and the files you expect back. Read it to another player.',
        check:
          'The player can name the first entrance, intended sound and separate deliverables without asking you to play a demo.',
        listen: 'Listen for how the line returns to B and leaves a space. Put that kind of detail in a brief.',
      },
      {
        ref: 'p88.4',
        name: 'Test the strongest note',
        task: 'Find the hardest stroke in your part. Check the input meter on three takes, or inspect the peak of the supplied direct guitar file, DI. Keep a note of the peak and any clipping for each pass.',
        check:
          'The strongest notes leave headroom. You can explain why turning down the headphones changes what you hear but leaves the recorded peak alone.',
        listen:
          'Pay attention to the strongest attack. Compare its edge at the two clipping thresholds at low playback volume.',
      },
      {
        ref: 'p87.4',
        name: 'Monitor one route',
        task: 'Draw the route from guitar to interface and headphones. Add the second route through the recording software. Mark where the dry track is captured. Listen through one route at a time and check the recording with effects off.',
        check:
          'You can locate the record point. If an attack doubles, show how the direct path and a delayed software path could both reach the headphones.',
        listen:
          'Use the gaps after the first two sounds to hear a doubled attack. Compare the two monitoring models.',
      },
      {
        ref: 'p89.18',
        name: 'Line up Rain Band',
        task: 'Import DI, AMP, BED and REF on separate tracks at time zero. Listen to BED and AMP together, then mute them and play REF alone. Leave the count-in and the space before the guitar in place.',
        check:
          'All four files last 25 seconds. Bar 1 starts at 2.5 seconds, the guitar enters at 3.125 and the shared downbeat of bar 2 is at 5 seconds.',
        listen: 'The opening rest is written into the part. Tap the first beat before A arrives.',
      },
      {
        ref: 'p89.19',
        name: 'Replace one bar',
        task: 'Save a project copy. Replace one middle bar without moving the material that follows. Solo the guitar to hear the edit in and out, then restore the backing. Zoom in on any extra attack and adjust the join.',
        check:
          'The first and last bars stay in their original places. Neither boundary produces a click or a doubled note when you listen both ways.',
        listen:
          'Hear the two shorter notes between the longer ones. Choose a join away from an attack you need to keep.',
      },
      {
        ref: 'p89.20',
        name: 'Check the handoff',
        task: 'Export the dry guitar, processed guitar and reference mix over identical boundaries. Use a common project name and version number with distinct part names. Import everything into a blank session. Write one sentence about the replacement.',
        check:
          'Each file drops into place at zero. A collaborator can identify the changed bar and compare it against the original without moving any track.',
        listen: 'Listen to how the last B ends. Check the final sound as closely as the edited middle.',
      },
    ],
  },
  'voices-set': {
    title: 'From duet to ensemble',
    category: 'Writing & harmony',
    about: 'Write two independent lines and pass a melody between players.',
    who: 'You read music and want to move from guitar parts to an ensemble score. Use the six example parts and any editor that opens MusicXML.',
    aim: 'Keep a two-voice sketch, a handover plan and individual parts with ranges, entries and rests checked against the full score.',
    steps: [
      {
        ref: 'p93.4',
        name: 'Follow two lines',
        task: 'Write four pitch pairs. Try low C D E F against high G F E D, then hold the lower C under the same top line. Draw arrows linking each voice to its next note. Place the lower line an octave below the upper one’s register.',
        check:
          'You can follow each direction independently. Mark where the gap narrows and where one line stays put.',
        listen: 'Trace E, F, F and G. Which two events could form a stationary point against a moving bass?',
      },
      {
        ref: 'p93.8',
        name: 'Fit two against one',
        task: 'Write four equal long bass notes, for example C, D, E and F. Sing two equal notes above each. Try E F / F G / G A / A G an octave above the bass register. Label the interval at each bass attack.',
        check:
          'The second note in each pair finishes before the next pair begins. After restoring the bass, the four stronger notes still coincide with it.',
        listen: 'Use E F G A as the four anchor pitches. Add one lighter note between each pair of anchors.',
      },
      {
        ref: 'p90.11',
        name: 'Find the closest approach',
        task: 'Play the outer lines moving toward each other. Repeat with one stationary voice. Keep the bars aligned and mark where the distance between the parts is smallest in each version.',
        check:
          'Give the bar and narrowest interval on both drawings. Describe whether it is easier to follow the lower voice when it moves or stays put.',
        listen: 'Sing a rising line under the falling G, F, E, D. Then hold one lower pitch instead.',
      },
      {
        ref: 'p91.2',
        name: 'Read sounding pitch',
        task: 'Choose flute and B flat clarinet. Write concert D4 as D4 for flute and E4 for clarinet. Compare with guitar notation, where the same sounding D4 is written D5. Switch a notation editor between written and concert pitch.',
        check:
          'Both wind instruments sound D4 in unison. The written pitches reflect each instrument’s transposition.',
        listen:
          'The first clip gives the sounding notes of open guitar strings 6 to 3. Compare the octave-up version to their written register.',
      },
      {
        ref: 'p91.15',
        name: 'Hand over a phrase',
        task: 'Give two successive phrases to contrasting instruments. Mark the outgoing player’s rest and count the exact entrance for the next player. Rehearse slowly, singing the whole line over the change of colour.',
        check:
          'The melody can be sung straight through both parts. Any gap at the change has a written length and purpose.',
        listen:
          'Hear the final rest after G. Decide whether the next player should enter in that space or after it.',
      },
      {
        ref: 'p91.18',
        name: 'Prepare the players’ copies',
        task: 'Listen to the six lines of Tram on the Bridge. Open the score and individual MusicXML parts. Mark who could carry your two-voice sketch, checking comfortable ranges, first entrances and the bar where the melody changes hands.',
        check:
          'All six parts match the bar order and duration of the score. Two players can find their pitch ranges, entry points and handover cue.',
        listen:
          'Listen for the high A on beat three in the opening guitar line. Follow it into the next player’s entrance in the full piece.',
      },
    ],
  },
  'jazz-set': {
    title: 'Jazz guide tones',
    category: 'Writing & harmony',
    about: 'Play compact voicings and make a solo line follow their thirds and sevenths.',
    who: 'You know seventh chords and want to find the next shape without moving every finger. Three voices are enough to begin.',
    aim: 'Record two accompaniments and a reply that lands on a chosen chord tone as the harmony changes.',
    steps: [
      {
        ref: 'p94.1',
        name: 'Strip a chord to its shell',
        task: 'For G7 keep G, B and F. Play strings 6, 4 and 3 at frets 3, 3 and 4, skipping string 5. Record the bass alone, then let it supply G while you play only the other two notes.',
        check:
          'You can hear F and B after dropping the root. Name B as the major third and F as the minor seventh of G7.',
        listen: 'Hear C move to B and stay there. Try this upper line over Dm7, G7 and Cmaj7.',
      },
      {
        ref: 'p95.13',
        name: 'Distinguish bass and root',
        task: 'Play C/E, G/B, G7 and C. Sing the lowest note of each, then write the chord root in a second column. For C/E, check that C, E and G still form a C major triad even with E at the bottom.',
        check: 'Your bass row is E, B, G, C. The roots are C, G, G, C. The first two chords show an inversion.',
        listen:
          'The example is the melody C, B, D, C. Sing the bass against it and hear the two Bs an octave apart.',
      },
      {
        ref: 'p94.8',
        name: 'Move into minor',
        task: 'Write Dm7♭5, G7♭9 and Cm6. Keep A flat in the first two harmonies as flat fifth and flat ninth. Trace F to F to E flat and C to B to C through the three chords. Play the second line by itself.',
        check:
          'Name each top note’s role. B is the third of G7 and leads up a semitone to C. The sixth added to Cm is A natural.',
        listen:
          'The first two notes share A flat. Listen for the later E flat and A natural that complete the minor colour.',
      },
      {
        ref: 'p94.10',
        name: 'Change the bass under a tritone',
        task: 'Play B and F above G, then keep those pitches above D flat. Spell the second pair C flat and F. Resolve each dominant to C, moving B to C and F to E. Record the bass moves separately.',
        check:
          'You can identify the shared tritone in G7 and D♭7. The substitute bass falls just one semitone into C.',
        listen:
          'Hear the line land on D. Sing the two alternative bass approaches separately before comparing the full chords.',
      },
      {
        ref: 'p92.6',
        name: 'Approach a target',
        task: 'Choose thirds over Dm7, G7 and Cmaj7, giving F, B and E. Put the targets on downbeats. Approach B from B flat on the previous “and”. Take that time from the preceding note or rest.',
        check:
          'B still lands exactly on its planned beat. Mark the approach and arrival as two separate events in the original bar.',
        listen: 'Hear C sharp rise to D at the end. The passing note borrows time without moving the target.',
      },
      {
        ref: 'p94.18',
        name: 'Answer over two backings',
        task: 'Loop Dm9 for one beat, G13 for one and Cmaj9 for two. In one take bring out D, G and C in the bass. In the other feature the inner line C, B, B. Play the same short reply over both and mark one target you would change.',
        check:
          'The phrases start in the same place. Show how a new target supports the harmony, then record the chosen revision.',
        listen: 'On string 2 try E, F, E, D, B at frets 5, 6, 5, 3, 0. The two quick notes share beat two.',
      },
    ],
  },
  'sight-set': {
    title: 'Read what you hear',
    category: 'Foundations',
    about: 'Read from a five-line staff, write down a melody by ear and compare the two.',
    who: 'If you still look up every number in a tab, start with the open strings and one bar of rhythm. Have paper and a pencil nearby.',
    aim: 'Play four unfamiliar bars without a restart. Use the audio and tab afterwards to identify the first difference in pitch or timing.',
    steps: [
      {
        ref: 'p96.2',
        name: 'Make a map of the open strings',
        task: 'Use the five staff lines, counting up from the bottom. Open string 4 is written D just below the first line, 3 is G on line 2, 2 is B on line 3 and 1 is E in space 4. Read two neighbours in both orders. Check the tab last.',
        check:
          'You can name each note before plucking and point to its string. Guitar staff notation sounds an octave lower than written.',
        listen: 'Listen to open strings 4 through 1, one per beat. Stop each as the next begins.',
      },
      {
        ref: 'p96.8',
        name: 'Read a rest aloud',
        task: 'Draw four beats. Leave one silent, clap on two, clap twice on “three and”, then once on four. Circle the rest and say its number aloud. Repeat on an open string and stop the previous sound before the next rest.',
        check: 'The clapped and played bars take the same time. The first beat stays silent when you loop.',
        listen: 'Tap the empty beat before C. Hear two quicker attacks in the space of beat three.',
      },
      {
        ref: 'p95.1',
        name: 'Find home',
        task: 'Play G7 to C, close your eyes and hum the pitch that feels settled. Compare it with C on string 2 at fret 1. Try D7 to G and check against open string 3. Write the string, fret and any direction of correction.',
        check:
          'You can identify the home note in two different keys. If your first guess misses, record whether you moved up or down to match.',
        listen: 'Hum the first note through the rise to E. Which note brings the line home?',
      },
      {
        ref: 'p96.13',
        name: 'Track a sharp and a natural',
        task: 'On string 1, F is fret 1 and F sharp is fret 2. Read F, F♯, F♯, G, F♮ in one bar. A sharp applies to later Fs at the same staff position in that bar until cancelled. Mark the natural, then check the key signature at the next bar.',
        check:
          'You move up one fret for F sharp, keep it for the repeat and return to fret 1 for F natural. You can point to the cancelling sign.',
        listen: 'The middle F sharp is short. Listen for the return to natural F after G.',
      },
      {
        ref: 'p95.17',
        name: 'Take three passes',
        task: 'Keep the note list closed. On the first listen, draw only the rhythm and rests. On the second, mark rises, falls and repeated notes. On the third, find the pitches on the guitar. Play your written version once.',
        check:
          'Keep all three sheets. Compare with the pitch list and identify the first mismatch as pitch or duration, including a missing rest.',
        listen:
          'Start from A. Use the end of the long last note to locate the small gap before the bar repeats.',
      },
      {
        ref: 'p96.20',
        name: 'Read four bars without stopping',
        task: 'Choose an unseen four-bar line. Set your tempo before counting in and keep moving to the next strong beat if you miss a note. Record the first pass. Reveal the tab and play the reference only after the last bar.',
        check:
          'The take contains four complete bars. Name the first place you recovered or a detail that went well, then choose another line for the next attempt.',
        listen:
          'This separate warm-up has a quick opening pair. Find the last F sharp on string 1 before you start.',
      },
    ],
  },
  'trio-set': {
    title: 'Lock in as a trio',
    category: 'Recording & stage',
    about: 'Run six rehearsals with bass and drums, from the count-in to a shared cut-off.',
    who: 'A metronome feels steady but a full group can be hard to follow. Use partners or the five practice tracks for kick, snare, hi-hat, bass and guitar.',
    aim: 'Record eight bars with the rhythm section and give the group one specific change to test on the next run.',
    steps: [
      {
        ref: 'p99.2',
        name: 'Choose the cues',
        task: 'Decide who counts in and who signals the end. If you play alone, record a spoken count and mark the release beat on paper. Try two separate starts without an extra warm-up bar.',
        check:
          'Both players can describe the cues before starting. Your two first notes land on the same planned beat.',
        listen: 'Use the return to D as a possible cut-off. Rehearse the cue before the last note arrives.',
      },
      {
        ref: 'p97.3',
        name: 'Meet the kick',
        task: 'Listen to kick and bass alone. Say “ta” when they strike together. Mark two shared starts and one sound that belongs to just one part. Place a guitar answer in the space and restore the other tracks.',
        check:
          'The three marks still line up in the full mix. You can play the answer without masking the next shared hit.',
        listen:
          'The guitar holds A before a short G. Count the open beat at the end as space for another player.',
      },
      {
        ref: 'p97.7',
        name: 'Make space for a fill',
        task: 'Listen to the drums by themselves. Find the first attack of a fill. Restore guitar and shorten its last note before the fill. Agree on the exact beat of the return and record it.',
        check:
          'The first drum stroke is fully audible. The next guitar entrance lands where you marked it without speeding up.',
        listen: 'Hear the rest after the final C. Try singing a drum fill in that space.',
      },
      {
        ref: 'p97.16',
        name: 'Move the bass by 40 ms',
        task: 'Import a bass track and kick at a common zero. Save one mix aligned and one with bass 40 ms later, leaving tempo, level and export range unchanged. Reverse the order before the second comparison. At 24 kHz, 40 ms is 960 samples.',
        check:
          'Both versions have equal length. Mark where the attacks separate, or report that you could not tell them apart on this setup.',
        listen:
          'The guitar line has three starts. Use them as landmarks when you compare your two bass placements.',
      },
      {
        ref: 'p99.8',
        name: 'Get out of a loop',
        task: 'Select two bars before a difficult entrance. Agree on the number of repeats and name the next bar. Have one player give a cue on a specific beat of the last repeat. Practise the exit twice.',
        check:
          'Both exits reach the intended bar without another lap. Your sheet gives a cue leader and a beat.',
        listen:
          'Use the two quick notes at the end to predict the next downbeat. Tap it once after the clip stops.',
      },
      {
        ref: 'p97.18',
        name: 'Play Third Exit',
        task: 'Play the eight-bar study to the backing without guitar. Begin on string 4 at frets 7, 5, 7 and 9. Compare your recording with the reference, one bar at a time. Save the backing for another rehearsal.',
        check:
          'Keep an uninterrupted eight-bar take. Write one note for the group naming a bar, an instrument and a change you can hear on the next run.',
        listen:
          'The first A lasts three eighths. The short G comes just before beat three and B lands on four.',
      },
    ],
  },
  'melody-set': {
    title: 'One idea, eight bars',
    category: 'Lead & technique',
    about: 'Grow a three-note idea into a solo and leave the next player room to enter.',
    who: 'You can follow a tab and want to choose a phrase by ear. Use two comfortable strings, a recorder and a page with eight empty boxes.',
    aim: 'Record a solo with a clear opening, development and reply. Be ready to start from two places inside the form.',
    steps: [
      {
        ref: 'p92.1',
        name: 'Start with a sung sound',
        task: 'Sing three notes on one syllable and record them. Keep the rhythm in your voice while you find the pitches on the guitar one at a time. Step away and sing the opening again before replaying it.',
        check:
          'Both intervals move in the intended directions. The long sound lands in the same place in voice and guitar takes.',
        listen: 'Hear two quick notes lead to a longer E. Hum your own three notes in that rhythm.',
      },
      {
        ref: 'p92.3',
        name: 'Choose the breath',
        task: 'Leave one complete beat after your first phrase before answering. Record a second version with two full beats of silence. Stop the last note deliberately so the gap is real. Pick the version that frames the reply better.',
        check:
          'You can count both gaps and predict the next entrance. The tail of the last note ends before the counted rest begins.',
        listen: 'Notice how long the final G lasts. Decide exactly where to stop it before trying either gap.',
      },
      {
        ref: 'p95.7',
        name: 'Resolve in two octaves',
        task: 'In C major sing B up to C. Play open string 2 then fret 1. Repeat an octave higher on string 1 at frets 7 and 8. Use the more convenient pair in your own phrase.',
        check:
          'Both movements rise one semitone into C. The resolution still lands on the chosen beat after a string change.',
        listen: 'Find the low and high B–C pairs. Listen for the D that separates them.',
      },
      {
        ref: 'p92.7',
        name: 'Double the duration',
        task: 'Write the length of each note and rest in your motif. Double each value without changing the tempo. Two eighths and a quarter become two quarters and a half note. Prepare a short reply in the space that remains.',
        check:
          'The longer version takes twice as many beats. Clap the original pattern twice over one stretched pass.',
        listen: 'Use the E, G, E opening to test the calculation before stretching your own idea.',
      },
      {
        ref: 'p92.17',
        name: 'Save one high point',
        task: 'Draw eight bars and mark the start and end of each phrase. Reserve your single highest pitch for bar 6. Plan a rise into it, a drop away and the exact point where the opening motif returns.',
        check:
          'The chart shows one peak only. On playback no earlier note reaches its pitch and the return is easy to recognise.',
        listen: 'Trace the small arch up to G and back. Try enlarging that shape across several bars.',
      },
      {
        ref: 'p55.7',
        name: 'Enter from the middle',
        task: 'Record all eight bars. Choose two inner starting points and give each a cue. Ask someone to call one before the count-in, or shuffle two cards. Start from both places and play to the end without an extra lead-in.',
        check:
          'Both starts work. In the full take you can hear the opening idea, the change of duration and the peak in bar 6. Leave room for the next part.',
        listen:
          'Start by singing from the high B in this example. Try again from the following G without replaying the climb.',
      },
    ],
  },
  'concert-set': {
    title: 'Your first band show',
    category: 'Recording & stage',
    about: 'Prepare a venue sheet, plan a soundcheck and time a full dress rehearsal.',
    who: 'Work with your band or stand in for missing players with practice tracks. Use a timer and one shared sheet that everyone can read.',
    aim: 'Keep a stage plot, an input list, a timed set and a shorter fallback. Play one complete number from the cue through the final silence.',
    steps: [
      {
        ref: 'p99.16',
        name: 'Work back from the show',
        task: 'Pick a rehearsal show date. Schedule an equipment confirmation deadline, a run of the transitions and a dress rehearsal before it. Assign one person to each. Reserve a short window to cut the set if needed.',
        check:
          'All three deadlines precede the show. The plan names who makes the final decision and when there is time to rehearse the shorter version.',
        listen:
          'Try giving a visible start cue and tapping along with the six attacks. Use the same cue at the dress rehearsal.',
      },
      {
        ref: 'p98.1',
        name: 'Draw a stage plot',
        task: 'Sketch the stage from above and label the audience edge. Place each player, including the drummer, along with sound sources and monitors. Ask each player for the one part they most need to hear and mark that request.',
        check:
          'Someone looking at the paper can orient the stage, locate every source and tell which player needs which monitor signal.',
        listen:
          'The phrase leaves a beat at the end. Use it as a short call and give the next player time to respond.',
      },
      {
        ref: 'p98.2',
        name: 'Give each output a row',
        task: 'Number each mixer input on the sheet. Give it one source, expected signal type and an agreed connection. Give a stereo pair two rows, left and right. Point each row back to its place on the plot.',
        check:
          'Every numbered item has one destination and a matching source. List unresolved details separately for the venue to confirm.',
        listen:
          'Listen for the missing part of the phrase in the two examples. Decide how you would describe that problem to an engineer.',
      },
      {
        ref: 'p98.18',
        name: 'Rehearse a three-minute check',
        task: 'Start a three-minute timer. Try individual sources, then a short passage together and a report from each player. Include count-ins, changes and conversation. Mark the time whenever you switch tasks.',
        check:
          'Your total includes every transition. When time runs out, list the outstanding checks and who needs to hear about them.',
        listen: 'Compare the background between the notes. Pick a quiet place in the phrase for a noise check.',
      },
      {
        ref: 'p99.17',
        name: 'Time the whole set',
        task: 'Play two numbers in order. Include a spoken introduction and a mock instrument change. Time the entire sequence. Prepare a shorter route that keeps the same ending. Mark where you decide which route to take.',
        check:
          'Both versions have a measured duration, a decision point and a clear cue for the final piece. The timing includes the gaps between pieces.',
        listen:
          'Count how many times a figure comes back in each comparison. Translate one extra repeat into a change of running time.',
      },
      {
        ref: 'p100.33',
        name: 'Rehearse Return Address',
        task: 'Finish with the eight-bar study at 100 BPM. Give a count-in and record the whole number. In bar 8 hold A from beat three to four. Cut off on four and count the last silent beat. Check how long the room continues to ring.',
        check:
          'From the first downbeat to the release is 18.6 seconds. The final 0.6 seconds belongs to the form, making 19.2 in total. Put one correction on the next run sheet.',
        listen: 'The clip is the penultimate bar. Use its final D to prepare the shared ending.',
      },
    ],
  },
  'all-set': {
    title: 'A year of guitar',
    category: 'Foundations',
    about: 'Follow twelve projects over 52 weeks, from a clean first note to a finished stereo recording.',
    who: 'Choose the full year if you want a sequence with room to repeat. Use the shorter plans when you need more detail. Keep one dated folder for each project.',
    aim: 'Finish with twelve pieces of work, including a sixteen-bar score, a complete rehearsal take and a checked stereo recording of your own music.',
    steps: [
      {
        ref: 'p24.4',
        name: 'First sounds',
        task: 'Sit so the guitar remains stable when you relax your fretting hand. Tune the open strings E A D G B E from thickest to thinnest. Play string 3 open and then at fret 2 for G and A. Leave space after each pair. Save two takes a week apart.',
        check:
          'Both pitches and the gap are clear in the later take. Write down one useful change to the way you sit or press the string.',
        listen: 'Match each low G and higher A. Sing the pair first if the fret change feels rushed.',
      },
      {
        ref: 'p02.3',
        name: 'Read rhythm and tab',
        task: 'Write four bars of four beats on a single tab line for string 2. Use 0, 1 and 3 for B, C and D. In two bars, stop on beat three and count two silent beats. Mark each note length. Clap the pattern before playing it.',
        check:
          'Every bar adds up to four, including both half rests. You re-enter at the same point when clapping and playing.',
        listen: 'Count the example as B on one, C and D on “two and”, then two full beats of rest.',
      },
      {
        ref: 'p05.5',
        name: 'Map three routes',
        task: 'Mark C at string 2 fret 1, string 3 fret 5 and string 4 fret 10. Find B one fret below each and A three frets below C where possible. For low positions use A on string 3 at fret 2. Record C B A on two routes.',
        check:
          'The two takes match in pitch and time. Point to the change where one route saves a position shift.',
        listen: 'The three Cs are the same pitch. Use that sound to check the start of each route.',
      },
      {
        ref: 'p06.4',
        name: 'Follow three voices',
        task: 'On strings 3, 2 and 1 play C/G at frets 0 1 0, F/A at 2 1 1 and Am at 2 1 0. Play them in reverse too. Draw a separate line for each string and circle the note shared by all three shapes.',
        check:
          'You can sing each line through the changes. C stays at string 2 fret 1 throughout and never jumps an octave.',
        listen: 'Pick out G, C and E in the first chord. Hold the middle C in your voice as you change shapes.',
      },
      {
        ref: 'p26.12',
        name: 'Accompany with fingers',
        task: 'Use one bar each of Am (x 0 2 2 1 0), C (x 3 2 0 1 0) and Em (0 2 2 0 0 0), thick to thin, skipping x. Play the bass and top three strings together. Then pick bass, string 3, 2 and 1 in sequence within the same bar.',
        check:
          'The versions have the same bar count. Open high E stays clear and each new bass note can be heard.',
        listen: 'Hear the three rising groups. Compare the last note of each while the lowest note changes.',
      },
      {
        ref: 'p15.5',
        name: 'Transcribe the bass',
        task: 'Listen to the two parts together. Draw two bars of four beats and mark only the lower entrances. Sing that line, find it on the guitar and check it against the isolated bass. Keep both your first attempt and corrections.',
        check:
          'The notes are C, B, A and F, entering on beats one and three of each bar. Try string 5 at frets 3, 2, 0 and string 6 at fret 1.',
        listen:
          'Listen once for the low movement without naming chords. The second bass note is not the root of the chord above it.',
      },
      {
        ref: 'p25.18',
        name: 'Document two sounds',
        task: 'Record one phrase in two colours. Draw the path from pickup through effects to speaker and save both settings. On acoustic guitar compare a pluck near the neck with one near the bridge. Mark each position and level-match playback.',
        check:
          'You can restore both versions from your notes. Describe a difference in attack or decay that survives the level match.',
        listen:
          'Use the low pair and the final chords to judge whether the change affects both registers in the same way.',
      },
      {
        ref: 'p14.12',
        name: 'Shape a solo',
        task: 'Count four beats per bar over A A A A / D D A A / E D A E. Aim for C in bar 5, D in 9 and A in 11. Use string 2 frets 1 and 3, then string 3 fret 2. Write short replies in the gaps and record two choruses.',
        check:
          'All three targets remain in both versions. Locate at least one ending that changes in the second chorus.',
        listen: 'Follow the bass changes first. Then listen to the lead entrances against your target bars.',
      },
      {
        ref: 'p40.11',
        name: 'Meet the kick drum',
        task: 'Mark kick hits on one, the “and” of two and three. Tap those with one hand. Play bass A, C, A on the same hits and add E on four. On a regular guitar use string 5 at frets 0, 3 and 0, then string 4 at fret 2 for the final E.',
        check:
          'The map shows three shared attacks and a separate E. The pattern begins again after four beats. Keep the recorded bass and the tap chart.',
        listen: 'The short percussive sound stands in for a kick. Hear where the bass continues alone.',
      },
      {
        ref: 'p42.24',
        name: 'Compose sixteen bars',
        task: 'Turn one of your early melodies into four sections of four bars. Write melody, chord names and bass. Vary the second section, bring the theme back later and mark the start and duration of a final rest. Play through from the page.',
        check:
          'The score lets you reconstruct the opening, describe what changes in section two and play the return without relying on the recording.',
        listen:
          'The opening gesture comes back with a different ending. Choose one detail to vary in your own return.',
      },
      {
        ref: 'p43.15',
        name: 'Rehearse both parts',
        task: 'Play the piece with a partner or a second track you recorded. Agree on a count-in and an ending signal. Make a complete run of all sixteen bars. Keep playing through small slips and mark them on the chart afterwards.',
        check:
          'Both parts reach the ending without stopping. Mark the first shared attack and the exact moment of the cut-off in the file.',
        listen: 'Listen to the two registers at 78 BPM. Tap the common rhythm and count the final rest.',
      },
      {
        ref: 'p45.24',
        name: 'Make the final recording',
        task: 'Record the two parts separately, choose takes and set their balance. Export a stereo file, open a project copy and listen from the beginning through the last pause. Compare with the first month and label all twelve folders.',
        check:
          'The copy opens with both original tracks. Bass and theme remain audible in the export, its opening and ending are intact, and all twelve projects have dates.',
        listen:
          'Follow the low and high notes in turn. Check your own recording at a level where you can still hear both roles.',
      },
    ],
  },
};
