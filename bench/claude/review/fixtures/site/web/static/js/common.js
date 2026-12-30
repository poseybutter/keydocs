/* 공통 스크립트 */
var APP = window.APP || {};

APP.format = function (n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

APP.countItems = function (selector) {
  return $(selector).size();
};

APP.toggle = function (selector, className) {
  $(selector).toggleClass(className);
};

APP.param = function (name) {
  var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search);
  return m ? decodeURIComponent(m[1]) : "";
};
