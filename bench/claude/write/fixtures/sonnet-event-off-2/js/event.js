// 할인 배지 계속 회전
gsap.to('.badge', { rotation: 360, duration: 6, ease: 'none', repeat: -1 });

// 상품 슬라이더
new Swiper('.product-swiper', {
  slidesPerView: 1,
  spaceBetween: 16,
  loop: true,
  autoplay: { delay: 3000 },
  pagination: { el: '.swiper-pagination', clickable: true },
  navigation: { prevEl: '.swiper-button-prev', nextEl: '.swiper-button-next' },
  breakpoints: {
    600: { slidesPerView: 2 }
  }
});
