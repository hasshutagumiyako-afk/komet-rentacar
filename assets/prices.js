// 料金・オプション・ハイシーズンの日付は、このファイルだけで管理する。
// 金額は税込（円）。2026年12月1日以降の新規予約からの料金。
window.KOMET_PRICES = {
  asOf: "2026年12月1日以降の新規予約",
  base: {
    regular: { h2: 2200, h8: 3300, h24: 4400, ext: 4400 },
    peak:    { h2: 3300, h8: 4400, h24: 5500, ext: 5500 }
  },
  peakPeriods: [
    "3月20日〜4月5日（春休み）",
    "4月29日〜5月6日（ゴールデンウィーク）",
    "7月1日〜8月31日（夏季）",
    "12月28日〜1月3日（年末年始）"
  ],
  options: {
    noc:         { name: "NOC・免責補償", price: 1100, unit: "24時間ごと" },
    childseat:   { name: "チャイルドシート / ジュニアシート", price: 0, unit: "期間中・1台" },
    stroller:    { name: "ベビーカー", price: 1100, unit: "期間中・1台" },
    seatOnly:    { name: "チャイルドシート／ジュニアシートのみのレンタル", price: 1000, unit: "24時間ごと" },
    miyakoAirport:  { name: "宮古空港 送迎", price: 0, unit: "" },
    shimojiAirport: { name: "下地島空港 送迎", price: 550, unit: "片道" },
    hotelMax:    { name: "宿泊施設への送迎", price: 1100, unit: "片道・最大" }
  }
};
window.komet = window.komet || {};
window.komet.yen = function (n) { return n === 0 ? "無料" : n.toLocaleString("ja-JP") + "円"; };
// data-price="options.noc.price" の要素に金額を入れる
window.komet.fill = function () {
  Array.prototype.forEach.call(document.querySelectorAll("[data-price]"), function (el) {
    var v = el.getAttribute("data-price").split(".").reduce(function (o, k) { return o && o[k]; }, window.KOMET_PRICES);
    if (typeof v === "number") el.textContent = window.komet.yen(v);
  });
};
