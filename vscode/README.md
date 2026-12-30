# keydocs

keydocs finds front-end code that passes the type check and the build but breaks on the page: removed features, options your library version does not have, and moving content with no pause button.

**[Help](https://keydocs.netlify.app/help/) · [한국어 도움말](https://keydocs.netlify.app/ko/help/)**

![Demo: Upgrading React 18 to 19 turns prices into undefined24 with no type errors. keydocs flags defaultProps and moves it to a default parameter. Then changing jQuery 1.12 to 3.7 breaks a page, and Fix All repairs it](media/screenshots/demo.gif)

## What it checks

| Library | Example | Message |
|---|---|---|
| React | `Card.defaultProps = { size: 16 }` | Removed in React 19.0. Use default parameters |
| Next.js | `<Image quality={90} />` | Fails with a 400 in Next.js 16 unless `images.qualities` allows it |
| Tailwind CSS | `bg-black bg-opacity-50` | Removed in Tailwind CSS 4.0. Use `bg-black/50` |
| jQuery | `$("#agree").removeAttr("checked")` | Removed in jQuery 3.0. Use `.prop("checked", false)` |
| GSAP | `gsap.to(".box", { className: "+=on" })` | Removed in GSAP 3.0. Animate the properties directly |
| Swiper | `slidesPerVeiw: 3` | Did you mean `slidesPerView`? |
| Accessibility | `repeat: -1` | No pause button for a looping animation (WCAG 2.2.2) |

Sass and Lenis are supported as well. Old syntax that still works, such as `.bind()` or `darken()`, is only struck through. In TypeScript files, keydocs leaves out what TypeScript already reports. Every rule is based on an official migration guide, type definition or documentation page, and each message links to its source.

Versions come from `node_modules` or `package.json`, or from the `<script src>` addresses and library files a page loads. This means CDN, JSP and PHP projects without npm are checked against the right versions too.

## Requirements

VS Code 1.74 or later, or Cursor. No account and no setup.

## Getting started

1. Open a JavaScript, TypeScript, HTML, JSP, PHP, Vue, Svelte or SCSS file. Findings are highlighted as you type.
2. Hover over a highlighted word to see the reason.
3. Press **Ctrl+.** (Mac **⌘.**) to fix it, fix every match in the file, or ignore it.

## Features

- **Version-aware checks**: warnings follow the library version each page loads, shown in the status bar
- **Fixes**: one at a time, every match in a file, or [on save](https://keydocs.netlify.app/help/#fix)
- **[Preview Upgrade](https://keydocs.netlify.app/help/#upgrade)**: see what a new library version breaks, and what you can fix and ship before upgrading
- **Ignore comments**: `// keydocs-disable-next-line`, or turn a rule off for the project
- **Accessibility check**: finds autoplay and looping motion without a pause control ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html))
- **Search and insert**: press **Ctrl+Alt+/** (Mac **⌘⌥/**) and describe what you need, such as "gap" or "duplicate line"
- **Completion, hover, starter snippets and a sidebar** for Swiper, GSAP, Lenis and more
- **Sync Project Settings**: fills `keydocs.json` with the library versions found in your project, after you confirm
- **AI rules file**: writes your library versions to `AGENTS.md` for coding agents

### A reference that follows your cursor

Click the keydocs icon in the Activity Bar. The sidebar describes the option under your cursor, for the version your page uses. Click a row to insert it.

![Demo: the keydocs sidebar describes slidesPerView, then spaceBetween, then autoplay as the cursor moves](media/screenshots/sidebar.gif)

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

keydocs does not collect your code or usage data and makes no network requests. Every check runs on your computer.

## Retro mode

Type `386` in the sidebar search. Type it again to go back.

![Demo: typing 386 turns the sidebar into a black and green terminal](media/screenshots/retro.gif)

## Feedback

[Report a false positive or wrong data](https://github.com/poseybutter/keydocs/issues)

## License

MIT
