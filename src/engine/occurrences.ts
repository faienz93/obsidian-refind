import { escapeRegExp } from './escapeRegExp';
import { TaskLine } from './ResultData';
import { Highlight, highlightsIn, matchesHighlight } from './search-filters/HighlightFilter';
import { codeIn, InlineCode } from './code';
import { asksForAnyCode, matchesBlock, matchesInline } from './search-filters/CodeFilter';
import { HighlightColour, HighlightCriterion, CodeCriterion } from './search-filters/types';

export const OCCURRENCE_CONTEXT_WORDS = 5;

export const MAX_TASK_LINES = 3;

export const MAX_HIGHLIGHTS = 3;

export const MAX_CODE = 2;

export const MAX_CODE_LINES = 3;

/** One passage of a note around one or more searched words, never longer than its line. */
export interface Passage {
  line: number;
  text: string;
  highlights: Array<[number, number]>;
  cutStart: boolean;
  cutEnd: boolean;
}

export interface TaskText {
  done: boolean;
  text: string;
  highlights: Array<[number, number]>;
}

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

/**
 * The text a Body draws from a note: its Highlights, its code, its task lines and its Occurrences,
 * in this order, never the same line twice.
 */
export interface BodyText {
  highlights: HighlightPassage[];
  /** Highlights left out after the first `maxHighlights`, counted one by one, not by passage. */
  hiddenHighlights: number;
  code: CodeText[];
  /** Code left out after the first `maxCode`. */
  hiddenCode: number;
  passages: Passage[];
  tasks: TaskText[];
  hiddenTasks: number;
}

interface Span {
  start: number;
  end: number;
}

export function findOccurrences(text: string, words: string[]): Passage[] {
  return passagesIn(text.split('\n'), wordsPattern(words));
}

export function bodyText(
  content: string,
  words: string[],
  taskLines: TaskLine[],
  highlight?: HighlightCriterion,
  code?: CodeCriterion,
  {
    maxTasks = MAX_TASK_LINES,
    maxHighlights = MAX_HIGHLIGHTS,
    maxCode = MAX_CODE,
    maxCodeLines = MAX_CODE_LINES,
  }: { maxTasks?: number; maxHighlights?: number; maxCode?: number; maxCodeLines?: number } = {}
): BodyText {
  const lines = content.split('\n');
  const pattern = wordsPattern(words);
  const allHighlights = highlight ? highlightPassagesIn(lines, highlight, pattern) : [];
  const shownHighlights = firstHighlights(allHighlights, maxHighlights);
  const allHighlightLines = new Set(allHighlights.map((passage) => passage.line));
  // A line with a Highlight is shown as one, inline code and all.
  const allCode = code
    ? codeTextsIn(lines, code, words, maxCodeLines).filter(
        (found) => !found.lines.some((line) => allHighlightLines.has(line))
      )
    : [];
  const shownCode = allCode.slice(0, maxCode);
  const highlightOrCodeLines = new Set([
    ...shownHighlights.map((passage) => passage.line),
    ...shownCode.flatMap((found) => found.lines),
  ]);
  const taskLinesLeft = taskLines.filter((task) => !highlightOrCodeLines.has(task.line));
  const shown = taskLinesLeft.slice(0, maxTasks);
  // Every matching Highlight or code line, shown or counted in "+N": an Occurrence there would show
  // it raw, `==` or backticks and all.
  const shownLineNumbers = new Set([
    ...allHighlightLines,
    ...allCode.flatMap((found) => found.lines),
    ...shown.map((task) => task.line),
  ]);
  const tasks = shown
    .map((task) => {
      const text = taskText(lines[task.line] ?? '');
      const highlights = pattern ? matchSpans(text, pattern).map((m): [number, number] => [m.start, m.end]) : [];

      return { done: task.done, text, highlights };
    })
    .filter((task) => task.text.length > 0);

  return {
    highlights: shownHighlights,
    hiddenHighlights: countHighlights(allHighlights) - countHighlights(shownHighlights),
    code: shownCode.map((found) => found.text),
    hiddenCode: allCode.length - shownCode.length,
    passages: passagesIn(lines, pattern).filter((p) => !shownLineNumbers.has(p.line)),
    tasks,
    hiddenTasks: taskLinesLeft.length - shown.length,
  };
}

/** The passages that start before `max` Highlights are shown: the last one may hold a few more. */
function firstHighlights(passages: HighlightPassage[], max: number): HighlightPassage[] {
  const shown: HighlightPassage[] = [];
  let count = 0;

  for (const passage of passages) {
    if (count >= max) break;

    shown.push(passage);
    count += passage.highlights.length;
  }

  return shown;
}

interface FoundCode {
  text: CodeText;
  /** Every line of the note it covers, fences included. */
  lines: number[];
}

/** The code the criterion asks for, in reading order, with the searched words inside it. */
function codeTextsIn(lines: string[], criterion: CodeCriterion, words: string[], maxLines: number): FoundCode[] {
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

function countHighlights(passages: HighlightPassage[]): number {
  return passages.reduce((sum, passage) => sum + passage.highlights.length, 0);
}

interface LineSpan extends HighlightSpan {
  occurrence?: boolean;
}

/**
 * The Highlights the criterion asks for, with context, in reading order. The searched words on their
 * lines come along, marked as Occurrences: the line is never shown again as one.
 */
function highlightPassagesIn(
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
    const lineSpans: LineSpan[] = [...spans, ...words].sort((a, b) => a.start - b.start);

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

function passagesIn(lines: string[], pattern: RegExp | null): Passage[] {
  if (!pattern) return [];

  return lines.flatMap((lineText, line) =>
    windowsAround(lineText, matchSpans(lineText, pattern)).map((window) => ({
      line,
      text: window.text,
      highlights: window.spans.map((span): [number, number] => [span.start, span.end]),
      cutStart: window.cutStart,
      cutEnd: window.cutEnd,
    }))
  );
}

interface Window<S extends Span> {
  text: string;
  spans: S[];
  cutStart: boolean;
  cutEnd: boolean;
}

function windowsAround<S extends Span>(lineText: string, spans: S[]): Array<Window<S>> {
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

function taskText(lineText: string): string {
  return lineText.replace(/^\s*(?:[-*+]|\d+\.)\s*\[.\]\s*/, '').trim();
}

function matchSpans(lineText: string, pattern: RegExp): Span[] {
  return [...lineText.matchAll(pattern)].map((m) => ({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
}

/** One case-insensitive pattern for all the words, longest first so a word wins over its own prefix. */
function wordsPattern(words: string[]): RegExp | null {
  const alternatives = words
    .filter((word) => word.length > 0)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);

  return alternatives.length > 0 ? new RegExp(alternatives.join('|'), 'gi') : null;
}
