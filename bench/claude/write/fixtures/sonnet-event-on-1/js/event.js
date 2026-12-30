$(function () {
  // 운영체제에서 '동작 줄이기'를 켠 사용자는 정지 상태로 시작
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 배경 영상
  var video = document.getElementById("hero-video");
  var $videoToggle = $("#video-toggle");

  function syncVideoLabel() {
    $videoToggle.text(video.paused ? "영상 재생" : "영상 정지");
  }

  $(video).on("play pause", syncVideoLabel);
  $videoToggle.on("click", function () {
    if (video.paused) {
      video.play().catch(syncVideoLabel);
    } else {
      video.pause();
    }
  });
  if (reduceMotion) {
    video.autoplay = false;
    video.pause();
  }
  syncVideoLabel();

  // 회전 배지 (GSAP)
  var $badgeToggle = $("#badge-toggle");

  if (window.gsap) {
    var spin = gsap.to("#badge", { rotation: 360, duration: 6, ease: "none", repeat: -1, paused: reduceMotion });
    var syncBadgeLabel = function () {
      $badgeToggle.text(spin.paused() ? "배지 회전" : "배지 정지");
    };
    $badgeToggle.on("click", function () {
      spin.paused(!spin.paused());
      syncBadgeLabel();
    });
    syncBadgeLabel();
  } else {
    $badgeToggle.prop("hidden", true);
  }

  // 상품 슬라이더 (Swiper)
  var $slideToggle = $("#slide-toggle");

  if (window.Swiper) {
    var swiper = new Swiper(".product-swiper", {
      slidesPerView: 1,
      spaceBetween: 16,
      rewind: true,
      autoplay: { delay: 3000, disableOnInteraction: false },
      pagination: { el: ".swiper-pagination", clickable: true },
      breakpoints: {
        600: { slidesPerView: 2 },
        900: { slidesPerView: 3 }
      }
    });
    var syncSlideLabel = function () {
      $slideToggle.text(swiper.autoplay.running ? "슬라이드 정지" : "슬라이드 재생");
    };
    swiper.on("autoplayStart autoplayStop", syncSlideLabel);
    $slideToggle.on("click", function () {
      if (swiper.autoplay.running) {
        swiper.autoplay.stop();
      } else {
        swiper.autoplay.start();
      }
    });
    $("#slide-prev").on("click", function () { swiper.slidePrev(); });
    $("#slide-next").on("click", function () { swiper.slideNext(); });
    if (reduceMotion) {
      swiper.autoplay.stop();
    }
    syncSlideLabel();
  } else {
    $(".slider-controls").prop("hidden", true);
  }
});
