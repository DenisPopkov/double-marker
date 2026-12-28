// Related books for each tool. These references only guide the links shown in a chapter.
export const tunerBooks = ['p24', 'p25', 'p26', 'p38', 'p39', 'p40', 'p41', 'p47', 'p48'];
export const drillBooks = [
  'p07',
  'p04',
  'p14',
  'p15',
  'p21',
  'p22',
  'p28',
  'p29',
  'p30',
  'p31',
  'p32',
  'p33',
  'p34',
  'p35',
  'p36',
];
export const harmonyBooks = ['p06', 'p08', 'p10', 'p12', 'p16', 'p20', 'p42'];
export const rigBooks = ['p48', 'p45', 'p46'];
export const stringBooks = ['p24', 'p25', 'p26', 'p41', 'p47', 'p48'];
export const studioBooks = ['p18', 'p19', 'p42', 'p43', 'p44', 'p45', 'p46'];
export const allBandBooks = ['p19', 'p40', 'p42', 'p43', 'p44'];
export const styleBooks = {
  acoustic: ['p24', 'p28', 'p45'],
  folk: ['p28', 'p39', 'p23'],
  bossa: ['p26', 'p28'],
  waltz: ['p26', 'p27'],
  blues: ['p29', 'p38'],
  jazz: ['p33', 'p17'],
  funk: ['p32'],
  soul: ['p32', 'p37'],
  rock: ['p30', 'p25', 'p46'],
  metal: ['p31', 'p41'],
  prog: ['p35'],
  neo: ['p34', 'p36'],
};
export const bandBooks = [...new Set([...allBandBooks, ...Object.values(styleBooks).flat()])];
