// Only editorial text goes through this projection. Keep notes, searches, stored
// highlight positions, audio IDs and answer values in their original coordinates.
type Change = { source: number; display: number; old: string; next: string };
const side =
  /(?<![а-яё])(?:(?:лев|прав)(?:ая|ой|ую|ым|ый|ом|ое|ого|ых|ому|ые|ее|ша|ши|шу|шей|ше)|слева|справа|влево|вправо|направо)(?![а-яё])/giu;
const switchSide: Record<string, string> = {
  слева: 'справа',
  справа: 'слева',
  влево: 'вправо',
  вправо: 'влево',
  направо: 'налево',
};
function paired(word: string) {
  const lower = word.toLowerCase();
  const next =
    switchSide[lower] ?? (lower.startsWith('прав') ? 'лев' + lower.slice(4) : 'прав' + lower.slice(3));
  return lower === word ? next : next[0].toUpperCase() + next.slice(1);
}
function referent(old: string, before: string, after: string) {
  // These passages intentionally compare both arrangements. The piano, stereo
  // channels, clock positions and the order of multiple panels stay as printed.
  if (
    /(?:на фортепиано|если щиплет|при игре|в праворукой посадке это|у правши гриф обычно смотрит влево, а) $/iu.test(
      before,
    )
  )
    return false;
  if (/^(?: держите по одной форме| равна примерно 648| границы на треть остаётся)/iu.test(after)) return true;
  if (/Струны идут $/iu.test(before) && after.startsWith(' направо от шестой к первой')) return true;
  if (/Струны идут слева $/iu.test(before) && after.startsWith(' от шестой к первой')) return true;
  if (/^(лев|прав)/iu.test(old)) {
    if (
      /^\s+(?:рук[аеуио]|ладон|кист|предплеч|запяст|плеч|локт|палец можно оставить|щипков в 0 h)/iu.test(after)
    ) {
      return !/левая и $/iu.test(before);
    }
    return (
      /(?:восходящем легато|затем D|движений|пальца|палец|щипков|щипка|удар|по колену нижний ритм,|один вариант|в обеих парах извлекает|на G4 работает|зато) $/iu.test(
        before,
      ) ||
      /^(?: по столу| извлекает E4| меняйте высоты| решайте, будет ли| две\. Поменяйте роли| или наоборот| предстоит смена| — начала басовых нот)/iu.test(
        after,
      ) ||
      (/(?:на 3|на 4|на 5) $/iu.test(before) && /обе руки молчат/iu.test(before + after))
    );
  }
  return (
    (/(?:На условном рисунке гриф|От вала|нижний порожки и закрепляется|От подставки|к грифу|Подставка на деке|возле головки|Круглая часть корпуса|Вид вдоль струн, третья|Уход наверх|На схеме|Подпишите) $/iu.test(
      before,
    ) &&
      /^(?:\. Свободный конец| струна проходит|\.?$| к грифу|\. У подставки|\. Струны проходят|, узел датчика|, вторая| после движения к | показано седло| расстояние от верхнего)/iu.test(
        after,
      )) ||
    /(?:показано седло,|третья слева, вторая|от верхнего порожка,) $/iu.test(before) ||
    /^ головка, затем гриф и корпус/iu.test(after) ||
    /Срез вдоль струн, дека внизу\. Уход наверх $/iu.test(before)
  );
}
function project(text: string) {
  const changes: Change[] = [];
  let delta = 0;
  const value = text.replace(side, (old: string, source: number) => {
    const before = text.slice(0, source),
      after = text.slice(source + old.length);
    if (
      !referent(old, before, after) &&
      !(/используйте именно $/iu.test(before) && after.startsWith(' отрезок на своей схеме'))
    )
      return old;
    const next = paired(old);
    changes.push({ source, display: source + delta, old, next });
    delta += next.length - old.length;
    return next;
  });
  return { value, changes };
}
export function leftText(text: string) {
  return project(text).value;
}
export function written(text: string, left: boolean) {
  const { value, changes } = left ? project(text) : { value: text, changes: [] };
  function convert(offset: number, reverse: boolean) {
    let delta = 0;
    for (const c of changes) {
      const [start, end, from, to] = reverse
        ? [c.display, c.source, c.next.length, c.old.length]
        : [c.source, c.display, c.old.length, c.next.length];
      if (offset <= start) break;
      if (offset < start + from) return end + Math.round(((offset - start) * to) / from);
      delta += to - from;
    }
    return offset + delta;
  }
  return {
    value,
    source: (at: number) => convert(at, true),
    display: (at: number) => convert(at, false),
    slice: (a: number, b = text.length) => value.slice(convert(a, false), convert(b, false)),
  };
}
