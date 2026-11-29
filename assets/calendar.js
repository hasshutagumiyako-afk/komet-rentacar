// 空車カレンダーと料金見積もり。
// 料金・オプションは prices.js（window.KOMET_PRICES・税込）、予約は bookings.js（window.KOMET_BOOKINGS）を読む。
(function () {
  var P = window.KOMET_PRICES;
  var B = window.KOMET_BOOKINGS;
  var yen = function (n) { return n.toLocaleString("ja-JP"); };
  function pad(n) { return String(n).padStart(2, "0"); }
  var WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

  // ---- タブ ----
  function switchTab(name) {
    var isCal = name === "calendar";
    document.getElementById("screenCalendar").hidden = !isCal;
    document.getElementById("screenEstimate").hidden = isCal;
    document.getElementById("tabBtnCalendar").classList.toggle("active", isCal);
    document.getElementById("tabBtnEstimate").classList.toggle("active", !isCal);
    window.scrollTo(0, 0);
  }
  document.getElementById("tabBtnCalendar").addEventListener("click", function () { switchTab("calendar"); });
  document.getElementById("tabBtnEstimate").addEventListener("click", function () { switchTab("estimate"); });
  document.getElementById("footnoteEstimateLink").addEventListener("click", function () { switchTab("estimate"); });
  if (location.hash === "#estimate") { switchTab("estimate"); }

  // ---- 共通：日付とシーズン ----
  var today = new Date();
  function keyOf(y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); }
  function parseKey(s) { var p = s.split("-"); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }
  function addDays(key, n) { var d = parseKey(key); d.setDate(d.getDate() + n); return keyOf(d.getFullYear(), d.getMonth(), d.getDate()); }

  // ハイシーズン：春休み 3/20〜4/5、ゴールデンウィーク 4/29〜5/6、7月・8月、年末年始 12/28〜1/3
  // （prices.js の peakPeriods の表示と同じ内容。変えるときは両方を直す）
  function isPeak(m, d) {
    if (m === 6 || m === 7) return true;
    if (m === 3 && d >= 29) return true;
    if (m === 4 && d <= 6) return true;
    if (m === 11 && d >= 28) return true;
    if (m === 0 && d <= 3) return true;
    if (m === 2 && d >= 20) return true;
    if (m === 3 && d <= 5) return true;
    return false;
  }

  // ===================== 空車カレンダー =====================
  var STATUS_SYMBOL = { available: "〇", occupied: "×" };
  var STATUS_LABEL = { available: "空車", occupied: "予約不可" };

  // 貸出日・返却日・その間の日は、まとめて「予約不可（×）」にする。
  var STATUS_MAP = {};
  B.bookings.forEach(function (b) {
    var d = parseKey(b.start), end = parseKey(b.end);
    while (d.getTime() <= end.getTime()) {
      STATUS_MAP[keyOf(d.getFullYear(), d.getMonth(), d.getDate())] = "occupied";
      d.setDate(d.getDate() + 1);
    }
  });
  function statusOf(key) { return STATUS_MAP[key] || "available"; }
  var LIVE_AT = null; // 予約表から読めたときの日時（読めなければ null＝bookings.js の内容）

  // 表示するのは、今月から3か月先まで（合計4か月）。
  function monthIndex(y, m) { return y * 12 + m; }
  var WINDOW_START = monthIndex(today.getFullYear(), today.getMonth());
  var WINDOW_END = WINDOW_START + 3;
  var view = { year: today.getFullYear(), month: today.getMonth() };

  var todayKey = keyOf(today.getFullYear(), today.getMonth(), today.getDate());
  var selection = { start: null, end: null };
  var msgBox = document.getElementById("msgBox");
  var msgTimer = null;
  function showMessage(text) {
    msgBox.textContent = text;
    msgBox.hidden = false;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function () { msgBox.hidden = true; }, 4200);
  }
  function fmtDateLabel(key) {
    var d = parseKey(key);
    return (d.getMonth() + 1) + "/" + d.getDate() + "(" + WEEKDAYS[d.getDay()] + ")";
  }
  function fmtSync(iso) {
    var d = new Date(iso);
    return d.getFullYear() + "/" + pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function validateRange(startKey, endKey) {
    var cur = startKey;
    while (cur !== endKey) {
      var next = addDays(cur, 1);
      if (statusOf(next) !== "available") {
        return { ok: false, reason: "選んだ期間の中に、予約不可の日が含まれています。別の日程をお選びください。" };
      }
      cur = next;
    }
    return { ok: true };
  }

  function onDayClick(key) {
    if (statusOf(key) === "occupied") { showMessage("その日は予約不可のため、選べません。"); return; }
    if (selection.start === null || selection.end !== null) {
      selection.start = key;
      selection.end = null;
    } else if (key < selection.start) {
      selection.start = key;
    } else if (key === selection.start) {
      selection.end = key;
    } else {
      var r = validateRange(selection.start, key);
      if (!r.ok) { showMessage(r.reason); return; }
      selection.end = key;
    }
    renderCalendar();
    updateSelectionPanel();
  }

  var pickupTimeInput = document.getElementById("pickupTime");
  var returnTimeInput = document.getElementById("returnTime");
  var goBtn = document.getElementById("proceedBtn");

  document.getElementById("resetBtn").addEventListener("click", function () {
    selection.start = null;
    selection.end = null;
    msgBox.hidden = true;
    renderCalendar();
    updateSelectionPanel();
  });

  goBtn.addEventListener("click", function () {
    if (!selection.start || !selection.end) return;
    var startISO = selection.start + "T" + (pickupTimeInput.value || "09:00");
    var endISO = selection.end + "T" + (returnTimeInput.value || "17:00");
    if (new Date(endISO).getTime() <= new Date(startISO).getTime()) {
      showMessage("返却日時は、貸出日時より後にしてください。");
      return;
    }
    applyFromCalendar(startISO, endISO);
    switchTab("estimate");
  });

  function updateSelectionPanel() {
    var st = document.getElementById("selStartText");
    var en = document.getElementById("selEndText");
    if (selection.start) { st.textContent = fmtDateLabel(selection.start); st.classList.remove("placeholder"); }
    else { st.textContent = "カレンダーで選んでください"; st.classList.add("placeholder"); }
    if (selection.end) { en.textContent = fmtDateLabel(selection.end); en.classList.remove("placeholder"); }
    else { en.textContent = selection.start ? "返却日もカレンダーで選んでください" : "貸出日を選ぶと選べます"; en.classList.add("placeholder"); }
    goBtn.disabled = !(selection.start && selection.end);
  }

  function renderCalendar() {
    var y = view.year, m = view.month;
    document.getElementById("monthLabel").textContent = y + "年" + (m + 1) + "月";
    var firstDow = new Date(y, m, 1).getDay();
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var grid = document.getElementById("calendarGrid");
    grid.innerHTML = "";
    var anyPeak = false, allPeak = true;

    for (var i = 0; i < firstDow; i++) {
      var blank = document.createElement("div");
      blank.className = "day outside";
      grid.appendChild(blank);
    }
    for (var day = 1; day <= daysInMonth; day++) {
      var k = keyOf(y, m, day);
      var status = statusOf(k);
      var peak = isPeak(m, day);
      if (peak) anyPeak = true; else allPeak = false;

      var isPast = k < todayKey;
      var cell = document.createElement("button");
      cell.type = "button";
      cell.className = "day status-" + status + (peak ? " season-peak" : "") + (isPast ? " past" : "");
      if (status !== "occupied" && !isPast) cell.className += " selectable";
      if (y === today.getFullYear() && m === today.getMonth() && day === today.getDate()) cell.className += " is-today";
      if (selection.start && k === selection.start) { cell.className += " is-start"; cell.dataset.pin = selection.end ? "貸出" : "貸出日"; }
      if (selection.end && k === selection.end) { cell.className += " is-end"; cell.dataset.pin = "返却"; }
      if (selection.start && selection.end && k > selection.start && k < selection.end) cell.className += " is-in-range";

      var num = document.createElement("span");
      num.className = "daynum";
      num.textContent = day;
      var sym = document.createElement("span");
      sym.className = "symbol";
      sym.textContent = isPast ? "" : STATUS_SYMBOL[status];
      cell.appendChild(num);
      cell.appendChild(sym);
      cell.setAttribute("aria-label", (m + 1) + "月" + day + "日 " + (isPast ? "過ぎた日" : STATUS_LABEL[status]) + (peak ? "（ハイシーズン）" : ""));
      if (status !== "occupied" && !isPast) {
        cell.addEventListener("click", (function (key) { return function () { onDayClick(key); }; })(k));
      } else {
        cell.disabled = true;
      }
      grid.appendChild(cell);
    }

    var banner = document.getElementById("seasonBanner");
    if (allPeak) { banner.hidden = false; document.getElementById("seasonBannerText").textContent = "この月は全日ハイシーズンです"; }
    else if (anyPeak) { banner.hidden = false; document.getElementById("seasonBannerText").textContent = "この月はハイシーズンの日を含みます"; }
    else { banner.hidden = true; }

    var ts = statusOf(todayKey);
    document.getElementById("todayText").textContent = "本日 " + (today.getMonth() + 1) + "/" + today.getDate() + "：" + STATUS_SYMBOL[ts] + " " + STATUS_LABEL[ts];
    var dot = document.getElementById("todayDot");
    dot.style.background = "var(--status-" + ts + "-bg)";
    dot.style.borderColor = ts === "available" ? "var(--ink-soft)" : "transparent";

    document.getElementById("syncNote").textContent = LIVE_AT ? "予約表と連動して表示（" + fmtSync(LIVE_AT) + " 時点）" : "最終更新：" + fmtSync(B.syncedAt);
    var idx = monthIndex(y, m);
    document.getElementById("prevBtn").disabled = idx <= WINDOW_START;
    document.getElementById("nextBtn").disabled = idx >= WINDOW_END;
  }

  document.getElementById("prevBtn").addEventListener("click", function () {
    if (monthIndex(view.year, view.month) <= WINDOW_START) return;
    view.month--; if (view.month < 0) { view.month = 11; view.year--; }
    renderCalendar();
  });
  document.getElementById("nextBtn").addEventListener("click", function () {
    if (monthIndex(view.year, view.month) >= WINDOW_END) return;
    view.month++; if (view.month > 11) { view.month = 0; view.year++; }
    renderCalendar();
  });

  // ===================== 料金見積もり（すべて税込） =====================
  var startInput = document.getElementById("start-dt");
  var endInput = document.getElementById("end-dt");
  var durationBox = document.getElementById("duration-box");
  var durationValue = document.getElementById("duration-value");
  var cdwCheck = document.getElementById("opt-cdw");
  var seatCheck = document.getElementById("opt-seat");
  var strollerCheck = document.getElementById("opt-stroller");
  var pickupSelect = document.getElementById("pickup-place");
  var dropoffSelect = document.getElementById("dropoff-place");
  var totalValue = document.getElementById("total-value");
  var resultSub = document.getElementById("result-sub");
  var breakdownEl = document.getElementById("breakdown");
  var consultNotice = document.getElementById("consult-notice");
  var estBtn = document.getElementById("proceed-btn");
  var modalBackdrop = document.getElementById("modal-backdrop");
  var modalClose = document.getElementById("modal-close");
  var summaryText = document.getElementById("summary-text");
  var copyBtn = document.getElementById("copy-btn");
  var availBanner = document.getElementById("availBanner");

  var lastEstimate = null;
  var lockedFromCalendar = false;

  // 料金表の金額を、画面の文言に入れる
  var O = P.options;
  function priceText(n) { return n === 0 ? "無料" : "¥" + yen(n); }
  document.getElementById("price-noc").firstChild.textContent = priceText(O.noc.price);
  document.getElementById("price-seat").firstChild.textContent = priceText(O.childseat.price);
  document.getElementById("price-stroller").firstChild.textContent = priceText(O.stroller.price);
  Array.prototype.forEach.call(document.querySelectorAll(".shimoji-opt"), function (o) {
    o.textContent = "下地島空港（¥" + yen(O.shimojiAirport.price) + " 片道）";
  });

  function fmtDateTime(d) {
    return d.getFullYear() + "/" + pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + "(" + WEEKDAYS[d.getDay()] + ") " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function toLocalInputValue(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  // 初期表示の例（1週間後の10時から2日間）
  var exStart = new Date();
  exStart.setDate(exStart.getDate() + 7);
  exStart.setHours(10, 0, 0, 0);
  var exEnd = new Date(exStart);
  exEnd.setDate(exEnd.getDate() + 2);
  startInput.value = toLocalInputValue(exStart);
  endInput.value = toLocalInputValue(exEnd);

  function applyFromCalendar(startISO, endISO) {
    startInput.value = startISO;
    endInput.value = endISO;
    lockedFromCalendar = true;
    startInput.disabled = true;
    endInput.disabled = true;
    document.getElementById("dtWarning").hidden = true;
    document.getElementById("lockedNote").hidden = false;
    document.getElementById("heroLede").textContent = "カレンダーで選んだ日程をもとに、概算のお見積り金額を表示しています。オプションや送迎先を選ぶと金額が変わります。";
    availBanner.classList.add("locked");
    document.getElementById("availBannerIcon").textContent = "✓";
    document.getElementById("availBannerTitle").textContent = "カレンダーで選んだ日程です";
    document.getElementById("availBannerDesc").textContent = "日程を変えるときは、ここから空車カレンダーに戻ってください。";
    renderEstimate();
  }

  availBanner.addEventListener("click", function () { switchTab("calendar"); });

  function seasonKeyAt(start, blockIndex) {
    var dt = new Date(start.getTime() + blockIndex * 24 * 3600000);
    return isPeak(dt.getMonth(), dt.getDate()) ? "peak" : "regular";
  }
  var SEASON_NAME = { regular: "通常期", peak: "ハイシーズン" };

  // シーズンは「24時間ごとの区切りの開始日」で決める。
  function calcBase(start, hours) {
    var first = seasonKeyAt(start, 0);
    var t = P.base[first];
    var counts = { regular: 0, peak: 0 };
    counts[first]++;
    var amount, label;
    if (hours <= 2) { amount = t.h2; label = "2時間まで"; }
    else if (hours <= 8) { amount = t.h8; label = "8時間まで"; }
    else {
      amount = t.h24;
      var extra = hours > 24 ? Math.ceil((hours - 24) / 24) : 0;
      for (var k = 1; k <= extra; k++) {
        var s = seasonKeyAt(start, k);
        counts[s]++;
        amount += P.base[s].ext;
      }
      label = extra > 0 ? "24時間 + 延長" + extra + "回分" : "24時間まで";
    }
    var seasonText = (counts.regular && counts.peak)
      ? "ハイシーズン" + counts.peak + "区切り・通常期" + counts.regular + "区切り"
      : SEASON_NAME[first];
    return { amount: amount, label: label, seasonText: seasonText };
  }

  function shuttleCost(place) {
    if (place === "miyako") return 0;
    if (place === "shimoji") return O.shimojiAirport.price;
    return null; // 宿泊施設：要相談
  }
  function shuttleLabel(place) {
    if (place === "miyako") return "宮古空港";
    if (place === "shimoji") return "下地島空港";
    return "宿泊施設（要相談）";
  }

  function renderEstimate() {
    var start = startInput.value ? new Date(startInput.value) : null;
    var end = endInput.value ? new Date(endInput.value) : null;
    if (!start || !end || end.getTime() <= start.getTime()) {
      durationBox.classList.add("error");
      document.getElementById("season-value").textContent = "—";
      durationValue.textContent = "返却日時は貸出日時より後にしてください";
      totalValue.textContent = "—";
      resultSub.textContent = "";
      breakdownEl.innerHTML = "";
      consultNotice.hidden = true;
      lastEstimate = null;
      estBtn.disabled = true;
      return;
    }
    estBtn.disabled = false;
    durationBox.classList.remove("error");

    var hours = (end.getTime() - start.getTime()) / 3600000;
    var days = Math.floor(hours / 24);
    var rem = Math.round(hours - days * 24);
    var durationText = (days > 0 ? days + "日" : "") + rem + "時間" + "（計" + Math.round(hours) + "時間）";
    durationValue.textContent = durationText;

    var base = calcBase(start, hours);
    document.getElementById("season-value").textContent = base.seasonText;
    var cdwBlocks = cdwCheck.checked ? Math.max(1, Math.ceil(hours / 24)) : 0;
    var cdwAmount = cdwBlocks * O.noc.price;
    var seatAmount = seatCheck.checked ? O.childseat.price : 0;
    var strollerAmount = strollerCheck.checked ? O.stroller.price : 0;

    var pickup = pickupSelect.value, dropoff = dropoffSelect.value;
    var pc = shuttleCost(pickup), dc = shuttleCost(dropoff);
    var needsConsult = (pc === null || dc === null);
    var shuttleAmount = (pc || 0) + (dc || 0);

    var total = base.amount + cdwAmount + seatAmount + strollerAmount + shuttleAmount;
    totalValue.textContent = yen(total);
    resultSub.textContent = base.seasonText + " · " + durationText + (needsConsult ? " · 宿泊施設への送迎は含みません" : "");

    var rows = [];
    rows.push(["基本料金（" + base.label + "）", yen(base.amount) + "円"]);
    if (cdwCheck.checked) rows.push(["NOC・免責補償（" + cdwBlocks + "×24時間）", yen(cdwAmount) + "円"]);
    if (seatCheck.checked) rows.push(["チャイルド／ジュニアシート", seatAmount === 0 ? "無料" : yen(seatAmount) + "円"]);
    if (strollerCheck.checked) rows.push(["ベビーカー", yen(strollerAmount) + "円"]);
    rows.push(["送迎（お迎え：" + shuttleLabel(pickup) + " / お送り：" + shuttleLabel(dropoff) + "）", needsConsult ? yen(shuttleAmount) + "円 + 要相談分" : yen(shuttleAmount) + "円"]);
    breakdownEl.innerHTML = rows.map(function (r, i) {
      var consult = needsConsult && i === rows.length - 1;
      return '<div class="breakdown-row' + (consult ? " consult" : "") + '"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + "</span></div>";
    }).join("");
    consultNotice.hidden = !needsConsult;

    lastEstimate = {
      seasonText: base.seasonText, start: start, end: end, durationText: durationText, base: base,
      cdwChecked: cdwCheck.checked, cdwBlocks: cdwBlocks, cdwAmount: cdwAmount,
      seatChecked: seatCheck.checked, seatAmount: seatAmount,
      strollerChecked: strollerCheck.checked, strollerAmount: strollerAmount,
      pickup: pickup, dropoff: dropoff, needsConsult: needsConsult, shuttleAmount: shuttleAmount,
      total: total, lockedFromCalendar: lockedFromCalendar
    };
  }

  function buildSummaryText(e) {
    var L = [];
    L.push("【こめっとレンタカー 予約希望内容】");
    L.push("");
    if (e.lockedFromCalendar) L.push("（空車カレンダーで日程を確認しました）");
    L.push("シーズン：" + e.seasonText);
    L.push("貸出日時：" + fmtDateTime(e.start));
    L.push("返却日時：" + fmtDateTime(e.end));
    L.push("ご利用時間：" + e.durationText);
    L.push("");
    L.push("オプション：");
    var opts = [];
    if (e.cdwChecked) opts.push("・NOC・免責補償");
    if (e.seatChecked) opts.push("・チャイルドシート／ジュニアシート");
    if (e.strollerChecked) opts.push("・ベビーカー");
    L = L.concat(opts.length ? opts : ["・なし"]);
    L.push("");
    L.push("送迎：");
    L.push("お迎え：" + shuttleLabel(e.pickup));
    L.push("お送り：" + shuttleLabel(e.dropoff));
    L.push("");
    L.push("--- お見積り（すべて税込） ---");
    L.push("基本料金（" + e.base.label + "）：" + yen(e.base.amount) + "円");
    if (e.cdwChecked) L.push("NOC・免責補償（" + e.cdwBlocks + "×24時間）：" + yen(e.cdwAmount) + "円");
    if (e.seatChecked) L.push("チャイルド／ジュニアシート：" + (e.seatAmount === 0 ? "無料" : yen(e.seatAmount) + "円"));
    if (e.strollerChecked) L.push("ベビーカー：" + yen(e.strollerAmount) + "円");
    L.push("送迎：" + yen(e.shuttleAmount) + "円" + (e.needsConsult ? "（宿泊施設の分は要相談）" : ""));
    L.push("合計金額（税込）：" + yen(e.total) + "円");
    if (e.needsConsult) {
      L.push("");
      L.push("※宿泊施設への送迎を選んでいます。送迎料金は別途ご相談ください。");
    }
    L.push("");
    L.push("※この内容は概算です。ご予約は、確定のご連絡で成立します。");
    return L.join("\n");
  }

  function openModal() {
    if (!lastEstimate) return;
    summaryText.value = buildSummaryText(lastEstimate);
    modalBackdrop.hidden = false;
    summaryText.focus();
    summaryText.select();
  }
  function closeModal() { modalBackdrop.hidden = true; }

  estBtn.addEventListener("click", openModal);
  modalClose.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", function (ev) { if (ev.target === modalBackdrop) closeModal(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !modalBackdrop.hidden) closeModal(); });
  copyBtn.addEventListener("click", function () {
    summaryText.select();
    function done() {
      copyBtn.textContent = "コピーしました";
      copyBtn.classList.add("copied");
      setTimeout(function () { copyBtn.textContent = "この内容をコピーする"; copyBtn.classList.remove("copied"); }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summaryText.value).then(done).catch(function () {
        try { document.execCommand("copy"); done(); } catch (e) {}
      });
    } else {
      try { document.execCommand("copy"); done(); } catch (e) {}
    }
  });

  [startInput, endInput, cdwCheck, seatCheck, strollerCheck, pickupSelect, dropoffSelect].forEach(function (el) {
    el.addEventListener("input", renderEstimate);
    el.addEventListener("change", renderEstimate);
  });

  renderCalendar();
  updateSelectionPanel();
  renderEstimate();

  // ---- 統合予約表の「空車公開」シート（ウェブに公開したCSV）を読んで、×を最新にする ----
  // CSV は「日付,車」の2列。車が使えない日が 1。日付と 0/1 だけで、個人情報は入っていない。
  // 読めたときだけ、bookings.js の内容を置き換える。読めない・形が違うときは、bookings.js の内容のまま。
  var CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTlvNbU5Zv3IwcrIbXN7DoHT1VsifkiwXU0q6p3A1eer8R8H6OIwI28fNWRfpQgwy-vZCS1VEOZzmzv/pub?gid=866412652&single=true&output=csv";
  try {
    var timedOut = false;
    var timer = setTimeout(function () { timedOut = true; }, 8000);
    fetch(CSV_URL, { cache: "no-store" })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        if (timedOut) return;
        clearTimeout(timer);
        var lines = t.trim().split(/\r?\n/), map = {}, n = 0;
        for (var i = 1; i < lines.length; i++) {
          var c = lines[i].split(","), key = c[0];
          if (/^\d{5}$/.test(key)) { // シートの日付が連番（例：46327）で出たときは、日付に直す
            var sd = new Date(Date.UTC(1899, 11, 30) + Number(key) * 86400000);
            key = sd.getUTCFullYear() + "-" + pad(sd.getUTCMonth() + 1) + "-" + pad(sd.getUTCDate());
          }
          if (!/^\d{4}-\d\d-\d\d$/.test(key)) continue;
          n++;
          if (c[1] === "1") map[key] = "occupied";
        }
        if (n < 30) return; // 形が違う（日付が読めない）ときは使わない
        STATUS_MAP = map;
        LIVE_AT = new Date().toISOString();
        selection.start = null;
        selection.end = null;
        renderCalendar();
        updateSelectionPanel();
      })
      .catch(function () {});
  } catch (e) {}
})();
