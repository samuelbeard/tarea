# Tarea

A day-to-day todo app for the Mac. Each day gets its own list, unfinished todos carry forward to today, and everything is saved as plain markdown files in a folder you choose, so your todos are never locked inside the app.

## What it does

- **A list for every day.** Todos you didn't finish move to today when you open Tarea, so nothing gets lost. If you'd rather, it can ask first or leave them where they are.
- **Statuses and priorities.** Mark todos in progress, blocked, complete or cancelled, and flag them high or low priority.
- **Projects.** Group todos by project, and collapse a project to see how many of its todos are done.
- **Notes.** Every todo has markdown notes, with checkboxes you can tick for simple subtasks. Each day has its own note too.
- **Updates.** Add short, dated progress notes to a todo, such as "Sent for review", and see the latest under its title.
- **History.** See a todo's whole life as a flow diagram: the days it has been on, its status changes and your updates.
- **Plan ahead.** Move a todo to a later day from a calendar.
- **Keyboard first.** Press **?** to see every shortcut.
- **Light and dark.** Follows your Mac's appearance, or pick one.

## Download and install

Tarea needs macOS 11 or later and runs natively on both Apple silicon and Intel Macs.

1. Download `Tarea_<version>_universal.dmg` from the [latest release](https://github.com/samuelbeard/tarea/releases/latest).
2. Open it and drag Tarea to your Applications folder.
3. Open Tarea and choose the folder to keep your todos in.

Tarea isn't notarized by Apple yet, so macOS asks you to confirm the first time you open it. After that it opens normally.

- **macOS 15 (Sequoia) or later:** open Tarea once and dismiss the warning. Then go to **System Settings → Privacy & Security**, scroll down, click **Open Anyway** next to the Tarea message, and confirm.
- **macOS 14 or earlier:** right-click (or Control-click) Tarea, choose **Open**, then click **Open**.

## Updates

Tarea checks for a new version each time it starts, unless you turn that off in Settings, and whenever you choose **Tarea → Check for Updates…**. Accept the update and Tarea restarts on the new version. See [CHANGELOG.md](CHANGELOG.md) for what changed in each one.

## Your data

Tarea keeps its files in a `Tarea` folder inside the folder you choose. Pick one synced by iCloud Drive or Dropbox to keep a copy in the cloud and edit your todos from other apps too.

```
Tarea/
  2026-10-21/
    buy-milk.md      one file per todo
    note.md          the day's own note (optional)
```

Each todo is a markdown file. The details sit in a short header at the top, and anything after it is the todo's notes:

```markdown
---
id: 1761040000000-000000
title: Buy milk
status: blocked      # incomplete, in_progress, blocked, complete or cancelled
priority: high       # left out when normal
created: '2026-10-21'
project: Errands     # optional
notes_open: false    # whether the notes were left open; set to false on completion
updates:             # the todo's history, oldest first
- at: '2026-10-21T10:00:00+01:00'
  text: Asked at the corner shop     # an update you wrote; the newest shows under the title
- at: '2026-10-21T10:05:00+01:00'
  status:                            # a status change
    from: incomplete
    to: blocked
- at: '2026-10-22T08:30:00+01:00'
  carried:                           # carried forward to today; "moved" when you moved it
    from: '2026-10-21'
    to: '2026-10-22'
---

Oat, not dairy.
```

Unfinished todos (incomplete, in progress or blocked) from past days move to today when Tarea starts or the date changes, unless you choose otherwise in Settings. Deleting a todo moves its file to the Trash, so you can get it back. Tarea keeps any fields it doesn't know about when it saves, and picks up changes made in other apps when you switch back to it.

## Privacy

Your todos stay in your folder. Tarea has no account, collects no analytics, and sends nothing anywhere. The only thing it connects to is GitHub, to check for updates, and you can turn the automatic check off in Settings.

## Reporting a problem

[Open an issue](https://github.com/samuelbeard/tarea/issues/new) saying what you did, what you expected, and what happened. If a todo looks wrong, attach its file (it's plain text). The folder you chose and what Tarea does with unfinished todos are saved in `~/Library/Application Support/xyz.samuelbeard.tarea/settings.json`.

## License

Tarea is open source under the [MIT License](LICENSE).

## Development

Tarea is a [Tauri](https://tauri.app) app with a React front end and a Rust back end. You'll need [Bun](https://bun.sh) and [Rust](https://rustup.rs).

```bash
bun install
bun run tauri dev
```

Tests and checks: `bun run build`, then `cargo test` and `cargo clippy --all-targets -- -D warnings` in `src-tauri`. CI runs these on Linux, and also runs the tests and builds the app on macOS.

### Releasing

1. Make sure `CHANGELOG.md` lists every change under `## [Unreleased]`.
2. Bump `version` in `package.json` and `src-tauri/Cargo.toml` (and `src-tauri/Cargo.lock`). In `CHANGELOG.md`, rename the Unreleased section to the new version with today's date, add a new empty Unreleased section above it, and update the compare links at the bottom.
3. Commit, then push a tag such as `v1.3.0`.

The Release workflow uses that version's section of `CHANGELOG.md` as the release notes (`scripts/release-notes.sh` prints it), builds a universal app, signs the update with the `TAURI_SIGNING_PRIVATE_KEY` secret, and drafts a GitHub release with `latest.json`. Publishing the draft makes it the update everyone receives.

Local release build: `TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/tarea.key)" bun run tauri build`.
