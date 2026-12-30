(() => {
  const controls = document.querySelector('.visual-controls');
  const toggle = document.querySelector('.visual-toggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const swiper = new Swiper('.visual', {
    loop: true,
    speed: reduceMotion ? 0 : 600,
    autoplay: {
      delay: 4000,
      disableOnInteraction: false,
    },
    pagination: {
      el: '.visual-pagination',
      clickable: true,
    },
    a11y: {
      paginationBulletMessage: '{{index}}번 슬라이드로 이동',
      slideLabelMessage: '{{slidesLength}}장 중 {{index}}번째',
    },
  });

  const updateToggle = () => {
    const running = swiper.autoplay.running;
    toggle.textContent = running ? '정지' : '재생';
    toggle.setAttribute('aria-label', running ? '자동 넘김 정지' : '자동 넘김 재생');
  };

  swiper.on('autoplayStart', updateToggle);
  swiper.on('autoplayStop', updateToggle);

  toggle.addEventListener('click', () => {
    if (swiper.autoplay.running) {
      swiper.autoplay.stop();
    } else {
      swiper.autoplay.start();
    }
  });

  // 동작 줄이기를 설정한 사용자에게는 정지 상태로 시작
  if (reduceMotion) swiper.autoplay.stop();

  updateToggle();
  controls.hidden = false;
})();
