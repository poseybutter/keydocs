$(function () {
  var $wrap = $(".return-wrap");
  var page = 1;

  $wrap.on("click", ".btn-more", function () {
    page += 1;
    $.getJSON("/api/store/return", { page: page }).done(function (res) {
      $wrap.toggleClass("is-last", res.last);
      $wrap.find(".btn-more").prop("disabled", res.last);
    });
  });

  $wrap.find("a").each(function () {
    if (this.hostname !== location.hostname) $(this).attr("rel", "noopener");
  });
});
