<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/store/inc/head.jsp" %>
<title>category</title>
</head>
<body>
<%@ include file="/WEB-INF/views/store/inc/gnb.jsp" %>
<main id="content">
<h1>category</h1>
<section class="category-wrap"><c:forEach var="i" items="${list}"><article class="card"><h2>${i.name}</h2></article></c:forEach><button type="button" class="btn-more">더 보기</button></section>
<script src="${pageContext.request.contextPath}/static/js/store/category.js"></script>
</main>
</body>
</html>
