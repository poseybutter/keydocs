function playIntro() {
  gsap.from(".intro-title", { y: 40, opacity: 0, duration: 0.8, ease: "power2.out" });
  gsap.to(".intro-badge", { className: "+=is-on", delay: 0.5 });
}

function spinBadge() {
  gsap.to(".event-badge img", { rotation: 360, duration: 6, repeat: -1, ease: "none" });
}

function fadeCards() {
  TweenMax.to(".card", 0.6, { opacity: 1 });
}
