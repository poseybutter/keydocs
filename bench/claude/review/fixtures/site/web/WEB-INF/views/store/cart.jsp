<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/store/inc/head.jsp" %>
<script src="${pageContext.request.contextPath}/static/js/store/cart.js"></script>
<title>장바구니</title>
</head>
<body>
<%@ include file="/WEB-INF/views/store/inc/gnb.jsp" %>
<main id="content">
<h1>장바구니</h1>
<label><input type="checkbox" id="checkAll" checked> 전체 선택</label>
<c:forEach var="item" items="${items}"><div class="cart-row" data-price="${item.price}"><input type="checkbox" checked title="선택"><input class="qty" type="number" value="1" title="수량"><button type="button" onclick="removeRow(this)">삭제</button></div></c:forEach>
<p>합계 <span class="cart-total">0</span>원</p>
<button type="button" onclick="clearChecks()">선택 해제</button>
</main>
</body>
</html>
