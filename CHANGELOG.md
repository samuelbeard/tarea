# Changelog

All notable changes to Tarea are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.4.0] - 2026-12-22

### Added

- The history button beside Add update… in a todo's menu opens a flow diagram of its life: when it was created, each day it has been on, its status changes and your updates.
- A todo's file now records when its status changes and when it moves to another day, whether you moved it or it carried forward. These are kept in `updates` beside the updates you write, and show only in the history. Changes made before this version weren't recorded, so older todos start with less to show.
- A day's note can be collapsed with the arrow above it. The choice is remembered and applies to every day.
- Settings has a choice for unfinished todos from past days: move them to today as before, ask first, or leave them in place.
- A todo left on a past day can be moved to today from Move to another day….
- Settings can start the calendar week on Monday, Sunday or Saturday.
- Settings can turn off the check for updates when Tarea opens. Check for Updates… in the Tarea menu still works.

### Changed

- The todos folder has moved to a new Todos tab in Settings.
- Settings opens near the top of the window, so its tabs stay in place as you switch between them.
- Editing a day's note or a todo's notes opens an editor at least as tall as the note, which grows as you type, so every line stays in view.
- The calendar shows two dots under a day that has both todos and a day note. A day with only one of them has one dot.
- Tables in notes have borders, a shaded header and room around the text, and scroll sideways when they are too wide to fit.
- Headings in notes have distinct sizes, and lists, quotes, code blocks, links, dividers and footnotes are easier to read.
- The arrow beside a todo has a cleaner shape: a solid arrow when the todo has notes, and an outline chevron when it has none.

### Fixed

- The calendar for moving a todo no longer marks days that have only a day note as having todos.

## [1.3.0] - 2026-12-16

### Added

- Todos can have updates: short, dated progress notes such as "Sent for review". The newest shows in small text under the title, even when the notes are closed. Todos without updates look just as before.
- Add an update by clicking the update line, choosing Add update… from a todo's menu, or pressing U on a selected todo.
- Opening a todo's notes shows all its updates, newest first. The newest can be edited, and any can be deleted.
- Updates are kept in a new `updates` frontmatter key and stay with the todo when it carries forward or moves to another day.
- Checkboxes in a todo's notes, written as `- [ ]` or `- [x]`, can be ticked and unticked with a click. This only changes the notes, which makes them handy for simple subtasks. Ticked items fade a little.

## [1.2.0] - 2026-12-15

### Added

- Project groups can be collapsed from their heading, which then shows how many of its todos are complete out of the total, such as 3/6. Collapsed projects are remembered by name, so they stay collapsed on every day.
- A todo remembers whether its notes were left open or closed, in a new `notes_open` frontmatter key, so it looks the same when you come back to its day.

### Changed

- Completing a todo closes its notes.
- Moving a todo into a collapsed project opens that project so the todo stays in view.
- Moving a todo to another day now opens a larger calendar instead of a small date field. It has quick picks for tomorrow, next week and in a week, and days that already have todos are marked. Clicking a day moves the todo straight away.

## [0.1.1] - 2026-12-08

### Changed

- New app icon: a sun with a check mark.

### Fixed

- Single line breaks in notes now show as line breaks.

## [0.1.0] - 2026-11-03

First beta release.

### Added

- One folder per day, with each todo as a markdown file with YAML frontmatter and its notes in the body.
- Unfinished todos from past days carry forward to today, with a notice saying how many moved.
- Statuses: incomplete, in progress, blocked, complete and cancelled.
- High, normal and low priority.
- Projects, with suggestions from the last seven days, and todos grouped by project.
- Drag or keyboard reordering of todos within their project.
- A markdown note for each day, alongside its todos.
- Moving a todo to a future day, and deleting it to the Trash.
- Light, dark and system themes.
- Keyboard shortcuts and screen-reader labels throughout.
- Notes and todos save automatically, and the app waits for saves to finish before closing.
- Update checking and installing from inside the app.
- Only one copy of the app runs at a time.

[Unreleased]: https://github.com/samuelbeard/tarea/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/samuelbeard/tarea/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/samuelbeard/tarea/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/samuelbeard/tarea/compare/v0.1.1...v1.2.0
[0.1.1]: https://github.com/samuelbeard/tarea/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/samuelbeard/tarea/releases/tag/v0.1.0
