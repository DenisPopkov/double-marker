// Each spread leads to a standalone lesson on the concept being practised.
export const samples = {
  P01: [
    { title: 'Одна нота на разных струнах', link: '/lessons/notes-04/' },
    { title: 'Ля на грифе', link: '/lessons/notes-04/' },
    { title: 'Унисон', link: '/lessons/notes-04/' },
    { title: 'Октава', link: '/lessons/notes-05/' },
    { title: 'Смена струны', link: '/lessons/notes-05/' },
    { title: 'Ищем ля по памяти', link: '/lessons/notes-04/' },
    { title: 'Сверка', link: '/lessons/notes-04/' },
    { title: 'Новая опора', link: '/lessons/notes-05/' },
  ],
  P04: [
    { title: 'Две терции', link: '/lessons/notes-06/' },
    { title: 'Переход между струнами', link: '/lessons/notes-07/' },
    { title: 'Терция от ре', link: '/lessons/notes-06/' },
    { title: 'Проверка интервала', link: '/lessons/notes-06/' },
  ],
} as const;
export type BookCode = keyof typeof samples;
export const pad = (n: number) => String(n).padStart(2, '0');
