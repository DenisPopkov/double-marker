// Also used by the offline shelf, which should not load the whole lesson catalogue.
export const workbookTocPages = (count: number) => Math.ceil(count / 21);
export const workbookRevision = 3;
export const pagesPerLesson = 3;
export const workbookStart = (count: number, index: number) =>
  2 + workbookTocPages(count) + pagesPerLesson * index;
