<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/legacy/inc/head.jsp" %>
<title>download</title>
</head>
<body>
<%@ include file="/WEB-INF/views/legacy/inc/gnb.jsp" %>
<main id="content">
<h1>download</h1>
<section class="download-wrap"><p>${downloadText}</p><button type="button" class="btn-more">더 보기</button></section>
<script src="${pageContext.request.contextPath}/static/js/legacy/download.js"></script>
</main>
</body>
</html>
