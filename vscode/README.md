# keydocs

keydocs finds front-end code that passes type checking and builds fine, but breaks on the page.

[Help](https://keydocs.netlify.app/help/) | [한국어 도움말](https://keydocs.netlify.app/ko/help/)

![Demo: Upgrading React 18 to 19 turns prices into undefined24 with no type errors. keydocs flags defaultProps and moves it to a default parameter. Then changing jQuery 1.12 to 3.7 breaks a page, and Fix All repairs it](media/screenshots/demo.gif)

## Using keydocs with AI assistants

In code written by AI assistants, problems with library versions are more common than outdated syntax.

We asked three Claude models to write 90 front-end files (sliders, menus, modals, forms), then ran keydocs on them ([files and results](https://github.com/poseybutter/keydocs/tree/main/bench/fixtures)):

- All 12 files that load Swiper used a version with a **critical vulnerability**
- 10 sliders, banners and videos moved on their own with **no pause button**
- 5 places used outdated syntax

| | AI assistant | keydocs |
|---|---|---|
| Version a page loads | Has to search the project each time | Follows script tags, includes and `node_modules` for every file |
| Known vulnerabilities | Knows those from before its training | Compares with the GitHub Advisory Database |
| Options in that version | Answers from memory | Compares with the official type definitions |
| Checking the same code again | The answer can change | Always the same result, without using tokens |

The [Claude Code plugin](https://github.com/poseybutter/keydocs/tree/main/claude-plugin) sends these findings to Claude after each edit.

## Accuracy

- Each finding shows the version it was checked against and the file and line that load that version. Click it in the Problems panel to go there.
- Rules come from official migration guides and docs, and each message links to its source.
- In [16 public repositories](https://github.com/poseybutter/keydocs/blob/main/bench/repos.json) with 11,601 files, keydocs reports 13 findings. We checked all 13, and all are real problems.
- When keydocs cannot tell, it says nothing. That means it can miss problems, and it does not look for logic errors.

![Two findings in menu.js, each showing that head.jsp loads jQuery 3.7.1 on line 3](media/screenshots/evidence.png)

## What it checks

| Library | Example | Message |
|---|---|---|
| React | `Card.defaultProps = { size: 16 }` | React 19 ignores `defaultProps` on function components. Use default parameters |
| Next.js | `<Image quality={90} />` | Since Next.js 16, the request fails with a 400 error. Add the value to `images.qualities` |
| Tailwind CSS | `bg-black bg-opacity-50` | Use `bg-black/50` instead. Removed in Tailwind CSS 4 |
| jQuery | `$("#agree").removeAttr("checked")` | Since jQuery 3, this no longer unchecks the box. Use `.prop("checked", false)` |
| GSAP | `gsap.to(".box", { className: "+=on" })` | `className` can no longer be animated. Animate the properties directly |
| Swiper | `slidesPerVeiw: 3` | Did you mean `slidesPerView`? |
| Security | `swiper@11` in a `<script src>` | Swiper 11 has a known vulnerability. Update to 12.1.2 or later |
| Accessibility | `repeat: -1` | This endless animation has no pause button. Add one (WCAG 2.2.2) |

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
