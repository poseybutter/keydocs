(function () {
  const video = document.getElementById('hero-video');
  const toggle = document.getElementById('motion-toggle');

  // CDN을 불러오지 못해도 영상 정지 버튼은 동작하도록 확인
  const badgeSpin = window.gsap
    ? gsap.to('#badge-ring', {
        rotation: 360,
        transformOrigin: '50% 50%',
        duration: 12,
        ease: 'none',
        repeat: -1
      })
    : null;

  let moving;

  function setMoving(next) {
    moving = next;
    toggle.textContent = moving ? '움직임 정지' : '움직임 재생';

    if (moving) {
      // 브라우저가 자동 재생을 막으면 거부되므로 오류만 막아 둠
      video.play().catch(function () {});
      if (badgeSpin) badgeSpin.play();
    } else {
      video.pause();
      if (badgeSpin) badgeSpin.pause();
    }
  }

  toggle.addEventListener('click', function () {
    setMoving(!moving);
  });

  // 기기에서 '동작 줄이기'를 켠 사용자에게는 멈춘 상태로 시작
  setMoving(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  if (window.Swiper) {
    new Swiper('#product-swiper', {
      slidesPerView: 1.2,
      spaceBetween: 16,
      navigation: {
        prevEl: '#product-swiper .swiper-button-prev',
        nextEl: '#product-swiper .swiper-button-next'
      },
      pagination: {
        el: '#product-swiper .swiper-pagination',
        clickable: true
      },
      keyboard: { enabled: true },
      a11y: {
        prevSlideMessage: '이전 상품',
        nextSlideMessage: '다음 상품',
        firstSlideMessage: '첫 번째 상품입니다',
        lastSlideMessage: '마지막 상품입니다',
        paginationBulletMessage: '{{index}}번째 상품으로 이동'
      },
      breakpoints: {
        640: { slidesPerView: 2, spaceBetween: 20 },
        1024: { slidesPerView: 3, spaceBetween: 24 }
      }
    });
  }
})();
