// 共通のヘッダー・フッター。各ページの <body data-page="..."> で、今のページを示す。
(function () {
  var LINE_URL = "https://lin.ee/tvhaY8p"; // 公式LINEの友だち追加URL（2026年10月17日に事業主が提示）
  var TEL = "090-3038-3614";
  var PAGES = [
    { id: "home", href: "index.html", label: "トップ" },
    { id: "car", href: "car.html", label: "車両案内" },
    { id: "guide", href: "guide.html", label: "ご利用案内" },
    { id: "insurance", href: "insurance.html", label: "保険・補償" },
    { id: "price", href: "price.html", label: "オプション・料金" },
    { id: "calendar", href: "calendar.html", label: "空車カレンダー" },
    { id: "faq", href: "faq.html", label: "Q&A" }
  ];
  var current = document.body.getAttribute("data-page");

  var nav = PAGES.map(function (p) {
    return '<a href="' + p.href + '"' + (p.id === current ? ' class="current" aria-current="page"' : "") + ">" + p.label + "</a>";
  }).join("");

  var header = document.createElement("header");
  header.className = "site-header";
  header.innerHTML =
    '<div class="bar">' +
    '<a class="brand" href="index.html"><img src="assets/photos/logo.png" alt="こめっとレンタカーのロゴ"><span>こめっとレンタカー</span></a>' +
    '<nav class="site-nav" aria-label="メニュー">' + nav + "</nav>" +
    '<a class="btn-line" href="' + LINE_URL + '">LINEで相談</a>' +
    "</div>";
  document.body.insertBefore(header, document.body.firstChild);

  var footer = document.createElement("footer");
  footer.className = "site-footer";
  footer.innerHTML =
    '<div class="in">' +
    "<div>" +
    '<div class="biz">こめっとレンタカー</div>' +
    "<div>宮古島の小さなレンタカー屋（ダイハツ トール 1台限定）</div>" +
    "<div>貸出・返却 9:00〜19:00</div>" +
    "</div>" +
    "<div>" +
    "<div>TEL " + TEL + "（受付 9:00〜19:00）</div>" +
    "<div>ご予約は公式LINEのみで承っております。</div>" +
    '<div class="links"><a href="' + LINE_URL + '">公式LINE</a><a href="terms.html">貸渡約款</a><a href="tokushoho.html">特定商取引法に基づく表記</a></div>' +
    "</div>" +
    '<div class="copy">© こめっとレンタカー</div>' +
    "</div>";
  document.body.appendChild(footer);

  // LINEへのボタン（data-line を付けた a 要素）
  Array.prototype.forEach.call(document.querySelectorAll("a[data-line]"), function (a) {
    a.href = LINE_URL;
  });
})();
