$(function () {
  var $header = $(".store-header");
  $(window).on("scroll", function () {
    $header.toggleClass("fixed", $(this).scrollTop() > 80);
  });
  $(".btn-search").bind("click", function () {
    $(".search-layer").toggleClass("open");
    $("#keyword").trigger("focus");
  });
});
