import { App, TFile } from 'obsidian';
import { i18n } from 'src/const';
import { codeIn, CodeBlock, InlineCode, NoteCode } from '../code';
import { escapeRegExp } from '../escapeRegExp';
import { isNote } from '../file-type/note';
import { getFileText } from '../fileText';
import { CodeCriterion, QueryReader, QueryToken } from './types';

/** Whether the criterion asks for any code. Inline code has no language, so only then does it count. */
export function asksForAnyCode(criterion: CodeCriterion): boolean {
  return criterion.languages.length === 0;
}

/** Whether the code holds the criterion's word, as a whole word in any case; true without a word. */
function holdsWord(text: string, criterion: CodeCriterion): boolean {
  return !criterion.word || new RegExp(`\\b${escapeRegExp(criterion.word)}\\b`, 'i').test(text);
}

/** Whether a fenced block is one the criterion asks for: in a language asked for, holding its word. */
export function matchesBlock(block: CodeBlock, criterion: CodeCriterion): boolean {
  const language = asksForAnyCode(criterion) || criterion.languages.includes(block.language);

  return language && holdsWord(block.text, criterion);
}

/** Whether inline code is one the criterion asks for: it has no language, so only under any code. */
export function matchesInline(code: InlineCode, criterion: CodeCriterion): boolean {
  return asksForAnyCode(criterion) && holdsWord(code.text, criterion);
}

/** Whether a note's code holds what the criterion asks for. */
export function matchesCode(code: NoteCode, criterion: CodeCriterion): boolean {
  return (
    code.inline.some((inline) => matchesInline(inline, criterion)) ||
    code.blocks.some((block) => matchesBlock(block, criterion))
  );
}

const LANGUAGE_KEY = 'code-';

/**
 * `code:` alone keeps the notes with any code, `code:<word>` those whose code holds the word, as
 * `highlight:<word>` does for Highlights. `code-<language>:` narrows them to fenced blocks in that
 * language, as `highlight-red:` narrows to a colour, and takes a word too. Reads file content, so
 * it narrows asynchronously, before the free text search.
 */
export class CodeFilter extends QueryReader<'codeFilter'> {
  readonly label = 'code:';
  readonly desc = i18n.code;
  readonly field = 'codeFilter';
  readonly keys = ['code'];
  readonly keyPrefixes = [LANGUAGE_KEY];
  readonly takesValue = true;
  readonly valueOptional = true;

  read(token: QueryToken, current: CodeCriterion | undefined): CodeCriterion {
    const languages = current?.languages ?? [];
    const language = token.key.startsWith(LANGUAGE_KEY) ? token.key.slice(LANGUAGE_KEY.length) : '';

    return {
      languages: language && !languages.includes(language) ? [...languages, language] : languages,
      word: current?.word ?? (token.value || undefined),
    };
  }

  async filterAsync(files: TFile[], criterion: CodeCriterion | undefined, app: App): Promise<TFile[]> {
    if (!criterion) return files;

    const notes = files.filter((file) => isNote(app, file));
    const kept = await Promise.all(
      notes.map(async (file) => {
        try {
          const text = await getFileText(app, file);

          return text !== null && matchesCode(codeIn(text), criterion);
        } catch {
          // Unreadable file: skip it.
          return false;
        }
      })
    );

    return notes.filter((_, i) => kept[i]);
  }
}
