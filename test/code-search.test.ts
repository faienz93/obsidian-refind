import { TFile } from 'obsidian';
import { Finder, SearchResult } from '../src/Finder';
import { SearchUIHelper } from '../src/SearchUIHelper';
import { SearchIndex } from '../src/engine/SearchIndex';
import { SearchStrategyFactory } from '../src/engine/SearchStrategy';
import { fakeApp, FakeNote, resetCommonCaches } from './helpers/fakeVault';

// Free text next to the code filter is matched by MiniSearch itself, so this file uses the real one.
jest.mock('minisearch', () => ({
  __esModule: true,
  default: jest.requireActual('../node_modules/minisearch/dist/cjs/index.cjs'),
}));

const paths = (results: SearchResult[]) => results.map((r) => (r as TFile).path).sort();

async function search(vault: Record<string, FakeNote | string>, query: string): Promise<string[]> {
  // Each call builds its own Vault, so it needs its own Index.
  resetCommonCaches();
  const app = fakeApp(vault);

  await SearchIndex.getInstance(app).buildIndex();
  const outcome = await new Finder(app).getResults(query);

  return paths(outcome.results);
}

describe('Finder.getResults: code filter', () => {
  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    resetCommonCaches();
  });

  it('keeps a note whose only code is a fenced block with no language for a bare code key', async () => {
    const vault = {
      'fenced.md': 'before\n```\nplain code\n```\nafter',
      'prose.md': 'no code at all',
    };

    expect(await search(vault, 'code:')).toEqual(['fenced.md']);
  });

  it('keeps a note whose only code is inline code for a bare code key', async () => {
    const vault = {
      'inline.md': 'run `npm test` first',
      'prose.md': 'no code at all',
    };

    expect(await search(vault, 'code:')).toEqual(['inline.md']);
  });

  it('keeps only the notes with a fenced block in the language asked for', async () => {
    const vault = {
      'ts.md': '```ts\nconsole.log("hello world")\n```',
      'python.md': '```python\nprint("hello")\n```',
      'inline.md': 'run `npm test` first',
      'unnamed.md': '```\nplain code\n```',
    };

    expect(await search(vault, 'code-ts:')).toEqual(['ts.md']);
  });

  it('matches the language whatever its case, in the Query and in the note', async () => {
    const vault = {
      'upper.md': '```TS\nconst a = 1\n```',
      'python.md': '```python\nprint("hello")\n```',
    };

    expect(await search(vault, 'code-Ts:')).toEqual(['upper.md']);
  });

  it('reads a tilde fence like a backtick fence', async () => {
    const vault = {
      'tilde.md': '~~~ts\nconst a = 1\n~~~',
      'python.md': '```python\nprint("hello")\n```',
    };

    expect(await search(vault, 'code-ts:')).toEqual(['tilde.md']);
  });

  it('does not read a fence nested inside a longer fence as a block of its own', async () => {
    const vault = {
      'nested.md': '````md\n```ts\nconst a = 1\n```\n````',
      'ts.md': '```ts\nconst a = 1\n```',
    };

    expect(await search(vault, 'code-ts:')).toEqual(['ts.md']);
    expect(await search(vault, 'code-md:')).toEqual(['nested.md']);
  });

  it('reads triple backticks closed on the same line as inline code, not as an opening fence', async () => {
    const vault = {
      'inline.md': '```npm``` runs the tests\n```ts\nconst a = 1\n```',
    };

    expect(await search(vault, 'code-ts:')).toEqual(['inline.md']);
  });

  it('adds up several languages: a note with any of them is kept', async () => {
    const vault = {
      'ts.md': '```ts\nconst a = 1\n```',
      'python.md': '```python\nprint("hello")\n```',
      'go.md': '```go\nfmt.Println("hello")\n```',
    };

    expect(await search(vault, 'code-ts: code-python:')).toEqual(['python.md', 'ts.md']);
  });

  it('finds Mermaid diagrams as blocks in the mermaid language', async () => {
    const vault = {
      'diagram.md': '```mermaid\ngraph TD\n  A --> B\n```',
      'ts.md': '```ts\nconst a = 1\n```',
    };

    expect(await search(vault, 'code-mermaid:')).toEqual(['diagram.md']);
  });

  it('reads the word typed after the space a click on the Filter chip leaves as the word to find in the code', async () => {
    const vault = {
      'ts.md': '```ts\nconst a = 1\n```',
      'python.md': '```python\nprint("hello")\n```',
    };

    expect(await search(vault, `${SearchUIHelper.toggleFilter('', 'code:')}hello`)).toEqual(['python.md']);
  });

  it('keeps the notes with a block in the language that hold the free text, inside the block or outside it', async () => {
    const vault = {
      'in-block.md': '```java\nSystem.out.println("ciao");\n```',
      'outside.md': 'ciao a tutti\n```java\nint a = 1;\n```',
      'no-java.md': 'ciao a tutti\n```python\nprint("hello")\n```',
      'only-java.md': '```java\nint a = 1;\n```',
    };

    expect(await search(vault, 'ciao code-java:')).toEqual(['in-block.md', 'outside.md']);
  });

  it('with a word after the language, keeps only the notes whose block in that language holds the word', async () => {
    const vault = {
      'in-block.md': '```java\nSystem.out.println("Ciao");\n```',
      'outside.md': 'ciao a tutti\n```java\nint a = 1;\n```',
      'other-language.md': '```python\nprint("ciao")\n```',
      'part-of-word.md': '```java\nString ciaone = "";\n```',
    };

    expect(await search(vault, 'code-java:ciao')).toEqual(['in-block.md']);
  });

  it('with a word and no language, keeps the notes whose code of any kind holds the word', async () => {
    const vault = {
      'inline.md': 'run `echo ciao` now',
      'block.md': '```\nciao\n```',
      'prose.md': 'ciao a tutti `npm test`',
    };

    expect(await search(vault, 'code:ciao')).toEqual(['block.md', 'inline.md']);
  });

  it('reads several words in quotes as one word to find inside the code', async () => {
    const vault = {
      'together.md': '```java\nprint("hello world")\n```',
      'apart.md': '```java\nhello(); world();\n```',
    };

    expect(await search(vault, 'code-java:"hello world"')).toEqual(['together.md']);
  });

  it('lights the code Filter chip while any code key is in the Query, and a click on it removes them all', () => {
    const factory = SearchStrategyFactory.getInstance();

    expect(factory.activeHints('kafka code-ts:').map((hint) => hint.label)).toEqual(['code:']);
    expect(SearchUIHelper.toggleFilter('kafka code-ts:hello code:world', 'code:')).toBe('kafka ');
  });

  it('narrows the notes the free text finds to those with code', async () => {
    const vault = {
      'with-code.md': 'kafka setup\n```yaml\nbroker: 1\n```',
      'without-code.md': 'kafka setup in prose',
    };

    expect(await search(vault, 'code: kafka')).toEqual([]);
    expect(await search(vault, 'code: broker')).toEqual(['with-code.md']);
    expect(await search(vault, 'kafka code:')).toEqual(['with-code.md']);
    expect(await search(vault, 'kafka code-yaml:')).toEqual(['with-code.md']);
  });
});
