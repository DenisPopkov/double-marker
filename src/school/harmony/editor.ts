import { barOf, defaultDraft, maxBars, type HarmonyDraft, type HarmonyBar } from './model';

export type ScoreView = { draft: HarmonyDraft; index: number };
export type Edit =
  | { type: 'update'; draft: HarmonyDraft; index?: number; batch?: 'bpm' | 'title' }
  | { type: 'pick'; index: number }
  | { type: 'undo' | 'redo' }
  | { type: 'open'; draft: HarmonyDraft };
type Editor = ScoreView & { past: ScoreView[]; future: ScoreView[]; batch?: 'bpm' | 'title' };
export const startEditor = (draft: HarmonyDraft = defaultDraft()): Editor => ({
  draft,
  index: 0,
  past: [],
  future: [],
});
export function reducer(editor: Editor, action: Edit): Editor {
  const current = { draft: editor.draft, index: editor.index };
  const { past, future } = editor;
  switch (action.type) {
    case 'open':
      return startEditor(action.draft);
    case 'pick':
      return action.index >= 0 && action.index < editor.draft.bars.length
        ? { ...editor, index: action.index, batch: undefined }
        : editor;
    case 'undo':
      return past.length
        ? { ...past[past.length - 1], past: past.slice(0, -1), future: [current, ...future] }
        : editor;
    case 'redo':
      return future.length ? { ...future[0], past: [...past, current], future: future.slice(1) } : editor;
    case 'update': {
      const index = Math.min(Math.max(0, action.index ?? editor.index), action.draft.bars.length - 1);
      if (index === editor.index && JSON.stringify(action.draft) === JSON.stringify(editor.draft))
        return editor;
      const merge = !!action.batch && action.batch === editor.batch;
      return {
        draft: action.draft,
        index,
        batch: action.batch,
        past: merge ? past : [...past.slice(-39), current],
        future: [],
      };
    }
  }
}

export type BarAction = 'before' | 'after' | 'copy' | 'remove' | 'add' | HarmonyBar;
export function editBar(view: ScoreView, action: BarAction): ScoreView {
  const { draft, index } = view;
  const bars = draft.bars.slice();
  let to = index;
  if (typeof action !== 'string') bars[index] = { ...action };
  else if (action === 'remove') {
    if (bars.length === 1) return view;
    bars.splice(index, 1);
    to = Math.min(index, bars.length - 1);
  } else if (action === 'copy' || action === 'add') {
    if (bars.length === maxBars) return view;
    to = action === 'copy' ? index + 1 : bars.length;
    bars.splice(to, 0, action === 'copy' ? { ...bars[index] } : barOf(1));
  } else {
    to = index + (action === 'before' ? -1 : 1);
    if (to < 0 || to >= bars.length) return view;
    [bars[to], bars[index]] = [bars[index], bars[to]];
  }
  return { draft: { ...draft, bars }, index: to };
}

export const studies: HarmonyDraft[] = [
  defaultDraft(),
  {
    title: 'Минорная развязка',
    tonic: 9,
    mode: 'harmonicMinor',
    meter: '3/4',
    bpm: 76,
    capo: 0,
    bars: [barOf(1), barOf(6), barOf(4, false, 1), barOf(2, true, 1), barOf(5, true), barOf(1)],
  },
  {
    title: 'Два ответа',
    tonic: 2,
    mode: 'major',
    meter: '6/8',
    bpm: 92,
    capo: 2,
    bars: [
      barOf(1),
      barOf(4),
      barOf(5, true),
      barOf(6),
      barOf(2, true),
      barOf(1, false, 2),
      barOf(5, true),
      barOf(1),
    ],
  },
  {
    title: 'Мягкая доминанта',
    tonic: 4,
    mode: 'minor',
    meter: '4/4',
    bpm: 82,
    capo: 0,
    bars: [barOf(1), barOf(4), barOf(5), barOf(1)],
  },
];
export const studyTips = [
  'Второй аккорд начинается с терции. Смените его на основной вид и послушайте, как движется бас.',
  'Сравните два минора. В гармоническом миноре терция доминанты окажется всего на полутон ниже тоники.',
  'Сопоставьте, куда приходит V7 в четвёртом и восьмом тактах. В первом случае окончание откладывается.',
  'В натуральном миноре ступень перед тоникой ниже на целый тон. Спойте её и завершите фразу на ми.',
];
