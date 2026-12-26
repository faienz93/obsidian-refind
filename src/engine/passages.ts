import { escapeRegExp } from './escapeRegExp';

export const OCCURRENCE_CONTEXT_WORDS = 5;

export interface Span {
  start: number;
  end: number;
}

/** A span of a line, marked when it is a searched word that came along with what the query asked for. */
export interface LineSpan extends Span {
  occurrence?: boolean;
}

export interface Window<S extends Span> {
  text: string;
  spans: S[];
  cutStart: boolean;
  cutEnd: boolean;
}

export function windowsAround<S extends Span>(lineText: string, spans: S[]): Array<Window<S>> {
  if (spans.length === 0) return [];

  const tokens = matchSpans(lineText, /\S+/g);
  const windows: Array<{ from: number; to: number; spans: S[] }> = [];

  for (const span of spans) {
    const first = tokens.findIndex((t) => t.end > span.start);
    let last = first;

    while (last + 1 < tokens.length && tokens[last + 1].start < span.end) last++;
    const from = Math.max(0, first - OCCURRENCE_CONTEXT_WORDS);
    const to = Math.min(tokens.length - 1, last + OCCURRENCE_CONTEXT_WORDS);
    const previous = windows[windows.length - 1];

    if (previous && from <= previous.to + 1) {
      previous.to = Math.max(previous.to, to);
      previous.spans.push(span);
    } else {
      windows.push({ from, to, spans: [span] });
    }
  }

  return windows.map(({ from, to, spans: inWindow }) => {
    const offset = tokens[from].start;

    return {
      text: lineText.slice(offset, tokens[to].end),
      spans: inWindow.map((span) => ({ ...span, start: span.start - offset, end: span.end - offset })),
      cutStart: from > 0,
      cutEnd: to < tokens.length - 1,
    };
  });
}

export function matchSpans(lineText: string, pattern: RegExp): Span[] {
  return [...lineText.matchAll(pattern)].map((m) => ({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
}

/** One case-insensitive pattern for all the words, longest first so a word wins over its own prefix. */
export function wordsPattern(words: string[]): RegExp | null {
  const alternatives = words
    .filter((word) => word.length > 0)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);

  return alternatives.length > 0 ? new RegExp(alternatives.join('|'), 'gi') : null;
}
