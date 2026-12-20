/** A fenced code block: its fence lines and the language its info string names ('' when none). */
export interface CodeBlock {
  /** Line of the opening fence. */
  start: number;
  /** Line of the closing fence, or the last line of the note when the block is never closed. */
  end: number;
  language: string;
  /** The lines between the fences. */
  text: string;
}

/** Inline code on one line: `start` and `end` take in its backticks, `text` leaves them out. */
export interface InlineCode {
  line: number;
  start: number;
  end: number;
  text: string;
}

export interface NoteCode {
  blocks: CodeBlock[];
  inline: InlineCode[];
}

// A fence opens with three or more backticks or tildes and closes with at least as many of the same.
const FENCE = /^(`{3,}|~{3,})/;

// Opens and closes with runs of backticks of the same length, as CommonMark reads it.
const INLINE_CODE = /(?<!`)(`+)(?!`)([^]*?)(?<!`)\1(?!`)/g;

/** The fence a line opens with, if any, and the info string after it. */
function fenceOf(lineText: string): { run: string; info: string } | null {
  const trimmed = lineText.trimStart();
  const run = FENCE.exec(trimmed)?.[1];

  return run ? { run, info: trimmed.slice(run.length) } : null;
}

/** The language a fence's info string names: its first word, in lower case. */
function languageOf(info: string): string {
  return info.trim().split(/\s+/)[0].toLowerCase();
}

/** The code in a note's content, as Obsidian draws it. */
export function codeIn(content: string): NoteCode {
  const lines = content.split('\n');
  const blocks: CodeBlock[] = [];
  const inline: InlineCode[] = [];
  let open: { start: number; fence: string; language: string } | null = null;

  lines.forEach((lineText, line) => {
    const fence = fenceOf(lineText);

    if (open) {
      const closes =
        fence && fence.run[0] === open.fence[0] && fence.run.length >= open.fence.length && fence.info.trim() === '';

      if (closes) {
        blocks.push({
          start: open.start,
          end: line,
          language: open.language,
          text: lines.slice(open.start + 1, line).join('\n'),
        });
        open = null;
      }

      return;
    }

    // A backtick fence's info string holds no backtick: "```npm```" is inline code.
    if (fence && !(fence.run[0] === '`' && fence.info.includes('`'))) {
      open = { start: line, fence: fence.run, language: languageOf(fence.info) };

      return;
    }

    for (const code of lineText.matchAll(INLINE_CODE)) {
      const start = code.index ?? 0;

      inline.push({ line, start, end: start + code[0].length, text: code[2] });
    }
  });

  if (open !== null) {
    const unclosed: { start: number; language: string } = open;

    // Never closed: the block runs to the end of the note, last line included.
    blocks.push({
      start: unclosed.start,
      end: lines.length - 1,
      language: unclosed.language,
      text: lines.slice(unclosed.start + 1).join('\n'),
    });
  }

  return { blocks, inline };
}
