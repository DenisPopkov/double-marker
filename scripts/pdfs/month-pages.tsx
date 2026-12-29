import React from 'react';
import QR from 'qrcode';
import { month } from '../../server/school/month';
import { preparation } from '../../src/pathway/preparation';
import { dayPage, monthSheets } from '../../src/data/month-book';
import type { MonthDay, MonthInstrument } from '../../src/school/month-model';
import { challenges } from './month-lab';
import { Plate, Strings } from './month-plates';

export const site = 'https://denispopkov.github.io/double-marker';
export const lessonLink = (day: number) => site + '/school/month/?day=' + day;
export const pad = (n: number) => String(n).padStart(2, '0');
type Photos = Record<string, string>;
type Box = { to: number; children: React.ReactNode; className?: string };
function Go({ to, children, className = '' }: Box) {
  return (
    <span className={'goto ' + className} data-goto={to}>
      {children}
    </span>
  );
}
function Badge({ src }: { src: string }) {
  return (
    <div className="brand">
      <img src={src} alt="" />
      Двойная метка
    </div>
  );
}
function Rule({ page, label, src }: { page: number; label: string; src: string }) {
  return (
    <header>
      <Badge src={src} />
      <span>{label}</span>
      <span>
        {pad(page)} / {monthSheets}
      </span>
    </header>
  );
}
function Footer({ page, children }: { page: number; children?: React.ReactNode }) {
  return (
    <footer>
      <Go to={2}>К плану занятий</Go>
      <span>{children}</span>
      {page < monthSheets ? (
        <Go to={page + 1}>{page === 3 ? 'Условные знаки' : page === 4 ? 'День 01' : 'Дальше'} →</Go>
      ) : (
        <a href={site + '/academy/'}>Карта навыков →</a>
      )}
    </footer>
  );
}
function Code({ href, label }: { href: string; label: string }) {
  const { modules } = QR.create(href, { errorCorrectionLevel: 'M' });
  let draw = '';
  for (let y = 0; y < modules.size; y++)
    for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) draw += 'M' + x + ' ' + y + 'h1v1h-1z';
  return (
    <a href={href} className="code" aria-label={label}>
      <svg
        viewBox={[-4, -4, modules.size + 8, modules.size + 8].join(' ')}
        shapeRendering="crispEdges"
        aria-label={label}
      >
        <rect x="-4" y="-4" width={modules.size + 8} height={modules.size + 8} fill="white" />
        <path d={draw} />
      </svg>
    </a>
  );
}
function BoxMark({ name, title }: { name: string; title: string }) {
  return <i className="box" data-check={name} data-label={title} />;
}
function Cover({ img }: { img: Photos }) {
  const minutes = month.reduce((sum, d) => sum + d.minutes, 0);
  return (
    <section className="cover">
      <div className="titleline">
        <Badge src={img.mark} />
        <b>Рабочая тетрадь</b>
      </div>
      <div className="art">
        <h1>
          Первые <br />
          <em>30 дней</em> <br />с гитарой
        </h1>
        <img className="hero" src={img.hero} alt="Красная электрогитара" />
        <div className="caption">
          От одного щипка
          <br />
          до своей пьесы
          <br />в восемь тактов
        </div>
      </div>
      <div className="stats">
        <div>
          <b>30</b>занятий
        </div>
        <div>
          <b>
            {Math.floor(minutes / 60)} ч {minutes % 60} мин
          </b>
          практики
        </div>
        <div>
          <b>3</b>типа гитар
        </div>
      </div>
      <div className="bottom">
        <Code label="Открыть первый месяц на сайте" href={site + '/school/month/'} />
        <div>
          <b>Занимайтесь в своём темпе</b>
          <p>
            Откройте план на второй странице. Для печати одного занятия выберите обе его страницы. В телефоне
            нажмите на QR-код, на бумаге наведите на него камеру.
          </p>
          <a href={site + '/school/month/'}>denispopkov.github.io/double-marker/school/month/</a>
        </div>
      </div>
    </section>
  );
}
function Calendar({ img }: { img: Photos }) {
  return (
    <section className="calendar">
      <Rule page={2} label="План занятий" src={img.mark} />
      <h2>Мой первый месяц</h2>
      <p className="lead">
        Нажмите на название, чтобы открыть занятие. Отмечайте день, когда получилось выполнить проверку на
        обороте. Пропущенный день можно пройти позже.
      </p>
      <div className="listline">
        <span>День</span>
        <span>Что сыграть или проверить</span>
        <span>Мин</span>
        <span>Стр.</span>
        <span>Готово</span>
      </div>
      <div className="schedule">
        {month.map(({ day, title, minutes }) => (
          <div className={'slot ' + ((day - 1) % 7 === 0 ? 'week' : '')} key={day}>
            <b>{pad(day)}</b>
            <Go to={dayPage(day)}>{title}</Go>
            <span>{minutes}</span>
            <span>
              {pad(dayPage(day))}–{pad(dayPage(day) + 1)}
            </span>
            <BoxMark name={'done-' + pad(day)} title={'Завершён день ' + day + ' · ' + title} />
          </div>
        ))}
      </div>
      <p className="endline">
        Для отметок и записей откройте тетрадь в программе с поддержкой PDF-форм. Сохраните копию после занятия.
        На сайте ведётся отдельный календарь.
      </p>
      <footer>
        <Go to={1}>Обложка</Go>
        <Go to={3}>До занятия</Go>
        <Go to={4}>Как читать схемы</Go>
        <Go to={5}>Начать →</Go>
      </footer>
    </section>
  );
}
function Prepare({ img }: { img: Photos }) {
  return (
    <section className="prepare">
      <Rule page={3} label="Перед началом" src={img.mark} />
      <h2>До первого занятия</h2>
      <p className="lead">
        Если инструмент уже у вас, начните с осмотра. Названия под каждым шагом ведут к подробному уроку на
        сайте.
      </p>
      <div className="prep">
        {preparation.map(([title, text, lesson, label, picture, alt], i) => (
          <div key={lesson}>
            {i === 0 ? (
              <img className="choice" src={img.choice} alt="Акустическая и электрогитара" />
            ) : i === 5 ? (
              <div className="tuner">
                <div>
                  ♭<span>│</span>♯
                </div>
                <strong>A2</strong>
                <small>5-я струна</small>
              </div>
            ) : (
              <img src={img[picture]} alt={alt} />
            )}
            <div>
              <h3>
                <em>{i + 1}.</em> {title}
              </h3>
              <p>{text}</p>
              <a href={site + '/lessons/' + lesson + '/'}>{label} →</a>
            </div>
          </div>
        ))}
      </div>
      <Footer page={3}>
        <a href={site + '/school/tuner/'}>Тюнер на сайте</a>
      </Footer>
    </section>
  );
}
function Language({ img }: { img: Photos }) {
  return (
    <section className="language">
      <Rule page={4} label="Условные знаки" src={img.mark} />
      <h2>Струна, лад и время</h2>
      <p className="lead">
        Номера струн одинаковы для обеих ориентаций гитары. Первая струна самая тонкая, шестая самая толстая. На
        схемах здесь читаем номера от 6 к 1.
      </p>
      <figure>
        <h4>Шесть открытых струн</h4>
        <Strings />
        <figcaption>
          Буква обозначает ноту, число рядом с буквой — октаву. Точки на грифе помогают считать лады. Номера
          ладов растут от головки к корпусу.
        </figcaption>
      </figure>
      <div className="keyline">
        <b>5 / 0</b>
        <div>
          <h3>Адрес одной ноты</h3>
          <p>
            До черты записан номер струны, после неё — лад. Для 5/0 сыграйте пятую открытой. Для 6/5 прижмите
            шестую струну на пятом ладу, рядом с пятым порожком со стороны головки грифа.
          </p>
        </div>
      </div>
      <div className="keyline">
        <b>x02210</b>
        <div>
          <h3>Форма аккорда</h3>
          <p>
            Шесть знаков идут от толстой струны к тонкой. Крестик пропускает струну, ноль оставляет её открытой.
            Остальные цифры обозначают лады. В этом примере звучат пять струн.
          </p>
        </div>
      </div>
      <div className="keyline">
        <b>0 — · 0</b>
        <div>
          <h3>Четыре доли</h3>
          <p>
            Сыграйте открытую струну на «раз». На «два» дайте ей звучать. На «три» остановите её касанием. На
            «четыре» снова извлеките звук. Подпись под каждым рисунком уточняет, что играть.
          </p>
        </div>
      </div>
      <div className="tip">
        <b>Если гитары пока нет</b>
        <p>
          Выберите задание с ритмом. Ведите пальцем по рисунку слева направо, произносите счёт и хлопайте только
          там, где начинается звук. На паузе раскройте ладони.
        </p>
      </div>
      <Footer page={4}>
        <a href={site + '/school/glossary/'}>Словарь с примерами</a>
      </Footer>
    </section>
  );
}
function Lesson({ d, mark }: { d: MonthDay; mark: string }) {
  const page = dayPage(d.day),
    tag = pad(d.day);
  return (
    <section className="lesson" data-day={d.day}>
      <Rule page={page} label={'День ' + tag + '   /   ' + d.minutes + ' мин'} src={mark} />
      <div className="lesson-top">
        <span className="num">{tag}</span>
        <h2>{d.title}</h2>
      </div>
      <p className="goal">{d.goal}</p>
      <p className="intro">{d.intro}</p>
      {!d.score && <Plate day={d} />}
      <div className="steps">
        {d.steps.map(({ minutes, text }, i) => (
          <div key={i}>
            <b>{i + 1}</b>
            <p>{text}</p>
            <aside>
              <BoxMark name={'do-' + tag + '-' + (i + 1)} title={'День ' + d.day + ', шаг ' + (i + 1)} />
              <strong>{minutes} мин</strong>
            </aside>
          </div>
        ))}
      </div>
      {d.score && <Plate day={d} />}
      <div className="companion">
        <Code href={lessonLink(d.day)} label={'Открыть день ' + d.day} />
        <div>
          <a href={lessonLink(d.day)}>Открыть день {tag} на сайте →</a>
          <p>Нажмите на код или ссылку. В занятии есть таймер и подсказки для вашего инструмента.</p>
        </div>
        <Go to={page + 1}>
          Проверить себя
          <br />
          Страница {page + 1} →
        </Go>
      </div>
      <footer>
        <Go to={2}>К плану занятий</Go>
        <span>Четыре шага · {d.minutes} мин</span>
        <Go to={4}>Условные знаки</Go>
      </footer>
    </section>
  );
}
const names: Record<MonthInstrument, string> = {
  acoustic: 'Акустическая',
  classical: 'Классическая',
  electric: 'Электрогитара',
};
function Check({ d, mark }: { d: MonthDay; mark: string }) {
  const page = dayPage(d.day) + 1;
  const [prompt, action, response] = challenges[d.day - 1];
  return (
    <section className="lab" data-day={d.day}>
      <Rule page={page} label={'День ' + pad(d.day) + '   /   Проверка'} src={mark} />
      <div className="lab-title">
        <h3>{prompt}</h3>
        <Go to={page - 1}>← К шагам</Go>
      </div>
      <p className="lead">{action}</p>
      <div className="form">
        <b>{response}</b>
        <div
          data-entry={'answer-' + pad(d.day)}
          data-label={'День ' + d.day + '. ' + response.replace(/\s+/g, ' ')}
        />
      </div>
      <h4 className="kicker">Выберите свой инструмент</h4>
      <div className="variants">
        {(Object.keys(names) as MonthInstrument[]).map((k) => (
          <div key={k}>
            <b>{names[k]}</b>
            <div>
              <p>{d.variants[k]}</p>
              {d.manuals?.[k] && <a href={d.manuals[k]!.href}>{d.manuals[k]!.title} →</a>}
            </div>
          </div>
        ))}
      </div>
      <div className="repair">
        <div>
          <b>Частая ошибка</b>
          <p>{d.mistake}</p>
        </div>
        <div>
          <b>Попробуйте так</b>
          <p>{d.fix}</p>
        </div>
      </div>
      <div className="test">
        <b>Получилось?</b>
        <p>{d.check}</p>
      </div>
      <p className="fallback">
        <b>Если пока трудно. </b>
        {d.fallback}
      </p>
      {d.day === 26 && (
        <div className="composition">
          <p>
            <b>Моя пьеса</b> · Запишите четыре доли в каждой ячейке. Например, 6/0 1/0 1/3 ·
          </p>
          <div>
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i}>
                <b>{i + 1}</b>
                <i data-entry={'bar-' + (i + 1)} data-label={'Моя пьеса. Такт ' + (i + 1) + ' из восьми'} />
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="note">
        <span>
          Дата
          <i data-entry={'date-' + pad(d.day)} data-label={'День ' + d.day + '. Дата занятия'} />
        </span>
        <span>
          Что повторить в следующий раз
          <i
            data-entry={'next-' + pad(d.day)}
            data-label={'День ' + d.day + '. Что повторить в следующий раз'}
          />
        </span>
      </div>
      <Footer page={page}>
        {d.day >= 24 && d.day !== 26 ? (
          <Go to={dayPage(26) + 1}>Моя пьеса · стр. {dayPage(26) + 1}</Go>
        ) : (
          <Go to={page - 1}>День {pad(d.day)}</Go>
        )}
      </Footer>
    </section>
  );
}
export function MonthPages({ img }: { img: Photos }) {
  return (
    <main>
      <Cover img={img} />
      <Calendar img={img} />
      <Prepare img={img} />
      <Language img={img} />
      {month.map((d) => (
        <React.Fragment key={d.day}>
          <Lesson d={d} mark={img.mark} />
          <Check d={d} mark={img.mark} />
        </React.Fragment>
      ))}
    </main>
  );
}
