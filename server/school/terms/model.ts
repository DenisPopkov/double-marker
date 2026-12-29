export type Lexeme = [
  id: string,
  title: string,
  aliases: string,
  chapter: string,
  see: string,
  example: string,
  // Without this field reuse the exact short definition from the reader.
  brief?: string,
];
