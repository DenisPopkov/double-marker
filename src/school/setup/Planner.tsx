import { useEffect, useState } from 'react';
import { readLocal, storeLocal } from '../local';
import {
  available,
  blueprints,
  defaultKit,
  restoreKit,
  planRoutes,
  patchInventory,
  kitNote,
  paths,
  goals,
  sources,
  equipment,
  capabilities,
  leads,
  cables,
  devices,
  ports,
  takesPedals,
  requiresMic,
  type Inventory,
  type Recipe,
  type Run,
} from './plan';
import { photoInfo } from '../../data/field';
import '../school.css';
import './planner.css';

const key = 'dm.wiring.v1';
const photo = photoInfo('jack');
const swap = <T,>(items: T[], item: T) =>
  items.includes(item) ? items.filter((v) => v !== item) : [...items, item];
const options = (map: Record<string, string>) =>
  Object.entries(map).map(([key, label]) => (
    <option key={key} value={key}>
      {label}
    </option>
  ));
function Quantity({
  value,
  label,
  onSet,
  max = 8,
}: {
  value: number;
  label: string;
  onSet: (x: number) => void;
  max?: number;
}) {
  return (
    <label className="wn-count">
      {label}
      <select value={value} onChange={(e) => onSet(+e.currentTarget.value)}>
        {Array.from({ length: max + 1 }, (_, i) => (
          <option value={i} key={i}>
            {i}
          </option>
        ))}
      </select>
    </label>
  );
}
function Plug({ type }: { type: Run['via'] }) {
  if (type === 'air' || type === 'built')
    return (
      <svg viewBox="0 0 46 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4">
        <path d={type === 'air' ? 'M8 12v8m7-13v18m7-22v26m7-21v16m7-13v10' : 'M5 16H40m-12-11L40 16l-12 11'} />
      </svg>
    );
  return (
    <svg
      viewBox="0 0 46 32"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinejoin="round"
    >
      <path d="M0 16h10M9 12H4v8h5" />
      {type === 'usb' ? (
        <path d="M9 8h17v16H9zM26 10h14v12H26m6-8h3m-3 4h3" />
      ) : type === 'xlr' ? (
        <>
          <path d="M9 10h6v12H9zm6-3h13v18H15z" />
          <circle cx="34" cy="16" r="9" />
          <path d="M30 14h2m5 0h2m-5 5h2" />
        </>
      ) : (
        <>
          <path d="M9 9h16v14H9zm16 4h10l2 1 3-1 4 3-4 3-3-1-2 1H25m6-6v6M13 9v14" />
          {type === 'phones' || type === 'adapter' ? <path d="M35 13v6" /> : null}
        </>
      )}
    </svg>
  );
}
function Wire({ row, index }: { row: Run; index: number }) {
  const names = { air: 'Звук в комнате', built: 'Внутри', phones: 'Штекер наушников' } as const;
  return (
    <li data-via={row.via}>
      <span className="wn-n">{String(index + 1).padStart(2, '0')}</span>
      <span className="wn-from">{row.from}</span>
      <span className="wn-connector">
        <Plug type={row.via} />
        {row.via === 'air' || row.via === 'built' || row.via === 'phones' ? names[row.via] : cables[row.via][0]}
      </span>
      <span className="wn-to">{row.to}</span>
      {row.detail && <p>{row.detail}</p>}
    </li>
  );
}
const examples = Object.entries(blueprints);
function download(kit: Inventory, recipe: Recipe) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + kitNote(kit, recipe)], { type: 'text/plain;charset=utf-8' }),
  );
  a.href = url;
  a.download = 'double-marker-' + kit.goal + '.txt';
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}
export function Planner() {
  const [kit, set] = useState(defaultKit);
  const [message, notify] = useState('');
  const [example, show] = useState('');
  useEffect(() => {
    const saved = restoreKit(readLocal(key, {}));
    const name = new URL(location.href).searchParams.get('example');
    const active = examples.find(([k]) => k === name);
    if (active) {
      set(restoreKit(active[1][1]));
      show(active[0]);
    } else set(saved);
  }, []);
  function adjust(change: Partial<Inventory>) {
    notify('');
    show('');
    set((prev) => patchInventory(prev, change));
    clearExample();
  }
  function clearExample() {
    const url = new URL(location.href);
    if (url.searchParams.has('example')) {
      url.searchParams.delete('example');
      history.replaceState(history.state, '', url);
    }
  }
  function chooseExample(id: string, data: unknown) {
    const url = new URL(location.href);
    url.searchParams.set('example', id);
    history.replaceState(history.state, '', url);
    set(restoreKit(data));
    show(id);
    notify('Открыт пример. Можно менять любые параметры.');
  }
  const { plan, options: choices } = planRoutes(kit);
  const includesPedals = !!plan && takesPedals(plan.route, kit.source);
  const portsToCheck = plan?.unchecked.filter((p) => kit.own.includes(ports[p].of)) || [];
  const missingLeads = leads.filter((l) => plan?.short[l]);
  const planReady = plan?.missingCount === 0;
  const toTry = (r: Recipe) =>
    r.missingCount === 0
      ? 'по списку всё есть'
      : r.missing.length
        ? 'не хватает техники'
        : r.unchecked.length
          ? 'проверьте разъёмы'
          : r.shortPedals
            ? 'проверьте педали'
            : 'не хватает кабелей';
  const wired = kit.goal === 'quiet' && ['wood', 'piezo'].includes(kit.source);
  return (
    <div className="dm-school wn" data-own-controls="">
      <header className="wn-intro">
        <div className="wrap">
          <a href="/gear/" className="wn-tag">
            Оборудование ↗
          </a>
          <h1>
            Как всё <em>подключить</em>
          </h1>
          <p>
            Выберите задачу и отметьте свою технику. Получите схему по разъёмам, список кабелей и первые
            настройки.
          </p>
        </div>
      </header>
      <div className="wrap wn-desk">
        <div className="wn-examples">
          <strong>Попробовать на примере</strong>
          {examples.map(([key, [name, data]]) => (
            <button
              type="button"
              key={key}
              aria-pressed={key === example}
              onClick={() => chooseExample(key, data)}
            >
              {String(name)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              clearExample();
              set(defaultKit);
              show('');
              notify('Очищен рабочий список. Сохранённая схема осталась в браузере.');
            }}
          >
            Заново
          </button>
        </div>
        <div className="wn-choose">
          <label>
            Что нужно сделать
            <select
              value={kit.goal}
              onChange={(e) => adjust({ goal: e.currentTarget.value as Inventory['goal'] })}
            >
              {options(goals)}
            </select>
          </label>
          <label>
            Инструмент
            <select
              value={kit.source}
              onChange={(e) => adjust({ source: e.currentTarget.value as Inventory['source'] })}
            >
              {options(sources)}
            </select>
          </label>
          <label>
            Способ подключения
            <select
              disabled={!available(kit).length}
              value={kit.route}
              onChange={(e) => adjust({ route: e.currentTarget.value as Inventory['route'] })}
            >
              <option value="auto">По моей технике</option>
              {available(kit).map((r) => (
                <option key={r} value={r}>
                  {paths[r]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {wired && (
          <p className="wn-warning">
            Корпус акустики звучит и в наушниках. Для совсем тихой игры эта схема не подходит.
          </p>
        )}
        <div className="wn-main">
          <section aria-labelledby="own-label" className="wn-stock">
            <h2 id="own-label">Что у меня есть</h2>
            <p>Раскройте список возможностей, отметив устройство. Сверьте подписи с его инструкцией.</p>
            <a className="wn-anchor" href="#connections">
              К моей схеме ↓
            </a>
            <div className="wn-devices">
              {equipment.map((id) => {
                const selected = kit.own.includes(id);
                const list = capabilities.filter((p) => ports[p].of === id);
                return (
                  <div key={id} className="wn-dev" data-used={!!plan?.gear.includes(id)}>
                    <label className="wn-title">
                      <input
                        type="checkbox"
                        data-device={id}
                        checked={selected}
                        onChange={() => adjust({ own: swap(kit.own, id) })}
                      />
                      {devices[id]}
                    </label>
                    {selected && list.length > 0 && (
                      <div className="wn-features">
                        {list.map((p) => (
                          <label key={p}>
                            <input
                              type="checkbox"
                              data-port={p}
                              checked={kit.confirmed.includes(p)}
                              onChange={() => adjust({ confirmed: swap(kit.confirmed, p) })}
                            />
                            {ports[p].label}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <h3>Педали</h3>
            <Quantity label="Педалей есть" value={kit.pedals} onSet={(pedals) => adjust({ pedals })} />
            {includesPedals ? (
              <Quantity label="Включить в цепь" value={kit.inChain} onSet={(inChain) => adjust({ inChain })} />
            ) : (
              <p>В этой схеме отдельные педали не используются.</p>
            )}
            <h3>Кабели и переходники</h3>
            {leads.map((l) => (
              <Quantity
                key={l}
                label={cables[l][0]}
                max={32}
                value={kit.stock[l]}
                onSet={(v) => adjust({ stock: { ...kit.stock, [l]: v } })}
              />
            ))}
            <small>
              Длинный TS нужен между приборами. Короткий патч соединяет соседние педали на одной доске.
            </small>
            <div className="wn-special">
              {plan?.gear.includes('headset') && (
                <label>
                  <input
                    type="checkbox"
                    checked={kit.smallPlug}
                    onChange={(e) => adjust({ smallPlug: e.currentTarget.checked })}
                  />
                  Наушники 3,5 мм, выход 6,35 мм
                </label>
              )}
              {plan && requiresMic(plan.route) && (
                <label>
                  <input
                    type="checkbox"
                    checked={kit.needs48}
                    onChange={(e) => adjust({ needs48: e.currentTarget.checked })}
                  />
                  Микрофону по паспорту нужны 48 В
                </label>
              )}
            </div>
            <button
              type="button"
              className="wn-show"
              onClick={() => document.getElementById('connections')?.scrollIntoView()}
            >
              К схеме ↓
            </button>
          </section>
          <div className="wn-sheet" id="connections">
            {plan ? (
              <section aria-labelledby="route-label">
                <div className="wn-map">
                  <div className="wn-tag">{kit.route === 'auto' ? 'Подбор по списку' : 'Выбранный способ'}</div>
                  <h2 id="route-label">{paths[plan.route]}</h2>
                  <p className="wn-road">
                    {sources[kit.source]} · {goals[kit.goal]}
                  </p>
                  <ol>
                    {plan.runs.map((r, i) => (
                      <Wire key={i} row={r} index={i} />
                    ))}
                  </ol>
                  <p className="wn-safe">
                    До подключения убавьте громкость и сверьте маркировку гнёзд. Совпадение формы разъёма не
                    гарантирует совместимость.
                  </p>
                </div>
                {plan.cautions.map((t, i) => (
                  <p className="wn-warning" key={i}>
                    {t}
                  </p>
                ))}
                <div className="wn-check" data-complete={planReady}>
                  <p className="wn-tag" role="status">
                    {planReady ? 'По списку всё есть' : 'Ещё нужно сверить'}
                  </p>
                  <h2>Что понадобится</h2>
                  {planReady && (
                    <p>
                      Все выбранные позиции отмечены. Проверьте уровни сигнала и питание в руководствах к
                      устройствам.
                    </p>
                  )}
                  {plan.missing.length > 0 && (
                    <div className="wn-need">
                      <h3>Оборудование</h3>
                      <ul>
                        {plan.missing.map((id) => (
                          <li key={id}>
                            {devices[id]}
                            {plan.ports.some((p) => ports[p].of === id) && (
                              <span>
                                {plan.ports
                                  .filter((p) => ports[p].of === id)
                                  .map((p) => ports[p].label)
                                  .join(' · ')}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {plan.shortPedals > 0 && (
                    <p>
                      Для этой цепи недостаёт педалей — {plan.shortPedals}. Можно уменьшить их число в схеме.
                    </p>
                  )}
                  {portsToCheck.length > 0 && (
                    <div className="wn-need">
                      <h3>Сверьте с инструкцией</h3>
                      <p>Если такого разъёма нет, выберите другой способ подключения.</p>
                      <ul>
                        {portsToCheck.map((p) => (
                          <li key={p}>
                            {devices[ports[p].of]} · {ports[p].label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <h3>{missingLeads.length ? 'Недостающие кабели и переходники' : 'Кабели в схеме'}</h3>
                  <div className="wn-cables">
                    {leads
                      .filter((l) => plan.cables[l])
                      .map((id) => (
                        <div key={id} data-lead={id} data-lack={plan.short[id]}>
                          <div>
                            <b>{cables[id][0]}</b>
                            <small>{cables[id][1]}</small>
                          </div>
                          <div>
                            <b>{plan.short[id] ? 'Не хватает · ' + plan.short[id] : 'Есть ✓'}</b>
                            <small>
                              Нужно {plan.cables[id]} · есть {kit.stock[id]}
                            </small>
                          </div>
                        </div>
                      ))}
                  </div>
                  {choices.length > 1 && (
                    <div className="wn-other">
                      <h3>Другие варианты</h3>
                      {choices
                        .filter((r) => r.route !== plan.route)
                        .map((r) => (
                          <button
                            key={r.route}
                            type="button"
                            onClick={() => {
                              adjust({ route: r.route });
                              document.getElementById('connections')?.scrollIntoView();
                            }}
                          >
                            <span>{paths[r.route]} ↗</span>
                            <small>{toTry(r)}</small>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
                <div className="wn-check wn-settings">
                  <h2>Первая проба</h2>
                  <ol>
                    {plan.settings.map((text, i) => (
                      <li key={i}>{text}</li>
                    ))}
                  </ol>
                </div>
              </section>
            ) : (
              <div className="wn-impossible">
                <h2>У гитары нет выхода под кабель</h2>
                <p>
                  Для записи или усиления корпуса понадобится микрофон. Чтобы использовать педали, нужен
                  подходящий звукосниматель с выходом. Если он уже установлен, смените тип инструмента.
                </p>
                <button type="button" onClick={() => adjust({ goal: 'mic' })}>
                  Записать микрофоном →
                </button>
                <button type="button" onClick={() => adjust({ goal: 'group' })}>
                  Через пульт →
                </button>
              </div>
            )}
            <div className="wn-tools">
              <button
                type="button"
                className="wn-save"
                disabled={!plan}
                onClick={() =>
                  notify(
                    storeLocal(key, kit)
                      ? 'Схема сохранена в этом браузере.'
                      : 'Запись в браузере недоступна. Скачайте схему.',
                  )
                }
              >
                Сохранить здесь
              </button>
              <button
                type="button"
                onClick={() => {
                  const saved = readLocal<unknown>(key, undefined);
                  if (saved) {
                    set(restoreKit(saved));
                    show('');
                    clearExample();
                    notify('Открыта сохранённая схема.');
                  } else notify('В этом браузере пока нет сохранённой схемы.');
                }}
              >
                Открыть сохранённую
              </button>
              {plan && (
                <>
                  <button type="button" onClick={() => download(kit, plan)}>
                    Скачать TXT ↓
                  </button>
                  <button type="button" onClick={() => window.print()}>
                    Печать
                  </button>
                </>
              )}
            </div>
            <div className="wn-message" role="status">
              {message}
            </div>
            <aside className="wn-next">
              <a href="/school/sound/#kit">Выбрать первый комплект ↗</a>
              <a href="/school/rig/?room=1">Послушать эффекты в 3D ↗</a>
              <a href="/lessons/cables-01/">Разъёмы и кабели ↗</a>
            </aside>
          </div>
        </div>
        <p className="wn-credit">
          Фрагмент фотографии в шапке ·{' '}
          <a href={photo.href} target="_blank" rel="noreferrer">
            {photo.author}, Wikimedia Commons
          </a>{' '}
          ·{' '}
          <a href={photo.terms} target="_blank" rel="noreferrer">
            {photo.license}
          </a>
        </p>
      </div>
    </div>
  );
}
