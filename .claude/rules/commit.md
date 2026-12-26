# Commit rules

Git only. Everything else is in [behaviour.md](./behaviour.md).

- **Work on a branch.** Work for an issue goes on `feature/<name>`, `fix/<name>` or
  `prototype/<name>`, cut from `develop`, and enters `develop` through a `--no-ff` merge. Releases
  and hotfixes run through the `release` skill, which the maintainer starts with `/release`; when
  asked to release or to bring work to `master`, point them to it. `/land` does the whole path
  from a work branch to `master` in one run, asking nothing unless blocked; only the maintainer
  starts it.

- **Ask before committing.** Propose the commit — what goes in it and the message you intend to
  write — and wait for a yes. Never commit on your own initiative, not even when the work is
  obviously finished.

- **Never write `Co-Authored-By: Claude ...`** in a commit message, nor any other attribution
  trailer naming the assistant.

- **Write commits in the user's own style**: short imperative subject with a `type:` prefix
  (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`), and a body that explains *why*
  when the subject isn't self-evident.

- **One commit, one concern.** Don't mix a refactor with the feature that motivated it, or
  documentation with code, unless they genuinely cannot stand apart.

- **Name the files in the commit**: `git commit -m "…" -- <file> <file>`. It takes exactly those
  files, whatever else is in the index, which the maintainer's IDE can change at any moment. A new
  file needs `git add <file>` first.

- **Commit part of a file in one call.** Naming a file takes all of it, so for hunks stage and
  commit in the same Bash command, with a test between the two that stops the commit unless
  `git diff --cached --name-only` lists exactly the proposed files.

- **Never push unless asked**, and never rewrite history that has already been pushed.
