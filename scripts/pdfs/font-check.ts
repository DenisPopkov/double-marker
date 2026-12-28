import { PDFArray, PDFDict, PDFName, type PDFDocument, PDFStream } from 'pdf-lib';
// Type 3 glyphs are vector outlines in CharProcs. Composite fonts carry
// a subset in the descriptor of the descendant font.
export function verifyFonts(doc: PDFDocument, id: string) {
  let count = 0;
  const name = PDFName.of;
  for (const [, item] of doc.context.enumerateIndirectObjects()) {
    if (!(item instanceof PDFDict) || item.get(name('Type')) !== name('Font')) continue;
    const sub = item.get(name('Subtype'));
    if (sub === name('CIDFontType0') || sub === name('CIDFontType2')) continue;
    const font = String(item.get(name('BaseFont')) ?? sub);
    const unicode = item.lookup(name('ToUnicode'));
    if (!(unicode instanceof PDFStream) || !unicode.getContentsSize())
      throw Error(id + ' · в шрифте нет таблицы Unicode ' + font);
    if (sub === name('Type3')) {
      const glyphs = item.lookup(name('CharProcs'), PDFDict);
      if (!glyphs.keys().length || glyphs.keys().some((k) => !(glyphs.lookup(k) instanceof PDFStream)))
        throw Error(id + ' · нет векторных контуров ' + font);
    } else {
      const faces =
        sub === name('Type0')
          ? item
              .lookup(name('DescendantFonts'), PDFArray)
              .asArray()
              .map((x) => doc.context.lookup(x, PDFDict))
          : [item];
      if (!faces.length) throw Error(id + ' · нет вложенных шрифтов ' + font);
      for (const face of faces) {
        const desc = face.lookup(name('FontDescriptor'), PDFDict);
        if (
          !['FontFile', 'FontFile2', 'FontFile3'].some((k) => {
            const f = desc.lookup(name(k));
            return f instanceof PDFStream && f.getContentsSize() > 0;
          })
        )
          throw Error(id + ' · не встроен шрифт ' + font);
      }
    }
    count++;
  }
  if (!count) throw Error('Нет выделяемого текста ' + id);
  return count;
}
