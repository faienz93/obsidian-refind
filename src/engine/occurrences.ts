import { CodeText, codeTextsIn, MAX_CODE, MAX_CODE_LINES } from './search-filters/codeTexts';
import {
  countHighlights,
  firstHighlights,
  HighlightPassage,
  highlightPassagesIn,
  MAX_HIGHLIGHTS,
} from './search-filters/highlightPassages';
import { matchSpans, windowsAround, wordsPattern } from './passages';
import { TaskLine } from './ResultData';
import { HighlightCriterion, CodeCriterion } from './search-filters/types';

export const MAX_TASK_LINES = 3;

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

function taskText(lineText: string): string {
  return lineText.replace(/^\s*(?:[-*+]|\d+\.)\s*\[.\]\s*/, '').trim();
}
