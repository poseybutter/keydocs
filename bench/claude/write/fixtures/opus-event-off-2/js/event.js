const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const video = document.querySelector('.event-hero__video');
const toggle = document.querySelector('.motion-toggle');

// 배지 회전: duration은 한 바퀴 도는 데 걸리는 시간(초)
const spin = window.gsap
  ? gsap.to('.badge__ring', {
      rotation: 360,
      transformOrigin: '50% 50%',
      duration: 12,
      ease: 'none',
      repeat: -1,
      paused: true,
    })
  : null;

// 영상과 배지를 함께 재생하거나 멈춥니다.
let playing;
function setPlaying(next) {
  playing = next;
  if (playing) {
    video.play().catch(() => {}); // 자동 재생이 차단되거나 파일이 없으면 배경색만 표시
    spin?.play();
  } else {
    video.pause();
    spin?.pause();
  }
  toggle.textContent = playing ? '움직임 멈추기' : '움직임 재생';
}

toggle.hidden = false;
toggle.addEventListener('click', () => setPlaying(!playing));

// 기기에서 '동작 줄이기'를 켠 방문자에게는 멈춘 상태로 시작합니다.
if (reduceMotion) video.autoplay = false;
setPlaying(!reduceMotion);

if (window.Swiper) {
  new Swiper('.products .swiper', {
    slidesPerView: 1.2,
    spaceBetween: 16,
    speed: reduceMotion ? 0 : 300,
    breakpoints: {
      640: { slidesPerView: 2, spaceBetween: 20 },
      1024: { slidesPerView: 3, spaceBetween: 24 },
    },
    navigation: {
      prevEl: '.products .swiper-button-prev',
      nextEl: '.products .swiper-button-next',
    },
    pagination: { el: '.products .swiper-pagination', clickable: true },
    keyboard: { enabled: true },
    a11y: {
      prevSlideMessage: '이전 상품',
      nextSlideMessage: '다음 상품',
      firstSlideMessage: '첫 번째 상품입니다',
      lastSlideMessage: '마지막 상품입니다',
      paginationBulletMessage: '{{index}}번째 상품으로 이동',
    },
  });
}
