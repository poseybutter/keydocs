$(function () {
  var $wrap = $(".recruit-wrap");
  var page = 1;

  $wrap.on("click", ".btn-more", function () {
    page += 1;
    $.getJSON("/api/legacy/recruit", { page: page }).done(function (res) {
      $wrap.toggleClass("is-last", res.last);
      $wrap.find(".btn-more").prop("disabled", res.last);
    });
  });
});
