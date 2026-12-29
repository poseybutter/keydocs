# keydocs

Front-end code checks and a cheat sheet, inside your editor.

**[Product page and help](https://keydocs.netlify.app/help/) · [한국어 도움말](https://keydocs.netlify.app/ko/help/)**

keydocs highlights outdated APIs, options your library version does not have, likely typos, and auto-playing motion with no way to pause it, in jQuery, Swiper, GSAP, Lenis, React and Sass code.

![Flagged words highlighted in the editor and listed in the Problems panel](media/screenshots/en-problems.png)

## Requirements

VS Code 1.74 or later, or Cursor. No account and no setup.

## Getting started

Open a JavaScript, TypeScript, HTML, Vue, Svelte or SCSS file and hover over a highlighted word. Use **Ctrl+.** (Mac **⌘.**) for a quick fix.

## Features

- **Code check** based on official migration guides, type definitions and documentation
- **Accessibility check** for autoplay and looping motion without a pause control ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html))
- **Search and insert** library options with **Ctrl+Alt+/** (Mac **⌘⌥/**)
- **Completion, hover, starter snippets and a sidebar** for Swiper, GSAP, Lenis and more
- **Sync Project Settings**: fills `keydocs.json` with the library versions found in your project, after you confirm
- **AI rules file**: writes your library versions to `AGENTS.md` for coding agents

Available in English and Korean, including item descriptions, hover text and search. Shortcuts for other apps (Excel, Figma and others) and the AI rules file are currently in Korean only.

## Settings

| Setting | Default | Description |
|---|---|---|
| `keydocs.language` | `auto` | `en` or `ko` for messages, hover and sidebar |
| `keydocs.lint.enable` | `true` | Turn the code check on or off |
| `keydocs.highlight` | `true` | Highlight flagged code |
| `keydocs.baseline.<library>` | auto | Version to check against when none is detected |
| `keydocs.rules` | `{}` | `off`, `info` or `warning` per rule |

A `keydocs.json` file in the project takes precedence. See [Settings](https://keydocs.netlify.app/help/#settings).

## Privacy

No telemetry and no network requests. Files are read, never executed.

## Feedback

[Report a false positive or wrong data](https://github.com/poseybutter/keydocs/issues)

## License

MIT
