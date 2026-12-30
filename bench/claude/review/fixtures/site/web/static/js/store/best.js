$(function () {
  var $wrap = $(".best-wrap");
  var page = 1;

  $wrap.on("click", ".btn-more", function () {
    page += 1;
    $.getJSON("/api/store/best", { page: page }).done(function (res) {
      $wrap.toggleClass("is-last", res.last);
      $wrap.find(".btn-more").prop("disabled", res.last);
    });
  });
});
