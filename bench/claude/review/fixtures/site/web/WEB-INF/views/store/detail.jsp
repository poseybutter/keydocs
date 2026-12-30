<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/store/inc/head.jsp" %>
<script src="${pageContext.request.contextPath}/static/js/store/review.js"></script>
<title>상품 상세</title>
</head>
<body>
<%@ include file="/WEB-INF/views/store/inc/gnb.jsp" %>
<main id="content">
<h1>상품 상세</h1>
<input type="hidden" id="productId" value="${product.id}">
<p class="price" id="price">${product.price}</p>
<ul class="review-list"></ul><span class="review-count"></span>
<script>
$(window).load(function () {
  loadReviews($("#productNo").val());
});
</script>
</main>
</body>
</html>
