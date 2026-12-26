---
name: verify
description: Check a change end to end in the running Obsidian, in both the Modal and the Moodboard, before calling it done. Use after any change that touches the DOM, CSS, a Filter, the Body, the Preview or search results, and before proposing a commit.
---

Tests run in Node against mocks; they cannot see what the user sees. A change is done when it has
been checked in the real Obsidian, in **both** views (ADR 0001: one search, two ways of looking at
it).

## 1. Static checks

Get this green before going further:

```bash
npm run check
```

## 2. Start Obsidian

```bash
node scripts/obsidian-launch.mjs
```

Run it without asking. Exit codes:

- `0`: Obsidian is listening on the DevTools port (9222, or `OBSIDIAN_DEBUG_PORT`).
- `2`: Obsidian is open **without** the port. Ask the maintainer to close it, then run the script
  again. Do not kill it yourself.

With `npm run dev` in watch, Hot Reload picks up each rebuild; there is no need to restart.

Before measuring anything visual or timing-related, check that the window draws frames:

```bash
node scripts/obsidian-eval.mjs "new Promise(r => { let n = 0; const t = () => { n++; performance.now() - s < 2000 ? requestAnimationFrame(t) : r(n); }; const s = performance.now(); requestAnimationFrame(t); })"
```

About 120 means fine. Close to 0 means the window is covered (Wayland draws nothing for an occluded
window while `visibilityState` still says `visible`): ask the maintainer to put Obsidian on a
visible screen. Every measurement taken before that is false.

## 3. Drive the Query

```bash
node scripts/obsidian-query.mjs "<query>" "<query>" …
```

It types each Query into the Modal and the Moodboard and prints, per view, the lit Filter chips,
the number of results and the first titles. Pick Queries that exercise the change **and** its
edges:

- the Filter alone, with free text, half typed (`code-ja`), and negated with `-` if it can be (a tag
  or a file type);
- two Filters together (the Body must show both, never the same line twice);
- a word that appears several times in one note (every Occurrence, not just the first);
- a file type other than markdown: canvas, Excalidraw, PDF, image, JSON;
- a Query that should return nothing;
- `>` command mode, if the change is near the Query parsing.

**Predict, then run.** Write down the lit chips and the results you expect from each Query before
running it, and compare. Two views that agree can both be wrong: they share one search.

For a Filter `F` and a word `w`, `F w` and `-F w` split the results of `w`: their Moodboard counts
add up to the count of `w`. When they do not, `F` or `-F` was not read as a Filter.

The two views must also agree on chips and results. A difference is a bug unless ADR 0001 lists it.
The Modal stops at 100 results (#50), so compare counts above that in the Moodboard only.

## 4. Look at it

```bash
node scripts/obsidian-screenshot.mjs <scratchpad>/modal.png ".better-finder-modal"
node scripts/obsidian-screenshot.mjs <scratchpad>/moodboard.png ".finder-view-results"
```

Save screenshots in the session scratchpad, never in the repo. Open each PNG and look at it: colours
from the theme, alignment, a Body that does not overflow, the coloured Filter in the search box.
Check the Moodboard in both grid and list layout when the change touches the Body or the Data. Pass
a scale (`2`) for small details.

For anything the query script does not print (computed style, a class, a state field), read it
directly:

```bash
node scripts/obsidian-eval.mjs "getComputedStyle(document.querySelector('.hint-chip-active')).color"
```

## 5. Performance, when the change could cost time

Rendering markdown runs every other plugin's post-processors; PDF embeds spawn workers. For a
change on the Preview, the Body or the result list:

- scroll `.finder-view-results` programmatically and record `longtask` entries and
  `requestAnimationFrame` gaps;
- count `worker` targets in `http://127.0.0.1:9222/json` before and after;
- report the numbers before and after the change, not an impression.

## 6. Report

Tell the maintainer, briefly, what was checked and what was seen: the Queries, the result counts
per view, what the screenshots show, the numbers if measured. Say what could not be checked and
why. Then propose the commit.
