# keydocs

keydocs finds front-end code that passes type checking and builds fine, but breaks on the page.

[Help](https://keydocs.netlify.app/help/) | [한국어 도움말](https://keydocs.netlify.app/ko/help/)

![Demo: Upgrading React 18 to 19 turns prices into undefined24 with no type errors. keydocs flags defaultProps and moves it to a default parameter. Then changing jQuery 1.12 to 3.7 breaks a page, and Fix All repairs it](media/screenshots/demo.gif)

## What it checks

| Library | Example | Message |
|---|---|---|
| React | `Card.defaultProps = { size: 16 }` | Removed in React 19.0. Use default parameters |
| Next.js | `<Image quality={90} />` | Fails with a 400 in Next.js 16 unless `images.qualities` allows it |
| Tailwind CSS | `bg-black bg-opacity-50` | Removed in Tailwind CSS 4.0. Use `bg-black/50` |
| jQuery | `$("#agree").removeAttr("checked")` | No longer unchecks the box in jQuery 3.0. Use `.prop("checked", false)` |
| GSAP | `gsap.to(".box", { className: "+=on" })` | Removed in GSAP 3.0. Animate the properties directly |
| Swiper | `slidesPerVeiw: 3` | Did you mean `slidesPerView`? |
| Security | `swiper@11` in a `<script src>` | Known vulnerability. Update to 12.1.2 or later |
| Accessibility | `repeat: -1` | No pause button for a looping animation (WCAG 2.2.2) |

Sass and Lenis are supported too. Each message links to the official docs.

Old syntax that still works, such as `.bind()`, is only struck through. Errors that TypeScript already reports are not repeated.

keydocs reads library versions from `node_modules`, `package.json` or the `<script src>` tags on the page, so it also works in JSP, PHP and HTML projects without npm.

## Requirements

VS Code 1.74 or later, or Cursor.

## Getting started

1. Open a JavaScript, TypeScript, HTML, JSP, PHP, Vue, Svelte, CSS or SCSS file. Problems are highlighted as you type.
2. Hover over a highlighted word to see the reason.
3. Press **Ctrl+.** (Mac **⌘.**) to fix or ignore it.

## Features

- Fix one problem, every match in the file, or [on save](https://keydocs.netlify.app/help/#fix)
- [Preview an upgrade](https://keydocs.netlify.app/help/#upgrade) to see what a new library version breaks
- Find autoplay and looping motion without a pause button ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html))
- Search for an option or snippet with **Ctrl+Alt+/** (Mac **⌘⌥/**) and insert it
- Completion and hover for Swiper, GSAP and Lenis options

### Sidebar

Click the keydocs icon in the Activity Bar. It shows the option under your cursor. Click a row to insert it.

![Demo: the keydocs sidebar describes slidesPerView, then spaceBetween, then autoplay as the cursor moves](media/screenshots/sidebar.gif)

Available in English and Korean.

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

keydocs does not collect your code or usage data, and makes no network requests.

## Retro mode

Type `386` in the sidebar search. Type it again to go back.

![Demo: typing 386 turns the sidebar into a black and green terminal](media/screenshots/retro.gif)

## Feedback

[Report a false positive or wrong data](https://github.com/poseybutter/keydocs/issues)

## License

MIT
