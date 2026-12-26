import { codeIn, InlineCode } from '../code';
import { LineSpan, matchSpans, windowsAround, wordsPattern } from '../passages';
import { asksForAnyCode, matchesBlock, matchesInline } from './CodeFilter';
import { CodeCriterion } from './types';

export const MAX_CODE = 2;

export const MAX_CODE_LINES = 3;

/** A fenced block the code filter asked for, its lines without the fences. */
export interface CodeBlockText {
  kind: 'block';
  /** Line of the opening fence. */
  line: number;
  language: string;
  text: string;
  occurrences: Array<[number, number]>;
}

/**
 * A passage of a note around inline code, never longer than its line. The backticks of every inline
 * code on the line are left out of `text`.
 */
export interface InlineCodePassage {
  kind: 'inline';
  line: number;
  text: string;
  code: Array<[number, number]>;
  occurrences: Array<[number, number]>;
  cutStart: boolean;
  cutEnd: boolean;
}

export type CodeText = CodeBlockText | InlineCodePassage;

export interface FoundCode {
  text: CodeText;
  /** Every line of the note it covers, fences included. */
  lines: number[];
}

/** The code the criterion asks for, in reading order, with the searched words inside it. */
export function codeTextsIn(lines: string[], criterion: CodeCriterion, words: string[], maxLines: number): FoundCode[] {
  const { blocks, inline } = codeIn(lines.join('\n'));
  // The word the criterion looks for inside the code is marked like a searched word.
  const pattern = wordsPattern(criterion.word ? [...words, criterion.word] : words);
  const blockTexts = blocks
    .filter((block) => matchesBlock(block, criterion))
    .map(
      (block): FoundCode => ({
        text: {
          kind: 'block',
          line: block.start,
          language: block.language,
          ...blockLinesShown(block.text, pattern, maxLines),
        },
        lines: Array.from({ length: block.end - block.start + 1 }, (_, i) => block.start + i),
      })
    );
  const inlineTexts = asksForAnyCode(criterion)
    ? inlinePassagesIn(lines, inline, criterion, pattern).map((text): FoundCode => ({ text, lines: [text.line] }))
    : [];

  return [...blockTexts, ...inlineTexts].sort((a, b) => a.text.line - b.text.line);
}

/**
 * At most `maxLines` lines of a block, from the first one holding a searched word, so a word deep in a
 * long block is not left below what an Item shows. Near the end of the block the lines fill upwards.
 */
function blockLinesShown(
  text: string,
  pattern: RegExp | null,
  maxLines: number
): { text: string; occurrences: Array<[number, number]> } {
  const spans = pattern ? matchSpans(text, pattern) : [];
  const blockLines = text.split('\n');

  if (blockLines.length <= maxLines) {
    return { text, occurrences: spans.map((m): [number, number] => [m.start, m.end]) };
  }

  const firstWordLine = spans.length > 0 ? text.slice(0, spans[0].start).split('\n').length - 1 : 0;
  const firstLine = Math.min(firstWordLine, blockLines.length - maxLines);
  const start = blockLines.slice(0, firstLine).reduce((offset, line) => offset + line.length + 1, 0);
  const shown = blockLines.slice(firstLine, firstLine + maxLines).join('\n');

  return {
    text: shown,
    occurrences: spans
      .filter((m) => m.start >= start && m.end <= start + shown.length)
      .map((m): [number, number] => [m.start - start, m.end - start]),
  };
}

/**
 * The inline code the criterion asks for, with context, the backticks of every inline code on its line
 * left out; the searched words come along.
 */
function inlinePassagesIn(
  lines: string[],
  inline: InlineCode[],
  criterion: CodeCriterion,
  pattern: RegExp | null
): InlineCodePassage[] {
  const byLine = new Map<number, InlineCode[]>();

  for (const found of inline) {
    byLine.set(found.line, [...(byLine.get(found.line) ?? []), found]);
  }

  return [...byLine].flatMap(([line, onLine]) => {
    let text = '';
    let pos = 0;
    const spans: LineSpan[] = [];

    for (const found of onLine) {
      text += lines[line].slice(pos, found.start);

      const start = text.length;

      text += found.text;

      if (matchesInline(found, criterion)) spans.push({ start, end: text.length });

      pos = found.end;
    }

    text += lines[line].slice(pos);

    if (spans.length === 0) return [];

    const words: LineSpan[] = pattern ? matchSpans(text, pattern).map((span) => ({ ...span, occurrence: true })) : [];

    return windowsAround(
      text,
      [...spans, ...words].sort((a, b) => a.start - b.start)
    ).map((window) => ({
      kind: 'inline',
      line,
      text: window.text,
      code: window.spans.filter((span) => !span.occurrence).map((span): [number, number] => [span.start, span.end]),
      occurrences: window.spans
        .filter((span) => span.occurrence)
        .map((span): [number, number] => [span.start, span.end]),
      cutStart: window.cutStart,
      cutEnd: window.cutEnd,
    }));
  });
}
