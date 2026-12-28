import { useId, useState } from 'react';
import { skills, type Profile } from './profile';
import type { StudentShelf } from './plan';

type Skill = keyof typeof skills;
type Step = [id: string, goal: string];
type Routes = Record<Skill, Step[]>;
type Entry = { id: string; goal: string; title: string; href: string };
const instruments: Partial<Record<Profile['instrument'], Step>> = {
  acoustic: ['p24', 'Сыграть первые аккорды на акустике'],
  electric: ['p25', 'Извлечь чистый звук на электрогитаре'],
  classical: ['p26', 'Чередовать пальцы на нейлоновых струнах'],
};
const branches: Routes = {
  technique: [
    ['p01', 'Извлечь чистую ноту'],
    ['p05', 'Перенести её в другую позицию'],
    ['p09', 'Связать аппликатуры'],
    ['p22', 'Изменить артикуляцию'],
    ['p27', 'Прижать две струны одним пальцем'],
    ['p28', 'Соединить бас с мелодией'],
    ['p36', 'Согласовать прижим и удар'],
    ['p37', 'Связать ноты без повторного щипка'],
    ['p38', 'Попасть в высоту подтяжкой'],
    ['p39', 'Перенести фразу в другой строй'],
    ['p41', 'Освоить дополнительные басовые струны'],
  ],
  rhythm: [
    ['p02', 'Сохранить пульс в паузе'],
    ['p07', 'Сыграть без подсказки'],
    ['p19', 'Собрать рифф'],
    ['p18', 'Развести ритм двух партий'],
    ['p30', 'Сменить плотность в припеве'],
    ['p31', 'Чередовать два вида галопа'],
    ['p32', 'Выделить слабые доли'],
    ['p35', 'Сосчитать неравные группы'],
    ['p43', 'Совпасть с басистом'],
    ['p44', 'Закончить номер по общему знаку'],
  ],
  ear: [
    ['p01', 'Найти унисон'],
    ['p04', 'Узнать интервал'],
    ['p08', 'Услышать ступень'],
    ['p15', 'Предсказать смену аккорда'],
    ['p38', 'Сверить высоту подтяжки с целью'],
    ['p29', 'Различить две терции'],
    ['p13', 'Услышать смену ладового центра'],
  ],
  theory: [
    ['p06', 'Собрать трезвучие'],
    ['p20', 'Подобрать аккорд с нужным верхом'],
    ['p10', 'Связать функции'],
    ['p12', 'Удержать общий голос'],
    ['p03', 'Перенести последовательность в другую тональность'],
    ['p11', 'Проверить звучащий аккорд с каподастром'],
    ['p16', 'Обогатить гармонию'],
    ['p42', 'Превратить мотив в целую пьесу'],
  ],
  sound: [
    ['sound-01', 'Объяснить возникновение звука'],
    ['guitars-06', 'Выбрать звукосниматель'],
    ['amps-05', 'Отстроить усилитель'],
    ['processors-08', 'Уменьшить задержку при записи'],
    ['p47', 'Проверить состояние гитары'],
    ['p48', 'Собрать цепь оборудования'],
    ['p45', 'Записать чистый дубль'],
    ['p46', 'Свести две партии и проверить экспорт'],
  ],
  improv: [
    ['p14', 'Связать две позиции'],
    ['p13', 'Удержать ладовый центр'],
    ['p23', 'Попасть в звуки аккорда'],
    ['p17', 'Ответить партнёру'],
    ['p29', 'Сыграть оборот из двенадцати тактов'],
    ['p30', 'Встроить соло в рифф'],
    ['p33', 'Провести линию через смены аккордов'],
    ['p34', 'Развить мелодию секвенцией'],
  ],
};
const bass: Routes = {
  technique: [
    ['p40', 'Настроить бас и чередовать два пальца'],
    ['p02', 'Прохлопать ритм и перенести его на одну струну'],
    ['p43', 'Сыграть партию вместе с гитарой'],
    ['p44', 'Проверить вход и остановку на сцене'],
  ],
  rhythm: [
    ['p02', 'Отсчитать паузу в четыре доли'],
    ['p40', 'Связать бас с бочкой'],
    ['p07', 'Проверить синкопу'],
    ['p32', 'Добавить короткие ритмические ответы'],
    ['p35', 'Сохранить пульс при смене размера'],
    ['p43', 'Совпасть с группой'],
  ],
  ear: [
    ['p40', 'Сравнить бас и гитару в разных октавах'],
    ['p04', 'Узнать расстояние между звуками'],
    ['p15', 'Снять нижнюю партию на слух'],
    ['p08', 'Найти опорную ступень'],
  ],
  theory: [
    ['p40', 'Провести бас по звукам аккорда'],
    ['p08', 'Услышать роль ступени'],
    ['p10', 'Сменить бас под одним аккордом'],
    ['p12', 'Найти септиму в нижнем голосе'],
    ['p42', 'Написать самостоятельную линию баса'],
  ],
  sound: [
    ['p40', 'Получить чистый басовый сигнал'],
    ['sound-01', 'Услышать колебания струны'],
    ['amps-05', 'Сравнить входное и выходное усиление'],
    ['p48', 'Проверить путь сигнала'],
    ['p45', 'Записать дорожку баса'],
    ['p46', 'Сопоставить бас с остальной записью'],
  ],
  improv: [
    ['p40', 'Связать аккорды шагающим басом'],
    ['p15', 'Распознать ноту в басу'],
    ['p29', 'Сохранить форму блюза'],
    ['p33', 'Вести линию по аккордовым тонам'],
  ],
};

