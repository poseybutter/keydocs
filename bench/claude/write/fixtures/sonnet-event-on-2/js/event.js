// "동작 줄이기"를 켠 사용자에게는 멈춘 상태로 시작
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 배경 영상
const video = document.querySelector(".hero-video");
const videoToggle = document.querySelector("#video-toggle");

function updateVideoButton() {
  videoToggle.textContent = video.paused ? "영상 재생" : "영상 정지";
}
// 자동 재생이 차단된 경우에도 버튼 글자가 실제 상태를 따라감
video.addEventListener("play", updateVideoButton);
video.addEventListener("pause", updateVideoButton);
videoToggle.addEventListener("click", () => {
  if (video.paused) {
    video.play().catch(updateVideoButton);
  } else {
    video.pause();
  }
});
if (reduceMotion) {
  video.autoplay = false;
  video.pause();
}
updateVideoButton();

// 회전 배지 (GSAP)
const badgeToggle = document.querySelector("#badge-toggle");

if (window.gsap) {
  const spin = gsap.to(".badge", {
    rotation: 360,
    duration: 8,
    ease: "none",
    repeat: -1,
    paused: reduceMotion
  });
  const updateBadgeButton = () => {
    badgeToggle.textContent = spin.paused() ? "배지 회전" : "배지 정지";
  };
  badgeToggle.addEventListener("click", () => {
    spin.paused(!spin.paused());
    updateBadgeButton();
  });
  updateBadgeButton();
} else {
  badgeToggle.hidden = true;
}

// 상품 슬라이더 (Swiper)
const slideToggle = document.querySelector("#slide-toggle");

if (window.Swiper) {
  const swiper = new Swiper(".product-swiper", {
    slidesPerView: 1,
    spaceBetween: 16,
    rewind: true,
    autoplay: {
      delay: 3000,
      disableOnInteraction: false
    },
    pagination: {
      el: ".swiper-pagination",
      clickable: true
    },
    navigation: {
      prevEl: "#slide-prev",
      nextEl: "#slide-next"
    },
    breakpoints: {
      600: { slidesPerView: 2 },
      900: { slidesPerView: 3 }
    }
  });
  const updateSlideButton = () => {
    slideToggle.textContent = swiper.autoplay.running ? "슬라이드 정지" : "슬라이드 재생";
  };
  swiper.on("autoplayStart", updateSlideButton);
  swiper.on("autoplayStop", updateSlideButton);
  slideToggle.addEventListener("click", () => {
    if (swiper.autoplay.running) {
      swiper.autoplay.stop();
    } else {
      swiper.autoplay.start();
    }
  });
  if (reduceMotion) swiper.autoplay.stop();
  updateSlideButton();
} else {
  document.querySelector(".slider-controls").hidden = true;
}
