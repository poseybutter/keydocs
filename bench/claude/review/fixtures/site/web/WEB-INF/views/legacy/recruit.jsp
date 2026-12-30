<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/legacy/inc/head.jsp" %>
<title>recruit</title>
</head>
<body>
<%@ include file="/WEB-INF/views/legacy/inc/gnb.jsp" %>
<main id="content">
<h1>recruit</h1>
<section class="recruit-wrap"><p>${recruitText}</p><button type="button" class="btn-more">더 보기</button></section>
<script src="${pageContext.request.contextPath}/static/js/legacy/recruit.js"></script>
</main>
</body>
</html>
