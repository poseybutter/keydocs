$(function () {
  // 로고 배너 정지 / 재생
  $(".marquee-toggle").on("click", function () {
    var paused = $(".marquee").toggleClass("is-paused").hasClass("is-paused");
    $(this).text(paused ? "로고 흐름 재생" : "로고 흐름 정지");
  });

  // 고객 후기 슬라이더
  new Swiper(".review-swiper", {
    slidesPerView: 1,
    spaceBetween: 16,
    breakpoints: {
      640: { slidesPerView: 2 },
      1024: { slidesPerView: 3 }
    },
    navigation: {
      prevEl: ".review-prev",
      nextEl: ".review-next"
    },
    pagination: {
      el: ".review-pagination",
      clickable: true
    },
    keyboard: { enabled: true }
  });
});
