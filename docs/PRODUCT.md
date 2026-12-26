# Product principles

What Refind is for, and the calls that follow from it. Terms are those of `CONTEXT.md`.

## The job

Find the thing I need in my Vault, wherever it is, from one text box.

"The thing" is often smaller than a file: the code block that contains a word, the highlighted
line, the open task. The typical search is "the snippet that holds _this word_, in a note titled X,
tagged Y". Whether the code is TypeScript or Java is a refinement, not the point.

## Principles

**One Query, everywhere.** Free text matches every file that has a Text, whatever its type:
markdown, canvas, Excalidraw, JSON, Base, SVG, PDF, images through OCR. `ciao` alone finds all of
them; `canvas ciao` finds exactly the canvases that `ciao` would find. There is no advanced search
form and no second matcher.

**Filters narrow, they never change the match.** A Filter only removes files from the set. Filters
compose: `#react -#obsidian task: ciao` is one search, and each part narrows it in turn.

**Show why it matched.** A result found by free text shows its Occurrences: every place the word
appears, with a few words of context, like `grep` with context. Not the whole file, and not only
the first hit. If a word appears on lines 1, 7 and 10, all three show. A Preview says what the file
is; Occurrences say why it is here. For a large canvas or a mermaid diagram, show the part near the
word, not the whole thing.

**Show everything, load lazily.** Results are never capped. Long lists load as they scroll into
view, and a note is read only when its Card or Item becomes visible.

**Two views, one search.** The Modal (quick, keyboard, closes on open) and the Moodboard (a tab
that stays open, grid or list) differ only in how they draw and how long they live. Every
interaction with the Query behaves the same in both (ADR 0001).

**Fast is a feature.** Typing must never freeze Obsidian. Rendering markdown runs other plugins'
post-processors, PDF embeds spawn workers, extraction shells out to a Sidecar: each of these is
paid only for what is on screen.

**Degrade, don't break.** Without the Sidecar there is no PDF or OCR text, and everything else
works. A file type with no Text is found by its title.

**Installing Refind installs nothing else.** Extraction needs the `xberg` Sidecar, and the user
turns it on from the settings. Nothing downloads or runs by itself (#28).

## Scope

The scope is frozen since 2026-12-20. The work left is the open issues (up to #48) and
optimisations. Then the plugin is finished.

- No new Filters, views or features. A new idea gets one line saying it is out of scope.
- An open issue that grows beyond what it asks gets narrowed, not split into new tickets.
- Optimisations are welcome: speed, memory, bundle size, mobile, i18n completeness.

## Not goals

- Replacing Obsidian's own search or the Quick Switcher's behaviour for opening by name. Refind can
  take its hotkey; it does not have to imitate it.
- A query language with operators (`AND`, `OR`, parentheses). Composition is by juxtaposition and
  `-`.
- Rarely used Filters kept for completeness. `author:` is a candidate for removal; frontmatter is
  handled generically by unowned `key:value`.
