(function () {
  var video = document.getElementById('hero-video');
  var toggle = document.getElementById('motion-toggle');
  var spin = null;

  // CDN을 불러오지 못해도 나머지 기능은 동작하도록 확인 후 실행
  if (window.gsap) {
    spin = gsap.to('#badge-ring', {
      rotation: 360,
      transformOrigin: '50% 50%',
      duration: 12,
      ease: 'none',
      repeat: -1
    });
  }

  function setMotion(on) {
    if (on) {
      // 브라우저가 자동 재생을 막으면 영상만 멈춘 상태로 둠
      var played = video.play();
      if (played) played.catch(function () {});
      if (spin) spin.play();
    } else {
      video.pause();
      if (spin) spin.pause();
    }
    moving = on;
    toggle.textContent = on ? '움직임 정지' : '움직임 재생';
  }

  // 기기에서 '동작 줄이기'를 켠 사용자에게는 멈춘 상태로 시작
  var moving = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  setMotion(moving);

  toggle.addEventListener('click', function () {
    setMotion(!moving);
  });

  if (window.Swiper) {
    new Swiper('.product-swiper', {
      slidesPerView: 1.2,
      spaceBetween: 16,
      breakpoints: {
        640: { slidesPerView: 2, spaceBetween: 20 },
        1024: { slidesPerView: 3, spaceBetween: 24 }
      },
      navigation: {
        prevEl: '.product-swiper .swiper-button-prev',
        nextEl: '.product-swiper .swiper-button-next'
      },
      pagination: {
        el: '.product-swiper .swiper-pagination',
        clickable: true
      },
      keyboard: { enabled: true },
      a11y: {
        prevSlideMessage: '이전 상품',
        nextSlideMessage: '다음 상품',
        firstSlideMessage: '첫 번째 상품입니다',
        lastSlideMessage: '마지막 상품입니다',
        paginationBulletMessage: '{{index}}번째 상품으로 이동'
      }
    });
  }
})();
