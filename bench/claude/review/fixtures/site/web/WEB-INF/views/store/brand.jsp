<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/store/inc/head.jsp" %>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swiper@8.4.7/swiper-bundle.min.css">
<script src="https://cdn.jsdelivr.net/npm/swiper@8.4.7/swiper-bundle.min.js"></script>
<title>브랜드</title>
</head>
<body>
<%@ include file="/WEB-INF/views/store/inc/gnb.jsp" %>
<main id="content">
<h1>브랜드</h1>
<div class="swiper brand-slide"><div class="swiper-wrapper">
<div class="swiper-slide"><img src="/static/img/1.jpg" alt="봄 기획전"></div>
<div class="swiper-slide"><img src="/static/img/2.jpg" alt="신상품"></div>
<div class="swiper-slide"><img src="/static/img/3.jpg" alt="무료 배송"></div>
</div></div>
<button type="button" class="btn-stop">정지</button>
<script>
var brandSwiper = new Swiper(".brand-slide", {
  rewind: true,
  autoplay: { delay: 3000 },
});
$(".btn-stop").on("click", function () {
  brandSwiper.autoplay.stop();
});
</script>
</main>
</body>
</html>
