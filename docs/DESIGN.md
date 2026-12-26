# Design principles

How Refind looks and how a visual change is decided. Terms are those of `CONTEXT.md`; how code is
organised is in `CODING_STANDARDS.md`.

## How a visual change is decided

**Prototype before code.** Any change the user will see (a new control, an icon, a colour, a
layout, the Body of a Card) starts with a throwaway prototype showing two to four variants, labelled
A, B, C. The maintainer picks one, often with a tweak ("C, but with the magnifying glass instead of
the arrow"), and only then does it go into `src/`. Describing the variants in words is not enough.

**Check it in Obsidian, in both views.** Run the `verify` skill: the Modal, the Moodboard grid and
the Moodboard list, with a screenshot of each.

## Look

**Native first.** Refind should look like part of Obsidian. Colours, fonts and borders come from
Obsidian's CSS variables (`--interactive-accent`, `--text-muted`, `--background-secondary`,
`--tag-color`, `--highlight-background-*`, `--code-background`, `--font-monospace`). No hard-coded
colours: the theme, light or dark, decides.

**One colour for Filters.** Every Filter shares one colour, in the search box as it is typed and on
its lit Filter chip. Free text stays uncoloured; in command mode only the `>` is coloured. Do not
introduce a colour per Filter.

**Highlights keep their own colours.** The six Obsidian highlight colours (red, orange, yellow,
green, blue, purple) and the theme default are the only multi-colour element, because they are the
user's own marks.

**Quiet, then bold on intent.** Controls are fine and small at rest, with a muted colour, and turn
bold and coloured when lit or hovered. A lit Filter chip looks like a hovered one that stays.

**Alignment matters.** Text in the search box starts at the same distance from the edge as the
Filter chips below it. Thumbnails in the Modal are small and on the right of the Item; they never
push the title.

**Simple over clever.** One colour where one is enough, one icon, no decoration that does not say
something about the result.

## The Body

- Occurrences: the searched word highlighted, a few words of context around it, nearby occurrences
  merged into one passage.
- Code: drawn as code, under its language.
- Highlights: the marked text in its own colour, with context.
- Tasks: only the task lines, not the note around them.
- Several of these at once: Highlights, Code and task lines first, never the same line twice.
- A Card found by free text offers a button to switch between Occurrences and the Preview.

## Icon

The Refind icon follows the style the maintainer picked: an `R` whose leg is replaced by a
magnifying glass. Variants of it go through the same prototype step.
