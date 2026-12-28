export type Match = {
  title: string;
  label: string;
  href: string;
  id: string;
  preview: string;
  kind: 'book' | 'lesson' | 'day' | 'page' | 'issue';
  practice?: string;
};
export type SearchResult = { hits: Match[]; exact: boolean };
