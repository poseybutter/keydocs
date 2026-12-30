(function () {
  var video = document.querySelector('.event-hero-video');
  var toggle = document.querySelector('.event-motion-toggle');

  // 배지 회전: 한 바퀴 12초, 무한 반복
  var spin = window.gsap && gsap.to('.event-badge-ring', {
    rotation: 360,
    duration: 12,
    ease: 'none',
    repeat: -1,
    transformOrigin: '50% 50%'
  });

  // 영상과 배지를 함께 재생하거나 정지
  var moving;
  function setMoving(next) {
    moving = next;
    if (moving) {
      // 파일이 없거나 브라우저가 자동 재생을 막으면 배경색만 보입니다
      video.play().catch(function () {});
    } else {
      video.pause();
    }
    if (spin) spin.paused(!moving);
    toggle.textContent = moving ? '움직임 정지' : '움직임 재생';
  }

  // OS에서 '동작 줄이기'를 켠 방문자에게는 정지 상태로 시작
  setMoving(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  toggle.hidden = false;
  toggle.addEventListener('click', function () { setMoving(!moving); });

  if (window.Swiper) {
    new Swiper('.event-products .swiper', {
      slidesPerView: 1.2,
      spaceBetween: 16,
      breakpoints: {
        600: { slidesPerView: 2, spaceBetween: 20 },
        960: { slidesPerView: 3, spaceBetween: 24 }
      },
      pagination: { el: '.swiper-pagination', clickable: true },
      navigation: { prevEl: '.swiper-button-prev', nextEl: '.swiper-button-next' },
      keyboard: { enabled: true },
      a11y: {
        prevSlideMessage: '이전 상품',
        nextSlideMessage: '다음 상품',
        firstSlideMessage: '첫 번째 상품입니다',
        lastSlideMessage: '마지막 상품입니다',
        paginationBulletMessage: '{{index}}번째 상품으로 이동',
        slideLabelMessage: '{{slidesLength}}개 중 {{index}}번째'
      }
    });
  }
})();
