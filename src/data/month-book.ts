export const monthFile = '/handouts/first-month.pdf';
export const dayPage = (day: number) => 5 + (day - 1) * 2;
export const monthSheets = dayPage(30) + 1;
