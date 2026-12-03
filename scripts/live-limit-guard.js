/* Daily cap injected into the live Prime Trade Mini App.
   5961113758 is already at 10 for 2026-12-03 Europe/Prague.
   1923484533 gets 10, then the same window.
   Everyone else is unchanged. */
(function () {
  var LIMIT = 10;
  var LIMITED = { "5961113758": 1, "1923484533": 1 };
  var MANAGER = "https://t.me/damir_traiders";

  function dayKey(now) {
    try {
      var parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Prague",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(now || new Date());
      var y = "";
      var m = "";
      var d = "";
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === "year") y = parts[i].value;
        if (parts[i].type === "month") m = parts[i].value;
        if (parts[i].type === "day") d = parts[i].value;
      }
      if (y && m && d) return y + "-" + m + "-" + d;
    } catch (e) {}
    var date = now || new Date();
    return date.toISOString().slice(0, 10);
  }

  function uid() {
    try {
      var unsafe = window.Telegram.WebApp.initDataUnsafe.user;
      if (unsafe && unsafe.id != null) return String(unsafe.id);
    } catch (e) {}
    try {
      var raw = window.Telegram.WebApp.initData || "";
      var pair = raw.split("&");
      for (var i = 0; i < pair.length; i++) {
        if (pair[i].indexOf("user=") !== 0) continue;
        var user = JSON.parse(decodeURIComponent(pair[i].slice(5)));
        if (user && user.id != null) return String(user.id);
      }
    } catch (e2) {}
    return "";
  }

  function preset(id, day) {
    if (id === "5961113758" && day === "2026-12-03") return LIMIT;
    return 0;
  }

  function read(id) {
    var day = dayKey();
    var key = "pt-daily-signal:" + id + ":" + day;
    var used = preset(id, day);
    try {
      var raw = localStorage.getItem(key);
      if (raw != null && raw !== "") used = Math.max(used, Number(raw) || 0);
    } catch (e) {}
    return { key: key, used: used };
  }

  window.__ptTakeSlot = function () {
    var id = uid();
    if (!LIMITED[id]) return true;
    var row = read(id);
    if (row.used >= LIMIT) return false;
    try {
      localStorage.setItem(row.key, String(row.used + 1));
    } catch (e) {}
    return true;
  };

  function openManager() {
    var wa = window.Telegram && window.Telegram.WebApp;
    if (wa && wa.openTelegramLink) {
      wa.openTelegramLink(MANAGER);
      return;
    }
    if (wa && wa.openLink) {
      wa.openLink(MANAGER);
      return;
    }
    window.open(MANAGER, "_blank", "noopener,noreferrer");
  }

  window.__ptShowLimit = function () {
    var existing = document.getElementById("pt-daily-limit");
    if (existing) {
      existing.style.display = "flex";
      return;
    }
    var root = document.createElement("div");
    root.id = "pt-daily-limit";
    root.setAttribute("role", "dialog");
    root.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;align-items:flex-end;justify-content:center;padding:18px 14px 28px;background:rgba(0,0,0,.62);font-family:Montserrat,Plus Jakarta Sans,sans-serif;";
    root.innerHTML = ''
      + '<div style="width:min(100%,390px);border-radius:28px;border:1px solid rgba(230,197,106,.55);background:#0c0c0c;padding:28px 22px 22px;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.55);position:relative;">'
      + '<button type="button" data-pt-close="1" aria-label="Закрити" style="position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:999px;border:0;background:#1a1a1a;color:#fff;font-size:18px;">×</button>'
      + '<div style="font-size:11px;font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:#e6c56a;">Prime Trade</div>'
      + '<div style="margin-top:16px;font-size:42px;font-weight:700;line-height:1;color:#fff;">10<span style="color:#8a8272;">/10</span></div>'
      + '<div style="margin-top:12px;font-size:22px;font-weight:700;line-height:1.25;color:#fff;">Ви вже використали сьогоднішній ліміт</div>'
      + '<div style="margin-top:14px;font-size:16px;font-weight:600;line-height:1.4;color:#f4efe4;">10 з 10 угод ви забрали.</div>'
      + '<div style="margin-top:6px;font-size:16px;font-weight:700;line-height:1.4;color:#e6c56a;">Далі у вас 10 сигналів на день.</div>'
      + '<div style="margin-top:14px;font-size:15px;font-weight:500;line-height:1.45;color:#f4efe4;">Якщо хочете безліміт на 3 дні, напишіть менеджеру. Ціну домовте з ним.</div>'
      + '<button type="button" data-pt-manager="1" style="margin-top:18px;width:100%;border:0;border-radius:16px;padding:14px 16px;background:linear-gradient(180deg,#f0d78c,#c9a24a);color:#1a1203;font-size:15px;font-weight:700;">Зв\'язатися з менеджером</button>'
      + '<button type="button" data-pt-manager="1" style="margin-top:12px;border:0;background:transparent;color:#e6c56a;font-size:15px;font-weight:700;text-decoration:underline;">@damir_traiders</button>'
      + '</div>';
    root.addEventListener("click", function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-pt-close]")) root.style.display = "none";
      if (target.closest("[data-pt-manager]")) openManager();
    });
    document.body.appendChild(root);
    try {
      window.Telegram.WebApp.HapticFeedback.notificationOccurred("warning");
    } catch (e) {}
  };
})();
