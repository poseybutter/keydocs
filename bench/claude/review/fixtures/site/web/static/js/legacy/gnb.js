$(function () {
  var $menu = $(".gnb > li");
  $menu.bind("mouseenter", function () {
    $(this).addClass("on").siblings().andSelf().find(".depth2").stop().slideDown(150);
  });
  $(".gnb").live("mouseleave", function () {
    $menu.removeClass("on");
  });
  if ($menu.size() > 5) $(".gnb").addClass("wide");
});
