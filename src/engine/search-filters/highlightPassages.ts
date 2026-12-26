import { LineSpan, matchSpans, windowsAround } from '../passages';
import { Highlight, highlightsIn, matchesHighlight } from './HighlightFilter';
import { HighlightColour, HighlightCriterion } from './types';

export const MAX_HIGHLIGHTS = 3;

export interface HighlightSpan {
  start: number;
  end: number;
  colour?: HighlightColour;
}

/**
 * One passage of a note around one or more Highlights the query asked for, never longer than its
 * line. The `==` marks of every Highlight on the line are left out of `text`.
 */
// TODO questo dovrebbe essere gestito tramite un file appostio degli highlights
export interface HighlightPassage {
  line: number;
  text: string;
  highlights: HighlightSpan[];
  occurrences: Array<[number, number]>;
  cutStart: boolean;
  cutEnd: boolean;
}

/**
 * The Highlights the criterion asks for, with context, in reading order. The searched words on their
 * lines come along, marked as Occurrences: the line is never shown again as one.
 */
export function highlightPassagesIn(
  lines: string[],
  criterion: HighlightCriterion,
  pattern: RegExp | null
): HighlightPassage[] {
  const byLine = new Map<number, Highlight[]>();

  for (const found of highlightsIn(lines.join('\n'))) {
    byLine.set(found.line, [...(byLine.get(found.line) ?? []), found]);
  }

  return [...byLine].flatMap(([line, onLine]) => {
    let text = '';
    let pos = 0;
    const spans: HighlightSpan[] = [];

    for (const found of onLine) {
      text += lines[line].slice(pos, found.start);

      const start = text.length;

      text += found.text;

      if (matchesHighlight(found, criterion)) spans.push({ start, end: text.length, colour: found.colour });

      pos = found.end;
    }

    text += lines[line].slice(pos);

    if (spans.length === 0) return [];

    const words: LineSpan[] = pattern ? matchSpans(text, pattern).map((span) => ({ ...span, occurrence: true })) : [];
    const lineSpans: Array<HighlightSpan & LineSpan> = [...spans, ...words].sort((a, b) => a.start - b.start);

    return windowsAround(text, lineSpans).map((window) => ({
      line,
      text: window.text,
      highlights: window.spans
        .filter((span) => !span.occurrence)
        .map((span) => ({ start: span.start, end: span.end, colour: span.colour })),
      occurrences: window.spans
        .filter((span) => span.occurrence)
        .map((span): [number, number] => [span.start, span.end]),
      cutStart: window.cutStart,
      cutEnd: window.cutEnd,
    }));
  });
}

/** The passages that start before `max` Highlights are shown: the last one may hold a few more. */
export function firstHighlights(passages: HighlightPassage[], max: number): HighlightPassage[] {
  const shown: HighlightPassage[] = [];
  let count = 0;

  for (const passage of passages) {
    if (count >= max) break;

    shown.push(passage);
    count += passage.highlights.length;
  }

  return shown;
}

export function countHighlights(passages: HighlightPassage[]): number {
  return passages.reduce((sum, passage) => sum + passage.highlights.length, 0);
}
