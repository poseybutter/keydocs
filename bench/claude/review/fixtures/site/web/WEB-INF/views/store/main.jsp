<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/store/inc/head.jsp" %>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swiper@11.0.5/swiper-bundle.min.css">
<script src="https://cdn.jsdelivr.net/npm/swiper@11.0.5/swiper-bundle.min.js"></script>
<script src="${pageContext.request.contextPath}/static/js/store/motion.js"></script>
<title>스토어</title>
</head>
<body>
<%@ include file="/WEB-INF/views/store/inc/gnb.jsp" %>
<main id="content">
<h1>스토어</h1>
<div class="swiper main-visual"><div class="swiper-wrapper">
<div class="swiper-slide"><img src="/static/img/1.jpg" alt="봄 기획전"></div>
<div class="swiper-slide"><img src="/static/img/2.jpg" alt="신상품"></div>
<div class="swiper-slide"><img src="/static/img/3.jpg" alt="무료 배송"></div>
</div><div class="swiper-pagination"></div></div>
<script>
new Swiper(".main-visual", {
  loop: true,
  slidesPerVeiw: 1,
  lazy: true,
  autoplay: { delay: 4000, disableOnInteraction: false },
  pagination: { el: ".swiper-pagination", clickable: true },
});
playIntro();
</script>
</main>
</body>
</html>
