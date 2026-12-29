# keydocs

**Your code runs. That doesn't mean it's right.**

keydocs catches outdated APIs, options your library version doesn't have, and motion your users can't stop. It explains why, right where you type.

**[Product page and help](https://keydocs.netlify.app/help/) · [한국어 도움말](https://keydocs.netlify.app/ko/help/)**

![Demo: a misspelled Swiper option and a deprecated jQuery call are highlighted, explained on hover and fixed with one click each, then an autoplaying slider is flagged for having no pause control](media/screenshots/demo.gif)

## What it catches

| You write | keydocs tells you |
|---|---|
| `slidesPerVeiw: 3` | Not in the official Swiper 14 types. Did you mean `slidesPerView`? |
| `$(".menu").bind("click", openMenu)` | Deprecated since jQuery 3.0. Use `.on()` instead |
| `autoplay: { delay: 3000 }` | The slider has no pause/play control (WCAG 2.2.2) |

**No npm? No problem.** keydocs reads library versions from `<script src>` addresses and library files, page by page, so CDN, JSP and PHP projects are checked against the versions they really load.

It checks jQuery, Swiper, GSAP, Lenis, React and Sass against official migration guides, type definitions and documentation. Without a source to back it up, nothing is reported.

**Useful for reviewing AI-written code.** In [our benchmark](https://github.com/poseybutter/keydocs/tree/main/bench) of 90 AI-written files, 15 had content that moves on its own, and 10 of those had no way to pause it.

## Requirements

VS Code 1.74 or later, or Cursor. No account and no setup.

## Getting started

1. Open a JavaScript, TypeScript, HTML, JSP, PHP, Vue, Svelte or SCSS file. Findings are highlighted as you type.
2. Hover over a highlighted word to see the reason.
3. Press **Ctrl+.** (Mac **⌘.**) to apply a quick fix when one is available.

## Features

- **Version-aware checks**: warnings follow the library version each page loads, shown in the status bar
- **Quick fixes**: replace outdated names and typos with **Ctrl+.** (Mac **⌘.**)
- **Accessibility check**: finds autoplay and looping motion without a pause control ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html))
- **Search and insert**: press **Ctrl+Alt+/** (Mac **⌘⌥/**) and describe what you need, such as "gap" or "duplicate line"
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

Your code stays on your machine. No telemetry, no network requests, and files are read but never executed.

## Feedback

[Report a false positive or wrong data](https://github.com/poseybutter/keydocs/issues)

## License

MIT
