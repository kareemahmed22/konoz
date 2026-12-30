// KONOZ v0.5 — واجهة التطبيق: محطات كنوز (قاموس المستر متسلسل) + امتحانات وواجبات وتقدم وتذكير + تسجيل طالب ودارك مود وسايدبار وأنيميشن ناعم.
// نطق الكلمات تسجيلات بشرية مضمّنة (audio/)، لا نطق جهاز ولا صوت مولّد.
(function () {
  "use strict";
  var DATA = KONOZ_DATA, Core = KonozCore;
  var CONFIG = (typeof KONOZ_CONFIG !== "undefined") ? KONOZ_CONFIG : {};
  var LS_KEY = "konoz_state_v1";

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    grammar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
    dictionary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/></svg>',
    exams: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3.5h6"/><path d="m9 14 2 2 4-4.5"/></svg>',
    account: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-3.6 4.5-5.5 8-5.5s6.5 1.9 8 5.5"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9.5 9.5 0 0 1 0 13"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/></svg>'
  };

  function $(sel) { return document.querySelector(sel); }
  function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function gradeLabel(id) {
    for (var i = 0; i < DATA.grades.length; i++) if (DATA.grades[i].id === id) return DATA.grades[i].label;
    return "";
  }

  // ---- v0.4: أنيميشن خفيف يحترم تقليل الحركة ----
  function reducedMotion() {
    try { return !!(window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (e) { return false; }
  }
  // دخول متدرج لبطاقات قائمة (أول 12 بس، عشان الموبايلات الضعيفة).
  function stagger(container) {
    if (!container || reducedMotion()) return;
    var kids = container.children;
    for (var i = 0; i < kids.length && i < 12; i++) {
      kids[i].classList.add("anim-in");
      kids[i].style.animationDelay = (i * 45) + "ms";
    }
  }
  // أشرطة تقدم تنمو من صفر لعرضها الحقيقي.
  function animateBars(container) {
    if (!container) return;
    var bars = container.querySelectorAll(".bar-fill[data-w], .chart-bar[data-h]");
    Array.prototype.forEach.call(bars, function (b) {
      var target = b.getAttribute("data-w") || b.getAttribute("data-h");
      if (reducedMotion()) {
        if (b.classList.contains("chart-bar")) b.style.height = target + "%";
        else b.style.width = target + "%";
        return;
      }
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (b.classList.contains("chart-bar")) b.style.height = target + "%";
          else b.style.width = target + "%";
        });
      });
    });
  }
  // عدّاد درجة بيعدّ لحد الدرجة الحقيقية (أو يظهر فورًا مع تقليل الحركة).
  function countUp(el, target, suffix) {
    if (!el) return;
    suffix = suffix || "";
    if (reducedMotion() || !target) { el.textContent = target + suffix; return; }
    var start = null, dur = 750;
    function step(ts) {
      if (!start) start = ts;
      var t = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  // احتفال بسيط عند النجاح: قصاصات دهبية/كحلية خفيفة بتتشال لوحدها.
  function celebrate(hero) {
    if (!hero || reducedMotion()) return;
    var colors = ["#C9A44C", "#E7D3A1", "#101C35", "#2E9B72"];
    for (var i = 0; i < 26; i++) {
      var piece = document.createElement("span");
      piece.className = "confetti";
      piece.style.left = (4 + Math.random() * 92) + "%";
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (Math.random() * 0.35) + "s";
      hero.appendChild(piece);
    }
    setTimeout(function () {
      Array.prototype.forEach.call(hero.querySelectorAll(".confetti"), function (c) {
        if (c.parentNode) c.parentNode.removeChild(c);
      });
    }, 2300);
  }
  function fmtDate(ms) {
    if (!ms) return "";
    try {
      return new Date(ms).toLocaleDateString("ar-EG",
        { weekday: "long", day: "numeric", month: "long" });
    } catch (e) { return new Date(ms).toDateString(); }
  }
  function fmtDateTime(ms) {
    if (!ms) return "";
    try {
      return new Date(ms).toLocaleString("ar-EG",
        { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
    } catch (e) { return new Date(ms).toDateString(); }
  }
  function fmtClock(totalSec) {
    var sec = Math.max(0, Math.ceil(totalSec));
    var m = Math.floor(sec / 60), r = sec % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  // نشاط مذاكرة فعلي: سلسلة الأيام + عدّاد الهدف اليومي.
  function touchActivity(amount) {
    state = Core.recordActivity(state, amount || 1, new Date());
    saveState();
  }

  // ---- الحالة المحلية ----
  var state = loadState();
  function loadState() {
    try { return Core.sanitizeState(JSON.parse(localStorage.getItem(LS_KEY) || "null")); }
    catch (e) { return Core.defaultState(); }
  }
  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* تخزين غير متاح */ }
  }


  // ---- v0.3: الوضع الليلي (فاتح / ليلي / حسب الجهاز) ----
  var systemDarkQuery = null;
  try { systemDarkQuery = window.matchMedia("(prefers-color-scheme: dark)"); } catch (e) { /* قديم */ }
  function applyTheme() {
    var resolved = Core.resolveTheme(state.theme, !!(systemDarkQuery && systemDarkQuery.matches));
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.setAttribute("data-theme-pref", state.theme);
    $all(".theme-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme") === state.theme);
      b.setAttribute("aria-pressed", b.getAttribute("data-theme") === state.theme);
    });
    return resolved;
  }
  function setTheme(pref) {
    state.theme = Core.sanitizeTheme(pref);
    saveState();
    var resolved = applyTheme();
    toast(state.theme === "system"
      ? "الوضع بقى حسب جهازك (" + (resolved === "dark" ? "ليلي" : "فاتح") + ")."
      : resolved === "dark" ? "الوضع الليلي اشتغل." : "الوضع الفاتح اشتغل.");
  }
  if (systemDarkQuery) {
    var onSystemTheme = function () { if (state.theme === "system") applyTheme(); };
    if (systemDarkQuery.addEventListener) systemDarkQuery.addEventListener("change", onSystemTheme);
    else if (systemDarkQuery.addListener) systemDarkQuery.addListener(onSystemTheme);
  }

  // ---- v0.3: بطاقة الطالب (السايدبار + حسابي) ----
  function studentCardHtml() {
    var p = state.profile;
    if (!p) {
      return '<div class="student-avatar" aria-hidden="true">؟</div>' +
        '<div><div class="student-name">لسه ما سجّلتش</div>' +
        '<div class="student-meta">سجّل اسمك ثلاثيًا ومرحلتك عشان تجربتك تتظبط عليك.</div></div>';
    }
    var initial = esc(p.fullName.split(" ")[0].charAt(0) || "ط");
    var avatar = p.photo
      ? '<div class="student-avatar"><img src="' + esc(p.photo) + '" alt=""></div>'
      : '<div class="student-avatar" aria-hidden="true">' + initial + "</div>";
    var place = [p.governorate, p.city].filter(Boolean).join(" · ");
    return avatar + "<div><div class=\"student-name\">" + esc(p.fullName) + "</div>" +
      '<div class="student-meta">' + esc(gradeLabel(p.grade)) +
      (place ? " · " + esc(place) : "") +
      ' · <span class="ltr">' + esc(p.email) + "</span></div>" +
      '<span class="provider-tag">' +
      (p.provider === "google" ? "مسجل بحساب Google" : "تسجيل تجريبي على الجهاز") +
      "</span>" +
      (p.studentCode
        ? '<br><span class="sidebar-code" dir="ltr">' + esc(p.studentCode) + "</span>"
        : "") +
      "</div>";
  }
  function renderStudentCards() {
    var side = $("#sidebar-student"); if (side) side.innerHTML = studentCardHtml();
    var acc = $("#account-student"); if (acc) acc.innerHTML = studentCardHtml();
    var badge = $("#sidebar-mistakes-count");
    if (badge) { badge.hidden = !state.mistakes.length; badge.textContent = state.mistakes.length; }
    var hwBadge = $("#sidebar-homework-count");
    if (hwBadge) {
      var pending = Core.homeworkSummary(DATA, state.grade, state.homework).pending;
      hwBadge.hidden = !pending; hwBadge.textContent = pending;
    }
  }

  function fillGovernorateOptions(select, current) {
    if (!select) return;
    select.innerHTML = '<option value="">اختر المحافظة (اختياري)…</option>' +
      Core.GOVERNORATES.map(function (g) {
        return '<option value="' + esc(g) + '"' +
          (current === g ? " selected" : "") + ">" + esc(g) + "</option>";
      }).join("");
  }
  function showBlockedOverlay() {
    var el = $("#blocked-overlay");
    if (!el) return;
    var code = $("#blocked-code");
    if (code) code.textContent = (state.profile && state.profile.studentCode) || "";
    el.hidden = false;
    document.body.classList.add("gate-open");
  }
  function hideBlockedOverlay() {
    var el = $("#blocked-overlay");
    if (el) el.hidden = true;
    if ($("#register-gate").hidden) document.body.classList.remove("gate-open");
  }

  // ---- v0.3: السايدبار ----
  var sidebarOpen = false;
  function openSidebar() {
    sidebarOpen = true;
    renderStudentCards();
    var sb = $("#sidebar"), bd = $("#sidebar-backdrop");
    bd.hidden = false;
    // إطار واحد عشان الأنيميشن يشتغل من الحالة المقفولة.
    requestAnimationFrame(function () {
      sb.classList.add("open"); bd.classList.add("open");
      sb.setAttribute("aria-hidden", "false");
    });
    $all(".sidebar-link[data-side-nav]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-side-nav") === currentView);
    });
  }
  function closeSidebar() {
    if (!sidebarOpen) return;
    sidebarOpen = false;
    var sb = $("#sidebar"), bd = $("#sidebar-backdrop");
    sb.classList.remove("open"); bd.classList.remove("open");
    sb.setAttribute("aria-hidden", "true");
    setTimeout(function () { if (!sidebarOpen) bd.hidden = true; }, 300);
  }
  // زرار الرجوع في أندرويد: يقفل السايدبار الأول، وبوابة التسجيل ما تتعداش.
  window.KonozHandleBack = function () {
    if (sidebarOpen) { closeSidebar(); return true; }
    if (!$("#register-gate").hidden) return true;
    if (!$("#blocked-overlay").hidden) return true;
    if (typeof examRun !== "undefined" && examRun) { quitStageExam(); return true; }
    if (typeof homeworkRun !== "undefined" && homeworkRun) {
      homeworkRun = null; nav("homework"); return true;
    }
    return false;
  };

  // ---- v0.3: تسجيل الطالب (Google هو الأساسي، والمحلي احتياطي بس) ----
  var AUTH_KEY = "konoz_auth_v1";
  var REDIRECT_KEY = "konoz_google_redirect";
  var registerStage = "";
  var pendingGoogle = null; // {email, displayName, photo, uid, registeredAt} بعد نجاح Google
  var localFallbackShown = false; // المحلي يظهر بس لو Google فشل/غير متاح
  function googleConfigured() { return Core.firebaseConfigured(CONFIG); }
  function isAndroidApp() {
    return !!(window.KonozAndroid && typeof window.KonozAndroid.signInWithGoogle === "function");
  }
  function isWebApp() {
    return !isAndroidApp() && /^https?:$/.test(window.location.protocol);
  }
  function setGoogleBusy(busy) {
    var b = $("#register-google");
    if (b) b.disabled = !!busy;
  }
  // إظهار نموذج الاسم الثلاثي والمرحلة: بعد نجاح Google (local=false)
  // أو كاحتياطي تجريبي موسوم لو Google فشل/غير متاح (local=true).
  function showRegisterForm(local) {
    localFallbackShown = !!local && !pendingGoogle;
    $("#register-form").hidden = false;
    $("#register-local-divider").hidden = !localFallbackShown;
    $("#register-local-tag").hidden = !localFallbackShown;
    $("#register-email").readOnly = !!pendingGoogle;
  }
  function googleFailed(msg) {
    setGoogleBusy(false);
    registerError(msg);
    showRegisterForm(true);
  }
  function registerError(msg) {
    var el = $("#register-error");
    el.textContent = msg || ""; el.hidden = !msg;
  }
  function renderRegisterStages() {
    var box = $("#register-stages");
    box.innerHTML = DATA.grades.map(function (g) {
      return '<button type="button" class="stage-btn' + (registerStage === g.id ? " active" : "") +
        '" data-stage="' + g.id + '" aria-pressed="' + (registerStage === g.id) + '">' +
        esc(g.label) + "</button>";
    }).join("");
    box.querySelectorAll("[data-stage]").forEach(function (b) {
      b.addEventListener("click", function () {
        registerStage = b.getAttribute("data-stage");
        registerError("");
        renderRegisterStages();
      });
    });
  }
  function showRegisterGate(prefill) {
    prefill = prefill || {};
    pendingGoogle = null;
    localFallbackShown = false;
    setGoogleBusy(false);
    $("#register-form").hidden = true;
    $("#register-local-divider").hidden = true;
    $("#register-local-tag").hidden = true;
    $("#register-email").value = prefill.email || "";
    $("#register-email").readOnly = false;
    $("#register-name").value = prefill.fullName || state.name || "";
    registerStage = prefill.grade || state.grade || "";
    fillGovernorateOptions($("#register-governorate"),
      prefill.governorate || (state.profile && state.profile.governorate) || "");
    $("#register-city").value = prefill.city ||
      (state.profile && state.profile.city) || "";
    registerError("");
    $("#register-google-note").textContent = googleConfigured()
      ? "ده المسار الأساسي: سجّل بجوجل وبعدين أكّد اسمك ثلاثيًا ومرحلتك، وملفك هيتحفظ على المنصة."
      : "تسجيل Google غير متاح دلوقتي، فالتسجيل الاحتياطي على الجهاز هيظهر تحت.";
    renderRegisterStages();
    $("#register-gate").hidden = false;
    document.body.classList.add("gate-open");
    if (!googleConfigured()) showRegisterForm(true);
  }
  function hideRegisterGate() {
    $("#register-gate").hidden = true;
    document.body.classList.remove("gate-open");
  }
  function finishRegistration(profile) {
    var now = Date.now();
    if (!profile.registeredAt) profile.registeredAt = now;
    profile.lastLoginAt = now;
    state.profile = profile;
    state.name = profile.fullName;
    state.grade = profile.grade;
    dictFilter.grade = profile.grade; dictFilter.unit = "all";
    grammarFilter.grade = profile.grade;
    saveState();
    hideRegisterGate();
    renderStudentCards();
    if (profile.blocked) showBlockedOverlay();
    syncProfileToCloud();
    nav("home");
    renderHome();
    toast("أهلًا بيك يا " + profile.fullName.split(" ")[0] + " في كنوز، مرحلتك: " +
          gradeLabel(profile.grade) + ".");
  }
  function submitRegistration() {
    if (!pendingGoogle && !localFallbackShown) {
      registerError("سجّل بحساب Google الأول، ده المسار الأساسي.");
      return;
    }
    var input = {
      fullName: $("#register-name").value,
      email: pendingGoogle ? pendingGoogle.email : $("#register-email").value,
      grade: registerStage,
      photo: pendingGoogle ? pendingGoogle.photo : "",
      provider: pendingGoogle ? "google" : "local",
      uid: pendingGoogle ? pendingGoogle.uid : "",
      registeredAt: pendingGoogle ? (pendingGoogle.registeredAt || 0) : 0,
      governorate: $("#register-governorate").value,
      city: $("#register-city").value,
      studentCode: pendingGoogle ? (pendingGoogle.studentCode || "") : "",
      blocked: pendingGoogle ? pendingGoogle.blocked === true : false
    };
    var v = Core.validateRegistration(input);
    if (!v.ok) {
      registerError(v.error);
      if (v.field === "fullName") $("#register-name").focus();
      else if (v.field === "email") $("#register-email").focus();
      return;
    }
    registerError("");
    finishRegistration(v.profile);
  }
  function startGoogleSignIn() {
    if (!googleConfigured()) {
      googleFailed("تسجيل Google غير متاح دلوقتي. تقدر تسجّل احتياطيًا على الجهاز تحت، وتقدمك هيتحفظ.");
      return;
    }
    registerError("");
    setGoogleBusy(true);
    toast("هنفتح اختيار حساب Google…");
    if (isAndroidApp()) {
      // أندرويد: Credential Manager الأصلي يرجّع ID token.
      try { window.KonozAndroid.signInWithGoogle(String(CONFIG.googleWebClientId || "")); }
      catch (e) { googleFailed("معرفناش نفتح تسجيل Google. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت."); }
      return;
    }
    if (isWebApp()) {
      // آيفون PWA / متصفح: Firebase Auth للويب.
      startWebGoogleSignIn();
      return;
    }
    googleFailed("تسجيل Google غير متاح في البيئة دي. تقدر تسجّل احتياطيًا على الجهاز تحت، وتقدمك هيتحفظ.");
  }
  // الجانب الأصلي يرجّع ID token، والويب يبادله مع Firebase Auth REST.
  window.onKonozGoogleCredential = function (json) {
    var cred = null;
    try { cred = JSON.parse(json || "null"); } catch (e) { cred = null; }
    if (!cred || !cred.idToken) {
      googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت.");
      return;
    }
    exchangeGoogleToken(cred);
  };
  window.onKonozGoogleError = function (message) {
    googleFailed(message || "تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت.");
  };
  // نجاح Google (أندرويد أو ويب): املأ الإيميل واعرض الاسم الثلاثي
  // والمرحلة، ولو الطالب مسجل قبل كده املأ بياناته من ملفه على المنصة.
  function completeGooglePending(pending) {
    pendingGoogle = pending;
    setGoogleBusy(false);
    $("#register-email").value = pending.email;
    if (!$("#register-name").value.trim() && pending.displayName) {
      $("#register-name").value = pending.displayName;
    }
    $("#register-google-note").textContent =
      "اتسجلت بجوجل بنجاح. أكّد اسمك ثلاثيًا واختار مرحلتك ودوس «إتمام التسجيل» عشان ملفك يتحفظ على المنصة.";
    registerError("");
    showRegisterForm(false);
    toast("أهلًا بيك، فاضل الاسم الثلاثي والمرحلة.");
    fetchExistingProfile(pending.uid, function (existing) {
      if (!existing || !pendingGoogle || pendingGoogle.uid !== pending.uid) return;
      if (existing.registeredAt) pendingGoogle.registeredAt = existing.registeredAt;
      if (existing.fullName) $("#register-name").value = existing.fullName;
      if (Core.isStage(existing.grade)) {
        registerStage = existing.grade;
        renderRegisterStages();
      }
      if (existing.photo && !pendingGoogle.photo) pendingGoogle.photo = existing.photo;
      if (existing.studentCode) pendingGoogle.studentCode = existing.studentCode;
      pendingGoogle.blocked = existing.blocked === true;
      if (existing.governorate) {
        fillGovernorateOptions($("#register-governorate"), existing.governorate);
      }
      if (existing.city) $("#register-city").value = existing.city;
    });
  }
  function saveAuth(auth) {
    try { localStorage.setItem(AUTH_KEY, JSON.stringify(auth)); } catch (e) { /* تجاهل */ }
  }
  function loadAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); }
    catch (e) { return null; }
  }
  function exchangeGoogleToken(cred) {
    var apiKey = CONFIG.firebase && CONFIG.firebase.apiKey;
    fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=" +
          encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postBody: "id_token=" + encodeURIComponent(cred.idToken) + "&providerId=google.com",
        requestUri: "http://localhost",
        returnIdpCredential: true, returnSecureToken: true
      })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data || !data.localId || !data.idToken) {
        googleFailed("معرفناش نأكد حساب Google على المنصة. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت.");
        return;
      }
      saveAuth({ uid: data.localId, idToken: data.idToken,
                 refreshToken: data.refreshToken || "",
                 expiresAt: Date.now() + ((+data.expiresIn || 3600) * 1000) });
      completeGooglePending({
        email: data.email || cred.email || "",
        displayName: data.displayName || cred.displayName || "",
        photo: data.photoUrl || cred.photo || "",
        uid: data.localId, registeredAt: 0
      });
    }).catch(function () {
      googleFailed("مفيش اتصال يكفي لتأكيد حساب Google. اتأكد من النت وجرّب تاني، أو سجّل احتياطيًا على الجهاز تحت.");
    });
  }
  // ---- تسجيل Google على الويب (آيفون PWA): Firebase Auth الرسمي ----
  // المكتبة تتحمل من gstatic وقت دوسة التسجيل بس (محتاجة نت أصلًا)،
  // فالتطبيق يفضل خفيف ويشتغل دون اتصال في باقي الأقسام.
  var firebaseAuthPromise = null;
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function loadFirebaseAuth() {
    if (firebaseAuthPromise) return firebaseAuthPromise;
    var ready = (window.firebase && window.firebase.auth)
      ? Promise.resolve()
      : loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js")
          .then(function () {
            return loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");
          });
    firebaseAuthPromise = ready.then(function () {
      if (!window.firebase.apps || !window.firebase.apps.length) {
        window.firebase.initializeApp({
          apiKey: CONFIG.firebase.apiKey,
          authDomain: CONFIG.firebase.authDomain,
          projectId: CONFIG.firebase.projectId
        });
      }
      var auth = window.firebase.auth();
      try { auth.languageCode = "ar"; } catch (e) { /* اختياري */ }
      return auth;
    });
    // فشل التحميل ما يتحفظش، عشان المحاولة اللي بعدها تعيد التحميل.
    firebaseAuthPromise.catch(function () { firebaseAuthPromise = null; });
    return firebaseAuthPromise;
  }
  function handleWebGoogleUser(user) {
    if (!user || !user.uid) {
      googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت.");
      return;
    }
    user.getIdToken().then(function (idToken) {
      saveAuth({ uid: user.uid, idToken: idToken,
                 refreshToken: user.refreshToken || "",
                 expiresAt: Date.now() + 55 * 60 * 1000 });
      completeGooglePending({
        email: user.email || "", displayName: user.displayName || "",
        photo: user.photoURL || "", uid: user.uid, registeredAt: 0
      });
    }).catch(function () {
      googleFailed("معرفناش نأكد حساب Google على المنصة. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت.");
    });
  }
  function webGoogleError(err) {
    var code = err && err.code ? String(err.code) : "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" ||
        code === "auth/user-cancelled") {
      googleFailed("لغيت اختيار حساب Google. تقدر تجرب تاني أو تسجّل احتياطيًا على الجهاز تحت.");
    } else if (code === "auth/network-request-failed") {
      googleFailed("مفيش اتصال يكفي لتسجيل Google. اتأكد من النت وجرّب تاني، أو سجّل احتياطيًا على الجهاز تحت.");
    } else if (code === "auth/unauthorized-domain") {
      googleFailed("تسجيل Google غير مصرح من النطاق ده دلوقتي. سجّل احتياطيًا على الجهاز تحت.");
    } else {
      googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت.");
    }
  }
  function startWebGoogleSignIn() {
    loadFirebaseAuth().then(function (auth) {
      var provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      return auth.signInWithPopup(provider).then(function (result) {
        handleWebGoogleUser(result && result.user);
      }).catch(function (err) {
        var code = err && err.code ? String(err.code) : "";
        // البوب أب مقفول/غير مدعوم (شائع على آيفون): جرّب التحويل.
        if (code === "auth/popup-blocked" ||
            code === "auth/operation-not-supported-in-this-environment" ||
            code === "auth/web-storage-unsupported") {
          try { sessionStorage.setItem(REDIRECT_KEY, "1"); } catch (e) { /* تجاهل */ }
          return auth.signInWithRedirect(provider);
        }
        webGoogleError(err);
      });
    }).catch(function () {
      googleFailed("معرفناش نوصل لخدمة تسجيل Google. اتأكد من النت وجرّب تاني، أو سجّل احتياطيًا على الجهاز تحت.");
    });
  }
  // رجوع من تحويل Google على الويب: أكمل التسجيل لو فيه نتيجة.
  function checkWebGoogleRedirect() {
    if (!googleConfigured() || !isWebApp()) return;
    var pending = false;
    try { pending = sessionStorage.getItem(REDIRECT_KEY) === "1"; } catch (e) { /* تجاهل */ }
    if (!pending) return;
    try { sessionStorage.removeItem(REDIRECT_KEY); } catch (e) { /* تجاهل */ }
    if (state.profile) return;
    loadFirebaseAuth().then(function (auth) {
      return auth.getRedirectResult();
    }).then(function (result) {
      if (result && result.user) handleWebGoogleUser(result.user);
      else googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز تحت.");
    }).catch(webGoogleError);
  }
  function firestoreStudentUrl(uid) {
    return "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(CONFIG.firebase.projectId) +
      "/databases/(default)/documents/students/" + encodeURIComponent(uid);
  }
  // ملف الطالب الموجود على المنصة (لو سجل قبل كده) — قراءة بس، وأي
  // فشل يتجاهل والتسجيل يكمل عادي.
  function fetchExistingProfile(uid, done) {
    if (!googleConfigured() || !uid) { done(null); return; }
    freshIdToken(function (authUid, idToken) {
      if (!authUid || !idToken || authUid !== uid) { done(null); return; }
      fetch(firestoreStudentUrl(uid), {
        headers: { "Authorization": "Bearer " + idToken }
      }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (doc) { done(Core.firestoreProfileFromDoc(doc)); })
        .catch(function () { done(null); });
    });
  }
  function freshIdToken(done) {
    var auth = loadAuth();
    if (!auth || !auth.uid) { done(null, null); return; }
    if (auth.idToken && auth.expiresAt > Date.now() + 60000) { done(auth.uid, auth.idToken); return; }
    if (!auth.refreshToken || !googleConfigured()) { done(null, null); return; }
    fetch("https://securetoken.googleapis.com/v1/token?key=" +
          encodeURIComponent(CONFIG.firebase.apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(auth.refreshToken)
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data || !data.id_token) { done(null, null); return; }
      saveAuth({ uid: data.user_id || auth.uid, idToken: data.id_token,
                 refreshToken: data.refresh_token || auth.refreshToken,
                 expiresAt: Date.now() + ((+data.expires_in || 3600) * 1000) });
      done(data.user_id || auth.uid, data.id_token);
    }).catch(function () { done(null, null); });
  }
  // حجز كود طالب فريد ذريًا: إنشاء مستند codes/{code} بشرط عدم وجوده
  // (currentDocument.exists=false) — لو الكود محجوز لطالب تاني الطلب
  // يفشل ونولّد كود غيره، فيستحيل تكرار الكود بين طالبين.
  function reserveStudentCode(uid, idToken, done) {
    var attempts = 0;
    function tryOnce() {
      attempts++;
      var code = Core.generateStudentCode();
      var url = "https://firestore.googleapis.com/v1/projects/" +
        encodeURIComponent(CONFIG.firebase.projectId) +
        "/databases/(default)/documents/codes/" + encodeURIComponent(code) +
        "?currentDocument.exists=false";
      fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json",
                   "Authorization": "Bearer " + idToken },
        body: JSON.stringify({ fields: {
          uid: { stringValue: uid },
          email: { stringValue: (state.profile && state.profile.email) || "" },
          code: { stringValue: code },
          createdAt: { timestampValue: new Date().toISOString() }
        } })
      }).then(function (r) {
        if (r.ok) { done(code); return; }
        // محجوز قبل كده (409) أو تعارض: جرّب كود جديد.
        if ((r.status === 409 || r.status === 400) && attempts < 10) { tryOnce(); return; }
        done("");
      }).catch(function () { done(""); });
    }
    tryOnce();
  }
  function releaseStudentCode(code, idToken) {
    if (!code) return;
    fetch("https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(CONFIG.firebase.projectId) +
      "/databases/(default)/documents/codes/" + encodeURIComponent(code), {
      method: "DELETE", headers: { "Authorization": "Bearer " + idToken }
    }).catch(function () { /* كود يتيم لنفس الطالب لا يضر */ });
  }
  // رفع ملف الطالب على Firestore (students/{uid}) — للمسجل بجوجل بس.
  // قبل الرفع: نقرأ الملاف الحالي عشان الكود وتاريخ التسجيل والحظر
  // ما يتصفّروش، ولو مفيش كود نحجز واحد فريد (طالب قديم أو جديد).
  function syncProfileToCloud() {
    if (!googleConfigured() || !state.profile || state.profile.provider !== "google") return;
    freshIdToken(function (uid, idToken) {
      if (!uid || !idToken || !state.profile) return;
      var url = firestoreStudentUrl(uid);
      var headers = { "Content-Type": "application/json",
                      "Authorization": "Bearer " + idToken };
      fetch(url, { headers: { "Authorization": "Bearer " + idToken } })
        .then(function (r) {
          return r.ok ? r.json().then(function (doc) {
            return { reached: true, doc: doc };
          }) : { reached: r.status === 404, doc: null };
        })
        .catch(function () { return { reached: false, doc: null }; })
        .then(function (result) {
          var existing = Core.firestoreProfileFromDoc(result.doc);
          // وصلنا للمنصة ومفيش حظر (أو الملاف اتمسح): شيل شاشة الوقف.
          // فشل الشبكة ما يفكش الحظر لوحده.
          if (result.reached && !(existing && existing.blocked)) {
            if (state.profile) state.profile.blocked = false;
            hideBlockedOverlay();
          }
          if (!state.profile || state.profile.provider !== "google") return null;
          if (existing) {
            if (existing.registeredAt &&
                (!state.profile.registeredAt ||
                 existing.registeredAt < state.profile.registeredAt)) {
              state.profile.registeredAt = existing.registeredAt;
            }
            if (existing.studentCode) state.profile.studentCode = existing.studentCode;
            // تعديلات المدير (الاسم/المرحلة/المحافظة) من الداشبورد تنعكس هنا
            // لو الطالب ما غيّرهاش محليًا من آخر مزامنة: ناخد قيمة المنصة
            // للمحافظة والمدينة لو المحلي فاضي.
            if (!state.profile.governorate && existing.governorate) {
              state.profile.governorate = existing.governorate;
            }
            if (!state.profile.city && existing.city) {
              state.profile.city = existing.city;
            }
            state.profile.blocked = existing.blocked === true;
            // تحكم المدير في المحطات (فتح محطة/حد نجاح/تصفير) من الداشبورد.
            state.stations = Core.applyStationAdmin(state.stations, {
              unlockThrough: existing.stationAdminUnlock || 0,
              passPercent: existing.stationPassPercent || 0,
              resetAt: existing.stationResetAt || 0
            });
            saveState();
            renderStudentCards();
            if (state.profile.blocked) { showBlockedOverlay(); return null; }
            hideBlockedOverlay();
          }
          function patchProfile() {
            if (!state.profile || state.profile.provider !== "google") return null;
            return fetch(url, {
              method: "PATCH", headers: headers,
              body: JSON.stringify(Core.firestoreProfileFields(state.profile,
                Core.cloudProgressSummary(DATA, state)))
            }).then(function () {
              renderStudentCards();
              if (currentView === "account") renderAccount();
            });
          }
          if (state.profile.studentCode) return patchProfile();
          // أول تسجيل أو طالب قديم من غير كود: احجز كود فريد الأول.
          return new Promise(function (resolve) {
            reserveStudentCode(uid, idToken, function (code) {
              if (!code || !state.profile) { resolve(patchProfile()); return; }
              // جهاز تاني ممكن يكون حجز كود في نفس اللحظة: لو الملاف
              // بقى فيه كود، سيب حجزنا وخد الموجود.
              fetch(url, { headers: { "Authorization": "Bearer " + idToken } })
                .then(function (r) { return r.ok ? r.json() : null; })
                .catch(function () { return null; })
                .then(function (doc2) {
                  var ex2 = Core.firestoreProfileFromDoc(doc2);
                  if (ex2 && ex2.studentCode && ex2.studentCode !== code) {
                    releaseStudentCode(code, idToken);
                    state.profile.studentCode = ex2.studentCode;
                  } else {
                    state.profile.studentCode = code;
                  }
                  saveState();
                  renderStudentCards();
                  resolve(patchProfile());
                });
            });
          });
        })
        .catch(function () { /* المزامنة هتتعاد مع أي تعديل أو فتح جاي */ });
    });
  }
  function logoutStudent() {
    var old = state.profile;
    state.profile = null;
    state.name = "";
    saveState();
    try { localStorage.removeItem(AUTH_KEY); } catch (e) { /* تجاهل */ }
    try { sessionStorage.removeItem(REDIRECT_KEY); } catch (e) { /* تجاهل */ }
    if (window.firebase && window.firebase.auth && window.firebase.apps &&
        window.firebase.apps.length) {
      try { window.firebase.auth().signOut().catch(function () {}); } catch (e) { /* تجاهل */ }
    }
    renderStudentCards();
    closeSidebar();
    showRegisterGate(old ? { email: old.email, fullName: old.fullName, grade: old.grade } : {});
    toast("سجّلت خروج. تقدمك ومفضلتك محفوظين، سجّل بحساب Google عشان تكمل.");
  }

  // ---- التنقل ----
  var VIEWS = ["home", "grammar", "lesson", "dictionary", "exams", "quiz", "account",
               "flashcards", "mistakes", "homework", "homework-run", "progress",
               "stations", "station", "station-exam"];
  var NAV_OF = { home: "home", grammar: "dictionary", lesson: "dictionary",
                 dictionary: "dictionary", exams: "exams", quiz: "exams", account: "account",
                 flashcards: "dictionary", mistakes: "exams",
                 homework: "exams", "homework-run": "exams", progress: "account",
                 stations: "stations", station: "stations",
                 "station-exam": "stations" };
  var currentView = "home";

  function show(view) {
    currentView = view;
    VIEWS.forEach(function (v) { $("#view-" + v).hidden = (v !== view); });
    $all(".nav-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-nav") === NAV_OF[view]);
    });
    $all(".sidebar-link[data-side-nav]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-side-nav") === view);
    });
    window.scrollTo(0, 0);
  }
  function nav(view) {
    if (location.hash !== "#" + view) location.hash = view;
    else show(view);
  }
  function route() {
    var h = (location.hash || "#home").slice(1);
    if (h.indexOf("station/") === 0) {
      var sn = parseInt(h.slice(8), 10);
      if (openStation(sn)) { show("station"); return; }
      h = "stations";
    }
    if (h.indexOf("lesson/") === 0) {
      var id = h.slice(7);
      if (openLesson(id, true)) { show("lesson"); return; }
      h = "grammar";
    }
    if (VIEWS.indexOf(h) === -1 || h === "lesson" || h === "quiz" ||
        h === "homework-run" || h === "station" || h === "station-exam") h = "home";
    if (h !== "quiz" && typeof stopExamTimer === "function") stopExamTimer();
    if (h !== "station-exam" && typeof stopStationExamTimer === "function") stopStationExamTimer();
    show(h);
    if (h === "home") renderHome();
    if (h === "grammar") renderGrammar();
    if (h === "dictionary") renderDictionary();
    if (h === "exams") renderExams();
    if (h === "homework") renderHomework();
    if (h === "progress") renderProgressView();
    if (h === "account") renderAccount();
    if (h === "stations") renderStations();
    if (h === "flashcards") startFlashcards();
    if (h === "mistakes") renderMistakes();
  }
  window.addEventListener("hashchange", route);

  // ---- تنبيه صغير ----
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3400);
  }

  // ---- النطق: تسجيل بشري حقيقي مضمّن لكل كلمة، يعمل دون اتصال ----
  var audioEl = null, playingId = null, playingRate = 1, playToken = 0;
  function wordById(id) {
    for (var i = 0; i < DATA.words.length; i++) if (DATA.words[i].id === id) return DATA.words[i];
    return null;
  }
  function markPlaying() {
    $all("[data-speak-id]").forEach(function (b) {
      b.classList.toggle("playing",
        b.getAttribute("data-speak-id") === playingId &&
        (+b.getAttribute("data-rate") || 1) === playingRate);
    });
  }
  function stopAudio() {
    if (audioEl) { try { audioEl.pause(); } catch (e) { /* تجاهل */ } }
    playingId = null;
    markPlaying();
  }
  function playWord(id, rate) {
    var w = wordById(id);
    if (!w || !w.audio) { toast("تسجيل نطق الكلمة دي مش موجود في النسخة دي."); return; }
    if (!audioEl) audioEl = $("#word-audio");
    // الضغط على كلمة ثانية (أو نفس الكلمة بسرعة تانية) يوقف الأولى فورًا.
    try { audioEl.pause(); } catch (e) { /* تجاهل */ }
    playingId = id;
    playingRate = rate || 1;
    audioEl.src = w.audio;
    audioEl.playbackRate = playingRate;
    if ("preservesPitch" in audioEl) audioEl.preservesPitch = true;
    markPlaying();
    var token = ++playToken;
    var p = audioEl.play();
    if (p && typeof p.catch === "function") {
      p.catch(function (err) {
        // رفض بسبب إيقاف التشغيل لبدء كلمة تانية مش خطأ للمستخدم.
        if (token !== playToken || (err && err.name === "AbortError")) return;
        if (playingId === id) {
          playingId = null; markPlaying();
          toast("معرفناش نشغّل تسجيل النطق. جرّب تاني، واتأكد إن صوت الجهاز مش مكتوم.");
        }
      });
    }
  }
  function bindAudio() {
    audioEl = $("#word-audio");
    if (!audioEl) return;
    audioEl.addEventListener("ended", function () { playingId = null; markPlaying(); });
    audioEl.addEventListener("error", function () {
      if (typeof stationAudio !== "undefined" && stationAudio.word) {
        nextStationAudio();
        return;
      }
      if (playingId) {
        playingId = null; markPlaying();
        toast("معرفناش نشغّل تسجيل النطق. جرّب تاني.");
      }
    });
  }
  // حالة المشغّل مكشوفة للاختبارات الآلية فقط.
  window.KonozAudioState = function () {
    return { playingId: playingId, rate: playingRate,
             src: audioEl ? audioEl.getAttribute("src") : null,
             paused: audioEl ? audioEl.paused : true };
  };

  // ---- بطاقة كلمة ----
  function wordCard(w) {
    var fav = state.favorites.indexOf(w.id) !== -1;
    var extra = "";
    if (w.derivatives && w.derivatives.length) {
      extra += '<div class="row"><span class="k">مشتقات:</span> ' + w.derivatives.map(function (d) {
        return '<span class="en">' + esc(d.w) + '</span> (' + esc(d.m) + ')';
      }).join("، ") + "</div>";
    }
    if (w.synonym) extra += '<div class="row"><span class="k">مرادف:</span> <span class="en">' + esc(w.synonym) + "</span></div>";
    if (w.antonym) extra += '<div class="row"><span class="k">عكس:</span> <span class="en">' + esc(w.antonym) + "</span></div>";
    return '<article class="word-card" data-word-id="' + esc(w.id) + '">' +
      '<div class="word-head"><div class="word-main">' +
        '<div class="word-en">' + esc(w.word) + '</div>' +
        '<div class="word-pos"><span class="ltr">' + esc(w.pos) + "</span> · " + esc(w.posAr) + "</div>" +
        '<div class="word-meaning">' + esc(w.meaning) + "</div>" +
      "</div>" +
      '<div class="word-actions">' +
        '<button class="icon-btn speak-btn" data-speak-id="' + esc(w.id) + '" data-rate="1" aria-label="اسمع نطق ' + esc(w.word) + ' بصوت بشري">' + ICONS.speaker + "</button>" +
        '<button class="slow-btn" data-speak-id="' + esc(w.id) + '" data-rate="0.65" aria-label="اسمع نطق ' + esc(w.word) + ' ببطء">ببطء</button>' +
        '<button class="icon-btn fav-btn' + (fav ? " fav-on" : "") + '" data-fav="' + esc(w.id) + '" aria-label="مفضلة ' + esc(w.word) + '" aria-pressed="' + fav + '">' + (fav ? ICONS.starFill : ICONS.star) + "</button>" +
      "</div></div>" +
      '<div class="word-meta"><span class="meta-tag">' + esc(gradeLabel(w.grade)) + '</span>' +
      '<span class="meta-tag"><span class="ltr">' + esc(w.unit) + '</span></span>' +
      '<span class="meta-tag">محتوى عينة</span></div>' +
      '<div class="word-example"><div class="en">' + esc(w.example) + '</div><div class="ar">' + esc(w.exampleAr) + "</div></div>" +
      (extra ? '<div class="word-extra">' + extra + "</div>" : "") +
    "</article>";
  }
  function bindWordCards(container) {
    container.querySelectorAll("[data-speak-id]").forEach(function (b) {
      b.addEventListener("click", function () {
        playWord(b.getAttribute("data-speak-id"), +b.getAttribute("data-rate") || 1);
      });
    });
    container.querySelectorAll("[data-fav]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-fav");
        state.favorites = Core.toggleIn(state.favorites, id);
        saveState();
        var on = state.favorites.indexOf(id) !== -1;
        // حدّث كل أزرار نفس الكلمة الظاهرة (الرئيسية/القاموس)
        $all('[data-fav="' + id + '"]').forEach(function (btn) {
          btn.classList.toggle("fav-on", on);
          btn.setAttribute("aria-pressed", on);
          btn.innerHTML = on ? ICONS.starFill : ICONS.star;
        });
        toast(on ? "اتضافت للمفضلة." : "اتشالت من المفضلة.");
        if (currentView === "dictionary" && $("#dict-fav-only").checked) renderDictionary();
        if (currentView === "home") renderProgress($("#home-progress"));
      });
    });
  }

  // ---- التقدم ----
  function progressHtml() {
    var done = state.completed.filter(function (id) {
      return DATA.lessons.some(function (l) { return l.id === id; });
    }).length;
    var fs = Core.flashStats(DATA.words, state.grade || "all", state.flashcards);
    return '<div class="progress-cell"><div class="progress-num">' + done +
      '<span class="of"> / ' + DATA.lessons.length + '</span></div><div class="progress-label">دروس مكتملة</div></div>' +
      '<div class="progress-cell"><div class="progress-num">' + state.favorites.length +
      '</div><div class="progress-label">كلمات مفضلة</div></div>' +
      '<div class="progress-cell"><div class="progress-num">' + state.quizAttempts +
      '</div><div class="progress-label">تدريبات سريعة</div></div>' +
      '<div class="progress-cell"><div class="progress-num">' + fs.known +
      '<span class="of"> / ' + fs.total + '</span></div><div class="progress-label">كلمات أعرفها</div></div>' +
      '<div class="progress-cell"><div class="progress-num">' + fs.learning +
      '</div><div class="progress-label">لسه بحفظها</div></div>' +
      '<div class="progress-cell"><div class="progress-num">' + state.mistakes.length +
      '</div><div class="progress-label">في بنك أخطائي</div></div>';
  }
  function renderProgress(el) { if (el) el.innerHTML = progressHtml(); }

  function renderReviewSummary(prefix) {
    var fs = Core.flashStats(DATA.words, state.grade || "all", state.flashcards);
    var sub = $("#" + prefix + "-flash-sub");
    if (sub) {
      sub.textContent = "كلمات " + (state.grade ? gradeLabel(state.grade) : "كل المراحل") +
        ": أعرفها " + fs.known + " من " + fs.total +
        (fs.learning ? " · لسه بحفظها " + fs.learning : "");
    }
    var badge = $("#" + prefix + "-mistakes-count");
    if (badge) {
      badge.hidden = !state.mistakes.length;
      badge.textContent = state.mistakes.length;
    }
    var msub = $("#" + prefix + "-mistakes-sub");
    if (msub) {
      msub.textContent = state.mistakes.length
        ? "عندك " + state.mistakes.length + " سؤال محتاج مراجعة لحد ما تحله صح"
        : "مفيش أخطاء محفوظة دلوقتي، أحسنت!";
    }
  }

  // ---- الرئيسية ----
  function renderHome() {
    $("#home-greeting").textContent = state.name
      ? "أهلًا بيك يا " + state.name.split(" ")[0] + " في كنوز"
      : "أهلًا بيك في كنوز";
    var picker = $("#grade-picker");
    picker.innerHTML = DATA.grades.map(function (g) {
      return '<button class="chip' + (state.grade === g.id ? " active" : "") +
        '" data-grade="' + g.id + '">' + esc(g.label) + "</button>";
    }).join("");
    picker.querySelectorAll("[data-grade]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.grade = b.getAttribute("data-grade");
        if (state.profile) state.profile.grade = state.grade;
        saveState();
        renderStudentCards();
        syncProfileToCloud();
        dictFilter.grade = state.grade; dictFilter.unit = "all";
        grammarFilter.grade = state.grade;
        renderHome();
        toast("مرحلتك بقت: " + gradeLabel(state.grade) + ". القاموس والقواعد هيتفلتروا عليها.");
      });
    });
    $("#grade-note").textContent = state.grade
      ? "مرحلتك الحالية: " + gradeLabel(state.grade) + " — القاموس والقواعد مفلترين عليها، وتقدر تغيّرها أي وقت."
      : "مرحلتك من تسجيلك، وتقدر تصفح مراحل تانية من فلاتر القاموس والقواعد.";
    var wod = Core.wordOfDay(DATA.words, state.grade, new Date());
    var wodEl = $("#word-of-day");
    wodEl.innerHTML = wod ? wordCard(wod) : "";
    bindWordCards(wodEl);
    renderReviewSummary("home");
    renderHomeStations();
    renderHomeHomework();
    renderHomeProgressCard();
    renderProgress($("#home-progress"));
    stagger($("#view-home .quick-grid"));
    stagger($("#view-home .review-grid"));
  }

  // ---- القواعد ----
  var grammarFilter = { grade: state.grade || "all" };
  function gradeChips(el, current, onPick) {
    var items = [{ id: "all", label: "كل المراحل" }].concat(DATA.grades);
    el.innerHTML = items.map(function (g) {
      return '<button class="chip' + (current === g.id ? " active" : "") +
        '" data-chip="' + g.id + '">' + esc(g.label) + "</button>";
    }).join("");
    el.querySelectorAll("[data-chip]").forEach(function (b) {
      b.addEventListener("click", function () { onPick(b.getAttribute("data-chip")); });
    });
  }
  function renderGrammar() {
    gradeChips($("#grammar-grade-chips"), grammarFilter.grade, function (g) {
      grammarFilter.grade = g; renderGrammar();
    });
    var lessons = DATA.lessons.filter(function (l) {
      return grammarFilter.grade === "all" || l.grade === grammarFilter.grade;
    });
    var list = $("#lesson-list");
    if (!lessons.length) {
      list.innerHTML = '<div class="empty-state"><div class="big">مفيش دروس عينة للمرحلة دي لسه</div>جرّب «كل المراحل».</div>';
      return;
    }
    list.innerHTML = lessons.map(function (l) {
      var done = state.completed.indexOf(l.id) !== -1;
      return '<button class="lesson-card" data-lesson="' + esc(l.id) + '">' +
        '<div class="lesson-top"><div>' +
          '<div class="lesson-title-en">' + esc(l.title) + "</div>" +
          '<div class="lesson-title-ar">' + esc(l.titleAr) + "</div>" +
        "</div>" + (done ? '<span class="done-badge">مكتمل ✓</span>' : "") + "</div>" +
        '<div class="word-meta"><span class="meta-tag">' + esc(gradeLabel(l.grade)) + '</span>' +
        '<span class="meta-tag">محتوى عينة</span></div>' +
        '<div class="lesson-hint">شرح + تكوين + أمثلة + تدريب فوري 3 أسئلة</div>' +
      "</button>";
    }).join("");
    list.querySelectorAll("[data-lesson]").forEach(function (b) {
      b.addEventListener("click", function () { location.hash = "lesson/" + b.getAttribute("data-lesson"); });
    });
    stagger(list);
  }

  // ---- درس + تدريبه ----
  var lessonQuiz = null; // {lesson, answers:[], checked:[]}
  function openLesson(id, fromRoute) {
    var lesson = null;
    DATA.lessons.forEach(function (l) { if (l.id === id) lesson = l; });
    if (!lesson) return false;
    lessonQuiz = { lesson: lesson, answers: [null, null, null], checked: [false, false, false] };
    var done = state.completed.indexOf(lesson.id) !== -1;
    var html =
      '<div class="lesson-title-en" style="font-size:23px">' + esc(lesson.title) + "</div>" +
      '<div class="lesson-title-ar" style="font-size:17px">' + esc(lesson.titleAr) + "</div>" +
      '<div class="word-meta"><span class="meta-tag">' + esc(gradeLabel(lesson.grade)) + '</span>' +
      '<span class="meta-tag">محتوى عينة</span>' +
      (done ? '<span class="meta-tag">مكتمل ✓</span>' : "") + "</div>" +
      '<h2 class="lesson-h">الشرح</h2><p>' + esc(lesson.explain) + "</p>" +
      '<h2 class="lesson-h">التكوين</h2><div class="formation">' +
        lesson.formation.map(function (f) { return "<div>" + esc(f) + "</div>"; }).join("") + "</div>" +
      '<h2 class="lesson-h">كلمات دالة</h2><div class="signal-row">' +
        lesson.signals.map(function (s) { return '<span class="signal-tag">' + esc(s) + "</span>"; }).join("") + "</div>" +
      '<h2 class="lesson-h">أمثلة</h2>' +
        lesson.examples.map(function (e) {
          return '<div class="example-item"><div class="en">' + esc(e.en) + '</div><div class="ar">' + esc(e.ar) + "</div></div>";
        }).join("") +
      '<h2 class="lesson-h">خطأ شائع</h2><div class="mistake-box">' +
        '<div class="wrong">✗ ' + esc(lesson.mistake.wrong) + "</div>" +
        '<div class="right">✓ ' + esc(lesson.mistake.right) + "</div>" +
        '<div class="why">' + esc(lesson.mistake.why) + "</div></div>" +
      '<h2 class="lesson-h">تدريب فوري — 3 أسئلة</h2>' +
      '<div id="lesson-quiz"></div>' +
      '<div id="lesson-complete"></div>';
    $("#lesson-detail").innerHTML = html;
    renderLessonQuiz();
    return true;
  }
  function renderLessonQuiz() {
    var box = $("#lesson-quiz");
    if (!box || !lessonQuiz) return;
    var lesson = lessonQuiz.lesson;
    box.innerHTML = lesson.quiz.map(function (q, qi) {
      var opts = q.options.map(function (opt, oi) {
        var cls = "opt-btn opt-en";
        if (lessonQuiz.checked[qi]) {
          if (oi === q.answer) cls += " correct";
          else if (lessonQuiz.answers[qi] === oi) cls += " wrong";
        } else if (lessonQuiz.answers[qi] === oi) cls += " selected";
        return '<button class="' + cls + '" data-q="' + qi + '" data-o="' + oi + '"' +
          (lessonQuiz.checked[qi] ? " disabled" : "") +
          '><span class="en">' + esc(opt) + "</span></button>";
      }).join("");
      var fb = "";
      if (lessonQuiz.checked[qi]) {
        var ok = lessonQuiz.answers[qi] === q.answer;
        fb = '<div class="feedback ' + (ok ? "ok" : "no") + '">' +
          (ok ? "إجابة صحيحة. " : "إجابة غير صحيحة. ") + esc(q.why) + "</div>";
      }
      return '<div class="card"><p class="quiz-q"><span class="en">' + (qi + 1) + ". " + esc(q.q) + "</span></p>" + opts + fb + "</div>";
    }).join("");
    box.querySelectorAll(".opt-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        var qi = +b.getAttribute("data-q"), oi = +b.getAttribute("data-o");
        lessonQuiz.answers[qi] = oi;
        lessonQuiz.checked[qi] = true;
        var q = lessonQuiz.lesson.quiz[qi];
        var entry = { kind: "grammar", source: lessonQuiz.lesson.title,
          key: "grammar:" + lessonQuiz.lesson.id + ":" + q.q,
          q: q.q, options: q.options, answer: q.answer, why: q.why };
        if (oi === q.answer) state.mistakes = Core.removeMistake(state.mistakes, entry);
        else state.mistakes = Core.addMistake(state.mistakes, entry, oi);
        touchActivity(1);
        renderLessonQuiz();
        maybeCompleteLesson();
      });
    });
    maybeCompleteLesson();
  }
  function maybeCompleteLesson() {
    var el = $("#lesson-complete");
    if (!el || !lessonQuiz) return;
    var allChecked = lessonQuiz.checked.every(Boolean);
    if (!allChecked) { el.innerHTML = ""; return; }
    var lesson = lessonQuiz.lesson;
    var score = lesson.quiz.filter(function (q, i) { return lessonQuiz.answers[i] === q.answer; }).length;
    if (state.completed.indexOf(lesson.id) === -1) {
      state.completed.push(lesson.id);
      saveState();
    }
    el.innerHTML = '<div class="card" style="text-align:center">' +
      '<div class="score-num" style="font-size:34px">' + score + '<span class="of"> / 3</span></div>' +
      "<p>خلّصت تدريب الدرس، والدرس اتسجّل مكتمل في تقدّمك.</p>" +
      '<button class="btn-primary" id="lesson-done-btn">رجوع لقائمة القواعد</button></div>';
    $("#lesson-done-btn").addEventListener("click", function () { nav("grammar"); });
  }

  // ---- القاموس ----
  var dictFilter = { grade: state.grade || "all", unit: "all" };
  function renderDictionary() {
    gradeChips($("#dict-grade-chips"), dictFilter.grade, function (g) {
      dictFilter.grade = g; dictFilter.unit = "all"; renderDictionary();
    });
    var units = Core.unitsFor(DATA.words, dictFilter.grade);
    var unitEl = $("#dict-unit-chips");
    unitEl.innerHTML = [{ id: "all", label: "كل الوحدات" }].concat(
      units.map(function (u) { return { id: u, label: u }; })
    ).map(function (u) {
      return '<button class="chip' + (dictFilter.unit === u.id ? " active" : "") +
        '" data-unit="' + esc(u.id) + '">' +
        (u.id === "all" ? esc(u.label) : '<span class="ltr">' + esc(u.label) + "</span>") + "</button>";
    }).join("");
    unitEl.querySelectorAll("[data-unit]").forEach(function (b) {
      b.addEventListener("click", function () {
        dictFilter.unit = b.getAttribute("data-unit"); renderDictionary();
      });
    });
    var query = $("#dict-search").value;
    var favOnly = $("#dict-fav-only").checked;
    var words = Core.filterWords(DATA.words, {
      grade: dictFilter.grade, unit: dictFilter.unit,
      favOnly: favOnly, favorites: state.favorites, query: query
    });
    $("#dict-count").textContent = words.length
      ? "عدد الكلمات الظاهرة: " + words.length + " من " + DATA.words.length + " كلمة عينة"
      : "";
    var list = $("#word-list");
    if (!words.length) {
      list.innerHTML = favOnly && !state.favorites.length
        ? '<div class="empty-state"><div class="big">لسه مفيش كلمات مفضلة</div>دوس على نجمة أي كلمة عشان تتحفظ هنا.</div>'
        : '<div class="empty-state"><div class="big">مفيش نتائج مطابقة</div>جرّب كلمة تانية، أو غيّر فلتر المرحلة والوحدة.</div>';
      return;
    }
    list.innerHTML = words.map(wordCard).join("");
    bindWordCards(list);
  }

  // ---- v0.4: امتحانات المرحلة + واجبات + تقدم + تذكير ----
  function homeworkStatusTag(status, dueAt) {
    if (status === "submitted") return '<span class="status-tag status-done">اتسلّم ✓</span>';
    if (dueAt && dueAt < Date.now()) return '<span class="status-tag status-overdue">فات موعده</span>';
    if (status === "in_progress") return '<span class="status-tag status-progress">جاري</span>';
    return '<span class="status-tag status-new">جديد</span>';
  }
  function ensureHomeworkAssignedAll() {
    var changed = false;
    Core.homeworkForGrade(DATA, state.grade).forEach(function (def) {
      if (!state.homework[def.id] || !state.homework[def.id].assignedAt) {
        state.homework = Core.ensureHomeworkAssigned(state.homework, def, Date.now());
        changed = true;
      }
    });
    if (changed) saveState();
  }
  function homeworkCardHtml(def) {
    var entry = state.homework[def.id] || { status: "new" };
    var lesson = null;
    DATA.lessons.forEach(function (l) { if (l.id === def.lessonId) lesson = l; });
    var words = (def.wordIds || []).map(function (id) {
      var w = wordById(id); return w ? w.word : "";
    }).filter(Boolean);
    return '<div class="card homework-card" data-homework-id="' + esc(def.id) + '">' +
      '<div class="card-head-row"><h3 class="card-title" style="margin:0">' + esc(def.title) + "</h3>" +
      homeworkStatusTag(entry.status, entry.dueAt) + "</div>" +
      '<div class="word-meta"><span class="meta-tag">' + esc(gradeLabel(def.grade)) + '</span>' +
      '<span class="meta-tag">محتوى عينة</span>' +
      (lesson ? '<span class="meta-tag">درس: ' + esc(lesson.titleAr) + "</span>" : "") +
      (words.length ? '<span class="meta-tag"><span class="ltr">' + esc(words.join(", ")) + "</span></span>" : "") +
      "</div>" +
      '<p class="due-line">موعد التسليم: ' + esc(fmtDateTime(entry.dueAt)) +
      (entry.status === "submitted" && entry.score != null
        ? " · نتيجتك: " + entry.score + " من " + entry.total +
          " (" + Core.percentOf(entry.score, entry.total) + "٪)" : "") + "</p>" +
      '<button class="btn-primary' + (entry.status === "submitted" ? "" : " btn-gold") +
      '" data-homework-start="' + esc(def.id) + '">' +
      (entry.status === "submitted" ? "أعد التدريب" :
       entry.status === "in_progress" ? "كمّل الواجب وسلّمه" : "ابدأ الواجب") +
      "</button></div>";
  }
  function bindHomeworkCards(container) {
    if (!container) return;
    container.querySelectorAll("[data-homework-start]").forEach(function (b) {
      b.addEventListener("click", function () {
        startHomeworkRun(b.getAttribute("data-homework-start"));
      });
    });
  }
  function renderHomeHomework() {
    var el = $("#home-homework");
    if (!el) return;
    if (!state.grade) {
      el.innerHTML = '<div class="card"><p style="margin:0">سجّل مرحلتك عشان واجباتها تظهر هنا.</p></div>';
      return;
    }
    ensureHomeworkAssignedAll();
    var defs = Core.homeworkForGrade(DATA, state.grade);
    el.innerHTML = defs.map(homeworkCardHtml).join("") +
      '<button class="btn-ghost" id="home-homework-all" style="width:100%">كل واجباتي</button>';
    bindHomeworkCards(el);
    $("#home-homework-all").addEventListener("click", function () { nav("homework"); });
    stagger(el);
    renderStudentCards();
  }
  function renderHomeProgressCard() {
    var el = $("#home-progress-card");
    if (!el) return;
    var r = Core.progressReport(DATA, state, new Date());
    el.innerHTML =
      '<div class="progress-hero"><div class="card-head-row"><div>' +
      '<div class="big-num"><span id="home-mastery-num">0</span>٪</div>' +
      "<div>إتقان كلمات " + esc(state.grade ? gradeLabel(state.grade) : "مرحلتك") +
      " (" + r.wordsKnown + " من " + r.wordsTotal + ")</div></div>" +
      '<div class="streak-flame" style="color:var(--gold-soft)">سلسلة مذاكرة: ' +
      r.streak + (r.streak === 1 ? " يوم" : " أيام") + "</div></div>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' + r.masteryPercent + '"></div></div>' +
      "<div>هدف اليوم: " + r.todayCount + " من " + r.dailyGoal + " نشاط" +
      (r.dailyPercent >= 100 ? " — حققته، أحسنت!" : "") + "</div>" +
      '<div class="bar-track"><div class="bar-fill green" data-w="' + r.dailyPercent + '"></div></div>' +
      '<p class="muted-note">دروس مكتملة: ' + r.lessonsDone + " من " + r.lessonsTotal +
      " · واجبات اتسلّمت: " + r.homework.submitted + " من " + r.homework.total +
      (r.exams.attempts ? " · أفضل امتحان: " + r.exams.bestPercent + "٪" : "") + "</p>" +
      '<button class="btn-primary btn-gold" id="home-progress-open">افتح تقرير تقدّمي</button></div>';
    countUp($("#home-mastery-num"), r.masteryPercent);
    animateBars(el);
    $("#home-progress-open").addEventListener("click", function () { nav("progress"); });
  }
  function renderHomework() {
    ensureHomeworkAssignedAll();
    var sub = $("#homework-sub");
    if (sub) sub.textContent = state.grade
      ? "واجبات عينة على مرحلتك (" + gradeLabel(state.grade) +
        ")، والتسليم بإكمال التدريب المرتبط بكل واجب."
      : "سجّل مرحلتك عشان واجباتها تظهر هنا.";
    var list = $("#homework-list");
    var defs = Core.homeworkForGrade(DATA, state.grade);
    list.innerHTML = defs.length ? defs.map(homeworkCardHtml).join("")
      : '<div class="empty-state"><div class="big">مفيش واجبات للمرحلة دي لسه</div></div>';
    bindHomeworkCards(list);
    stagger(list);
    renderStudentCards();
  }
  var homeworkRun = null; // {def, questions, answers, idx}
  function startHomeworkRun(id) {
    var def = null;
    (DATA.homework || []).forEach(function (h) { if (h.id === id) def = h; });
    if (!def) return;
    state.homework = Core.startHomework(state.homework, def, Date.now());
    saveState();
    renderStudentCards();
    homeworkRun = { def: def, questions: Core.buildDefinedQuestions(DATA, def),
                    answers: [], idx: 0 };
    show("homework-run");
    renderHomeworkQuestion();
  }
  function questionHtml(q, picked) {
    var enQ = q.kind === "grammar";
    return '<p class="quiz-q' + (enQ ? " q-en" : "") + '">' +
      (enQ ? '<span class="en">' + esc(q.q) + "</span>" : esc(q.q)) + "</p>" +
      q.options.map(function (opt, oi) {
        var en = q.optionsEn || q.kind === "grammar";
        return '<button class="opt-btn' + (en ? " opt-en" : "") +
          (picked === oi ? " selected" : "") + '" data-o="' + oi + '">' +
          (en ? '<span class="en">' + esc(opt) + "</span>" : esc(opt)) + "</button>";
      }).join("");
  }
  function renderHomeworkQuestion() {
    var body = $("#homework-run-body");
    var run = homeworkRun, q = run.questions[run.idx];
    var pct = Math.round((run.idx / run.questions.length) * 100);
    body.innerHTML =
      '<div class="quiz-meta"><span>' + esc(run.def.title) + "</span><span>سؤال " +
      (run.idx + 1) + " من " + run.questions.length + "</span></div>" +
      '<div class="quiz-progress"><div style="width:' + pct + '%"></div></div>' +
      '<div class="card anim-in">' + questionHtml(q, run.answers[run.idx]) +
      '<div class="exam-nav"><button class="btn-ghost" id="hw-prev"' +
      (run.idx === 0 ? " disabled" : "") + ">السابق</button>" +
      '<button class="btn-primary" id="hw-next">' +
      (run.idx === run.questions.length - 1 ? "سلّم الواجب" : "التالي") + "</button></div>" +
      '<button class="btn-ghost" id="hw-quit" style="width:100%;margin-top:10px">خروج (الواجب هيفضل «جاري»)</button></div>';
    body.querySelectorAll(".opt-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        run.answers[run.idx] = +b.getAttribute("data-o");
        renderHomeworkQuestion();
      });
    });
    $("#hw-prev").addEventListener("click", function () {
      if (run.idx > 0) { run.idx--; renderHomeworkQuestion(); }
    });
    $("#hw-next").addEventListener("click", function () {
      if (run.answers[run.idx] == null) { toast("اختر إجابة الأول عشان تكمل."); return; }
      if (run.idx < run.questions.length - 1) { run.idx++; renderHomeworkQuestion(); }
      else finishHomeworkRun();
    });
    $("#hw-quit").addEventListener("click", function () {
      homeworkRun = null; nav("homework");
    });
  }
  function finishHomeworkRun() {
    var run = homeworkRun;
    var res = Core.scoreExam(run.questions, run.answers);
    run.questions.forEach(function (q, i) {
      if (run.answers[i] === q.answer) state.mistakes = Core.removeMistake(state.mistakes, q);
      else state.mistakes = Core.addMistake(state.mistakes, q, run.answers[i]);
    });
    state.homework = Core.submitHomework(state.homework, run.def,
                                         res.correct, res.total, Date.now());
    touchActivity(res.total);
    renderStudentCards();
    syncProfileToCloud();
    var percent = Core.percentOf(res.correct, res.total);
    $("#homework-run-body").innerHTML =
      '<div class="card score-hero anim-in" id="hw-score-hero">' +
      '<div class="score-num"><span id="hw-score-num">0</span>' +
      '<span class="of"> / ' + res.total + "</span></div>" +
      '<div class="score-percent">' + percent + "٪</div>" +
      "<p>اتسلّم الواجب وحالته اتحفظت عندك" +
      (state.profile && state.profile.provider === "google"
        ? " وفي ملفك على المنصة" : "") + ".</p></div>" +
      reviewAnswersHtml(run.questions, run.answers) +
      '<button class="btn-primary btn-gold" id="hw-done">رجوع لواجباتي</button>';
    countUp($("#hw-score-num"), res.correct);
    if (percent >= 50) celebrate($("#hw-score-hero"));
    window.scrollTo(0, 0);
    $("#hw-done").addEventListener("click", function () {
      homeworkRun = null; nav("homework"); renderHomework();
    });
    homeworkRun = null;
  }
  function reviewAnswersHtml(questions, answers) {
    return '<h2 class="section-title">مراجعة الإجابات بالشرح</h2><div class="card">' +
      questions.map(function (q, i) {
        var ok = answers[i] === q.answer;
        var enQ = q.kind === "grammar";
        return '<div class="review-item"><div class="q">' + (i + 1) + ". " +
          (enQ ? '<span class="ltr">' + esc(q.q) + "</span>" : esc(q.q)) +
          (ok ? ' <span class="status-tag status-done">صح ✓</span>'
              : ' <span class="status-tag status-overdue">غلط</span>') + "</div>" +
          (ok ? "" : '<div class="yours">إجابتك: ' +
            esc(answers[i] == null ? "من غير إجابة" : q.options[answers[i]]) + "</div>") +
          '<div class="right">الصح: ' + esc(q.options[q.answer]) + "</div>" +
          '<div class="why">' + esc(q.why) + "</div></div>";
      }).join("") + "</div>";
  }

  // ---- الامتحانات / التدريب السريع ----
  function renderExams() {
    var badge = $("#exam-mistakes-count");
    badge.hidden = !state.mistakes.length;
    badge.textContent = state.mistakes.length;
    $("#exam-mistakes-note").textContent = state.mistakes.length
      ? "عندك " + state.mistakes.length + " سؤال في بنك أخطائي. حلّ كل سؤال صح عشان يتشال من البنك."
      : "أي سؤال تغلط فيه في الامتحانات أو تدريبات القواعد أو التدريب السريع بيتحفظ هنا بشرحه، وبيتشال لما تحله صح. دلوقتي البنك فاضي، أحسنت!";
    var el = $("#exam-stats");
    if (!state.quizAttempts) {
      el.textContent = "لسه ما عملتش تدريب سريع. أول محاولة هتتسجل في تقدّمك.";
    } else {
      el.textContent = "عدد محاولاتك: " + state.quizAttempts +
        (state.bestScore != null ? " · أفضل نتيجة: " + state.bestScore + " من 10" : "") +
        (state.lastScore != null ? " · آخر نتيجة: " + state.lastScore + " من 10" : "");
    }
    var sub = $("#exams-sub");
    if (sub) sub.textContent = state.grade
      ? "امتحانات عينة على مرحلتك (" + gradeLabel(state.grade) +
        ") بمؤقّت وتنقل بين الأسئلة ومراجعة قبل التسليم وتصحيح فوري."
      : "سجّل مرحلتك عشان امتحاناتها تظهر هنا.";
    var list = $("#exam-list");
    var defs = Core.examsForGrade(DATA, state.grade);
    list.innerHTML = defs.length ? defs.map(function (def) {
      var sum = Core.examSummary(state.examResults, def.id);
      var qCount = (def.wordIds || []).length + 3;
      return '<div class="card exam-card" data-exam-id="' + esc(def.id) + '">' +
        '<div class="card-head-row"><h3 class="card-title" style="margin:0">' +
        esc(def.title) + "</h3>" +
        (sum.attempts ? '<span class="status-tag status-done">أفضل: ' +
          sum.bestPercent + "٪</span>" : '<span class="status-tag status-new">جديد</span>') +
        "</div>" +
        '<div class="word-meta"><span class="meta-tag">' + esc(gradeLabel(def.grade)) +
        '</span><span class="meta-tag">محتوى عينة</span>' +
        '<span class="meta-tag">' + qCount + " أسئلة</span>" +
        '<span class="meta-tag">المدة: ' + def.durationMin + " دقائق</span></div>" +
        '<p class="due-line">' + (sum.attempts
          ? "محاولاتك: " + sum.attempts + " · آخر نتيجة: " + sum.lastScore +
            " من " + sum.lastTotal + " (" + sum.lastPercent + "٪) · " + fmtDateTime(sum.lastAt)
          : "لسه ما دخلتش الامتحان ده.") + "</p>" +
        '<button class="btn-primary btn-gold" data-exam-start="' + esc(def.id) + '">' +
        (sum.attempts ? "إعادة المحاولة" : "ابدأ الامتحان") + "</button></div>";
    }).join("")
      : '<div class="empty-state"><div class="big">مفيش امتحانات للمرحلة دي لسه</div></div>';
    list.querySelectorAll("[data-exam-start]").forEach(function (b) {
      b.addEventListener("click", function () {
        startStageExam(b.getAttribute("data-exam-start"));
      });
    });
    stagger(list);
    var hist = $("#exam-history");
    var results = state.examResults.slice().reverse();
    hist.innerHTML = results.length
      ? '<div class="card">' + results.slice(0, 10).map(function (r) {
          return '<div class="history-row"><span>' + esc(r.title || r.examId) +
            '</span><span><strong>' + r.score + " من " + r.total +
            " (" + r.percent + "٪)</strong> · " + esc(fmtDateTime(r.at)) + "</span></div>";
        }).join("") + "</div>"
      : '<div class="card"><p style="margin:0">لسه ما فيش نتائج امتحانات. أول امتحان تخلصه نتيجته هتظهر هنا وتتحفظ في ملفك.</p></div>';
  }
  var examRun = null; // {def, questions, answers, idx, startedAt, deadline, timerId, reviewing}
  function stopExamTimer() {
    if (examRun && examRun.timerId) {
      clearInterval(examRun.timerId); examRun.timerId = null;
    }
  }
  function startStageExam(id) {
    var def = null;
    (DATA.exams || []).forEach(function (e) { if (e.id === id) def = e; });
    if (!def) return;
    var now = Date.now();
    examRun = { def: def, questions: Core.buildDefinedQuestions(DATA, def),
                answers: [], idx: 0, startedAt: now,
                deadline: now + Math.max(1, def.durationMin || 10) * 60000,
                timerId: null, reviewing: false, submitted: false };
    show("quiz");
    renderStageExamQuestion();
    examRun.timerId = setInterval(tickStageExam, 500);
    tickStageExam();
  }
  function tickStageExam() {
    if (!examRun || examRun.submitted) return;
    var remain = Math.max(0, Math.round((examRun.deadline - Date.now()) / 1000));
    var label = $("#exam-timer");
    if (label) {
      label.textContent = "الوقت المتبقي: " + fmtClock(remain);
      label.classList.toggle("low", remain <= 60);
    }
    var fill = $("#exam-timer-fill");
    if (fill) {
      var total = Math.max(1, (examRun.deadline - examRun.startedAt) / 1000);
      fill.style.width = Math.max(0, Math.min(100, remain / total * 100)) + "%";
      fill.classList.toggle("low", remain <= 60);
    }
    if (remain <= 0) {
      toast("خلص وقت الامتحان، هنسلّم إجاباتك زي ما هي.");
      finishStageExam(true);
    }
  }
  function examPaletteHtml(run) {
    return '<div class="q-palette" role="group" aria-label="التنقل بين الأسئلة">' +
      run.questions.map(function (q, i) {
        return '<button class="q-dot' + (run.answers[i] != null ? " answered" : "") +
          (i === run.idx && !run.reviewing ? " current" : "") +
          '" data-qdot="' + i + '" aria-label="سؤال ' + (i + 1) +
          (run.answers[i] != null ? "، اتجاوب" : "، لسه") + '">' + (i + 1) + "</button>";
      }).join("") + "</div>";
  }
  function bindExamPalette(body) {
    body.querySelectorAll("[data-qdot]").forEach(function (b) {
      b.addEventListener("click", function () {
        examRun.idx = +b.getAttribute("data-qdot");
        examRun.reviewing = false;
        renderStageExamQuestion();
      });
    });
  }
  function renderStageExamQuestion() {
    var run = examRun, body = $("#quiz-body");
    if (!run) return;
    if (run.reviewing) { renderStageExamReview(); return; }
    var q = run.questions[run.idx];
    var answered = run.answers.filter(function (a) { return a != null; }).length;
    body.innerHTML =
      '<div class="quiz-meta"><span>' + esc(run.def.title) + '</span>' +
      '<span class="exam-timer" id="exam-timer">الوقت المتبقي: ' +
      fmtClock((run.deadline - Date.now()) / 1000) + "</span></div>" +
      '<div class="timer-track"><div class="timer-fill" id="exam-timer-fill" style="width:100%"></div></div>' +
      '<div class="quiz-meta"><span>سؤال ' + (run.idx + 1) + " من " +
      run.questions.length + "</span><span>اتجاوب: " + answered + " من " +
      run.questions.length + "</span></div>" +
      '<div class="card anim-in">' + questionHtml(q, run.answers[run.idx]) +
      examPaletteHtml(run) +
      '<div class="exam-nav"><button class="btn-ghost" id="exam-prev"' +
      (run.idx === 0 ? " disabled" : "") + ">السابق</button>" +
      '<button class="btn-primary" id="exam-next">' +
      (run.idx === run.questions.length - 1 ? "مراجعة قبل التسليم" : "التالي") +
      "</button></div>" +
      '<button class="btn-primary btn-gold" id="exam-review" style="margin-top:10px">مراجعة وتسليم</button>' +
      '<button class="btn-ghost" id="exam-quit-stage" style="width:100%;margin-top:10px">إنهاء الامتحان من غير تسليم</button></div>';
    body.querySelectorAll(".opt-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        run.answers[run.idx] = +b.getAttribute("data-o");
        renderStageExamQuestion();
      });
    });
    bindExamPalette(body);
    $("#exam-prev").addEventListener("click", function () {
      if (run.idx > 0) { run.idx--; renderStageExamQuestion(); }
    });
    $("#exam-next").addEventListener("click", function () {
      if (run.idx < run.questions.length - 1) { run.idx++; renderStageExamQuestion(); }
      else { run.reviewing = true; renderStageExamQuestion(); }
    });
    $("#exam-review").addEventListener("click", function () {
      run.reviewing = true; renderStageExamQuestion();
    });
    $("#exam-quit-stage").addEventListener("click", quitStageExam);
    tickStageExam();
  }
  function renderStageExamReview() {
    var run = examRun, body = $("#quiz-body");
    var unanswered = [];
    run.questions.forEach(function (q, i) {
      if (run.answers[i] == null) unanswered.push(i + 1);
    });
    body.innerHTML =
      '<div class="quiz-meta"><span>مراجعة قبل التسليم</span>' +
      '<span class="exam-timer" id="exam-timer">الوقت المتبقي: ' +
      fmtClock((run.deadline - Date.now()) / 1000) + "</span></div>" +
      '<div class="timer-track"><div class="timer-fill" id="exam-timer-fill" style="width:100%"></div></div>' +
      '<div class="card anim-in"><h2 class="card-title">' + esc(run.def.title) + "</h2>" +
      "<p>جاوبت " + (run.questions.length - unanswered.length) + " من " +
      run.questions.length + " سؤال." +
      (unanswered.length
        ? " لسه من غير إجابة: سؤال " + unanswered.join("، سؤال ") +
          ". دوس على رقمه عشان ترجع له، أو سلّم زي ما هو."
        : " كل الأسئلة متجاوبة، جاهز للتسليم.") + "</p>" +
      examPaletteHtml(run) +
      '<button class="btn-primary btn-gold" id="exam-submit">تسليم الامتحان</button>' +
      '<button class="btn-ghost" id="exam-back-q" style="width:100%;margin-top:10px">رجوع للأسئلة</button></div>';
    bindExamPalette(body);
    $("#exam-submit").addEventListener("click", function () { finishStageExam(false); });
    $("#exam-back-q").addEventListener("click", function () {
      run.reviewing = false; renderStageExamQuestion();
    });
    tickStageExam();
  }
  function quitStageExam() {
    stopExamTimer();
    examRun = null;
    nav("exams"); renderExams();
    toast("خرجت من الامتحان من غير تسليم، ومفيش نتيجة اتسجلت.");
  }
  function finishStageExam(timedOut) {
    var run = examRun;
    if (!run || run.submitted) return;
    run.submitted = true;
    stopExamTimer();
    var res = Core.scoreExam(run.questions, run.answers);
    run.questions.forEach(function (q, i) {
      if (run.answers[i] === q.answer) state.mistakes = Core.removeMistake(state.mistakes, q);
      else state.mistakes = Core.addMistake(state.mistakes, q, run.answers[i]);
    });
    var percent = Core.percentOf(res.correct, res.total);
    state.examResults = Core.recordExamResult(state.examResults, {
      examId: run.def.id, title: run.def.title, grade: run.def.grade,
      score: res.correct, total: res.total, at: Date.now(),
      durationSec: Math.round((Date.now() - run.startedAt) / 1000)
    });
    touchActivity(res.total);
    renderStudentCards();
    syncProfileToCloud();
    var sum = Core.examSummary(state.examResults, run.def.id);
    var msg = percent >= 90 ? "ممتاز! مستواك قوي جدًا."
      : percent >= 70 ? "جيد جدًا، كمّل كده."
      : percent >= 50 ? "ناجح، وراجع أخطاءك تحت عشان تثبت المعلومة."
      : "ولا يهمك، راجع الشرح تحت وجرّب تاني.";
    $("#quiz-body").innerHTML =
      '<div class="card score-hero anim-in" id="exam-score-hero">' +
      '<div class="score-num"><span id="exam-score-num">0</span>' +
      '<span class="of"> / ' + res.total + "</span></div>" +
      '<div class="score-percent">' + percent + "٪</div><p>" + msg + "</p>" +
      '<p class="exam-stats">' + (timedOut ? "اتسلّم لما الوقت خلص. " : "") +
      "محاولاتك في الامتحان ده: " + sum.attempts +
      " · أفضل نتيجة: " + sum.bestPercent + "٪ · نتيجتك اتحفظت في سجلّك" +
      (state.profile && state.profile.provider === "google"
        ? " وفي ملفك على المنصة" : "") + ".</p></div>" +
      reviewAnswersHtml(run.questions, run.answers) +
      (res.wrong.length
        ? '<p class="muted-note" style="text-align:center;margin-bottom:12px">أخطاؤك دخلت بنك «أخطائي» بشرحها، وهتتشال منه لما تحلها صح.</p>'
        : "") +
      '<button class="btn-primary btn-gold" id="exam-retry-stage">إعادة المحاولة</button>' +
      (state.mistakes.length
        ? '<button class="btn-primary" id="exam-review-mistakes-stage" style="margin-top:10px">راجع بنك أخطائي (' + state.mistakes.length + ")</button>"
        : "") +
      '<button class="btn-ghost" id="exam-back-stage" style="width:100%;margin-top:10px">رجوع للامتحانات</button>';
    countUp($("#exam-score-num"), res.correct);
    if (percent >= 50) celebrate($("#exam-score-hero"));
    window.scrollTo(0, 0);
    var defId = run.def.id;
    examRun = null;
    $("#exam-retry-stage").addEventListener("click", function () { startStageExam(defId); });
    var rm = $("#exam-review-mistakes-stage");
    if (rm) rm.addEventListener("click", function () { nav("mistakes"); });
    $("#exam-back-stage").addEventListener("click", function () { nav("exams"); renderExams(); });
  }

  // ---- تقرير التقدم + الهدف اليومي + التذكير ----
  function renderProgressView() {
    var r = Core.progressReport(DATA, state, new Date());
    var lastResults = r.examResults.slice(-8);
    var chart = lastResults.length
      ? '<div class="chart">' + lastResults.map(function (x) {
          var d = new Date(x.at);
          return '<div class="chart-col"><span class="chart-val">' + x.percent +
            '٪</span><div class="chart-bar" data-h="' + Math.max(4, x.percent) +
            '" style="height:4%"></div><span class="chart-date">' +
            (d.getDate()) + "/" + (d.getMonth() + 1) + "</span></div>";
        }).join("") + "</div>"
      : "<p>لسه ما فيش نتائج امتحانات، والرسم هيظهر بعد أول امتحان.</p>";
    var reminder = Core.sanitizeReminder(state.reminder);
    var timeVal = (reminder.hour < 10 ? "0" : "") + reminder.hour + ":" +
      (reminder.minute < 10 ? "0" : "") + reminder.minute;
    var android = isAndroidApp();
    $("#progress-body").innerHTML =
      '<div class="progress-hero"><div class="card-head-row"><div>' +
      '<div class="big-num"><span id="progress-mastery-num">0</span>٪</div>' +
      "<div>إتقان كلمات " + esc(state.grade ? gradeLabel(state.grade) : "مرحلتك") +
      "</div></div>" +
      '<div class="streak-flame" style="color:var(--gold-soft)">سلسلة مذاكرة: ' +
      r.streak + (r.streak === 1 ? " يوم" : " أيام") +
      (r.studiedToday ? " · ذاكرت النهاردة ✓" : " · لسه ما ذاكرتش النهاردة") +
      "</div></div>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' + r.masteryPercent + '"></div></div>' +
      '<p class="muted-note">أعرفها ' + r.wordsKnown + " · لسه بحفظها " +
      r.wordsLearning + " · لسه ما شفتهاش " + r.wordsUnseen +
      " من " + r.wordsTotal + " كلمة عينة.</p></div>" +

      '<div class="card"><h2 class="card-title">هدف اليوم</h2>' +
      "<p>نشاطك النهاردة: <strong>" + r.todayCount + " من " + r.dailyGoal +
      "</strong> (" + r.dailyPercent + "٪)" +
      (r.dailyPercent >= 100 ? " — حققت هدفك، أحسنت!" : "") + "</p>" +
      '<div class="bar-track"><div class="bar-fill green" data-w="' + r.dailyPercent + '"></div></div>' +
      '<div class="field-label">هدفك اليومي (نشاط: سؤال أو بطاقة أو واجب)</div>' +
      '<div class="goal-row" role="group" aria-label="اختيار الهدف اليومي">' +
      [5, 10, 15, 20, 30].map(function (n) {
        return '<button class="goal-btn' + (r.dailyGoal === n ? " active" : "") +
          '" data-goal="' + n + '" aria-pressed="' + (r.dailyGoal === n) + '">' +
          n + "</button>";
      }).join("") + "</div></div>" +

      '<div class="card"><h2 class="card-title">دروس القواعد</h2>' +
      "<p>مكتمل: <strong>" + r.lessonsDone + " من " + r.lessonsTotal +
      "</strong> (" + r.lessonsPercent + "٪) من دروس " +
      esc(state.grade ? gradeLabel(state.grade) : "مرحلتك") + ".</p>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' + r.lessonsPercent + '"></div></div>' +
      '<button class="btn-primary" id="progress-grammar">كمّل دروس القواعد</button></div>' +

      '<div class="card"><h2 class="card-title">نتائج الامتحانات</h2>' +
      (r.exams.attempts
        ? "<p>محاولات: <strong>" + r.exams.attempts + "</strong> · آخر نتيجة: <strong>" +
          r.exams.lastScore + " من " + r.exams.lastTotal + " (" + r.exams.lastPercent +
          "٪)</strong> · الأفضل: <strong>" + r.exams.bestPercent +
          "٪</strong> · المتوسط: " + r.exams.averagePercent + "٪</p>"
        : "<p>لسه ما دخلتش امتحان مرحلتك.</p>") +
      chart +
      '<button class="btn-primary" id="progress-exams">روح للامتحانات</button></div>' +

      '<div class="card"><h2 class="card-title">الواجبات</h2>' +
      "<p>اتسلّم: <strong>" + r.homework.submitted + " من " + r.homework.total +
      "</strong>" + (r.homework.inProgress ? " · جاري: " + r.homework.inProgress : "") +
      " · فاضل: " + r.homework.pending + "</p>" +
      '<div class="bar-track"><div class="bar-fill green" data-w="' +
      Core.percentOf(r.homework.submitted, r.homework.total) + '"></div></div>' +
      '<button class="btn-primary" id="progress-homework">روح لواجباتي</button></div>' +

      '<div class="card"><h2 class="card-title">تذكير مذاكرة يومي</h2>' +
      "<p>" + (android
        ? "إشعار محلي على موبايلك في المعاد اللي تختاره، حتى لو التطبيق مقفول."
        : "على الآيفون (نسخة الويب) آبل ما بتسمحش بإشعار مجدول محليًا من غير سيرفر، فالتذكير هنا هيظهر جوه التطبيق لما تفتحه بعد المعاد ولسه ما ذاكرتش. الإشعار التلقائي والتطبيق مقفول متاح في نسخة الأندرويد.") +
      "</p>" +
      '<div class="reminder-row">' +
      '<button class="switch' + (reminder.enabled ? " on" : "") +
      '" id="reminder-switch" role="switch" aria-checked="' + reminder.enabled +
      '" aria-label="تفعيل تذكير المذاكرة اليومي"></button>' +
      '<label class="field-label" for="reminder-time" style="margin:0">المعاد</label>' +
      '<input type="time" id="reminder-time" value="' + timeVal + '">' +
      "</div>" +
      '<p class="muted-note" id="reminder-note">' +
      (reminder.enabled
        ? "التذكير مفعّل، وأقرب معاد: " +
          esc(fmtDateTime(Core.nextReminderAt(reminder, Date.now()))) + "."
        : "التذكير مقفول دلوقتي.") + "</p></div>";
    countUp($("#progress-mastery-num"), r.masteryPercent);
    animateBars($("#progress-body"));
    stagger($("#progress-body"));
    $("#progress-grammar").addEventListener("click", function () { nav("grammar"); });
    $("#progress-exams").addEventListener("click", function () { nav("exams"); });
    $("#progress-homework").addEventListener("click", function () { nav("homework"); });
    $("#progress-body").querySelectorAll("[data-goal]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.dailyGoal = Core.sanitizeDailyGoal(+b.getAttribute("data-goal"));
        saveState();
        renderProgressView();
        toast("هدفك اليومي بقى " + state.dailyGoal + " نشاط.");
      });
    });
    $("#reminder-switch").addEventListener("click", function () {
      var cur = Core.sanitizeReminder(state.reminder);
      cur.enabled = !cur.enabled;
      applyReminder(cur);
    });
    $("#reminder-time").addEventListener("change", function () {
      var parts = String(this.value || "").split(":");
      var cur = Core.sanitizeReminder(state.reminder);
      cur.hour = +parts[0] || 0; cur.minute = +parts[1] || 0;
      applyReminder(cur);
    });
  }
  function applyReminder(reminder) {
    state.reminder = Core.sanitizeReminder(reminder);
    saveState();
    var note = "";
    if (isAndroidApp() && typeof window.KonozAndroid.setDailyReminder === "function") {
      try {
        var res = JSON.parse(window.KonozAndroid.setDailyReminder(
          state.reminder.enabled, state.reminder.hour, state.reminder.minute, true) || "{}");
        if (state.reminder.enabled && res && res.permission === "denied") {
          note = "التذكير اتجدول، بس إشعارات التطبيق مقفولة من إعدادات الجهاز، فمش هيظهر. فعّل إشعارات كنوز من الإعدادات.";
        } else if (state.reminder.enabled && res && res.permission === "requested") {
          note = "وافق على إذن الإشعارات اللي ظهر عشان التذكير يوصلك.";
        }
      } catch (e) { /* التذكير لا يعطل التطبيق */ }
    } else if (state.reminder.enabled && "Notification" in window &&
               Notification.permission === "default") {
      try { Notification.requestPermission(); } catch (e) { /* اختياري */ }
    }
    renderProgressView();
    if (note) toast(note);
    else toast(state.reminder.enabled
      ? "تذكير المذاكرة اتفعّل، أقرب معاد: " +
        fmtDateTime(Core.nextReminderAt(state.reminder, Date.now())) + "."
      : "تذكير المذاكرة اتقفل.");
  }
  // بديل الآيفون الصادق + تنبيه داخل التطبيق لو المعاد عدى ولسه ما ذاكرش.
  function checkReminderOnOpen() {
    if (!Core.reminderDueNow(state.reminder, state, new Date())) return;
    toast("معاد مذاكرتك جه ولسه ما ذاكرتش النهاردة. ابدأ بفلاش كاردز أو واجب صغير.");
    if (!isAndroidApp() && "Notification" in window &&
        Notification.permission === "granted") {
      try {
        new Notification("KONOZ | كنوز", {
          body: "معاد مذاكرتك جه. مع مستر خالد الباز.. العلم كنز"
        });
      } catch (e) { /* تجاهل */ }
    }
  }

  var exam = null; // {questions, answers, idx}
  function startExam() {
    exam = { questions: Core.buildExam(DATA), answers: [], idx: 0 };
    show("quiz");
    renderExamQuestion();
  }
  function renderExamQuestion() {
    var body = $("#quiz-body");
    var q = exam.questions[exam.idx];
    var pct = Math.round((exam.idx / exam.questions.length) * 100);
    body.innerHTML =
      '<div class="quiz-meta"><span>تدريب سريع — ' + (q.kind === "grammar" ? "قواعد" : "كلمات") +
      '</span><span>سؤال ' + (exam.idx + 1) + " من " + exam.questions.length + "</span></div>" +
      '<div class="quiz-progress"><div style="width:' + pct + '%"></div></div>' +
      '<div class="card"><p class="quiz-q' + (q.kind === "grammar" ? " q-en" : "") + '">' +
      (q.kind === "grammar" ? '<span class="en">' + esc(q.q) + "</span>" : esc(q.q)) + "</p>" +
      q.options.map(function (opt, oi) {
        return '<button class="opt-btn' + (q.kind === "grammar" ? " opt-en" : "") + '" data-o="' + oi + '">' +
          (q.kind === "grammar" ? '<span class="en">' + esc(opt) + "</span>" : esc(opt)) + "</button>";
      }).join("") +
      '<button class="btn-ghost" id="exam-quit" style="width:100%">إنهاء التدريب والرجوع</button></div>';
    body.querySelectorAll(".opt-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        exam.answers[exam.idx] = +b.getAttribute("data-o");
        exam.idx++;
        if (exam.idx < exam.questions.length) renderExamQuestion();
        else finishExam();
      });
    });
    $("#exam-quit").addEventListener("click", function () { exam = null; nav("exams"); });
  }
  function finishExam() {
    var res = Core.scoreExam(exam.questions, exam.answers);
    exam.questions.forEach(function (q, i) {
      if (exam.answers[i] === q.answer) state.mistakes = Core.removeMistake(state.mistakes, q);
      else state.mistakes = Core.addMistake(state.mistakes, q, exam.answers[i]);
    });
    state.quizAttempts += 1;
    state.lastScore = res.correct;
    if (state.bestScore == null || res.correct > state.bestScore) state.bestScore = res.correct;
    touchActivity(res.total);
    var msg = res.correct >= 9 ? "ممتاز! مستواك قوي جدًا."
      : res.correct >= 7 ? "جيد جدًا، كمّل كده."
      : res.correct >= 5 ? "بداية كويسة، راجع أخطاءك تحت."
      : "ولا يهمك، راجع الأخطاء وجرّب تاني.";
    var review = res.wrong.length
      ? '<h2 class="section-title">مراجعة الأخطاء (' + res.wrong.length + ")</h2>" +
        '<div class="card">' + res.wrong.map(function (i) {
          var q = exam.questions[i];
          return '<div class="review-item"><div class="q">' +
            (q.kind === "grammar" ? '<span class="ltr">' + esc(q.q) + "</span>" : esc(q.q)) + "</div>" +
            '<div class="yours">إجابتك: ' + esc(q.options[exam.answers[i]]) + "</div>" +
            '<div class="right">الصح: ' + esc(q.options[q.answer]) + "</div>" +
            '<div class="why">' + esc(q.why) + "</div></div>";
        }).join("") + "</div>"
      : '<div class="card" style="text-align:center"><p style="margin:0">من غير أي أخطاء، أحسنت!</p></div>';
    $("#quiz-body").innerHTML =
      '<div class="card score-hero anim-in" id="quick-score-hero"><div class="score-num">' +
      '<span id="quick-score-num">0</span>' +
      '<span class="of"> / ' + res.total + "</span></div>" +
      '<div class="score-percent">' + Core.percentOf(res.correct, res.total) +
      "٪</div><p>" + msg + "</p>" +
      '<p class="exam-stats">محاولاتك لحد دلوقتي: ' + state.quizAttempts +
      " · أفضل نتيجة: " + state.bestScore + " من 10</p></div>" +
      review +
      (res.wrong.length
        ? '<p class="muted-note" style="text-align:center;margin-bottom:12px">أخطاؤك اتحفظت في بنك «أخطائي» بشرحها، وهتتشال منه لما تحلها صح.</p>'
        : "") +
      '<button class="btn-primary btn-gold" id="exam-retry">إعادة التدريب</button>' +
      (state.mistakes.length
        ? '<button class="btn-primary" id="exam-review-mistakes" style="margin-top:10px">راجع بنك أخطائي (' + state.mistakes.length + ")</button>"
        : "") +
      '<button class="btn-ghost" id="exam-back" style="width:100%;margin-top:10px">رجوع للامتحانات</button>';
    countUp($("#quick-score-num"), res.correct);
    if (Core.percentOf(res.correct, res.total) >= 50) celebrate($("#quick-score-hero"));
    window.scrollTo(0, 0);
    $("#exam-retry").addEventListener("click", startExam);
    var rm = $("#exam-review-mistakes");
    if (rm) rm.addEventListener("click", function () { exam = null; nav("mistakes"); });
    $("#exam-back").addEventListener("click", function () { exam = null; nav("exams"); });
  }

  // ---- فلاش كاردز ----
  var flash = null; // {queue:[ids], idx, flipped, knownCount, learningCount, requeues:{}}
  function startFlashcards() {
    var queue = Core.buildFlashQueue(DATA.words, state.grade || "all", state.flashcards);
    flash = { queue: queue, idx: 0, flipped: false, knownCount: 0, learningCount: 0, requeues: {} };
    $("#flash-sub").textContent = state.grade
      ? "كلمات " + gradeLabel(state.grade) + " (" + queue.length + " كلمة عينة). الكلمات اللي لسه بتحفظها هترجع لك أكثر."
      : "لسه ما حددتش مرحلتك، فدي كلمات كل المراحل (" + queue.length + " كلمة عينة). حدد مرحلتك من حسابي عشان تراجع كلماتها بس.";
    renderFlash();
  }
  function renderFlash() {
    var body = $("#flash-body");
    if (!flash) return;
    if (flash.idx >= flash.queue.length) {
      var fs = Core.flashStats(DATA.words, state.grade || "all", state.flashcards);
      body.innerHTML =
        '<div class="card score-hero"><div class="score-num" style="font-size:36px">خلّصت الجولة</div>' +
        "<p>في الجولة دي: أعرفها " + flash.knownCount + " · لسه بحفظها " + flash.learningCount + "</p>" +
        '<p class="exam-stats">إجمالي كلماتك: أعرفها ' + fs.known + " من " + fs.total +
        (fs.learning ? " · لسه بحفظها " + fs.learning : "") + "</p></div>" +
        '<button class="btn-primary btn-gold" id="flash-restart">جولة جديدة</button>' +
        '<button class="btn-ghost" id="flash-home" style="width:100%;margin-top:10px">رجوع للرئيسية</button>';
      $("#flash-restart").addEventListener("click", startFlashcards);
      $("#flash-home").addEventListener("click", function () { nav("home"); });
      return;
    }
    var w = wordById(flash.queue[flash.idx]);
    var pct = Math.round((flash.idx / flash.queue.length) * 100);
    var front =
      '<div class="flash-word">' + esc(w.word) + "</div>" +
      '<div class="flash-pos"><span class="ltr">' + esc(w.pos) + "</span> · " + esc(w.posAr) + "</div>" +
      '<div class="flash-hint">افتكر معناها، واسمع نطقها، وبعدين دوس على البطاقة لقلبها</div>' +
      '<span class="meta-tag">محتوى عينة</span>';
    var back =
      '<div class="flash-word" style="font-size:30px">' + esc(w.word) + "</div>" +
      '<div class="flash-meaning">' + esc(w.meaning) + "</div>" +
      '<div class="flash-example"><span class="en">' + esc(w.example) + "</span>" + esc(w.exampleAr) + "</div>" +
      (w.synonym ? '<div class="flash-hint">مرادف: <span class="ltr">' + esc(w.synonym) + "</span>" +
        (w.antonym ? ' · عكس: <span class="ltr">' + esc(w.antonym) + "</span>" : "") + "</div>" : "") +
      '<span class="meta-tag">محتوى عينة</span>';
    body.innerHTML =
      '<div class="quiz-meta"><span>فلاش كاردز — ' + esc(state.grade ? gradeLabel(state.grade) : "كل المراحل") +
      '</span><span>بطاقة ' + (flash.idx + 1) + " من " + flash.queue.length + "</span></div>" +
      '<div class="quiz-progress"><div style="width:' + pct + '%"></div></div>' +
      '<div class="flash-scene"><div class="flash-card' + (flash.flipped ? " flipped" : "") +
      '" id="flash-card" role="button" tabindex="0" aria-label="بطاقة ' + esc(w.word) + '، دوس لقلبها">' +
        '<div class="flash-face front">' + front + "</div>" +
        '<div class="flash-face back">' + back + "</div>" +
      "</div></div>" +
      '<div class="flash-audio-row">' +
        '<button class="icon-btn speak-btn" data-speak-id="' + esc(w.id) + '" data-rate="1" aria-label="اسمع نطق ' + esc(w.word) + ' بصوت بشري">' + ICONS.speaker + "</button>" +
        '<button class="slow-btn" data-speak-id="' + esc(w.id) + '" data-rate="0.65" aria-label="اسمع نطق ' + esc(w.word) + ' ببطء">ببطء</button>' +
      "</div>" +
      '<div class="flash-actions">' +
        '<button class="btn-known" id="flash-known"' + (flash.flipped ? "" : " disabled") + ">أعرفها</button>" +
        '<button class="btn-learning" id="flash-learning"' + (flash.flipped ? "" : " disabled") + ">لسه بحفظها</button>" +
      "</div>" +
      '<p class="muted-note" id="flash-flip-note" style="text-align:center"' +
      (flash.flipped ? " hidden" : "") +
      ">اقلب البطاقة الأول عشان تختار أعرفها ولا لسه بحفظها.</p>";
    bindWordCards(body);
    markPlaying();
    var card = $("#flash-card");
    function flipCard() {
      flash.flipped = !flash.flipped;
      card.classList.toggle("flipped", flash.flipped);
      $("#flash-known").disabled = !flash.flipped;
      $("#flash-learning").disabled = !flash.flipped;
      var note = $("#flash-flip-note");
      if (note) note.hidden = flash.flipped;
    }
    card.addEventListener("click", flipCard);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flipCard(); }
    });
    $("#flash-known").addEventListener("click", function () { markFlash(true); });
    $("#flash-learning").addEventListener("click", function () { markFlash(false); });
  }
  function markFlash(known) {
    var id = flash.queue[flash.idx];
    state.flashcards = Core.recordFlash(state.flashcards, id, known);
    touchActivity(1);
    if (known) flash.knownCount++;
    else {
      flash.learningCount++;
      // الكلمة الصعبة ترجع في نفس الجولة بعد شوية بطاقات (مرتين بالكتير).
      flash.requeues[id] = (flash.requeues[id] || 0) + 1;
      if (flash.requeues[id] <= 2) {
        var at = Math.min(flash.queue.length, flash.idx + 4);
        flash.queue.splice(at, 0, id);
      }
    }
    flash.idx++;
    flash.flipped = false;
    renderFlash();
  }

  // ---- بنك أخطائي ----
  var mistakeUi = {}; // key -> {picked, solved}
  function renderMistakes() {
    var body = $("#mistakes-body");
    // نظّف حالة واجهة لأسئلة خرجت من البنك عشان لو رجعت تاني تظهر قابلة للحل.
    Object.keys(mistakeUi).forEach(function (k) {
      if (!state.mistakes.some(function (m) { return m.key === k; })) delete mistakeUi[k];
    });
    if (!state.mistakes.length) {
      body.innerHTML =
        '<div class="card" style="text-align:center;padding:34px 18px">' +
        '<div class="score-num" style="font-size:32px">البنك فاضي</div>' +
        "<p>مفيش أخطاء محفوظة دلوقتي، أحسنت! أي سؤال تغلط فيه في تدريبات القواعد أو التدريب السريع هيظهر هنا بشرحه لحد ما تحله صح.</p>" +
        '<button class="btn-primary btn-gold" id="mistakes-train">ابدأ تدريب سريع</button></div>';
      $("#mistakes-train").addEventListener("click", function () { nav("exams"); });
      return;
    }
    body.innerHTML =
      '<p class="result-count">عندك ' + state.mistakes.length + " سؤال في البنك. حلّه صح عشان يتشال.</p>" +
      state.mistakes.map(function (m) {
        var ui = mistakeUi[m.key] || {};
        var opts = m.options.map(function (opt, oi) {
          var cls = "opt-btn" + (m.kind === "grammar" ? " opt-en" : "");
          if (ui.picked != null) {
            if (oi === m.answer) cls += " correct";
            else if (ui.picked === oi) cls += " wrong";
          }
          return '<button class="' + cls + '" data-mkey="' + esc(m.key) + '" data-o="' + oi + '"' +
            (ui.picked != null ? " disabled" : "") + ">" +
            (m.kind === "grammar" ? '<span class="en">' + esc(opt) + "</span>" : esc(opt)) + "</button>";
        }).join("");
        var fb = "";
        if (ui.picked != null) {
          var ok = ui.picked === m.answer;
          fb = '<div class="feedback ' + (ok ? "ok" : "no") + '">' +
            (ok ? "صح! السؤال اتشال من بنك أخطائك. " : "لسه مش صح، والسؤال هيفضل في البنك. ") +
            esc(m.why) + "</div>" +
            (ok ? "" : '<button class="btn-ghost" data-retry="' + esc(m.key) + '" style="width:100%">حاول تاني</button>');
        }
        return '<div class="card mistake-card"><div class="word-meta" style="margin:0 0 8px">' +
          '<span class="meta-tag">' + (m.kind === "grammar" ? "قواعد" : "كلمات") + "</span>" +
          (m.source ? '<span class="meta-tag"><span class="ltr">' + esc(m.source) + "</span></span>" : "") +
          (m.times > 1 ? '<span class="meta-tag">غلطت فيه ' + m.times + " مرات</span>" : "") +
          "</div>" +
          '<p class="quiz-q' + (m.kind === "grammar" ? " q-en" : "") + '">' +
          (m.kind === "grammar" ? '<span class="en">' + esc(m.q) + "</span>" : esc(m.q)) + "</p>" +
          opts + fb + "</div>";
      }).join("");
    body.querySelectorAll("[data-mkey]").forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-mkey"), oi = +b.getAttribute("data-o");
        var m = null;
        state.mistakes.forEach(function (x) { if (x.key === key) m = x; });
        if (!m) return;
        mistakeUi[key] = { picked: oi };
        if (oi === m.answer) {
          state.mistakes = Core.removeMistake(state.mistakes, key);
          touchActivity(1);
          toast("صح! اتشال من بنك أخطائك. فاضل " + state.mistakes.length + ".");
          // سيب رسالة النجاح باينة لحظة، وبعدين حدّث القائمة.
          renderMistakesKeepSolved(key, m, oi);
          return;
        }
        renderMistakes();
      });
    });
    body.querySelectorAll("[data-retry]").forEach(function (b) {
      b.addEventListener("click", function () {
        delete mistakeUi[b.getAttribute("data-retry")];
        renderMistakes();
      });
    });
  }
  // بعد الحل الصح: السؤال اتشال من البنك فعلًا، ونعرض بطاقة نجاح مؤقتة مكانه.
  function renderMistakesKeepSolved(key, m, oi) {
    delete mistakeUi[key];
    if (!state.mistakes.length) { renderMistakes(); return; }
    renderMistakes();
    var body = $("#mistakes-body");
    var note = document.createElement("div");
    note.className = "feedback ok";
    note.textContent = "صح! «" + m.q + "» اتشال من بنك أخطائك. " + m.why;
    body.insertBefore(note, body.children[1] || null);
  }

  // ---- v0.5: محطات كنوز ----
  var stationUi = { n: 1, tab: "words", query: "", teacherExam: null,
                    teacherExamState: "idle", flashIdx: 0, flashFlipped: false,
                    train: null };
  function stationMeta(n) { return Core.stationByNumber(DATA, n); }
  function stationStateOf(n) {
    var found = null;
    Core.stationStates(DATA, state.stations).forEach(function (st) {
      if (st.n === n) found = st;
    });
    return found;
  }
  function renderHomeStations() {
    var el = $("#home-stations");
    if (!el) return;
    var sum = Core.stationSummary(DATA, state.stations);
    var cur = stationMeta(sum.current);
    var curState = stationStateOf(sum.current);
    el.innerHTML =
      '<div class="progress-hero"><div class="card-head-row"><div>' +
      '<div class="big-num">المحطة ' + sum.current + '</div>' +
      "<div>" + esc(cur ? cur.titleAr : "") +
      (cur ? ' · <span class="ltr">' + esc(cur.titleEn) + "</span>" : "") +
      "</div></div>" +
      '<div class="streak-flame" style="color:var(--gold-soft)">خلّصت ' +
      sum.doneCount + " من 100 محطة</div></div>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' +
      Math.min(100, sum.doneCount) + '"></div></div>' +
      '<p class="muted-note">' +
      (curState && !curState.imported
        ? "المحطة دي كلماتها لسه بتتجهز وهتنزل قريبًا. راجع محطاتك اللي خلّصتها لحد ما تنزل."
        : "ذاكر كلمات المحطة وبعدين امتحن عليها. النجاح من " +
          sum.passPercent + "٪ بيفتح لك المحطة اللي بعدها.") +
      (sum.attempts ? " آخر محاولة: المحطة " + sum.lastStation + " — " +
        sum.lastPercent + "٪ (" + (sum.lastPassed ? "ناجح" : "لسه") + ")." : "") +
      "</p>" +
      '<button class="btn-primary btn-gold" id="home-stations-open">' +
      (curState && curState.imported ? "كمّل محطتك الحالية" : "افتح خريطة المحطات") +
      "</button></div>";
    animateBars(el);
    $("#home-stations-open").addEventListener("click", function () {
      if (curState && curState.imported) location.hash = "station/" + sum.current;
      else nav("stations");
    });
  }
  function stationStatusTag(st) {
    if (st.status === "done") return '<span class="status-tag status-done">خلصت ✓ ' + st.bestPercent + "٪</span>";
    if (st.status === "current") return '<span class="status-tag status-progress">محطتك الحالية</span>';
    if (st.status === "open") return '<span class="status-tag status-new">مفتوحة لك</span>';
    if (st.status === "soon-current") return '<span class="status-tag status-progress">الحالية — قريبًا</span>';
    if (st.status === "soon") return '<span class="status-tag status-new">قريبًا</span>';
    return '<span class="status-tag status-overdue">مقفولة</span>';
  }
  function renderStations() {
    var sum = Core.stationSummary(DATA, state.stations);
    var states = Core.stationStates(DATA, state.stations);
    var imported = states.filter(function (st) { return st.imported; }).length;
    $("#stations-sub").textContent =
      "مسار قاموس مستر خالد الباز: 100 محطة متسلسلة. ابدأ بمحطتك الحالية، " +
      "والنجاح في امتحانها من " + sum.passPercent +
      "٪ يفتح اللي بعدها. جاهز دلوقتي أول " + imported +
      " محطة بكلماتها، وباقي المحطات بتنزل دفعات.";
    var groups = [], byGroup = {};
    states.forEach(function (st) {
      if (!byGroup[st.group]) { byGroup[st.group] = []; groups.push(st.group); }
      byGroup[st.group].push(st);
    });
    var html = '<div class="progress-hero"><div class="card-head-row"><div>' +
      '<div class="big-num">' + sum.doneCount + '<span class="of" style="font-size:18px"> / 100</span></div>' +
      "<div>محطات خلّصتها بنجاح</div></div>" +
      '<div class="streak-flame" style="color:var(--gold-soft)">الحالية: المحطة ' +
      sum.current + "</div></div>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' +
      Math.min(100, sum.doneCount) + '"></div></div>' +
      '<p class="muted-note">حد النجاح: ' + sum.passPercent +
      "٪ · محاولاتك: " + sum.attempts +
      (sum.attempts ? " · آخر محاولة محطة " + sum.lastStation + ": " +
        sum.lastPercent + "٪" : "") + "</p></div>";
    groups.forEach(function (g) {
      html += '<h2 class="section-title">' + esc(g) + "</h2>";
      html += byGroup[g].map(function (st) {
        var clickable = st.imported && st.accessible;
        return '<button class="station-card status-' + st.status + '"' +
          (clickable ? ' data-station-open="' + st.n + '"' : " disabled") + ">" +
          '<span class="station-num">' + st.n + "</span>" +
          '<span class="station-main"><span class="station-title-ar">' +
          esc(st.titleAr) + '</span><span class="station-title-en ltr">' +
          esc(st.titleEn) + "</span>" +
          '<span class="station-meta">' +
          (st.imported ? st.wordCount + " كلمة" : "كلماتها لسه بتتجهز") +
          (st.attempts ? " · محاولات: " + st.attempts : "") +
          (st.adminUnlocked ? " · فتحها لك المستر" : "") +
          "</span></span>" + stationStatusTag(st) + "</button>";
      }).join("");
    });
    var list = $("#stations-list");
    list.innerHTML = html;
    animateBars(list);
    list.querySelectorAll("[data-station-open]").forEach(function (b) {
      b.addEventListener("click", function () {
        location.hash = "station/" + b.getAttribute("data-station-open");
      });
    });
    var currentEl = list.querySelector(".status-current, .status-soon-current");
    if (currentEl && currentEl.scrollIntoView) {
      setTimeout(function () {
        try { currentEl.scrollIntoView({ block: "center" }); } catch (e) { /* تجاهل */ }
      }, 60);
    }
  }
  function openStation(n) {
    var meta = stationMeta(n);
    var st = stationStateOf(n);
    if (!meta || !st || !st.imported || !st.accessible) return false;
    if (stationUi.n !== n) {
      stationUi = { n: n, tab: "words", query: "", teacherExam: null,
                    teacherExamState: "idle", flashIdx: 0,
                    flashFlipped: false, train: null };
    }
    renderStation();
    fetchTeacherExam(n);
    return true;
  }
  // امتحان المستر المنشور للمحطة من Firestore (stationExams/station-N).
  // أي فشل (نت/قواعد لسه ما اتنشرتش/مفيش امتحان) يخلي الامتحان الذكي هو البديل.
  function fetchTeacherExam(n) {
    if (!googleConfigured() || !state.profile ||
        state.profile.provider !== "google") {
      stationUi.teacherExamState = "none";
      renderStationExamCard();
      return;
    }
    stationUi.teacherExamState = "loading";
    freshIdToken(function (uid, idToken) {
      if (!uid || !idToken) {
        stationUi.teacherExamState = "none";
        renderStationExamCard();
        return;
      }
      var url = "https://firestore.googleapis.com/v1/projects/" +
        encodeURIComponent(CONFIG.firebase.projectId) +
        "/databases/(default)/documents/stationExams/station-" + n;
      fetch(url, { headers: { "Authorization": "Bearer " + idToken } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (doc) {
          var exam = Core.teacherExamFromDoc(doc);
          if (stationUi.n !== n) return;
          stationUi.teacherExam = (exam && exam.published) ? exam : null;
          stationUi.teacherExamState = stationUi.teacherExam ? "teacher" : "none";
          renderStationExamCard();
        })
        .catch(function () {
          if (stationUi.n !== n) return;
          stationUi.teacherExam = null;
          stationUi.teacherExamState = "none";
          renderStationExamCard();
        });
    });
  }
  function stationWordCard(w, n) {
    return '<article class="word-card station-word">' +
      '<div class="word-head"><div class="word-main">' +
      '<div class="word-en">' + esc(w.word) + "</div>" +
      '<div class="word-meaning">' + esc(w.meaning) + "</div>" +
      (w.extra ? '<div class="word-extra"><span class="ltr">' + esc(w.extra) +
        "</span></div>" : "") +
      '</div><div class="word-actions">' +
      '<button class="icon-btn speak-btn" data-station-speak="' + esc(w.word) +
      '" aria-label="اسمع نطق ' + esc(w.word) + ' بصوت بشري">' + ICONS.speaker +
      "</button></div></div></article>";
  }
  // نطق كلمة محطة عند الطلب: تسجيل بشري حر من Wikimedia/Wiktionary.
  var stationAudio = { word: null, urls: [], idx: 0 };
  function playStationWord(word) {
    var urls = Core.stationAudioUrls(word);
    if (!urls.length) {
      toast("الكلمة دي عبارة، ولسه ملهاش تسجيل نطق بشري. اقرأها بصوت عالي وكمّل.");
      return;
    }
    if (!audioEl) audioEl = $("#word-audio");
    stationAudio = { word: word, urls: urls, idx: 0 };
    tryStationAudio();
  }
  function tryStationAudio() {
    if (!audioEl) audioEl = $("#word-audio");
    try { audioEl.pause(); } catch (e) { /* تجاهل */ }
    audioEl.src = stationAudio.urls[stationAudio.idx];
    audioEl.playbackRate = 1;
    $all("[data-station-speak]").forEach(function (b) {
      b.classList.toggle("playing",
        b.getAttribute("data-station-speak") === stationAudio.word);
    });
    var p = audioEl.play();
    if (p && typeof p.catch === "function") {
      p.catch(function () { nextStationAudio(); });
    }
  }
  function nextStationAudio() {
    if (!stationAudio.word) return;
    stationAudio.idx++;
    if (stationAudio.idx < stationAudio.urls.length) { tryStationAudio(); return; }
    var word = stationAudio.word;
    stationAudio = { word: null, urls: [], idx: 0 };
    $all("[data-station-speak]").forEach(function (b) {
      b.classList.remove("playing");
    });
    toast("كلمة «" + word + "» لسه من غير تسجيل نطق بشري متاح، أو النت مش شغال. " +
          "النطق بيتنزّل عند الطلب ومش بياخد مساحة من التطبيق.");
  }
  function bindStationSpeak(container) {
    container.querySelectorAll("[data-station-speak]").forEach(function (b) {
      b.addEventListener("click", function () {
        playStationWord(b.getAttribute("data-station-speak"));
      });
    });
  }
  function renderStation() {
    var n = stationUi.n, meta = stationMeta(n), st = stationStateOf(n);
    var words = Core.stationWords(DATA, n);
    var attempts = Core.stationAttemptsFor(state.stations, n);
    var last = attempts.length ? attempts[attempts.length - 1] : null;
    var html =
      '<div class="lesson-title-en" style="font-size:23px">Station ' + n +
      " · " + esc(meta.titleEn) + "</div>" +
      '<div class="lesson-title-ar" style="font-size:17px">المحطة ' + n +
      " — " + esc(meta.titleAr) + "</div>" +
      '<div class="word-meta"><span class="meta-tag">' + esc(meta.group) +
      '</span><span class="meta-tag">' + words.length + " كلمة من كتاب المستر</span>" +
      (st.passed ? '<span class="meta-tag">خلصت ✓ أفضل: ' + st.bestPercent + "٪</span>" : "") +
      (attempts.length ? '<span class="meta-tag">محاولات: ' + attempts.length +
        " · آخر: " + last.percent + "٪</span>" : "") +
      "</div>" +
      '<div class="station-tabs" role="group" aria-label="أقسام المحطة">' +
      [["words", "الكلمات"], ["flash", "فلاش كاردز"], ["train", "تدريب"],
       ["exam", "امتحان المحطة"]].map(function (t) {
        return '<button class="chip' + (stationUi.tab === t[0] ? " active" : "") +
          '" data-station-tab="' + t[0] + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div id="station-tab-body"></div>';
    $("#station-detail").innerHTML = html;
    $("#station-detail").querySelectorAll("[data-station-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        stationUi.tab = b.getAttribute("data-station-tab");
        renderStation();
      });
    });
    if (stationUi.tab === "words") renderStationWords(words);
    else if (stationUi.tab === "flash") renderStationFlash(words);
    else if (stationUi.tab === "train") renderStationTrain(words);
    else renderStationExamCard();
  }
  function renderStationWords(words) {
    var body = $("#station-tab-body");
    var q = Core.normalizeAr(stationUi.query);
    var shown = q ? words.filter(function (w) {
      return Core.normalizeAr(w.word).indexOf(q) !== -1 ||
             Core.normalizeAr(w.meaning).indexOf(q) !== -1;
    }) : words;
    body.innerHTML =
      '<div class="search-box"><input id="station-search" type="search" ' +
      'placeholder="ابحث في كلمات المحطة… بالإنجليزي أو العربي" value="' +
      esc(stationUi.query) + '" aria-label="بحث في كلمات المحطة"></div>' +
      '<p class="result-count">الظاهر: ' + shown.length + " من " + words.length +
      " كلمة · دوس السماعة عشان تسمع النطق البشري (بيتنزّل عند الطلب)</p>" +
      (shown.length ? shown.map(function (w) {
        return stationWordCard(w, stationUi.n);
      }).join("")
      : '<div class="empty-state"><div class="big">مفيش كلمات مطابقة</div>جرّب كلمة تانية.</div>');
    var input = $("#station-search");
    input.addEventListener("input", function () {
      stationUi.query = input.value;
      var pos = input.selectionStart;
      renderStationWords(words);
      var again = $("#station-search");
      again.focus();
      try { again.setSelectionRange(pos, pos); } catch (e) { /* تجاهل */ }
    });
    bindStationSpeak(body);
  }
  function renderStationFlash(words) {
    var body = $("#station-tab-body");
    if (!words.length) { body.innerHTML = ""; return; }
    var idx = ((stationUi.flashIdx % words.length) + words.length) % words.length;
    var w = words[idx];
    body.innerHTML =
      '<div class="quiz-meta"><span>فلاش كاردز المحطة ' + stationUi.n +
      "</span><span>بطاقة " + (idx + 1) + " من " + words.length + "</span></div>" +
      '<div class="quiz-progress"><div style="width:' +
      Math.round(idx / words.length * 100) + '%"></div></div>' +
      '<div class="flash-scene"><div class="flash-card' +
      (stationUi.flashFlipped ? " flipped" : "") +
      '" id="station-flash-card" role="button" tabindex="0" aria-label="بطاقة ' +
      esc(w.word) + '، دوس لقلبها">' +
      '<div class="flash-face front"><div class="flash-word">' + esc(w.word) +
      '</div><div class="flash-hint">افتكر معناها واسمع نطقها، وبعدين دوس لقلب البطاقة</div></div>' +
      '<div class="flash-face back"><div class="flash-word" style="font-size:30px">' +
      esc(w.word) + '</div><div class="flash-meaning">' + esc(w.meaning) + "</div>" +
      (w.extra ? '<div class="flash-hint"><span class="ltr">' + esc(w.extra) +
        "</span></div>" : "") + "</div></div></div>" +
      '<div class="flash-audio-row"><button class="icon-btn speak-btn" ' +
      'data-station-speak="' + esc(w.word) + '" aria-label="اسمع نطق ' +
      esc(w.word) + '">' + ICONS.speaker + "</button></div>" +
      '<div class="exam-nav"><button class="btn-ghost" id="station-flash-prev">السابقة</button>' +
      '<button class="btn-primary" id="station-flash-next">التالي</button></div>';
    bindStationSpeak(body);
    var card = $("#station-flash-card");
    function flip() {
      stationUi.flashFlipped = !stationUi.flashFlipped;
      card.classList.toggle("flipped", stationUi.flashFlipped);
    }
    card.addEventListener("click", flip);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
    });
    $("#station-flash-prev").addEventListener("click", function () {
      stationUi.flashIdx = idx - 1; stationUi.flashFlipped = false;
      renderStationFlash(words);
    });
    $("#station-flash-next").addEventListener("click", function () {
      stationUi.flashIdx = idx + 1; stationUi.flashFlipped = false;
      touchActivity(1);
      renderStationFlash(words);
    });
  }
  function renderStationTrain(words) {
    var body = $("#station-tab-body");
    if (!stationUi.train) {
      body.innerHTML = '<div class="card"><h2 class="card-title">تدريب سريع على المحطة</h2>' +
        "<p>10 أسئلة من كلمات المحطة بتصحيح فوري وشرح، من غير ما تتسجل محاولة امتحان. " +
        "أخطاؤك هتدخل بنك «أخطائي».</p>" +
        '<button class="btn-primary btn-gold" id="station-train-start">ابدأ التدريب</button></div>';
      $("#station-train-start").addEventListener("click", function () {
        stationUi.train = { questions: Core.buildStationExam(DATA, stationUi.n,
                              { count: 10 }),
                            idx: 0, picked: null, correct: 0 };
        renderStationTrain(words);
      });
      return;
    }
    var train = stationUi.train;
    if (train.idx >= train.questions.length) {
      body.innerHTML = '<div class="card score-hero"><div class="score-num" ' +
        'style="font-size:36px">' + train.correct + '<span class="of"> / ' +
        train.questions.length + '</span></div><p>خلّصت التدريب. ' +
        (train.correct >= train.questions.length * 0.7
          ? "مستواك جاهز لامتحان المحطة."
          : "راجع الكلمات تاني قبل الامتحان.") + "</p></div>" +
        '<button class="btn-primary btn-gold" id="station-train-again">تدريب تاني</button>' +
        '<button class="btn-primary" id="station-train-exam" style="margin-top:10px">روح لامتحان المحطة</button>';
      $("#station-train-again").addEventListener("click", function () {
        stationUi.train = null; renderStationTrain(words);
      });
      $("#station-train-exam").addEventListener("click", function () {
        stationUi.tab = "exam"; renderStation();
      });
      return;
    }
    var q = train.questions[train.idx];
    var opts = q.options.map(function (opt, oi) {
      var cls = "opt-btn" + (q.optionsEn ? " opt-en" : "");
      if (train.picked != null) {
        if (oi === q.answer) cls += " correct";
        else if (train.picked === oi) cls += " wrong";
      }
      return '<button class="' + cls + '" data-train-o="' + oi + '"' +
        (train.picked != null ? " disabled" : "") + ">" +
        (q.optionsEn ? '<span class="en">' + esc(opt) + "</span>" : esc(opt)) +
        "</button>";
    }).join("");
    var fb = "";
    if (train.picked != null) {
      var ok = train.picked === q.answer;
      fb = '<div class="feedback ' + (ok ? "ok" : "no") + '">' +
        (ok ? "إجابة صحيحة. " : "إجابة غير صحيحة. ") + esc(q.why) + "</div>" +
        '<button class="btn-primary btn-gold" id="station-train-next">' +
        (train.idx === train.questions.length - 1 ? "شوف النتيجة" : "السؤال اللي بعده") +
        "</button>";
    }
    body.innerHTML =
      '<div class="quiz-meta"><span>تدريب المحطة ' + stationUi.n +
      "</span><span>سؤال " + (train.idx + 1) + " من " + train.questions.length +
      "</span></div>" +
      '<div class="quiz-progress"><div style="width:' +
      Math.round(train.idx / train.questions.length * 100) + '%"></div></div>' +
      '<div class="card anim-in"><p class="quiz-q">' + esc(q.q) + "</p>" +
      opts + fb + "</div>";
    body.querySelectorAll("[data-train-o]").forEach(function (b) {
      b.addEventListener("click", function () {
        var oi = +b.getAttribute("data-train-o");
        train.picked = oi;
        if (oi === q.answer) {
          train.correct++;
          state.mistakes = Core.removeMistake(state.mistakes, q);
        } else {
          state.mistakes = Core.addMistake(state.mistakes, q, oi);
        }
        touchActivity(1);
        renderStationTrain(words);
      });
    });
    var next = $("#station-train-next");
    if (next) next.addEventListener("click", function () {
      train.idx++; train.picked = null; renderStationTrain(words);
    });
  }
  function renderStationExamCard() {
    var body = $("#station-tab-body");
    if (!body || stationUi.tab !== "exam") return;
    var n = stationUi.n, meta = stationMeta(n), st = stationStateOf(n);
    var words = Core.stationWords(DATA, n);
    var attempts = Core.stationAttemptsFor(state.stations, n);
    var exam = stationUi.teacherExam;
    var isTeacher = stationUi.teacherExamState === "teacher" && exam;
    var loading = stationUi.teacherExamState === "loading";
    var passPercent = isTeacher ? exam.passPercent
                                : Core.stationPassPercent(state.stations);
    var qCount = isTeacher
      ? (exam.mode === "manual" ? exam.questions.length : exam.questionCount)
      : Math.min(Core.STATION_EXAM_QUESTIONS, words.length);
    var minutes = isTeacher ? exam.durationMin : Core.STATION_EXAM_MINUTES;
    body.innerHTML =
      '<div class="card exam-card"><div class="card-head-row">' +
      '<h3 class="card-title" style="margin:0">' +
      esc(isTeacher ? exam.title : "امتحان المحطة " + n + " — " + meta.titleAr) +
      "</h3>" +
      (st.passed ? '<span class="status-tag status-done">ناجح ✓ ' + st.bestPercent + "٪</span>"
                 : '<span class="status-tag status-new">لسه ما نجحتش</span>') +
      "</div>" +
      '<div class="word-meta"><span class="meta-tag">' +
      (loading ? "بنشوف امتحان المستر…"
               : isTeacher ? "امتحان المستر الرسمي"
                           : "امتحان ذكي تلقائي من كلمات المحطة") +
      '</span><span class="meta-tag">' + qCount + " أسئلة</span>" +
      '<span class="meta-tag">المدة: ' + minutes + " دقيقة</span>" +
      '<span class="meta-tag">النجاح من ' + passPercent + "٪</span></div>" +
      "<p>" + (isTeacher
        ? "ده الامتحان اللي المستر نشره للمحطة دي، ونتيجتك هتوصله بتفاصيلها."
        : "المستر لسه ما نشرش امتحان للمحطة دي، فالتطبيق هيولّد امتحانًا ذكيًا " +
          "من كلمات عشوائية من المحطة (معنى الكلمة والعكس). نتيجتك هتوصل للمستر برضه.") +
      "</p>" +
      (attempts.length
        ? '<p class="due-line">محاولاتك: ' + attempts.length + " · آخر نتيجة: " +
          attempts[attempts.length - 1].score + " من " +
          attempts[attempts.length - 1].total + " (" +
          attempts[attempts.length - 1].percent + "٪) · " +
          esc(fmtDateTime(attempts[attempts.length - 1].at)) + "</p>"
        : '<p class="due-line">لسه ما امتحنتش على المحطة دي.</p>') +
      '<button class="btn-primary btn-gold" id="station-exam-start"' +
      (loading ? " disabled" : "") + ">" +
      (attempts.length ? "إعادة المحاولة" : "ابدأ امتحان المحطة") + "</button>" +
      (st.passed && n < 100
        ? '<button class="btn-primary" id="station-next-open" style="margin-top:10px">' +
          "روح للمحطة اللي بعدها (" + (n + 1) + ")</button>" : "") +
      "</div>" +
      (attempts.length
        ? '<h2 class="section-title">محاولاتي في المحطة</h2><div class="card">' +
          attempts.slice().reverse().map(function (a) {
            return '<div class="history-row"><span>' +
              (a.examType === "teacher" ? "امتحان المستر" : "امتحان ذكي") +
              " · محاولة " + a.attemptNo + "</span><span><strong>" + a.score +
              " من " + a.total + " (" + a.percent + "٪)</strong> " +
              (a.passed ? "ناجح ✓" : "راسب") + " · " +
              esc(fmtDateTime(a.at)) + "</span></div>";
          }).join("") + "</div>"
        : "");
    var start = $("#station-exam-start");
    if (start) start.addEventListener("click", startStationExam);
    var nextBtn = $("#station-next-open");
    if (nextBtn) nextBtn.addEventListener("click", function () {
      var nextState = stationStateOf(n + 1);
      if (nextState && nextState.imported && nextState.accessible) {
        location.hash = "station/" + (n + 1);
      } else {
        nav("stations");
        toast("المحطة اللي بعدها كلماتها لسه بتتجهز وهتنزل قريبًا.");
      }
    });
  }
  var stationExamRun = null;
  function stopStationExamTimer() {
    if (stationExamRun && stationExamRun.timerId) {
      clearInterval(stationExamRun.timerId);
      stationExamRun.timerId = null;
    }
  }
  function startStationExam() {
    var n = stationUi.n, meta = stationMeta(n);
    var exam = stationUi.teacherExamState === "teacher" ? stationUi.teacherExam : null;
    var questions = exam ? Core.buildTeacherExamQuestions(DATA, exam)
                         : Core.buildStationExam(DATA, n, {});
    if (!questions.length) {
      toast("معرفناش نجهز أسئلة الامتحان. جرّب تاني.");
      return;
    }
    var now = Date.now();
    var minutes = exam ? exam.durationMin : Core.STATION_EXAM_MINUTES;
    stationExamRun = {
      n: n, title: exam ? exam.title : "امتحان المحطة " + n + " — " + meta.titleAr,
      examType: exam ? "teacher" : "smart", examId: exam ? exam.id : "",
      passPercent: exam ? exam.passPercent
                        : Core.stationPassPercent(state.stations),
      questions: questions, answers: [], idx: 0, startedAt: now,
      deadline: now + minutes * 60000, timerId: null,
      reviewing: false, submitted: false
    };
    show("station-exam");
    renderStationExamQuestion();
    stationExamRun.timerId = setInterval(tickStationExam, 500);
    tickStationExam();
  }
  function tickStationExam() {
    var run = stationExamRun;
    if (!run || run.submitted) return;
    var remain = Math.max(0, Math.round((run.deadline - Date.now()) / 1000));
    var label = $("#station-exam-timer");
    if (label) {
      label.textContent = "الوقت المتبقي: " + fmtClock(remain);
      label.classList.toggle("low", remain <= 60);
    }
    var fill = $("#station-exam-timer-fill");
    if (fill) {
      var total = Math.max(1, (run.deadline - run.startedAt) / 1000);
      fill.style.width = Math.max(0, Math.min(100, remain / total * 100)) + "%";
      fill.classList.toggle("low", remain <= 60);
    }
    if (remain <= 0) {
      toast("خلص وقت امتحان المحطة، هنسلّم إجاباتك زي ما هي.");
      finishStationExam(true);
    }
  }
  function stationPaletteHtml(run) {
    return '<div class="q-palette" role="group" aria-label="التنقل بين الأسئلة">' +
      run.questions.map(function (q, i) {
        return '<button class="q-dot' + (run.answers[i] != null ? " answered" : "") +
          (i === run.idx && !run.reviewing ? " current" : "") +
          '" data-sqdot="' + i + '" aria-label="سؤال ' + (i + 1) + '">' +
          (i + 1) + "</button>";
      }).join("") + "</div>";
  }
  function bindStationPalette(body) {
    body.querySelectorAll("[data-sqdot]").forEach(function (b) {
      b.addEventListener("click", function () {
        stationExamRun.idx = +b.getAttribute("data-sqdot");
        stationExamRun.reviewing = false;
        renderStationExamQuestion();
      });
    });
  }
  function renderStationExamQuestion() {
    var run = stationExamRun, body = $("#station-exam-body");
    if (!run || !body) return;
    if (run.reviewing) { renderStationExamReview(); return; }
    var q = run.questions[run.idx];
    var answered = run.answers.filter(function (a) { return a != null; }).length;
    body.innerHTML =
      '<div class="quiz-meta"><span>' + esc(run.title) + " (" +
      (run.examType === "teacher" ? "امتحان المستر" : "امتحان ذكي") +
      ')</span><span class="exam-timer" id="station-exam-timer">الوقت المتبقي: ' +
      fmtClock((run.deadline - Date.now()) / 1000) + "</span></div>" +
      '<div class="timer-track"><div class="timer-fill" id="station-exam-timer-fill" style="width:100%"></div></div>' +
      '<div class="quiz-meta"><span>سؤال ' + (run.idx + 1) + " من " +
      run.questions.length + "</span><span>اتجاوب: " + answered + " من " +
      run.questions.length + "</span></div>" +
      '<div class="card anim-in">' + questionHtml(q, run.answers[run.idx]) +
      stationPaletteHtml(run) +
      '<div class="exam-nav"><button class="btn-ghost" id="station-exam-prev"' +
      (run.idx === 0 ? " disabled" : "") + ">السابق</button>" +
      '<button class="btn-primary" id="station-exam-next">' +
      (run.idx === run.questions.length - 1 ? "مراجعة قبل التسليم" : "التالي") +
      "</button></div>" +
      '<button class="btn-primary btn-gold" id="station-exam-review" style="margin-top:10px">مراجعة وتسليم</button>' +
      '<button class="btn-ghost" id="station-exam-quit" style="width:100%;margin-top:10px">إنهاء الامتحان من غير تسليم</button></div>';
    body.querySelectorAll(".opt-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        run.answers[run.idx] = +b.getAttribute("data-o");
        renderStationExamQuestion();
      });
    });
    bindStationPalette(body);
    $("#station-exam-prev").addEventListener("click", function () {
      if (run.idx > 0) { run.idx--; renderStationExamQuestion(); }
    });
    $("#station-exam-next").addEventListener("click", function () {
      if (run.idx < run.questions.length - 1) {
        run.idx++; renderStationExamQuestion();
      } else { run.reviewing = true; renderStationExamQuestion(); }
    });
    $("#station-exam-review").addEventListener("click", function () {
      run.reviewing = true; renderStationExamQuestion();
    });
    $("#station-exam-quit").addEventListener("click", function () {
      stopStationExamTimer();
      var n = run.n;
      stationExamRun = null;
      stationUi.tab = "exam";
      location.hash = "station/" + n;
      if (currentView === "station-exam") { show("station"); renderStation(); }
      toast("خرجت من امتحان المحطة من غير تسليم، ومفيش نتيجة اتسجلت.");
    });
    tickStationExam();
  }
  function renderStationExamReview() {
    var run = stationExamRun, body = $("#station-exam-body");
    var unanswered = [];
    run.questions.forEach(function (q, i) {
      if (run.answers[i] == null) unanswered.push(i + 1);
    });
    body.innerHTML =
      '<div class="quiz-meta"><span>مراجعة قبل التسليم</span>' +
      '<span class="exam-timer" id="station-exam-timer">الوقت المتبقي: ' +
      fmtClock((run.deadline - Date.now()) / 1000) + "</span></div>" +
      '<div class="timer-track"><div class="timer-fill" id="station-exam-timer-fill" style="width:100%"></div></div>' +
      '<div class="card anim-in"><h2 class="card-title">' + esc(run.title) + "</h2>" +
      "<p>جاوبت " + (run.questions.length - unanswered.length) + " من " +
      run.questions.length + " سؤال." +
      (unanswered.length
        ? " لسه من غير إجابة: سؤال " + unanswered.join("، سؤال ") +
          ". دوس على رقمه عشان ترجع له، أو سلّم زي ما هو."
        : " كل الأسئلة متجاوبة، جاهز للتسليم.") + "</p>" +
      stationPaletteHtml(run) +
      '<button class="btn-primary btn-gold" id="station-exam-submit">تسليم امتحان المحطة</button>' +
      '<button class="btn-ghost" id="station-exam-back-q" style="width:100%;margin-top:10px">رجوع للأسئلة</button></div>';
    bindStationPalette(body);
    $("#station-exam-submit").addEventListener("click", function () {
      finishStationExam(false);
    });
    $("#station-exam-back-q").addEventListener("click", function () {
      run.reviewing = false; renderStationExamQuestion();
    });
    tickStationExam();
  }
  function finishStationExam(timedOut) {
    var run = stationExamRun;
    if (!run || run.submitted) return;
    run.submitted = true;
    stopStationExamTimer();
    var res = Core.scoreExam(run.questions, run.answers);
    var wrongWords = [];
    run.questions.forEach(function (q, i) {
      if (run.answers[i] === q.answer) {
        state.mistakes = Core.removeMistake(state.mistakes, q);
      } else {
        state.mistakes = Core.addMistake(state.mistakes, q, run.answers[i]);
        if (q.word) wrongWords.push(q.word);
      }
    });
    var percent = Core.percentOf(res.correct, res.total);
    var passed = percent >= run.passPercent;
    state.stations = Core.recordStationAttempt(state.stations, {
      station: run.n, title: run.title, score: res.correct,
      total: res.total, passPercent: run.passPercent,
      examType: run.examType, examId: run.examId, at: Date.now(),
      durationSec: Math.round((Date.now() - run.startedAt) / 1000),
      wrongWords: wrongWords
    });
    touchActivity(res.total);
    renderStudentCards();
    syncProfileToCloud();
    var attempts = Core.stationAttemptsFor(state.stations, run.n);
    var nextState = run.n < 100 ? stationStateOf(run.n + 1) : null;
    var nextOpen = passed && nextState && nextState.imported && nextState.accessible;
    $("#station-exam-body").innerHTML =
      '<div class="card score-hero anim-in" id="station-score-hero">' +
      '<div class="score-num"><span id="station-score-num">0</span>' +
      '<span class="of"> / ' + res.total + "</span></div>" +
      '<div class="score-percent">' + percent + "٪ — " +
      (passed ? "ناجح ✓" : "لسه ما نجحتش") + "</div><p>" +
      (passed
        ? (nextOpen
            ? "أحسنت! فتحت لك المحطة " + (run.n + 1) + "."
            : "أحسنت! خلّصت المحطة دي، والمحطة اللي بعدها كلماتها بتنزل قريبًا.")
        : "النجاح من " + run.passPercent + "٪. راجع أخطاءك تحت وذاكر كلمات المحطة وجرّب تاني.") +
      "</p>" +
      '<p class="exam-stats">' + (timedOut ? "اتسلّم لما الوقت خلص. " : "") +
      (run.examType === "teacher" ? "امتحان المستر الرسمي" : "امتحان ذكي تلقائي") +
      " · محاولة " + attempts.length + " · نتيجتك اتحفظت عندك" +
      (state.profile && state.profile.provider === "google"
        ? " واتبعتت للمستر في ملفك" : "") + ".</p></div>" +
      reviewAnswersHtml(run.questions, run.answers) +
      (nextOpen
        ? '<button class="btn-primary btn-gold" id="station-result-next">روح للمحطة ' +
          (run.n + 1) + "</button>"
        : '<button class="btn-primary btn-gold" id="station-result-retry">' +
          (passed ? "إعادة المحاولة لتحسين درجتك" : "ذاكر وجرّب تاني") + "</button>") +
      '<button class="btn-ghost" id="station-result-map" style="width:100%;margin-top:10px">رجوع لخريطة المحطات</button>';
    countUp($("#station-score-num"), res.correct);
    if (passed) celebrate($("#station-score-hero"));
    window.scrollTo(0, 0);
    var n = run.n;
    stationExamRun = null;
    var nextBtn = $("#station-result-next");
    if (nextBtn) nextBtn.addEventListener("click", function () {
      location.hash = "station/" + (n + 1);
    });
    var retryBtn = $("#station-result-retry");
    if (retryBtn) retryBtn.addEventListener("click", function () {
      stationUi.tab = passed ? "exam" : "words";
      location.hash = "station/" + n;
      show("station"); renderStation();
    });
    $("#station-result-map").addEventListener("click", function () {
      nav("stations");
    });
  }


  // ---- حسابي ----
  function renderAccount() {
    renderStudentCards();
    applyTheme();
    var prof = state.profile;
    $("#account-sub").textContent = !prof
      ? "لسه ما سجّلتش بياناتك."
      : prof.provider === "google"
        ? "مسجل بحساب Google، وملفك بيتحفظ على المنصة."
        : "تسجيل تجريبي على الجهاز — بياناتك على موبايلك بس. سجّل بحساب Google عشان ملفك يتحفظ على المنصة.";
    $("#account-google-link").hidden = !(prof && prof.provider !== "google" && googleConfigured());
    $("#account-email").value = prof ? prof.email : "";
    $("#account-email").readOnly = !!(prof && prof.provider === "google");
    $("#account-name").value = prof ? prof.fullName : (state.name || "");
    fillGovernorateOptions($("#account-governorate"), prof ? prof.governorate : "");
    $("#account-city").value = prof ? (prof.city || "") : "";
    var codeEl = $("#account-student-code");
    var codeNote = $("#account-code-note");
    var copyBtn = $("#account-code-copy");
    if (prof && prof.studentCode) {
      codeEl.textContent = prof.studentCode;
      codeNote.textContent = "الكود ده فريد ومفيش طالب تاني معاه نفس الكود، والمستر يقدر يوصلك بيه في الداشبورد.";
      copyBtn.hidden = false;
    } else if (prof && prof.provider === "google") {
      codeEl.textContent = "جاري إصدار كودك…";
      codeNote.textContent = "كودك الفريد بيتحجز لك على المنصة، وهيظهر هنا أول ما المزامنة تخلص. اتأكد إن النت شغال.";
      copyBtn.hidden = true;
    } else {
      codeEl.textContent = "—";
      codeNote.textContent = "كود الطالب الفريد بيتصدر مع تسجيل Google الحقيقي، عشان يتحجز لك على المنصة ومحدش ياخد نفس الكود.";
      copyBtn.hidden = true;
    }
    var sel = $("#account-grade");
    sel.innerHTML = '<option value="">اختر مرحلتك…</option>' + DATA.grades.map(function (g) {
      return '<option value="' + g.id + '"' + (state.grade === g.id ? " selected" : "") + ">" + esc(g.label) + "</option>";
    }).join("");
    renderProgress($("#account-progress"));
    renderReviewSummary("account");
    $("#audio-attribution").innerHTML = DATA.words.map(function (w) {
      return '<div class="attribution-row"><span class="en">' + esc(w.word) + "</span>" +
        '<span class="by">' + esc(w.audioBy || "") + " · " + esc(w.audioLicense || "") + "</span></div>";
    }).join("");
    var v = "0.5";
    if (window.KonozAndroid && typeof window.KonozAndroid.getVersionName === "function") {
      try { v = window.KonozAndroid.getVersionName() || v; } catch (e) { /* الافتراضي */ }
    }
    $("#app-version").textContent = v;
  }

  // ---- ربط ثابت ----
  $all("[data-icon]").forEach(function (el) {
    el.innerHTML = ICONS[el.getAttribute("data-icon")] || "";
  });
  $all("[data-nav]").forEach(function (b) {
    b.addEventListener("click", function () { nav(b.getAttribute("data-nav")); });
  });
  $("#lesson-back").addEventListener("click", function () { nav("grammar"); });
  var stationsBack = $("#station-back");
  if (stationsBack) stationsBack.addEventListener("click", function () { nav("stations"); });
  var dictStations = $("#dict-stations");
  if (dictStations) dictStations.addEventListener("click", function () { nav("stations"); });
  $("#flash-back").addEventListener("click", function () { nav("home"); });
  $("#mistakes-back").addEventListener("click", function () { nav("exams"); });
  $("#home-flash").addEventListener("click", function () { nav("flashcards"); });
  $("#home-mistakes").addEventListener("click", function () { nav("mistakes"); });
  $("#dict-flash").addEventListener("click", function () { nav("flashcards"); });
  $("#exam-mistakes-open").addEventListener("click", function () { nav("mistakes"); });
  $("#account-flash").addEventListener("click", function () { nav("flashcards"); });
  $("#account-mistakes").addEventListener("click", function () { nav("mistakes"); });
  bindAudio();
  $("#dict-search").addEventListener("input", renderDictionary);
  $("#dict-fav-only").addEventListener("change", renderDictionary);
  $("#exam-start").addEventListener("click", startExam);
  $("#account-save").addEventListener("click", function () {
    var old = state.profile || {};
    var v = Core.validateRegistration({
      fullName: $("#account-name").value,
      email: $("#account-email").value,
      grade: $("#account-grade").value,
      photo: old.photo || "", provider: old.provider || "local",
      uid: old.uid || "", registeredAt: old.registeredAt || Date.now(),
      lastLoginAt: old.lastLoginAt || Date.now(),
      governorate: $("#account-governorate").value,
      city: $("#account-city").value,
      studentCode: old.studentCode || "", blocked: old.blocked === true
    });
    var err = $("#account-error");
    if (!v.ok) {
      err.textContent = v.error; err.hidden = false;
      $("#account-save-note").hidden = true;
      return;
    }
    err.hidden = true;
    state.profile = v.profile;
    state.name = v.profile.fullName;
    state.grade = v.profile.grade;
    dictFilter.grade = state.grade; dictFilter.unit = "all";
    grammarFilter.grade = state.grade;
    saveState();
    renderStudentCards();
    syncProfileToCloud();
    $("#account-save-note").hidden = false;
    toast("اتحفظت بياناتك. مرحلتك: " + gradeLabel(state.grade) + ".");
  });
  $("#account-logout").addEventListener("click", logoutStudent);
  $("#account-code-copy").addEventListener("click", function () {
    var code = state.profile && state.profile.studentCode;
    if (!code) return;
    function done() { toast("اتنسخ كودك: " + code); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done).catch(function () {
        toast("كودك هو: " + code);
      });
    } else {
      var ta = document.createElement("textarea");
      ta.value = code; document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { toast("كودك هو: " + code); }
      document.body.removeChild(ta);
    }
  });
  $("#blocked-recheck").addEventListener("click", function () {
    toast("جاري فحص حالة حسابك…");
    syncProfileToCloud();
  });
  // طالب مسجل محليًا من قبل: ينقل تسجيله لجوجل من غير ما تقدمه يضيع.
  $("#account-google-link").addEventListener("click", function () {
    var old = state.profile;
    showRegisterGate(old ? { email: old.email, fullName: old.fullName, grade: old.grade } : {});
    toast("سجّل بحساب Google، وتقدمك ومفضلتك هيفضلوا زي ما هما.");
  });

  // ---- v0.3: ربط السايدبار والثيم والتسجيل ----
  $("#menu-btn").addEventListener("click", openSidebar);
  $("#sidebar-close").addEventListener("click", closeSidebar);
  $("#sidebar-backdrop").addEventListener("click", closeSidebar);
  $all(".sidebar-link[data-side-nav]").forEach(function (b) {
    b.addEventListener("click", function () {
      closeSidebar();
      nav(b.getAttribute("data-side-nav"));
    });
  });
  $("#sidebar-update").addEventListener("click", function () {
    closeSidebar();
    checkForUpdate(true);
  });
  $("#sidebar-about").addEventListener("click", function () {
    closeSidebar();
    nav("account");
    setTimeout(function () {
      var el = $("#audio-attribution");
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  });
  $all(".theme-btn").forEach(function (b) {
    b.addEventListener("click", function () { setTheme(b.getAttribute("data-theme")); });
  });
  $("#register-google").addEventListener("click", startGoogleSignIn);
  $("#register-submit").addEventListener("click", submitRegistration);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sidebarOpen) closeSidebar();
  });
  $("#reset-progress").addEventListener("click", function () {
    $("#modal-backdrop").hidden = false;
  });
  $("#modal-cancel").addEventListener("click", function () {
    $("#modal-backdrop").hidden = true;
  });
  $("#modal-backdrop").addEventListener("click", function (e) {
    if (e.target === this) this.hidden = true;
  });
  $("#modal-confirm").addEventListener("click", function () {
    state = Core.resetProgress(state);
    saveState();
    $("#modal-backdrop").hidden = true;
    renderAccount();
    toast("اتصفّر تقدمك. بداية جديدة موفقة!");
  });

  // ---- التحديث داخل التطبيق (أندرويد عبر الجسر، آيفون PWA عبر Service Worker) ----
  var CURRENT_VERSION_CODE = 6;
  var updateInfo = null;      // {version, versionCode, notes, sha256}
  var updateState = "none";   // none | available | downloading | ready | pwa
  function seenUpdateVc() {
    try { return parseInt(localStorage.getItem("konoz_update_seen_vc") || "0", 10) || 0; }
    catch (e) { return 0; }
  }
  function markUpdateSeen(vc) {
    try { localStorage.setItem("konoz_update_seen_vc", String(vc)); } catch (e) { /* تجاهل */ }
  }
  function currentVersionCode() {
    if (window.KonozAndroid && typeof window.KonozAndroid.getVersionCode === "function") {
      try { return window.KonozAndroid.getVersionCode() || CURRENT_VERSION_CODE; }
      catch (e) { /* الافتراضي */ }
    }
    return CURRENT_VERSION_CODE;
  }
  function showUpdateBanner(state, info, progress, statusText, focusBanner) {
    updateState = state;
    if (info) updateInfo = info;
    var banner = $("#update-banner");
    banner.hidden = false;
    if (focusBanner && banner.scrollIntoView) {
      try { banner.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { /* تجاهل */ }
    }
    var v = updateInfo && updateInfo.version ? " " + updateInfo.version : "";
    $("#update-title").textContent =
      state === "ready" ? "التحديث جاهز للتثبيت" + v
      : state === "downloading" ? "جاري تنزيل التحديث" + v
      : state === "failed" ? "تنزيل التحديث وقف" + v
      : "فيه تحديث جديد" + v;
    var notes = (updateInfo && updateInfo.notes) || [];
    $("#update-notes").innerHTML = notes.length
      ? "<ul>" + notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>"
      : "";
    var wrap = $("#update-progress-wrap");
    wrap.hidden = state !== "downloading";
    if (state === "downloading") {
      $("#update-progress").style.width = Math.max(0, Math.min(100, progress || 0)) + "%";
    }
    $("#update-status").textContent = statusText || (
      state === "ready" ? "التنزيل خلص واتحققنا من الملف. دوس «تثبيت التحديث» وهيتثبت فوق نسختك من غير ما بياناتك تضيع."
      : state === "downloading" ? "التنزيل بيكمل في الخلفية حتى لو طلعت من التطبيق، وبيستكمل من مكانه لو النت قطع."
      : state === "pwa" ? "دوس «فعّل التحديث» وهنحدّث التطبيق ونعيد تحميله مرة واحدة، وتقدمك المحلي هيفضل زي ما هو."
      : "التحديث هيتنزّل جوه التطبيق ويتثبت فوق نسختك، وبياناتك وتقدمك هيفضلوا زي ما هما.");
    var action = $("#update-action");
    action.disabled = state === "downloading";
    action.textContent =
      state === "ready" ? "تثبيت التحديث"
      : state === "downloading" ? "جاري التنزيل… " + Math.round(progress || 0) + "%"
      : state === "failed" ? "حاول تنزيل التحديث تاني"
      : state === "pwa" ? "فعّل التحديث"
      : "نزّل التحديث";
    var browserBtn = $("#update-browser");
    if (browserBtn) {
      browserBtn.hidden = !(state === "failed" || state === "available");
    }
  }
  function hideUpdateBanner() { $("#update-banner").hidden = true; updateState = "none"; }

  window.onKonozUpdateCheck = function (json, manual) {
    var decision = Core.updateDecision(currentVersionCode(), json, seenUpdateVc(), !!manual);
    if (decision.action === "banner") {
      // ما نعلّمش «شوفته» بمجرد ظهور البانر: لو الطالب قفل التطبيق أو
      // البانر كان ورا بوابة التسجيل، الفحص الهادئ اللي بعده لازم يظهره
      // تاني. التعليم بيحصل بس لما يدوس «بعدين» بنفسه.
      showUpdateBanner("available", decision.update, 0, "", true);
      if (manual) toast("فيه تحديث جديد " + (decision.update.version || "") +
                        "، دوس «نزّل التحديث» فوق.");
    } else if (manual && decision.action === "none") {
      toast("نسختك هي أحدث نسخة، مفيش تحديث جديد.");
    } else if (manual && decision.action === "error") {
      toast("معرفناش نفحص التحديثات. اتأكد إن النت شغال وجرّب تاني.");
    }
    // silent / quiet error: من غير أي إزعاج
  };
  window.onKonozDownloadProgress = function (pct, state, message) {
    if (state === "ready") showUpdateBanner("ready", updateInfo, 100, message || "");
    else if (state === "downloading") showUpdateBanner("downloading", updateInfo, pct);
    else if (state === "failed") {
      showUpdateBanner("failed", updateInfo, 0,
        message || "التنزيل وقف. دوس «حاول تنزيل التحديث تاني»، أو نزّل من المتصفح.");
    }
  };
  window.onKonozUpdateError = function (message) {
    toast(message || "حصلت مشكلة في التحديث. جرّب تاني.");
  };
  window.onKonozPwaUpdateAvailable = function (version) {
    if (updateState === "pwa") return;
    showUpdateBanner("pwa", { version: version || "", versionCode: 0, notes: [] });
  };

  function checkForUpdate(manual) {
    // رد فوري على الفحص اليدوي، عشان الطالب يعرف إن دوسه وصلت حتى لو
    // الشبكة أخدت وقتها قبل النتيجة الصريحة.
    if (manual) toast("جاري فحص التحديثات…");
    if (window.KonozAndroid && typeof window.KonozAndroid.checkForUpdate === "function") {
      try { window.KonozAndroid.checkForUpdate(!!manual); return; }
      catch (e) { if (manual) toast("معرفناش نفحص التحديثات دلوقتي."); return; }
    }
    // آيفون PWA (أو متصفح): فحص update.json من نفس موقع النشر
    if (location.protocol !== "http:" && location.protocol !== "https:") {
      if (manual) toast("فحص التحديثات بيشتغل في نسخة الآيفون المنشورة أو تطبيق الأندرويد.");
      return;
    }
    // كسر كاش صريح: query متغير + no-store، عشان GitHub Pages ما يرجّعش
    // update.json قديم بعد نشر نسخة جديدة على نفس اللينك الثابت.
    fetch("../update.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (u) {
        var decision = Core.updateDecision(CURRENT_VERSION_CODE, u, seenUpdateVc(), !!manual);
        if (decision.action === "banner") {
          showUpdateBanner("pwa", decision.update, 0, "", true);
          if (manual) toast("فيه تحديث جديد " + (decision.update.version || "") +
                            "، دوس «فعّل التحديث» فوق.");
          if (typeof window.KonozPwaCheckForUpdate === "function") window.KonozPwaCheckForUpdate();
        } else if (manual) {
          toast(decision.action === "error"
            ? "معرفناش نفحص التحديثات. اتأكد إن النت شغال وجرّب تاني."
            : "نسختك هي أحدث نسخة، مفيش تحديث جديد.");
        }
      })
      .catch(function () {
        if (manual) toast("معرفناش نفحص التحديثات. اتأكد إن النت شغال وجرّب تاني.");
      });
  }

  $("#update-action").addEventListener("click", function () {
    if (updateState === "available" || updateState === "failed") {
      if (window.KonozAndroid && typeof window.KonozAndroid.downloadUpdate === "function") {
        showUpdateBanner("downloading", updateInfo, 0);
        window.KonozAndroid.downloadUpdate();
      }
    } else if (updateState === "ready") {
      if (window.KonozAndroid && typeof window.KonozAndroid.installUpdate === "function") {
        window.KonozAndroid.installUpdate();
      }
    } else if (updateState === "pwa") {
      if (typeof window.KonozPwaApplyUpdate === "function") window.KonozPwaApplyUpdate();
      else location.reload();
    }
  });
  var updateBrowserBtn = $("#update-browser");
  if (updateBrowserBtn) updateBrowserBtn.addEventListener("click", function () {
    // بديل صريح لو التنزيل الداخلي فشل: نفس اللينك الثابت في المتصفح،
    // والتثبيت فوق النسخة الحالية بيحافظ على البيانات.
    if (window.KonozAndroid && typeof window.KonozAndroid.openDownloadPage === "function") {
      try { window.KonozAndroid.openDownloadPage(); return; } catch (e) { /* البديل تحت */ }
    }
    window.open("https://kareemahmed22.github.io/konoz/konoz.apk", "_blank");
  });
  $("#update-dismiss").addEventListener("click", function () {
    if (updateInfo && updateInfo.versionCode) markUpdateSeen(updateInfo.versionCode);
    hideUpdateBanner();
  });
  $("#update-check").addEventListener("click", function () { checkForUpdate(true); });

  // عند الفتح: لو فيه تنزيل جاهز أو شغال من مرة فاتت اعرضه، وافحص بهدوء.
  (function initUpdates() {
    if (window.KonozAndroid && typeof window.KonozAndroid.getUpdateState === "function") {
      try {
        var saved = JSON.parse(window.KonozAndroid.getUpdateState() || "null");
        if (saved && (saved.state === "ready" || saved.state === "downloading" ||
                      saved.state === "failed")) {
          showUpdateBanner(saved.state,
            { version: saved.version || "", versionCode: saved.versionCode || 0, notes: saved.notes || [] },
            saved.progress || 0, saved.message || "");
        }
      } catch (e) { /* تجاهل */ }
    }
    try { checkForUpdate(false); } catch (e) { /* فحص التحديث لا يمنع الفتح */ }
  })();

  // الواجهة تظهر حتى لو أي مكوّن جانبي فشل قبلها.
  try { applyTheme(); } catch (e) { /* الثيم لا يمنع الفتح */ }
  try { renderStudentCards(); } catch (e) { /* تجاهل */ }
  if (state.profile && state.profile.blocked) showBlockedOverlay();
  if (state.profile) {
    // آخر دخول يتحدّث مع كل فتح (لملف الطالب والداشبورد).
    state.profile.lastLoginAt = Date.now();
    saveState();
    syncProfileToCloud();
  }
  try { route(); } catch (e) { show("home"); }
  if (state.profile) {
    // جدولة التذكير تفضل متزامنة مع اختيار الطالب، وتنبيه داخل التطبيق
    // لو معاد المذاكرة عدى ولسه ما ذاكرش (بديل الآيفون الصادق).
    try {
      if (isAndroidApp() && typeof window.KonozAndroid.setDailyReminder === "function") {
        window.KonozAndroid.setDailyReminder(state.reminder.enabled,
          state.reminder.hour, state.reminder.minute, false);
      }
    } catch (e) { /* التذكير لا يعطل الفتح */ }
    try { checkReminderOnOpen(); } catch (e) { /* تجاهل */ }
  }
  if (!state.profile) {
    // بوابة أول فتح (أو ترقية من نسخة قديمة): الاسم والمرحلة القدام
    // يتمليوا جاهزين، والتقدم والمفضلة والأخطاء زي ما هما.
    try { showRegisterGate({}); } catch (e) { hideRegisterGate(); }
    // لو رجعنا من تحويل تسجيل Google على الويب، كمّل من هناك.
    try { checkWebGoogleRedirect(); } catch (e) { /* تجاهل */ }
  }
})();
