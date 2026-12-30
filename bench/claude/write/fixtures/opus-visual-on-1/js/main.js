const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const controls = document.querySelector('.visual-controls');
const toggle = document.querySelector('.visual-toggle');

const swiper = new Swiper('.main-visual .swiper', {
  loop: true,
  speed: reduceMotion ? 0 : 600,
  autoplay: {
    delay: 4000,
    disableOnInteraction: false,
  },
  pagination: {
    el: '.visual-controls .swiper-pagination',
    clickable: true,
  },
  a11y: {
    paginationBulletMessage: '{{index}}번 슬라이드로 이동',
    slideLabelMessage: '{{slidesLength}}장 중 {{index}}번째',
  },
});

function updateToggle() {
  toggle.textContent = swiper.autoplay.running ? '일시정지' : '재생';
  toggle.setAttribute('aria-label', `슬라이드 자동 넘김 ${toggle.textContent}`);
}

swiper.on('autoplayStart', updateToggle);
swiper.on('autoplayStop', updateToggle);

toggle.addEventListener('click', () => {
  if (swiper.autoplay.running) {
    swiper.autoplay.stop();
  } else {
    swiper.autoplay.start();
  }
});

// 기기에서 '동작 줄이기'를 켠 사용자는 정지 상태로 시작
if (reduceMotion) swiper.autoplay.stop();

updateToggle();
controls.hidden = false;
