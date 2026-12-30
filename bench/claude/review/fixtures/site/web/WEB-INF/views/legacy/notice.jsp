<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<!DOCTYPE html>
<html lang="ko">
<head>
<%@ include file="/WEB-INF/views/legacy/inc/head.jsp" %>
<title>공지사항</title>
</head>
<body>
<%@ include file="/WEB-INF/views/legacy/inc/gnb.jsp" %>
<main id="content">
<h1>공지사항</h1>
<ul class="notice-roll"><li><a href="/board/1">서비스 점검 안내</a></li><li><a href="/board/2">약관 변경 안내</a></li></ul>
<script>
var $roll = $(".notice-roll");
function rolling() {
  $roll.animate({ top: -30 }, 400, function () {
    $roll.css("top", 0).append($roll.children().first());
  });
}
setInterval(rolling, 3000);
</script>
</main>
</body>
</html>
