# Changelog

## 0.0.9

- **Preview Upgrade**: see what breaks before you change a library version, split into what you can fix and ship first, what must change together, and what to check by hand. Right-click a folder to plan only that folder
- Scripts and fragments shared by pages with different library versions are checked against every version in use, and messages say which pages are affected
- New jQuery rules from the 1.9 and 3.0 upgrade guides: `$.ajax().success()`, `.removeAttr("checked")`, `.on("ready")`, `$("#")`, `$.browser`, `.toggle(fn, fn)` and the `hover` event name
- New rules from official guides: Sass division, `if()` and `feature-exists()`, more Sass color and map functions, React 18 deprecations, React's shallow renderer, and Swiper's Angular, Svelte and Solid components
- Upgrade plans look inside minified jQuery plugins for clear uses of removed features
- `.size()` and `.error()` on objects that are not jQuery are no longer reported

## 0.0.8

- React rules now work in `.jsx` and `.tsx` files that do not import React (the JSX transform used since React 17)
- New fix for React 19: move `defaultProps` on function components to default parameters
- Fix every match of the same problem in a file from the **Ctrl+.** menu, or run **keydocs: Fix All in This File**
- Fix on save with `"editor.codeActionsOnSave": { "source.fixAll.keydocs": "explicit" }`
- Ignore findings with `keydocs-disable-next-line`, `keydocs-disable-line` and `keydocs-disable` comments
- Turn a rule off for the project from the **Ctrl+.** menu
- The status bar shows only the libraries the current file uses, including versions from `node_modules`
- jQuery rules no longer match other functions that start with `$`, such as `$Fn().bind()`
- Completion no longer suggests options that your page's library version does not have. Search marks them, and the sidebar moves them to the end
- The sidebar shows the version the current page loads, not only the one in `node_modules`
- New demo and a rewritten help page

## 0.0.7

- Search and Insert keeps the most relevant result on top. Searching “gap” in a JavaScript file now starts with `spaceBetween` instead of unrelated shortcuts
- English search no longer matches letters across unrelated words
- The sidebar shows the Mac | Win switch only when shortcuts are visible, and no longer lists the item under the cursor twice

## 0.0.6

- Library versions are detected without npm, from the `<script src>` addresses and library files each page loads. The status bar shows the versions in use
- PHP files are checked, and JSP pages are checked against the versions they load
- Versions are followed through JSP and PHP includes, so shared fragments such as headers and footers use the right version
- Deprecated APIs that still work are now information (blue). Warnings (yellow) are kept for removed APIs and options your version does not have
- Third-party library files are no longer checked

## 0.0.5

- Item titles, notes and tips are now in English for Swiper, GSAP, Lenis, SCSS, JavaScript, jQuery, React, Emmet and editor shortcuts, in hover, completion, search and the sidebar
- New store page with a short demo
- Corrected the Swiper loop, rewind and realIndex notes (slides are rearranged, not duplicated, since v9)

## 0.0.4

- Fewer false positives: `console.error(x)`-style calls and custom `.unbind()` methods are no longer reported as jQuery; more bundled and minified third-party files are skipped
- New command **keydocs: Sync Project Settings**: detects library versions (`node_modules`, `<script src>`, library headers) and updates `keydocs.json` after you confirm

## 0.0.3

- New setting `keydocs.language` (auto, English, Korean); the sidebar now follows it too
- Flagged code is tinted (yellow: warning, blue: info). Turn off with `keydocs.highlight`
- Diagnostic messages, quick fixes and hover text are shown in English unless VS Code is set to Korean

- Accessibility check covers Slick and bxSlider autoplay
- Pause controls in included JSP files are recognized
- Fewer false positives: menu timers, commented-out videos, image pause buttons
- Commands and settings are localized (English · Korean); listing rewritten in English

## 0.0.2

- keydocs options now appear first when completing inside an empty options object
- README: web app address and screenshots
- Marketplace homepage and support links

## 0.0.1

- First release: search and insert, sidebar, starter snippets, option completion, code check, AI rules file
