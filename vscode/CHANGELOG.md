# Changelog

## 0.0.10

- Pages that load a library version with known security vulnerabilities are reported, with the version that fixes them
- Added Next.js and Tailwind CSS
- Updated Sass to 2.x, including removed color functions such as `red()` and `@elseif`
- Upgrade previews support Tailwind CSS 4 and Next.js 16, and cover more of GSAP 3
- More removed jQuery 4 features found in minified plugins
- Old syntax that still works is struck through instead of highlighted
- Errors that TypeScript already reports are no longer repeated
- Versions are read from `package.json` before packages are installed
- CSS files are checked for Tailwind CSS
- Each finding shows which version it was checked against, and the file and line that load it
- Messages now say what to do first, in full sentences
- Shorter descriptions, now in English for every shortcut
- Fixed `keydocs.json` marking valid versions such as `3.7` as errors
- Fixed pause buttons labeled "멈추기" or "중지" not being recognized
- Fixed timers near names like `controller` being reported as rotating banners

## 0.0.9

- Added **Preview Upgrade**, which shows what breaks before you change a library version. Right-click a folder to check only that folder
- Scripts shared by pages with different library versions are checked against every version
- Added jQuery 1.9 and 3.0 rules, including `$.ajax().success()`, `.removeAttr("checked")` and `$.browser`
- Added Sass division and `if()`, React 18 deprecations, and Swiper components for Angular, Svelte and Solid
- Upgrade previews also check minified jQuery plugins
- Fixed `.size()` and `.error()` being reported on objects that are not jQuery

## 0.0.8

- React rules work in `.jsx` and `.tsx` files that do not import React
- Added a fix that moves `defaultProps` to default parameters
- Added **Fix All in This File**
- Added fix on save with `"editor.codeActionsOnSave": { "source.fixAll.keydocs": "explicit" }`
- Added `keydocs-disable` comments, and turning a rule off from the **Ctrl+.** menu
- The status bar shows only the libraries the current file uses, including versions from `node_modules`
- Fixed jQuery rules matching other functions that start with `$`, such as `$Fn().bind()`
- Completion leaves out options your library version does not have
- The sidebar shows the version the current page loads, not only the one in `node_modules`
- Updated the help page

## 0.0.7

- Better search order. Searching “gap” in a JavaScript file now starts with `spaceBetween`
- The Mac and Windows switch is hidden when there are no shortcuts in the sidebar

## 0.0.6

- Library versions are detected without npm, from `<script src>` tags and library files
- Added PHP files and support for JSP and PHP includes
- Added library versions to the status bar
- Deprecated APIs that still work are shown as information instead of warnings
- Third-party library files are skipped

## 0.0.5

- Added English descriptions for library options and editor shortcuts
- Corrected the Swiper `loop`, `rewind` and `realIndex` notes

## 0.0.4

- Added **Sync Project Settings**, which saves the library versions in your project to `keydocs.json`
- Fixed `console.error(x)` and custom `.unbind()` methods being reported as jQuery

## 0.0.3

- Added English messages and the `keydocs.language` setting
- Added background colors for problems. Turn them off with `keydocs.highlight`
- The accessibility check covers Slick and bxSlider
- Fixed menu timers and commented-out videos being reported

## 0.0.2

- keydocs options appear first in completion

## 0.0.1

- First release
