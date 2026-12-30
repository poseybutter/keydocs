$(function () {
  // 로고 묶음을 하나 복제해 이어 붙입니다. 복제본은 스크린 리더에서 숨깁니다.
  const $marquee = $(".marquee");
  const $clone = $marquee.children(".marquee-group").clone().attr("aria-hidden", "true");
  $clone.find("img").attr("alt", "");
  $marquee.append($clone).addClass("is-ready");

  $(".marquee-toggle")
    .prop("hidden", false)
    .on("click", function () {
      const paused = !$marquee.hasClass("is-paused");
      $marquee.toggleClass("is-paused", paused);
      $(this).text(paused ? "배너 재생" : "배너 정지");
    });

  new Swiper(".review-swiper", {
    slidesPerView: 1,
    spaceBetween: 20,
    breakpoints: {
      640: { slidesPerView: 2 },
      1000: { slidesPerView: 3 }
    },
    navigation: {
      prevEl: ".review-prev",
      nextEl: ".review-next"
    },
    pagination: {
      el: ".reviews .swiper-pagination",
      clickable: true
    },
    a11y: {
      prevSlideMessage: "이전 후기",
      nextSlideMessage: "다음 후기",
      firstSlideMessage: "첫 번째 후기입니다",
      lastSlideMessage: "마지막 후기입니다",
      paginationBulletMessage: "{{index}}번째 후기로 이동"
    }
  });
});
