export type Cell = string | number;
function cell(value: Cell) {
  const raw = String(value)
    .replace(/[\r\n]+/g, ' ')
    .trim();
  if (/^[=+@-]/.test(raw)) throw Error('Недопустимая формула в CSV');
  return '"' + raw.replaceAll('"', '""') + '"';
}

export function csv(rows: Cell[][]) {
  if (!rows.length || rows.some((row) => row.length !== rows[0].length))
    throw Error('Проверьте число ячеек в таблице');
  return '\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n') + '\r\n';
}
