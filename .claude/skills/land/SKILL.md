---
name: land
description: Take a work branch all the way to master — verify it, merge it into develop, cut the release, merge and tag master, push and draft the GitHub release — without asking at each step. Stops and notifies only when blocked.
disable-model-invocation: true
argument-hint: '[branch] [patch | minor | major | x.y.z]'
---

Arguments: `$ARGUMENTS`.

- `branch`: the `feature/*`, `fix/*`, `chore/*` or `prototype/*` branch to land. Defaults to the
  current branch. On a `release/*` branch, skip section 1 and go to **Resuming a release**.
- The bump: defaults to `minor` when a `feature/*` branch is being released, otherwise `patch`. The
  branches being released are `<branch>` and those this prints:

  ```bash
  git log "$(git describe --tags --abbrev=0 master)..develop" --merges --first-parent --format=%s
  ```

## Authorization

The maintainer typing `/land` **is** the yes for every step below: the commits, the merges, the
tag, the push and the draft release. Do not ask "shall I commit?", "shall I merge?", "shall I
push?" along the way. This overrides the "ask first" gates of `.claude/rules/commit.md` and of the
`release` skill, for this run only. Everything else in those files still holds: commit style,
one concern per commit, no attribution trailer, never rewrite pushed history, `--no-ff` merges.

What stays with the maintainer: **publishing** the GitHub release. It is created as a draft.

Before the first checkout, say in one line that branches are about to be checked out in the main
working tree (with `npm run dev` in watch, Obsidian reloads at each one). Then go on without
waiting.

## When to stop

Stop, send a push notification (`PushNotification`) with one line saying what blocked, and explain
in the reply what was done, what blocked, and what you need. Stop when:

- a precondition of the `release` skill fails (remote ahead, a `release/*` open other than the one
  being resumed, sample values in `manifest.json`);
- build, tests or lint fail and the fix is not a small, obvious correction of the work being
  landed (a typo, a missing import, a lint rule). Never weaken a test to make it pass;
- the `verify` skill finds a bug, or cannot run (Obsidian open without the DevTools port, a
  covered window);
- a merge conflicts on anything other than the version fields of `manifest.json`,
  `versions.json`, `package.json`, `package-lock.json` (for those, keep the higher version);
- uncommitted changes are present that do not clearly belong to the branch being landed;
- a push is rejected;
- `master` must go through a pull request (the plugin is listed in the community directory): open
  the PR, notify, and resume from the `release` skill's PR flow when the maintainer says it is
  merged;
- anything else would need a decision the maintainer has not made.

Do not stop to report progress. Do not stop because a step is irreversible: the maintainer
authorized it by typing `/land`.

## 1. Land the branch on develop

1. `git checkout <branch>`. If the working tree has changes that belong to it, commit them per
   `.claude/rules/commit.md`, one concern per commit.
2. Run `npm run check`.
3. If the branch touches the DOM, CSS, a Filter, the Body, the Preview or the results, run the
   `verify` skill.
4. Merge:

   ```bash
   git checkout develop
   git merge --no-ff <branch> -m "Merge branch '<branch>' into develop"
   git branch -d <branch>
   ```

## 2. Release

Read `.claude/skills/release/SKILL.md` and follow it as a **release** (not a hotfix) with the bump
above, with these changes:

- Skip every "ask first" and "wait for a yes": they are covered by the authorization above.
- On the release branch, run the `verify` skill once on the whole release, in both views.
- Push `develop` together with `master` and the tag (step 7 of that skill). Delete `<branch>` on
  `origin` if it was pushed.
- Create the GitHub release as a **draft**, as that skill says.

### Resuming a release

The version is the one in the branch name; ignore the bump. Find the first step of the `release`
skill whose result is missing, and carry on from there:

| Step | Already done when |
| --- | --- |
| 3. Bump | `package.json` and `manifest.json` carry the version |
| 4. Bump commit | those files are committed on the release branch |
| 5. Merge and tag | the tag exists and `develop` contains the release branch |
| 7. Push and draft | `git ls-remote --tags origin <version>` prints it, and `gh release view <version>` finds it |

Before step 5, whatever was already done: commit the changes that belong to the release, then run
`npm run check` and the `verify` skill on the release branch.

## 3. Report

One short message:

- the branch landed and the version released;
- the commits created, merges and tag, with hashes;
- what `verify` checked;
- the URL of the draft release, to publish.

Then send a push notification saying the release is ready to publish.
