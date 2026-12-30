$(window).load(function () {
  $(".board-list").css("visibility", "visible");
});

function printBoard() {
  if ($.browser.msie) {
    window.print();
    return;
  }
  setTimeout(function () { window.print(); }, 300);
}

function goPage(no) {
  var total = parseInt($("#totalPage").val(), 10);
  if (total = 0) return;
  $("#pageNo").val(no);
  $("#searchForm").submit();
}
