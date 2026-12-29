# Changelog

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
