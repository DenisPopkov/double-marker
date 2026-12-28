export const programArt: Record<string, { art: string; tone: string }> = Object.fromEntries(
  [
    ['first-set', 'cut-p24', '#ffd600'],
    ['days-set', 'cut-p21', '#ff8151'],
    ['solo-set', 'cut-p38', '#8ad6cb'],
    ['acoustic-set', 'cut-p28', '#f2a0bf'],
    ['rock-set', 'cut-p30', '#f9cd42'],
    ['metal-set', 'cut-p31', '#afbdf4'],
    ['tone-set', 'cut-p48', '#f68551'],
    ['studio-set', 'cut-p45', '#b9da63'],
    ['composer-set', 'cut-p42', '#88cfe0'],
    ['all-set', 'etch-tape', '#ffd600'],
  ].map(([id, art, tone]) => [id, { art: '/assets/' + art + '.webp', tone }]),
);
