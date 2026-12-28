import { useId, useRef, useState, type ReactNode } from 'react';
import {
  counts,
  decimal,
  note,
  preset,
  presets,
  ruNote,
  targetName,
  type Count,
  type Settings,
  type Target,
} from './settings';
import { Icon } from './Monitor';
import { type PracticeAudio } from './use-practice-audio';

type Controls = { s: Settings; audio: PracticeAudio };
export function Sources({ s, audio, children }: Controls & { children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const state = audio.activity;
  const hint = useId();
  return (
    <div className="tn-sources">
      {audio.problem && (
        <p id={hint + '-warning'} className="tn-mic-note">
          {audio.problem} <a href="/school/device/">Проверить подключение ↗</a>
        </p>
      )}
      {audio.error && (
        <p role="alert" className="dm-fault">
          {audio.error}
        </p>
      )}
      {audio.notice && (
        <p role="status" className="tn-notice">
          {audio.notice}
        </p>
      )}
      <div className="tn-source-row">
        <button
          className="btn tn-mic"
          type="button"
          disabled={!!audio.problem || state === 'decoding'}
          onClick={audio.microphone}
          aria-describedby={audio.problem ? hint + '-warning' : hint}
        >
          <Icon name={audio.recording ? 'stop' : 'mic'} />
          {state === 'asking' ? 'Отменить запрос' : state === 'live' ? 'Остановить' : 'Включить микрофон'}
        </button>
        <input
          type="file"
          hidden
          ref={input}
          aria-label="Аудиофайл"
          accept="audio/*,.wav,.mp3,.m4a,.ogg,.oga,.aac,.flac,.opus,.webm"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) audio.load(file);
          }}
        />
        <button
          type="button"
          className="tn-file"
          disabled={audio.recording}
          onClick={() => (state === 'decoding' ? audio.stop() : input.current?.click())}
        >
          <Icon name={state === 'decoding' ? 'stop' : 'file'} />
          {state === 'decoding' ? 'Отменить' : 'Открыть файл'}
        </button>
      </div>
      {children}
      <div className="tn-demo">
        <span>Демо</span>
        <button
          type="button"
          disabled={audio.busy}
          aria-pressed={audio.take?.source === 'good'}
          onClick={() => audio.demo(s, false)}
        >
          Точно
        </button>
        <button
          type="button"
          disabled={audio.busy}
          aria-pressed={audio.take?.source === 'mistake'}
          onClick={() => audio.demo(s, true)}
        >
          С ошибкой
        </button>
      </div>
      <p id={hint} className="dm-caption">
        {!audio.problem && 'Запись до 30 секунд. При уходе со вкладки микрофон выключается. '}Файл до 30 с и 8
        МБ. Звук остаётся в браузере.
      </p>
    </div>
  );
}
function ReferencePicker({ a4, change }: { a4: number; change: (n: number) => void }) {
  const [draft, setDraft] = useState<string>();
  const [invalid, warn] = useState(false);
  function commit() {
    if (draft === undefined) return;
    const num = Number(draft.trim());
    const valid = /^\d{3}$/.test(draft.trim()) && num >= 415 && num <= 466;
    warn(!valid);
    setDraft(undefined);
    if (valid && num !== a4) change(num);
  }
  return (
    <div className="tn-ref">
      <div>
        <label>
          A4, Гц
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={draft ?? a4}
            aria-invalid={invalid}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={commit}
            onChange={(e) => {
              warn(false);
              setDraft(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                setDraft(undefined);
                warn(false);
              }
            }}
          />
        </label>
        <button
          type="button"
          disabled={a4 === 440 && draft === undefined}
          onClick={() => {
            setDraft(undefined);
            warn(false);
            change(440);
          }}
        >
          Сбросить до 440
        </button>
      </div>
      {invalid && <p role="alert">Введите целое число от 415 до 466. Осталось {a4} Гц.</p>}
    </div>
  );
}

