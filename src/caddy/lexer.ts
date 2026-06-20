export type SourceLine = {
  number: number;
  text: string;
  trimmed: string;
};

export function toSourceLines(source: string): SourceLine[] {
  return source.split(/\r?\n/).map((text, index) => ({
    number: index + 1,
    text,
    trimmed: text.trim(),
  }));
}

export function stripInlineComment(value: string): string {
  const hashIndex = value.indexOf("#");
  return hashIndex === -1 ? value.trim() : value.slice(0, hashIndex).trim();
}

export function splitWords(value: string): string[] {
  const matches = value.match(/"[^"]*"|\S+/g);
  return matches?.map((part) => part.replace(/^"|"$/g, "")) ?? [];
}
