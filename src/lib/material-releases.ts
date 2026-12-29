// The two files for each program (PDF collection and interactive course)
// move together when its workbooks change. Other URLs remain stable.
export const releaseFiles = 'https://github.com/DenisPopkov/double-marker/releases/download/';
export const schoolFiles = releaseFiles + 'school-500';
export const workbookFiles = releaseFiles + 'workbooks-3';
export const workbookProgram = (id: string) => ['first-set', 'tone-set', 'studio-set', 'all-set'].includes(id);
export const leftLibrary = workbookFiles + '/DoubleMarker-Left.zip';