export function Setup({
  s,
  audio,
  goal,
  update,
}: Controls & { goal: Target; update: (p: Partial<Settings>) => void }) {
  const open = preset(s).pitches;
  const bend = s.mode === 'bend';
  return (
    <section className="tn-settings" id="tuner-settings" aria-label="Настройка инструмента">
      <div className="tn-heading">
        <h2>Инструмент</h2>
        <span className="label">{s.count === 4 ? 'Бас' : 'Гитара'}</span>
      </div>
      <fieldset disabled={audio.busy && audio.activity !== 'live'}>
        <div className="tn-choice">
          <span>Струн</span>
          <div className="dm-options" role="group" aria-label="Число струн">
            {counts.map((count: Count) => (
              <button
                key={count}
                type="button"
                aria-pressed={s.count === count}
                aria-label={count === 4 ? '4 · бас' : String(count)}
                onClick={() => update({ count, preset: 0, string: Math.min(s.string, count) })}
              >
                {count}
                {count === 4 ? ' · бас' : ''}
              </button>
            ))}
          </div>
        </div>
        <label className="tn-select">
          Строй
          <select
            aria-label="Строй"
            value={s.preset}
            onChange={(e) => update({ preset: Number(e.target.value) })}
          >
            {presets(s.count).map((p, i) => (
              <option value={i} key={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <div className="tn-string-row">
          <span>От толстой к тонкой</span>
          {s.mode === 'tuner' && (
            <button
              className="tn-auto"
              type="button"
              aria-pressed={s.auto}
              onClick={() => update({ auto: !s.auto, string: goal.string })}
            >
              Авто
            </button>
          )}
        </div>
        <div className="tn-strings" role="group" aria-label="Выберите струну">
          {open.map((_, idx) => {
            const which = s.count - idx;
            const pitch = open[which - 1]!;
            return (
              <button
                key={which}
                type="button"
                aria-label={'Струна ' + which + ' ' + note(pitch)}
                aria-pressed={!s.auto && which === s.string}
                data-detected={s.auto && which === goal.string}
                onClick={() => update({ string: which, auto: false })}
              >
                <small>{which} </small>
                <b>{note(pitch)}</b>
              </button>
            );
          })}
        </div>
        {s.mode !== 'tuner' && (
          <div className="tn-choice-pair">
            <label>
              Лад
              <select value={s.fret} onChange={(ev) => update({ fret: Number(ev.target.value) })}>
                {Array.from({ length: bend ? 22 : 25 }, (_, i) => i + (bend ? 1 : 0)).map((f) => (
                  <option key={f} value={f}>
                    {f || '0 · открытая'}
                  </option>
                ))}
              </select>
            </label>
            {bend && (
              <label>
                Подтяжка
                <select value={s.interval} onChange={(e) => update({ interval: Number(e.target.value) })}>
                  <option value={1}>Полтона</option>
                  <option value={2}>Тон</option>
                </select>
              </label>
            )}
            {s.mode === 'stability' && (
              <label>
                Удержание
                <select value={s.hold} onChange={(e) => update({ hold: Number(e.target.value) })}>
                  {[1, 2, 3, 4].map((t) => (
                    <option value={t} key={t}>
                      {t} с
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        <div className="tn-aim">
          <div>
            <strong>{targetName(goal)}</strong>
            <span>
              {ruNote(goal.midi)} · {decimal(goal.hz, 2)} Гц
            </span>
          </div>
          <div className="tn-refs">
            {bend && (
              <button
                type="button"
                disabled={audio.recording}
                aria-pressed={audio.activity === 'start'}
                onClick={() => audio.listen('start', goal.startHz)}
              >
                <Icon name={audio.activity === 'start' ? 'stop' : 'speaker'} />
                Начало
              </button>
            )}
            <button
              type="button"
              disabled={audio.recording}
              aria-pressed={audio.activity === 'goal'}
              onClick={() => audio.listen('goal', goal.hz)}
            >
              <Icon name={audio.activity === 'goal' ? 'stop' : 'speaker'} />
              {bend ? 'Цель' : 'Слушать эталон'}
            </button>
          </div>
        </div>
        <div className="tn-choice">
          <span>Допуск</span>
          <div className="dm-options" role="group" aria-label="Допуск в центах">
            {[5, 10, 15].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={n === s.tolerance}
                onClick={() => update({ tolerance: n })}
              >
                ±{n}
              </button>
            ))}
          </div>
        </div>
        <ReferencePicker a4={s.a4} change={(a4) => update({ a4 })} />
      </fieldset>
    </section>
  );
}
