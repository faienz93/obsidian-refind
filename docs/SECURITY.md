# Threat model

What Refind protects, what it trusts, and what it does not worry about. It exists so that changes
are neither careless nor overly cautious.

## What Refind does

- Reads the files of the user's own Vault through Obsidian's API and builds an in-memory Index.
- Writes inside its own plugin folder: `data.json` (settings) and `xberg-cache.json` (extracted
  text). The only write in the Vault is the export of a result list, which creates a new note when
  the user asks for it.
- Optionally runs one Sidecar, `xberg` (or `kreuzberg`), with `execFile` on the user's own
  attachments, to extract text from PDFs, images and Office files.
- Makes no network requests. Nothing about the Vault leaves the machine.

## Trusted

- **The Vault.** It is the user's own data. Notes may contain anything, including HTML and
  scripts, but Refind renders them through Obsidian's own `MarkdownRenderer` and embeds, as
  Obsidian itself would. Refind does not need a stricter policy than Obsidian's.
- **Other installed plugins.** Rendering markdown runs their post-processors. That is a cost to
  manage (performance), not a threat to defend against.
- **The Sidecar, once the user has turned it on.** The user chose to install it.

## What must hold

- **No network.** Adding a request that sends Vault content anywhere is a change of this document
  and needs the maintainer's decision.
- **Nothing runs or downloads by itself.** Installing Refind must not install or run the Sidecar.
  The user turns extraction on from the settings (#28).
- **The Sidecar gets arguments, never a shell.** `execFile` with an argument array and a timeout.
  File paths are passed as arguments, never interpolated into a command string, so a file named
  `; rm -rf ~.pdf` is just a file.
- **Build DOM with Obsidian's helpers** (`createEl`, `createDiv`, `setText`), not `innerHTML` with
  file text. The text of a file is shown as text unless it goes through `MarkdownRenderer`. This
  is also an Obsidian community guideline.
- **Never modify an existing note.** Refind writes in its plugin folder, and in the Vault only the
  new note an export creates on request.
- **Private APIs** (`app.commands`, `app.hotkeyManager`) are read, not patched.

## Not in scope

- Hostile Vaults: a user opening a Vault crafted by an attacker is protected by Obsidian's
  restricted mode, not by Refind.
- Secrets in notes: Refind indexes what the user wrote, in memory, on their machine. Excluding
  folders from search is a feature question, not a security one.
- Mobile sandboxing: on mobile there is no Sidecar, so extraction is simply absent.
