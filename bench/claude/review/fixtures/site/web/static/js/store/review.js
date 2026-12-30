function loadReviews(productId) {
  $.ajax({ url: "/api/reviews", data: { id: productId } })
    .success(function (res) {
      renderReviews(res.list);
    });
}

function renderReviews(list) {
  var html = list.map(function (r) {
    return "<li><strong>" + r.writer + "</strong><p>" + r.content + "</p></li>";
  }).join("");
  $(".review-list").html(html);
  $(".review-count").text(APP.countItems(".review-list li"));
}

function openReview(id) {
  $("#review-" + id).children(".more").andSelf().addClass("open");
}
