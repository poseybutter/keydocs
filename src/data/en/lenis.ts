import type { EnTable } from "./types";

export const lenisEn: EnTable = {
  "lenis-sk-init": { title: "Basic Lenis setup" },
  "lenis-sk-gsap": {
    title: "Lenis with ScrollTrigger",
    note: "The GSAP ticker runs raf, so autoRaf is not used. time is in seconds, so multiply it by 1000",
  },
  "lenis-sk-import": { title: "Lenis npm import (with CSS)" },
  "lenis-lerp": { title: "Smoothness (0 to 1, smaller is smoother)" },
  "lenis-duration": { title: "Scroll duration (seconds)", note: "Ignored when `lerp` is set" },
  "lenis-wheel": { title: "Smooth wheel scrolling" },
  "lenis-multiplier": { title: "Wheel scroll speed multiplier" },
  "lenis-setup": { title: "Connect to GSAP ScrollTrigger", note: "Also call lenis.raf() in gsap.ticker so positions stay in sync" },
  "lenis-anchor": { title: "Scroll to a position or element", note: "Subtract the fixed header height, such as offset: -80" },
  "lenis-stop": { title: "Stop and resume scrolling", note: "Call stop() when a modal opens and start() when it closes" },
  "lenis-prevent": {
    title: "Turn Lenis off inside this element and use native scrolling",
    note: "For elements that scroll on their own, such as a modal body or dropdown list",
    tip: "This alone fixes most cases where a modal does not scroll, or the page behind it scrolls too",
  },
  "lenis-prevent-wheel-touch": { title: "Turn Lenis off for wheel only, or for touch only" },
  "lenis-prevent-fn": {
    title: "Choose the elements to exclude with a function (option)",
    note: 'Set it in code instead of an attribute: prevent: (node) => node.classList.contains("modal")',
  },
  "lenis-stopped-class": {
    title: "Class added to html while lenis.stop() is active",
    note: "lenis.css includes overflow: hidden, so stop() alone locks scrolling. Add any extra styles here",
  },
  "lenis-package": { title: "The package is now named lenis", note: "The old name @studio-freight/lenis no longer gets updates" },
  "lenis-css": {
    title: "Import the default Lenis CSS",
    note: "Contains the base styles Lenis needs on html.lenis (height, data-lenis-prevent and more). Scrolling may not work correctly without it",
  },
  "lenis-auto-raf": {
    title: "Let Lenis run requestAnimationFrame itself",
    note: "Turn it off when you run lenis.raf() from the GSAP ticker (it would run twice)",
  },
  "lenis-anchors": { title: 'Smooth scrolling for <a href="#id"> links', note: "Pass an object such as { offset: -80 } to use scrollTo options" },
  "lenis-sync-touch": { title: "Smooth touch scrolling on mobile too", note: "Off by default because it can feel unnatural on iOS" },
  "lenis-infinite": { title: "Infinite scrolling" },
  "lenis-react": { title: "Use it in React (lenis/react)", note: "Get the instance with the useLenis() hook" },
};
