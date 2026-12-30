$(document).on("ready", function () {
  updateTotal();
});

function updateTotal() {
  var sum = 0;
  $(".cart-row").each(function () {
    sum += Number($(this).data("price")) * Number($(this).find(".qty").val());
  });
  $(".cart-total").text(APP.format(sum));
}

function clearChecks() {
  $("#checkAll, .cart-row input[type=checkbox]").removeAttr("checked");
  updateTotal();
}

function removeRow(btn) {
  $(btn).closest(".cart-row").remove();
  updateTotal();
}