export function skillRoute(
  branch: Skill,
  shelf: StudentShelf,
  instrument: Profile['instrument'] = 'none',
): Entry[] {
  const steps = [...(instrument === 'bass' ? bass : branches)[branch]];
  const first = instruments[instrument];
  if (branch === 'technique' && first) steps.splice(1, 0, first);
  const entries = new Map([...shelf.books, ...shelf.lessons].map((item) => [item.id, item]));
  return steps.flatMap(([id, goal]) => {
    const target = entries.get(id);
    return target ? [{ id, goal, title: target.title, href: target.href }] : [];
  });
}

export function SkillMap({
  shelf,
  done,
  initial,
  instrument = 'none',
  level = 0,
}: {
  shelf: StudentShelf;
  done: Set<string>;
  initial: Skill;
  instrument?: Profile['instrument'];
  level?: Profile['level'];
}) {
  const [choice, set] = useState<Skill>();
  const [expanded, show] = useState(level >= 2);
  const branch = choice ?? initial;
  const listId = useId();
  const route = skillRoute(branch, shelf, instrument);
  const next = route.findIndex((item) => !done.has(item.id));
  const short = Math.max(4, next + 1);
  const visible = expanded ? route : route.slice(0, short);
  return (
    <section className="dm-map">
      <h3>Карта навыков</h3>
      <p className="dm-caption">
        Отметка появляется после завершения книги или урока. Выбирайте нужные шаги в любом порядке.
      </p>
      <div className="dm-options">
        {(Object.keys(skills) as Skill[]).map((key) => {
          const steps = skillRoute(key, shelf, instrument);
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                set(key);
                show(level >= 2);
              }}
              aria-pressed={key === branch}
            >
              {skills[key]} · {steps.filter((item) => done.has(item.id)).length}/{steps.length}
            </button>
          );
        })}
      </div>
      <ol id={listId}>
        {visible.map(({ id, goal, href, title }, i) => (
          <li key={id} data-achieved={done.has(id)} aria-current={next === i ? 'step' : undefined}>
            <span aria-hidden="true">{done.has(id) ? '✓' : i + 1}</span>
            <a href={href}>
              <b>{goal} ↗</b>
              <small>
                {done.has(id) ? 'Пройдено · ' : next === i ? 'Следующая ступень · ' : ''}
                {title}
              </small>
            </a>
          </li>
        ))}
      </ol>
      {route.length > short && (
        <button
          className="dm-under"
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => show(!expanded)}
        >
          {expanded ? 'Свернуть маршрут' : 'Весь маршрут · ' + route.length}
        </button>
      )}
    </section>
  );
}
