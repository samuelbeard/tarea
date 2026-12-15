# Changelog

All notable changes to Tarea are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/samuelbeard/tarea/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/samuelbeard/tarea/compare/v0.1.1...v1.2.0
[0.1.1]: https://github.com/samuelbeard/tarea/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/samuelbeard/tarea/releases/tag/v0.1.0
