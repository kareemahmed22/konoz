// KONOZ v2.3 — حماية امتحان (خروج 5 ثواني = تسليم قسري موثق) +
// امتحان مستر أوفلاين (ينزّل للكاش عند الفتح بنت، والنتيجة تتبعت
// لما النت يرجع) + إظهار مجدول/يدوي (المخفي ينزّل مشفرًا ويظهر
// في وقته حتى أوفلاين). فوق v2.2 شعار No Pain No Gain.
// تسجيل مبهر بملء الشاشة بخطوات إرشادية (صفحتين: (متابعة Google ثم الاسم الثلاثي بالعربي
// إجباري وباقي البيانات، والقدامى يستكملوا اسمهم مرة واحدة من غير ما
// بياناتهم تضيع، والمالك يتخطى الصفحتين)، جرس إشعارات طالب (امتحان/
// واجب/إعلان المستر لمرحلته)، سكشن امتحانات فاضي من العينة لامتحانات
// المستر المنشورة بس بدرجة وغلطات بشرحها وسجل محاولات، ورئيسية أبسط
// ببحث ومشاركة وجرس وبطاقة المحطة الحالية. فوق v1.3 بطاقة الطالب.
// نطق كلمات المحطات تسجيل بشري حر بيتنزّل عند الطلب، لا نطق جهاز.
(function () {
  "use strict";
  var DATA = KONOZ_DATA, Core = KonozCore;
  var CONFIG = (typeof KONOZ_CONFIG !== "undefined") ? KONOZ_CONFIG : {};
  var LS_KEY = "konoz_state_v1";
  // تعديلات كلمات المالك/المستر (wordEdits): كاش محلي يشتغل أوفلاين
  // بعد أول جلب، وبيتحدّث من Firestore عند الفتح/المزامنة.
  var WORD_EDITS_KEY = "konoz_word_edits_v1";
  function loadWordEditsCache() {
    try {
      var raw = JSON.parse(localStorage.getItem(WORD_EDITS_KEY) || "null");
      if (raw && Array.isArray(raw.edits)) {
        return { edits: Core.sanitizeWordEdits(raw.edits),
                 fetchedAt: +raw.fetchedAt || 0 };
      }
    } catch (e) { /* كاش تالف: نبدأ من غير تعديلات */ }
    return { edits: {}, fetchedAt: 0 };
  }
  var wordEditsCache = loadWordEditsCache();
  var wordEdits = wordEditsCache.edits;
  var wordEditsFetchedAt = wordEditsCache.fetchedAt;
  // كلمات قسم القاموس مولّدة من محطات الكتاب المستوردة + تعديلات
  // المالك (مصدر واحد في data.js، من غير تكرار بيانات)، وبتتبني
  // من جديد كل ما التعديلات تتحدّث.
  var DICT_WORDS = Core.dictionaryWords(DATA, wordEdits);
  var DICT_BY_ID = {};
  function rebuildDictionary() {
    DICT_WORDS = Core.dictionaryWords(DATA, wordEdits);
    DICT_BY_ID = {};
    DICT_WORDS.forEach(function (w) { DICT_BY_ID[w.id] = w; });
  }
  rebuildDictionary();
  // v2.6: كلمات القاموس الظاهرة = محطات مفتوحة/مخلّصة فقط.
  function accessibleDictWords() {
    return Core.accessibleDictionaryWords(DATA, effectiveStationProgress(), wordEdits);
  }
  function visibleFavoriteIds(words) {
    var ids = {};
    (words || accessibleDictWords()).forEach(function (w) { ids[w.id] = true; });
    return state.favorites.filter(function (id) { return !!ids[id]; });
  }
  var STAGE_LOCK_NOTE = "مرحلتك مقفولة بعد التسجيل، وتغييرها من المالك/المستر من الداشبورد بس.";

  // v2.0: أيقونات SVG موحدة duotone كحلي/دهبي (تعبئة خفيفة + خط واضح)
  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".30" stroke="none" d="M4 11.5 12 4l8 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20z"/><path d="M3 10.8 12 3l9 7.8"/><path d="M5.5 9.8V20a1.5 1.5 0 0 0 1.5 1.5h10A1.5 1.5 0 0 0 18.5 20V9.8"/><path fill="currentColor" stroke="none" d="M10 21.5v-5a2 2 0 0 1 4 0v5z"/></svg>',
    grammar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".30" stroke="none" d="M6 3h13a1 1 0 0 1 1 1v17H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1z"/><path d="M6 3h13a1 1 0 0 1 1 1v17H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1z"/><path d="M5 19a2 2 0 0 1 2-2h13"/><path fill="currentColor" stroke="none" d="M14.5 3h3.4v6.2l-1.7-1.4-1.7 1.4z"/><path d="M8.5 8h3.5M8.5 11.5h5"/></svg>',
    dictionary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".30" stroke="none" d="M12 6.5C10.5 4.8 8.2 4 5 4H3v14h2c3.2 0 5.5.8 7 2.5 1.5-1.7 3.8-2.5 7-2.5h2V4h-2c-3.2 0-5.5.8-7 2.5z"/><path d="M12 6.5C10.5 4.8 8.2 4 5 4H3v14h2c3.2 0 5.5.8 7 2.5 1.5-1.7 3.8-2.5 7-2.5h2V4h-2c-3.2 0-5.5.8-7 2.5z"/><path d="M12 6.5v14"/><path d="M6.5 8.5c1.5 0 2.7.3 3.7 1M17.5 8.5c-1.5 0-2.7.3-3.7 1"/></svg>',
    exams: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".30" stroke="none" d="M7 4h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2.5" width="6" height="3.6" rx="1.4" fill="currentColor" stroke="none"/><path d="m8.8 14.2 2.2 2.2 4.2-4.6" stroke-width="2.3"/><path d="M8.8 18.6h6.4"/></svg>',
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7.5" height="9.5" rx="1.8" fill="currentColor" opacity=".32" stroke="none"/><rect x="3" y="3" width="7.5" height="9.5" rx="1.8"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="1.8"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.8" fill="currentColor" opacity=".32" stroke="none"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.8"/><rect x="3" y="15.5" width="7.5" height="5.5" rx="1.8"/></svg>',
    account: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor" opacity=".32" stroke="none"/><circle cx="12" cy="8" r="4"/><path fill="currentColor" opacity=".32" stroke="none" d="M4 21.5c1.6-3.8 4.6-5.8 8-5.8s6.4 2 8 5.8z"/><path d="M4 21.5c1.6-3.8 4.6-5.8 8-5.8s6.4 2 8 5.8"/></svg>',
    stations: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 17.5 10 14M14 10l3.5-3.5" stroke-dasharray="1.5 2.6" stroke-width="2.2"/><circle cx="5" cy="19" r="2.7" fill="currentColor" opacity=".35" stroke="none"/><circle cx="5" cy="19" r="2.7"/><circle cx="12" cy="12" r="2.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.7"/><circle cx="19" cy="5" r="2.7" fill="currentColor" opacity=".35" stroke="none"/><circle cx="19" cy="5" r="2.7"/></svg>',
    flashcards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7.5" y="3" width="13" height="15" rx="2.2" fill="currentColor" opacity=".30" stroke="none"/><rect x="7.5" y="3" width="13" height="15" rx="2.2"/><rect x="3.5" y="6.5" width="13" height="15" rx="2.2" fill="currentColor" opacity=".14" stroke="none"/><rect x="3.5" y="6.5" width="13" height="15" rx="2.2"/><path d="M7 11h6M7 14.5h4"/></svg>',
    mistakes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" opacity=".22" stroke="none"/><circle cx="12" cy="12" r="9"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6" stroke-width="2.2"/></svg>',
    homework: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".30" stroke="none" d="M6 3h9l4 4v14H6z"/><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path fill="currentColor" stroke="none" d="m15.8 20.6-5.2-5.2 1.8-1.8 5.2 5.2-1.1 2.9z" opacity=".85"/><path d="M8.5 9.5h4M8.5 13h3"/></svg>',
    progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".35" stroke="none" d="M5.5 20v-6h3v6zM10.5 20V6h3v14zM15.5 20v-9h3v9z"/><path d="M4 20.5h17"/><path d="M5.5 20v-6h3v6M10.5 20V6h3v14M15.5 20v-9h3v9"/><path d="m5 11 5-4 4 2.5L19 5"/></svg>',
    update: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.8 3.2v5.6h-5.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/></svg>',
    about: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" opacity=".20" stroke="none"/><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r="1.3" fill="currentColor" stroke="none"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".4" stroke="none" d="M11 5 6.5 9H3.5v6h3L11 19z"/><path d="M11 5 6.5 9H3.5v6h3L11 19z"/><path d="M15 9a4.4 4.4 0 0 1 0 6"/><path d="M17.8 6.2a8.4 8.4 0 0 1 0 11.6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".28" stroke="none" d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/><path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/></svg>',
    theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="currentColor" opacity=".28" stroke="none"/><circle cx="12" cy="12" r="8"/><path fill="currentColor" stroke="none" d="M12 4a8 8 0 0 1 0 16z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" opacity=".28" stroke="none" d="M18 8a6 6 0 1 0-12 0c0 6-2.6 7.6-2.6 7.6h17.2S18 14 18 8z"/><path d="M18 8a6 6 0 1 0-12 0c0 6-2.6 7.6-2.6 7.6h17.2S18 14 18 8z"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/><circle cx="12" cy="4.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" fill="currentColor" opacity=".32" stroke="none"/><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3" fill="currentColor" stroke="none"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3" fill="currentColor" opacity=".32" stroke="none"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8l1.1 2.6 2.8-.7 1 2.7 2.8.7-.7 2.8 2 2.1-2 2.1.7 2.8-2.8.7-1 2.7-2.8-.7L12 21.2l-1.1-2.6-2.8.7-1-2.7-2.8-.7.7-2.8-2-2.1 2-2.1-.7-2.8 2.8-.7 1-2.7 2.8.7z"/><circle cx="12" cy="12" r="3.2"/></svg>',
    practice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" opacity=".18" stroke="none"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="m12 12 6.5-6.5M15.5 5.5h3v3"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/></svg>'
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
  // v0.6: حالة الطالب في LS_KEY، وحالة معاينة المالك في مفتاح منفصل
  // تمامًا (konoz_owner_v1) عشان تقدم المعاينة ما يتلخبطش مع أي طالب
  // على نفس الجهاز، والمالك ما ينشئش ملف طالب ولا كود.
  var OWNER_KEY = "konoz_owner_v1";
  function isOwnerMode() {
    return !!(state && state.owner && Core.isOwnerAccount(CONFIG, state.owner));
  }
  function loadOwnerRecord() {
    try {
      var raw = JSON.parse(localStorage.getItem(OWNER_KEY) || "null");
      if (!raw || typeof raw !== "object") return null;
      return { owner: Core.sanitizeOwner(raw.owner),
               preview: Core.sanitizeState(raw.preview) };
    } catch (e) { return null; }
  }
  function loadStudentState() {
    try { return Core.sanitizeState(JSON.parse(localStorage.getItem(LS_KEY) || "null")); }
    catch (e) { return Core.defaultState(); }
  }
  function loadState() {
    var record = loadOwnerRecord();
    if (record && record.owner && Core.isOwnerAccount(CONFIG, record.owner)) {
      var preview = record.preview;
      preview.owner = record.owner;
      preview.profile = null;
      preview.name = record.owner.displayName || "";
      if (!preview.grade) preview.grade = "g2";
      return preview;
    }
    var student = loadStudentState();
    // ترقية: حساب مالك كان مسجل كطالب في نسخة فاتت يدخل وضع مالك فورًا،
    // وملف الطالب القديم على المنصة يفضل زي ما هو لحد قرار حذفه من
    // الداشبورد. تقدمه المحلي القديم يبقى بداية معاينته المنفصلة.
    if (student.profile && student.profile.provider === "google" &&
        Core.isAdminEmail(CONFIG, student.profile.email)) {
      var owner = Core.sanitizeOwner({
        email: student.profile.email, uid: student.profile.uid,
        displayName: student.profile.fullName, photo: student.profile.photo,
        lastLoginAt: Date.now() });
      if (owner) {
        student.owner = owner;
        student.profile = null;
        student.name = owner.displayName || "";
        if (!student.grade) student.grade = "g2";
        try {
          var snapshot = JSON.parse(JSON.stringify(student));
          snapshot.owner = null; snapshot.profile = null;
          localStorage.setItem(OWNER_KEY, JSON.stringify(
            { owner: owner, preview: snapshot }));
          // شيل ملف الطالب من حالة الجهاز عشان ما يرجعش كطالب بعد الخروج،
          // وتقدم الجهاز يبدأ نضيف لأي طالب يسجل بعده.
          var clean = Core.defaultState();
          clean.theme = student.theme;
          localStorage.setItem(LS_KEY, JSON.stringify(clean));
        } catch (e) { /* التخزين غير متاح: وضع المالك يفضل في الجلسة */ }
        return student;
      }
    }
    student.owner = null;
    return student;
  }
  var state = loadState();
  function saveState() {
    try {
      if (isOwnerMode()) {
        var snapshot = JSON.parse(JSON.stringify(state));
        var owner = snapshot.owner;
        snapshot.owner = null; snapshot.profile = null;
        localStorage.setItem(OWNER_KEY, JSON.stringify(
          { owner: owner, preview: snapshot }));
      } else {
        var student = JSON.parse(JSON.stringify(state));
        student.owner = null;
        localStorage.setItem(LS_KEY, JSON.stringify(student));
      }
    } catch (e) { /* تخزين غير متاح */ }
  }
  // حفظ معاينة المالك من غير جلسة مالك (بعد تسجيل الخروج).
  function saveOwnerPreviewOnly() {
    try {
      var snapshot = JSON.parse(JSON.stringify(state));
      snapshot.owner = null; snapshot.profile = null;
      localStorage.setItem(OWNER_KEY, JSON.stringify(
        { owner: null, preview: snapshot }));
    } catch (e) { /* تجاهل */ }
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

  // ---- بطاقة الطالب / بطاقة مالك كنوز (السايدبار + حسابي) ----
  function ownerFirstName() {
    var name = (state.owner && state.owner.displayName) || "";
    return name.split(" ")[0] || "مالك كنوز";
  }
  function ownerCardHtml() {
    var o = state.owner;
    var initial = esc((o.displayName || "م").charAt(0));
    var avatar = o.photo
      ? '<span class="student-avatar owner-avatar"><img src="' + esc(o.photo) + '" alt=""></span>'
      : '<span class="student-avatar owner-avatar" aria-hidden="true">' + initial + "</span>";
    return avatar + '<span class="student-main"><span class="student-name">أهلًا بيك يا مالك كنوز' +
      (o.displayName ? "، " + esc(o.displayName) : "") + "</span>" +
      '<span class="student-email ltr">' + esc(o.email) + "</span>" +
      '<span class="student-chips"><span class="provider-tag owner-tag">مالك كنوز · الداشبورد مفتوح لك</span></span>' +
      "</span>" + '<span class="student-chev" aria-hidden="true">‹</span>';
  }
  function studentCardHtml() {
    if (isOwnerMode()) return ownerCardHtml();
    var p = state.profile;
    if (!p) {
      return '<span class="student-avatar" aria-hidden="true">؟</span>' +
        '<span class="student-main"><span class="student-name">لسه ما سجّلتش</span>' +
        '<span class="student-meta">سجّل اسمك ثلاثيًا ومرحلتك عشان تجربتك تتظبط عليك.</span></span>' +
        '<span class="student-chev" aria-hidden="true">‹</span>';
    }
    var initial = esc(p.fullName.split(" ")[0].charAt(0) || "ط");
    var avatar = p.photo
      ? '<span class="student-avatar"><img src="' + esc(p.photo) + '" alt=""></span>'
      : '<span class="student-avatar" aria-hidden="true">' + initial + "</span>";
    var place = [p.governorate, p.city].filter(Boolean).join(" · ");
    return avatar + '<span class="student-main"><span class="student-name">' +
      esc(p.fullName) + "</span>" +
      '<span class="student-meta">' + esc(gradeLabel(p.grade)) +
      (place ? " · " + esc(place) : "") + "</span>" +
      (p.email ? '<span class="student-email ltr">' + esc(p.email) + "</span>" : "") +
      '<span class="student-chips"><span class="provider-tag">' +
      (p.provider === "google" ? "مسجل بحساب Google" : "تسجيل تجريبي على الجهاز") +
      "</span>" +
      (p.studentCode
        ? '<span class="sidebar-code" dir="ltr">' + esc(p.studentCode) + "</span>"
        : "") + "</span>" +
      '<span class="stage-lock-note">' + STAGE_LOCK_NOTE + "</span>" +
      "</span>" + '<span class="student-chev" aria-hidden="true">‹</span>';
  }
  function renderOwnerChrome() {
    var owner = isOwnerMode();
    var link = $("#sidebar-owner"); if (link) link.hidden = !owner;
    var bar = $("#owner-preview-bar"); if (bar) bar.hidden = !owner;
    if (owner && typeof renderOwnerNotifBadge === "function") {
      renderOwnerNotifBadge();
    }
    document.body.classList.toggle("owner-mode", owner);
  }
  function setSideCount(id, text) {
    var el = $(id);
    if (!el) return;
    el.hidden = !text;
    if (text) el.textContent = text;
  }
  function renderStudentCards() {
    renderOwnerChrome();
    var side = $("#sidebar-student"); if (side) side.innerHTML = studentCardHtml();
    var acc = $("#account-student"); if (acc) acc.innerHTML = studentCardHtml();
    var badge = $("#sidebar-mistakes-count");
    if (badge) { badge.hidden = !state.mistakes.length; badge.textContent = state.mistakes.length; }
    var pending = Core.homeworkSummary(DATA, state.grade, state.homework).pending;
    var hwBadge = $("#sidebar-homework-count");
    if (hwBadge) { hwBadge.hidden = !pending; hwBadge.textContent = pending; }
    var hwHome = $("#home-homework-badge");
    if (hwHome) { hwHome.hidden = !pending; hwHome.textContent = pending; }
    // عدّادات السايدبار جنب كل عنصر (v1.6)
    try {
      var sum = Core.stationSummary(DATA, effectiveStationProgress());
      setSideCount("#side-count-stations", sum.doneCount + "/100");
      setSideCount("#home-stations-count", sum.doneCount + "/100");
      var gsum = Core.grammarSummary(DATA, state);
      var lessonsDone = gsum.doneCount;
      setSideCount("#side-count-grammar", lessonsDone + "/" + gsum.total);
      setSideCount("#side-count-dictionary",
        visibleFavoriteIds().length ? "★ " + visibleFavoriteIds().length : "");
      var fs = Core.flashStats(accessibleDictWords(), "all", state.flashcards);
      setSideCount("#side-count-flash", fs.known ? fs.known + " أعرفها" : "");
      var streak = Core.streakDays(state.activityDays, new Date());
      setSideCount("#side-count-progress", streak ? streak + (streak === 1 ? " يوم" : " أيام") : "");
      var examUnread = 0;
      // من غير ensureHomeworkAssignedAll: العدّاد ما يعيّنش واجبات ولا يحفظ حالة
      // (تصفير التقدم لازم يفضل مصفّر لحد ما الطالب يفتح الواجبات فعلًا).
      if (!isOwnerMode() && state.profile &&
          typeof announcements !== "undefined") {
        Core.buildStudentNotifications({
          announcements: announcements, grade: state.profile.grade,
          homeworkDefs: DATA.homework || [], homeworkState: state.homework,
          readIds: state.notifReadIds }).forEach(function (n) {
          if (n.kind !== "exam" || n.read) return;
          var done = ((state.stations && state.stations.attempts) || []).some(function (a) {
            return a.examType === "teacher" && +a.station === +n.station &&
              (+a.at || 0) >= (+n.at || 0);
          });
          if (!done) examUnread++;
        });
      }
      var exBadge = $("#side-count-exams");
      if (exBadge) { exBadge.hidden = !examUnread; exBadge.textContent = examUnread; }
      var exHome = $("#home-exams-badge");
      if (exHome) { exHome.hidden = !examUnread; exHome.textContent = examUnread; }
      // v2.7: البار اللي تحت من غير أرقام تقدم صغيرة ملخبطة؛
      // البادج الوحيد تنبيه امتحان منتظر فعلًا وبيتحدث بعد التسليم.
      setSideCount("#home-grammar-count",
        lessonsDone + "/" + gsum.total);
      var navEx = $("#nav-badge-exams");
      if (navEx) { navEx.hidden = !examUnread; navEx.textContent = examUnread; }
    } catch (e) { /* العدّادات تحسين شكلي، ما توقّفش البطاقة */ }
  }

  function fillGovernorateOptions(select, current) {
    if (!select) return;
    select.innerHTML = '<option value="">اختر المحافظة…</option>' +
      Core.GOVERNORATES.map(function (g) {
        return '<option value="' + esc(g) + '"' +
          (current === g ? " selected" : "") + ">" + esc(g) + "</option>";
      }).join("");
  }
  function showBlockedOverlay() {
    if (isOwnerMode()) return;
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

  // ---- السايدبار: فتح/قفل + سحب بالإصبع (v2.0) ----
  // السايدبار على اليمين: الفتح بالسحب من حافة الشاشة اليمين لليسار،
  // والقفل بسحب القائمة/الخلفية لليمين. بيتبع صوبعك، والتعتيم متناسب،
  // والإفلات بيحسم بالسرعة أو عدّى النص. السحب العمودي ما بيتعطّلش:
  // ما بنمسكش الحركة إلا لو أفقية بوضوح (touch-action: pan-y في CSS).
  var sidebarOpen = false;
  var sidebarProgress = 0; // 0 مقفول .. 1 مفتوح
  var sidebarDrag = null;
  var sidebarSuppressClickUntil = 0;
  function markSidebarActive() {
    $all(".sidebar-link[data-side-nav]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-side-nav") === currentView);
    });
  }
  function renderSidebarProgress(p) {
    sidebarProgress = Math.max(0, Math.min(1, p));
    var sb = $("#sidebar"), bd = $("#sidebar-backdrop");
    sb.style.transform = "translateX(" + ((1 - sidebarProgress) * 106) + "%)";
    sb.style.visibility = sidebarProgress > 0 ? "visible" : "hidden";
    bd.hidden = sidebarProgress <= 0;
    bd.style.opacity = String(sidebarProgress);
  }
  function settleSidebar(open) {
    var sb = $("#sidebar"), bd = $("#sidebar-backdrop");
    var wasVisible = sidebarProgress > 0 || sb.classList.contains("open");
    sidebarOpen = open;
    sidebarProgress = open ? 1 : 0;
    sb.classList.remove("dragging"); bd.classList.remove("dragging");
    if (open) { renderStudentCards(); markSidebarActive(); bd.hidden = false; }
    function apply() {
      sb.classList.toggle("open", open); bd.classList.toggle("open", open);
      sb.style.transform = ""; sb.style.visibility = ""; bd.style.opacity = "";
      sb.setAttribute("aria-hidden", open ? "false" : "true");
      var menu = $("#menu-btn");
      if (menu) menu.setAttribute("aria-expanded", open ? "true" : "false");
    }
    // من مقفول تمامًا: إطار واحد عشان الأنيميشن يبدأ من الحالة المقفولة.
    // من سحبة جزئية: طبّق فورًا فيتحرك من مكان صوبعك.
    if (open && !wasVisible) requestAnimationFrame(apply); else apply();
    if (!open) setTimeout(function () {
      if (!sidebarOpen && sidebarProgress === 0) bd.hidden = true;
    }, 360);
  }
  function openSidebar() { settleSidebar(true); }
  function closeSidebar() {
    if (!sidebarOpen && sidebarProgress === 0) return;
    settleSidebar(false);
  }
  window.KonozSidebarState = function () {
    return { open: sidebarOpen, progress: sidebarProgress };
  };
  function sidebarOverlayBusy() {
    return !$("#register-gate").hidden || !$("#blocked-overlay").hidden ||
      !$("#modal-backdrop").hidden || !$("#notif-panel").hidden;
  }
  function initSidebarDrag() {
    var sb = $("#sidebar"), bd = $("#sidebar-backdrop"), edge = $("#sidebar-edge");
    if (!sb || !bd || !edge || !window.PointerEvent) return;
    function width() { return sb.getBoundingClientRect().width || 320; }
    function start(e, fromEdge) {
      if (sidebarDrag || (e.pointerType === "mouse" && e.button !== 0)) return;
      if (sidebarOverlayBusy()) return;
      if (fromEdge && sidebarOpen) return;
      if (!fromEdge && !sidebarOpen && sidebarProgress === 0) return;
      sidebarDrag = { id: e.pointerId, fromEdge: fromEdge, locked: false,
        startX: e.clientX, startY: e.clientY,
        startProgress: sidebarProgress, moved: false,
        points: [{ x: e.clientX, t: e.timeStamp || Date.now() }] };
    }
    function move(e) {
      var d = sidebarDrag;
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.startX, dy = e.clientY - d.startY;
      if (!d.locked) {
        if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) {
          sidebarDrag = null; return; // تمرير عمودي: سيبه في حاله
        }
        if (!Core.sidebarDragIsHorizontal(dx, dy)) return;
        // اتجاه غلط من الحافة (سحب لبره) ما يفتحش حاجة
        if (d.fromEdge && dx > 0) { sidebarDrag = null; return; }
        d.locked = true; d.moved = true;
        sb.classList.add("dragging"); bd.classList.add("dragging");
        if (d.fromEdge) { renderStudentCards(); markSidebarActive(); }
        try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (e.cancelable) e.preventDefault();
      d.points.push({ x: e.clientX, t: e.timeStamp || Date.now() });
      if (d.points.length > 12) d.points.shift();
      renderSidebarProgress(
        Core.sidebarDragProgress(d.startProgress, dx, width()));
    }
    function end(e, cancelled) {
      var d = sidebarDrag;
      if (!d || e.pointerId !== d.id) return;
      sidebarDrag = null;
      if (!d.locked) return; // دوسة عادية: الكليك يمشي زي ما هو
      sidebarSuppressClickUntil = Date.now() + 350;
      var now = e.timeStamp || Date.now(), v = 0, pts = d.points;
      for (var i = pts.length - 1; i >= 0; i--) {
        if (now - pts[i].t >= 60 || i === 0) {
          v = (e.clientX - pts[i].x) / Math.max(1, now - pts[i].t);
          break;
        }
      }
      settleSidebar(cancelled ? sidebarOpen
        : Core.sidebarDragDecision(sidebarProgress, v));
    }
    [[edge, true], [sb, false], [bd, false]].forEach(function (pair) {
      var el = pair[0], fromEdge = pair[1];
      el.addEventListener("pointerdown", function (e) { start(e, fromEdge); });
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", function (e) { end(e, false); });
      el.addEventListener("pointercancel", function (e) { end(e, true); });
    });
    // دوسة بعد سحبة ما تنفّذش رابط/قفل بالغلط
    document.addEventListener("click", function (e) {
      if (Date.now() < sidebarSuppressClickUntil &&
          (sb.contains(e.target) || bd.contains(e.target))) {
        e.preventDefault(); e.stopPropagation();
      }
    }, true);
  }
  // زرار الرجوع في أندرويد: يقفل السايدبار الأول، وبوابة التسجيل ما تتعداش.
  window.KonozHandleBack = function () {
    if (sidebarOpen) { closeSidebar(); return true; }
    if (!$("#register-gate").hidden) return true;
    if (!$("#blocked-overlay").hidden) return true;
    if (!$("#notif-panel").hidden) { closeNotifPanel(); return true; }
    if (typeof stationExamRun !== "undefined" && stationExamRun &&
        !stationExamRun.submitted) {
      // الرجوع أثناء الامتحان ما يلغيهوش من غير تسليم: تأكيد،
      // ولو أكّد يتسلّم بإجاباته الحالية ويتوثق تسليم قسري.
      confirmQuitExam();
      return true;
    }
    if (typeof homeworkRun !== "undefined" && homeworkRun) {
      homeworkRun = null; nav("homework"); return true;
    }
    return false;
  };

  // ---- v0.3: تسجيل الطالب (Google هو الأساسي، والمحلي احتياطي بس) ----
  var AUTH_KEY = "konoz_auth_v1";
  var REDIRECT_KEY = "konoz_google_redirect";
  var registerStage = "";
  // v0.8: مرحلة طالب مسجل قبل كده مقفولة في نموذج التسجيل كمان
  // (طالب راجع أو بينقل من المحلي لجوجل)، والجديد بيختار مرة واحدة.
  var registerStageLocked = false;
  var registerLockEmail = "";
  var pendingGoogle = null; // {email, displayName, photo, uid, registeredAt} بعد نجاح Google
  var localFallbackShown = false; // المحلي يظهر بس لو Google فشل/غير متاح
  var pendingLegacyProfile = null; // طالب قديم يستكمل اسمه العربي مرة واحدة
  var registerStep = 1;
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
  // v1.4: التسجيل صفحتين. صفحة 1 لوجو + متابعة Google بس، وصفحة 2
  // الاسم الثلاثي بالعربي إجباري وبعده باقي البيانات. الانتقال
  // بأنيميشن انزلاق ناعم (يحترم تقليل الحركة في CSS).
  function setRegisterStep(step) {
    registerStep = step;
    var s1 = $("#register-step-1"), s2 = $("#register-step-2");
    if (s1) s1.hidden = step !== 1;
    if (s2) s2.hidden = step !== 2;
    var label = $("#register-step-label");
    if (label) label.textContent = "خطوة " + step + " من 2";
    var d1 = $("#register-dot-1"), d2 = $("#register-dot-2");
    if (d1) d1.classList.toggle("active", step >= 1);
    if (d2) d2.classList.toggle("active", step >= 2);
    var card = document.querySelector(".register-card");
    if (card) {
      card.setAttribute("data-step", String(step));
      card.classList.remove("step-enter");
      void card.offsetWidth;
      card.classList.add("step-enter");
    }
    var gate = $("#register-gate");
    if (gate) gate.scrollTop = 0;
  }
  function updateNameHint() {
    var hint = $("#register-name-hint");
    if (!hint) return;
    var v = Core.validateFullName($("#register-name").value);
    if (!$("#register-name").value.trim()) {
      hint.textContent = "ثلاث كلمات بالعربي.";
      hint.classList.remove("ok", "bad");
    } else if (v.ok) {
      hint.textContent = "تمام، اسمك ثلاثي بالعربي ✓";
      hint.classList.add("ok"); hint.classList.remove("bad");
    } else {
      hint.textContent = v.error;
      hint.classList.add("bad"); hint.classList.remove("ok");
    }
  }
  // الانتقال لصفحة 2: بعد نجاح Google (local=false) أو كاحتياطي
  // تجريبي موسوم لو Google فشل/غير متاح (local=true).
  function showRegisterForm(local) {
    localFallbackShown = !!local && !pendingGoogle && !pendingLegacyProfile;
    $("#register-local-divider").hidden = !localFallbackShown;
    $("#register-local-tag").hidden = !localFallbackShown;
    $("#register-email").readOnly = !!pendingGoogle || !!pendingLegacyProfile;
    var back = $("#register-back");
    if (back) back.hidden = !localFallbackShown;
    setRegisterStep(2);
    updateNameHint();
  }
  function googleFailed(msg) {
    setGoogleBusy(false);
    registerError(msg);
    showRegisterForm(true);
  }
  function registerError(msg) {
    var el = $("#register-error");
    el.textContent = msg || ""; el.hidden = !msg;
    // الرسالة فوق زرار الإتمام؛ لو الشاشة قصيرة نزّلها بهدوء قدام عينه.
    if (msg && el.scrollIntoView) {
      try { el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
      catch (e) { /* تجاهل */ }
    }
  }
  function renderRegisterStages() {
    var box = $("#register-stages");
    box.innerHTML = DATA.grades.map(function (g) {
      return '<button type="button" class="stage-btn' + (registerStage === g.id ? " active" : "") +
        '" data-stage="' + g.id + '" aria-pressed="' + (registerStage === g.id) + '"' +
        (registerStageLocked ? " disabled" : "") + ">" +
        esc(g.label) + "</button>";
    }).join("");
    box.querySelectorAll("[data-stage]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (registerStageLocked) return;
        registerStage = b.getAttribute("data-stage");
        registerError("");
        renderRegisterStages();
      });
    });
    var note = $("#register-stage-note");
    if (note) {
      note.textContent = registerStageLocked
        ? "مرحلتك المسجلة: " + gradeLabel(registerStage) + ". " + STAGE_LOCK_NOTE
        : "هتتقفل بعد التسجيل، وتغييرها من المالك/المستر بس.";
    }
  }
  function showRegisterGate(prefill) {
    prefill = prefill || {};
    pendingGoogle = null;
    pendingLegacyProfile = null;
    localFallbackShown = false;
    setGoogleBusy(false);
    $("#register-local-divider").hidden = true;
    $("#register-local-tag").hidden = true;
    $("#register-email").value = prefill.email || "";
    $("#register-email").readOnly = false;
    // الاسم الجاهز يتعرض بس لو عربي ثلاثي أصلًا أو طالب قديم بيكمله.
    var preName = prefill.fullName || state.name || "";
    $("#register-name").value =
      (Core.isArabicTripleName(preName) || prefill.legacyName ||
       state.name) ? preName : "";
    updateNameHint();
    registerStage = prefill.grade || state.grade || "";
    registerStageLocked = !!(prefill.lockGrade && Core.isStage(registerStage));
    registerLockEmail = registerStageLocked
      ? String(prefill.email || "").trim().toLowerCase() : "";
    fillGovernorateOptions($("#register-governorate"),
      prefill.governorate || (state.profile && state.profile.governorate) || "");
    $("#register-city").value = prefill.city ||
      (state.profile && state.profile.city) || "";
    registerError("");
    $("#register-step2-title").textContent = "بياناتك";
    $("#register-step2-sub").textContent =
      "اسمك ثلاثيًا بالعربي ومرحلتك، وخلاص.";
    $("#register-submit").textContent = "إتمام التسجيل";
    $("#register-google-note").textContent = googleConfigured()
      ? (googleSignInMode() === "redirect"
          ? "على آيفون هيفتح Google ويرجعك هنا تكمل بياناتك."
          : "")
      : "تسجيل Google غير متاح دلوقتي.";
    renderRegisterStages();
    setRegisterStep(1);
    $("#register-gate").hidden = false;
    document.body.classList.add("gate-open");
  }
  // طالب قديم اسمه مش عربي ثلاثي: صفحة 2 على طول مرة واحدة، وكل
  // بياناته وتقدمه وكوده ومرحلته زي ما هما.
  function showLegacyNameGate() {
    var prof = state.profile;
    if (!prof || isOwnerMode()) return false;
    if (Core.isArabicTripleName(prof.fullName)) return false;
    showRegisterGate({ email: prof.email, fullName: prof.fullName,
      grade: prof.grade, lockGrade: true, legacyName: true,
      governorate: prof.governorate, city: prof.city });
    pendingLegacyProfile = prof;
    $("#register-step2-title").textContent = "كمّل اسمك ثلاثيًا بالعربي";
    $("#register-step2-sub").textContent =
      "مرة واحدة بس: اكتب اسمك ثلاثيًا بالعربي عشان المستر يعرفك. " +
      "بياناتك وتقدمك وكودك ومرحلتك زي ما هما ومش هيضيع حاجة.";
    $("#register-submit").textContent = "حفظ الاسم والمتابعة";
    $("#register-email").readOnly = true;
    showRegisterForm(false);
    return true;
  }
  function googleSignInMode() {
    var standalone = false;
    try {
      standalone = !!(window.matchMedia &&
        window.matchMedia("(display-mode: standalone)").matches) ||
        window.navigator.standalone === true;
    } catch (e) { /* تجاهل */ }
    return Core.googleSignInMode({
      android: isAndroidApp(),
      userAgent: window.navigator.userAgent || "",
      maxTouchPoints: window.navigator.maxTouchPoints || 0,
      standalone: standalone });
  }
  function hideRegisterGate() {
    $("#register-gate").hidden = true;
    document.body.classList.remove("gate-open");
  }
  // دخول وضع مالك كنوز: من غير نموذج اسم/مرحلة، من غير كود طالب،
  // ومن غير إنشاء أو تحديث ملف في students/. تقدم المعاينة منفصل.
  function enterOwnerMode(pending) {
    var owner = Core.ownerFromGoogle(CONFIG, pending, Date.now());
    if (!owner) return false;
    pendingGoogle = null;
    localFallbackShown = false;
    setGoogleBusy(false);
    var record = loadOwnerRecord();
    var preview = record ? record.preview : Core.defaultState();
    // أول دخول مالك على جهاز فيه ثيم طالب: احترم نفس الثيم في المعاينة.
    if (!record && state && state.theme) preview.theme = state.theme;
    if (!preview.grade) preview.grade = "g2";
    preview.owner = owner;
    preview.profile = null;
    preview.name = owner.displayName || "";
    state = preview;
    dictFilter.group = "all"; dictFilter.station = "all"; dictFilter.shown = 60;
    grammarFilter.part = "all";
    saveState();
    hideRegisterGate();
    hideBlockedOverlay();
    applyTheme();
    renderStudentCards();
    ownerUi.loaded = false;
    fetchWordEdits(true);
    nav("home");
    renderHome();
    toast("أهلًا بيك يا مالك كنوز" +
      (owner.displayName ? "، " + owner.displayName.split(" ")[0] : "") +
      ". داشبورد المالك جاهز، ومعاينتك كطالب منفصلة عن أي طالب.");
    return true;
  }
  function finishRegistration(profile) {
    if (profile && profile.provider === "google" &&
        Core.isAdminEmail(CONFIG, profile.email)) {
      enterOwnerMode({ email: profile.email, uid: profile.uid,
        displayName: profile.fullName, photo: profile.photo });
      return;
    }

    var now = Date.now();
    if (!profile.registeredAt) profile.registeredAt = now;
    profile.lastLoginAt = now;
    state.profile = profile;
    state.name = profile.fullName;
    state.grade = profile.grade;
    dictFilter.group = "all"; dictFilter.station = "all"; dictFilter.shown = 60;
    grammarFilter.part = "all";
    saveState();
    hideRegisterGate();
    renderStudentCards();
    if (profile.blocked) showBlockedOverlay();
    syncProfileToCloud();
    fetchWordEdits(true);
    fetchAnnouncements(true);
    nav("home");
    renderHome();
    toast("أهلًا بيك يا " + profile.fullName.split(" ")[0] + " في كنوز، مرحلتك: " +
          gradeLabel(profile.grade) + ".");
  }
  function submitRegistration() {
    if (!pendingGoogle && !localFallbackShown && !pendingLegacyProfile) {
      registerError("كمّل بحساب Google الأول من الصفحة الأولى.");
      setRegisterStep(1);
      return;
    }
    var legacy = pendingLegacyProfile;
    var input = {
      fullName: $("#register-name").value,
      email: pendingGoogle ? pendingGoogle.email
        : legacy ? legacy.email : $("#register-email").value,
      // مرحلة مقفولة (طالب راجع): القيمة المسجلة هي اللي تتبعت مهما حصل.
      grade: registerStage,
      photo: pendingGoogle ? pendingGoogle.photo : legacy ? legacy.photo : "",
      provider: pendingGoogle ? "google" : legacy ? legacy.provider : "local",
      uid: pendingGoogle ? pendingGoogle.uid : legacy ? legacy.uid : "",
      registeredAt: pendingGoogle ? (pendingGoogle.registeredAt || 0)
        : legacy ? (legacy.registeredAt || 0) : 0,
      governorate: $("#register-governorate").value,
      city: $("#register-city").value,
      studentCode: pendingGoogle ? (pendingGoogle.studentCode || "")
        : legacy ? (legacy.studentCode || "") : "",
      blocked: pendingGoogle ? pendingGoogle.blocked === true
        : legacy ? legacy.blocked === true : false
    };
    if (!pendingGoogle && !legacy && Core.isAdminEmail(CONFIG, input.email)) {
      registerError("حساب مالك كنوز لازم يسجّل بحساب Google نفسه، مش بالتسجيل الاحتياطي على الجهاز.");
      return;
    }
    var v = Core.validateRegistration(input);
    if (!v.ok) {
      registerError(v.error);
      if (v.field === "fullName") $("#register-name").focus();
      else if (v.field === "email") $("#register-email").focus();
      return;
    }
    registerError("");
    pendingLegacyProfile = null;
    finishRegistration(v.profile);
  }
  function startGoogleSignIn() {
    if (!googleConfigured()) {
      googleFailed("تسجيل Google غير متاح دلوقتي. تقدر تسجّل احتياطيًا على الجهاز، وتقدمك هيتحفظ.");
      return;
    }
    registerError("");
    setGoogleBusy(true);
    toast("هنفتح اختيار حساب Google…");
    if (isAndroidApp()) {
      // أندرويد: Credential Manager الأصلي يرجّع ID token.
      try { window.KonozAndroid.signInWithGoogle(String(CONFIG.googleWebClientId || "")); }
      catch (e) { googleFailed("معرفناش نفتح تسجيل Google. جرّب تاني أو سجّل احتياطيًا على الجهاز."); }
      return;
    }
    if (isWebApp()) {
      // آيفون PWA / متصفح: Firebase Auth للويب.
      startWebGoogleSignIn();
      return;
    }
    googleFailed("تسجيل Google غير متاح في البيئة دي. تقدر تسجّل احتياطيًا على الجهاز، وتقدمك هيتحفظ.");
  }
  // الجانب الأصلي يرجّع ID token، والويب يبادله مع Firebase Auth REST.
  window.onKonozGoogleCredential = function (json) {
    var cred = null;
    try { cred = JSON.parse(json || "null"); } catch (e) { cred = null; }
    if (!cred || !cred.idToken) {
      googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز.");
      return;
    }
    exchangeGoogleToken(cred);
  };
  window.onKonozGoogleError = function (message) {
    googleFailed(message || "تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز.");
  };
  // نجاح Google (أندرويد أو ويب): املأ الإيميل واعرض الاسم الثلاثي
  // والمرحلة، ولو الطالب مسجل قبل كده املأ بياناته من ملفه على المنصة.
  function completeGooglePending(pending) {
    // مالك كنوز يدخل وضعه فورًا: لا نموذج، لا كود، لا ملف طالب.
    if (Core.isAdminEmail(CONFIG, pending.email)) {
      enterOwnerMode(pending);
      return;
    }
    pendingGoogle = pending;
    setGoogleBusy(false);
    $("#register-email").value = pending.email;
    // اسم Google يتعرض بس لو عربي ثلاثي؛ غير كده الطالب يكتبه بنفسه.
    if (!$("#register-name").value.trim() &&
        Core.isArabicTripleName(pending.displayName)) {
      $("#register-name").value = pending.displayName;
    }
    $("#register-step2-sub").textContent =
      "اتسجلت بجوجل بنجاح ✓ اكتب اسمك ثلاثيًا بالعربي وكمّل بياناتك.";
    registerError("");
    showRegisterForm(false);
    toast("أهلًا بيك، فاضل اسمك ثلاثيًا بالعربي ومرحلتك.");
    fetchExistingProfile(pending.uid, function (existing, reached) {
      if (!pendingGoogle || pendingGoogle.uid !== pending.uid) return;
      if (!existing) {
        // حساب جديد فعلًا على المنصة (404): بيختار مرحلته مرة واحدة،
        // إلا لو ده نفس الطالب المحلي اللي مرحلته مقفولة من قبل.
        if (reached && !(registerStageLocked &&
            registerLockEmail === String(pending.email || "").toLowerCase())) {
          registerStageLocked = false;
          registerLockEmail = "";
          renderRegisterStages();
        }
        return;
      }
      if (existing.registeredAt) pendingGoogle.registeredAt = existing.registeredAt;
      if (existing.fullName) {
        // طالب قديم اسمه مش عربي ثلاثي يكمّله هنا مرة واحدة.
        $("#register-name").value = existing.fullName;
        updateNameHint();
      }
      if (Core.isStage(existing.grade)) {
        // طالب مسجل قبل كده: مرحلته من المنصة مقفولة في النموذج.
        registerStage = existing.grade;
        registerStageLocked = true;
        registerLockEmail = String(pending.email || "").toLowerCase();
        renderRegisterStages();
        $("#register-step2-sub").textContent =
          "أهلًا بيك من جديد. أكّد اسمك ثلاثيًا بالعربي ودوس «إتمام التسجيل». مرحلتك المسجلة (" +
          gradeLabel(existing.grade) + ") مقفولة، وتغييرها من المالك/المستر من الداشبورد بس.";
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
    // v2.8: refresh token المالك لا يُحفظ في localStorage أبدًا، وعلى
    // الآيفون Firebase SDK بيدير جلسته فنسختنا زائدة. طالب أندرويد بس
    // يحتاجه عشان جلسته تكمل أوفلاين بعد انتهاء ID token.
    try {
      var copy = {};
      Object.keys(auth || {}).forEach(function (k) { copy[k] = auth[k]; });
      var email = "";
      try {
        var payload = String(copy.idToken || "").split(".")[1] || "";
        email = JSON.parse(atob(payload.replace(/-/g, "+")
          .replace(/_/g, "/"))).email || "";
      } catch (e) { /* تجاهل */ }
      if (Core.isAdminEmail(CONFIG, email) ||
          (window.firebase && window.firebase.auth)) {
        delete copy.refreshToken;
      }
      localStorage.setItem(AUTH_KEY, JSON.stringify(copy));
    } catch (e) { /* تجاهل */ }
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
        googleFailed("معرفناش نأكد حساب Google على المنصة. جرّب تاني أو سجّل احتياطيًا على الجهاز.");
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
      googleFailed("مفيش اتصال يكفي لتأكيد حساب Google. اتأكد من النت وجرّب تاني، أو سجّل احتياطيًا على الجهاز.");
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
      googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز.");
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
      googleFailed("معرفناش نأكد حساب Google على المنصة. جرّب تاني أو سجّل احتياطيًا على الجهاز.");
    });
  }
  function webGoogleError(err) {
    var code = err && err.code ? String(err.code) : "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" ||
        code === "auth/user-cancelled") {
      googleFailed("لغيت اختيار حساب Google. تقدر تجرب تاني أو تسجّل احتياطيًا على الجهاز.");
    } else if (code === "auth/network-request-failed") {
      googleFailed("مفيش اتصال يكفي لتسجيل Google. اتأكد من النت وجرّب تاني، أو سجّل احتياطيًا على الجهاز.");
    } else if (code === "auth/unauthorized-domain") {
      googleFailed("تسجيل Google غير مصرح من النطاق ده دلوقتي. سجّل احتياطيًا على الجهاز.");
    } else {
      googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز.");
    }
  }
  function startWebGoogleSignIn() {
    loadFirebaseAuth().then(function (auth) {
      var provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      // آيفون Safari / PWA مثبّتة: التحويل redirect من الأول، لأن
      // popup بيقف أو بيتبلوك هناك. باقي المتصفحات popup أسرع.
      if (googleSignInMode() === "redirect") {
        try { sessionStorage.setItem(REDIRECT_KEY, "1"); } catch (e) { /* تجاهل */ }
        try { localStorage.setItem(REDIRECT_KEY, "1"); } catch (e) { /* تجاهل */ }
        toast("هنفتح Google وترجع هنا تكمل بياناتك…");
        return auth.signInWithRedirect(provider);
      }
      return auth.signInWithPopup(provider).then(function (result) {
        handleWebGoogleUser(result && result.user);
      }).catch(function (err) {
        var code = err && err.code ? String(err.code) : "";
        if (code === "auth/popup-blocked" ||
            code === "auth/operation-not-supported-in-this-environment" ||
            code === "auth/web-storage-unsupported") {
          try { sessionStorage.setItem(REDIRECT_KEY, "1"); } catch (e) { /* تجاهل */ }
          try { localStorage.setItem(REDIRECT_KEY, "1"); } catch (e) { /* تجاهل */ }
          return auth.signInWithRedirect(provider);
        }
        webGoogleError(err);
      });
    }).catch(function () {
      googleFailed("معرفناش نوصل لخدمة تسجيل Google. اتأكد من النت وجرّب تاني، أو سجّل احتياطيًا على الجهاز.");
    });
  }
  // رجوع من تحويل Google على الويب (آيفون): أكمل التسجيل لو فيه نتيجة،
  // أو لو جلسة Firebase نفسها رجعت بمستخدم (Safari أحيانًا ما يرجّعش
  // نتيجة redirect صريحة).
  function checkWebGoogleRedirect() {
    if (!googleConfigured() || !isWebApp()) return;
    var pending = false;
    try {
      pending = sessionStorage.getItem(REDIRECT_KEY) === "1" ||
        localStorage.getItem(REDIRECT_KEY) === "1";
    } catch (e) { /* تجاهل */ }
    if (!pending) return;
    try {
      sessionStorage.removeItem(REDIRECT_KEY);
      localStorage.removeItem(REDIRECT_KEY);
    } catch (e) { /* تجاهل */ }
    if (state.profile || isOwnerMode()) return;
    loadFirebaseAuth().then(function (auth) {
      return auth.getRedirectResult().then(function (result) {
        if (result && result.user) return result.user;
        return auth.currentUser || null;
      });
    }).then(function (user) {
      if (user) handleWebGoogleUser(user);
      else googleFailed("تسجيل Google ما كملش. جرّب تاني أو سجّل احتياطيًا على الجهاز.");
    }).catch(webGoogleError);
  }
  function firestoreStudentUrl(uid) {
    return "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(CONFIG.firebase.projectId) +
      "/databases/(default)/documents/students/" + encodeURIComponent(uid);
  }
  function firestoreCollectionUrl(name) {
    return "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(CONFIG.firebase.projectId) +
      "/databases/(default)/documents/" + name;
  }
  // تطبيق تعديلات كلمات جديدة: كاش محلي + إعادة بناء القاموس +
  // تحديث الشاشة الحالية لو هي من أسطح الكلمات (امتحان شغال ما
  // يتلمسش: أسئلته اتبنت خلاص ونتيجته ما تتغيرش بتعديل بعده).
  function applyWordEdits(editsMap, fetchedAt) {
    wordEdits = Core.sanitizeWordEdits(editsMap);
    wordEditsFetchedAt = fetchedAt || Date.now();
    try {
      localStorage.setItem(WORD_EDITS_KEY, JSON.stringify({
        fetchedAt: wordEditsFetchedAt,
        edits: Object.keys(wordEdits).map(function (k) { return wordEdits[k]; })
      }));
    } catch (e) { /* التعديلات شغالة في الجلسة حتى لو الكاش فشل */ }
    rebuildDictionary();
    if (typeof currentView !== "undefined") {
      if (currentView === "home") renderHome();
      else if (currentView === "dictionary") renderDictionary();
      else if (currentView === "station") renderStation();
      else if (currentView === "owner" && isOwnerMode()) {
        renderOwnerWordPanel();
      }
    }
  }
  var wordEditsFetchAt = 0, wordEditsFetching = null;
  // جلب تعديلات الكلمات من Firestore (الطالب المسجل يقرأها بس،
  // والمدير يقرأ ويكتب — القواعد هي الحماية). نجاح الجلب حتى لو
  // القائمة فاضية بيبدّل الكاش، فالتراجع عن تعديل يوصل للكل.
  // الفشل (نت/قواعد لسه ما اتنشرتش) يسيب الكاش المحلي شغال.
  function fetchWordEdits(force) {
    if (!googleConfigured()) return Promise.resolve("unavailable");
    if (wordEditsFetching) return wordEditsFetching;
    if (!force && Date.now() - wordEditsFetchAt < 60000) {
      return Promise.resolve("cached");
    }
    wordEditsFetching = new Promise(function (resolve) {
      freshIdToken(function (uid, idToken) {
        if (!uid || !idToken) { resolve("no-token"); return; }
        var all = [];
        function page(token) {
          var url = firestoreCollectionUrl("wordEdits") + "?pageSize=1000" +
            (token ? "&pageToken=" + encodeURIComponent(token) : "");
          return fetch(url, {
            headers: { "Authorization": "Bearer " + idToken }
          }).then(function (r) {
            if (!r.ok) throw new Error("http " + r.status);
            return r.json();
          }).then(function (data) {
            (data.documents || []).forEach(function (doc) {
              var edit = Core.wordEditFromDoc(doc);
              if (edit) all.push(edit);
            });
            if (data.nextPageToken) return page(data.nextPageToken);
            return all;
          });
        }
        page("").then(function (list) {
          wordEditsFetchAt = Date.now();
          applyWordEdits(list, wordEditsFetchAt);
          resolve("ok");
        }).catch(function (err) {
          resolve(err && /http 403/.test(err.message) ? "forbidden" : "error");
        });
      });
    }).then(function (status) {
      wordEditsFetching = null;
      return status;
    });
    return wordEditsFetching;
  }

  // ---- v1.4: إعلانات المستر وإشعارات الطالب ----
  // الإعلانات تتجاب من Firestore عند الفتح/المزامنة وتتخزن كاش محلي
  // عشان الجرس وسكشن الامتحانات يشتغلوا أوفلاين بعد أول جلب. إشعار
  // أندرويد محلي عند الفتح لو فيه جديد غير مقروء؛ مفيش دفع فوري
  // والتطبيق مقفول من غير خادم دفع — الجديد يبان أول ما يفتح.
  var ANNOUNCEMENTS_KEY = "konoz_announcements_v1";
  function loadAnnouncementsCache() {
    try {
      var raw = JSON.parse(localStorage.getItem(ANNOUNCEMENTS_KEY) || "null");
      if (raw && Array.isArray(raw.items)) {
        return { items: Core.sanitizeAnnouncements(raw.items),
                 fetchedAt: +raw.fetchedAt || 0 };
      }
    } catch (e) { /* كاش تالف */ }
    return { items: [], fetchedAt: 0 };
  }
  var announcementsCache = loadAnnouncementsCache();
  var announcements = announcementsCache.items;
  var announcementsFetchedAt = announcementsCache.fetchedAt;
  var announcementsFetching = null;
  var studentNotifSystemShown = {}; // ids اتبعتت كإشعار نظام في الجلسة دي
  function saveAnnouncementsCache() {
    try {
      localStorage.setItem(ANNOUNCEMENTS_KEY, JSON.stringify(
        { items: announcements, fetchedAt: announcementsFetchedAt }));
    } catch (e) { /* تجاهل */ }
  }
  // ---- v2.3: كاش امتحانات المستر (ظاهر صريح + مخفي مشفر) ----
  // الامتحان الظاهر ينزّل ويتخزن أول ما الطالب يفتح بنت فيمتحن
  // أوفلاين بالكامل. المخفي لوقت/يدويًا ينزّل مشفرًا بس (AES-GCM)
  // وما يبانش ولا يتفك إلا في وقت ظهوره، حتى من غير نت. أول وصول
  // محتاج نت مرة واحدة بعد النشر — مفيش طريقة يوصل لجهاز ما فتحش
  // بنت أبدًا بعد النشر.
  var TEACHER_EXAMS_KEY = "konoz_teacher_exams_v1";
  var SEALED_EXAMS_KEY = "konoz_sealed_exams_v1";
  function loadTeacherExamsCache() {
    try {
      var raw = JSON.parse(localStorage.getItem(TEACHER_EXAMS_KEY) || "null");
      return Core.sanitizeCachedTeacherExams(raw && raw.items);
    } catch (e) { return {}; }
  }
  function loadSealedExamsCache() {
    try {
      var raw = JSON.parse(localStorage.getItem(SEALED_EXAMS_KEY) || "null");
      return Core.sanitizeCachedSealedExams(raw && raw.items);
    } catch (e) { return {}; }
  }
  var teacherExamsCache = loadTeacherExamsCache();
  var sealedExamsCache = loadSealedExamsCache();
  function saveTeacherExamsCache() {
    try {
      localStorage.setItem(TEACHER_EXAMS_KEY,
        JSON.stringify({ items: teacherExamsCache }));
    } catch (e) { /* الكاش تحسين أوفلاين، فشله ما يعطلش */ }
  }
  function saveSealedExamsCache() {
    try {
      localStorage.setItem(SEALED_EXAMS_KEY,
        JSON.stringify({ items: sealedExamsCache }));
    } catch (e) { /* تجاهل */ }
  }
  function cacheTeacherExam(exam) {
    var clean = Core.sanitizeTeacherExam(exam);
    if (!clean || clean.published !== true) return;
    teacherExamsCache[String(clean.station)] =
      { exam: clean, fetchedAt: Date.now() };
    saveTeacherExamsCache();
  }
  function uncacheTeacherExam(station) {
    if (teacherExamsCache[String(station)]) {
      delete teacherExamsCache[String(station)];
      saveTeacherExamsCache();
    }
    if (sealedExamsCache[String(station)]) {
      delete sealedExamsCache[String(station)];
      saveSealedExamsCache();
    }
  }
  function cachedTeacherExamFor(station) {
    var grade = state.profile ? state.profile.grade : state.grade;
    var entry = Core.cachedTeacherExam(
      teacherExamsCache, station, isOwnerMode() ? "" : grade);
    return entry ? entry.exam : null;
  }
  function sealedEntryFor(station) {
    return sealedExamsCache[String(station)] || null;
  }
  // فك المشفر اللي جه وقت ظهوره ونقله لكاش الظاهر. بيرجع Promise
  // بعدد اللي اتفك. لو WebCrypto مش متاح على الجهاز، الامتحان
  // يفضل مشفرًا ويتجيب صريحًا بنت بعد وقت ظهوره (القواعد تسمح).
  var unsealing = null;
  function unsealDueExams() {
    if (unsealing) return unsealing;
    var grade = state.profile ? state.profile.grade : state.grade;
    var due = Object.keys(sealedExamsCache).map(function (k) {
      return sealedExamsCache[k];
    }).filter(function (entry) {
      return Core.examRevealed(entry.sealed) &&
        (isOwnerMode() || Core.examTargetedToStage(entry.sealed, grade));
    });
    if (!due.length) return Promise.resolve(0);
    unsealing = Promise.all(due.map(function (entry) {
      return Core.unsealTeacherExam(entry.sealed).then(function (exam) {
        cacheTeacherExam(exam);
        delete sealedExamsCache[String(exam.station)];
        return 1;
      }).catch(function () { return 0; });
    })).then(function (counts) {
      saveSealedExamsCache();
      unsealing = null;
      var n = counts.reduce(function (a, b) { return a + b; }, 0);
      if (n) {
        renderNotifBadge();
        if (currentView === "exams") renderExams();
        if (currentView === "home") renderHomeStations();
        if (currentView === "station") renderStationExamCard();
      }
      return n;
    });
    return unsealing;
  }
  function firestoreDocUrl(collection, id) {
    return "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(CONFIG.firebase.projectId) +
      "/databases/(default)/documents/" + collection + "/" + id;
  }
  // جلب امتحان محطة واحدة للكاش: الظاهر صريح، والمخفي مشفر بس —
  // التطبيق نفسه ما بيطلبش النص الصريح قبل وقت الظهور أبدًا.
  // بيرجع Promise بحالة: cached/sealed/gone/error/skip
  function prefetchTeacherExam(station, hint) {
    if (!googleConfigured() || isOwnerMode() || !state.profile ||
        state.profile.provider !== "google") {
      return Promise.resolve("skip");
    }
    var grade = state.profile.grade;
    var hiddenHint = hint && !Core.announcementRevealed(hint);
    return new Promise(function (resolve) {
      freshIdToken(function (uid, idToken) {
        if (!uid || !idToken) { resolve("error"); return; }
        var headers = { "Authorization": "Bearer " + idToken };
        function fetchSealed() {
          return fetch(firestoreDocUrl("stationExamsSealed",
            "station-" + station), { headers: headers })
            .then(function (r) {
              if (r.status === 404 || r.status === 403) return null;
              if (!r.ok) throw new Error("http " + r.status);
              return r.json();
            }).then(function (doc) {
              var sealed = Core.sealedExamFromDoc(doc);
              if (!sealed || sealed.published !== true ||
                  !Core.examTargetedToStage(sealed, grade)) {
                // اتلغى نشره/مش لمرحلتك: شيل أي نسخة قديمة.
                uncacheTeacherExam(station);
                resolve("gone");
                return;
              }
              sealedExamsCache[String(station)] =
                { sealed: sealed, fetchedAt: Date.now() };
              saveSealedExamsCache();
              // لو جه وقته خلاص فكّه على طول.
              unsealDueExams().then(function () { resolve("sealed"); });
            }).catch(function () { resolve("error"); });
        }
        if (hiddenHint) { fetchSealed(); return; }
        fetch(firestoreDocUrl("stationExams", "station-" + station),
          { headers: headers })
          .then(function (r) {
            if (r.status === 404) return { gone: true };
            if (r.status === 403) return { forbidden: true };
            if (!r.ok) throw new Error("http " + r.status);
            return r.json().then(function (doc) { return { doc: doc }; });
          })
          .then(function (res) {
            if (res.gone) { uncacheTeacherExam(station); resolve("gone"); return; }
            if (res.forbidden) {
              // ممنوع صريحًا: غالبًا مخفي لسه (القواعد) — هات المشفر.
              fetchSealed();
              return;
            }
            var exam = Core.teacherExamFromDoc(res.doc);
            if (!exam || exam.published !== true ||
                !Core.examTargetedToStage(exam, grade)) {
              uncacheTeacherExam(station);
              resolve("gone");
              return;
            }
            if (!Core.examRevealed(exam)) {
              // ما نخزنش صريح قبل وقته حتى لو القواعد القديمة سمحت.
              fetchSealed();
              return;
            }
            cacheTeacherExam(exam);
            if (sealedExamsCache[String(station)]) {
              delete sealedExamsCache[String(station)];
              saveSealedExamsCache();
            }
            resolve("cached");
          })
          .catch(function () { resolve("error"); });
      });
    });
  }
  // تنزيل كل امتحانات مرحلة الطالب المعلنة للكاش عند الفتح بنت.
  var prefetchingExams = null;
  function prefetchTeacherExams() {
    if (prefetchingExams) return prefetchingExams;
    if (isOwnerMode() || !state.profile) return Promise.resolve("skip");
    var grade = state.profile.grade;
    var seen = {}, jobs = [];
    Core.sanitizeAnnouncements(announcements).forEach(function (a) {
      if (a.type !== "exam" || !a.station || seen[a.station]) return;
      if (!Core.announcementVisibleToStage(a, grade)) return;
      seen[a.station] = true;
      jobs.push(prefetchTeacherExam(a.station, a));
    });
    prefetchingExams = Promise.all(jobs).then(function () {
      prefetchingExams = null;
      return unsealDueExams();
    }).then(function () {
      renderNotifBadge();
      if (currentView === "exams") renderExams();
      return "ok";
    }).catch(function () {
      prefetchingExams = null;
      return "error";
    });
    return prefetchingExams;
  }
  // ---- v2.3: نتائج محفوظة على الجهاز ومستنية مزامنة ----
  function pendingSyncCount() {
    if (isOwnerMode()) return 0;
    return Core.pendingSyncAttempts(state.stations).length;
  }
  function syncPendingHtml() {
    var n = pendingSyncCount();
    if (!n) return "";
    var online = navigator.onLine !== false;
    return '<div class="sync-pending" role="status">' +
      "<strong>محفوظ على الجهاز وهيتبعت لما النت يرجع</strong>" +
      "<span>عندك " + n + (n === 1 ? " نتيجة امتحان" : " نتائج امتحانات") +
      " لسه ما وصلتش للمستر. " +
      (online ? "بنحاول نبعتها دلوقتي، ولو ما وصلتش هتفضل محفوظة هنا."
              : "أول ما النت يرجع وتفتح التطبيق هتتبعت لوحدها.") +
      "</span></div>";
  }
  function attemptTagsHtml(a) {
    var out = "";
    var label = Core.attemptSubmitLabel(a);
    if (label) out += ' <span class="status-tag ' +
      (a.syncPending ? "status-progress" : "status-overdue") + '">' +
      esc(label) + "</span>";
    // v2.8 وسم التحقق من الدرجة بإعادة حسابها من إجابات الطالب.
    if (a.verifyStatus === "verified") {
      out += ' <span class="status-tag status-done">متحقق ✓</span>';
    } else if (a.verifyStatus === "suspicious" || a.suspicious) {
      out += ' <span class="status-tag status-overdue">مشبوهة: الدرجة لا تطابق الإجابات</span>';
    } else if (a.verifyStatus === "legacy") {
      out += ' <span class="status-tag">قبل نظام التحقق</span>';
    } else if (a.verifyStatus === "unverifiable") {
      out += ' <span class="status-tag status-progress">لا يمكن التحقق</span>';
    }
    return out;
  }
  function studentNotifications() {
    if (isOwnerMode() || !state.profile) return [];
    ensureHomeworkAssignedAll();
    return Core.buildStudentNotifications({
      announcements: announcements, grade: state.profile.grade,
      homeworkDefs: DATA.homework || [], homeworkState: state.homework,
      readIds: state.notifReadIds });
  }
  function studentUnreadCount() {
    return studentNotifications().filter(function (n) { return !n.read; }).length;
  }
  function renderNotifBadge() {
    var unread = studentUnreadCount();
    ["#top-notif-badge", "#notif-panel-badge"].forEach(function (sel) {
      var badge = $(sel);
      if (badge) { badge.hidden = !unread; badge.textContent = unread; }
    });
    var bell = $("#top-notif-bell");
    if (bell) bell.setAttribute("aria-label",
      unread ? "إشعاراتي، عندك " + unread + " إشعار جديد" : "إشعاراتي");
    var examsSub = $("#home-exams-sub");
    if (examsSub && state.profile) {
      var exams = Core.teacherExamsForStage(announcements, state.profile.grade);
      examsSub.textContent = exams.length
        ? exams.length + " امتحان من المستر لمرحلتك"
        : "لسه مفيش امتحان منشور لمرحلتك";
    }
  }
  function showStudentSystemNotification(n) {
    if (studentNotifSystemShown[n.id]) return;
    studentNotifSystemShown[n.id] = true;
    try {
      if (isAndroidApp() &&
          typeof window.KonozAndroid.showStudentNotification === "function") {
        window.KonozAndroid.showStudentNotification(
          n.title, n.body, n.station || 0, n.kind || "general");
        return;
      }
      if ("Notification" in window && Notification.permission === "granted") {
        var notif = new Notification(n.title, { body: n.body,
          icon: "icon-192.png", tag: n.id });
        notif.onclick = function () { window.focus(); openStudentNotification(n); };
      }
    } catch (e) { /* الجرس جوه التطبيق هو الأساس */ }
  }
  function announceNewStudentNotifications() {
    var unread = studentNotifications().filter(function (n) {
      return !n.read && !studentNotifSystemShown[n.id];
    });
    // أول جلب بعد التثبيت/التحديث: ما نغرقش الطالب بإشعارات نظام
    // قديمة؛ الجرس والعداد كفاية، والنظام للجديد اللي ييجي بعد كده
    // في نفس الجلسة أو جلسات جاية وهو لسه غير مقروء من إعلان جديد.
    unread.slice(0, 3).forEach(showStudentSystemNotification);
    if (unread.length > 3) {
      showStudentSystemNotification({ id: "student-batch-" + Date.now(),
        title: "إشعارات جديدة في كنوز",
        body: "عندك " + unread.length + " إشعار جديد من المستر. افتح الجرس في الرئيسية.",
        station: 0, kind: "general" });
    }
    renderNotifBadge();
  }
  function fetchAnnouncements(force) {
    if (!googleConfigured() || isOwnerMode() || !state.profile ||
        state.profile.provider !== "google") {
      renderNotifBadge();
      return Promise.resolve("skip");
    }
    if (announcementsFetching) return announcementsFetching;
    if (!force && announcementsFetchedAt &&
        Date.now() - announcementsFetchedAt < 5 * 60 * 1000) {
      renderNotifBadge();
      return Promise.resolve("cached");
    }
    announcementsFetching = new Promise(function (resolve) {
      freshIdToken(function (uid, idToken) {
        if (!uid || !idToken) { resolve("error"); return; }
        var url = firestoreCollectionUrl("announcements") + "?pageSize=100";
        fetch(url, { headers: { "Authorization": "Bearer " + idToken } })
          .then(function (r) {
            if (!r.ok) throw new Error("http " + r.status);
            return r.json();
          })
          .then(function (data) {
            announcements = Core.sanitizeAnnouncements(
              (data.documents || []).map(Core.announcementFromDoc));
            announcementsFetchedAt = Date.now();
            saveAnnouncementsCache();
            resolve("ok");
          })
          .catch(function (err) {
            resolve(err && /http 403/.test(err.message) ? "forbidden" : "error");
          });
      });
    }).then(function (status) {
      announcementsFetching = null;
      renderNotifBadge();
      if (status === "ok") {
        announceNewStudentNotifications();
        // تنزيل امتحانات المرحلة للكاش (الظاهر صريح والمخفي مشفر)
        // عشان الامتحان يشتغل أوفلاين ويظهر في وقته من غير نت.
        prefetchTeacherExams();
        if (currentView === "exams") renderExams();
        if (currentView === "home") renderHomeStations();
      }
      return status;
    });
    return announcementsFetching;
  }
  function markNotificationRead(id) {
    if (state.notifReadIds.indexOf(id) === -1) {
      state.notifReadIds = Core.sanitizeNotifReadIds(
        state.notifReadIds.concat([id]));
      saveState();
    }
    renderNotifBadge();
  }
  function notifKindLabel(kind) {
    return kind === "exam" ? "امتحان المستر"
      : kind === "homework" ? "واجب" : "إعلان من المستر";
  }
  function renderNotifPanel() {
    var list = $("#notif-list");
    if (!list) return;
    var items = studentNotifications();
    list.innerHTML = items.length ? items.map(function (n) {
      return '<button type="button" class="notif-row' + (n.read ? "" : " unread") +
        '" data-notif-id="' + esc(n.id) + '">' +
        '<span class="notif-kind notif-kind-' + esc(n.kind) + '">' +
        esc(notifKindLabel(n.kind)) + "</span>" +
        '<span class="notif-main"><strong>' + esc(n.title) + "</strong>" +
        (n.body ? "<span>" + esc(n.body) + "</span>" : "") +
        (n.at ? '<span class="notif-date">' + esc(fmtDateTime(n.at)) + "</span>" : "") +
        "</span>" + (n.read ? "" : '<span class="notif-dot" aria-label="جديد"></span>') +
        "</button>";
    }).join("")
      : '<div class="empty-state"><div class="big">مفيش إشعارات لسه</div>' +
        "<p>لما المستر ينشر امتحان أو يطلب واجب أو يبعت إعلان لمرحلتك، هيظهر هنا.</p></div>";
    list.querySelectorAll("[data-notif-id]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-notif-id");
        var item = null;
        studentNotifications().forEach(function (n) { if (n.id === id) item = n; });
        if (item) openStudentNotification(item);
      });
    });
    stagger(list);
    renderNotifBadge();
  }
  function openNotifPanel() {
    renderNotifPanel();
    $("#notif-backdrop").hidden = false;
    var panel = $("#notif-panel");
    panel.hidden = false;
    requestAnimationFrame(function () {
      panel.classList.add("open");
      $("#notif-backdrop").classList.add("open");
    });
    fetchAnnouncements(false);
  }
  function closeNotifPanel() {
    var panel = $("#notif-panel");
    panel.classList.remove("open");
    $("#notif-backdrop").classList.remove("open");
    setTimeout(function () {
      panel.hidden = true;
      $("#notif-backdrop").hidden = true;
    }, reducedMotion() ? 0 : 260);
  }
  function openStudentNotification(n) {
    markNotificationRead(n.id);
    closeNotifPanel();
    if (n.kind === "exam" && n.station) { openTeacherExam(n.station); return; }
    if (n.kind === "homework") {
      if (n.homeworkId && (DATA.homework || []).some(function (h) {
            return h.id === n.homeworkId; })) {
        startHomeworkRun(n.homeworkId);
      } else nav("homework");
      return;
    }
    nav("home");
  }
  // دوسة إشعار أندرويد والتطبيق مفتوح.
  window.onKonozStudentTarget = function (kind, station) {
    if (kind === "exam" && station) openTeacherExam(+station);
    else if (kind === "homework") nav("homework");
    else openNotifPanel();
  };
  // مشاركة التطبيق: نظام أندرويد / Web Share آيفون / نسخ لينك احتياطي.
  function shareApp() {
    var text = Core.shareAppText();
    if (isAndroidApp() &&
        typeof window.KonozAndroid.shareApp === "function") {
      try {
        if (window.KonozAndroid.shareApp(text, Core.SHARE_URL) === "shared") return;
      } catch (e) { /* البديل تحت */ }
    }
    if (navigator.share) {
      navigator.share({ title: "KONOZ | كنوز", text: text,
        url: Core.SHARE_URL }).catch(function () { /* المستخدم لغى */ });
      return;
    }
    function copied() { toast("اتنسخ لينك كنوز، ابعته لأصحابك: " + Core.SHARE_URL); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(copied).catch(function () {
        toast("لينك كنوز: " + Core.SHARE_URL);
      });
    } else {
      var ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); copied(); }
      catch (e) { toast("لينك كنوز: " + Core.SHARE_URL); }
      document.body.removeChild(ta);
    }
  }
  // ملف الطالب الموجود على المنصة (لو سجل قبل كده) — قراءة بس، وأي
  // فشل يتجاهل والتسجيل يكمل عادي.
  function fetchExistingProfile(uid, done) {
    if (!googleConfigured() || !uid) { done(null, false); return; }
    freshIdToken(function (authUid, idToken) {
      if (!authUid || !idToken || authUid !== uid) { done(null, false); return; }
      fetch(firestoreStudentUrl(uid), {
        headers: { "Authorization": "Bearer " + idToken }
      }).then(function (r) {
          if (r.ok) return r.json().then(function (doc) {
            return { doc: doc, reached: true };
          });
          // 404 = حساب جديد بلا ملف؛ غيره = ما وصلناش لرد مؤكد.
          return { doc: null, reached: r.status === 404 };
        })
        .then(function (res) {
          done(Core.firestoreProfileFromDoc(res.doc), res.reached);
        })
        .catch(function () { done(null, false); });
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
    // كل مزامنة تجيب أحدث تعديلات كلمات المستر (بحد أقصى مرة/دقيقة).
    fetchWordEdits(false);
    // المالك لا يرفع ملف طالب أبدًا، حتى لو كان له ملف قديم على المنصة.
    if (isOwnerMode() || !googleConfigured() || !state.profile ||
        state.profile.provider !== "google" ||
        Core.isAdminEmail(CONFIG, state.profile.email)) return;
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
            // قفل المرحلة: قيمة المنصة هي المرجع دايمًا. تغيير المالك
            // من الداشبورد ينعكس هنا، وأي قيمة محلية مختلفة تتلغي.
            var gradeBefore = state.profile.grade;
            state.profile = Core.mergeCloudProfile(state.profile, existing);
            if (state.profile.grade !== gradeBefore) {
              state.grade = state.profile.grade;
              grammarFilter.part = "all";
              toast("المستر حدّث مرحلتك إلى: " + gradeLabel(state.grade) + ".");
              if (currentView === "home") renderHome();
              if (currentView === "grammar") renderGrammar();
            } else {
              state.grade = state.profile.grade;
            }
            // تحكم المدير في المحطات (فتح محطة/حد نجاح/تصفير) من الداشبورد.
            state.stations = Core.applyStationAdmin(state.stations, {
              unlockThrough: existing.stationAdminUnlock || 0,
              passPercent: existing.stationPassPercent || 0,
              resetAt: existing.stationResetAt || 0
            });
            var grammarResetBefore = state.grammar.resetAppliedAt || 0;
            state.grammar = Core.applyGrammarAdmin(state.grammar, {
              unlockThrough: existing.grammarAdminUnlock || 0,
              practiceUnlockThrough: existing.grammarPracticeAdminUnlock || 0,
              passPercent: existing.grammarPassPercent || 0,
              resetAt: existing.grammarResetAt || 0
            });
            if ((state.grammar.resetAppliedAt || 0) > grammarResetBefore) {
              // تصفير المالك: شيل علامات إكمال مراحل القواعد بس.
              var unitIds = {};
              Core.grammarUnits(DATA).forEach(function (u) { unitIds[u.id] = true; });
              state.completed = state.completed.filter(function (id) { return !unitIds[id]; });
            }
            saveState();
            renderStudentCards();
            if (state.profile.blocked) { showBlockedOverlay(); return null; }
            hideBlockedOverlay();
          }
          // v2.8: المحاولات المعلّقة تترفع الأول مستندات append-only
          // في students/{uid}/attempts/{id} بإجاباتها، والقواعد تتحقق
          // منها وتمنع تعديلها/حذفها بعد كده. 409 = وصلت قبل كده.
          function uploadPendingAttempts() {
            var pending = Core.pendingSyncAttempts(state.stations);
            var chain = Promise.resolve(true);
            pending.forEach(function (a) {
              chain = chain.then(function (okSoFar) {
                var doc = Core.attemptDocFields(a, uid);
                if (!doc) return okSoFar;
                return fetch(url + "/attempts?documentId=" +
                    encodeURIComponent(a.id), {
                  method: "POST", headers: headers,
                  body: JSON.stringify(doc)
                }).then(function (r) {
                  return okSoFar && (r.ok || r.status === 409);
                }).catch(function () { return false; });
              });
            });
            return chain;
          }
          function patchProfile() {
            if (!state.profile || state.profile.provider !== "google") return null;
            var wasPending = pendingSyncCount();
            // الملف الأول (المحطة الحالية تتحدث في القواعد)، وبعده
            // المحاولات append-only؛ علم الانتظار ما يتمسحش إلا لو
            // الاتنين وصلوا فعلًا.
            var body = Core.firestoreProfileFields(state.profile,
                Core.cloudProgressSummary(DATA, state));
              // حقول النتائج المحمية ما تتكتبش من جهاز الطالب تاني:
              // المحاولات في مجموعتها append-only، وupdateMask يمنع
              // PATCH من مسح القديم أو استبداله.
              ["stationAttempts", "examResults", "stationDone"]
                .forEach(function (k) { delete body.fields[k]; });
              var mask = Object.keys(body.fields).map(function (k) {
                return "updateMask.fieldPaths=" + encodeURIComponent(k);
              }).join("&");
            return fetch(url + "?" + mask, {
              method: "PATCH", headers: headers,
              body: JSON.stringify(body)
            }).then(function (r) {
              if (!r.ok) return r;
              return uploadPendingAttempts().then(function (attemptsOk) {
                if (!attemptsOk && wasPending) {
                  throw new Error("attempts-pending");
                }
                return r;
              });
            }).then(function (r) {
              if (!r.ok) throw new Error("http " + r.status);
              // وصلت فعلًا: المعلّق على الجهاز بقى متزامنًا.
              if (wasPending) {
                state.stations = Core.markAttemptsSynced(
                  state.stations, Date.now());
                saveState();
                toast("وصلت نتيجتك للمستر ✓");
                var syncEl = $("#exam-sync-status");
                if (syncEl) {
                  syncEl.textContent =
                    "نتيجتك وصلت للمستر واتحفظت في ملفك ✓";
                }
                if (currentView === "exams") renderExams();
              }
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
    wordEditsFetchAt = 0; // جلسة جديدة تجيب أحدث التعديلات فورًا
    // داشبورد المالك (ومنه أزرار تعديل الكلمات) يتمسح من الصفحة خالص
    // عند الخروج، فالطالب ما يشوفش أي أثر له.
    var ownerBody = $("#owner-body");
    if (ownerBody) ownerBody.innerHTML = "";
    if (isOwnerMode()) {
      saveOwnerPreviewOnly();
      var previewTheme = state.theme;
      state = loadStudentState();
      state.owner = null;
      if (!state.theme) state.theme = previewTheme;
      try { localStorage.removeItem(AUTH_KEY); } catch (e) { /* تجاهل */ }
      try { sessionStorage.removeItem(REDIRECT_KEY); } catch (e) { /* تجاهل */ }
      if (window.firebase && window.firebase.auth && window.firebase.apps &&
          window.firebase.apps.length) {
        try { window.firebase.auth().signOut().catch(function () {}); } catch (e) { /* تجاهل */ }
      }
      applyTheme();
      renderStudentCards();
      closeSidebar();
      if (state.profile) {
        nav("home"); renderHome();
        toast("سجّلت خروج من وضع المالك. معاينتك محفوظة لوحدها.");
      } else {
        showRegisterGate({});
        toast("سجّلت خروج من وضع المالك. معاينتك محفوظة لوحدها.");
      }
      return;
    }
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
    showRegisterGate(old ? { email: old.email, fullName: old.fullName, grade: old.grade, lockGrade: true } : {});
    toast("سجّلت خروج. تقدمك ومفضلتك محفوظين، سجّل بحساب Google عشان تكمل.");
  }

  // ---- التنقل ----
  var VIEWS = ["home", "grammar", "lesson", "dictionary", "exams", "account", "settings",
               "flashcards", "mistakes", "homework", "homework-run", "progress",
               "stations", "station", "station-exam", "owner", "detail"];
  // v2.0: الشريط السفلي رئيسية/محطات/قاموس/قواعد/امتحانات، وحسابي فوق
  // وفي السايدبار (بلا حالة نشطة سفلية). الدرس تبع القواعد.
  var NAV_OF = { home: "home", grammar: "grammar", lesson: "grammar",
                 dictionary: "stations", exams: "exams", account: "settings",
                 settings: "settings",
                 flashcards: "stations", mistakes: "exams",
                 homework: "exams", "homework-run": "exams", progress: "",
                 stations: "stations", station: "stations",
                 "station-exam": "stations", owner: "", detail: "home" };
  var currentView = "home";

  function show(view) {
    currentView = view;
    VIEWS.forEach(function (v) { $("#view-" + v).hidden = (v !== view); });
    $all(".nav-btn").forEach(function (b) {
      var active = b.getAttribute("data-nav") === NAV_OF[view];
      b.classList.toggle("active", active);
      if (active) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    $all(".sidebar-link[data-side-nav]").forEach(function (b) {
      var sn = b.getAttribute("data-side-nav");
      b.classList.toggle("active", sn === view ||
        (sn === "practice" && view === "grammar" && grammarFilter.track === "practice") ||
        (sn === "grammar" && view === "grammar" && grammarFilter.track !== "practice"));
    });
    window.scrollTo(0, 0);
  }
  function nav(view) {
    if (view === "practice") {
      grammarFilter.track = "practice"; grammarFilter.part = "all";
      if (location.hash !== "#practice") location.hash = "practice";
      else { show("grammar"); renderGrammar(); }
      return;
    }
    if (view === "grammar") { grammarFilter.track = "lessons"; grammarFilter.part = "all"; }
    if (location.hash !== "#" + view) location.hash = view;
    else { show(view); route(); }
  }
  function route() {
    var h = (location.hash || "#home").slice(1);
    // أثناء الامتحان مفيش تنقل لأقسام تانية (قاموس/محطات/...) —
    // الخروج الوحيد تسليم أو تأكيد إنهاء بيتسلّم بإجاباتك.
    if (typeof stationExamRun !== "undefined" && stationExamRun &&
        !stationExamRun.submitted && currentView === "station-exam") {
      try {
        history.replaceState(null, "", "#" +
          (stationExamRun.returnTo === "exams"
            ? "exams" : "station/" + stationExamRun.n));
      } catch (e) { /* تجاهل */ }
      show("station-exam");
      renderStationExamQuestion();
      toast("انت في امتحان دلوقتي — كمّل أو سلّم الأول، ومفيش تنقل لأقسام تانية أثناء الامتحان.");
      return;
    }
    if (h === "practice") {
      grammarFilter.track = "practice"; grammarFilter.part = "all";
      show("grammar"); renderGrammar(); return;
    }
    if (h.indexOf("station/") === 0) {
      var sn = parseInt(h.slice(8), 10);
      if (openStation(sn)) { show("station"); return; }
      h = "stations";
    }
    if (h.indexOf("detail/") === 0) {
      detailKind = h.slice(7);
      show("detail"); renderDetail(); return;
    }
    if (h.indexOf("lesson/") === 0) {
      var id = h.slice(7);
      if (openLesson(id, true)) { show("lesson"); return; }
      h = "grammar";
    }
    if (VIEWS.indexOf(h) === -1 || h === "lesson" ||
        h === "homework-run" || h === "station" || h === "station-exam" || h === "detail") h = "home";
    // قسم الداشبورد للمالك بس؛ الطالب العادي ما يشوفوش ولا يوصله بالرابط.
    if (h === "owner" && !isOwnerMode()) h = "home";
    if (h !== "station-exam" && typeof stopStationExamTimer === "function") stopStationExamTimer();
    show(h);
    if (h === "home") renderHome();
    if (h === "grammar") renderGrammar();
    if (h === "dictionary") renderDictionary();
    if (h === "exams") renderExams();
    if (h === "homework") renderHomework();
    if (h === "progress") renderProgressView();
    if (h === "account") renderAccount();
    if (h === "settings") renderSettings();
    if (h === "stations") renderStations();
    if (h === "owner") renderOwnerDashboard();
    if (h === "flashcards") startFlashcards();
    if (h === "mistakes") renderMistakes();
  }
  window.addEventListener("hashchange", route);

  // ---- تنبيه صغير ----
  var toastTimer = null;
  // v1.2: توست نجاح بعلامة ذهبية، وخطأ بعلامة حمرا ووقت أطول للقراءة.
  // النوع بيتحدد صراحة أو من صياغة الرسالة (معرفناش/فشل/غلط).
  function toast(msg, kind) {
    var t = $("#toast");
    var isError = kind === "error" ||
      (kind !== "ok" && /معرفناش|فشل|غلط|مقدرناش/.test(String(msg || "")));
    t.textContent = msg;
    t.className = "toast" + (isError ? " toast-error" : "");
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; },
      isError ? 5200 : 3400);
  }

  // v1.2: تأكيد أنيق بهوية كنوز بدل confirm النظامي، بنفس مودال
  // تصفير التقدم. بيرجع Promise<boolean> ومبيغيّرش أي منطق بيانات.
  var confirmResolve = null;
  function openConfirm(opts) {
    return new Promise(function (resolve) {
      if (confirmResolve) confirmResolve(false);
      confirmResolve = resolve;
      $("#modal-title").textContent = opts.title || "متأكد؟";
      $("#modal-text").textContent = opts.text || "";
      var btn = $("#modal-confirm");
      btn.textContent = opts.confirmLabel || "أيوه، كمّل";
      btn.className = opts.danger === false ? "btn-primary btn-gold" : "btn-danger";
      $("#modal-cancel").textContent = opts.cancelLabel || "إلغاء";
      $("#modal-backdrop").hidden = false;
      try { $("#modal-cancel").focus(); } catch (e) { /* تجاهل */ }
    });
  }
  function closeConfirm(result) {
    $("#modal-backdrop").hidden = true;
    if (confirmResolve) {
      var resolve = confirmResolve;
      confirmResolve = null;
      resolve(!!result);
    }
  }

  // ---- v2.7: اختيارات بهوية كنوز بدل عناصر نظام أندرويد ----
  // العنصر الأصلي يفضل في DOM مخفيًا عشان كل منطق القراءة والأحداث
  // يفضل زي ما هو، واللي الطالب يشوفه ويدوسه زر/مفتاح كحلي ودهبي
  // يفتح bottom sheet. لا قائمة رمادية ولا checkbox بني ولا منتقي وقت نظامي.
  var kzSheetState = null;
  function kzLabelFor(el) {
    if (el.id) {
      var lab = document.querySelector('label[for="' + el.id + '"]');
      if (lab) return lab.textContent.trim().replace(/\s+/g, " ");
    }
    var wrap = el.closest ? el.closest("label") : null;
    if (wrap) return wrap.textContent.trim().replace(/\s+/g, " ");
    return el.getAttribute("aria-label") || el.name || "اختر";
  }
  function kzFire(el) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function kzCloseSheet() {
    var back = document.getElementById("kz-sheet-backdrop");
    if (back) back.remove();
    document.body.classList.remove("kz-sheet-open");
    kzSheetState = null;
  }
  function kzOpenSheet(title, bodyHtml, onMount) {
    kzCloseSheet();
    var back = document.createElement("div");
    back.id = "kz-sheet-backdrop";
    back.className = "kz-sheet-backdrop";
    back.innerHTML = '<div class="kz-sheet" role="dialog" aria-modal="true" ' +
      'aria-label="' + esc(title) + '"><div class="kz-sheet-grab" aria-hidden="true"></div>' +
      '<div class="kz-sheet-head"><strong>' + esc(title) + '</strong>' +
      '<button type="button" class="kz-sheet-close" aria-label="إغلاق">✕</button></div>' +
      '<div class="kz-sheet-body">' + bodyHtml + "</div></div>";
    document.body.appendChild(back);
    document.body.classList.add("kz-sheet-open");
    kzSheetState = { backdrop: back };
    back.addEventListener("click", function (e) {
      if (e.target === back || e.target.closest(".kz-sheet-close")) kzCloseSheet();
    });
    if (onMount) onMount(back.querySelector(".kz-sheet-body"), back);
    var first = back.querySelector(".kz-option.selected") ||
      back.querySelector("button:not(.kz-sheet-close), input");
    if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
    return back;
  }
  function kzEnhanceSelect(sel) {
    if (!sel || sel.dataset.kzEnhanced) return;
    sel.dataset.kzEnhanced = "1";
    sel.classList.add("kz-native-hidden");
    sel.setAttribute("aria-hidden", "true");
    sel.tabIndex = -1;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kz-select-btn";
    btn.setAttribute("aria-haspopup", "listbox");
    if (sel.id) btn.dataset.kzFor = sel.id;
    sel.parentNode.insertBefore(btn, sel.nextSibling);
    function sync() {
      var opt = sel.options[sel.selectedIndex];
      btn.innerHTML = '<span class="kz-select-text">' +
        esc(opt ? opt.textContent.trim() : "اختر") +
        '</span><span class="kz-select-chev" aria-hidden="true">⌄</span>';
      btn.disabled = !!sel.disabled;
      btn.setAttribute("aria-label", kzLabelFor(sel) + ": " +
        (opt ? opt.textContent.trim() : ""));
    }
    sel._kzSync = sync;
    sel.addEventListener("change", sync);
    new MutationObserver(sync).observe(sel,
      { childList: true, attributes: true, attributeFilter: ["disabled"] });
    btn.addEventListener("click", function () {
      var opts = Array.prototype.slice.call(sel.options);
      var searchable = opts.length > 8;
      var html = (searchable
        ? '<input type="search" class="kz-sheet-search" placeholder="دوّر هنا…" aria-label="بحث في الاختيارات">'
        : "") + '<div class="kz-options" role="listbox">' + opts.map(function (o, i) {
          return '<button type="button" class="kz-option' +
            (i === sel.selectedIndex ? " selected" : "") +
            '" role="option" aria-selected="' + (i === sel.selectedIndex) +
            '" data-kz-index="' + i + '"' + (o.disabled ? " disabled" : "") +
            '><span>' + esc(o.textContent.trim()) + '</span>' +
            '<span class="kz-option-check" aria-hidden="true">✓</span></button>';
        }).join("") + "</div>";
      kzOpenSheet(kzLabelFor(sel), html, function (body) {
        var search = body.querySelector(".kz-sheet-search");
        if (search) search.addEventListener("input", function () {
          var q = search.value.trim();
          body.querySelectorAll(".kz-option").forEach(function (b) {
            b.hidden = !!q && b.textContent.indexOf(q) === -1;
          });
        });
        body.querySelectorAll(".kz-option").forEach(function (b) {
          b.addEventListener("click", function () {
            sel.selectedIndex = +b.getAttribute("data-kz-index");
            kzCloseSheet();
            sync();
            kzFire(sel);
            try { btn.focus({ preventScroll: true }); } catch (e) {}
          });
        });
        var selected = body.querySelector(".kz-option.selected");
        if (selected) selected.scrollIntoView({ block: "center" });
      });
    });
    sync();
  }
  function kzEnhanceCheck(input) {
    if (!input || input.dataset.kzEnhanced) return;
    input.dataset.kzEnhanced = "1";
    input.classList.add("kz-native-hidden");
    input.setAttribute("aria-hidden", "true");
    input.tabIndex = -1;
    var label = kzLabelFor(input);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kz-check-btn";
    btn.setAttribute("role", input.type === "radio" ? "radio" : "switch");
    if (input.id) btn.dataset.kzFor = input.id;
    input.parentNode.insertBefore(btn, input.nextSibling);
    function sync() {
      btn.classList.toggle("on", !!input.checked);
      btn.setAttribute("aria-checked", String(!!input.checked));
      btn.setAttribute("aria-label", label);
      btn.disabled = !!input.disabled;
      btn.innerHTML = '<span class="kz-check-track" aria-hidden="true">' +
        '<span class="kz-check-thumb">' + (input.checked ? "✓" : "") +
        '</span></span><span class="kz-check-label">' + esc(label) + "</span>";
    }
    input._kzSync = sync;
    input.addEventListener("change", sync);
    btn.addEventListener("click", function () {
      if (input.type === "radio") {
        if (input.checked) return;
        input.checked = true;
      } else {
        input.checked = !input.checked;
      }
      sync();
      kzFire(input);
      if (input.type === "radio" && input.name) {
        document.querySelectorAll('input[type="radio"][name="' + input.name + '"]')
          .forEach(function (r) { if (r._kzSync) r._kzSync(); });
      }
    });
    // اللابل الأصلي اللي حوالين العنصر يفضل شغال بالدوس عليه.
    var wrap = input.closest ? input.closest("label") : null;
    if (wrap) {
      wrap.classList.add("kz-check-wrap");
      wrap.style.fontSize = "0";
      wrap.addEventListener("click", function (e) {
        if (e.target === btn || btn.contains(e.target)) return;
        e.preventDefault();
        btn.click();
      });
    }
    sync();
  }
  function kzFmtTimeValue(v) {
    var parts = String(v || "").split(":");
    if (parts.length < 2) return "اختر المعاد";
    var h = +parts[0], m = +parts[1] || 0;
    var suffix = h < 12 ? "صباحًا" : "مساءً";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + suffix;
  }
  function kzEnhanceTime(input) {
    if (!input || input.dataset.kzEnhanced) return;
    input.dataset.kzEnhanced = "1";
    input.classList.add("kz-native-hidden");
    input.setAttribute("aria-hidden", "true");
    input.tabIndex = -1;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kz-select-btn kz-time-btn";
    if (input.id) btn.dataset.kzFor = input.id;
    input.parentNode.insertBefore(btn, input.nextSibling);
    function sync() {
      btn.innerHTML = '<span class="kz-select-text">' + esc(kzFmtTimeValue(input.value)) +
        '</span><span class="kz-select-chev" aria-hidden="true">◷</span>';
      btn.disabled = !!input.disabled;
    }
    input._kzSync = sync;
    input.addEventListener("change", sync);
    btn.addEventListener("click", function () {
      var parts = String(input.value || "19:00").split(":");
      var hour = Math.min(23, Math.max(0, +parts[0] || 0));
      var minute = Math.min(59, Math.max(0, +parts[1] || 0));
      function chips(values, current, attr, fmt) {
        return values.map(function (v) {
          return '<button type="button" class="kz-chip' + (v === current ? " selected" : "") +
            '" data-' + attr + '="' + v + '">' + fmt(v) + "</button>";
        }).join("");
      }
      var hours = []; for (var h = 0; h < 24; h++) hours.push(h);
      var mins = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
      if (mins.indexOf(minute) === -1) { mins.push(minute); mins.sort(function (a, b) { return a - b; }); }
      kzOpenSheet(kzLabelFor(input) || "اختر المعاد",
        '<div class="kz-time-preview" id="kz-time-preview"></div>' +
        '<div class="field-label">الساعة</div><div class="kz-chips" id="kz-hours">' +
        chips(hours, hour, "hour", function (v) {
          return (v % 12 === 0 ? 12 : v % 12) + (v < 12 ? " ص" : " م");
        }) + '</div><div class="field-label">الدقيقة</div><div class="kz-chips" id="kz-mins">' +
        chips(mins, minute, "minute", function (v) { return v < 10 ? "0" + v : "" + v; }) +
        '</div><div class="kz-sheet-actions"><button type="button" class="btn-ghost" data-kz-cancel>إلغاء</button>' +
        '<button type="button" class="btn-primary btn-gold" data-kz-ok>تمام، اختر المعاد</button></div>',
        function (body) {
          function preview() {
            body.querySelector("#kz-time-preview").textContent =
              kzFmtTimeValue((hour < 10 ? "0" : "") + hour + ":" + (minute < 10 ? "0" : "") + minute);
          }
          preview();
          body.querySelectorAll("[data-hour]").forEach(function (b) {
            b.addEventListener("click", function () {
              hour = +b.getAttribute("data-hour");
              body.querySelectorAll("[data-hour]").forEach(function (x) {
                x.classList.toggle("selected", x === b);
              });
              preview();
            });
          });
          body.querySelectorAll("[data-minute]").forEach(function (b) {
            b.addEventListener("click", function () {
              minute = +b.getAttribute("data-minute");
              body.querySelectorAll("[data-minute]").forEach(function (x) {
                x.classList.toggle("selected", x === b);
              });
              preview();
            });
          });
          body.querySelector("[data-kz-cancel]").addEventListener("click", kzCloseSheet);
          body.querySelector("[data-kz-ok]").addEventListener("click", function () {
            input.value = (hour < 10 ? "0" : "") + hour + ":" +
              (minute < 10 ? "0" : "") + minute;
            kzCloseSheet();
            sync();
            kzFire(input);
          });
        });
    });
    sync();
  }
  function kzFmtDateTimeValue(v) {
    if (!v) return "اختر التاريخ والساعة";
    var d = new Date(v);
    return isNaN(d.getTime()) ? v : fmtDateTime(d.getTime());
  }
  function kzEnhanceDateTime(input) {
    if (!input || input.dataset.kzEnhanced) return;
    input.dataset.kzEnhanced = "1";
    input.classList.add("kz-native-hidden");
    input.setAttribute("aria-hidden", "true");
    input.tabIndex = -1;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kz-select-btn kz-time-btn";
    if (input.id) btn.dataset.kzFor = input.id;
    input.parentNode.insertBefore(btn, input.nextSibling);
    function sync() {
      btn.innerHTML = '<span class="kz-select-text">' +
        esc(kzFmtDateTimeValue(input.value)) +
        '</span><span class="kz-select-chev" aria-hidden="true">◷</span>';
      btn.disabled = !!input.disabled;
    }
    input._kzSync = sync;
    input.addEventListener("change", sync);
    btn.addEventListener("click", function () {
      var base = input.value ? new Date(input.value) : new Date(Date.now() + 3600000);
      if (isNaN(base.getTime())) base = new Date(Date.now() + 3600000);
      var day = base.getDate(), month = base.getMonth() + 1,
          year = base.getFullYear(), hour = base.getHours(),
          minute = Math.round(base.getMinutes() / 5) * 5 % 60;
      var months = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو",
        "أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
      function numChips(values, current, attr, fmt) {
        return values.map(function (v) {
          return '<button type="button" class="kz-chip' + (v === current ? " selected" : "") +
            '" data-' + attr + '="' + v + '">' + fmt(v) + "</button>";
        }).join("");
      }
      function range(a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; }
      kzOpenSheet(kzLabelFor(input) || "اختر وقت الظهور",
        '<div class="kz-time-preview" id="kz-dt-preview"></div>' +
        '<div class="field-label">اليوم</div><div class="kz-chips" data-kz-group="day">' +
        numChips(range(1, 31), day, "day", String) + "</div>" +
        '<div class="field-label">الشهر</div><div class="kz-chips" data-kz-group="month">' +
        numChips(range(1, 12), month, "month", function (v) { return months[v - 1]; }) + "</div>" +
        '<div class="field-label">السنة</div><div class="kz-chips" data-kz-group="year">' +
        numChips(range(year - 1, year + 2), year, "year", String) + "</div>" +
        '<div class="field-label">الساعة</div><div class="kz-chips" data-kz-group="hour">' +
        numChips(range(0, 23), hour, "hour", function (v) {
          return (v % 12 === 0 ? 12 : v % 12) + (v < 12 ? " ص" : " م");
        }) + "</div>" +
        '<div class="field-label">الدقيقة</div><div class="kz-chips" data-kz-group="minute">' +
        numChips([0,5,10,15,20,25,30,35,40,45,50,55], minute, "minute",
          function (v) { return v < 10 ? "0" + v : "" + v; }) + "</div>" +
        '<div class="kz-sheet-actions"><button type="button" class="btn-ghost" data-kz-cancel>إلغاء</button>' +
        '<button type="button" class="btn-primary btn-gold" data-kz-ok>تمام، اختر الوقت</button></div>',
        function (body) {
          function value() {
            function pad(n) { return (n < 10 ? "0" : "") + n; }
            return year + "-" + pad(month) + "-" + pad(day) + "T" +
              pad(hour) + ":" + pad(minute);
          }
          function preview() {
            body.querySelector("#kz-dt-preview").textContent =
              kzFmtDateTimeValue(value());
          }
          preview();
          ["day", "month", "year", "hour", "minute"].forEach(function (name) {
            body.querySelectorAll("[data-" + name + "]").forEach(function (b) {
              b.addEventListener("click", function () {
                var v = +b.getAttribute("data-" + name);
                if (name === "day") day = v;
                if (name === "month") month = v;
                if (name === "year") year = v;
                if (name === "hour") hour = v;
                if (name === "minute") minute = v;
                body.querySelectorAll("[data-" + name + "]").forEach(function (x) {
                  x.classList.toggle("selected", x === b);
                });
                preview();
              });
            });
          });
          body.querySelector("[data-kz-cancel]").addEventListener("click", kzCloseSheet);
          body.querySelector("[data-kz-ok]").addEventListener("click", function () {
            input.value = value();
            kzCloseSheet();
            sync();
            kzFire(input);
          });
        });
    });
    sync();
  }
  function kzEnhanceControls(scope) {
    (scope || document).querySelectorAll("[data-kz-enhanced]").forEach(function (el) {
      if (el._kzSync) el._kzSync();
    });
    (scope || document).querySelectorAll(
      "select, input[type='checkbox'], input[type='radio'], " +
      "input[type='time'], input[type='datetime-local'], input[type='date']"
    ).forEach(function (el) {
      if (el.tagName === "SELECT") kzEnhanceSelect(el);
      else if (el.type === "checkbox" || el.type === "radio") kzEnhanceCheck(el);
      else if (el.type === "time") kzEnhanceTime(el);
      else kzEnhanceDateTime(el);
    });
  }
  // عناصر بتتولد مع كل رسم شاشة: راقب DOM وحوّل أي جديد فورًا.
  var kzObserver = new MutationObserver(function (mutations) {
    var needed = false;
    mutations.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType === 1 && (n.matches && n.matches(
          "select, input[type='checkbox'], input[type='radio'], input[type='time'], input[type='datetime-local']") ||
          (n.querySelector && n.querySelector(
            "select, input[type='checkbox'], input[type='radio'], input[type='time'], input[type='datetime-local']")))) {
          needed = true;
        }
      });
    });
    if (needed) kzEnhanceControls(document);
  });
  kzObserver.observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      kzEnhanceControls(document);
    });
  } else {
    kzEnhanceControls(document);
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && kzSheetState) kzCloseSheet();
  });
  window.addEventListener("hashchange", function () {
    if (kzSheetState) kzCloseSheet();
  });

  // ---- النطق: تسجيل بشري حر بيتنزّل عند الطلب (زي كلمات المحطات) ----
  var audioEl = null;
  function wordById(id) {
    for (var i = 0; i < DATA.words.length; i++) if (DATA.words[i].id === id) return DATA.words[i];
    return null;
  }
  function bindAudio() {
    audioEl = $("#word-audio");
    if (!audioEl) return;
    audioEl.addEventListener("ended", function () {
      if (typeof stationAudio !== "undefined" && stationAudio.word) {
        nextStationAudio(false);
      }
    });
    audioEl.addEventListener("error", function () {
      if (typeof stationAudio !== "undefined" && stationAudio.word &&
          audioEl.getAttribute("src")) {
        nextStationAudio(true);
      }
    });
  }
  // حالة المشغّل مكشوفة للاختبارات الآلية فقط.
  window.KonozAudioState = function () {
    return { word: (typeof stationAudio !== "undefined" && stationAudio.word) || null,
             rate: (typeof stationAudio !== "undefined" && stationAudio.rate) || 1,
             src: audioEl ? audioEl.getAttribute("src") : null,
             paused: audioEl ? audioEl.paused : true };
  };

  // ---- بطاقة كلمة قاموس (من محطات كتاب المستر، بمصدرها) ----
  function wordSourceTag(w) {
    return "المحطة " + w.station + " — " + w.stationTitleAr;
  }
  var dictStationStateCache = null;
  function dictStationState(n) {
    if (!dictStationStateCache) {
      dictStationStateCache = {};
      Core.stationStates(DATA, effectiveStationProgress()).forEach(function (st) {
        dictStationStateCache[st.n] = st;
      });
    }
    return dictStationStateCache[n] || null;
  }
  function pronHtml(word, cls) {
    var pron = Core.arabicPronunciation(word);
    return pron ? '<div class="word-pron' + (cls ? " " + cls : "") +
      '" aria-label="النطق بالعربي تقريبًا ' + esc(pron) + '">' +
      '<span class="word-pron-label">النطق</span> ' + esc(pron) + "</div>" : "";
  }
  function wordCard(w) {
    var fav = state.favorites.indexOf(w.id) !== -1;
    var st = dictStationState(w.station);
    var stMeta = !st ? { label: "", cls: "" }
      : st.status === "done" ? { label: "محطتها مخلّصة ✓", cls: "done" }
      : st.accessible ? { label: "محطتها مفتوحة", cls: "open" }
      : { label: "محطتها مقفولة 🔒", cls: "locked" };
    var wordLenCls = w.word.length > 18 ? " word-en-xl" : w.word.length > 12 ? " word-en-long" : "";
    return '<article class="word-card word-card-v26" data-word-id="' + esc(w.id) +
      '" data-station="' + w.station + '">' +
      '<div class="word-head"><div class="word-main">' +
        '<div class="word-en' + wordLenCls + '" dir="ltr">' + esc(w.word) + '</div>' +
        pronHtml(w.word) +
        '<div class="word-meaning">' + esc(w.meaning) + "</div>" +
        (w.extra ? '<div class="word-extra"><span class="ltr">' + esc(w.extra) +
          "</span></div>" : "") +
      "</div>" +
      '<div class="word-actions">' +
        '<button class="icon-btn speak-btn" data-station-speak="' + esc(w.word) +
        '" data-rate="1" aria-label="اسمع نطق ' + esc(w.word) + ' بصوت بشري">' +
        ICONS.speaker + "</button>" +
        '<button class="slow-btn" data-station-speak="' + esc(w.word) +
        '" data-rate="0.65" aria-label="اسمع نطق ' + esc(w.word) + ' ببطء">ببطء</button>' +
        '<button class="icon-btn fav-btn' + (fav ? " fav-on" : "") +
        '" data-fav="' + esc(w.id) + '" aria-label="مفضلة ' + esc(w.word) +
        '" aria-pressed="' + fav + '">' + (fav ? ICONS.starFill : ICONS.star) +
        "</button>" +
      "</div></div>" +
      '<div class="word-foot"><div class="word-meta"><span class="meta-tag">' + esc(wordSourceTag(w)) +
      '</span><span class="meta-tag">' + esc(w.group) + "</span>" +
      (stMeta.label ? '<span class="meta-tag dict-station-status status-' + stMeta.cls + '">' +
        stMeta.label + "</span>" : "") + "</div>" +
      '<button type="button" class="dict-go-station" data-go-station="' + w.station +
      '">محطتها ' + w.station + ' ‹</button></div>' +
    "</article>";
  }
  function bindWordCards(container) {
    bindStationSpeak(container);
    container.querySelectorAll("[data-go-station]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = +b.getAttribute("data-go-station");
        var st = dictStationState(n);
        if (st && st.accessible) location.hash = "station/" + n;
        else {
          toast("المحطة " + n + " لسه مقفولة للتصفح — بس تقدر تدوّر على أي كلمة منها في بحث القاموس.");
          nav("stations");
        }
      });
    });
    container.querySelectorAll("[data-fav]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-fav");
        state.favorites = Core.toggleIn(state.favorites, id);
        saveState();
        var on = state.favorites.indexOf(id) !== -1;
        $all('[data-fav="' + id + '"]').forEach(function (btn) {
          btn.classList.toggle("fav-on", on);
          btn.setAttribute("aria-pressed", on);
          btn.innerHTML = on ? ICONS.starFill : ICONS.star;
        });
        toast(on ? "اتضافت للمفضلة." : "اتشالت من المفضلة.");
        if (currentView === "dictionary" && $("#dict-fav-only").checked) renderDictionary();
        if (currentView === "home") renderProgress($("#home-progress"));
        if (currentView === "detail" && detailKind === "favorites") renderDetail();
      });
    });
  }

  // ---- التقدم ----
  function progressHtml() {
    var gsum2 = Core.grammarSummary(DATA, state);
    var done = gsum2.doneCount;
    var fs = Core.flashStats(accessibleDictWords(), "all", state.flashcards);
    function cell(dest, num, label) {
      return '<button type="button" class="progress-cell" data-home-dest="' + dest +
        '" aria-label="افتح ' + label + '"><span class="progress-num">' + num +
        '</span><span class="progress-label">' + label +
        '</span><span class="cell-chev" aria-hidden="true">‹</span></button>';
    }
    return cell("detail/lessons-done", done + '<span class="of"> / ' + gsum2.total + "</span>", "مراحل قواعد مكتملة") +
      cell("detail/favorites", visibleFavoriteIds().length, "كلمات مفضلة") +
      cell("detail/trainings", state.quizAttempts, "تدريبات سريعة") +
      cell("detail/known", fs.known + '<span class="of"> / ' + fs.total + "</span>", "كلمات أعرفها") +
      cell("detail/learning", fs.learning, "لسه بحفظها") +
      cell("mistakes", state.mistakes.length, "في بنك أخطائي");
  }
  function bindHomeDest(container) {
    if (!container) return;
    container.querySelectorAll("[data-home-dest]").forEach(function (b) {
      b.addEventListener("click", function () {
        var dest = b.getAttribute("data-home-dest");
        if (dest.indexOf("detail/") === 0) openDetail(dest.slice(7));
        else nav(dest);
      });
    });
  }
  function renderProgress(el) { if (el) { el.innerHTML = progressHtml(); bindHomeDest(el); } }

  function renderReviewSummary(prefix) {
    var fs = Core.flashStats(accessibleDictWords(), "all", state.flashcards);
    var sub = $("#" + prefix + "-flash-sub");
    if (sub) {
      sub.textContent = "كلمات قاموس المحطات: أعرفها " + fs.known + " من " + fs.total +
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

  // ---- v1.6: تفاصيل عناصر الرئيسية (كل عنصر يدوس يفتح تفاصيله) ----
  var detailKind = "stations-done";
  function openDetail(kind) {
    detailKind = kind;
    if (location.hash !== "#detail/" + kind) location.hash = "detail/" + kind;
    else { show("detail"); renderDetail(); }
  }
  function detailEmpty(big, small, btnLabel, dest) {
    return '<div class="empty-state"><div class="big">' + big + "</div><p>" + small +
      '</p><button type="button" class="btn-primary btn-gold detail-cta" data-detail-dest="' +
      dest + '">' + btnLabel + "</button></div>";
  }
  function bindDetailBody(body) {
    bindWordCards(body);
    body.querySelectorAll("[data-detail-dest]").forEach(function (b) {
      b.addEventListener("click", function () {
        var d = b.getAttribute("data-detail-dest");
        if (d.indexOf("station/") === 0 || d.indexOf("lesson/") === 0) location.hash = d;
        else if (d.indexOf("detail/") === 0) openDetail(d.slice(7));
        else nav(d);
      });
    });
  }
  function renderDetail() {
    var title = $("#detail-title"), sub = $("#detail-sub"), body = $("#detail-body");
    if (!body) return;
    var kind = detailKind;
    if (kind === "stations-done") {
      var states = Core.stationStates(DATA, effectiveStationProgress());
      var done = states.filter(function (st) { return st.status === "done"; });
      var sum = Core.stationSummary(DATA, effectiveStationProgress());
      title.textContent = "محطات خلّصتها";
      sub.textContent = "خلّصت " + done.length + " من 100 محطة. دوس على أي محطة عشان تفتحها وتراجع كلماتها.";
      body.innerHTML = done.length ? done.map(function (st) {
        return '<button type="button" class="detail-row" data-detail-dest="station/' + st.n + '">' +
          '<span class="station-num">' + st.n + "</span>" +
          '<span class="detail-row-main"><strong>المحطة ' + st.n + " — " + esc(st.titleAr) +
          '</strong><small><span class="ltr">' + esc(st.titleEn) + "</span> · " +
          st.wordCount + " كلمة · محاولات: " + st.attempts + "</small></span>" +
          '<span class="status-tag status-done">خلصت ✓ ' + st.bestPercent + "٪</span></button>";
      }).join("") : detailEmpty("لسه ما خلّصتش محطة",
        "محطتك الحالية هي المحطة " + sum.current + ". ذاكر كلماتها وامتحن عليها، والنجاح من " +
        sum.passPercent + "٪ بيفتح اللي بعدها ويضيفها هنا بدرجتها.",
        "افتح محطتك الحالية", "station/" + sum.current);
    } else if (kind === "lessons-done") {
      var gstates = Core.grammarStates(DATA, grammarStateForUi());
      var doneUnits = gstates.filter(function (u) { return u.passed; });
      var curUnit = Core.currentGrammarUnit(DATA, grammarStateForUi());
      title.textContent = "مراحل القواعد المكتملة";
      sub.textContent = "خلّصت " + doneUnits.length + " من " + gstates.length +
        " مرحلة (دروس + Practise). دوس على أي مرحلة عشان تفتحها.";
      body.innerHTML =
        (doneUnits.length ? doneUnits.map(function (u) {
          return '<button type="button" class="detail-row" data-detail-dest="lesson/' + esc(u.id) + '">' +
            '<span class="station-num">' + (u.kind === "practice" ? "★" : u.n) + "</span>" +
            '<span class="detail-row-main"><strong>' + esc(u.titleAr) +
            '</strong><small><span class="ltr">' + esc(u.title) + "</span> · " +
            esc(partLabel(u.part)) + " · " + u.questionCount + " سؤال</small></span>" +
            '<span class="status-tag status-done">خلصت ✓ ' + u.bestPercent + "٪</span></button>";
        }).join("")
          : detailEmpty("لسه ما خلّصتش مرحلة قواعد",
              "ابدأ من الدرس الأول واجمع حد النجاح عشان تفتح اللي بعده.",
              "روح لخريطة المراحل", "grammar")) +
        (curUnit && curUnit.status !== "done"
          ? '<h2 class="section-title">مرحلتك الحالية</h2>' +
            '<button type="button" class="detail-row" data-detail-dest="lesson/' + esc(curUnit.id) + '">' +
            '<span class="detail-row-main"><strong>' + esc(curUnit.titleAr) +
            '</strong><small>' + esc(partLabel(curUnit.part)) + " · " + curUnit.questionCount +
            ' سؤال</small></span><span class="status-tag status-progress">الحالية ▶</span></button>'
          : "");
    } else if (kind === "favorites" || kind === "known" || kind === "learning") {
      var words = accessibleDictWords().filter(function (w) {
        if (kind === "favorites") return state.favorites.indexOf(w.id) !== -1;
        var e = state.flashcards[w.id];
        return e && e.last === (kind === "known" ? "known" : "learning");
      });
      var labels = {
        favorites: ["كلماتي المفضلة", "كلمات علّمت عليها بنجمة. اسمع نطقها البشري، أو شيل النجمة عشان تتشال من هنا."],
        known: ["كلمات أعرفها", "كلمات قلت عليها «أعرفها» في الفلاش كاردز. اسمع نطقها وعلّم مفضلتك منها."],
        learning: ["لسه بحفظها", "كلمات لسه بتتعلمها في الفلاش كاردز. راجعها لحد ما تبقى «أعرفها»."]
      };
      title.textContent = labels[kind][0];
      sub.textContent = words.length + " كلمة. " + labels[kind][1];
      var shown = words.slice(0, 200);
      body.innerHTML = words.length
        ? shown.map(wordCard).join("") +
          (words.length > shown.length
            ? '<p class="muted-note">بيعرض أول ' + shown.length + " من " + words.length +
              " كلمة. كمّل مراجعة من الفلاش كاردز أو ابحث في القاموس.</p>" +
              '<button type="button" class="btn-primary btn-gold detail-cta" data-detail-dest="flashcards">راجع بالفلاش كاردز</button>'
            : '<button type="button" class="btn-primary detail-cta" data-detail-dest="flashcards">راجع بالفلاش كاردز</button>')
        : detailEmpty(kind === "favorites" ? "مفيش كلمات مفضلة لسه"
              : kind === "known" ? "لسه ما علّمتش كلمة «أعرفها»" : "مفيش كلمات لسه بتحفظها",
            kind === "favorites"
              ? "دوس نجمة أي كلمة في القاموس أو المحطات وهتتجمع هنا بنطقها."
              : "افتح الفلاش كاردز وقيّم كل كلمة: أعرفها أو لسه بحفظها، وهتتجمع هنا.",
            kind === "favorites" ? "افتح القاموس" : "افتح الفلاش كاردز",
            kind === "favorites" ? "dictionary" : "flashcards");
    } else if (kind === "word-day") {
      var wod = Core.dictionaryWordOfDay(DATA, new Date(), wordEdits, effectiveStationProgress());
      title.textContent = "كلمة اليوم";
      sub.textContent = "كلمة النهاردة من قاموس محطات مستر خالد الباز، بنطقها البشري ومصدرها.";
      body.innerHTML = wod ? '<div class="wod-detail">' + wordCard(wod) + "</div>" +
        '<button type="button" class="btn-primary btn-gold detail-cta" data-detail-dest="station/' +
        wod.station + '">افتح المحطة ' + wod.station + " اللي جت منها</button>" +
        '<button type="button" class="btn-primary detail-cta" data-detail-dest="dictionary">ابحث في القاموس</button>' +
        '<button type="button" class="btn-ghost detail-cta" data-detail-dest="detail/favorites">كلماتي المفضلة</button>'
        : detailEmpty("مفيش كلمة يوم النهاردة", "ارجع للرئيسية وكمّل محطتك.", "الرئيسية", "home");
    } else if (kind === "trainings") {
      var r = Core.progressReport(DATA, state, new Date());
      title.textContent = "تدريباتي السريعة";
      sub.textContent = "عملت " + state.quizAttempts + " تدريب سريع لحد دلوقتي.";
      body.innerHTML =
        '<div class="card"><h2 class="card-title">ملخص تدريبك</h2>' +
        "<p>تدريبات سريعة: <strong>" + state.quizAttempts + "</strong> · " +
        "محاولات امتحانات: <strong>" + r.exams.attempts + "</strong>" +
        (r.exams.attempts ? " · أفضل امتحان: <strong>" + r.exams.bestPercent + "٪</strong>" : "") +
        " · في بنك أخطائي: <strong>" + state.mistakes.length + "</strong></p>" +
        '<button type="button" class="btn-primary btn-gold detail-cta" data-detail-dest="grammar">تدرّب على دروس القواعد</button>' +
        '<button type="button" class="btn-primary detail-cta" data-detail-dest="exams">امتحانات المستر ونتائجي</button>' +
        '<button type="button" class="btn-ghost detail-cta" data-detail-dest="mistakes">راجع بنك أخطائي</button></div>';
    } else {
      title.textContent = "التفاصيل";
      sub.textContent = "";
      body.innerHTML = detailEmpty("العنصر ده مش موجود", "ارجع للرئيسية واختار عنصر تاني.", "الرئيسية", "home");
    }
    bindDetailBody(body);
    stagger(body);
  }

  // ---- الرئيسية ----
  function renderHomeOwner() {
    var el = $("#home-owner");
    if (!el) return;
    if (!isOwnerMode()) { el.innerHTML = ""; return; }
    var o = state.owner;
    el.innerHTML =
      '<div class="owner-home-card">' +
      (o.photo ? '<img class="owner-home-photo" src="' + esc(o.photo) + '" alt="">'
               : '<div class="student-avatar owner-avatar" aria-hidden="true">' +
                 esc((o.displayName || "م").charAt(0)) + "</div>") +
      "<div class=\"owner-home-main owner-main-pad\"><h2>أهلًا بيك يا مالك كنوز" +
      (o.displayName ? "، " + esc(o.displayName) : "") + "</h2>" +
      "<p>داشبوردك جوه التطبيق: تابع كل طالب واسمه وكوده وامتحاناته اللي فاتت وتقدمه، " +
      "وافتح محطة أو حدد حد نجاح أو احظر أو انشر امتحان محطة. " +
      "وتصفحك هنا معاينة طالب منفصلة تمامًا.</p>" +
      '<img class="owner-logo" src="logo-mark.jpg" alt="شعار كنوز الرسمي">' +
      '<div class="owner-home-actions">' +
      '<button class="btn-primary btn-gold" id="home-owner-dashboard">افتح داشبورد المالك</button>' +
      '<button class="btn-ghost" id="home-owner-preview">عاين كطالب</button>' +
      "</div></div></div>";
    $("#home-owner-dashboard").addEventListener("click", function () { nav("owner"); });
    $("#home-owner-preview").addEventListener("click", function () { nav("stations"); });
  }
  function renderHome() {
    renderOwnerChrome();
    if (isOwnerMode()) {
      $("#home-greeting").textContent = "أهلًا بيك يا مالك كنوز" +
        (state.owner.displayName ? "، " + state.owner.displayName.split(" ")[0] : "");
      $("#home-hero-sub").textContent =
        "إنت داخل بوضع المالك. الداشبورد لمتابعة طلابك، وباقي التطبيق معاينة طالب منفصلة ما بتترفعش كطالب.";
      $("#home-grade-label").textContent = "مرحلة المعاينة";
    } else {
      $("#home-greeting").textContent = state.name
        ? "أهلًا بيك يا " + state.name.split(" ")[0] + " في كنوز"
        : "أهلًا بيك في كنوز";
      $("#home-hero-sub").textContent =
        "قاموس وقواعد وتدريب سريع لطلاب الثانوي والإعدادي، في مكان واحد.";
      $("#home-grade-label").textContent = "مرحلتك الدراسية";
    }
    renderHomeOwner();
    var picker = $("#grade-picker");
    if (isOwnerMode()) {
      // معاينة المالك بس اللي تقدر تبدّل مرحلة المعاينة بحرية.
      picker.innerHTML = DATA.grades.map(function (g) {
        return '<button class="chip' + (state.grade === g.id ? " active" : "") +
          '" data-grade="' + g.id + '">' + esc(g.label) + "</button>";
      }).join("");
      picker.querySelectorAll("[data-grade]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.grade = b.getAttribute("data-grade");
          saveState();
          grammarFilter.part = "all";
          renderHome();
          toast("مرحلة المعاينة بقت: " + gradeLabel(state.grade) + ".");
        });
      });
    } else if (state.profile && Core.isStage(state.profile.grade)) {
      // الطالب: مرحلته للعرض بس، مقفولة من التسجيل.
      state.grade = state.profile.grade;
      picker.innerHTML = '<button type="button" class="chip active stage-locked-chip" ' +
        'data-locked-grade="' + esc(state.profile.grade) +
        '" aria-label="مرحلتك ' + esc(gradeLabel(state.profile.grade)) +
        ' — افتح حسابي">' + esc(gradeLabel(state.profile.grade)) + "</button>";
      picker.querySelector("[data-locked-grade]").addEventListener("click",
        function () { nav("account"); });
    } else {
      picker.innerHTML = '<span class="chip">هتختار مرحلتك عند التسجيل</span>';
    }
    $("#grade-note").textContent = isOwnerMode()
      ? "دي مرحلة المعاينة بس (" + gradeLabel(state.grade) + ")، ومش مرحلة طالب ولا بتتحفظ في ملف طالب."
      : state.profile
        ? "مرحلتك مقفولة بعد التسجيل، وتغييرها من المالك/المستر بس."
        : "هتختار مرحلتك مرة واحدة عند التسجيل، وبعدها هتتقفل وتغييرها من المالك/المستر بس.";
    var wod = Core.dictionaryWordOfDay(DATA, new Date(), wordEdits, effectiveStationProgress());
    var wodEl = $("#word-of-day");
    wodEl.innerHTML = wod ? wordCard(wod) +
      '<button type="button" class="wod-open" id="wod-open">افتح بطاقة كلمة اليوم كاملة' +
      '<span aria-hidden="true">‹</span></button>' : "";
    bindWordCards(wodEl);
    if (wod) {
      $("#wod-open").addEventListener("click", function () { openDetail("word-day"); });
      var wodCard = wodEl.querySelector(".word-card");
      if (wodCard) {
        wodCard.classList.add("tappable");
        wodCard.addEventListener("click", function (ev) {
          if (ev.target.closest("button")) return;
          openDetail("word-day");
        });
      }
    }
    renderReviewSummary("home");
    renderHomeStats();
    renderHomePaths();
    renderHomeStations();
    renderHomeHomework();
    renderHomeProgressCard();
    renderProgress($("#home-progress"));
    renderNotifBadge();
    fetchAnnouncements(false);
    stagger($("#view-home .quick-grid"));
    stagger($("#view-home .review-grid"));
  }



  function renderHomePaths() {
    var el = $("#home-paths");
    if (!el) return;
    var sum = Core.stationSummary(DATA, effectiveStationProgress());
    var g = Core.grammarSummary(DATA, state);
    var openWords = accessibleDictWords().length;
    function path(dest, icon, cls, title, sub, done, total) {
      var pct = total ? Math.min(100, Math.round(done * 100 / total)) : 0;
      return '<button type="button" class="home-path home-path-compact ' + cls +
        '" data-home-path="' + dest + '" aria-label="افتح ' + title + '">' +
        '<span class="home-path-ic">' + icon + '</span>' +
        '<span class="home-path-main"><strong>' + title + '</strong><small>' + sub + '</small></span>' +
        '<span class="home-path-num">' + done + '<small>/' + total + '</small></span>' +
        '<span class="cell-chev" aria-hidden="true">‹</span></button>';
    }
    el.innerHTML =
      '<div class="home-paths-head"><h2>مساراتك</h2></div>' +
      '<div class="home-paths-grid">' +
      path("stations", ICONS.stations, "path-stations", "محطات القاموس",
        "المحطة الحالية " + sum.current, sum.doneCount, 100) +
      path("grammar", ICONS.grammar, "path-grammar", "دروس القواعد",
        "الحالية درس " + g.current, g.lessonsDoneCount, g.lessonsTotal) +
      path("practice", ICONS.practice || ICONS.flashcards, "path-practice", "Practise",
        "الحالية محطة " + g.practiceCurrent, g.practiceDoneCount, g.practiceTotal) +
      path("exams", ICONS.exams, "path-exams", "امتحانات المستر",
        "امتحانات المستر ونتائجك", ((state.stations && state.stations.attempts) || []).filter(function (a) { return a.examType === "teacher"; }).length, Math.max(1, ((state.stations && state.stations.attempts) || []).filter(function (a) { return a.examType === "teacher"; }).length)) +
      '</div>';
    el.querySelectorAll("[data-home-path]").forEach(function (b) {
      b.addEventListener("click", function () { nav(b.getAttribute("data-home-path")); });
    });
  }
  // شريط ملخص الرئيسية: محطات مخلّصة + كلمات أعرفها + سلسلة مذاكرة.
  function renderHomeStats() {
    var el = $("#home-stats");
    if (!el) return;
    var sum = Core.stationSummary(DATA, effectiveStationProgress());
    var fs = Core.flashStats(accessibleDictWords(), "all", state.flashcards);
    var streak = Core.streakDays(state.activityDays, new Date());
    function stat(dest, num, label) {
      return '<button type="button" class="home-stat" data-home-dest="' + dest +
        '" aria-label="افتح ' + label + '"><span class="home-stat-num">' + num +
        '</span><span class="home-stat-label">' + label +
        '</span><span class="cell-chev" aria-hidden="true">‹</span></button>';
    }
    el.innerHTML =
      stat("detail/stations-done",
        '<span dir="ltr">' + sum.doneCount + '<span class="of"> / 100</span></span>',
        "محطة خلّصتها") +
      stat("detail/known", fs.known, "كلمة أعرفها") +
      stat("progress", streak,
        streak === 1 ? "يوم سلسلة مذاكرة" : "أيام سلسلة مذاكرة");
    bindHomeDest(el);
  }
  // ---- بحث الرئيسية (كلمات + محطات + دروس) + نطق من البحث ----
  function renderHomeSearch() {
    var input = $("#home-search"), box = $("#home-search-results");
    var clear = $("#home-search-clear");
    if (!input || !box) return;
    var q = input.value.trim();
    if (clear) clear.hidden = !q;
    if (q.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
    var res = Core.homeSearch(DATA, DICT_WORDS, q, 8);
    var html = "";
    if (res.words.length) {
      html += '<div class="home-search-group">كلمات القاموس</div>' +
        res.words.map(function (w) {
          return '<button type="button" class="home-search-row" data-search-word="' +
            esc(w.id) + '" data-search-station="' + w.station + '">' +
            '<span class="ltr"><strong>' + esc(w.word) + "</strong></span>" +
            '<span class="home-search-pron">' + esc(Core.arabicPronunciation(w.word)) + "</span>" +
            "<span>" + esc(w.meaning) + "</span>" +
            '<span class="home-search-meta">المحطة ' + w.station +
            (dictStationState(w.station) && !dictStationState(w.station).accessible
              ? " · مقفولة 🔒" : "") + "</span>" +
            '<span class="search-speak" role="button" tabindex="0" ' +
            'data-search-speak="' + esc(w.word) + '" aria-label="اسمع نطق ' +
            esc(w.word) + ' بصوت بشري">' + ICONS.speaker + "</span></button>";
        }).join("");
    }
    if (res.stations.length) {
      html += '<div class="home-search-group">المحطات</div>' +
        res.stations.map(function (st) {
          return '<button type="button" class="home-search-row" data-search-station-open="' +
            st.n + '"><span><strong>المحطة ' + st.n + " — " + esc(st.titleAr) +
            '</strong></span><span class="ltr">' + esc(st.titleEn) + "</span></button>";
        }).join("");
    }
    if (res.lessons.length) {
      html += '<div class="home-search-group">دروس القواعد</div>' +
        res.lessons.map(function (l) {
          return '<button type="button" class="home-search-row" data-search-lesson="' +
            esc(l.id) + '"><span><strong>' + esc(l.titleAr) + "</strong></span>" +
            '<span class="ltr">' + esc(l.title) + "</span>" +
            '<span class="home-search-meta">درس ' + l.n + ' · ' + esc(partLabel(l.part)) +
            "</span></button>";
        }).join("");
    }
    box.innerHTML = html ||
      '<div class="home-search-empty">مفيش نتيجة لـ«' + esc(q) +
      "». جرّب كلمة تانية بالإنجليزي أو العربي.</div>";
    box.hidden = false;
    box.querySelectorAll("[data-search-speak]").forEach(function (sp) {
      function speakFromSearch(ev) {
        ev.stopPropagation();
        ev.preventDefault();
        playStationWord(sp.getAttribute("data-search-speak"), 1);
      }
      sp.addEventListener("click", speakFromSearch);
      sp.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") speakFromSearch(ev);
      });
    });
    box.querySelectorAll("[data-search-word]").forEach(function (b) {
      b.addEventListener("click", function () {
        // الكلمة تفتح في القاموس ببحثها، ومحطتها باينة في بطاقتها.
        var w = DICT_BY_ID[b.getAttribute("data-search-word")];
        nav("dictionary");
        var search = $("#dict-search");
        if (search && w) {
          search.value = w.word;
          dictFilter.shown = 60;
          renderDictionary();
        }
      });
    });
    box.querySelectorAll("[data-search-station-open]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = +b.getAttribute("data-search-station-open");
        var st = stationStateOf(n);
        if (st && st.imported && st.accessible) location.hash = "station/" + n;
        else {
          nav("stations");
          toast(st && !st.imported
            ? "المحطة " + n + " كلماتها لسه بتتجهز."
            : "المحطة " + n + " لسه مقفولة، كمّل محطتك الحالية الأول.");
        }
      });
    });
    box.querySelectorAll("[data-search-lesson]").forEach(function (b) {
      b.addEventListener("click", function () {
        location.hash = "lesson/" + b.getAttribute("data-search-lesson");
      });
    });
  }

  // ---- v2.4: القواعد مراحل متسلسلة ذي القاموس + Practise + ملاحق ----
  var PART_LABELS = { basics: "الأساسيات", skills: "مهارات",
    advanced: "متقدم", practice: "Practise — تدريب عام", appendix: "ملاحق مرجعية" };
  function partLabel(part) { return PART_LABELS[part] || "قواعد"; }
  var grammarFilter = { part: "all", query: "", track: "lessons" };
  function lessonPagesLabel(l) {
    if (!l.pages || !l.pages.length) return "";
    return l.pages[0] === l.pages[1] ? "صفحة " + l.pages[0] + " من الكتاب"
      : "من صفحة " + l.pages[0] + " لصفحة " + l.pages[1] + " في الكتاب";
  }
  function grammarStateForUi() {
    if (!isOwnerMode()) return state;
    var copy = {};
    Object.keys(state).forEach(function (k) { copy[k] = state[k]; });
    var g = Core.sanitizeGrammarProgress(state.grammar);
    g.adminUnlockThrough = 200; g.practiceAdminUnlockThrough = 100;
    copy.grammar = g;
    return copy;
  }
  function grammarUnitById(id) {
    var found = null;
    Core.grammarUnits(DATA).forEach(function (u) { if (u.id === id) found = u; });
    return found;
  }
  function grammarStatusMeta(st) {
    if (st.status === "done") return { label: "خلصت ✓", cls: "done", icon: "✓" };
    if (st.status === "current") return { label: "مرحلتك الحالية", cls: "current", icon: "▶" };
    if (st.status === "open") return { label: "مفتوحة", cls: "open", icon: "○" };
    return { label: "مقفولة 🔒", cls: "locked", icon: "🔒" };
  }
  function renderGrammar() {
    var uiState = grammarStateForUi();
    var states = Core.grammarStates(DATA, uiState);
    var sum = Core.grammarSummary(DATA, uiState);
    var totalQ = states.reduce(function (a, u) { return a + u.questionCount; }, 0);
    var pct = sum.total ? Math.round(sum.doneCount * 100 / sum.total) : 0;
    var cur = Core.currentGrammarUnit(DATA, uiState, "lesson");
    var pcur = Core.currentGrammarUnit(DATA, uiState, "practice");
    var hero = $("#grammar-progress");
    if (hero) {
      hero.innerHTML = '<div class="grammar-hero grammar-hero-v24">' +
        '<div class="grammar-ring" style="--pct:' + pct + '" aria-hidden="true">' +
          '<span>' + pct + '٪</span></div>' +
        '<div class="grammar-hero-main"><div class="grammar-hero-title">خريطة مراحل القواعد</div>' +
        '<div class="grammar-hero-sub">دروس ' + sum.lessonsDoneCount + '/' + sum.lessonsTotal +
          ' · Practise ' + sum.practiceDoneCount + '/' + sum.practiceTotal +
          ' · ' + totalQ + ' سؤال · النجاح من ' + sum.passPercent +
          '٪ بيفتح اللي بعدها في مسارها</div>' +
        '<div class="grammar-track-actions">' +
        (cur && cur.status !== "done"
          ? '<button type="button" class="btn-primary btn-gold grammar-continue" data-grammar-next="' +
            esc(cur.id) + '">كمّل دروسك: درس ' + cur.n + ' — ' + esc(cur.titleAr) + '</button>'
          : '<div class="grammar-hero-done">خلّصت دروس القواعد كلها ✓</div>') +
        (pcur && pcur.status !== "done"
          ? '<button type="button" class="btn-primary grammar-continue practice-continue" data-grammar-next="' +
            esc(pcur.id) + '">★ Practise: محطة ' + pcur.trackPos + ' — ' + esc(pcur.titleAr) + '</button>'
          : '<div class="grammar-hero-done">خلّصت محطات Practise كلها ✓</div>') +
        '</div></div></div>';
      hero.querySelectorAll("[data-grammar-next]").forEach(function (nb) {
        nb.addEventListener("click", function () {
          location.hash = "lesson/" + nb.getAttribute("data-grammar-next");
        });
      });
    }
    var tracks = [{ id: "lessons", label: "📘 دروس القواعد (" + sum.lessonsTotal + ")" },
      { id: "practice", label: "★ Practise محطات (" + sum.practiceTotal + ")" },
      { id: "appendix", label: "📚 الملاحق" }];
    var trackEl = $("#grammar-track-tabs");
    if (trackEl) {
      trackEl.innerHTML = tracks.map(function (t) {
        return '<button class="grammar-track-tab track-' + t.id +
          (grammarFilter.track === t.id ? " active" : "") +
          '" data-grammar-track="' + t.id + '" aria-pressed="' +
          (grammarFilter.track === t.id) + '">' + esc(t.label) + '</button>';
      }).join("");
      trackEl.querySelectorAll("[data-grammar-track]").forEach(function (b) {
        b.addEventListener("click", function () {
          grammarFilter.track = b.getAttribute("data-grammar-track");
          grammarFilter.part = "all"; renderGrammar();
        });
      });
    }
    var parts = grammarFilter.track === "practice"
      ? [{ id: "all", label: "محطات Practise كلها" }]
      : [{ id: "all", label: "الدروس كلها" },
        { id: "basics", label: "الأساسيات" }, { id: "skills", label: "مهارات" },
        { id: "advanced", label: "متقدم" }];
    var chipsEl = $("#grammar-part-chips");
    chipsEl.innerHTML = parts.map(function (pt) {
      var c = pt.id === "all"
        ? states.filter(function (u) {
            return grammarFilter.track === "practice" ? u.kind === "practice" : u.kind === "lesson";
          }).length
        : states.filter(function (u) { return u.part === pt.id; }).length;
      return '<button class="chip chip-' + pt.id + (grammarFilter.part === pt.id ? " active" : "") +
        '" data-part-chip="' + pt.id + '">' + esc(pt.label) + ' (' + c + ')</button>';
    }).join("");
    chipsEl.querySelectorAll("[data-part-chip]").forEach(function (b) {
      b.addEventListener("click", function () {
        grammarFilter.part = b.getAttribute("data-part-chip"); renderGrammar();
      });
    });
    var searchEl = $("#grammar-search");
    if (searchEl && searchEl.value !== grammarFilter.query) searchEl.value = grammarFilter.query;
    var q = Core.normalizeAr(grammarFilter.query || "");
    var list = $("#lesson-list");
    if (grammarFilter.track === "appendix") {
      renderGrammarAppendix(list, q);
      return;
    }
    var units = states.filter(function (u) {
      if (grammarFilter.track === "practice" ? u.kind !== "practice" : u.kind !== "lesson") return false;
      if (grammarFilter.part !== "all" && u.part !== grammarFilter.part) return false;
      if (!q) return true;
      return Core.normalizeAr(u.titleAr).indexOf(q) !== -1 ||
        Core.normalizeAr(u.title).indexOf(q) !== -1 ||
        String(u.n) === String(grammarFilter.query || "").trim() ||
        String(u.pos) === String(grammarFilter.query || "").trim();
    });
    if (!units.length) {
      list.innerHTML = '<div class="empty-state"><div class="big">مفيش مرحلة مطابقة</div>جرّب كلمة تانية أو «الخريطة كلها».</div>';
      return;
    }
    var html = (grammarFilter.track === "practice" && !q
      ? '<div class="practice-track-note">★ مسار Practise مستقل: أول محطة مفتوحة على طول من غير ما تخلّص الدروس، وكل محطة بتفتح اللي بعدها بنجاح ' +
        sum.passPercent + '٪. خلّصت ' + sum.practiceDoneCount + ' من ' + sum.practiceTotal + ' محطة.</div>'
      : "") + '<div class="grammar-map">', lastPart = "";
    units.forEach(function (u) {
      if (grammarFilter.part === "all" && !q && u.part !== lastPart) {
        lastPart = u.part;
        html += '<h2 class="section-title grammar-part-title part-' + u.part + '">' +
          esc(partLabel(u.part)) + '</h2>';
      }
      var meta = grammarStatusMeta(u);
      html += '<button class="lesson-card grammar-stage stage-' + meta.cls + ' part-' + u.part +
        '" data-lesson="' + esc(u.id) + '" aria-label="' +
        esc((u.kind === "practice" ? "مرحلة Practise " : "درس " + u.n + " ") + u.titleAr + " — " + meta.label) + '">' +
        '<span class="stage-node" aria-hidden="true">' +
          (u.status === "done" ? "✓" : u.status === "locked" ? "🔒" : u.kind === "practice" ? u.trackPos : u.n) +
        '</span><span class="stage-main">' +
        '<span class="lesson-top"><span class="lesson-head">' +
          '<span class="lesson-title-en">' + esc(u.title) + '</span>' +
          '<span class="lesson-title-ar">' +
            (u.kind === "practice" ? "محطة Practise " + u.trackPos + " · " : "درس " + u.n + " · ") + esc(u.titleAr) + '</span>' +
        '</span><span class="stage-badge badge-' + meta.cls + '">' + meta.label + '</span></span>' +
        '<span class="word-meta"><span class="meta-tag">' + esc(partLabel(u.part)) + '</span>' +
        '<span class="meta-tag">' + esc(lessonPagesLabel(u)) + '</span>' +
        '<span class="meta-tag">' + u.questionCount + ' سؤال</span>' +
        (u.bestPercent ? '<span class="meta-tag">أفضل درجة ' + u.bestPercent + '٪</span>' : "") +
        (u.attempts ? '<span class="meta-tag">محاولات ' + u.attempts + '</span>' : "") +
        '</span>' +
        (u.status === "locked" && u.lockReason
          ? '<span class="stage-lock-reason">' + esc(u.lockReason) + '</span>' : "") +
        '</span></button>';
    });
    html += "</div>";
    if (grammarFilter.track === "lessons" && grammarFilter.part === "all" && !q && (DATA.appendix || []).length) {
      html += '<h2 class="section-title grammar-part-title part-appendix">ملاحق مرجعية (ص145–184)</h2>' +
        '<div id="grammar-appendix-home"></div>';
    }
    list.innerHTML = html;
    list.querySelectorAll("[data-lesson]").forEach(function (b) {
      b.addEventListener("click", function () { location.hash = "lesson/" + b.getAttribute("data-lesson"); });
    });
    var apHome = $("#grammar-appendix-home");
    if (apHome) renderGrammarAppendix(apHome, "");
    stagger(list);
  }
  function renderGrammarAppendix(list, q) {
    var sections = (DATA.appendix || []).filter(function (sec) {
      if (!q) return true;
      var hay = Core.normalizeAr((sec.title || "") + " " + (sec.titleAr || "") + " " +
        (sec.lines || []).join(" ") + " " +
        (sec.entries || []).map(function (e) { return (e.en || "") + " " + (e.ar || ""); }).join(" "));
      return hay.indexOf(q) !== -1;
    });
    if (!sections.length) {
      list.innerHTML = '<div class="empty-state"><div class="big">مفيش ملحق مطابق</div>جرّب كلمة تانية.</div>';
      return;
    }
    list.innerHTML = '<div class="appendix-list">' + sections.map(function (sec) {
      var entries = (sec.entries || []).filter(function (e) {
        return !q || Core.normalizeAr((e.en || "") + " " + (e.ar || "")).indexOf(q) !== -1;
      });
      return '<details class="appendix-card"><summary>' +
        '<span class="appendix-icon" aria-hidden="true">📚</span><span class="appendix-head">' +
        '<strong>' + esc(sec.titleAr || sec.title) + '</strong>' +
        '<small><span class="ltr">' + esc(sec.title || "") + '</span> · ' +
        esc(lessonPagesLabel(sec)) + ' · ' + ((sec.entries || []).length + (sec.lines || []).length) + ' مدخل وشرح</small></span>' +
        '<span class="appendix-chev" aria-hidden="true">‹</span></summary>' +
        '<div class="appendix-body">' +
        ((sec.lines || []).length ? '<ul class="lesson-lines">' + sec.lines.map(function (ln) {
          return "<li>" + esc(ln) + "</li>"; }).join("") + "</ul>" : "") +
        (entries.length ? '<div class="appendix-entries">' + entries.map(function (e) {
          return '<div class="appendix-entry"><span class="en">' + esc(e.en || "") + '</span>' +
            (e.ar ? '<span class="ar">' + esc(e.ar) + '</span>' : "") + '</div>';
        }).join("") + '</div>' : "") +
        ((sec.quiz || []).length ? '<p class="muted-note">فيه ' + sec.quiz.length +
          ' سؤال تدريب في الملحق ده ضمن أسئلة مرحلته.</p>' : "") +
        '</div></details>';
    }).join("") + "</div>";
  }

  // ---- مرحلة قواعد/Practise + أسئلتها ----
  var lessonQuiz = null;
  function lessonExampleHtml(e) {
    return '<div class="example-item"><div class="en">' + esc(e.en) + '</div>' +
      (e.ar ? '<div class="ar">' + esc(e.ar) + "</div>" : "") + "</div>";
  }
  function openLesson(id, fromRoute) {
    var uiState = grammarStateForUi();
    var states = Core.grammarStates(DATA, uiState);
    var st = null, idx = -1;
    states.forEach(function (u, i) { if (u.id === id) { st = u; idx = i; } });
    if (!st) return false;
    var unit = grammarUnitById(id);
    var lesson = null;
    (DATA.lessons || []).forEach(function (l) { if (l.id === id) lesson = l; });
    var practice = null;
    (DATA.practice || []).forEach(function (pr) { if (pr.id === id) practice = pr; });
    var quiz = unit.quiz || [];
    lessonQuiz = { lesson: lesson || practice, unit: unit, stateInfo: st,
      answers: quiz.map(function () { return null; }),
      texts: quiz.map(function () { return ""; }),
      revealed: quiz.map(function () { return false; }),
      checked: quiz.map(function () { return false; }),
      recorded: false };
    var prev = idx > 0 ? states[idx - 1] : null;
    var next = idx >= 0 && idx < states.length - 1 ? states[idx + 1] : null;
    var meta = grammarStatusMeta(st);
    if (!st.accessible) {
      var cur = Core.currentGrammarUnit(DATA, uiState);
      $("#lesson-detail").innerHTML =
        '<div class="card grammar-locked-card anim-in"><div class="grammar-locked-icon" aria-hidden="true">🔒</div>' +
        '<h2>' + esc(unit.titleAr) + '</h2><p class="ltr">' + esc(unit.title) + '</p>' +
        '<p>' + esc(st.lockReason || "المرحلة دي لسه مقفولة.") + '</p>' +
        (cur ? '<button class="btn-primary btn-gold" id="grammar-go-current">روح لمرحلتك الحالية: ' +
          esc(cur.titleAr) + '</button>' : "") +
        '<button class="btn-primary" id="grammar-back-map">رجوع لخريطة المراحل</button></div>';
      var gc = $("#grammar-go-current");
      if (gc && cur) gc.addEventListener("click", function () { location.hash = "lesson/" + cur.id; });
      $("#grammar-back-map").addEventListener("click", function () { nav("grammar"); });
      return true;
    }
    var html =
      '<div class="lesson-hero grammar-unit-hero part-' + st.part + '">' +
      '<span class="lesson-num lesson-num-big">' + (st.kind === "practice" ? "★" : st.n) + '</span><div>' +
      '<div class="lesson-title-en" style="font-size:23px">' + esc(unit.title) + "</div>" +
      '<div class="lesson-title-ar" style="font-size:17px">' +
        (st.kind === "practice" ? "مرحلة Practise · " : "درس " + st.n + " · ") + esc(unit.titleAr) + "</div></div>" +
      '<span class="stage-badge badge-' + meta.cls + '">' + meta.label + '</span></div>' +
      '<div class="word-meta"><span class="meta-tag">' + esc(partLabel(st.part)) + '</span>' +
      '<span class="meta-tag">' + esc(lessonPagesLabel(unit)) + '</span>' +
      '<span class="meta-tag">' + quiz.length + ' سؤال بترتيب الكتاب</span>' +
      '<span class="meta-tag">النجاح من ' + Core.grammarPassPercent(state.grammar) + '٪</span>' +
      (st.bestPercent ? '<span class="meta-tag">أفضل درجة ' + st.bestPercent + '٪</span>' : "") +
      "</div>";
    if (lesson) {
      html += '<h2 class="lesson-h">الشرح</h2><p>' + esc(lesson.explain || "") + "</p>";
      if (lesson.formation && lesson.formation.length) {
        html += '<h2 class="lesson-h">التكوين والقواعد</h2><div class="formation">' +
          lesson.formation.map(function (f) { return "<div>" + esc(f) + "</div>"; }).join("") + "</div>";
      }
      if (lesson.signals && lesson.signals.length) {
        html += '<h2 class="lesson-h">كلمات دالة</h2><div class="signal-row">' +
          lesson.signals.map(function (sg) { return '<span class="signal-tag">' + esc(sg) + "</span>"; }).join("") + "</div>";
      }
      (lesson.sections || []).forEach(function (sec) {
        html += '<div class="lesson-section"><h2 class="lesson-h">' + esc(sec.h || "") + "</h2>";
        if (sec.lines && sec.lines.length) {
          html += '<ul class="lesson-lines">' + sec.lines.map(function (ln) {
            return "<li>" + esc(ln) + "</li>";
          }).join("") + "</ul>";
        }
        (sec.examples || []).forEach(function (e) { html += lessonExampleHtml(e); });
        html += "</div>";
      });
      if (lesson.examples && lesson.examples.length) {
        html += '<h2 class="lesson-h">أمثلة من الكتاب</h2>' +
          lesson.examples.map(lessonExampleHtml).join("");
      }
      if (lesson.mistake && lesson.mistake.wrong) {
        html += '<h2 class="lesson-h">خطأ شائع</h2><div class="mistake-box">' +
          '<div class="wrong">✗ ' + esc(lesson.mistake.wrong) + "</div>" +
          '<div class="right">✓ ' + esc(lesson.mistake.right) + "</div>" +
          '<div class="why">' + esc(lesson.mistake.why) + "</div></div>";
      }
      if (lesson.coverageNote) html += '<p class="muted-note">' + esc(lesson.coverageNote) + "</p>";
    } else if (practice) {
      html += '<p class="practice-intro">' + esc(practice.explain ||
        (practice.afterLesson ? "مرحلة تدريب على الأزمنة من الكتاب في مكانها بعد درس " + practice.afterLesson + "، بأسئلتها بترتيب الكتاب. حلّها كلها واجمع "
          : "مرحلة تدريب عام من قسم Practise في آخر الكتاب، بأسئلتها بترتيب الكتاب. حلّها كلها واجمع ") +
        Core.grammarPassPercent(state.grammar) + "٪ على الأقل عشان تفتح اللي بعدها.") + "</p>";
    }
    html += (quiz.length
      ? '<h2 class="lesson-h">أسئلة المرحلة — ' + quiz.length + ' سؤال بتصحيح وشرح</h2>' +
        '<p class="muted-note">الإجابات مستنتجة وشرحها معاها، لأن الكتاب بلا مفتاح إجابات. الأسئلة المفتوحة بإجابة نموذجية وتقييم ذاتي صادق.</p>' +
        '<div class="quiz-progress"><div class="bar-track"><div class="bar-fill" id="lesson-quiz-bar" data-w="0"></div></div>' +
        '<span id="lesson-quiz-count">جاوبت 0 من ' + quiz.length + '</span></div>'
      : '<h2 class="lesson-h">أسئلة المرحلة</h2><p class="muted-note">الدرس ده في الكتاب شرح وأمثلة بس، من غير تدريبات. اقرأه وعلّم عليه مكتمل عشان تفتح اللي بعده.</p>') +
      '<div id="lesson-quiz"></div>' +
      '<div id="lesson-complete"></div>' +
      '<div class="lesson-nav">' +
      (prev ? '<button type="button" class="btn-ghost" data-lesson-nav="' + esc(prev.id) + '">→ ' +
        esc(prev.titleAr) + '</button>' : '<span></span>') +
      (next ? '<button type="button" class="btn-ghost" data-lesson-nav="' + esc(next.id) + '"' +
        (next.accessible ? "" : ' aria-disabled="true"') + '>' +
        (next.accessible ? "" : "🔒 ") + esc(next.titleAr) + ' ←</button>' : '<span></span>') +
      "</div>";
    $("#lesson-detail").innerHTML = html;
    $("#lesson-detail").querySelectorAll("[data-lesson-nav]").forEach(function (b) {
      b.addEventListener("click", function () {
        location.hash = "lesson/" + b.getAttribute("data-lesson-nav");
      });
    });
    renderLessonQuiz();
    if (!quiz.length) {
      var cel = $("#lesson-complete");
      if (cel) {
        cel.innerHTML = '<div class="card" style="text-align:center">' +
          (st.passed ? "<p>المرحلة دي متسجلة مكتملة في تقدّمك ✓</p>"
                : '<button class="btn-primary btn-gold" id="lesson-read-btn">قرأت الدرس — علّم عليه مكتمل وافتح اللي بعده</button>') +
          '<button class="btn-primary" id="lesson-done-btn">رجوع لخريطة المراحل</button></div>';
        $("#lesson-done-btn").addEventListener("click", function () { nav("grammar"); });
        var rb = $("#lesson-read-btn");
        if (rb) rb.addEventListener("click", function () {
          completeGrammarUnit(unit, 0, 0, []);
          openLesson(id, true);
        });
      }
    }
    return true;
  }
  function grammarQuestionTypeLabel(q) {
    return q.type === "fill" ? "أكمل الفراغ" : q.type === "correct" ? "صحّح الجملة" :
      q.type === "open" ? "سؤال مفتوح — إجابة نموذجية" : "اختر الإجابة";
  }
  function grammarMistakeEntry(unit, q, yourText) {
    var correct = q.type === "mcq" ? q.options[q.answer] : (q.model || (q.accept || [])[0] || "");
    var options = q.type === "mcq" ? q.options : [correct, yourText || "إجابة مختلفة"];
    if (options.length < 2 || options[0] === options[1]) options = [correct, "—"];
    return { kind: "grammar", source: unit.title,
      key: "grammar:" + unit.id + ":" + q.q + "|" + options.join("|"),
      q: q.q, options: options,
      answer: q.type === "mcq" ? q.answer : 0, why: q.why || "" };
  }
  function markGrammarAnswer(qi, ok, yourText) {
    var q = lessonQuiz.unit.quiz[qi];
    lessonQuiz.answers[qi] = ok ? 1 : 0;
    lessonQuiz.checked[qi] = true;
    var entry = grammarMistakeEntry(lessonQuiz.unit, q, yourText);
    if (ok) state.mistakes = Core.removeMistake(state.mistakes, entry);
    else state.mistakes = Core.addMistake(state.mistakes, entry,
      q.type === "mcq" ? lessonQuiz.mcqPick[qi] : 1);
    touchActivity(1);
    renderLessonQuiz();
  }
  function renderLessonQuiz() {
    var box = $("#lesson-quiz");
    if (!box || !lessonQuiz) return;
    if (!lessonQuiz.mcqPick) lessonQuiz.mcqPick = lessonQuiz.unit.quiz.map(function () { return null; });
    var quiz = lessonQuiz.unit.quiz || [];
    box.innerHTML = quiz.map(function (q, qi) {
      var checked = lessonQuiz.checked[qi];
      var ok = lessonQuiz.answers[qi] === 1;
      var head = '<div class="quiz-card-head"><span class="quiz-num">' + (qi + 1) + '</span>' +
        '<span class="meta-tag quiz-type-tag type-' + (q.type || "mcq") + '">' +
        grammarQuestionTypeLabel(q) + '</span>' +
        (q.sourceLabel ? '<span class="meta-tag">' + esc(q.sourceLabel) + '</span>' : "") +
        (q.page ? '<span class="meta-tag">ص' + q.page + '</span>' : "") + '</div>';
      var context = (q.context && (q.context.length > 70 || q.context.indexOf("\n") !== -1))
        ? '<div class="quiz-context"><span class="en">' + esc(q.context) + '</span></div>' : "";
      var body = "";
      if (!q.type || q.type === "mcq") {
        body = (q.options || []).map(function (opt, oi) {
          var cls = "opt-btn opt-en";
          if (checked) {
            if (oi === q.answer) cls += " correct";
            else if (lessonQuiz.mcqPick[qi] === oi) cls += " wrong";
          } else if (lessonQuiz.mcqPick[qi] === oi) cls += " selected";
          return '<button class="' + cls + '" data-q="' + qi + '" data-o="' + oi + '"' +
            (checked ? " disabled" : "") + '><span class="en">' + esc(opt) + "</span></button>";
        }).join("");
      } else if (q.type === "fill" || q.type === "correct") {
        body = '<label class="field-label" for="gq-input-' + qi + '">' +
          (q.type === "fill" ? "اكتب إجابتك" : "اكتب الجملة بعد التصحيح") + '</label>' +
          '<input id="gq-input-' + qi + '" class="grammar-answer-input" type="text" dir="auto" ' +
          'autocomplete="off" value="' + esc(lessonQuiz.texts[qi] || "") + '"' +
          (checked ? " disabled" : "") + ' placeholder="Your answer…">' +
          (checked ? "" : '<button class="btn-primary btn-gold grammar-check-btn" data-check-text="' + qi + '">صحّح إجابتي</button>');
      } else {
        body = '<label class="field-label" for="gq-input-' + qi + '">اكتب إجابتك بنفسك الأول</label>' +
          '<textarea id="gq-input-' + qi + '" class="grammar-answer-input grammar-answer-area" dir="auto" rows="4" ' +
          (checked ? "disabled" : "") + ' placeholder="Write your answer…">' +
          esc(lessonQuiz.texts[qi] || "") + '</textarea>';
        if (!checked && !lessonQuiz.revealed[qi]) {
          body += '<button class="btn-primary btn-gold grammar-check-btn" data-reveal-model="' + qi + '">شوف الإجابة النموذجية وقارن</button>';
        }
        if (lessonQuiz.revealed[qi] || checked) {
          body += '<div class="model-answer"><strong>إجابة نموذجية:</strong><div class="en">' +
            esc(q.model || "") + '</div></div>';
          if (!checked) {
            body += '<p class="muted-note">قيّم نفسك بصدق: إجابتك وصلت لمعنى النموذج؟</p>' +
              '<div class="self-assess-row">' +
              '<button class="btn-primary" data-self-ok="' + qi + '">أتقنتها ✓</button>' +
              '<button class="btn-ghost" data-self-no="' + qi + '">لسه محتاجة شغل</button></div>';
          }
        }
      }
      var fb = "";
      if (checked) {
        var correctText = (!q.type || q.type === "mcq") ? q.options[q.answer]
          : (q.model || (q.accept || [])[0] || "");
        fb = '<div class="feedback ' + (ok ? "ok" : "no") + '">' +
          (ok ? "إجابة صحيحة. " : "إجابة غير صحيحة. الصح: " + esc(correctText) + " ") +
          esc(q.why || "") + "</div>";
      }
      return '<div class="card quiz-card' + (checked ? (ok ? " quiz-ok" : " quiz-no") : "") + '">' +
        head + context +
        '<p class="quiz-q"><span class="en">' + esc(q.q) + "</span></p>" + body + fb + "</div>";
    }).join("");
    box.querySelectorAll(".opt-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        var qi = +b.getAttribute("data-q"), oi = +b.getAttribute("data-o");
        lessonQuiz.mcqPick[qi] = oi;
        markGrammarAnswer(qi, oi === lessonQuiz.unit.quiz[qi].answer,
          lessonQuiz.unit.quiz[qi].options[oi]);
      });
    });
    box.querySelectorAll("[data-check-text]").forEach(function (b) {
      b.addEventListener("click", function () {
        var qi = +b.getAttribute("data-check-text");
        var input = $("#gq-input-" + qi);
        var value = input ? input.value : "";
        lessonQuiz.texts[qi] = value;
        if (!value.trim()) { toast("اكتب إجابتك الأول."); return; }
        markGrammarAnswer(qi, Core.checkTextAnswer(lessonQuiz.unit.quiz[qi], value), value);
      });
    });
    box.querySelectorAll("[data-reveal-model]").forEach(function (b) {
      b.addEventListener("click", function () {
        var qi = +b.getAttribute("data-reveal-model");
        var input = $("#gq-input-" + qi);
        lessonQuiz.texts[qi] = input ? input.value : "";
        lessonQuiz.revealed[qi] = true;
        renderLessonQuiz();
      });
    });
    box.querySelectorAll("[data-self-ok],[data-self-no]").forEach(function (b) {
      b.addEventListener("click", function () {
        var qi = +(b.getAttribute("data-self-ok") || b.getAttribute("data-self-no"));
        markGrammarAnswer(qi, b.hasAttribute("data-self-ok"), lessonQuiz.texts[qi]);
      });
    });
    var answered = lessonQuiz.checked.filter(Boolean).length;
    var bar = $("#lesson-quiz-bar"), count = $("#lesson-quiz-count");
    if (bar) bar.style.width = (quiz.length ? Math.round(answered * 100 / quiz.length) : 0) + "%";
    if (count) count.textContent = "جاوبت " + answered + " من " + quiz.length;
    maybeCompleteLesson();
  }
  function completeGrammarUnit(unit, score, total, wrongDetails) {
    var passPercent = Core.grammarPassPercent(state.grammar);
    state.grammar = Core.recordGrammarAttempt(state.grammar, {
      unit: unit.id, kind: unit.kind, title: unit.titleAr || unit.title,
      score: score, total: total, passPercent: passPercent,
      at: Date.now(), wrongDetails: wrongDetails || [] });
    var percent = total > 0 ? Math.round(score * 100 / total) : 100;
    var passed = percent >= passPercent;
    if (passed && state.completed.indexOf(unit.id) === -1) state.completed.push(unit.id);
    saveState();
    syncProfileToCloud();
    renderStudentCards();
    return { passed: passed, percent: percent, passPercent: passPercent };
  }
  function maybeCompleteLesson() {
    var el = $("#lesson-complete");
    if (!el || !lessonQuiz) return;
    var quiz = lessonQuiz.unit.quiz || [];
    var allChecked = quiz.length && lessonQuiz.checked.every(Boolean);
    if (!allChecked) { el.innerHTML = ""; return; }
    var unit = lessonQuiz.unit;
    var score = lessonQuiz.answers.filter(function (a) { return a === 1; }).length;
    var result;
    if (!lessonQuiz.recorded) {
      lessonQuiz.recorded = true;
      var wrongDetails = quiz.map(function (q, i) {
        if (lessonQuiz.answers[i] === 1) return null;
        return { q: q.q,
          your: (!q.type || q.type === "mcq")
            ? (q.options[lessonQuiz.mcqPick[i]] || "") : (lessonQuiz.texts[i] || ""),
          correct: (!q.type || q.type === "mcq") ? q.options[q.answer]
            : (q.model || (q.accept || [])[0] || ""),
          why: q.why || "", word: "" };
      }).filter(Boolean);
      result = completeGrammarUnit(unit, score, quiz.length, wrongDetails);
      lessonQuiz.result = result;
    } else result = lessonQuiz.result;
    var states = Core.grammarStates(DATA, grammarStateForUi());
    var idx = -1;
    states.forEach(function (u, i) { if (u.id === unit.id) idx = i; });
    var next = idx >= 0 && idx < states.length - 1 ? states[idx + 1] : null;
    el.innerHTML = '<div class="card grammar-result-card ' + (result.passed ? "passed" : "failed") + '">' +
      '<div class="grammar-result-icon" aria-hidden="true">' + (result.passed ? "🏆" : "💪") + '</div>' +
      '<div class="score-num" style="font-size:34px">' + score + '<span class="of"> / ' + quiz.length +
      '</span></div><div class="grammar-result-pct">' + result.percent + '٪</div>' +
      (result.passed
        ? "<p>أحسنت! نجحت من " + result.passPercent + "٪ والمرحلة اللي بعدها اتفتحت. الغلطات اتحفظت في بنك أخطائي بشرحها.</p>"
        : "<p>لسه ما وصلتش لحد النجاح " + result.passPercent + "٪، فالمرحلة اللي بعدها لسه مقفولة. راجع الغلطات بشرحها وجرّب تاني — No Pain No Gain.</p>") +
      (result.passed && next
        ? '<button class="btn-primary btn-gold" id="lesson-next-btn">المرحلة اللي بعدها: ' + esc(next.titleAr) + '</button>' : "") +
      (!result.passed ? '<button class="btn-primary btn-gold" id="lesson-retry-btn">جرّب المرحلة تاني</button>' : "") +
      '<button class="btn-primary" id="lesson-done-btn">رجوع لخريطة المراحل</button></div>';
    $("#lesson-done-btn").addEventListener("click", function () { nav("grammar"); });
    var nb = $("#lesson-next-btn");
    if (nb && next) nb.addEventListener("click", function () { location.hash = "lesson/" + next.id; });
    var rb = $("#lesson-retry-btn");
    if (rb) rb.addEventListener("click", function () { openLesson(unit.id, true); });
  }

  // ---- القاموس: كلمات متنوعة من محطات كتاب المستر المستوردة ----
  function renderMergedTabs(active) {
    $all("[data-merged-tabs]").forEach(function (el) {
      el.innerHTML =
        '<button type="button" class="merged-tab' + (active === "stations" ? " active" : "") +
        '" data-merged-tab="stations" aria-pressed="' + (active === "stations") + '">' +
        '<span class="merged-tab-icon">' + ICONS.stations + '</span>محطاتي</button>' +
        '<button type="button" class="merged-tab' + (active === "dictionary" ? " active" : "") +
        '" data-merged-tab="dictionary" aria-pressed="' + (active === "dictionary") + '">' +
        '<span class="merged-tab-icon">' + ICONS.dictionary + '</span>القاموس</button>';
      el.querySelectorAll("[data-merged-tab]").forEach(function (b) {
        b.addEventListener("click", function () { nav(b.getAttribute("data-merged-tab")); });
      });
    });
  }
  function renderSettings() {
    var reminder = Core.sanitizeReminder(state.reminder);
    var timeVal = (reminder.hour < 10 ? "0" : "") + reminder.hour + ":" +
      (reminder.minute < 10 ? "0" : "") + reminder.minute;
    var prof = state.profile || {};
    var v = "2.7";
    if (window.KonozAndroid && typeof window.KonozAndroid.getVersionName === "function") {
      try { v = window.KonozAndroid.getVersionName() || v; } catch (e) { /* الافتراضي */ }
    }
    var owner = isOwnerMode();
    var displayName = owner ? (state.owner.displayName || "مالك كنوز")
      : (prof.fullName || state.name || "طالب كنوز");
    var email = owner ? (state.owner.email || "") : (prof.email || "");
    var photo = owner ? state.owner.photo : prof.photo;
    var sum = Core.stationSummary(DATA, effectiveStationProgress());
    function head(icon, cls, title, sub) {
      return '<div class="settings-head"><span class="settings-ic ' + cls + '">' +
        icon + '</span><span class="settings-head-main"><strong>' + title +
        '</strong><small>' + sub + '</small></span></div>';
    }
    $("#settings-body").innerHTML =
      '<div class="settings-profile">' +
        (photo ? '<img class="settings-photo" src="' + esc(photo) + '" alt="">'
          : '<div class="settings-photo settings-avatar" aria-hidden="true">' +
            esc(displayName.charAt(0) || "ك") + '</div>') +
        '<div class="settings-profile-main"><div class="settings-role">' +
          (owner ? "وضع المالك" : "طالب كنوز") + '</div>' +
          '<h2>' + esc(displayName) + '</h2>' +
          '<p>' + (owner ? "معاينة طالب منفصلة وداشبورد مالك كاملة"
            : esc(gradeLabel(state.grade) || "مرحلتك الدراسية") +
              (prof.studentCode ? ' · <span class="ltr">' + esc(prof.studentCode) + '</span>' : "")) +
          (email ? '<br><span class="ltr">' + esc(email) + '</span>' : "") + '</p>' +
          '<div class="settings-mini-stats"><span>محطات <strong>' + sum.doneCount +
            '/100</strong></span><span>الحالية <strong>' + sum.current + '</strong></span></div>' +
        '</div><img class="settings-logo" src="logo-mark.jpg" alt="">' +
        '<button class="btn-primary btn-gold settings-account-btn" id="settings-account">' +
          (owner ? "داشبورد المالك" : "بيانات الحساب وكود الطالب") + '</button></div>' +
      '<div class="card settings-card settings-appearance">' +
        head(ICONS.theme || ICONS.settings, "ic-theme", "المظهر", "فاتح أو ليلي أو حسب جهازك") +
        '<div class="theme-row" role="group" aria-label="اختيار المظهر">' +
        '<button class="theme-btn" data-theme="light"><span aria-hidden="true">☀</span> فاتح</button>' +
        '<button class="theme-btn" data-theme="dark"><span aria-hidden="true">☾</span> ليلي</button>' +
        '<button class="theme-btn" data-theme="system"><span aria-hidden="true">◐</span> حسب الجهاز</button></div></div>' +
      '<div class="card settings-card">' +
        head(ICONS.bell || ICONS.settings, "ic-reminder", "تذكير المذاكرة", "معاد يومي ثابت يفكرك تكمل") +
        "<p>" + (isAndroidApp()
          ? "إشعار محلي على موبايلك في المعاد اللي تختاره، حتى لو التطبيق مقفول."
          : "على الآيفون التذكير بيظهر جوه التطبيق لما تفتحه بعد المعاد ولسه ما ذاكرتش؛ الإشعار والتطبيق مقفول في نسخة الأندرويد.") + "</p>" +
        '<div class="reminder-row"><button class="switch' + (reminder.enabled ? " on" : "") +
        '" id="settings-reminder-switch" role="switch" aria-checked="' + reminder.enabled +
        '" aria-label="تفعيل تذكير المذاكرة اليومي"></button>' +
        '<label class="field-label" for="settings-reminder-time" style="margin:0">المعاد</label>' +
        '<input type="time" id="settings-reminder-time" value="' + timeVal + '"></div>' +
        '<p class="muted-note">' + (reminder.enabled
          ? "التذكير مفعّل، وأقرب معاد: " + esc(fmtDateTime(Core.nextReminderAt(reminder, Date.now()))) + "."
          : "التذكير مقفول دلوقتي.") + "</p></div>" +
      '<div class="settings-grid">' +
      '<div class="card settings-card">' +
        head(ICONS.update, "ic-update", "تحديث التطبيق", "آخر نسخة على نفس اللينك") +
        '<p class="muted-note">الفحص هادي عند الفتح، والتحديث بيتثبت فوق نسختك وبياناتك زي ما هما.</p>' +
        '<button class="btn-primary" id="settings-update-check">افحص عن تحديث</button></div>' +
      '<div class="card settings-card settings-about">' +
        head(ICONS.dictionary, "ic-about", "عن كنوز", "مستر خالد الباز") +
        '<p>قاموس وقواعد وتدريب في مكان واحد.</p>' +
        '<div class="hero-slogan"><span class="ltr">No Pain No Gain</span></div>' +
        '<p class="version-line">KONOZ | كنوز — النسخة ' + esc(v) + "</p></div></div>";
    applyTheme();
    $("#settings-body").querySelectorAll(".theme-btn").forEach(function (b) {
      b.addEventListener("click", function () { setTheme(b.getAttribute("data-theme")); });
    });
    $("#settings-account").addEventListener("click", function () {
      nav(owner ? "owner" : "account");
    });
    $("#settings-update-check").addEventListener("click", function () { checkForUpdate(true); });
    $("#settings-reminder-switch").addEventListener("click", function () {
      var cur = Core.sanitizeReminder(state.reminder);
      cur.enabled = !cur.enabled; applyReminder(cur); renderSettings();
    });
    $("#settings-reminder-time").addEventListener("change", function () {
      var parts = String(this.value || "").split(":");
      var cur = Core.sanitizeReminder(state.reminder);
      cur.hour = +parts[0] || 0; cur.minute = +parts[1] || 0;
      applyReminder(cur); renderSettings();
    });
    stagger($("#settings-body"));
  }
  var dictFilter = { group: "all", station: "all", shown: 40, lockedStation: 0 };
  function lockedStationCard(st) {
    var sum = Core.stationSummary(DATA, effectiveStationProgress());
    return '<div class="dict-locked-card" data-locked-station="' + st.n + '">' +
      '<div class="dict-locked-ic" aria-hidden="true">🔒</div>' +
      '<div class="dict-locked-main"><strong>المحطة ' + st.n + ' — ' + esc(st.titleAr) + '</strong>' +
      '<small><span class="ltr">' + esc(st.titleEn) + '</span> · ' + st.wordCount +
      ' كلمة · ' + esc(st.group) + '</small>' +
      '<p>قائمة كلمات المحطة دي مقفولة للتصفح لحد ما تفتحها، ' +
      'بس بحث القاموس بيدوّر فيها ويعرض الكلمة ومعناها ونطقها. ' +
      'محطتك الحالية ' + sum.current + '.</p></div>' +
      '<button type="button" class="btn-primary btn-gold" data-locked-map>روح لخريطة المحطات</button></div>';
  }
  function renderDictionary() {
    renderMergedTabs("dictionary");
    dictStationStateCache = null;
    var progress = effectiveStationProgress();
    var browse = Core.dictionaryBrowse(DATA, progress, wordEdits);
    var openWords = accessibleDictWords();
    var favVisible = visibleFavoriteIds(openWords);
    var hero = $("#dict-hero");
    if (hero) {
      var wod = Core.dictionaryWordOfDay(DATA, new Date(), wordEdits, progress);
      hero.innerHTML = '<div class="dict-hero dict-hero-v26">' +
        '<div class="dict-hero-main"><div class="dict-hero-title">📖 قاموس محطاتك</div>' +
        '<div class="dict-hero-sub">التصفح من محطاتك المفتوحة، والبحث بيدوّر في القاموس كله ' +
          'حتى كلمات المحطات المقفولة — بمعناها ونطقها ووسم محطتها.</div>' +
        '<div class="dict-hero-stats">' +
          '<span><strong>' + openWords.length + '</strong> كلمة متاحة</span>' +
          '<span><strong>' + browse.openStations + '</strong> محطة مفتوحة</span>' +
          '<span><strong>' + browse.lockedStations + '</strong> مقفولة 🔒</span>' +
          '<span><strong>' + favVisible.length + '</strong> مفضلة ظاهرة</span></div>' +
        (wod ? '<div class="dict-wod"><span class="dict-wod-label">كلمة اليوم من محطة مفتوحة</span>' +
          '<strong class="ltr">' + esc(wod.word) + '</strong><span class="word-pron-inline">' +
          esc(Core.arabicPronunciation(wod.word)) + '</span><span>' + esc(wod.meaning) + '</span>' +
          '<button type="button" class="icon-btn speak-btn" data-station-speak="' + esc(wod.word) +
          '" data-rate="1" aria-label="اسمع كلمة اليوم">' + ICONS.speaker + '</button>' +
          '<button type="button" class="dict-go-station" data-go-station="' + wod.station +
          '">محطتها ' + wod.station + ' ‹</button></div>'
          : '<div class="dict-wod">افتح محطتك الأولى عشان كلمة اليوم تظهر من كلماتها.</div>') +
        '</div></div>';
      bindWordCards(hero);
    }
    // تصفح بالأقسام ثم المحطات كبطاقات؛ المقفولة بلا كلمات أبدًا.
    var browseEl = $("#dict-browse");
    if (browseEl) {
      var groupCards = browse.groups.map(function (g) {
        var active = dictFilter.group === g.id;
        return '<button type="button" class="dict-group-card' + (active ? " active" : "") +
          '" data-dict-browse-group="' + esc(g.id) + '" aria-pressed="' + active + '">' +
          '<strong>' + esc(g.label) + '</strong>' +
          '<small>' + g.openStations + ' مفتوحة من ' + g.stationCount + ' محطة</small>' +
          '<span class="dict-group-bar"><i style="width:' +
            Math.round(g.stationCount ? g.openStations * 100 / g.stationCount : 0) + '%"></i></span>' +
          '<small>' + g.openWords + ' كلمة متاحة' +
            (g.lockedStations ? ' · ' + g.lockedStations + ' مقفولة 🔒' : '') + '</small></button>';
      }).join("");
      var stationPool = browse.stations.filter(function (st) {
        return dictFilter.group === "all" || st.group === dictFilter.group;
      });
      var stationCards = stationPool.map(function (st) {
        var selected = String(dictFilter.station) === String(st.n) ||
          dictFilter.lockedStation === st.n;
        var badge = st.passed ? "مخلّصة ✓" : st.accessible ? "مفتوحة" : "مقفولة 🔒";
        var cls = st.passed ? "done" : st.accessible ? "open" : "locked";
        return '<button type="button" class="dict-station-card ' + cls +
          (selected ? " active" : "") + '" data-dict-browse-station="' + st.n +
          '" aria-label="المحطة ' + st.n + ' ' + esc(st.titleAr) + ' ' + badge + '">' +
          '<span class="dict-station-num">' + (st.accessible ? st.n : "🔒") + '</span>' +
          '<span class="dict-station-main"><strong>' + st.n + ' · ' + esc(st.titleAr) + '</strong>' +
          '<small><span class="ltr">' + esc(st.titleEn) + '</span></small>' +
          '<small>' + st.wordCount + ' كلمة · ' + badge + '</small></span></button>';
      }).join("");
      browseEl.innerHTML =
        '<div class="dict-browse-head"><h2>تصفح الأقسام</h2>' +
        '<button type="button" class="dict-browse-all' +
          (dictFilter.group === "all" && dictFilter.station === "all" && !dictFilter.lockedStation ? " active" : "") +
          '" data-dict-browse-all>كل المتاح</button></div>' +
        '<div class="dict-group-grid">' + groupCards + '</div>' +
        '<div class="dict-browse-head"><h2>محطات القسم</h2><small>المقفولة بلا قائمة كلمات، والبحث يكشف كلماتها</small></div>' +
        '<div class="dict-station-rail">' + stationCards + '</div>';
      browseEl.querySelector("[data-dict-browse-all]").addEventListener("click", function () {
        dictFilter.group = "all"; dictFilter.station = "all";
        dictFilter.lockedStation = 0; dictFilter.shown = 40; renderDictionary();
      });
      browseEl.querySelectorAll("[data-dict-browse-group]").forEach(function (b) {
        b.addEventListener("click", function () {
          dictFilter.group = b.getAttribute("data-dict-browse-group");
          dictFilter.station = "all"; dictFilter.lockedStation = 0;
          dictFilter.shown = 40; renderDictionary();
        });
      });
      browseEl.querySelectorAll("[data-dict-browse-station]").forEach(function (b) {
        b.addEventListener("click", function () {
          var n = +b.getAttribute("data-dict-browse-station");
          var st = null;
          browse.stations.forEach(function (x) { if (x.n === n) st = x; });
          if (st && st.accessible) {
            dictFilter.station = String(n); dictFilter.lockedStation = 0;
          } else {
            dictFilter.station = "all"; dictFilter.lockedStation = n;
          }
          dictFilter.shown = 40; renderDictionary();
          var listEl = $("#word-list");
          if (listEl) listEl.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    }
    var groups = browse.groups.map(function (g) { return g.id; });
    var groupEl = $("#dict-group-chips");
    groupEl.innerHTML = [{ id: "all", label: "كل المجموعات" }].concat(
      groups.map(function (g) { return { id: g, label: g }; })
    ).map(function (g) {
      return '<button class="chip' + (dictFilter.group === g.id ? " active" : "") +
        '" data-dict-group="' + esc(g.id) + '">' + esc(g.label) + "</button>";
    }).join("");
    groupEl.querySelectorAll("[data-dict-group]").forEach(function (b) {
      b.addEventListener("click", function () {
        dictFilter.group = b.getAttribute("data-dict-group");
        dictFilter.station = "all"; dictFilter.lockedStation = 0; dictFilter.shown = 40;
        renderDictionary();
      });
    });
    var stations = browse.stations.filter(function (st) {
      return dictFilter.group === "all" || st.group === dictFilter.group;
    });
    var stationEl = $("#dict-station-chips");
    stationEl.innerHTML = [{ n: "all", label: "كل المحطات المتاحة", locked: false }].concat(
      stations.map(function (st) {
        return { n: String(st.n), locked: !st.accessible,
          label: (st.accessible ? "" : "🔒 ") + "المحطة " + st.n + " — " + st.titleAr };
      })
    ).map(function (st) {
      var active = st.locked ? dictFilter.lockedStation === +st.n
        : String(dictFilter.station) === st.n;
      return '<button class="chip' + (active ? " active" : "") +
        (st.locked ? " chip-locked" : "") +
        '" data-dict-station="' + st.n + '">' + esc(st.label) + "</button>";
    }).join("");
    stationEl.querySelectorAll("[data-dict-station]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = b.getAttribute("data-dict-station");
        var st = null;
        browse.stations.forEach(function (x) { if (String(x.n) === n) st = x; });
        if (n !== "all" && st && !st.accessible) {
          dictFilter.station = "all"; dictFilter.lockedStation = st.n;
        } else {
          dictFilter.station = n; dictFilter.lockedStation = 0;
        }
        dictFilter.shown = 40;
        renderDictionary();
      });
    });
    var query = $("#dict-search").value;
    var favOnly = $("#dict-fav-only").checked;
    var list = $("#word-list");
    if (dictFilter.lockedStation && !String(query || "").trim()) {
      var locked = null;
      browse.stations.forEach(function (x) {
        if (x.n === dictFilter.lockedStation) locked = x;
      });
      $("#dict-count").textContent = locked
        ? "المحطة " + locked.n + " مقفولة · " + locked.wordCount + " كلمة هتظهر لما تفتحها"
        : "";
      list.innerHTML = locked ? lockedStationCard(locked) : "";
      var mapBtn = list.querySelector("[data-locked-map]");
      if (mapBtn) mapBtn.addEventListener("click", function () { nav("stations"); });
      return;
    }
    var searching = !!String(query || "").trim();
    var words = Core.filterDictionaryWords(searching ? DICT_WORDS : openWords, {
      group: searching ? "all" : dictFilter.group,
      station: searching ? "all" : dictFilter.station,
      favOnly: favOnly, favorites: state.favorites, query: query
    });
    var shownWords = words.slice(0, dictFilter.shown);
    $("#dict-count").textContent = words.length
      ? (searching
          ? "نتائج البحث في القاموس كله: الظاهر " + shownWords.length +
            " من " + words.length + " كلمة (المقفولة موسومة 🔒)"
          : "الظاهر " + shownWords.length + " من " + words.length +
            " كلمة من محطاتك المفتوحة والمخلّصة (" + openWords.length +
            " كلمة متاحة من " + browse.openStations + " محطة)" +
            (dictFilter.station === "all" && !favOnly
              ? " · العرض متنوع من محطاتك المتاحة" : ""))
      : "";
    if (!words.length) {
      list.innerHTML = favOnly
        ? '<div class="empty-state"><div class="big">مفيش مفضلة ظاهرة من محطاتك المفتوحة</div>مفضلة المحطات المقفولة هتظهر لما محطتها تفتح، ومش هتضيع.</div>'
        : '<div class="empty-state"><div class="big">مفيش نتائج في القاموس كله</div>جرّب إملاء تاني بالإنجليزي أو معنى بالعربي.</div>';
      return;
    }
    list.innerHTML = shownWords.map(wordCard).join("") +
      (words.length > shownWords.length
        ? '<button class="btn-primary" id="dict-more" style="width:100%;margin-top:12px">' +
          "عرض المزيد (" + (words.length - shownWords.length) + " كلمة باقية)</button>"
        : "");
    bindWordCards(list);
    stagger(list);
    var more = $("#dict-more");
    if (more) more.addEventListener("click", function () {
      dictFilter.shown += 40;
      renderDictionary();
    });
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
    ensureHomeworkAssignedAll();
    var sub = $("#home-homework-sub");
    if (sub) {
      var pending = Core.homeworkSummary(DATA, state.grade, state.homework).pending;
      sub.textContent = pending
        ? pending + " واجب منتظرك"
        : "واجبات مرحلتك خلصانة ✓";
    }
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
    var hero = el.querySelector(".progress-hero");
    if (hero) {
      hero.classList.add("tappable");
      hero.addEventListener("click", function (ev) {
        if (ev.target.closest("button")) return;
        nav("progress");
      });
    }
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

  // ---- v1.4: سكشن الامتحانات = امتحانات المستر المنشورة بس ----
  // مفيش محتوى عينة هنا: السكشن فاضي بحالة جميلة لحد ما المستر ينشر
  // امتحانًا موجهًا لمرحلة الطالب، وساعتها يدخل يمتحن وتتحفظ درجته
  // وغلطاته بشرحها في سجل محاولاته وتوصل للمالك في الداشبورد.
  // امتحانات المحطات (ذكية/مستر) في المحطات زي ما هي.
  function teacherAttempts() {
    return Core.sanitizeStationProgress(state.stations).attempts
      .filter(function (a) { return a.examType === "teacher"; })
      .slice().reverse();
  }
  function attemptWrongHtml(a) {
    var details = a.wrongDetails || [];
    if (!details.length) {
      return (a.wrongWords && a.wrongWords.length)
        ? '<p class="muted-note">كلمات غلطت فيها: <span class="ltr">' +
          esc(a.wrongWords.join(", ")) + "</span></p>"
        : '<p class="muted-note">من غير أخطاء، أحسنت!</p>';
    }
    return details.map(function (d, i) {
      return '<div class="review-item"><div class="q">' + (i + 1) + ". " +
        esc(d.q) + "</div>" +
        '<div class="yours">إجابتك: ' + esc(d.your || "من غير إجابة") + "</div>" +
        '<div class="right">الصح: ' + esc(d.correct) + "</div>" +
        (d.why ? '<div class="why">' + esc(d.why) + "</div>" : "") +
        "</div>";
    }).join("");
  }
  function renderExams() {
    var badge = $("#exam-mistakes-count");
    badge.hidden = !state.mistakes.length;
    badge.textContent = state.mistakes.length;
    $("#exam-mistakes-note").textContent = state.mistakes.length
      ? "عندك " + state.mistakes.length + " سؤال في بنك أخطائي. حلّ كل سؤال صح عشان يتشال من البنك."
      : "أي سؤال تغلط فيه في امتحانات المستر أو المحطات بيتحفظ هنا بشرحه، وبيتشال لما تحله صح. دلوقتي البنك فاضي، أحسنت!";
    var grade = state.profile ? state.profile.grade : state.grade;
    var sub = $("#exams-sub");
    if (sub) sub.textContent = isOwnerMode()
      ? "معاينة مالك: امتحانات المستر المنشورة لكل المراحل تظهر هنا للتجربة، ونتائج المعاينة مش بتترفع كطالب."
      : grade
        ? "امتحانات المستر المنشورة لمرحلتك (" + gradeLabel(grade) +
          ")، ودرجتك وغلطاتك بشرحها هيتحفظوا في سجلّك تحت."
        : "سجّل مرحلتك عشان امتحانات المستر الموجهة لها تظهر هنا.";
    if (sub && !isOwnerMode() && grade) {
      sub.textContent += " الامتحان بينزّل على جهازك أول ما تفتح بنت،" +
        " وبعدها تمتحن من غير نت ونتيجتك تتبعت لما النت يرجع.";
    }
    var exams = isOwnerMode()
      ? Core.sanitizeAnnouncements(announcements).filter(function (a) {
          return a.type === "exam" && a.station;
        })
      : Core.teacherExamsForStage(announcements, grade);
    // إزالة تكرار المحطة في معاينة المالك (أحدث إعلان لكل محطة).
    var seenStation = {};
    exams = exams.filter(function (a) {
      if (seenStation[a.station]) return false;
      seenStation[a.station] = true;
      return true;
    }).sort(function (a, b) { return b.createdAt - a.createdAt; });
    var attempts = teacherAttempts();
    // امتحان ظهر من الكاش المشفر (أو اتظهر يدويًا وإعلانه لسه
    // ما اتحدثش عند الطالب) يبان هنا حتى لو إعلانه مخفي لسه.
    if (!isOwnerMode()) {
      var listed = {};
      exams.forEach(function (a) { listed[a.station] = true; });
      Object.keys(teacherExamsCache).forEach(function (k) {
        var entry = teacherExamsCache[k];
        var exam = entry && entry.exam;
        if (!exam || listed[exam.station]) return;
        if (!Core.examVisibleToStage(exam, grade)) return;
        listed[exam.station] = true;
        exams.push({ station: exam.station,
          title: "امتحان جديد من المستر: " + exam.title,
          body: "", targetStages: exam.targetStages,
          createdAt: exam.publishedAt || entry.fetchedAt || 0 });
      });
      exams.sort(function (a, b) { return b.createdAt - a.createdAt; });
    }
    var list = $("#exam-list");
    list.innerHTML = syncPendingHtml() + (exams.length ? exams.map(function (a) {
      var mine = attempts.filter(function (t) { return t.station === a.station; });
      var best = mine.length
        ? Math.max.apply(null, mine.map(function (t) { return t.percent; })) : null;
      var cachedExam = cachedTeacherExamFor(a.station);
      var title = cachedExam ? cachedExam.title
        : a.title.replace(/^امتحان جديد من المستر:\s*/, "");
      return '<div class="card exam-card" data-teacher-exam="' + a.station + '">' +
        '<div class="card-head-row"><h3 class="card-title" style="margin:0">' +
        esc(title) + "</h3>" +
        (mine.length
          ? '<span class="status-tag status-done">أفضل: ' + best + "٪</span>"
          : '<span class="status-tag status-new">جديد من المستر</span>') +
        "</div>" +
        '<div class="word-meta"><span class="meta-tag">امتحان المستر الرسمي</span>' +
        '<span class="meta-tag">المحطة ' + a.station + "</span>" +
        '<span class="meta-tag">موجه لـ: ' +
        esc(a.targetStages.length
          ? a.targetStages.map(gradeLabel).join(" + ") : "كل المراحل") +
        "</span>" +
        (cachedTeacherExamFor(a.station)
          ? '<span class="meta-tag meta-tag-offline">منزّل على جهازك — يشتغل من غير نت ✓</span>'
          : '<span class="meta-tag">هيتنزّل على جهازك أول ما تفتح بنت</span>') +
        "</div>" +
        (a.body ? "<p>" + esc(a.body) + "</p>" : "") +
        '<p class="due-line">' + (mine.length
          ? "محاولاتك: " + mine.length + " · آخر نتيجة: " + mine[0].score +
            " من " + mine[0].total + " (" + mine[0].percent + "٪) · " +
            fmtDateTime(mine[0].at)
          : "لسه ما دخلتش الامتحان ده.") + "</p>" +
        '<button class="btn-primary btn-gold" data-teacher-exam-start="' +
        a.station + '">' + (mine.length ? "إعادة المحاولة" : "ابدأ الامتحان") +
        "</button></div>";
    }).join("")
      : '<div class="empty-state exams-empty"><div class="empty-logo">' +
        '<img src="logo-mark.jpg" alt="" width="72" height="72"></div>' +
        '<div class="big">لسه مفيش امتحان من المستر</div>' +
        "<p>السكشن ده فاضي دلوقتي. أول ما المستر ينشر امتحانًا لمرحلتك " +
        "هيظهر هنا وهيوصلك إشعار في الجرس، وتمتحن ودرجتك وغلطاتك " +
        "بشرحها هيتحفظوا في سجلّك.</p></div>");
    list.querySelectorAll("[data-teacher-exam-start]").forEach(function (b) {
      b.addEventListener("click", function () {
        openTeacherExam(+b.getAttribute("data-teacher-exam-start"));
      });
    });
    stagger(list);
    var hist = $("#exam-history");
    hist.innerHTML = attempts.length
      ? attempts.slice(0, 20).map(function (a) {
          return '<div class="card attempt-card"><div class="card-head-row">' +
            "<div><strong>" + esc(a.title || ("امتحان المحطة " + a.station)) +
            '</strong><div class="muted-note">المحطة ' + a.station +
            " · محاولة " + a.attemptNo + " · " + esc(fmtDateTime(a.at)) +
            "</div></div>" +
            '<span class="status-tag ' +
            (a.passed ? "status-done" : "status-overdue") + '">' +
            a.score + " من " + a.total + " (" + a.percent + "٪) " +
            (a.passed ? "ناجح ✓" : "لسه") + "</span></div>" +
            (attemptTagsHtml(a)
              ? '<p class="due-line">' + attemptTagsHtml(a) + "</p>" : "") +
            "<details class=\"attempt-wrong\"><summary>غلطاتي وشرحها (" +
            ((a.wrongDetails || []).length || (a.wrongWords || []).length) +
            ")</summary>" + attemptWrongHtml(a) + "</details></div>";
        }).join("")
      : '<div class="card"><p style="margin:0">لسه ما فيش محاولات امتحان مستر. أول امتحان تخلصه درجته وغلطاته بشرحها هيظهروا هنا ويتحفظوا في ملفك.</p></div>';
    fetchAnnouncements(false);
  }
  // فتح امتحان مستر من سكشن الامتحانات/الإشعار مباشرة (حتى لو محطته
  // لسه مقفولة في مسار المحطات: المستر وجّهه لمرحلتك فتدخله).
  function openTeacherExam(station) {
    if (!station) return;
    if (isOwnerMode()) {
      stationUi.n = station; stationUi.tab = "exam";
      location.hash = "station/" + station;
      show("station"); renderStation(); fetchTeacherExam(station);
      return;
    }
    if (!state.profile || state.profile.provider !== "google") {
      toast("امتحان المستر بيظهر وبيتحفظ لما تسجّل بحساب Google.");
      nav("exams");
      return;
    }
    function startWith(exam) {
      stationUi.n = station;
      stationUi.teacherExam = exam;
      stationUi.teacherExamState = "teacher";
      startStationExam({ returnTo: "exams" });
    }
    // أوفلاين: النسخة المنزّلة على الجهاز تكفي بالكامل.
    var cached = cachedTeacherExamFor(station);
    if (cached && navigator.onLine === false) { startWith(cached); return; }
    // مشفر وجه وقت ظهوره: فكّه محليًا من غير نت.
    var sealedEntry = sealedEntryFor(station);
    if (sealedEntry && Core.examRevealed(sealedEntry.sealed) &&
        navigator.onLine === false) {
      unsealDueExams().then(function () {
        var exam = cachedTeacherExamFor(station);
        if (exam) startWith(exam);
        else toast("معرفناش نفتح الامتحان من الجهاز. افتح بنت مرة وجرّب تاني.");
      });
      return;
    }
    if (sealedEntry && !Core.examRevealed(sealedEntry.sealed)) {
      toast("الامتحان ده مش متاح دلوقتي.");
      nav("exams"); renderExams();
      return;
    }
    toast("بنجيب امتحان المستر…");
    freshIdToken(function (uid, idToken) {
      if (!uid || !idToken) {
        if (cached) { startWith(cached); return; }
        toast("معرفناش نجيب الامتحان. اتأكد من النت وجرّب تاني.");
        return;
      }
      var url = firestoreDocUrl("stationExams", "station-" + station);
      fetch(url, { headers: { "Authorization": "Bearer " + idToken } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (doc) {
          var exam = Core.teacherExamFromDoc(doc);
          var grade = state.profile.grade;
          if (!exam || !Core.examVisibleToStage(exam, grade)) {
            if (cached) { startWith(cached); return; }
            // يمكن مخفي لسه: نزّل المشفر للكاش وخلاص.
            prefetchTeacherExam(station, null);
            toast("الامتحان ده مش متاح لمرحلتك دلوقتي، أو المستر وقّف نشره.");
            nav("exams"); renderExams();
            return;
          }
          cacheTeacherExam(exam);
          startWith(exam);
        })
        .catch(function () {
          if (cached) { startWith(cached); return; }
          toast("معرفناش نجيب الامتحان. اتأكد من النت وجرّب تاني.");
        });
    });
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
      " من " + r.wordsTotal + " كلمة من محطات الكتاب المستوردة.</p></div>" +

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
    if (currentView === "progress") renderProgressView();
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
          body: "معاد مذاكرتك جه. No Pain No Gain — مع مستر خالد الباز"
        });
      } catch (e) { /* تجاهل */ }
    }
  }

  // ---- فلاش كاردز ----
  var flash = null; // {queue:[ids], idx, flipped, knownCount, learningCount, requeues:{}}
  function startFlashcards() {
    var queue = Core.buildDictionaryFlashQueue(accessibleDictWords(), state.flashcards, null, 20);
    flash = { queue: queue, idx: 0, flipped: false, knownCount: 0, learningCount: 0, requeues: {} };
    $("#flash-sub").textContent =
      "جولة " + queue.length + " بطاقة من كلمات محطاتك المفتوحة والمخلّصة فقط (" +
      accessibleDictWords().length + " كلمة متاحة). الكلمات اللي لسه بتحفظها هترجع لك أكثر.";
    renderFlash();
  }
  function renderFlash() {
    var body = $("#flash-body");
    if (!flash) return;
    if (flash.idx >= flash.queue.length) {
      var fs = Core.flashStats(accessibleDictWords(), "all", state.flashcards);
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
    var w = DICT_BY_ID[flash.queue[flash.idx]];
    if (!w) { flash.idx++; renderFlash(); return; }
    var pct = Math.round((flash.idx / flash.queue.length) * 100);
    var front =
      '<div class="flash-word">' + esc(w.word) + "</div>" +
      pronHtml(w.word, "word-pron-center") +
      '<div class="flash-pos">' + esc(wordSourceTag(w)) + "</div>" +
      '<div class="flash-hint">افتكر معناها، واسمع نطقها، وبعدين دوس على البطاقة لقلبها</div>' +
      '<span class="meta-tag">' + esc(w.group) + "</span>";
    var back =
      '<div class="flash-word" style="font-size:30px">' + esc(w.word) + "</div>" +
      '<div class="flash-meaning">' + esc(w.meaning) + "</div>" +
      (w.extra ? '<div class="flash-example"><span class="en">' + esc(w.extra) +
        "</span></div>" : "") +
      '<span class="meta-tag">' + esc(wordSourceTag(w)) + "</span>";
    body.innerHTML =
      '<div class="quiz-meta"><span>فلاش كاردز — قاموس المحطات' +
      '</span><span>بطاقة ' + (flash.idx + 1) + " من " + flash.queue.length + "</span></div>" +
      '<div class="quiz-progress"><div style="width:' + pct + '%"></div></div>' +
      '<div class="flash-scene"><div class="flash-card' + (flash.flipped ? " flipped" : "") +
      '" id="flash-card" role="button" tabindex="0" aria-label="بطاقة ' + esc(w.word) + '، دوس لقلبها">' +
        '<div class="flash-face front">' + front + "</div>" +
        '<div class="flash-face back">' + back + "</div>" +
      "</div></div>" +
      '<div class="flash-audio-row">' +
        '<button class="icon-btn speak-btn" data-station-speak="' + esc(w.word) + '" data-rate="1" aria-label="اسمع نطق ' + esc(w.word) + ' بصوت بشري">' + ICONS.speaker + "</button>" +
        '<button class="slow-btn" data-station-speak="' + esc(w.word) + '" data-rate="0.65" aria-label="اسمع نطق ' + esc(w.word) + ' ببطء">ببطء</button>' +
      "</div>" +
      '<div class="flash-actions">' +
        '<button class="btn-known" id="flash-known"' + (flash.flipped ? "" : " disabled") + ">أعرفها</button>" +
        '<button class="btn-learning" id="flash-learning"' + (flash.flipped ? "" : " disabled") + ">لسه بحفظها</button>" +
      "</div>" +
      '<p class="muted-note" id="flash-flip-note" style="text-align:center"' +
      (flash.flipped ? " hidden" : "") +
      ">اقلب البطاقة الأول عشان تختار أعرفها ولا لسه بحفظها.</p>";
    bindWordCards(body);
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
                    train: null, studyMode: "card", cardIdx: null,
                    listFilter: "all", revealed: false, hideMeanings: true,
                    revealedIds: {}, review: null, flowDone: false };
  function stationMeta(n) { return Core.stationByNumber(DATA, n); }
  // معاينة المالك: كل المحطات المستوردة مفتوحة للتصفح، وتقدم المعاينة
  // محفوظ لوحده ومش بيترفع. الطالب العادي تقدمه الحقيقي زي ما هو.
  function effectiveStationProgress() {
    if (!isOwnerMode()) return state.stations;
    var p = Core.sanitizeStationProgress(state.stations);
    p.adminUnlockThrough = 100;
    return p;
  }
  function stationStateOf(n) {
    var found = null;
    Core.stationStates(DATA, effectiveStationProgress()).forEach(function (st) {
      if (st.n === n) found = st;
    });
    return found;
  }
  function renderHomeStations() {
    var el = $("#home-stations");
    if (!el) return;
    // أهم إجراء قدام الطالب: امتحان مستر منتظر (غير مقروء) الأول،
    // وبعده محطته الحالية.
    var waitingExam = null;
    if (!isOwnerMode() && state.profile) {
      waitingExam = Core.waitingTeacherExam(studentNotifications(),
        (state.stations && state.stations.attempts) || []);
    }
    var nextTitle = $("#home-next-title");
    if (nextTitle) nextTitle.textContent =
      waitingExam ? "امتحان منتظرك" : "كمّل من هنا";
    if (waitingExam) {
      el.innerHTML =
        '<div class="progress-hero home-exam-waiting"><div class="card-head-row"><div>' +
        '<div class="big-num" style="font-size:24px">' +
        esc(waitingExam.title.replace(/^امتحان جديد من المستر:\s*/, "")) +
        "</div><div>امتحان المستر الرسمي · المحطة " + waitingExam.station +
        "</div></div>" +
        '<span class="streak-flame" style="color:var(--gold-soft)">جديد</span></div>' +
        (waitingExam.body
          ? '<p class="muted-note">' + esc(waitingExam.body) + "</p>" : "") +
        '<button class="btn-primary btn-gold" id="home-exam-open">ابدأ الامتحان دلوقتي</button></div>';
      $("#home-exam-open").addEventListener("click", function () {
        openStudentNotification(waitingExam);
      });
      var examHero = el.querySelector(".home-exam-waiting");
      if (examHero) {
        examHero.classList.add("tappable");
        examHero.addEventListener("click", function (ev) {
          if (ev.target.closest("button")) return;
          openStudentNotification(waitingExam);
        });
      }
      return;
    }
    var sum = Core.stationSummary(DATA, effectiveStationProgress());
    var cur = stationMeta(sum.current);
    var curState = stationStateOf(sum.current);
    el.innerHTML =
      '<div class="progress-hero home-next-compact"><div class="home-next-main">' +
      '<div class="big-num">المحطة ' + sum.current + '</div>' +
      '<div class="home-next-sub">' + esc(cur ? cur.titleAr : "") +
      (cur ? ' · <span class="ltr">' + esc(cur.titleEn) + "</span>" : "") +
      "</div>" +
      '<p class="muted-note">' +
      (isOwnerMode()
        ? "معاينة مالك: كل المحطات مفتوحة للتصفح."
        : curState && !curState.imported
          ? "كلماتها لسه بتتجهز وهتنزل قريبًا."
          : "ذاكر كلماتها وامتحن عليها؛ النجاح من " + sum.passPercent +
            "٪ يفتح اللي بعدها.") +
      "</p></div>" +
      '<button class="btn-primary btn-gold" id="home-stations-open">' +
      (curState && curState.imported ? "كمّل دلوقتي" : "خريطة المحطات") +
      "</button></div>";
    function openCurrentStation() {
      if (curState && curState.imported) location.hash = "station/" + sum.current;
      else nav("stations");
    }
    $("#home-stations-open").addEventListener("click", openCurrentStation);
    var stHero = el.querySelector(".progress-hero");
    if (stHero) {
      stHero.classList.add("tappable");
      stHero.addEventListener("click", function (ev) {
        if (ev.target.closest("button")) return;
        openCurrentStation();
      });
    }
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
    renderMergedTabs("stations");
    var sum = Core.stationSummary(DATA, effectiveStationProgress());
    var states = Core.stationStates(DATA, effectiveStationProgress());
    var imported = states.filter(function (st) { return st.imported; }).length;
    $("#stations-sub").textContent = isOwnerMode()
      ? "معاينة مالك كنوز: كل المحطات المستوردة (" + imported +
        " من 100) مفتوحة لك للتصفح والامتحان التجريبي، ونتائج المعاينة مش بتترفع كطالب."
      : "مسار قاموس مستر خالد الباز: 100 محطة متسلسلة. ابدأ بمحطتك الحالية، " +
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
          (st.adminUnlocked ? (isOwnerMode() ? " · معاينة مالك" : " · فتحها لك المستر") : "") +
          "</span></span>" + stationStatusTag(st) + "</button>";
      }).join("");
    });
    var list = $("#stations-list");
    list.innerHTML = html;
    animateBars(list);
    stagger(list);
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
                    flashFlipped: false, train: null, studyMode: "card",
                    cardIdx: null, listFilter: "all", revealed: false,
                    hideMeanings: true, revealedIds: {}, review: null,
                    flowDone: false };
    }
    renderStation();
    fetchTeacherExam(n);
    return true;
  }
  // امتحان المستر المنشور للمحطة من Firestore (stationExams/station-N).
  // أي فشل (نت/قواعد لسه ما اتنشرتش/مفيش امتحان) يخلي الامتحان الذكي هو البديل.
  function fetchTeacherExam(n) {
    // الكاش أولًا: الامتحان المنزّل يبان فورًا ويشتغل أوفلاين،
    // والمخفي المشفر ما يبانش أصلًا لحد وقت ظهوره.
    var cached = cachedTeacherExamFor(n);
    if (cached) {
      stationUi.teacherExam = cached;
      stationUi.teacherExamState = "teacher";
    } else if (stationUi.teacherExamState !== "teacher") {
      stationUi.teacherExam = null;
      stationUi.teacherExamState = "idle";
    }
    if (!googleConfigured() || !state.profile ||
        state.profile.provider !== "google") {
      if (!cached) stationUi.teacherExamState = "none";
      renderStationExamCard();
      return;
    }
    if (navigator.onLine === false) {
      if (!cached) {
        // يمكن المشفر جه وقته: فكّه محليًا.
        unsealDueExams().then(function () {
          var exam = cachedTeacherExamFor(n);
          if (exam && stationUi.n === n) {
            stationUi.teacherExam = exam;
            stationUi.teacherExamState = "teacher";
          } else if (stationUi.n === n) {
            stationUi.teacherExamState = "none";
          }
          renderStationExamCard();
        });
      } else {
        renderStationExamCard();
      }
      return;
    }
    if (!cached) stationUi.teacherExamState = "loading";
    renderStationExamCard();
    freshIdToken(function (uid, idToken) {
      if (!uid || !idToken) {
        if (stationUi.n === n && !cached) {
          stationUi.teacherExamState = "none";
          renderStationExamCard();
        }
        return;
      }
      var url = firestoreDocUrl("stationExams", "station-" + n);
      fetch(url, { headers: { "Authorization": "Bearer " + idToken } })
        .then(function (r) {
          if (r.status === 403) return { forbidden: true };
          if (r.status === 404) return { gone: true };
          return r.ok ? r.json().then(function (doc) {
            return { doc: doc };
          }) : { error: true };
        })
        .then(function (res) {
          if (stationUi.n !== n) return;
          if (res.forbidden) {
            // مخفي لسه أو مش لمرحلتك: نزّل المشفر، والطالب يشوف
            // الامتحان الذكي لحد وقت الظهور.
            prefetchTeacherExam(n, { manualHidden: true });
            if (!cached) {
              stationUi.teacherExam = null;
              stationUi.teacherExamState = "none";
            }
            renderStationExamCard();
            return;
          }
          if (res.gone) {
            uncacheTeacherExam(n);
            stationUi.teacherExam = null;
            stationUi.teacherExamState = "none";
            renderStationExamCard();
            return;
          }
          if (res.error) {
            if (!cached) stationUi.teacherExamState = "none";
            renderStationExamCard();
            return;
          }
          var exam = Core.teacherExamFromDoc(res.doc);
          var myGrade = (state.profile && state.profile.grade) || state.grade;
          if (exam && Core.examTargetedToStage(exam, myGrade) &&
              !Core.examRevealed(exam)) {
            prefetchTeacherExam(n, { manualHidden: true });
            stationUi.teacherExam = null;
            stationUi.teacherExamState = "none";
            renderStationExamCard();
            return;
          }
          stationUi.teacherExam =
            (exam && Core.examVisibleToStage(exam, myGrade)) ? exam : null;
          if (stationUi.teacherExam) cacheTeacherExam(stationUi.teacherExam);
          stationUi.teacherExamState =
            stationUi.teacherExam ? "teacher" : "none";
          renderStationExamCard();
        })
        .catch(function () {
          if (stationUi.n !== n) return;
          if (!cached) {
            stationUi.teacherExam = null;
            stationUi.teacherExamState = "none";
          }
          renderStationExamCard();
        });
    });
  }

  // ---- v1.5: نطق بشري بفهرس موثّق + كاش على الجهاز ----
  // الخطة من Core.audioPlan: تسجيل مباشر، أو تسجيلات مكوّنات العبارة
  // ورا بعض، أو أقرب صيغة مسجلة (موسومة)، أو مرشحات لكلمة معدّلة.
  // كل ملف بيتنزّل مرة ويتحفظ في IndexedDB، فالسماع بعد كده أوفلاين.
  var stationAudio = { word: null, urls: [], files: [], idx: 0, rate: 1,
                       kind: "none", objectUrl: null };
  var audioDbPromise = null;
  function audioDb() {
    if (audioDbPromise) return audioDbPromise;
    audioDbPromise = new Promise(function (resolve) {
      try {
        if (!("indexedDB" in window)) { resolve(null); return; }
        var req = indexedDB.open("konoz_audio_cache_v1", 1);
        req.onupgradeneeded = function () {
          req.result.createObjectStore("files", { keyPath: "file" });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return audioDbPromise;
  }
  function audioCacheGet(file) {
    return audioDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction("files", "readonly");
          var req = tx.objectStore("files").get(file);
          req.onsuccess = function () {
            resolve(req.result && req.result.blob ? req.result.blob : null);
          };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }
  function audioCachePut(file, blob) {
    audioDb().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction("files", "readwrite");
        tx.objectStore("files").put({ file: file, blob: blob, at: Date.now() });
        // سقف بسيط: لو الكاش كبر عن 600 ملف نمسح الأقدم.
        var countReq = tx.objectStore("files").count();
        countReq.onsuccess = function () {
          if (countReq.result <= 600) return;
          var cursorReq = tx.objectStore("files").openCursor();
          var toDelete = countReq.result - 500;
          cursorReq.onsuccess = function () {
            var cursor = cursorReq.result;
            if (cursor && toDelete > 0) {
              cursor.delete(); toDelete--; cursor.continue();
            }
          };
        };
      } catch (e) { /* الكاش تحسين، مش شرط للتشغيل */ }
    });
  }
  function playStationWord(word, rate) {
    var plan = Core.audioPlan(word);
    if (plan.kind === "none" || !plan.urls.length) {
      toast("كلمة «" + word + "» لسه ملهاش تسجيل نطق بشري حر متاح. " +
            "اقرأها بصوت عالي وكمّل، ومفيش نطق جهاز بديل.");
      return;
    }
    if (!audioEl) audioEl = $("#word-audio");
    stationAudio = { word: word, urls: plan.urls, files: plan.files,
                     idx: 0, rate: rate || 1, kind: plan.kind,
                     objectUrl: null };
    if (plan.kind === "close") {
      toast("بنطق «" + word + "» بأقرب صيغة مسجلة بصوت بشري.");
    }
    tryStationAudio();
  }
  function markPlayingButtons() {
    $all("[data-station-speak]").forEach(function (b) {
      b.classList.toggle("playing",
        b.getAttribute("data-station-speak") === stationAudio.word &&
        (+b.getAttribute("data-rate") || 1) === (stationAudio.rate || 1));
    });
  }
  function tryStationAudio() {
    if (!audioEl) audioEl = $("#word-audio");
    if (!stationAudio.word) return;
    var file = stationAudio.files[stationAudio.idx];
    var url = stationAudio.urls[stationAudio.idx];
    var myWord = stationAudio.word, myIdx = stationAudio.idx;
    markPlayingButtons();
    audioCacheGet(file).then(function (blob) {
      if (stationAudio.word !== myWord || stationAudio.idx !== myIdx) return;
      if (blob) {
        if (stationAudio.objectUrl) URL.revokeObjectURL(stationAudio.objectUrl);
        stationAudio.objectUrl = URL.createObjectURL(blob);
        startAudioSrc(stationAudio.objectUrl);
        return;
      }
      // شغّل مباشرة من غير انتظار، ونزّل نسخة للكاش في الخلفية عشان
      // السماع اللي بعده يبقى أوفلاين.
      startAudioSrc(url);
      if (typeof fetch === "function") {
        fetch(url).then(function (r) {
          if (!r.ok) throw new Error("http " + r.status);
          return r.blob();
        }).then(function (fresh) {
          audioCachePut(file, fresh);
        }).catch(function () { /* التشغيل المباشر هو الأساس */ });
      }
    });
  }
  function startAudioSrc(src) {
    try { audioEl.pause(); } catch (e) { /* تجاهل */ }
    audioEl.src = src;
    audioEl.playbackRate = stationAudio.rate || 1;
    if ("preservesPitch" in audioEl) audioEl.preservesPitch = true;
    var p = audioEl.play();
    if (p && typeof p.catch === "function") {
      p.catch(function () { nextStationAudio(true); });
    }
  }
  function nextStationAudio(failed) {
    if (!stationAudio.word) return;
    if (failed) stationAudio.failedAny = true;
    // مرشحات كلمة معدّلة: جرّب اللي بعده. مكوّنات عبارة: كمّل للكلمة
    // اللي بعدها. فشل ملف موثّق: جرّب مرشحات Commons قبل الاستسلام.
    if (failed && stationAudio.kind !== "candidate" &&
        stationAudio.idx === 0 && stationAudio.files.length === 1) {
      var cand = Core.audioPlan(stationAudio.word, {});
      if (cand.kind === "candidate" && cand.urls.length) {
        stationAudio.kind = "candidate";
        stationAudio.files = cand.files;
        stationAudio.urls = cand.urls;
        stationAudio.idx = 0;
        tryStationAudio();
        return;
      }
    }
    stationAudio.idx++;
    if (stationAudio.idx < stationAudio.urls.length) {
      if (stationAudio.kind === "candidate" && !failed) {
        finishStationAudio();
        return;
      }
      tryStationAudio();
      return;
    }
    if (failed || stationAudio.failedAny) {
      var word = stationAudio.word;
      finishStationAudio();
      toast("كلمة «" + word + "» لسه من غير تسجيل نطق بشري متاح، أو النت مش شغال. " +
            "النطق بيتنزّل عند الطلب وبيتحفظ على جهازك بعد أول سماع.");
      return;
    }
    finishStationAudio();
  }
  function finishStationAudio() {
    stationAudio = { word: null, urls: [], files: [], idx: 0, rate: 1,
                     kind: "none", objectUrl: null };
    $all("[data-station-speak]").forEach(function (b) {
      b.classList.remove("playing");
    });
  }
  function bindStationSpeak(container) {
    container.querySelectorAll("[data-station-speak]").forEach(function (b) {
      b.addEventListener("click", function () {
        playStationWord(b.getAttribute("data-station-speak"),
          +b.getAttribute("data-rate") || 1);
      });
    });
  }
  function stationDictWords(n) {
    return DICT_WORDS.filter(function (w) { return w.station === n; });
  }
  // ---- v1.7: شاشة محطة واحدة — هيرو تقدم + مسار مذاكرة متدفق ----
  // مفيش تقسيم كلمات: المسار بيمشي على كلمات المحطة كلها بترتيب
  // الكتاب وبيكمّل تلقائيًا من أول كلمة لسه ما اتحفظتش، والقائمة
  // فيها الكلمات كلها ببحث وفلترة بالحالة. تقدم الحفظ بنفس المعرفات.
  function renderStation() {
    var n = stationUi.n, meta = stationMeta(n), st = stationStateOf(n);
    var words = stationDictWords(n);
    var study = Core.stationStudyStats(words, state.flashcards);
    var attempts = Core.stationAttemptsFor(state.stations, n);
    var last = attempts.length ? attempts[attempts.length - 1] : null;
    var html =
      '<section class="station-hero" aria-label="محطتك وتقدم حفظها">' +
      '<div class="station-hero-top"><div class="station-hero-main">' +
      '<div class="station-kicker">المحطة ' + n + " من 100</div>" +
      '<div class="station-hero-title">' + esc(meta.titleAr) + "</div>" +
      '<div class="station-hero-en ltr">Station ' + n + " · " +
      esc(meta.titleEn) + "</div>" +
      '<div class="station-hero-meta" id="station-study-tag">حفظت ' +
      study.known + " من " + study.total + " كلمة" +
      (st.passed ? " · خلصت ✓ أفضل: " + st.bestPercent + "٪" : "") +
      (attempts.length ? " · محاولات: " + attempts.length +
        " · آخر: " + last.percent + "٪" : "") + "</div></div>" +
      '<div class="station-ring" style="--p:' + study.percent +
      '" role="img" aria-label="نسبة حفظ المحطة ' + study.percent + '٪">' +
      '<div class="station-ring-inner"><strong>' + study.percent +
      '٪</strong><span>حفظ</span></div></div></div>' +
      '<div class="bar-track station-hero-bar"><div class="bar-fill" data-w="' +
      study.percent + '"></div></div>' +
      '<div class="station-hero-stats" role="group" aria-label="كلمات المحطة بحالتها">' +
      [["known", "حفظتها", study.known], ["learning", "لسه بحفظها", study.learning],
       ["new", "جديدة", study.unseen]].map(function (x) {
        return '<button class="station-stat stat-' + x[0] +
          '" data-hero-filter="' + x[0] + '"><strong>' + x[2] +
          "</strong><span>" + x[1] + "</span></button>";
      }).join("") + "</div></section>" +
      '<div class="station-main-nav" role="group" aria-label="أقسام المحطة">' +
      [["words", "ذاكر المحطة"], ["exam", "امتحان المحطة"]].map(function (t) {
        return '<button class="station-main-btn' +
          (stationUi.tab === t[0] ? " active" : "") +
          '" data-station-tab="' + t[0] + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="station-sub-nav" role="group" aria-label="تدريب إضافي">' +
      '<span>تدريب إضافي:</span>' +
      [["flash", "فلاش كاردز"], ["train", "تدريب سريع"]].map(function (t) {
        return '<button class="chip' + (stationUi.tab === t[0] ? " active" : "") +
          '" data-station-tab="' + t[0] + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div id="station-tab-body"></div>';
    var detail = $("#station-detail");
    detail.innerHTML = html;
    animateBars(detail);
    detail.querySelectorAll("[data-station-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        stationUi.tab = b.getAttribute("data-station-tab");
        stationUi.review = null;
        renderStation();
      });
    });
    detail.querySelectorAll("[data-hero-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        stationUi.tab = "words";
        stationUi.studyMode = "list";
        stationUi.listFilter = b.getAttribute("data-hero-filter");
        stationUi.review = null;
        renderStation();
      });
    });
    if (stationUi.tab === "words") renderStationWords(words);
    else if (stationUi.tab === "flash") renderStationFlash(words);
    else if (stationUi.tab === "train") renderStationTrain(words);
    else renderStationExamCard();
  }
  function markStationWord(w, known) {
    state.flashcards = Core.recordFlash(state.flashcards, w.id, known);
    touchActivity(1);
  }
  function stationWordState(w) {
    var e = state.flashcards[w.id];
    return e ? e.last : "";
  }
  function studyStatusPill(w) {
    var mark = stationWordState(w);
    return '<span class="study-pill pill-' +
      (mark === "known" ? "known" : mark === "learning" ? "learning" : "new") +
      '">' + (mark === "known" ? "حفظتها ✓" :
              mark === "learning" ? "لسه بحفظها" : "جديدة") + "</span>";
  }
  function studyCardHtml(w, posLabel) {
    return '<div class="study-card" id="study-card">' +
      '<div class="study-card-top"><span class="study-pos">' + esc(posLabel) +
      "</span>" + studyStatusPill(w) + "</div>" +
      '<div class="study-word">' + esc(w.word) + "</div>" +
      pronHtml(w.word, "word-pron-center") +
      '<div class="flash-pos">' + esc(wordSourceTag(w)) + "</div>" +
      '<div class="study-audio-row">' +
      '<button class="study-listen" data-station-speak="' + esc(w.word) +
      '" data-rate="1" aria-label="اسمع نطق ' + esc(w.word) +
      ' بصوت بشري">' + ICONS.speaker + "<span>اسمعها</span></button>" +
      '<button class="study-listen study-listen-slow" data-station-speak="' +
      esc(w.word) + '" data-rate="0.65" aria-label="اسمع نطق ' +
      esc(w.word) + ' ببطء"><span>ببطء</span></button></div>' +
      '<div class="study-meaning-zone">' +
      (stationUi.revealed
        ? '<div class="study-meaning" id="study-meaning">' + esc(w.meaning) +
          "</div>" +
          (w.extra ? '<div class="flash-example"><span class="en">' +
            esc(w.extra) + "</span></div>" : "") +
          '<button class="study-hide-link" id="study-hide">اخفي المعنى</button>'
        : '<div class="study-meaning study-hidden" id="study-meaning" aria-hidden="true">' +
          esc(w.meaning) + "</div>" +
          '<p class="flash-hint">افتكر المعنى الأول… وبعدين اكشفه</p>' +
          '<button class="btn-primary btn-gold study-reveal-btn" id="study-reveal">اكشف المعنى</button>') +
      "</div></div>" +
      '<div class="flash-actions study-actions">' +
      '<button class="btn-learning" id="study-learning"' +
      (stationUi.revealed ? "" : " disabled") + ">لسه بحفظها</button>" +
      '<button class="btn-known" id="study-known"' +
      (stationUi.revealed ? "" : " disabled") + ">حفظتها ✓</button></div>" +
      (stationUi.revealed ? "" :
        '<p class="muted-note study-mark-hint">اكشف المعنى الأول عشان تعلّم حفظتها ولا لسه.</p>');
  }
  function bindStudyCard(body, w, onMark) {
    bindStationSpeak(body);
    var reveal = $("#study-reveal");
    if (reveal) reveal.addEventListener("click", function () {
      stationUi.revealed = true;
      renderStationWords(stationDictWords(stationUi.n));
    });
    var hide = $("#study-hide");
    if (hide) hide.addEventListener("click", function () {
      stationUi.revealed = false;
      renderStationWords(stationDictWords(stationUi.n));
    });
    var knownBtn = $("#study-known"), learningBtn = $("#study-learning");
    if (knownBtn) knownBtn.addEventListener("click", function () { onMark(w, true); });
    if (learningBtn) learningBtn.addEventListener("click", function () { onMark(w, false); });
  }
  // شريط مسار: كلمة x من الكل + شريط تقدم + نقط حالة مضغوطة
  function studyFlowBarHtml(words, idx) {
    var pct = words.length ? Math.round((idx + 1) / words.length * 100) : 0;
    return '<div class="study-flow" aria-label="تقدمك في مسار المحطة">' +
      '<div class="study-flow-head"><strong>كلمة ' + (idx + 1) + " من " +
      words.length + '</strong><span>مسار المحطة كلها · <bdi>' + pct +
      "٪</bdi></span></div>" +
      '<div class="quiz-progress study-flow-track"><div style="width:' + pct +
      '%"></div></div></div>';
  }
  function studyNextStepsHtml(words) {
    var study = Core.stationStudyStats(words, state.flashcards);
    var hard = study.learning;
    return '<div class="study-next-steps">' +
      '<button class="btn-ghost study-step-btn" id="station-review-start">' +
      (hard ? "راجع الصعب (" + hard + ")" : "مراجعة سريعة قبل الامتحان") +
      "</button>" +
      '<button class="btn-primary btn-gold study-step-btn" id="study-go-exam">' +
      "امتحان المحطة</button></div>";
  }
  function studyModeSwitchHtml() {
    return '<div class="study-mode" role="group" aria-label="طريقة المذاكرة">' +
      '<button class="study-mode-btn' +
      (stationUi.studyMode === "card" ? " active" : "") +
      '" data-study-mode="card">بطاقة بطاقة</button>' +
      '<button class="study-mode-btn' +
      (stationUi.studyMode === "list" ? " active" : "") +
      '" data-study-mode="list">كل الكلمات</button></div>';
  }
  function studyRowHtml(w, pos) {
    var mark = stationWordState(w);
    var revealed = !stationUi.hideMeanings || stationUi.revealedIds[w.id];
    return '<article class="word-card station-word study-row" data-word-id="' +
      esc(w.id) + '"><div class="word-head"><div class="word-main">' +
      '<div class="study-row-top"><span class="study-row-num">' + pos +
      "</span>" + studyStatusPill(w) +
      '<button class="study-jump" data-study-jump="' + esc(w.id) +
      '">ذاكرها بطاقة</button></div>' +
      '<div class="word-en">' + esc(w.word) + "</div>" + pronHtml(w.word) +
      (revealed
        ? '<div class="word-meaning">' + esc(w.meaning) + "</div>" +
          (w.extra ? '<div class="word-extra"><span class="ltr">' + esc(w.extra) +
            "</span></div>" : "")
        : '<button class="study-row-reveal" data-study-reveal="' + esc(w.id) +
          '">المعنى مخفي — دوس للكشف</button>') +
      '</div><div class="word-actions">' +
      '<button class="icon-btn speak-btn" data-station-speak="' + esc(w.word) +
      '" data-rate="1" aria-label="اسمع نطق ' + esc(w.word) + ' بصوت بشري">' +
      ICONS.speaker + "</button>" +
      '<button class="slow-btn" data-station-speak="' + esc(w.word) +
      '" data-rate="0.65" aria-label="اسمع نطق ' + esc(w.word) +
      ' ببطء">ببطء</button></div></div>' +
      '<div class="study-row-marks">' +
      '<button class="mark-btn' + (mark === "learning" ? " mark-learning-on" : "") +
      '" data-study-mark="learning" data-word-id="' + esc(w.id) +
      '" aria-pressed="' + (mark === "learning") + '">لسه بحفظها</button>' +
      '<button class="mark-btn' + (mark === "known" ? " mark-known-on" : "") +
      '" data-study-mark="known" data-word-id="' + esc(w.id) +
      '" aria-pressed="' + (mark === "known") + '">حفظتها ✓</button>' +
      "</div></article>";
  }
  function bindStudyRows(body, words) {
    bindStationSpeak(body);
    body.querySelectorAll("[data-study-reveal]").forEach(function (b) {
      b.addEventListener("click", function () {
        stationUi.revealedIds[b.getAttribute("data-study-reveal")] = true;
        renderStationWords(words);
      });
    });
    body.querySelectorAll("[data-study-mark]").forEach(function (b) {
      b.addEventListener("click", function () {
        var w = DICT_BY_ID[b.getAttribute("data-word-id")];
        if (!w) return;
        var y = window.scrollY;
        markStationWord(w, b.getAttribute("data-study-mark") === "known");
        renderStation();
        window.scrollTo(0, y);
      });
    });
    body.querySelectorAll("[data-study-jump]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-study-jump");
        for (var i = 0; i < words.length; i++) {
          if (words[i].id === id) { stationUi.cardIdx = i; break; }
        }
        stationUi.studyMode = "card";
        stationUi.flowDone = false;
        stationUi.revealed = false;
        renderStationWords(words);
        var card = $("#study-card");
        if (card && card.scrollIntoView) {
          try { card.scrollIntoView({ block: "center" }); } catch (e) { /* تجاهل */ }
        }
      });
    });
  }
  function renderStationWords(words) {
    var body = $("#station-tab-body");
    if (!body) return;
    if (stationUi.review) { renderStationReview(words); return; }
    var study = Core.stationStudyStats(words, state.flashcards);
    if (stationUi.studyMode === "list") {
      var shown = Core.filterStationWords(words, state.flashcards,
        stationUi.listFilter, stationUi.query);
      var posById = {};
      words.forEach(function (w, i) { posById[w.id] = i + 1; });
      var filters = [["all", "الكل", study.total],
                     ["known", "حفظتها", study.known],
                     ["learning", "لسه", study.learning],
                     ["new", "جديدة", study.unseen]];
      body.innerHTML = studyModeSwitchHtml() +
        '<div class="search-box"><input id="station-search" type="search" ' +
        'placeholder="ابحث بالإنجليزي أو العربي…" value="' +
        esc(stationUi.query) + '" aria-label="بحث في كلمات المحطة"></div>' +
        '<div class="chip-row study-filters" role="group" aria-label="فلترة كلمات المحطة بحالتها">' +
        filters.map(function (f) {
          return '<button class="chip' +
            (stationUi.listFilter === f[0] ? " active" : "") +
            '" data-study-filter="' + f[0] + '">' + f[1] + " · " + f[2] +
            "</button>";
        }).join("") + "</div>" +
        '<label class="fav-toggle"><input type="checkbox" id="study-hide-meanings"' +
        (stationUi.hideMeanings ? " checked" : "") +
        "><span>إخفاء المعاني (افتكر قبل ما تكشف)</span></label>" +
        '<p class="result-count">عرض ' + shown.length + " من " + words.length +
        " كلمة</p>" +
        (shown.length
          ? shown.map(function (w) { return studyRowHtml(w, posById[w.id]); }).join("")
          : '<div class="empty-state"><div class="big">مفيش كلمات هنا</div>' +
            "جرّب فلتر تاني أو كلمة بحث مختلفة.</div>") +
        studyNextStepsHtml(words);
      bindStationStudyChrome(body, words);
      bindStudyRows(body, words);
      return;
    }
    // مسار البطاقات: كل كلمات المحطة ورا بعض، والبداية من مكانك.
    if (stationUi.cardIdx === null) {
      var resume = Core.stationResumeIndex(words, state.flashcards);
      if (resume === -1) stationUi.flowDone = true;
      else stationUi.cardIdx = resume;
    }
    if (stationUi.flowDone || !words.length) {
      body.innerHTML = studyModeSwitchHtml() +
        '<div class="card score-hero study-done"><div class="study-done-mark">◆</div>' +
        '<div class="score-num" style="font-size:30px">' +
        (study.known === study.total && study.total
          ? "حفظت كلمات المحطة كلها" : "خلّصت مسار المحطة") + "</div>" +
        "<p>حفظتها " + study.known + " · لسه " + study.learning +
        " · جديدة " + study.unseen + " — نسبة حفظ المحطة " +
        study.percent + "٪.</p>" +
        (study.learning
          ? "<p>الخطوة الجاية: راجع الصعب الأول، وبعدين ادخل الامتحان.</p>"
          : "<p>جاهز لامتحان المحطة.</p>") + "</div>" +
        studyNextStepsHtml(words) +
        '<button class="btn-ghost" id="study-restart" style="width:100%;margin-top:10px">' +
        "عيد المسار من أول كلمة</button>";
      bindStationStudyChrome(body, words);
      var restart = $("#study-restart");
      if (restart) restart.addEventListener("click", function () {
        stationUi.cardIdx = 0; stationUi.flowDone = false;
        stationUi.revealed = false;
        renderStationWords(words);
      });
      return;
    }
    var idx = Math.max(0, Math.min(stationUi.cardIdx, words.length - 1));
    stationUi.cardIdx = idx;
    var w = words[idx];
    body.innerHTML = studyModeSwitchHtml() + studyFlowBarHtml(words, idx) +
      studyCardHtml(w, "كلمة " + (idx + 1) + " من " + words.length) +
      '<div class="exam-nav study-nav"><button class="btn-ghost" id="study-prev"' +
      (idx === 0 ? " disabled" : "") + ">السابقة</button>" +
      '<button class="btn-primary" id="study-next"' +
      (idx >= words.length - 1 ? " disabled" : "") + ">التالي</button></div>" +
      studyNextStepsHtml(words);
    bindStationStudyChrome(body, words);
    bindStudyCard(body, w, function (word, known) {
      var y = window.scrollY;
      markStationWord(word, known);
      stationUi.revealed = false;
      if (idx >= words.length - 1) stationUi.flowDone = true;
      else stationUi.cardIdx = idx + 1;
      renderStation();
      window.scrollTo(0, y);
    });
    var prev = $("#study-prev"), next = $("#study-next");
    if (prev) prev.addEventListener("click", function () {
      stationUi.cardIdx = idx - 1; stationUi.revealed = false;
      renderStationWords(words);
    });
    if (next) next.addEventListener("click", function () {
      stationUi.cardIdx = idx + 1; stationUi.revealed = false;
      renderStationWords(words);
    });
  }
  function bindStationStudyChrome(body, words) {
    body.querySelectorAll("[data-study-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        stationUi.studyMode = b.getAttribute("data-study-mode");
        stationUi.revealed = false;
        renderStationWords(words);
      });
    });
    body.querySelectorAll("[data-study-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        stationUi.listFilter = b.getAttribute("data-study-filter");
        renderStationWords(words);
      });
    });
    var reviewBtn = $("#station-review-start");
    if (reviewBtn) reviewBtn.addEventListener("click", function () {
      stationUi.review = {
        queue: Core.buildStationReviewQueue(words, state.flashcards, 10),
        idx: 0, known: 0, learning: 0 };
      stationUi.revealed = false;
      renderStationWords(words);
    });
    var examBtn = $("#study-go-exam");
    if (examBtn) examBtn.addEventListener("click", function () {
      stationUi.tab = "exam"; stationUi.review = null; renderStation();
    });
    var input = $("#station-search");
    if (input) input.addEventListener("input", function () {
      stationUi.query = input.value;
      var pos = input.selectionStart;
      renderStationWords(words);
      var again = $("#station-search");
      if (again) {
        again.focus();
        try { again.setSelectionRange(pos, pos); } catch (e) { /* تجاهل */ }
      }
    });
    var hideToggle = $("#study-hide-meanings");
    if (hideToggle) hideToggle.addEventListener("change", function () {
      stationUi.hideMeanings = hideToggle.checked;
      stationUi.revealedIds = {};
      renderStationWords(words);
    });
  }
  function renderStationReview(words) {
    var body = $("#station-tab-body");
    var review = stationUi.review;
    if (review.idx >= review.queue.length) {
      var st = Core.stationStudyStats(words, state.flashcards);
      body.innerHTML =
        '<div class="card score-hero study-done"><div class="study-done-mark">◆</div>' +
        '<div class="score-num" style="font-size:30px">خلّصت مراجعة الصعب</div>' +
        "<p>في المراجعة دي: حفظتها " + review.known + " · لسه " +
        review.learning + ". نسبة حفظ المحطة دلوقتي " + st.percent +
        "٪ (" + st.known + " من " + st.total + ").</p></div>" +
        '<button class="btn-primary btn-gold" id="review-go-exam">روح لامتحان المحطة</button>' +
        '<button class="btn-ghost" id="review-again" style="width:100%;margin-top:10px">' +
        "راجع الصعب تاني</button>" +
        '<button class="btn-ghost" id="review-back" style="width:100%;margin-top:10px">' +
        "ارجع لمذاكرة المحطة</button>";
      $("#review-go-exam").addEventListener("click", function () {
        stationUi.review = null; stationUi.tab = "exam"; renderStation();
      });
      $("#review-again").addEventListener("click", function () {
        stationUi.review = {
          queue: Core.buildStationReviewQueue(words, state.flashcards, 10),
          idx: 0, known: 0, learning: 0 };
        stationUi.revealed = false;
        renderStationWords(words);
      });
      $("#review-back").addEventListener("click", function () {
        stationUi.review = null; renderStationWords(words);
      });
      return;
    }
    var w = DICT_BY_ID[review.queue[review.idx]];
    if (!w) { review.idx++; renderStationReview(words); return; }
    var pct = Math.round((review.idx + 1) / review.queue.length * 100);
    body.innerHTML =
      '<div class="study-review-banner"><div><strong>مراجعة الصعب قبل الامتحان</strong>' +
      '<p class="muted-note">الكلمات اللي لسه بتحفظها الأول، وبعدها الجديدة.</p></div>' +
      '<span class="study-pill pill-learning">بطاقة ' + (review.idx + 1) +
      " من " + review.queue.length + "</span></div>" +
      '<div class="quiz-progress study-flow-track"><div style="width:' + pct +
      '%"></div></div>' +
      studyCardHtml(w, "مراجعة · بطاقة " + (review.idx + 1) + " من " +
        review.queue.length) +
      '<button class="btn-ghost" id="review-exit" style="width:100%;margin-top:10px">اخرج من المراجعة</button>';
    bindStudyCard(body, w, function (word, known) {
      var y = window.scrollY;
      markStationWord(word, known);
      if (known) review.known++; else review.learning++;
      review.idx++;
      stationUi.revealed = false;
      renderStation();
      window.scrollTo(0, y);
    });
    $("#review-exit").addEventListener("click", function () {
      stationUi.review = null; stationUi.revealed = false;
      renderStationWords(words);
    });
  }
  function renderStationFlash(words) {
    var body = $("#station-tab-body");
    if (!words.length) { body.innerHTML = ""; return; }
    var idx = ((stationUi.flashIdx % words.length) + words.length) % words.length;
    var w = words[idx];
    var mark = stationWordState(w);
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
      "</div>" + pronHtml(w.word, "word-pron-center") +
      '<div class="flash-hint">افتكر معناها واسمع نطقها، وبعدين دوس لقلب البطاقة</div>' +
      (mark ? '<span class="meta-tag">' +
        (mark === "known" ? "حفظتها ✓" : "لسه بحفظها") + "</span>" : "") +
      '</div>' +
      '<div class="flash-face back"><div class="flash-word" style="font-size:30px">' +
      esc(w.word) + '</div><div class="flash-meaning">' + esc(w.meaning) + "</div>" +
      (w.extra ? '<div class="flash-hint"><span class="ltr">' + esc(w.extra) +
        "</span></div>" : "") + "</div></div></div>" +
      '<div class="flash-audio-row"><button class="icon-btn speak-btn" ' +
      'data-station-speak="' + esc(w.word) + '" aria-label="اسمع نطق ' +
      esc(w.word) + '">' + ICONS.speaker + "</button></div>" +
      '<div class="flash-actions">' +
      '<button class="btn-learning" id="station-flash-learning"' +
      (stationUi.flashFlipped ? "" : " disabled") + ">لسه بحفظها</button>" +
      '<button class="btn-known" id="station-flash-known"' +
      (stationUi.flashFlipped ? "" : " disabled") + ">حفظتها ✓</button></div>" +
      '<div class="exam-nav" style="margin-top:10px"><button class="btn-ghost" id="station-flash-prev">السابقة</button>' +
      '<button class="btn-primary" id="station-flash-next">التالي</button></div>';
    bindStationSpeak(body);
    var card = $("#station-flash-card");
    function flip() {
      stationUi.flashFlipped = !stationUi.flashFlipped;
      card.classList.toggle("flipped", stationUi.flashFlipped);
      var kb = $("#station-flash-known"), lb = $("#station-flash-learning");
      if (kb) kb.disabled = !stationUi.flashFlipped;
      if (lb) lb.disabled = !stationUi.flashFlipped;
    }
    card.addEventListener("click", flip);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
    });
    function markAndNext(known) {
      markStationWord(w, known);
      stationUi.flashIdx = idx + 1; stationUi.flashFlipped = false;
      renderStation();
    }
    $("#station-flash-known").addEventListener("click", function () { markAndNext(true); });
    $("#station-flash-learning").addEventListener("click", function () { markAndNext(false); });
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
                              { count: 10, edits: wordEdits }),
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
    var words = stationDictWords(n);
    var study = Core.stationStudyStats(words, state.flashcards);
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
      examGuardWarningHtml(isTeacher) +
      "<p>" + (isTeacher
        ? "ده الامتحان اللي المستر نشره للمحطة دي وموجه لمرحلتك (" +
          esc(Core.targetStagesLabel(exam)) + ")، ونتيجتك هتوصله بتفاصيلها."
        : "امتحانك في المحطة دي امتحان ذكي من كلمات عشوائية من المحطة " +
          "(معنى الكلمة والعكس). نتيجتك هتوصل للمستر برضه.") +
      "</p>" +
      (attempts.length
        ? '<p class="due-line">محاولاتك: ' + attempts.length + " · آخر نتيجة: " +
          attempts[attempts.length - 1].score + " من " +
          attempts[attempts.length - 1].total + " (" +
          attempts[attempts.length - 1].percent + "٪) · " +
          esc(fmtDateTime(attempts[attempts.length - 1].at)) + "</p>"
        : '<p class="due-line">لسه ما امتحنتش على المحطة دي.</p>') +
      '<p class="due-line">نسبة حفظك للمحطة: ' + study.percent + "٪ (" +
      study.known + " من " + study.total + " كلمة حفظتها).</p>" +
      syncPendingHtml() +
      '<button class="btn-ghost" id="station-exam-review" style="width:100%;margin-bottom:10px">' +
      "مراجعة سريعة قبل الامتحان (الصعب الأول)</button>" +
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
              esc(fmtDateTime(a.at)) + attemptTagsHtml(a) +
              "</span></div>";
          }).join("") + "</div>"
        : "");
    var start = $("#station-exam-start");
    if (start) start.addEventListener("click", startStationExam);
    var reviewBtn = $("#station-exam-review");
    if (reviewBtn) reviewBtn.addEventListener("click", function () {
      stationUi.tab = "words";
      stationUi.review = {
        queue: Core.buildStationReviewQueue(words, state.flashcards, 10),
        idx: 0, known: 0, learning: 0 };
      stationUi.revealed = false;
      renderStation();
    });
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
  // ---- v2.3: حماية الامتحان (خروج 5 ثواني = تسليم قسري) ----
  function examGuardWarningHtml(isTeacher) {
    return '<div class="exam-guard-warning" role="note">' +
      "<strong>تنبيه قبل ما تبدأ:</strong> لو خرجت من التطبيق أثناء " +
      "الامتحان (بدّلت تطبيق أو قفلت الشاشة) لمدة 5 ثواني، الامتحان " +
      "هيقفل ويتسلّم لوحده بإجاباتك الحالية، ودرجتك هتوصل للمستر " +
      "بوسم «تسليم قسري — خرج من التطبيق». " +
      (isTeacher
        ? "الامتحان منزّل على جهازك ويشتغل من غير نت، ونتيجتك " +
          "هتتحفظ وتتبعت لما النت يرجع لو مفيش نت وقت التسليم."
        : "نتيجتك هتتحفظ على الجهاز وتتبعت للمستر لما النت يرجع " +
          "لو مفيش نت وقت التسليم.") +
      "</div>";
  }
  var EXAM_DRAFT_KEY = "konoz_exam_draft_v1";
  function saveExamDraft() {
    var run = stationExamRun;
    if (!run || run.submitted) return;
    try {
      localStorage.setItem(EXAM_DRAFT_KEY, JSON.stringify({
        n: run.n, title: run.title, examType: run.examType,
        examId: run.examId, passPercent: run.passPercent,
        questions: run.questions, answers: run.answers, idx: run.idx,
        startedAt: run.startedAt, deadline: run.deadline,
        returnTo: run.returnTo, awayStartedAt: run.awayStartedAt || 0,
        awayCount: run.awayCount || 0, savedAt: Date.now(),
        uid: state.profile ? state.profile.uid || "" : "",
        owner: isOwnerMode()
      }));
    } catch (e) { /* المسودة نجاة إضافية */ }
  }
  function clearExamDraft() {
    try { localStorage.removeItem(EXAM_DRAFT_KEY); } catch (e) { /* تجاهل */ }
  }
  function examAway(source) {
    var run = stationExamRun;
    if (!run || run.submitted || run.awayStartedAt) return;
    run.awayStartedAt = Date.now();
    run.awaySource = source || "";
    saveExamDraft();
  }
  function examReturned() {
    var run = stationExamRun;
    if (!run || run.submitted || !run.awayStartedAt) return;
    if (document.hidden) return;
    var decision = Core.examGuardDecision(run.awayStartedAt, Date.now());
    if (decision.expired) {
      finishStationExam(false,
        { forced: true, reason: "exit", awayMs: decision.awayMs });
      return;
    }
    var secs = Math.max(1, Math.round(decision.awayMs / 1000));
    run.awayStartedAt = 0;
    run.awayCount = (run.awayCount || 0) + 1;
    run.awayWarning = "رجعت في الوقت المناسب — كنت بره التطبيق " +
      secs + (secs === 1 ? " ثانية" : " ثواني") +
      ". لو خرجت 5 ثواني الامتحان هيقفل ويتسلّم لوحده ودرجتك " +
      "هتوصل للمستر بوسم تسليم قسري.";
    saveExamDraft();
    toast(run.awayWarning, "error");
    if (currentView === "station-exam") renderStationExamQuestion();
  }
  function confirmQuitExam() {
    var run = stationExamRun;
    if (!run || run.submitted) return;
    openConfirm({
      title: "تخرج من الامتحان؟",
      text: "لو خرجت دلوقتي الامتحان هيتسلّم بإجاباتك الحالية " +
        "ودرجتك هتوصل للمستر بوسم «تسليم قسري — خرج من التطبيق».",
      confirmLabel: "سلّم واخرج",
      cancelLabel: "كمّل الامتحان"
    }).then(function (ok) {
      if (ok && stationExamRun && !stationExamRun.submitted) {
        finishStationExam(false, { forced: true, reason: "exit",
                                  awayMs: 0 });
      }
    });
  }
  // استرجاع مسودة بعد قفل التطبيق/الجهاز أثناء الامتحان: لو الغياب
  // عدّى 5 ثواني (أو وقت الامتحان خلص) يتسلّم قسريًا على طول،
  // ولو رجع في أقل من 5 ثواني يكمل من مكانه.
  function restoreExamDraft() {
    var draft = null;
    try {
      draft = JSON.parse(localStorage.getItem(EXAM_DRAFT_KEY) || "null");
    } catch (e) { draft = null; }
    if (!draft || !Array.isArray(draft.questions) ||
        !draft.questions.length) {
      clearExamDraft();
      return false;
    }
    var myUid = state.profile ? state.profile.uid || "" : "";
    if (!!draft.owner !== isOwnerMode() ||
        (draft.uid && myUid && draft.uid !== myUid)) {
      clearExamDraft();
      return false;
    }
    if (!isOwnerMode() && !state.profile) return false;
    var now = Date.now();
    var awaySince = draft.awayStartedAt || draft.savedAt || now;
    var decision = Core.examGuardDecision(awaySince, now);
    stationUi.n = draft.n;
    stationExamRun = {
      n: draft.n, title: draft.title || ("امتحان المحطة " + draft.n),
      examType: draft.examType === "teacher" ? "teacher" : "smart",
      examId: draft.examId || "",
      passPercent: draft.passPercent || Core.STATION_PASS_DEFAULT,
      questions: draft.questions,
      answers: Array.isArray(draft.answers) ? draft.answers : [],
      idx: Math.max(0, Math.min(draft.questions.length - 1,
                                draft.idx || 0)),
      startedAt: draft.startedAt || now,
      deadline: draft.deadline || (now + 15 * 60000),
      timerId: null, reviewing: false, submitted: false,
      returnTo: draft.returnTo || "station",
      awayStartedAt: 0, awayCount: draft.awayCount || 0,
      awayWarning: ""
    };
    show("station-exam");
    if (decision.expired) {
      finishStationExam(false,
        { forced: true, reason: "exit", awayMs: decision.awayMs });
    } else if (now >= stationExamRun.deadline) {
      finishStationExam(true);
    } else {
      renderStationExamQuestion();
      stationExamRun.timerId = setInterval(tickStationExam, 500);
      toast("رجعنا لامتحانك من مكان ما وقفت — خليك جوه التطبيق لحد ما تسلّم.");
    }
    return true;
  }
  function stopStationExamTimer() {
    if (stationExamRun && stationExamRun.timerId) {
      clearInterval(stationExamRun.timerId);
      stationExamRun.timerId = null;
    }
  }
  function startStationExam(opts) {
    opts = opts || {};
    var n = stationUi.n, meta = stationMeta(n);
    var exam = stationUi.teacherExamState === "teacher" ? stationUi.teacherExam : null;
    var questions = exam ? Core.buildTeacherExamQuestions(DATA, exam, null, wordEdits)
                         : Core.buildStationExam(DATA, n, { edits: wordEdits });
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
      reviewing: false, submitted: false,
      returnTo: opts.returnTo || "station",
      awayStartedAt: 0, awayCount: 0, awayWarning: ""
    };
    saveExamDraft();
    show("station-exam");
    renderStationExamQuestion();
    stationExamRun.timerId = setInterval(tickStationExam, 500);
    tickStationExam();
  }
  function tickStationExam() {
    var run = stationExamRun;
    if (!run || run.submitted) return;
    if (run.awayStartedAt) {
      var guard = Core.examGuardDecision(run.awayStartedAt, Date.now());
      if (guard.expired) {
        finishStationExam(false,
          { forced: true, reason: "exit", awayMs: guard.awayMs });
        return;
      }
    }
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
      (run.awayWarning
        ? '<div class="exam-guard-warning exam-away-warning" role="alert">' +
          esc(run.awayWarning) + "</div>" : "") +
      '<div class="exam-guard-strip">حماية الامتحان شغالة: الخروج من ' +
      "التطبيق 5 ثواني يقفل الامتحان ويسلّمه للمستر لوحده.</div>" +
      '<div class="card anim-in">' + questionHtml(q, run.answers[run.idx]) +
      stationPaletteHtml(run) +
      '<div class="exam-nav"><button class="btn-ghost" id="station-exam-prev"' +
      (run.idx === 0 ? " disabled" : "") + ">السابق</button>" +
      '<button class="btn-primary" id="station-exam-next">' +
      (run.idx === run.questions.length - 1 ? "مراجعة قبل التسليم" : "التالي") +
      "</button></div>" +
      '<button class="btn-primary btn-gold" id="station-exam-review" style="margin-top:10px">مراجعة وتسليم</button>' +
      '<button class="btn-ghost" id="station-exam-quit" style="width:100%;margin-top:10px">خروج من الامتحان (هيتسلّم بإجاباتك)</button></div>';
    body.querySelectorAll(".opt-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        run.answers[run.idx] = +b.getAttribute("data-o");
        saveExamDraft();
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
    $("#station-exam-quit").addEventListener("click", confirmQuitExam);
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
      (run.awayWarning
        ? '<div class="exam-guard-warning exam-away-warning" role="alert">' +
          esc(run.awayWarning) + "</div>" : "") +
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
  function finishStationExam(timedOut, opts) {
    opts = opts || {};
    var run = stationExamRun;
    if (!run || run.submitted) return;
    run.submitted = true;
    stopStationExamTimer();
    clearExamDraft();
    var res = Core.scoreExam(run.questions, run.answers);
    var wrongWords = [], wrongDetails = [];
    run.questions.forEach(function (q, i) {
      if (run.answers[i] === q.answer) {
        state.mistakes = Core.removeMistake(state.mistakes, q);
      } else {
        state.mistakes = Core.addMistake(state.mistakes, q, run.answers[i]);
        if (q.word) wrongWords.push(q.word);
        wrongDetails.push({ q: q.q,
          your: run.answers[i] == null ? "" : q.options[run.answers[i]],
          correct: q.options[q.answer], why: q.why || "",
          word: q.word || "" });
      }
    });
    var percent = Core.percentOf(res.correct, res.total);
    var passed = percent >= run.passPercent;
    var isGoogleStudent = !isOwnerMode() && state.profile &&
      state.profile.provider === "google";
    var offlineNow = navigator.onLine === false;
    state.stations = Core.recordStationAttempt(state.stations, {
      station: run.n, title: run.title, score: res.correct,
      total: res.total, passPercent: run.passPercent,
      examType: run.examType, examId: run.examId, at: Date.now(),
      durationSec: Math.round((Date.now() - run.startedAt) / 1000),
      forcedSubmit: opts.forced === true,
      submitReason: opts.forced ? "exit" : (timedOut ? "timeout" : "manual"),
      awayMs: Math.max(0, Math.floor(+opts.awayMs || 0)),
      submittedOffline: offlineNow,
      // معلّقة لحد ما رفع ملف الطالب ينجح فعلًا (syncProfileToCloud
      // بيمسح العلم عند نجاح PATCH بس).
      syncPending: !!isGoogleStudent,
      wrongWords: wrongWords, wrongDetails: wrongDetails,
      answersDetail: Core.attemptAnswersDetail(run.questions, run.answers)
    });
    if (run.examType === "teacher" && !isOwnerMode() && state.profile) {
      // التسليم من أي مكان يقفل بطاقة «امتحان منتظرك» والبادجات فورًا.
      studentNotifications().forEach(function (n) {
        if (n.kind === "exam" && +n.station === +run.n &&
            state.notifReadIds.indexOf(n.id) === -1) {
          state.notifReadIds.push(n.id);
        }
      });
    }
    saveState();
    touchActivity(res.total);
    renderStudentCards();
    renderHomeStations();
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
      '<p class="exam-stats">' +
      (opts.forced
        ? "اتقفل الامتحان واتسلّم لوحده عشان خرجت من التطبيق" +
          (opts.awayMs
            ? " " + Math.round(opts.awayMs / 1000) + " ثانية" : "") +
          "، ودرجتك هتوصل للمستر بوسم «تسليم قسري». "
        : timedOut ? "اتسلّم لما الوقت خلص. " : "") +
      (run.examType === "teacher" ? "امتحان المستر الرسمي" : "امتحان ذكي تلقائي") +
      " · محاولة " + attempts.length + " · نتيجتك اتحفظت عندك.</p>" +
      '<p class="exam-sync-status" id="exam-sync-status" role="status">' +
      (isGoogleStudent
        ? (offlineNow
            ? "محفوظ على الجهاز وهيتبعت لما النت يرجع — درجتك وغلطاتك " +
              "محفوظين هنا وهتوصل للمستر أول ما النت يرجع وتفتح التطبيق."
            : "بنبعت نتيجتك للمستر دلوقتي… ولو ما وصلتش هتفضل " +
              "محفوظة على الجهاز وتتبعت لما النت يرجع.")
        : "نتيجتك محفوظة على الجهاز ده.") +
      "</p></div>" +
      reviewAnswersHtml(run.questions, run.answers) +
      (nextOpen
        ? '<button class="btn-primary btn-gold" id="station-result-next">روح للمحطة ' +
          (run.n + 1) + "</button>"
        : '<button class="btn-primary btn-gold" id="station-result-retry">' +
          (passed ? "إعادة المحاولة لتحسين درجتك" : "ذاكر وجرّب تاني") + "</button>") +
      (run.returnTo === "exams"
        ? '<button class="btn-ghost" id="station-result-exams" style="width:100%;margin-top:10px">رجوع لامتحانات المستر وسجلّي</button>'
        : '<button class="btn-ghost" id="station-result-map" style="width:100%;margin-top:10px">رجوع لخريطة المحطات</button>');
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
    var mapBtn = $("#station-result-map");
    if (mapBtn) mapBtn.addEventListener("click", function () {
      nav("stations");
    });
    var examsBtn = $("#station-result-exams");
    if (examsBtn) examsBtn.addEventListener("click", function () {
      nav("exams"); renderExams();
    });
  }


  // ---- v0.6: داشبورد مالك كنوز جوه التطبيق ----
  // نفس بيانات وصلاحيات داشبورد الويب: قواعد Firestore هي الحماية
  // الفعلية (المدير بس يقرأ الطلاب ويدير stationExams)، والواجهة هنا
  // ما بتظهرش أصلًا إلا لحساب Google إيميله في adminEmails.
  var ownerUi = { tab: "students", students: [], exams: [], loaded: false,
    loading: false, error: "", examsError: "", query: "", grade: "all",
    station: "all", status: "all", selectedUid: "", pickedWords: {},
    examStation: 1, examMode: "words", examWordQuery: "",
    wordQuery: "", wordStation: "all", selectedWordId: "",
    wordEditsError: "", wordEditorNonce: 0,
    studentSort: "score", examTargets: [], resultsStation: 0,
    resultsGrade: "all", resultsSort: "score",
    announcements: [], announcementsError: "", annTargets: [] };
  // ---- v1.0: مركز إشعارات المالك (إكمال مرحلة + تسليمات اختيارية) ----
  // بيتحقق عند فتح التطبيق وتحديث الداشبورد وكل 5 دقائق والتطبيق
  // مفتوح. مفيش إشعار فوري والتطبيق مقفول من غير خادم دفع: اللي
  // يخلص والتطبيق مقفول يوصله إشعاره أول ما يفتح/يتحقق.
  var OWNER_NOTIF_KEY = "konoz_owner_notifications_v1";
  function loadOwnerNotifStore() {
    try {
      var raw = JSON.parse(localStorage.getItem(OWNER_NOTIF_KEY) || "null");
      if (raw && typeof raw === "object") {
        return { notifications: Core.sanitizeOwnerNotifications(raw.notifications),
          notifyEachSubmission: raw.notifyEachSubmission === true,
          seenAttemptKeys: Array.isArray(raw.seenAttemptKeys)
            ? raw.seenAttemptKeys.filter(function (k) {
                return typeof k === "string"; }).slice(-2000)
            : null };
      }
    } catch (e) { /* مخزن تالف: نبدأ من جديد */ }
    return { notifications: [], notifyEachSubmission: false,
             seenAttemptKeys: null };
  }
  var ownerNotifStore = loadOwnerNotifStore();
  function saveOwnerNotifStore() {
    try {
      localStorage.setItem(OWNER_NOTIF_KEY, JSON.stringify(ownerNotifStore));
    } catch (e) { /* تجاهل */ }
  }
  function ownerUnreadCount() {
    return ownerNotifStore.notifications.filter(function (n) {
      return !n.read;
    }).length;
  }
  function showOwnerSystemNotification(n) {
    try {
      if (isAndroidApp() &&
          typeof window.KonozAndroid.showOwnerNotification === "function") {
        window.KonozAndroid.showOwnerNotification(
          n.title, n.body, n.station || 0, n.grade || "");
        return;
      }
      if ("Notification" in window && Notification.permission === "granted") {
        var notif = new Notification(n.title, { body: n.body,
          icon: "icon-192.png", tag: n.id });
        notif.onclick = function () {
          window.focus();
          openOwnerExamResults(n.station, n.grade);
        };
      }
    } catch (e) { /* مركز الإشعارات جوه التطبيق هو الأساس */ }
  }
  function processOwnerNotifications() {
    if (!isOwnerMode() || !ownerUi.loaded) return;
    var result = Core.generateOwnerNotifications(
      ownerUi.students, ownerUi.exams, ownerNotifStore.notifications, {
        now: Date.now(),
        notifyEachSubmission: ownerNotifStore.notifyEachSubmission,
        seenAttemptKeys: ownerNotifStore.seenAttemptKeys,
        excludeEmails: Core.adminEmails(CONFIG) });
    ownerNotifStore.seenAttemptKeys = result.seenAttemptKeys;
    if (result.notifications.length) {
      ownerNotifStore.notifications = Core.sanitizeOwnerNotifications(
        result.notifications.concat(ownerNotifStore.notifications));
      result.notifications.slice(0, 5).forEach(showOwnerSystemNotification);
      if (result.notifications.length > 5) {
        showOwnerSystemNotification({ id: "owner-batch-" + Date.now(),
          title: "إشعارات جديدة في كنوز",
          body: "عندك " + result.notifications.length +
            " إشعار جديد في مركز إشعارات داشبورد المالك.",
          station: 0, grade: "" });
      }
    }
    saveOwnerNotifStore();
    renderOwnerNotifBadge();
    renderOwnerNotifications();
  }
  function renderOwnerNotifBadge() {
    var unread = ownerUnreadCount();
    ["#owner-notif-badge", "#owner-tab-notif-badge",
     "#owner-quick-notif-badge",
     ...(isOwnerMode() ? ["#top-notif-badge"] : [])].forEach(function (sel) {
      var badge = $(sel);
      if (badge) {
        badge.hidden = !unread;
        badge.textContent = unread;
      }
    });
  }
  function openOwnerExamResults(station, grade) {
    if (!isOwnerMode()) return;
    ownerUi.tab = "exams";
    if (station >= 1 && station <= 100) ownerUi.resultsStation = station;
    ownerUi.resultsGrade = grade && Core.isStage(grade) ? grade : "all";
    ownerUi.resultsSort = "score";
    if (currentView !== "owner") nav("owner");
    else renderOwnerDashboard();
    setTimeout(function () {
      var panel = $("#owner-exam-results");
      if (panel && panel.scrollIntoView) {
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 80);
  }
  // دوسة إشعار أندرويد والتطبيق مفتوح.
  window.onKonozOwnerTarget = function (station, grade) {
    openOwnerExamResults(+station || 0, String(grade || ""));
  };
  function renderOwnerNotifications() {
    var el = $("#owner-notifications-list");
    if (!el) return;
    var list = ownerNotifStore.notifications;
    el.innerHTML = list.length ? list.map(function (n) {
      return '<button type="button" class="owner-notif-row' +
        (n.read ? "" : " unread") + '" data-owner-notif="' + esc(n.id) + '">' +
        '<span class="owner-notif-main"><strong>' + esc(n.title) +
        "</strong><span>" + esc(n.body) + "</span>" +
        '<span class="muted-note">' + esc(fmtDateTime(n.at)) +
        (n.read ? "" : " · جديد") + "</span></span>" +
        '<span class="status-tag ' +
        (n.type === "complete" ? "status-done" : "status-progress") + '">' +
        (n.type === "complete" ? "إكمال مرحلة" : "تسليم") +
        "</span></button>";
    }).join("")
      : '<p class="muted-note">لسه مفيش إشعارات. لما مرحلة مستهدفة ' +
        "تخلّص امتحان منشور هيوصلك إشعار هنا، ودوسه يفتح النتائج مرتبة.</p>";
    stagger(el);
    el.querySelectorAll("[data-owner-notif]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-owner-notif");
        var found = null;
        ownerNotifStore.notifications.forEach(function (n) {
          if (n.id === id) { n.read = true; found = n; }
        });
        saveOwnerNotifStore();
        renderOwnerNotifBadge();
        if (found) openOwnerExamResults(found.station, found.grade);
      });
    });
    var toggle = $("#owner-notify-each");
    if (toggle) {
      toggle.className = "switch" +
        (ownerNotifStore.notifyEachSubmission ? " on" : "");
      toggle.setAttribute("aria-checked",
        String(ownerNotifStore.notifyEachSubmission));
    }
  }
  function ownerFsBase() {
    return "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(CONFIG.firebase.projectId) +
      "/databases/(default)/documents";
  }
  function ownerToken() {
    return new Promise(function (resolve) {
      freshIdToken(function (uid, idToken) {
        resolve(uid && idToken && state.owner && uid === state.owner.uid
          ? idToken : "");
      });
    });
  }
  function ownerFetch(path, opts) {
    opts = opts || {};
    return ownerToken().then(function (idToken) {
      if (!idToken) throw new Error("no-token");
      opts.headers = opts.headers || {};
      opts.headers.Authorization = "Bearer " + idToken;
      return fetch(ownerFsBase() + path, opts);
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r;
    });
  }
  function ownerPatchStudent(uid, fields) {
    var mask = Object.keys(fields).map(function (k) {
      return "updateMask.fieldPaths=" + encodeURIComponent(k);
    }).join("&");
    return ownerFetch("/students/" + encodeURIComponent(uid) + "?" + mask, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: fields })
    });
  }
  function ownerStrField(v) { return { stringValue: String(v || "") }; }
  function ownerIntField(v) {
    return { integerValue: String(Math.max(0, Math.floor(+v || 0))) };
  }
  function loadOwnerStudents() {
    var all = [];
    function page(token) {
      var url = "/students?pageSize=300" +
        (token ? "&pageToken=" + encodeURIComponent(token) : "");
      return ownerFetch(url).then(function (r) { return r.json(); })
        .then(function (data) {
          (data.documents || []).forEach(function (doc) {
            var student = Core.parseStudentDoc(doc);
            if (student) all.push(student);
          });
          if (data.nextPageToken) return page(data.nextPageToken);
          return all;
        });
    }
    return page("").then(function (list) {
      ownerUi.students = list.sort(function (a, b) {
        return (b.registeredAt || 0) - (a.registeredAt || 0);
      });
    });
  }
  // v2.8 محاولات append-only لكل الطلاب (collectionGroup) للتحقق.
  function loadOwnerAttempts() {
    return ownerFetch(":runQuery", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: "attempts", allDescendants: true }],
        limit: 5000 } })
    }).then(function (r) { return r.json(); })
      .then(function (rows) {
        ownerUi.attemptDocs = (rows || [])
          .map(function (row) { return row.document; }).filter(Boolean);
      }).catch(function () { ownerUi.attemptDocs = []; });
  }
  function loadOwnerExams() {
    return ownerFetch("/stationExams?pageSize=200")
      .then(function (r) { return r.json(); })
      .then(function (data) {
        ownerUi.exams = (data.documents || [])
          .map(function (doc) { return Core.teacherExamFromDoc(doc); })
          .filter(Boolean)
          .sort(function (a, b) { return a.station - b.station; });
        ownerUi.examsError = "";
      }).catch(function () {
        ownerUi.exams = [];
        ownerUi.examsError = "معرفناش نحمّل امتحانات المحطات. اتأكد إن قواعد Firestore المنشورة فيها stationExams وجرّب تحديث البيانات.";
      });
  }

  // ---- v1.4: إعلانات للطلاب من داشبورد المالك ----
  function loadOwnerAnnouncements() {
    return ownerFetch("/announcements?pageSize=100")
      .then(function (r) { return r.json(); })
      .then(function (data) {
        ownerUi.announcements = Core.sanitizeAnnouncements(
          (data.documents || []).map(Core.announcementFromDoc));
        ownerUi.announcementsError = "";
      }).catch(function () {
        ownerUi.announcements = [];
        ownerUi.announcementsError =
          "معرفناش نحمّل الإعلانات. اتأكد إن قواعد Firestore المنشورة فيها مجموعة announcements (انشر القواعد الجديدة الأول) وجرّب تحديث البيانات.";
      });
  }
  function publishAnnouncement(ann) {
    var clean = Core.sanitizeAnnouncement(ann);
    if (!clean) return Promise.reject(new Error("bad-announcement"));
    return ownerFetch("/announcements/" + encodeURIComponent(clean.id), {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: Core.announcementFields(
        clean, state.owner ? state.owner.email : "") })
    });
  }
  // نشر امتحان محطة يولّد إعلان امتحان للطلاب المستهدفين تلقائيًا،
  // وامتحانات منشورة قبل v1.4 يتعملها إعلانها عند فتح الداشبورد
  // (معرف ثابت لجولة النشر، فمفيش تكرار).
  function announceExam(exam, force) {
    var ann = Core.examAnnouncement(exam);
    if (!ann) return Promise.resolve(false);
    var exists = ownerUi.announcements.some(function (a) {
      return a.id === ann.id;
    });
    if (exists && !force) return Promise.resolve(false);
    return publishAnnouncement(ann).then(function () {
      ownerUi.announcements = Core.sanitizeAnnouncements(
        [ann].concat(ownerUi.announcements.filter(function (a) {
          return a.id !== ann.id;
        })));
      return true;
    }).catch(function () { return false; });
  }
  function backfillExamAnnouncements() {
    var chain = Promise.resolve();
    ownerUi.exams.forEach(function (exam) {
      chain = chain.then(function () { return announceExam(exam); });
    });
    return chain.then(function () { renderOwnerAnnouncements(); });
  }
  function renderOwnerAnnTargets() {
    var box = $("#owner-ann-targets");
    if (!box) return;
    box.innerHTML = DATA.grades.map(function (g) {
      var on = ownerUi.annTargets.indexOf(g.id) !== -1;
      return '<button type="button" class="chip' + (on ? " active" : "") +
        '" data-ann-target="' + g.id + '" aria-pressed="' + on + '">' +
        esc(g.label) + "</button>";
    }).join("");
    box.querySelectorAll("[data-ann-target]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-ann-target");
        var i = ownerUi.annTargets.indexOf(id);
        if (i === -1) ownerUi.annTargets.push(id);
        else ownerUi.annTargets.splice(i, 1);
        renderOwnerAnnTargets();
      });
    });
    var note = $("#owner-ann-targets-note");
    if (note) note.textContent = ownerUi.annTargets.length
      ? "الإعلان هيوصل لطلاب: " +
        ownerUi.annTargets.map(gradeLabel).join(" + ") + " بس."
      : "من غير اختيار: الإعلان هيوصل لكل المراحل.";
  }
  function renderOwnerAnnouncements() {
    var el = $("#owner-ann-list");
    if (!el) return;
    renderOwnerAnnTargets();
    if (ownerUi.announcementsError) {
      el.innerHTML = '<div class="feedback no">' +
        esc(ownerUi.announcementsError) + "</div>";
      return;
    }
    el.innerHTML = ownerUi.announcements.length
      ? ownerUi.announcements.map(function (a) {
          return '<div class="owner-exam-row"><div><strong>' +
            esc(a.title) + '</strong><div class="muted-note">' +
            esc(notifKindLabel(a.type)) + " · موجه لـ: " +
            esc(a.targetStages.length
              ? a.targetStages.map(gradeLabel).join(" + ") : "كل المراحل") +
            (a.createdAt ? " · " + esc(fmtDateTime(a.createdAt)) : "") +
            "</div>" + (a.body ? "<p>" + esc(a.body) + "</p>" : "") +
            '</div><div class="owner-actions">' +
            '<button type="button" class="btn-danger-outline" data-ann-delete="' +
            esc(a.id) + '">حذف</button></div></div>';
        }).join("")
      : '<p class="muted-note">لسه مفيش إعلانات منشورة للطلاب.</p>';
    el.querySelectorAll("[data-ann-delete]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-ann-delete");
        openConfirm({ title: "حذف الإعلان؟",
          text: "هيتشال من إشعارات الطلاب" +
            (id.indexOf("exam-station-") === 0
              ? " ومن سكشن امتحاناتهم (الامتحان نفسه يفضل في محطته)."
              : "."),
          confirmLabel: "أيوه، احذف" }).then(function (ok) {
          if (!ok) return;
          ownerFetch("/announcements/" + encodeURIComponent(id),
            { method: "DELETE" }).then(function () {
            ownerUi.announcements = ownerUi.announcements.filter(
              function (a) { return a.id !== id; });
            renderOwnerAnnouncements();
            toast("اتحذف الإعلان.");
          }).catch(function () { toast("معرفناش نحذف الإعلان. جرّب تاني."); });
        });
      });
    });
  }
  function ownerPublishAnnouncement() {
    var error = $("#owner-ann-error");
    function fail(msg) { error.textContent = msg; error.hidden = false; }
    error.hidden = true;
    var type = $("#owner-ann-type").value;
    var title = $("#owner-ann-title").value.trim();
    var body = $("#owner-ann-body").value.trim();
    if (!title) { fail("اكتب عنوان الإعلان الأول."); return; }
    var ann = { id: "ann-" + Date.now() + "-" +
        Math.floor(Math.random() * 100000),
      type: type, title: title, body: body,
      targetStages: Core.sanitizeTargetStages(ownerUi.annTargets),
      station: 0, homeworkId: "", createdAt: Date.now(),
      createdBy: state.owner ? state.owner.email : "" };
    publishAnnouncement(ann).then(function () {
      ownerUi.announcements = Core.sanitizeAnnouncements(
        [ann].concat(ownerUi.announcements));
      $("#owner-ann-title").value = "";
      $("#owner-ann-body").value = "";
      renderOwnerAnnouncements();
      toast("اتنشر الإعلان وهيوصل لطلاب " +
        (ann.targetStages.length
          ? ann.targetStages.map(gradeLabel).join(" + ") : "كل المراحل") +
        " في جرس الإشعارات عند فتح التطبيق.");
    }).catch(function () {
      fail("معرفناش ننشر الإعلان. اتأكد إن قواعد Firestore الجديدة (announcements) منشورة وجرّب تاني.");
    });
  }
  function loadOwnerData() {
    if (!isOwnerMode() || ownerUi.loading) return;
    ownerUi.loading = true;
    ownerUi.error = "";
    renderOwnerStatus();
    Promise.all([loadOwnerStudents(), loadOwnerExams(),
      loadOwnerAnnouncements(), loadOwnerAttempts(),
      fetchWordEdits(true).then(function (status) {
        ownerUi.wordEditsError = status === "forbidden"
          ? "تعديلات الكلمات مش متاحة لسه: انشر قواعد Firestore الجديدة (مجموعة wordEdits) الأول، وبعدها حدّث البيانات."
          : status === "error"
            ? "معرفناش نحمّل تعديلات الكلمات من المنصة، والكاش المحلي شغال زي ما هو. جرّب تحديث البيانات."
            : "";
      })]).then(function () {
      Core.mergeAttemptDocs(ownerUi.students, ownerUi.attemptDocs || [],
        ownerUi.exams, DATA, wordEdits);
      ownerUi.loaded = true;
      ownerUi.loading = false;
      processOwnerNotifications();
      renderOwnerStats();
      renderOwnerStudentList();
      renderOwnerExamList();
      renderOwnerExamResults();
      renderOwnerNotifications();
      renderOwnerAnnouncements();
      backfillExamAnnouncements();
      renderOwnerWordPanel();
      renderOwnerStatus();
      if (ownerUi.selectedUid) renderOwnerStudentDetail(ownerUi.selectedUid, false);
    }).catch(function (err) {
      ownerUi.loading = false;
      ownerUi.error = err && err.message === "no-token"
        ? "جلسة حساب المالك محتاجة تسجيل دخول من جديد عشان الداشبورد يقرأ بيانات الطلاب."
        : "معرفناش نحمّل الطلاب من المنصة. اتأكد من النت وإن قواعد Firestore المنشورة فيها صلاحيات المدير، وجرّب تاني.";
      renderOwnerStatus();
    });
  }
  function renderOwnerStatus() {
    var el = $("#owner-status");
    if (!el) return;
    if (ownerUi.loading) {
      el.innerHTML = '<div class="owner-loading" role="status">' +
        '<span class="owner-spinner" aria-hidden="true"></span>' +
        "جاري تحميل طلاب كنوز من المنصة…</div>";
    } else if (ownerUi.error) {
      el.innerHTML = '<div class="feedback no">' + esc(ownerUi.error) + "</div>" +
        '<div class="owner-actions">' +
        '<button class="btn-primary btn-gold" id="owner-retry">حاول تاني</button>' +
        '<button class="btn-ghost" id="owner-relogin">تسجيل خروج ودخول بحساب المالك</button></div>';
      $("#owner-retry").addEventListener("click", loadOwnerData);
      $("#owner-relogin").addEventListener("click", logoutStudent);
    } else if (ownerUi.loaded) {
      el.innerHTML = '<p class="muted-note">اتحمّل ' + ownerUi.students.length +
        " طالب من المنصة. دوس على أي طالب عشان تفتح صفحته الكاملة.</p>";
    } else {
      el.innerHTML = "";
    }
  }
  function ownerDistributionHtml(title, map, labelFn) {
    var entries = Object.keys(map).map(function (k) { return [k, map[k]]; })
      .sort(function (a, b) {
        return (+a[0] || 0) - (+b[0] || 0) || b[1] - a[1];
      }).slice(0, 12);
    var max = entries.length ? Math.max.apply(null, entries.map(function (e) {
      return e[1];
    })) : 1;
    return '<div class="card owner-dist"><h3 class="card-title">' + esc(title) +
      "</h3>" + (entries.length ? entries.map(function (e) {
        return '<div class="owner-dist-row"><span>' + esc(labelFn(e[0])) +
          '</span><div class="bar-track"><div class="bar-fill" data-w="' +
          Math.round(e[1] / max * 100) + '"></div></div><strong>' + e[1] +
          "</strong></div>";
      }).join("") : '<p class="muted-note">مفيش بيانات لسه.</p>') + "</div>";
  }
  function renderOwnerStats() {
    var el = $("#owner-stats");
    if (!el) return;
    var st = Core.ownerStats(ownerUi.students, Date.now());
    // أهم 4 أرقام في الأعلى كبطاقات كبيرة، والباقي تحتها أصغر،
    // والتوزيعات مطوية عشان الداشبورد ما تبقاش طويلة على الفاضي.
    var kpis = [
      ["إجمالي الطلاب", st.total, ""], ["نشطين", st.active, ""],
      ["جدد آخر أسبوع", st.newWeek, ""],
      ["متوسط درجة المحطات", st.avgStationPercent, "٪"]
    ];
    var cards = [
      ["جدد النهاردة", st.newToday, ""], ["محظورين", st.blocked, ""],
      ["متوسط أفضل درجة", st.avgBestPercent, "٪"],
      ["متوسط آخر درجة", st.avgLastPercent, "٪"],
      ["محاولات امتحان مرحلة", st.examAttempts, ""],
      ["محاولات محطات", st.stationAttempts, ""],
      ["محطات خلّصها الطلاب", st.stationDone, ""]
    ];
    el.innerHTML = '<div class="owner-kpi-grid">' + kpis.map(function (c) {
      return '<div class="owner-kpi"><div class="owner-kpi-num" data-count="' +
        (+c[1] || 0) + '" data-suffix="' + esc(c[2]) + '">' +
        esc(c[1]) + esc(c[2]) + '</div><div class="owner-kpi-label">' +
        esc(c[0]) + "</div></div>";
    }).join("") + "</div>" +
      '<div class="owner-stats-grid">' + cards.map(function (c) {
        return '<div class="owner-stat"><div class="owner-stat-num" data-count="' +
          (+c[1] || 0) + '" data-suffix="' + esc(c[2]) + '">' +
          esc(c[1]) + esc(c[2]) + '</div><div class="owner-stat-label">' +
          esc(c[0]) + "</div></div>";
      }).join("") + "</div>" +
      '<details class="owner-dist-details">' +
      "<summary>توزيع المحطات والمراحل</summary>" +
      ownerDistributionHtml("توزيع المحطات الحالية", st.byStation, function (n) {
        return "المحطة " + n;
      }) +
      ownerDistributionHtml("توزيع المراحل", st.byGrade, function (g) {
        return gradeLabel(g) || g;
      }) + "</details>";
    animateBars(el);
    stagger(el.querySelector(".owner-kpi-grid"));
    stagger(el.querySelector(".owner-stats-grid"));
    el.querySelectorAll("[data-count]").forEach(function (num) {
      countUp(num, +num.getAttribute("data-count") || 0,
        num.getAttribute("data-suffix") || "");
    });
  }
  // v1.3: بطاقة الطالب صفوف فوق بعض (هوية / شيبس / درجة / إيميل)
  // بدل صف flex واحد كان بيضغط النص في عمود ضيق ويكسّر الاسم والإيميل.
  function ownerStudentCardHtml(row) {
    var student = row.student || row;
    var isOldOwner = Core.isAdminEmail(CONFIG, student.email);
    var topRank = row.rank >= 1 && row.rank <= 3 && row.hasScore;
    var pct = row.hasScore
      ? Math.max(0, Math.min(100, Math.round(row.percent || 0))) : 0;
    var status = isOldOwner
      ? '<span class="status-tag status-progress">ملف مالك قديم</span>'
      : student.blocked
        ? '<span class="status-tag status-overdue">محظور</span>'
        : '<span class="status-tag status-done">نشط</span>';
    return '<button type="button" class="owner-student-card' +
      (topRank ? " osc-top-rank osc-rank-" + row.rank : "") +
      (student.uid === ownerUi.selectedUid ? " selected" : "") +
      '" data-owner-student="' + esc(student.uid) + '">' +
      '<span class="osc-head">' +
      '<span class="osc-avatar-wrap">' +
      (student.photo
        ? '<img class="owner-student-photo" src="' + esc(student.photo) + '" alt="">'
        : '<span class="student-avatar" aria-hidden="true">' +
          esc((student.fullName || "ط").charAt(0)) + "</span>") +
      '<span class="owner-rank' + (topRank ? " rank-" + row.rank : "") +
      '" aria-label="المركز ' + row.rank + '">' + row.rank + "</span>" +
      "</span>" +
      '<span class="osc-id"><strong class="osc-name">' +
      esc(student.fullName || "طالب من غير اسم") + "</strong>" +
      '<span class="osc-code" dir="ltr">' +
      esc(student.studentCode || "لسه ما صدرش كود") + "</span></span>" +
      '<span class="osc-side">' + status +
      '<span class="osc-chevron" aria-hidden="true"></span></span>' +
      "</span>" +
      '<span class="osc-chips">' +
      '<span class="osc-chip osc-chip-grade">' +
      esc(student.gradeLabel || gradeLabel(student.grade)) + "</span>" +
      '<span class="osc-chip">المحطة الحالية <strong>' +
      (student.stationCurrent || 1) + "</strong></span>" +
      '<span class="osc-chip">خلّص <strong>' +
      (student.stationDoneCount || 0) + "</strong></span>" +
      (student.stationAttemptsCount
        ? '<span class="osc-chip">آخر محطة <strong>' +
          (student.stationLastPercent || 0) + "٪</strong></span>" : "") +
      "</span>" +
      '<span class="osc-score"><span class="osc-score-row">' +
      '<span class="osc-score-label">الدرجة</span>' +
      (row.hasScore
        ? '<strong class="osc-percent">' + row.percent + "٪" +
          (row.total ? ' <small>(' + row.score + " من " + row.total +
            ")</small>" : "") + "</strong>"
        : '<strong class="osc-percent osc-no-score">لسه ما امتحنش</strong>') +
      "</span>" +
      '<span class="bar-track osc-bar" aria-hidden="true">' +
      '<span class="bar-fill' + (pct >= 70 ? " green" : "") +
      '" data-w="' + pct + '"></span></span></span>' +
      (student.email
        ? '<span class="osc-email" dir="ltr" title="' + esc(student.email) +
          '">' + esc(student.email) + "</span>" : "") +
      "</button>";
  }
  function renderOwnerStudentList() {
    var el = $("#owner-student-list");
    if (!el) return;
    var filtered = Core.filterOwnerStudents(ownerUi.students, {
      query: ownerUi.query, grade: ownerUi.grade,
      station: ownerUi.station === "all" ? 0 : +ownerUi.station,
      status: ownerUi.status
    });
    // الترتيب الافتراضي من الأعلى للأقل بالدرجة، والمركز محسوب
    // جوه القائمة الظاهرة (فلترة مرحلة = ترتيب المرحلة دي).
    var list = Core.rankStudents(filtered, { sort: ownerUi.studentSort });
    var count = $("#owner-result-count");
    if (count) {
      count.textContent = "الظاهر: " + list.length + " من " +
        ownerUi.students.length + " طالب · مرتبين " +
        (ownerUi.studentSort === "score"
          ? "من الأعلى للأقل بالدرجة (متوسط أفضل محطات، والتعادل مركز مشترك)"
          : "حسب اختيارك، والرقم اللي جنب كل طالب مركزه بالدرجة");
    }
    var clearBtn = $("#owner-clear-filters");
    if (clearBtn) {
      clearBtn.hidden = !(ownerUi.query || ownerUi.grade !== "all" ||
        ownerUi.station !== "all" || ownerUi.status !== "all");
    }
    el.innerHTML = list.length ? list.map(ownerStudentCardHtml).join("")
      : '<div class="empty-state"><div class="big">مفيش طلاب مطابقين</div>' +
        "جرّب بحث أو فلتر تاني، أو امسح الفلاتر وارجع لكل الطلاب.</div>";
    el.querySelectorAll("[data-owner-student]").forEach(function (b) {
      b.addEventListener("click", function () {
        renderOwnerStudentDetail(b.getAttribute("data-owner-student"), true);
      });
    });
    stagger(el);
    animateBars(el);
  }
  function ownerDetailItem(label, value) {
    return '<div class="owner-detail-item"><span>' + esc(label) +
      "</span><strong>" + esc(value == null || value === "" ? "—" : value) +
      "</strong></div>";
  }
  function ownerHomeworkLabel(id) {
    var parts = String(id).split("-");
    var kind = parts[parts.length - 1];
    return (kind === "lesson" ? "واجب الدرس" :
            kind === "words" ? "واجب الكلمات" : id) +
      " (" + (gradeLabel(parts[1] || "") || parts[1] || "") + ")";
  }
  function ownerFindStudent(uid) {
    var found = null;
    ownerUi.students.forEach(function (student) {
      if (student.uid === uid) found = student;
    });
    return found;
  }
  function renderOwnerStudentDetail(uid, scroll) {
    var panel = $("#owner-student-detail");
    if (!panel) return;
    var student = ownerFindStudent(uid);
    ownerUi.selectedUid = student ? uid : "";
    renderOwnerStudentList();
    if (!student) { panel.innerHTML = ""; return; }
    var stageResults = (student.examResults || []).slice().reverse();
    var stationAttempts = (student.stationAttempts || []).slice().reverse();
    var stationDone = student.stationDone || [];
    var hw = student.homeworkStatus || {};
    var isOldOwner = Core.isAdminEmail(CONFIG, student.email);
    panel.innerHTML =
      '<div class="card owner-detail-card anim-in" id="owner-detail-card">' +
      '<div class="owner-detail-head">' +
      (student.photo
        ? '<img class="owner-detail-photo" src="' + esc(student.photo) + '" alt="">'
        : '<span class="student-avatar owner-detail-avatar" aria-hidden="true">' +
          esc((student.fullName || "ط").charAt(0)) + "</span>") +
      "<div><h2>" + esc(student.fullName || "طالب من غير اسم") + "</h2>" +
      '<div class="owner-detail-email" dir="ltr" title="' +
      esc(student.email || "") + '">' + esc(student.email || "") + "</div>" +
      '<span class="sidebar-code" dir="ltr">' +
      esc(student.studentCode || "لسه ما صدرش كود") + "</span> " +
      (student.blocked
        ? '<span class="status-tag status-overdue">محظور</span>'
        : '<span class="status-tag status-done">نشط</span>') +
      (isOldOwner
        ? ' <span class="status-tag status-progress">ده ملف طالب قديم لحساب مالك؛ تقدر تحذفه من تحت لو مش محتاجه</span>'
        : "") +
      "</div></div>" +
      '<div class="owner-summary-grid">' +
      '<div class="owner-summary-cell"><div class="owner-summary-num">' +
      (student.stationCurrent || 1) +
      '</div><div class="owner-summary-label">المحطة الحالية</div></div>' +
      '<div class="owner-summary-cell"><div class="owner-summary-num">' +
      (student.stationDoneCount || 0) +
      '</div><div class="owner-summary-label">محطات خلّصها</div></div>' +
      '<div class="owner-summary-cell"><div class="owner-summary-num">' +
      (student.stationAttemptsCount
        ? (student.stationLastPercent || 0) + "٪" : "—") +
      '</div><div class="owner-summary-label">آخر درجة محطة</div></div>' +
      '<div class="owner-summary-cell"><div class="owner-summary-num">' +
      (student.streakDays || 0) +
      '</div><div class="owner-summary-label">أيام سلسلة المذاكرة</div></div>' +
      "</div>" +
      '<div class="owner-detail-nav" role="group" aria-label="أقسام صفحة الطالب">' +
      '<button type="button" class="chip" data-owner-detail-nav="owner-sec-overview">نظرة عامة</button>' +
      '<button type="button" class="chip" data-owner-detail-nav="owner-sec-exams">الامتحانات</button>' +
      '<button type="button" class="chip" data-owner-detail-nav="owner-sec-homework">الواجبات والتقدم</button>' +
      '<button type="button" class="chip" data-owner-detail-nav="owner-sec-control">التحكم والتعديل</button>' +
      (student.studentCode
        ? '<button type="button" class="chip" id="owner-copy-code">انسخ كود الطالب</button>'
        : "") +
      "</div>" +
      '<div class="owner-section" id="owner-sec-overview">' +
      '<h3 class="owner-h">نظرة عامة</h3>' +
      '<div class="owner-detail-grid">' +
      ownerDetailItem("الاسم ثلاثيًا", student.fullName) +
      ownerDetailItem("كود الطالب", student.studentCode || "لسه ما صدرش") +
      ownerDetailItem("المرحلة", student.gradeLabel || gradeLabel(student.grade)) +
      ownerDetailItem("المحافظة", student.governorate || "غير محددة") +
      ownerDetailItem("المدينة / المركز", student.city || "غير محددة") +
      ownerDetailItem("تاريخ التسجيل", fmtDateTime(student.registeredAt)) +
      ownerDetailItem("آخر دخول", fmtDateTime(student.lastLoginAt)) +
      ownerDetailItem("المحطة الحالية", student.stationCurrent || 1) +
      ownerDetailItem("محطات خلّصها", student.stationDoneCount || 0) +
      ownerDetailItem("محاولات محطات", student.stationAttemptsCount || 0) +
      ownerDetailItem("سلسلة المذاكرة", (student.streakDays || 0) + " يوم") +
      ownerDetailItem("إتقان الكلمات", (student.masteryPercent || 0) + "٪ (" +
        (student.wordsKnown || 0) + " من " + (student.wordsTotal || 0) + ")") +
      ownerDetailItem("دروس مكتملة", (student.lessonsDone || 0) + " من " +
        (student.lessonsTotal || 0)) +
      ownerDetailItem("مرحلة القواعد الحالية", student.grammarCurrent || 1) +
      ownerDetailItem("مراحل قواعد خلّصها", (student.grammarDoneCount || 0) + " من " +
        (student.grammarTotal || 0)) +
      ownerDetailItem("محاولات قواعد", student.grammarAttemptsCount || 0) +
      ownerDetailItem("آخر درجة قواعد", student.grammarAttemptsCount
        ? (student.grammarLastPercent || 0) + "٪" : "—") +
      ownerDetailItem("هدف اليوم", (student.todayActivity || 0) + " من " +
        (student.dailyGoal || 0) + " نشاط") +
      ownerDetailItem("في بنك أخطائي", student.mistakesCount || 0) +
      ownerDetailItem("كلمات مفضلة", student.favoritesCount || 0) +
      "</div></div>" +

      '<div class="owner-section" id="owner-sec-exams">' +
      '<h3 class="owner-h">كل امتحانات المحطات اللي فاتت</h3>' +
      (stationAttempts.length
        ? '<div class="owner-table-wrap"><table class="owner-table"><thead><tr>' +
          "<th>المحطة</th><th>النوع</th><th>الدرجة</th><th>النتيجة</th>" +
          "<th>أخطاء الكلمات</th><th>التاريخ</th></tr></thead><tbody>" +
          stationAttempts.map(function (a) {
            return "<tr><td>المحطة " + (a.station || "") + "</td><td>" +
              (a.examType === "teacher" ? "امتحان المستر" : "امتحان ذكي") +
              " · محاولة " + (a.attemptNo || 1) + "</td><td>" +
              (a.score || 0) + " من " + (a.total || 0) + " (" +
              (a.percent || 0) + "٪)</td><td>" +
              (a.passed ? "ناجح ✓" : "راسب") +
              attemptTagsHtml(a) + "</td><td>" +
              esc((a.wrongWords || []).join("، ") || "—") +
              ((a.wrongDetails || []).length
                ? '<details class="attempt-wrong"><summary>الغلطات بشرحها (' +
                  a.wrongDetails.length + ")</summary>" +
                  a.wrongDetails.map(function (d) {
                    return '<div class="review-item"><div class="q">' +
                      esc(d.q) + '</div><div class="yours">إجابته: ' +
                      esc(d.your || "من غير إجابة") +
                      '</div><div class="right">الصح: ' + esc(d.correct) +
                      "</div>" + (d.why
                        ? '<div class="why">' + esc(d.why) + "</div>" : "") +
                      "</div>";
                  }).join("") + "</details>"
                : "") + "</td><td>" +
              esc(fmtDateTime(a.at)) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : "<p>لسه ما دخلش امتحانات محطات.</p>") +
      '<h3 class="owner-h">المحطات المخلصة ودرجاتها</h3>' +
      (stationDone.length
        ? '<div class="owner-table-wrap"><table class="owner-table"><thead><tr>' +
          "<th>المحطة</th><th>أفضل درجة</th><th>المحاولات</th><th>تاريخ النجاح</th>" +
          "</tr></thead><tbody>" + stationDone.map(function (d) {
            return "<tr><td>المحطة " + (d.station || "") + "</td><td>" +
              (d.bestPercent || 0) + "٪</td><td>" + (d.attempts || 0) +
              "</td><td>" + esc(fmtDateTime(d.passedAt)) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : "<p>لسه ما خلّصش أي محطة بنجاح.</p>") +

      '<h3 class="owner-h">محاولات مراحل القواعد</h3>' +
      ((student.grammarAttempts || []).length
        ? '<div class="owner-table-wrap"><table class="owner-table"><thead><tr>' +
          "<th>المرحلة</th><th>الدرجة</th><th>النتيجة</th><th>التاريخ</th>" +
          "</tr></thead><tbody>" +
          (student.grammarAttempts || []).slice().reverse().map(function (a) {
            return "<tr><td>" + esc(a.title || a.unit) + "</td><td>" +
              (a.score || 0) + " من " + (a.total || 0) + " (" + (a.percent || 0) +
              "٪)</td><td>" + (a.passed ? "ناجح ✓" : "راسب") +
              ((a.wrongDetails || []).length
                ? '<details class="attempt-wrong"><summary>الغلطات بشرحها (' +
                  a.wrongDetails.length + ")</summary>" +
                  a.wrongDetails.map(function (d) {
                    return '<div class="review-item"><div class="q">' + esc(d.q) +
                      '</div><div class="yours">إجابته: ' + esc(d.your || "من غير إجابة") +
                      '</div><div class="right">الصح: ' + esc(d.correct) + "</div>" +
                      (d.why ? '<div class="why">' + esc(d.why) + "</div>" : "") + "</div>";
                  }).join("") + "</details>" : "") +
              "</td><td>" + esc(fmtDateTime(a.at)) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : "<p>لسه ما حلّش مراحل قواعد.</p>") +

      '<h3 class="owner-h">كل امتحانات المرحلة اللي فاتت</h3>' +
      (student.examAttempts
        ? "<p>محاولات: <strong>" + student.examAttempts +
          "</strong> · أفضل: <strong>" + (student.bestExamPercent || 0) +
          "٪</strong> · آخر: <strong>" + (student.lastExamScore || 0) +
          " من " + (student.lastExamTotal || 0) + " (" +
          (student.lastExamPercent || 0) + "٪)</strong></p>"
        : "<p>لسه ما دخلش امتحانات مرحلة.</p>") +
      (stageResults.length
        ? '<div class="owner-table-wrap"><table class="owner-table"><thead><tr>' +
          "<th>الامتحان</th><th>الدرجة</th><th>النسبة</th><th>التاريخ</th>" +
          "</tr></thead><tbody>" + stageResults.map(function (r) {
            return "<tr><td>" + esc(r.title || r.examId) + "</td><td>" +
              (r.score || 0) + " من " + (r.total || 0) + "</td><td>" +
              (r.percent || 0) + "٪</td><td>" + esc(fmtDateTime(r.at)) +
              "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : "") +

      "</div>" +
      '<div class="owner-section" id="owner-sec-homework">' +
      '<h3 class="owner-h">الواجبات والتقدم</h3>' +
      "<p>اتسلّم: <strong>" + (student.homeworkSubmitted || 0) + " من " +
      (student.homeworkTotal || 0) + "</strong> · سلسلة مذاكرة: <strong>" +
      (student.streakDays || 0) + " يوم</strong></p>" +
      (Object.keys(hw).length
        ? "<ul class=\"owner-hw-list\">" + Object.keys(hw).map(function (id) {
            return "<li>" + esc(ownerHomeworkLabel(id)) + ": <strong>" +
              (hw[id] === "submitted" ? "اتسلّم ✓" : "جاري") + "</strong></li>";
          }).join("") + "</ul>"
        : "<p>مفيش حالة واجبات محفوظة لسه.</p>") +

      "</div>" +
      '<div class="owner-section" id="owner-sec-control">' +
      '<h3 class="owner-h">تحكم المحطات</h3>' +
      (student.stationAdminUnlock
        ? "<p>مفتوح له لحد المحطة " + student.stationAdminUnlock + " من المالك.</p>" : "") +
      (student.stationPassPercent
        ? "<p>حد نجاحه الخاص: " + student.stationPassPercent + "٪.</p>" : "") +
      '<label class="field-label" for="owner-station-unlock">فتح محطة للطالب لحد رقم</label>' +
      '<input id="owner-station-unlock" type="number" min="0" max="100" value="' +
      (student.stationAdminUnlock || 0) + '">' +
      '<label class="field-label" for="owner-station-pass">حد نجاح خاص بالطالب ٪ (0 = الافتراضي 70)</label>' +
      '<input id="owner-station-pass" type="number" min="0" max="100" value="' +
      (student.stationPassPercent || 0) + '">' +
      '<div class="owner-actions">' +
      '<button class="btn-primary btn-gold" id="owner-station-save">حفظ تحكم المحطات</button>' +
      '<button class="btn-danger-outline" id="owner-station-reset">تصفير تقدم المحطات</button></div>' +

      '<h3 class="owner-h">تحكم مراحل القواعد</h3>' +
      (student.grammarAdminUnlock
        ? "<p>مفتوح له لحد مرحلة القواعد رقم " + student.grammarAdminUnlock + " في التسلسل من المالك.</p>" : "") +
      (student.grammarPassPercent
        ? "<p>حد نجاح قواعد خاص: " + student.grammarPassPercent + "٪.</p>" : "") +
      '<p>دروس خلّصها: ' + (student.grammarLessonsDoneCount || 0) + '/' + (student.grammarLessonsTotal || 83) +
      ' · Practise خلّصها: ' + (student.grammarPracticeDoneCount || 0) + '/' + (student.grammarPracticeTotal || 35) +
      ' · محطة Practise الحالية: ' + (student.grammarPracticeCurrent || 1) + '</p>' +
      '<label class="field-label" for="owner-grammar-unlock">فتح دروس قواعد لحد درس رقم</label>' +
      '<input id="owner-grammar-unlock" type="number" min="0" max="200" value="' +
      (student.grammarAdminUnlock || 0) + '">' +
      '<label class="field-label" for="owner-practice-unlock">فتح محطات Practise لحد محطة رقم (الأولى مفتوحة أصلًا)</label>' +
      '<input id="owner-practice-unlock" type="number" min="0" max="100" value="' +
      (student.grammarPracticeAdminUnlock || 0) + '">' +
      '<label class="field-label" for="owner-grammar-pass">حد نجاح قواعد خاص ٪ (0 = الافتراضي 70)</label>' +
      '<input id="owner-grammar-pass" type="number" min="0" max="100" value="' +
      (student.grammarPassPercent || 0) + '">' +
      '<div class="owner-actions">' +
      '<button class="btn-primary btn-gold" id="owner-grammar-save">حفظ تحكم القواعد</button>' +
      '<button class="btn-danger-outline" id="owner-grammar-reset">تصفير تقدم القواعد</button></div>' +

      '<h3 class="owner-h">تعديل بيانات الطالب</h3>' +
      '<label class="field-label" for="owner-edit-name">الاسم ثلاثيًا</label>' +
      '<input id="owner-edit-name" type="text" value="' + esc(student.fullName || "") + '">' +
      '<label class="field-label" for="owner-edit-grade">المرحلة (المالك/المستر بس يقدر يغيّرها)</label>' +
      '<select id="owner-edit-grade">' + DATA.grades.map(function (g) {
        return '<option value="' + g.id + '"' +
          (student.grade === g.id ? " selected" : "") + ">" + esc(g.label) +
          "</option>";
      }).join("") + "</select>" +
      '<p class="muted-note">مرحلة الطالب مقفولة عنده من التسجيل، وتغييرك هنا هينعكس على تطبيقه أول ما يفتح أو يزامن.</p>' +
      '<label class="field-label" for="owner-edit-gov">المحافظة</label>' +
      '<select id="owner-edit-gov"><option value="">غير محددة</option>' +
      Core.GOVERNORATES.map(function (g) {
        return '<option value="' + esc(g) + '"' +
          (student.governorate === g ? " selected" : "") + ">" + esc(g) +
          "</option>";
      }).join("") + "</select>" +
      '<label class="field-label" for="owner-edit-city">المدينة / المركز</label>' +
      '<input id="owner-edit-city" type="text" value="' + esc(student.city || "") + '">' +
      '<div class="owner-actions">' +
      '<button class="btn-primary btn-gold" id="owner-edit-save">حفظ التعديلات</button>' +
      '<button class="btn-ghost" id="owner-block-toggle">' +
      (student.blocked ? "فك الحظر" : "حظر الطالب") + "</button>" +
      '<button class="btn-danger-outline" id="owner-student-delete">حذف ملف الطالب</button>' +
      "</div></div></div>";
    panel.querySelectorAll("[data-owner-detail-nav]").forEach(function (b) {
      b.addEventListener("click", function () {
        var target = document.getElementById(
          b.getAttribute("data-owner-detail-nav"));
        if (target && target.scrollIntoView) {
          target.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth",
                                  block: "start" });
        }
      });
    });
    var copyCode = $("#owner-copy-code");
    if (copyCode) copyCode.addEventListener("click", function () {
      var code = student.studentCode || "";
      function done() { toast("اتنسخ كود الطالب " + code + "."); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, function () {
          toast("معرفناش ننسخ الكود تلقائيًا. الكود: " + code);
        });
      } else {
        toast("كود الطالب: " + code);
      }
    });
    $("#owner-station-save").addEventListener("click", function () {
      ownerSaveStationAdmin(student);
    });
    $("#owner-station-reset").addEventListener("click", function () {
      ownerResetStationProgress(student);
    });
    $("#owner-grammar-save").addEventListener("click", function () {
      ownerSaveGrammarAdmin(student);
    });
    $("#owner-grammar-reset").addEventListener("click", function () {
      ownerResetGrammarProgress(student);
    });
    $("#owner-edit-save").addEventListener("click", function () {
      ownerSaveStudentEdit(student);
    });
    $("#owner-block-toggle").addEventListener("click", function () {
      ownerToggleBlock(student);
    });
    $("#owner-student-delete").addEventListener("click", function () {
      ownerDeleteStudent(student);
    });
    if (scroll) {
      var card = $("#owner-detail-card");
      if (card && card.scrollIntoView) {
        card.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth",
                              block: "start" });
      }
    }
  }
  function ownerAfterStudentMutation(message, uid) {
    toast(message);
    return Promise.all([loadOwnerStudents(), loadOwnerAttempts()])
      .then(function () {
      Core.mergeAttemptDocs(ownerUi.students, ownerUi.attemptDocs || [],
        ownerUi.exams, DATA, wordEdits);
      renderOwnerStats();
      renderOwnerStudentList();
      if (uid) renderOwnerStudentDetail(uid, false);
    });
  }
  function ownerSaveStationAdmin(student) {
    var unlock = Math.max(0, Math.min(100,
      Math.floor(+$("#owner-station-unlock").value || 0)));
    var pass = Math.max(0, Math.min(100,
      Math.floor(+$("#owner-station-pass").value || 0)));
    ownerPatchStudent(student.uid, {
      stationAdminUnlock: ownerIntField(unlock),
      stationPassPercent: ownerIntField(pass)
    }).then(function () {
      return ownerAfterStudentMutation(
        "اتحفظ تحكم محطات " + (student.fullName || "الطالب") +
        "، وهيتطبق أول ما يفتح التطبيق.", student.uid);
    }).catch(function () { toast("معرفناش نحفظ تحكم المحطات. جرّب تاني."); });
  }
  function ownerResetStationProgress(student) {
    openConfirm({
      title: "تصفير تقدم المحطات؟",
      text: "تصفير تقدم محطات " + (student.fullName || "الطالب") +
        "؟ هيمسح محاولاته ودرجات محطاته ويرجع للمحطة الأولى أول ما يفتح التطبيق.",
      confirmLabel: "أيوه، صفّر التقدم"
    }).then(function (ok) {
      if (!ok) return;
    var delChain = Promise.resolve();
    (student.stationAttempts || []).forEach(function (a) {
      if (!a.id) return;
      delChain = delChain.then(function () {
        return ownerFetch("/students/" + encodeURIComponent(student.uid) +
          "/attempts/" + encodeURIComponent(a.id), { method: "DELETE" });
      });
    });
    delChain.then(function () { return ownerPatchStudent(student.uid, {
      stationResetAt: { timestampValue: new Date().toISOString() },
      stationAdminUnlock: ownerIntField(0),
      stationCurrent: ownerIntField(1),
      stationDoneCount: ownerIntField(0),
      stationAttemptsCount: ownerIntField(0),
      stationLastPercent: ownerIntField(0),
      stationDone: { arrayValue: { values: [] } },
      stationAttempts: { arrayValue: { values: [] } }
    }); }).then(function () {
      return ownerAfterStudentMutation(
        "اتصفّر تقدم محطات " + (student.fullName || "الطالب") + ".", student.uid);
    }).catch(function () { toast("معرفناش نصفّر تقدم المحطات. جرّب تاني."); });
    });
  }
  function ownerSaveGrammarAdmin(student) {
    var unlock = Math.max(0, Math.min(200,
      Math.floor(+$("#owner-grammar-unlock").value || 0)));
    var pass = Math.max(0, Math.min(100,
      Math.floor(+$("#owner-grammar-pass").value || 0)));
    var punlock = Math.max(0, Math.min(100,
      Math.floor(+(($("#owner-practice-unlock") || {}).value) || 0)));
    ownerPatchStudent(student.uid, {
      grammarAdminUnlock: ownerIntField(unlock),
      grammarPracticeAdminUnlock: ownerIntField(punlock),
      grammarPassPercent: ownerIntField(pass)
    }).then(function () {
      return ownerAfterStudentMutation(
        "اتحفظ تحكم قواعد " + (student.fullName || "الطالب") +
        "، وهيتطبق أول ما يفتح التطبيق.", student.uid);
    }).catch(function () { toast("معرفناش نحفظ تحكم القواعد. جرّب تاني."); });
  }
  function ownerResetGrammarProgress(student) {
    openConfirm({
      title: "تصفير تقدم القواعد؟",
      text: "تصفير تقدم قواعد " + (student.fullName || "الطالب") +
        "؟ هيمسح محاولات مراحل القواعد ويرجع للدرس الأول أول ما يفتح التطبيق.",
      confirmLabel: "أيوه، صفّر التقدم"
    }).then(function (ok) {
      if (!ok) return;
      ownerPatchStudent(student.uid, {
        grammarResetAt: { timestampValue: new Date().toISOString() },
        grammarAdminUnlock: ownerIntField(0),
        grammarPracticeAdminUnlock: ownerIntField(0),
        grammarPracticeCurrent: ownerIntField(1),
        grammarPracticeDoneCount: ownerIntField(0),
        grammarLessonsDoneCount: ownerIntField(0),
        grammarCurrent: ownerIntField(1),
        grammarDoneCount: ownerIntField(0),
        grammarAttemptsCount: ownerIntField(0),
        grammarLastPercent: ownerIntField(0),
        grammarDone: { arrayValue: { values: [] } },
        grammarAttempts: { arrayValue: { values: [] } }
      }).then(function () {
        return ownerAfterStudentMutation(
          "اتصفّر تقدم قواعد " + (student.fullName || "الطالب") + ".", student.uid);
      }).catch(function () { toast("معرفناش نصفّر تقدم القواعد. جرّب تاني."); });
    });
  }
  function ownerSaveStudentEdit(student) {
    var name = $("#owner-edit-name").value.trim();
    if (Core.validateFullName(name).ok !== true) {
      toast("اكتب الاسم ثلاثيًا على الأقل.");
      return;
    }
    var grade = $("#owner-edit-grade").value;
    ownerPatchStudent(student.uid, {
      fullName: ownerStrField(name), grade: ownerStrField(grade),
      gradeLabel: ownerStrField(gradeLabel(grade)),
      governorate: ownerStrField($("#owner-edit-gov").value),
      city: ownerStrField($("#owner-edit-city").value.trim())
    }).then(function () {
      return ownerAfterStudentMutation(
        grade !== student.grade
          ? "اتحفظت تعديلات " + name + "، ومرحلته بقت " + gradeLabel(grade) +
            " وهتنعكس على تطبيقه أول ما يفتح أو يزامن."
          : "اتحفظت تعديلات " + name + ".", student.uid);
    }).catch(function () { toast("معرفناش نحفظ التعديلات. جرّب تاني."); });
  }
  function ownerToggleBlock(student) {
    var next = !student.blocked;
    // الحظر إجراء مؤثر: تأكيد أنيق الأول. فك الحظر فوري من غير خطوة زيادة.
    if (next) {
      openConfirm({
        title: "حظر الطالب؟",
        text: "حظر " + (student.fullName || "الطالب") +
          " هيوقف حسابه ويعرض له رسالة الوقف أول ما يفتح التطبيق. تقدر تفك الحظر أي وقت من صفحته.",
        confirmLabel: "أيوه، احظر الطالب"
      }).then(function (ok) { if (ok) ownerApplyBlock(student, true); });
      return;
    }
    ownerApplyBlock(student, false);
  }
  function ownerApplyBlock(student, next) {
    ownerPatchStudent(student.uid, {
      blocked: { booleanValue: next },
      blockedAt: { timestampValue: new Date().toISOString() },
      blockedBy: ownerStrField(state.owner ? state.owner.email : "")
    }).then(function () {
      return ownerAfterStudentMutation(next
        ? "اتحظر " + (student.fullName || "الطالب") + "، والتطبيق هيعرض له رسالة الوقف."
        : "اتفك حظر " + (student.fullName || "الطالب") + ".", student.uid);
    }).catch(function () { toast("معرفناش نغيّر حالة الحظر. جرّب تاني."); });
  }
  function ownerDeleteStudent(student) {
    openConfirm({
      title: "حذف ملف الطالب نهائيًا؟",
      text: "حذف ملف الطالب «" + (student.fullName || "") + "» (" +
        (student.studentCode || "من غير كود") +
        ") ودرجاته وواجباته من المنصة نهائيًا؟ حساب Google نفسه مش هيتمسح، والإجراء ده مش بيتراجع.",
      confirmLabel: "أيوه، احذف نهائيًا"
    }).then(function (ok) {
      if (!ok) return;
    ownerFetch("/students/" + encodeURIComponent(student.uid), { method: "DELETE" })
      .then(function () {
        if (student.studentCode) {
          return ownerFetch("/codes/" + encodeURIComponent(student.studentCode),
                            { method: "DELETE" }).catch(function () {});
        }
      }).then(function () {
        ownerUi.selectedUid = "";
        $("#owner-student-detail").innerHTML = "";
        return ownerAfterStudentMutation("اتمسح ملف الطالب من المنصة.", "");
      }).catch(function () { toast("معرفناش نمسح ملف الطالب. جرّب تاني."); });
    });
  }
  // ---- إدارة امتحانات محطات المستر من جوه التطبيق ----
  function ownerStationTitle(n) {
    var meta = stationMeta(n);
    return meta ? "المحطة " + n + " — " + meta.titleAr : "المحطة " + n;
  }
  function ownerExamProgressHtml(exam) {
    if (!exam.published) {
      return '<div class="muted-note">مسودة — انشره عشان يظهر تقدم المراحل.</div>';
    }
    var progress = Core.examStageProgress(ownerUi.students, exam,
      { excludeEmails: Core.adminEmails(CONFIG) });
    return '<div class="owner-exam-progress">' + progress.map(function (pr) {
      return '<div class="owner-progress-row"><span>' + esc(pr.gradeLabel) +
        ": <strong>" + pr.done + "/" + pr.total + "</strong> سلّموا" +
        (pr.done ? " · متوسط " + pr.avgPercent + "٪" : "") +
        (pr.complete ? " · اكتملت ✓" : "") +
        '</span><div class="bar-track"><div class="bar-fill" data-w="' +
        pr.percent + '"></div></div><strong>' + pr.percent +
        "٪</strong></div>";
    }).join("") + "</div>";
  }
  function renderOwnerExamList() {
    var el = $("#owner-exam-list");
    if (!el) return;
    if (ownerUi.examsError) {
      el.innerHTML = '<div class="feedback no">' + esc(ownerUi.examsError) + "</div>";
      return;
    }
    if (!ownerUi.exams.length) {
      el.innerHTML = '<p class="muted-note">لسه مفيش امتحانات مستر منشورة لأي محطة، ' +
        "فكل الطلاب بيمتحنوا الامتحان الذكي التلقائي. انشر أول امتحان من تحت.</p>";
      return;
    }
    el.innerHTML = ownerUi.exams.map(function (exam) {
      return '<div class="owner-exam-row"><div><strong>' +
        esc(ownerStationTitle(exam.station)) + "</strong> — " + esc(exam.title || "") +
        '<div class="muted-note">' +
        (exam.mode === "manual"
          ? "أسئلة يدوية: " + ((exam.questions || []).length) + " سؤال"
          : "من كلمات المحطة: " + (exam.questionCount || 20) + " سؤال" +
            ((exam.wordKeys || []).length
              ? " من " + exam.wordKeys.length + " كلمة مختارة" : " عشوائي")) +
        " · " + (exam.durationMin || 15) + " دقيقة · النجاح من " +
        (exam.passPercent || 70) + "٪ · موجه لـ: <strong>" +
        esc(Core.targetStagesLabel(exam)) + "</strong> · إشعار الإكمال عند " +
        (exam.completionPercent || 100) + "٪ · " +
        (exam.published
          ? esc(Core.examRevealLabel(exam))
          : "مسودة (مش منشور)") +
        (exam.updatedBy ? " · آخر تعديل: " + esc(exam.updatedBy) : "") +
        "</div>" + ownerExamProgressHtml(exam) +
        '</div><div class="owner-actions">' +
        '<button class="btn-ghost" data-owner-exam-results="' + exam.station +
        '">النتائج مرتبة</button>' +
        (exam.published && !Core.examRevealed(exam)
          ? '<button class="btn-ghost" data-owner-exam-reveal="' +
            exam.station + '">إظهار دلوقتي</button>' : "") +
        '<button class="btn-ghost" data-owner-exam-edit="' + exam.station + '">تعديل</button>' +
        '<button class="btn-danger-outline" data-owner-exam-delete="' + exam.station +
        '">حذف</button></div></div>';
    }).join("");
    animateBars(el);
    stagger(el);
    el.querySelectorAll("[data-owner-exam-results]").forEach(function (b) {
      b.addEventListener("click", function () {
        openOwnerExamResults(+b.getAttribute("data-owner-exam-results"), "");
      });
    });
    el.querySelectorAll("[data-owner-exam-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        ownerEditExam(+b.getAttribute("data-owner-exam-edit"));
      });
    });
    el.querySelectorAll("[data-owner-exam-reveal]").forEach(function (b) {
      b.addEventListener("click", function () {
        ownerRevealExamNow(+b.getAttribute("data-owner-exam-reveal"));
      });
    });
    el.querySelectorAll("[data-owner-exam-delete]").forEach(function (b) {
      b.addEventListener("click", function () {
        ownerDeleteExam(+b.getAttribute("data-owner-exam-delete"));
      });
    });
  }
  function renderOwnerExamResults() {
    var el = $("#owner-exam-results");
    if (!el) return;
    var exam = null;
    ownerUi.exams.forEach(function (e) {
      if (e.station === ownerUi.resultsStation) exam = e;
    });
    if (!exam) { el.innerHTML = ""; return; }
    var result = Core.examResultsRanked(ownerUi.students, exam, {
      grade: ownerUi.resultsGrade, sort: ownerUi.resultsSort,
      excludeEmails: Core.adminEmails(CONFIG) });
    var progress = Core.examStageProgress(ownerUi.students, exam,
      { excludeEmails: Core.adminEmails(CONFIG) });
    var targets = Core.examTargetStages(exam);
    var gradeOptions = ['<option value="all"' +
      (ownerUi.resultsGrade === "all" ? " selected" : "") +
      ">كل المراحل المستهدفة</option>"]
      .concat((targets.length ? targets
        : DATA.grades.map(function (g) { return g.id; })).map(function (g) {
        return '<option value="' + g + '"' +
          (ownerUi.resultsGrade === g ? " selected" : "") + ">" +
          esc(gradeLabel(g)) + "</option>";
      })).join("");
    el.innerHTML =
      '<div class="card owner-results-card" id="owner-results-card">' +
      '<h3 class="owner-h" style="margin-top:0">نتائج «' + esc(exam.title) +
      "» — " + esc(ownerStationTitle(exam.station)) + "</h3>" +
      '<p class="muted-note">موجه لـ: ' + esc(Core.targetStagesLabel(exam)) +
      " · مرتبة من الأعلى للأقل بالدرجة (أفضل محاولة لكل طالب، " +
      "والتعادل مركز مشترك). " +
      progress.map(function (pr) {
        return esc(pr.gradeLabel) + ": " + pr.done + "/" + pr.total +
          (pr.done ? " (متوسط " + pr.avgPercent + "٪)" : "");
      }).join(" · ") + "</p>" +
      '<div class="owner-filters">' +
      '<select id="owner-results-grade" aria-label="فلترة النتائج بالمرحلة">' +
      gradeOptions + "</select>" +
      '<select id="owner-results-sort" aria-label="ترتيب النتائج">' +
      [["score", "الأعلى درجة"], ["recent", "الأحدث تسليمًا"],
       ["name", "الاسم"], ["station", "المحطة الحالية"]].map(function (o) {
        return '<option value="' + o[0] + '"' +
          (ownerUi.resultsSort === o[0] ? " selected" : "") + ">" +
          o[1] + "</option>";
      }).join("") + "</select></div>" +
      (result.rows.length
        ? '<div class="owner-table-wrap"><table class="owner-table owner-results-table"><thead><tr>' +
          "<th>المركز</th><th>الطالب</th><th>المرحلة</th><th>الدرجة</th>" +
          "<th>النسبة</th><th>المحطة</th><th>محاولات</th><th>آخر تسليم</th>" +
          "</tr></thead><tbody>" +
          result.rows.map(function (r) {
            return "<tr><td><strong>" + r.rank + "</strong></td><td>" +
              esc(r.student.fullName || "طالب") +
              ' <span class="muted-note" dir="ltr">' +
              esc(r.student.studentCode || "") + "</span></td><td>" +
              esc(r.student.gradeLabel || gradeLabel(r.student.grade)) +
              "</td><td><strong>" + r.score + " من " + r.total +
              "</strong></td><td>" + r.percent + "٪ " +
              (r.passed ? "ناجح ✓" : "راسب") + "</td><td>" +
              r.stationCurrent + "</td><td>" + r.attempts + "</td><td>" +
              esc(fmtDateTime(r.lastAt)) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : '<p class="muted-note">لسه مفيش تسليمات في النطاق ده.</p>') +
      (result.pending.length
        ? '<p class="muted-note">لسه ما سلّمش (' + result.pending.length +
          "): " + result.pending.map(function (s) {
            return esc(s.fullName || "طالب") + " (" +
              esc(s.gradeLabel || gradeLabel(s.grade)) + ")";
          }).join("، ") + "</p>"
        : '<p class="muted-note">كل المستهدفين في النطاق ده سلّموا ✓</p>') +
      "</div>";
    $("#owner-results-grade").addEventListener("change", function () {
      ownerUi.resultsGrade = this.value;
      renderOwnerExamResults();
    });
    $("#owner-results-sort").addEventListener("change", function () {
      ownerUi.resultsSort = this.value;
      renderOwnerExamResults();
    });
  }
  function renderOwnerExamTargets() {
    var box = $("#owner-se-targets");
    if (!box) return;
    var targets = Core.sanitizeTargetStages(ownerUi.examTargets);
    box.innerHTML =
      '<button type="button" class="chip' + (!targets.length ? " active" : "") +
      '" data-owner-target="all">كل المراحل</button>' +
      DATA.grades.map(function (g) {
        return '<button type="button" class="chip' +
          (targets.indexOf(g.id) !== -1 ? " active" : "") +
          '" data-owner-target="' + g.id + '">' + esc(g.label) + "</button>";
      }).join("");
    box.querySelectorAll("[data-owner-target]").forEach(function (b) {
      b.addEventListener("click", function () {
        var value = b.getAttribute("data-owner-target");
        if (value === "all") {
          ownerUi.examTargets = [];
        } else {
          var next = Core.sanitizeTargetStages(ownerUi.examTargets);
          var idx = next.indexOf(value);
          if (idx === -1) next.push(value); else next.splice(idx, 1);
          ownerUi.examTargets = Core.sanitizeTargetStages(next);
        }
        renderOwnerExamTargets();
      });
    });
    var note = $("#owner-se-targets-note");
    if (note) {
      note.textContent = targets.length
        ? "الامتحان هيظهر بس لطلاب: " + Core.targetStagesLabel(
            { targetStages: targets }) +
          ". باقي المراحل ما تشوفوش وتاخد الامتحان الذكي في المحطة."
        : "الامتحان هيظهر لكل المراحل الست.";
    }
  }
  function ownerExamWords() {
    return Core.stationWords(DATA, ownerUi.examStation, wordEdits);
  }
  function renderOwnerExamWords() {
    var box = $("#owner-se-words");
    var count = $("#owner-se-words-count");
    if (!box || !count) return;
    var words = ownerExamWords();
    var q = Core.normalizeAr(ownerUi.examWordQuery || "");
    var shown = words.filter(function (w) {
      return !q || Core.normalizeAr(w.word).indexOf(q) !== -1 ||
             Core.normalizeAr(w.meaning).indexOf(q) !== -1;
    }).slice(0, 160);
    var picked = Object.keys(ownerUi.pickedWords).filter(function (k) {
      return ownerUi.pickedWords[k];
    }).length;
    count.textContent = words.length
      ? "كلمات المحطة: " + words.length + " · مختار: " + picked +
        (picked ? " (الأسئلة هتيجي من المختار بس)"
                : " (من غير اختيار الأسئلة عشوائية من المحطة كلها)")
      : "المحطة دي كلماتها لسه ما اتستوردتش، فالأسئلة اليدوية بس هي المتاحة لها دلوقتي.";
    box.innerHTML = shown.map(function (w) {
      var key = w.word.toLowerCase();
      return '<button type="button" class="owner-word-pick' +
        (ownerUi.pickedWords[key] ? " picked" : "") +
        '" data-owner-word="' + esc(key) + '"><span class="ltr">' +
        esc(w.word) + "</span> · " + esc(w.meaning) + "</button>";
    }).join("") || '<span class="muted-note">مفيش كلمات مطابقة.</span>';
    box.querySelectorAll("[data-owner-word]").forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-owner-word");
        ownerUi.pickedWords[key] = !ownerUi.pickedWords[key];
        renderOwnerExamWords();
      });
    });
  }
  function renderOwnerExamMode() {
    var manual = ownerUi.examMode === "manual";
    var manualBox = $("#owner-se-manual-box");
    var wordsBox = $("#owner-se-words-box");
    if (manualBox) manualBox.hidden = !manual;
    if (wordsBox) wordsBox.hidden = manual;
    if (!manual) renderOwnerExamWords();
    else ownerUpdateManualCount();
  }
  function ownerUpdateManualCount() {
    var el = $("#owner-se-manual-count");
    var input = $("#owner-se-manual");
    if (!el || !input) return;
    var parsed = Core.parseManualQuestions(input.value);
    el.textContent = parsed.questions.length
      ? "أسئلة سليمة: " + parsed.questions.length +
        (parsed.errors.length ? " · أخطاء: " + parsed.errors.join(" ") : "")
      : (parsed.errors.join(" ") || "اكتب الأسئلة بالصيغة اللي فوق.");
  }
  function ownerResetExamForm() {
    ownerUi.pickedWords = {};
    ownerUi.examMode = "words";
    ownerUi.examTargets = [];
    ownerUi.examWordQuery = "";
    var fields = { "owner-se-title": "", "owner-se-mode": "words",
      "owner-se-count": 20, "owner-se-duration": 15, "owner-se-pass": 70,
      "owner-se-completion": 100,
      "owner-se-manual": "", "owner-se-word-search": "" };
    Object.keys(fields).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = fields[id];
    });
    var published = $("#owner-se-published");
    if (published) published.checked = true;
    var revealMode = $("#owner-se-reveal-mode");
    if (revealMode) revealMode.value = "now";
    var revealAt = $("#owner-se-reveal-at");
    if (revealAt) revealAt.value = "";
    renderOwnerRevealMode();
    var error = $("#owner-se-error");
    if (error) error.hidden = true;
    var title = $("#owner-exam-form-title");
    if (title) title.textContent = "امتحان محطة جديد";
    renderOwnerExamTargets();
    renderOwnerExamMode();
  }
  function ownerEditExam(n) {
    var exam = null;
    ownerUi.exams.forEach(function (e) { if (e.station === n) exam = e; });
    if (!exam) return;
    ownerUi.examStation = n;
    ownerUi.examMode = exam.mode === "manual" ? "manual" : "words";
    ownerUi.pickedWords = {};
    (exam.wordKeys || []).forEach(function (k) {
      ownerUi.pickedWords[String(k).toLowerCase()] = true;
    });
    $("#owner-se-station").value = String(n);
    $("#owner-se-title").value = exam.title || "";
    $("#owner-se-mode").value = ownerUi.examMode;
    $("#owner-se-count").value = exam.questionCount || 20;
    $("#owner-se-duration").value = exam.durationMin || 15;
    $("#owner-se-pass").value = exam.passPercent || 70;
    ownerUi.examTargets = Core.examTargetStages(exam);
    $("#owner-se-completion").value = exam.completionPercent || 100;
    $("#owner-se-published").checked = exam.published === true;
    var revealModeEl = $("#owner-se-reveal-mode");
    if (revealModeEl) revealModeEl.value = ownerRevealModeOf(exam);
    var revealAtEl = $("#owner-se-reveal-at");
    if (revealAtEl) {
      revealAtEl.value = exam.revealAt
        ? toLocalInputValue(exam.revealAt) : "";
    }
    renderOwnerRevealMode();
    $("#owner-se-manual").value = Core.manualQuestionsToText(exam.questions || []);
    $("#owner-exam-form-title").textContent =
      "تعديل امتحان " + ownerStationTitle(n);
    renderOwnerExamTargets();
    renderOwnerExamMode();
    var card = $("#owner-exams-card");
    if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth" });
  }
  function toLocalInputValue(ms) {
    var d = new Date(ms);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" +
      pad(d.getDate()) + "T" + pad(d.getHours()) + ":" +
      pad(d.getMinutes());
  }
  function ownerRevealModeOf(exam) {
    if (!exam || !exam.published) return "now";
    if (exam.manualHidden) return "manual";
    if (exam.revealAt && exam.revealAt > Date.now()) return "scheduled";
    return "now";
  }
  function renderOwnerRevealMode() {
    var modeEl = $("#owner-se-reveal-mode");
    var atBox = $("#owner-se-reveal-at-box");
    var note = $("#owner-se-reveal-note");
    if (!modeEl) return;
    var mode = modeEl.value;
    if (atBox) atBox.hidden = mode !== "scheduled";
    if (note) {
      note.textContent = mode === "scheduled"
        ? "الامتحان هينزّل مشفرًا على أجهزة الطلاب المستهدفين أول ما " +
          "يفتحوا بنت، ومش هيبان لهم إلا في الوقت ده — وهيظهر " +
          "تلقائيًا في وقته حتى من غير نت."
        : mode === "manual"
          ? "الامتحان هينزّل مشفرًا ومخفيًا، ومش هيبان إلا لما تدوس " +
            "«إظهار دلوقتي». الإظهار اليدوي يوصل للطالب أول ما يفتح " +
            "بنت بعدها (الظهور الأوفلاين المضمون للوقت المحدد بس)."
          : "الامتحان هيبان للطلاب المستهدفين على طول، وبينزّل على " +
            "أجهزتهم أول ما يفتحوا بنت عشان يمتحنوا أوفلاين بعد كده.";
    }
  }
  // حفظ النسخة المشفرة للمخفي/المجدول، وحذفها للظاهر/المسودة.
  function ownerSyncSealedExam(exam) {
    var path = "/stationExamsSealed/station-" + exam.station;
    if (!exam.published || Core.examRevealed(exam)) {
      return ownerFetch(path, { method: "DELETE" })
        .catch(function () { /* مفيش نسخة مشفرة أصلًا */ });
    }
    return Core.sealTeacherExam(exam).then(function (sealed) {
      return ownerFetch(path, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: Core.sealedExamFields(
          sealed, state.owner ? state.owner.email : "") })
      });
    });
  }
  function ownerRevealExamNow(n) {
    var exam = null;
    ownerUi.exams.forEach(function (e) { if (e.station === n) exam = e; });
    if (!exam) return;
    openConfirm({
      title: "إظهار الامتحان دلوقتي؟",
      text: "امتحان «" + exam.title + "» هيبان للطلاب المستهدفين " +
        "أول ما يفتحوا التطبيق بنت، وهيوصلهم إشعار بيه.",
      confirmLabel: "أيوه، اظهره دلوقتي",
      cancelLabel: "لسه مخفي",
      danger: false
    }).then(function (ok) {
      if (!ok) return;
      var revealed = Object.assign({}, exam,
        { manualHidden: false, revealAt: Date.now() });
      ownerFetch("/stationExams/station-" + n, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: Core.teacherExamFields(
          revealed, state.owner ? state.owner.email : "") })
      }).then(function () {
        return ownerSyncSealedExam(revealed);
      }).then(function () {
        return announceExam(Object.assign({}, revealed,
          { updatedBy: state.owner ? state.owner.email : "" }), true);
      }).then(function () {
        toast("ظهر امتحان " + ownerStationTitle(n) +
              " للطلاب المستهدفين ✓");
        return loadOwnerExams();
      }).then(function () {
        renderOwnerExamList();
        renderOwnerAnnouncements();
      }).catch(function () {
        toast("معرفناش نظهر الامتحان. اتأكد من النت وقواعد Firestore وجرّب تاني.", "error");
      });
    });
  }
  function ownerSaveExam() {
    var error = $("#owner-se-error");
    function fail(msg) { error.textContent = msg; error.hidden = false; }
    error.hidden = true;
    var station = ownerUi.examStation;
    if (station < 1 || station > 100) { fail("اختر المحطة الأول."); return; }
    var questions = [], wordKeys = [];
    if (ownerUi.examMode === "manual") {
      var parsed = Core.parseManualQuestions($("#owner-se-manual").value);
      if (parsed.errors.length) { fail(parsed.errors.join(" ")); return; }
      if (!parsed.questions.length) {
        fail("اكتب سؤالًا واحدًا على الأقل بالصيغة المطلوبة.");
        return;
      }
      questions = parsed.questions;
    } else {
      if (!ownerExamWords().length) {
        fail("المحطة دي كلماتها لسه ما اتستوردتش. اختر الأسئلة اليدوية أو محطة جاهزة.");
        return;
      }
      wordKeys = Object.keys(ownerUi.pickedWords).filter(function (k) {
        return ownerUi.pickedWords[k];
      });
    }
    var exam = {
      station: station,
      title: $("#owner-se-title").value.trim() ||
        "امتحان " + ownerStationTitle(station),
      mode: ownerUi.examMode,
      questionCount: Math.max(1, Math.min(60, +$("#owner-se-count").value || 20)),
      durationMin: Math.max(1, Math.min(180, +$("#owner-se-duration").value || 15)),
      passPercent: Math.max(1, Math.min(100, +$("#owner-se-pass").value || 70)),
      targetStages: Core.sanitizeTargetStages(ownerUi.examTargets),
      completionPercent: Core.sanitizeCompletionPercent(
        +$("#owner-se-completion").value || 100),
      published: $("#owner-se-published").checked,
      wordKeys: wordKeys, questions: questions,
      revealAt: 0, manualHidden: false
    };
    var revealMode = ($("#owner-se-reveal-mode") || {}).value || "now";
    if (exam.published && revealMode === "manual") {
      exam.manualHidden = true;
    } else if (exam.published && revealMode === "scheduled") {
      var revealVal = ($("#owner-se-reveal-at") || {}).value || "";
      var revealMs = revealVal ? new Date(revealVal).getTime() : 0;
      if (!revealMs || revealMs <= Date.now()) {
        fail("اختر تاريخ وساعة ظهور في المستقبل، أو اختر «يظهر فورًا».");
        return;
      }
      exam.revealAt = revealMs;
    }
    var existingExam = null;
    ownerUi.exams.forEach(function (e) {
      if (e.station === station) existingExam = e;
    });
    exam.publishedAt = Core.nextPublishedAt(
      existingExam, exam.published, Date.now());
    ownerFetch("/stationExams/station-" + station, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: Core.teacherExamFields(
        exam, state.owner ? state.owner.email : "") })
    }).then(function () {
      return ownerSyncSealedExam(exam);
    }).then(function () {
      toast((exam.published
              ? (Core.examRevealed(exam)
                  ? "اتنشر وظهر امتحان "
                  : "اتنشر مخفي امتحان ")
              : "اتحفظت مسودة امتحان ") +
            ownerStationTitle(station) + " لـ" +
            Core.targetStagesLabel(exam) +
            (exam.published && !Core.examRevealed(exam)
              ? " — " + Core.examRevealLabel(exam) + "." : "."));
      if (exam.published) {
        announceExam(Object.assign({}, exam,
          { updatedBy: state.owner ? state.owner.email : "" }), true);
      }
      return loadOwnerExams();
    }).then(function () {
      renderOwnerExamList();
      renderOwnerExamResults();
      processOwnerNotifications();
    })
      .catch(function () {
        fail("معرفناش نحفظ الامتحان أو نسخته المشفرة. اتأكد إن قواعد Firestore الجديدة منشورة (stationExamsSealed ووقت الظهور) وجرّب تاني.");
      });
  }
  function ownerDeleteExam(n) {
    openConfirm({
      title: "حذف الامتحان؟",
      text: "حذف امتحان " + ownerStationTitle(n) +
        "؟ الطلاب هيرجعوا للامتحان الذكي التلقائي في المحطة دي.",
      confirmLabel: "أيوه، احذف الامتحان"
    }).then(function (ok) {
      if (!ok) return;
    ownerFetch("/stationExams/station-" + n, { method: "DELETE" })
      .then(function () {
        return ownerFetch("/stationExamsSealed/station-" + n,
          { method: "DELETE" }).catch(function () { /* مفيش مشفر */ });
      })
      .then(function () {
        toast("اتحذف امتحان " + ownerStationTitle(n) + ".");
        if (ownerUi.resultsStation === n) ownerUi.resultsStation = 0;
        return loadOwnerExams();
      }).then(function () {
        renderOwnerExamList();
        renderOwnerExamResults();
      })
      .catch(function () { toast("معرفناش نحذف الامتحان. جرّب تاني."); });
    });
  }
  // ---- v0.9: تعديل كلمات القاموس للمالك/المستر بس ----
  // بحث أي كلمة (إنجليزي/عربي/محطة) وتعديلها أو التراجع عنها.
  // التعديل بيتحفظ في Firestore wordEdits/{st{n}-{i}} ويوصل لكل
  // الطلاب عند الفتح/المزامنة، وحذفه = رجوع لنص الكتاب. كل عملية
  // بتتسجل في wordEditHistory. الطالب ما يشوفش القسم ده أصلًا.
  function ownerWordById(id) { return DICT_BY_ID[id] || null; }
  function ownerEditedWords() {
    return Object.keys(wordEdits).map(function (k) { return wordEdits[k]; })
      .sort(function (a, b) {
        return a.station - b.station || a.index - b.index;
      });
  }
  function ownerWordRowHtml(w) {
    return '<button type="button" class="owner-word-row' +
      (ownerUi.selectedWordId === w.id ? " selected" : "") +
      '" data-owner-word-edit="' + esc(w.id) + '">' +
      '<span class="owner-word-main"><span class="ltr"><strong>' +
      esc(w.word) + "</strong></span> · " + esc(w.meaning) +
      (w.extra ? ' <span class="muted-note">(' + esc(w.extra) + ")</span>" : "") +
      '</span><span class="owner-word-meta">المحطة ' + w.station + " — " +
      esc(w.stationTitleAr) +
      (w.edited ? ' · <span class="owner-edited-tag">معدّلة</span>' : "") +
      "</span></button>";
  }
  function bindOwnerWordRows(container) {
    if (!container) return;
    container.querySelectorAll("[data-owner-word-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        ownerUi.selectedWordId = b.getAttribute("data-owner-word-edit");
        ownerUi.wordEditorNonce++;
        renderOwnerWordPanel();
        var ed = $("#owner-word-editor");
        if (ed && ed.scrollIntoView) {
          ed.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
    container.querySelectorAll("[data-owner-word-revert]").forEach(function (b) {
      b.addEventListener("click", function () {
        ownerRevertWord(b.getAttribute("data-owner-word-revert"));
      });
    });
  }
  function renderOwnerWordPanel() {
    var results = $("#owner-word-results");
    if (!results) return;
    var count = $("#owner-word-count");
    var query = ownerUi.wordQuery.trim();
    if (!query && ownerUi.wordStation === "all") {
      if (count) count.textContent = "ابحث بكلمة إنجليزية أو معنى عربي أو " +
        "اختر محطة، من " + DICT_WORDS.length + " كلمة في 100 محطة.";
      results.innerHTML = "";
    } else {
      var found = Core.searchEditableWords(DICT_WORDS, query,
        ownerUi.wordStation === "all" ? 0 : +ownerUi.wordStation, 60);
      if (count) count.textContent = found.total
        ? "لقينا " + found.total + " كلمة مطابقة" +
          (found.total > found.words.length
            ? " — باين أول " + found.words.length + "، ضيّق البحث أو المحطة."
            : ". دوس على الكلمة عشان تعدّلها.")
        : "مفيش كلمات مطابقة. جرّب كلمة تانية أو محطة تانية.";
      results.innerHTML = found.words.map(ownerWordRowHtml).join("");
      bindOwnerWordRows(results);
    }
    var list = $("#owner-word-edited-list");
    if (list) {
      var edits = ownerEditedWords();
      list.innerHTML = (ownerUi.wordEditsError
        ? '<div class="feedback no">' + esc(ownerUi.wordEditsError) + "</div>"
        : "") + (edits.length ? edits.map(function (e) {
          var w = ownerWordById(e.id);
          return '<div class="owner-exam-row owner-edited-row"><div>' +
            '<span class="ltr"><strong>' + esc(e.word) + "</strong></span> · " +
            esc(e.meaning) +
            (e.extra ? ' <span class="muted-note">(' + esc(e.extra) + ")</span>" : "") +
            '<div class="muted-note">المحطة ' + e.station +
            (w ? " — " + esc(w.stationTitleAr) : "") +
            " · الأصل: " + '<span class="ltr">' + esc(e.originalWord) +
            "</span> · " + esc(e.originalMeaning) +
            (e.editedBy ? " · عدّلها " + esc(e.editedBy) : "") +
            (e.updatedAt ? " · " + esc(fmtDateTime(e.updatedAt)) : "") +
            '</div></div><div class="owner-actions">' +
            '<button class="btn-ghost" data-owner-word-edit="' + esc(e.id) +
            '">تعديل</button>' +
            '<button class="btn-danger-outline" data-owner-word-revert="' +
            esc(e.id) + '">رجوع للأصل</button></div></div>';
        }).join("")
        : '<p class="muted-note">لسه مفيش كلمات معدّلة. أي تعديل تحفظه هيظهر هنا وتقدر ترجع عنه.</p>');
      bindOwnerWordRows(list);
    }
    renderOwnerWordEditor();
  }
  function renderOwnerWordEditor() {
    var box = $("#owner-word-editor");
    if (!box) return;
    var w = ownerUi.selectedWordId ? ownerWordById(ownerUi.selectedWordId) : null;
    if (!w) { box.innerHTML = ""; box.removeAttribute("data-editor-key"); return; }
    var key = w.id + ":" + ownerUi.wordEditorNonce;
    if (box.getAttribute("data-editor-key") === key) return; // ما نمسحش كتابة شغالة
    box.setAttribute("data-editor-key", key);
    var original = w.original || { word: w.word, meaning: w.meaning, extra: w.extra || "" };
    box.innerHTML =
      '<div class="card owner-word-editor-card" id="owner-word-editor-card">' +
      '<h3 class="owner-h">تعديل كلمة من المحطة ' + w.station + " — " +
      esc(w.stationTitleAr) + "</h3>" +
      '<p class="muted-note">نص الكتاب الأصلي: <span class="ltr"><strong>' +
      esc(original.word) + "</strong></span> · " + esc(original.meaning) +
      (original.extra ? " (" + esc(original.extra) + ")" : "") + "</p>" +
      (w.edited
        ? '<p class="muted-note">الكلمة دي معدّلة حاليًا' +
          (w.editedBy ? " بواسطة " + esc(w.editedBy) : "") +
          (w.editedAt ? " · " + esc(fmtDateTime(w.editedAt)) : "") +
          ". الحفظ هيحدّث التعديل، و«رجوع للأصل» هيحذفه ويرجع نص الكتاب.</p>"
        : "") +
      '<label class="field-label" for="owner-word-en">الكلمة الإنجليزية</label>' +
      '<input id="owner-word-en" type="text" dir="ltr" value="' + esc(w.word) + '">' +
      '<label class="field-label" for="owner-word-ar">المعنى العربي</label>' +
      '<input id="owner-word-ar" type="text" value="' + esc(w.meaning) + '">' +
      '<label class="field-label" for="owner-word-extra">السياق / ملحوظة (extra)</label>' +
      '<input id="owner-word-extra" type="text" dir="auto" value="' + esc(w.extra || "") + '">' +
      '<p class="form-error" id="owner-word-error" role="alert" hidden></p>' +
      '<div class="owner-actions">' +
      '<button class="btn-primary btn-gold" id="owner-word-save">حفظ التعديل لكل الطلاب</button>' +
      (w.edited
        ? '<button class="btn-danger-outline" id="owner-word-revert">رجوع للأصل</button>'
        : "") +
      '<button class="btn-ghost" id="owner-word-close">إغلاق</button></div>' +
      '<p class="muted-note">التعديل يوصل للطلاب عند فتح التطبيق/المزامنة ' +
      "ويظهر في المحطة والقاموس والفلاش كاردز والامتحانات الذكية وكلمة اليوم، " +
      "والنطق عند الطلب هيستخدم الصيغة الجديدة. تعديل كلمة في محطة طالب " +
      "امتحنها خلاص ما يغيّرش نتيجته القديمة.</p></div>";
    $("#owner-word-save").addEventListener("click", ownerSaveWord);
    var revert = $("#owner-word-revert");
    if (revert) revert.addEventListener("click", function () {
      ownerRevertWord(w.id);
    });
    $("#owner-word-close").addEventListener("click", function () {
      ownerUi.selectedWordId = "";
      renderOwnerWordPanel();
    });
  }
  function ownerWordHistory(entry) {
    return ownerFetch("/wordEditHistory", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: Core.wordEditHistoryFields(
        entry, state.owner ? state.owner.email : "") })
    });
  }
  function ownerSaveWord() {
    var w = ownerWordById(ownerUi.selectedWordId);
    var error = $("#owner-word-error");
    if (!w || !error) return;
    var original = w.original || { word: w.word, meaning: w.meaning, extra: w.extra || "" };
    var v = Core.validateWordEdit({
      id: w.id, word: $("#owner-word-en").value,
      meaning: $("#owner-word-ar").value,
      extra: $("#owner-word-extra").value, original: original });
    if (!v.ok) { error.textContent = v.error; error.hidden = false; return; }
    error.hidden = true;
    var before = { word: w.word, meaning: w.meaning, extra: w.extra || "" };
    var existing = wordEdits[w.id];
    var now = Date.now();
    var edit = Object.assign({}, v.edit, {
      editedBy: state.owner ? state.owner.email : "",
      createdAt: existing && existing.createdAt ? existing.createdAt : now,
      updatedAt: now });
    ownerFetch("/wordEdits/" + encodeURIComponent(w.id), {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: Core.wordEditFields(
        edit, edit.editedBy, now) })
    }).then(function () {
      return ownerWordHistory({ wordId: w.id, station: w.station,
        action: existing ? "update" : "create", before: before,
        after: { word: edit.word, meaning: edit.meaning, extra: edit.extra } })
        .then(function () { return true; })
        .catch(function () { return false; });
    }).then(function (historyOk) {
      var next = Object.assign({}, wordEdits);
      next[w.id] = edit;
      ownerUi.wordEditsError = "";
      ownerUi.wordEditorNonce++;
      applyWordEdits(next, Date.now());
      toast(historyOk
        ? "اتحفظ تعديل «" + edit.word + "» وهيوصل لكل الطلاب عند الفتح/المزامنة."
        : "اتحفظ التعديل، بس سجل التعديلات ما اتكتبش. جرّب تحديث البيانات.");
    }).catch(function () {
      error.textContent = "معرفناش نحفظ التعديل. اتأكد إن قواعد Firestore " +
        "الجديدة (wordEdits) اتنشرت وإن النت شغال، وجرّب تاني.";
      error.hidden = false;
    });
  }
  function ownerRevertWord(id) {
    var w = ownerWordById(id);
    var existing = wordEdits[id];
    if (!w || !existing) return;
    var original = w.original || { word: existing.originalWord,
      meaning: existing.originalMeaning, extra: existing.originalExtra };
    openConfirm({
      title: "الرجوع لنص الكتاب؟",
      text: "رجوع كلمة «" + existing.word + "» لنص الكتاب الأصلي «" +
        original.word + "»؟ التعديل هيتحذف ويوصل التراجع لكل الطلاب عند الفتح/المزامنة.",
      confirmLabel: "أيوه، ارجع للأصل"
    }).then(function (ok) {
      if (!ok) return;
    var before = { word: existing.word, meaning: existing.meaning,
                   extra: existing.extra || "" };
    ownerFetch("/wordEdits/" + encodeURIComponent(id), { method: "DELETE" })
      .then(function () {
        return ownerWordHistory({ wordId: id, station: existing.station,
          action: "revert", before: before, after: original })
          .then(function () { return true; })
          .catch(function () { return false; });
      }).then(function (historyOk) {
        var next = Object.assign({}, wordEdits);
        delete next[id];
        ownerUi.wordEditorNonce++;
        applyWordEdits(next, Date.now());
        toast(historyOk
          ? "رجعت الكلمة لنص الكتاب الأصلي «" + original.word + "»."
          : "رجعت الكلمة للأصل، بس سجل التراجع ما اتكتبش.");
      }).catch(function () {
        toast("معرفناش نرجع بالكلمة للأصل. اتأكد من النت وقواعد wordEdits وجرّب تاني.");
      });
    });
  }

  function renderOwnerDashboard() {
    if (!isOwnerMode()) { nav("home"); return; }
    renderOwnerChrome();
    var body = $("#owner-body");
    var o = state.owner;
    body.innerHTML =
      '<div class="owner-welcome card-navy">' +
      (o.photo ? '<img class="owner-home-photo" src="' + esc(o.photo) + '" alt="">'
               : '<div class="student-avatar owner-avatar" aria-hidden="true">' +
                 esc((o.displayName || "م").charAt(0)) + "</div>") +
      "<div class=\"owner-welcome-main\"><h2>أهلًا بيك يا مالك كنوز" +
      (o.displayName ? "، " + esc(o.displayName) : "") + "</h2>" +
      '<p><span class="ltr owner-email-line">' + esc(o.email) + "</span>" +
      "دي داشبوردك جوه التطبيق، " +
      "وتصفحك لباقي الأقسام معاينة طالب منفصلة.</p></div>" +
      '<button type="button" class="owner-bell" id="owner-bell" ' +
      'aria-label="مركز الإشعارات">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg><span class="owner-bell-badge" ' +
      'id="owner-notif-badge" hidden>0</span></button></div>' +

      // إجراءات سريعة: أهم 3 مهام متكررة بدوسة واحدة من فوق.
      '<div class="owner-quick" role="group" aria-label="إجراءات سريعة">' +
      '<button type="button" class="owner-quick-btn" id="owner-quick-exam">' +
      '<span class="quick-icon" data-icon="exams">' + ICONS.exams + "</span>" +
      '<span class="owner-quick-label">امتحان جديد</span>' +
      '<span class="owner-quick-sub">انشر امتحان محطة</span></button>' +
      '<button type="button" class="owner-quick-btn" id="owner-quick-word">' +
      '<span class="quick-icon" data-icon="dictionary">' + ICONS.dictionary + "</span>" +
      '<span class="owner-quick-label">تعديل كلمة</span>' +
      '<span class="owner-quick-sub">صحّح كلمة في القاموس</span></button>' +
      '<button type="button" class="owner-quick-btn" id="owner-quick-notif">' +
      '<span class="owner-quick-badge" id="owner-quick-notif-badge" hidden>0</span>' +
      '<span class="quick-icon" data-icon="bell"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg></span>' +
      '<span class="owner-quick-label">الإشعارات</span>' +
      '<span class="owner-quick-sub">إكمال المراحل والتسليمات</span></button>' +
      "</div>" +

      '<div class="owner-overview-head">' +
      '<h2 class="section-title">نظرة سريعة</h2>' +
      '<button type="button" class="owner-refresh-btn" id="owner-refresh">' +
      ICONS.update + "تحديث البيانات</button></div>" +
      '<div id="owner-status"></div><div id="owner-stats"></div>' +

      '<div class="owner-tabs-bar" role="group" aria-label="أقسام داشبورد المالك">' +
      '<button class="owner-tab-btn' + (ownerUi.tab === "students" ? " active" : "") +
      '" data-owner-tab="students">الطلاب</button>' +
      '<button class="owner-tab-btn' + (ownerUi.tab === "exams" ? " active" : "") +
      '" data-owner-tab="exams">امتحانات المحطات</button>' +
      '<button class="owner-tab-btn' + (ownerUi.tab === "words" ? " active" : "") +
      '" data-owner-tab="words">تعديل الكلمات</button>' +
      '<button class="owner-tab-btn' + (ownerUi.tab === "announcements" ? " active" : "") +
      '" data-owner-tab="announcements">إعلانات للطلاب</button>' +
      '<button class="owner-tab-btn' + (ownerUi.tab === "notifications" ? " active" : "") +
      '" data-owner-tab="notifications" id="owner-tab-notifications">الإشعارات' +
      '<span class="owner-tab-badge" id="owner-tab-notif-badge" hidden>0</span></button>' +
      "</div>" +

      '<div class="owner-panel" id="owner-students-panel"' +
      (ownerUi.tab === "students" ? "" : " hidden") + ">" +
      '<div class="card"><h2 class="card-title">كل الطلاب</h2>' +
      '<div class="search-box"><input id="owner-search" type="search" ' +
      'placeholder="ابحث بالاسم أو الكود KZ-XXXXXX أو الإيميل…" value="' +
      esc(ownerUi.query) + '" aria-label="بحث عن طالب"></div>' +
      '<div class="owner-filters">' +
      '<label class="owner-filter-field"><span>المرحلة</span>' +
      '<select id="owner-filter-grade" aria-label="فلترة بالمرحلة">' +
      '<option value="all">كل المراحل</option>' + DATA.grades.map(function (g) {
        return '<option value="' + g.id + '"' +
          (ownerUi.grade === g.id ? " selected" : "") + ">" + esc(g.label) +
          "</option>";
      }).join("") + "</select></label>" +
      '<label class="owner-filter-field"><span>المحطة الحالية</span>' +
      '<select id="owner-filter-station" aria-label="فلترة بالمحطة الحالية">' +
      '<option value="all">كل المحطات</option>' +
      DATA.stations.map(function (st) {
        return '<option value="' + st.n + '"' +
          (String(ownerUi.station) === String(st.n) ? " selected" : "") +
          ">المحطة الحالية " + st.n + "</option>";
      }).join("") + "</select></label>" +
      '<label class="owner-filter-field"><span>الحالة</span>' +
      '<select id="owner-filter-status" aria-label="فلترة بالحالة">' +
      '<option value="all"' + (ownerUi.status === "all" ? " selected" : "") +
      ">كل الحالات</option>" +
      '<option value="active"' + (ownerUi.status === "active" ? " selected" : "") +
      ">نشطين</option>" +
      '<option value="blocked"' + (ownerUi.status === "blocked" ? " selected" : "") +
      ">محظورين</option></select></label>" +
      '<label class="owner-filter-field"><span>الترتيب</span>' +
      '<select id="owner-student-sort" aria-label="ترتيب الطلاب">' +
      [["score", "الترتيب: الأعلى درجة"], ["recent", "الترتيب: الأحدث"],
       ["name", "الترتيب: الاسم"], ["station", "الترتيب: المحطة"]]
        .map(function (o) {
          return '<option value="' + o[0] + '"' +
            (ownerUi.studentSort === o[0] ? " selected" : "") + ">" +
            o[1] + "</option>";
        }).join("") + "</select></label></div>" +
      '<button type="button" class="owner-clear-filters" ' +
      'id="owner-clear-filters" hidden>مسح البحث والفلاتر وعرض كل الطلاب</button>' +
      '<p class="muted-note owner-result-line" id="owner-result-count"></p>' +
      '<div id="owner-student-list"></div></div>' +
      '<div id="owner-student-detail"></div></div>' +

      '<div class="owner-panel" id="owner-exams-panel"' +
      (ownerUi.tab === "exams" ? "" : " hidden") + ">" +
      '<div class="card" id="owner-exams-card">' +
      '<h2 class="card-title">امتحانات محطات كنوز (امتحان المستر)</h2>' +
      "<p>انشر امتحانًا رسميًا لأي محطة وحدد يتبعت لأي مرحلة: هيظهر بس " +
      "لطلاب المراحل المستهدفة كامتحان المحطة، وباقي المراحل ما تشوفوش " +
      "وتاخد الامتحان الذكي. وتحت كل امتحان تقدم كل مرحلة وتقدر تفتح " +
      "نتائجه مرتبة من الأعلى للأقل.</p>" +
      '<div id="owner-exam-list"></div><div id="owner-exam-results"></div>' +
      '<h3 class="owner-h" id="owner-exam-form-title">امتحان محطة جديد</h3>' +
      '<div class="owner-form-step"><span class="step-num">1</span>' +
      "المحطة وعنوان الامتحان</div>" +
      '<label class="field-label" for="owner-se-station">المحطة</label>' +
      '<select id="owner-se-station">' + DATA.stations.map(function (st) {
        return '<option value="' + st.n + '"' +
          (ownerUi.examStation === st.n ? " selected" : "") + ">المحطة " + st.n +
          " — " + esc(st.titleAr) +
          (Array.isArray(st.words) && st.words.length
            ? " (" + st.words.length + " كلمة)" : " (قريبًا)") + "</option>";
      }).join("") + "</select>" +
      '<label class="field-label" for="owner-se-title">عنوان الامتحان</label>' +
      '<input id="owner-se-title" type="text" placeholder="مثال: امتحان المحطة الأولى">' +
      '<div class="owner-form-step"><span class="step-num">2</span>' +
      "نوع الأسئلة وعددها وزمنها</div>" +
      '<label class="field-label" for="owner-se-mode">نوع الأسئلة</label>' +
      '<select id="owner-se-mode">' +
      '<option value="words"' + (ownerUi.examMode === "words" ? " selected" : "") +
      ">من كلمات المحطة (اختيار كلمات أو عشوائي)</option>" +
      '<option value="manual"' + (ownerUi.examMode === "manual" ? " selected" : "") +
      ">أسئلة يدوية اختيار من متعدد</option></select>" +
      '<label class="field-label" for="owner-se-count">عدد الأسئلة</label>' +
      '<input id="owner-se-count" type="number" min="1" max="60" value="20">' +
      '<label class="field-label" for="owner-se-duration">الزمن (دقيقة)</label>' +
      '<input id="owner-se-duration" type="number" min="1" max="180" value="15">' +
      '<label class="field-label" for="owner-se-pass">حد النجاح ٪</label>' +
      '<input id="owner-se-pass" type="number" min="1" max="100" value="70">' +
      '<div class="owner-form-step"><span class="step-num">3</span>' +
      "المراحل المستهدفة والنشر</div>" +
      '<span class="field-label">الامتحان يتبعت لأي مرحلة؟</span>' +
      '<div class="chip-row" id="owner-se-targets" role="group" ' +
      'aria-label="المراحل المستهدفة"></div>' +
      '<p class="muted-note" id="owner-se-targets-note"></p>' +
      '<label class="field-label" for="owner-se-completion">' +
      "إشعار إكمال المرحلة عند تسليم ٪ من طلابها (100 = الكل)</label>" +
      '<input id="owner-se-completion" type="number" min="1" max="100" value="100">' +
      '<div id="owner-se-words-box">' +
      '<label class="field-label" for="owner-se-word-search">اختيار كلمات من المحطة (اختياري)</label>' +
      '<input id="owner-se-word-search" type="search" placeholder="ابحث في كلمات المحطة…" value="' +
      esc(ownerUi.examWordQuery) + '">' +
      '<p class="muted-note" id="owner-se-words-count"></p>' +
      '<div id="owner-se-words" class="owner-word-picker"></div></div>' +
      '<div id="owner-se-manual-box" hidden>' +
      '<label class="field-label" for="owner-se-manual">الأسئلة اليدوية</label>' +
      '<p class="muted-note">كل سؤال: سطر السؤال، وبعده الاختيارات كل اختيار في سطر، ' +
      "وحط نجمة * قبل الإجابة الصحيحة. وافصل بين الأسئلة بسطر فيه --- بس. " +
      "سطر يبدأ بـ «شرح:» اختياري بعد الاختيارات.</p>" +
      '<textarea id="owner-se-manual" rows="10" placeholder="ما معنى كلمة go؟"></textarea>' +
      '<p class="muted-note" id="owner-se-manual-count"></p></div>' +
      '<label class="fav-toggle"><input type="checkbox" id="owner-se-published" checked>' +
      "<span>منشور للطلاب (من غير نشر يفضل مسودة والطالب يمتحن الامتحان الذكي)</span></label>" +
      '<div class="owner-form-step"><span class="step-num">4</span>' +
      "امتى يظهر الامتحان للطلبة؟</div>" +
      '<label class="field-label" for="owner-se-reveal-mode">وقت الظهور</label>' +
      '<select id="owner-se-reveal-mode">' +
      '<option value="now">يظهر فورًا</option>' +
      '<option value="scheduled">يظهر في تاريخ وساعة أحددهم</option>' +
      '<option value="manual">مخفي لحد ما أظهره يدويًا بدوسة</option>' +
      "</select>" +
      '<div id="owner-se-reveal-at-box" hidden>' +
      '<label class="field-label" for="owner-se-reveal-at">تاريخ وساعة الظهور</label>' +
      '<input id="owner-se-reveal-at" type="datetime-local"></div>' +
      '<p class="muted-note" id="owner-se-reveal-note"></p>' +
      '<p class="muted-note">بصراحة: الامتحان المخفي بينزّل مشفرًا ' +
      "على أجهزة الطلاب عشان يظهر في وقته حتى من غير نت، وقواعد " +
      "Firestore تمنع قراءة محتواه الصريح قبل وقته. ده يمنع القراءة " +
      "العادية والمباشرة، لكنه مش سرية مطلقة ضد طالب مصمم يستخرج " +
      "مفتاح الفك من التطبيق نفسه — السرية المطلقة مع ظهور أوفلاين " +
      "مستحيلة من غير نت وقت الظهور.</p>" +
      '<p class="form-error" id="owner-se-error" role="alert" hidden></p>' +
      '<div class="owner-actions">' +
      '<button class="btn-primary btn-gold" id="owner-se-save">حفظ الامتحان</button>' +
      '<button class="btn-ghost" id="owner-se-reset">امتحان جديد / تفريغ</button>' +
      "</div></div></div>" +

      '<div class="owner-panel" id="owner-notifications-panel"' +
      (ownerUi.tab === "notifications" ? "" : " hidden") + ">" +
      '<div class="card" id="owner-notifications-card">' +
      '<h2 class="card-title">مركز إشعارات المالك</h2>' +
      "<p>لما كل طلاب مرحلة مستهدفة يخلّصوا امتحانًا منشورًا (أو النسبة " +
      "اللي حددتها في الامتحان) هيوصلك إشعار هنا فيه الامتحان والمرحلة " +
      "وعدد اللي سلّموا ومتوسط الدرجات، ودوسه يفتح النتائج مرتبة.</p>" +
      '<p class="muted-note">بصراحة: الإشعار بيتحقق عند فتح التطبيق ' +
      "وتحديث الداشبورد وكل 5 دقائق والتطبيق مفتوح، وبيظهر كإشعار " +
      "أندرويد محلي لو الإذن مفعّل. مفيش إشعار فوري والتطبيق مقفول " +
      "من غير خادم دفع — اللي يخلص والتطبيق مقفول يبان أول ما تفتح.</p>" +
      '<div class="reminder-row">' +
      '<button class="switch" id="owner-notify-each" role="switch" ' +
      'aria-checked="false" aria-label="إشعار عند كل تسليم جديد"></button>' +
      "<span>إشعار عند كل تسليم امتحان مستر جديد</span></div>" +
      '<div class="owner-actions">' +
      '<button class="btn-ghost" id="owner-notif-permission">' +
      "فعّل إشعارات الجهاز</button>" +
      '<button class="btn-ghost" id="owner-notif-read-all">' +
      "تعليم الكل كمقروء</button></div>" +
      '<div id="owner-notifications-list"></div>' +
      "</div></div>" +

      '<div class="owner-panel" id="owner-announcements-panel"' +
      (ownerUi.tab === "announcements" ? "" : " hidden") + ">" +
      '<div class="card" id="owner-announcements-card">' +
      '<h2 class="card-title">إعلان أو واجب للطلاب</h2>' +
      "<p>انشر إعلانًا عامًا أو طلب واجب لمرحلة أو كل المراحل، وهيوصل " +
      "للطلاب في جرس الإشعارات في الرئيسية أول ما يفتحوا التطبيق. " +
      "ونشر امتحان محطة بيبعت إعلان امتحان تلقائيًا وبيظهر في سكشن " +
      "امتحانات الطلاب المستهدفين.</p>" +
      '<label class="field-label" for="owner-ann-type">نوع الإعلان</label>' +
      '<select id="owner-ann-type">' +
      '<option value="general">إعلان عام</option>' +
      '<option value="homework">طلب واجب</option></select>' +
      '<label class="field-label" for="owner-ann-title">العنوان</label>' +
      '<input id="owner-ann-title" type="text" placeholder="مثال: واجب كلمات المحطة الأولى">' +
      '<label class="field-label" for="owner-ann-body">التفاصيل (اختياري)</label>' +
      '<textarea id="owner-ann-body" rows="3" placeholder="اكتب المطلوب من الطلاب…"></textarea>' +
      '<span class="field-label">يوصل لأي مرحلة؟</span>' +
      '<div class="chip-row" id="owner-ann-targets" role="group" ' +
      'aria-label="مراحل الإعلان"></div>' +
      '<p class="muted-note" id="owner-ann-targets-note"></p>' +
      '<p class="form-error" id="owner-ann-error" role="alert" hidden></p>' +
      '<button class="btn-primary btn-gold" id="owner-ann-publish">نشر الإعلان للطلاب</button>' +
      '<h3 class="owner-h">الإعلانات المنشورة</h3>' +
      '<div id="owner-ann-list"></div>' +
      "</div></div>" +

      '<div class="owner-panel" id="owner-words-panel"' +
      (ownerUi.tab === "words" ? "" : " hidden") + ">" +
      '<div class="card" id="owner-words-card">' +
      '<h2 class="card-title">تعديل كلمات القاموس (للمالك/المستر بس)</h2>' +
      "<p>لو كلمة مكتوبة غلط في الكتاب، ابحث عنها وعدّل الكلمة الإنجليزية " +
      "ومعناها العربي والسياق. التعديل بيتحفظ على المنصة ويوصل لكل الطلاب " +
      "عند فتح التطبيق/المزامنة من غير تحديث التطبيق، ويظهر في المحطة " +
      "والقاموس والفلاش كاردز والامتحانات الذكية وكلمة اليوم، والنطق عند " +
      "الطلب بيستخدم الصيغة الجديدة.</p>" +
      '<p class="muted-note">تنبيه: تعديل كلمة في محطة طالب امتحنها خلاص ' +
      "ما يغيّرش نتيجته القديمة — التعديل بيبان في مذاكرته وامتحاناته الجاية بس.</p>" +
      '<label class="field-label" for="owner-word-search">ابحث عن كلمة</label>' +
      '<div class="search-box"><input id="owner-word-search" type="search" ' +
      'placeholder="كلمة إنجليزية أو معنى عربي أو رقم محطة…" value="' +
      esc(ownerUi.wordQuery) + '" aria-label="بحث عن كلمة لتعديلها"></div>' +
      '<label class="field-label" for="owner-word-station">المحطة</label>' +
      '<select id="owner-word-station" aria-label="فلترة كلمات التعديل بالمحطة">' +
      '<option value="all"' + (ownerUi.wordStation === "all" ? " selected" : "") +
      ">كل المحطات</option>" +
      DATA.stations.map(function (st) {
        return '<option value="' + st.n + '"' +
          (String(ownerUi.wordStation) === String(st.n) ? " selected" : "") +
          ">المحطة " + st.n + " — " + esc(st.titleAr) + "</option>";
      }).join("") + "</select>" +
      '<p class="muted-note" id="owner-word-count"></p>' +
      '<div id="owner-word-results" class="owner-word-results"></div>' +
      '<div id="owner-word-editor"></div>' +
      '<h3 class="owner-h">كلمات معدلة</h3>' +
      '<div id="owner-word-edited-list"></div>' +
      "</div></div>";
    body.querySelectorAll("[data-owner-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        ownerUi.tab = b.getAttribute("data-owner-tab");
        renderOwnerDashboard();
      });
    });
    $("#owner-refresh").addEventListener("click", function () {
      var btn = $("#owner-refresh");
      if (btn) btn.classList.add("spinning");
      loadOwnerData();
      setTimeout(function () {
        var b = $("#owner-refresh");
        if (b) b.classList.remove("spinning");
      }, 1200);
    });
    // إجراءات سريعة من فوق: امتحان جديد / تعديل كلمة / إشعارات.
    $("#owner-quick-exam").addEventListener("click", function () {
      ownerUi.tab = "exams";
      renderOwnerDashboard();
      ownerResetExamForm();
      setTimeout(function () {
        var form = $("#owner-exam-form-title");
        if (form && form.scrollIntoView) {
          form.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth",
                                block: "start" });
        }
        var title = $("#owner-se-title");
        if (title) title.focus();
      }, 80);
    });
    $("#owner-quick-word").addEventListener("click", function () {
      ownerUi.tab = "words";
      renderOwnerDashboard();
      setTimeout(function () {
        var q = $("#owner-word-search");
        if (q) { q.scrollIntoView({ block: "center" }); q.focus(); }
      }, 80);
    });
    $("#owner-quick-notif").addEventListener("click", function () {
      ownerUi.tab = "notifications";
      renderOwnerDashboard();
    });
    $("#owner-clear-filters").addEventListener("click", function () {
      ownerUi.query = ""; ownerUi.grade = "all";
      ownerUi.station = "all"; ownerUi.status = "all";
      $("#owner-search").value = "";
      $("#owner-filter-grade").value = "all";
      $("#owner-filter-station").value = "all";
      $("#owner-filter-status").value = "all";
      renderOwnerStudentList();
      toast("اتمسح البحث والفلاتر، وباين كل الطلاب.");
    });
    $("#owner-bell").addEventListener("click", function () {
      ownerUi.tab = "notifications";
      renderOwnerDashboard();
    });
    $("#owner-student-sort").addEventListener("change", function () {
      ownerUi.studentSort = this.value;
      renderOwnerStudentList();
    });
    $("#owner-notify-each").addEventListener("click", function () {
      ownerNotifStore.notifyEachSubmission =
        !ownerNotifStore.notifyEachSubmission;
      saveOwnerNotifStore();
      renderOwnerNotifications();
      toast(ownerNotifStore.notifyEachSubmission
        ? "هيوصلك إشعار عند كل تسليم امتحان مستر جديد عند التحقق."
        : "اتقفل إشعار كل تسليم، وإشعار إكمال المرحلة شغال زي ما هو.");
    });
    $("#owner-notif-read-all").addEventListener("click", function () {
      ownerNotifStore.notifications.forEach(function (n) { n.read = true; });
      saveOwnerNotifStore();
      renderOwnerNotifBadge();
      renderOwnerNotifications();
    });
    $("#owner-notif-permission").addEventListener("click", function () {
      if (isAndroidApp() &&
          typeof window.KonozAndroid.requestOwnerNotificationPermission ===
            "function") {
        var res = window.KonozAndroid.requestOwnerNotificationPermission();
        toast(res === "granted"
          ? "إشعارات الجهاز مفعّلة."
          : "اسمح بالإشعارات من رسالة النظام، ومركز الإشعارات شغال جوه التطبيق في كل حال.");
      } else if ("Notification" in window) {
        Notification.requestPermission().then(function (perm) {
          toast(perm === "granted"
            ? "إشعارات الجهاز مفعّلة."
            : "الإشعارات مقفولة من المتصفح، ومركز الإشعارات شغال جوه التطبيق.");
        });
      } else {
        toast("الجهاز ده ما يدعمش إشعارات نظام هنا، ومركز الإشعارات شغال جوه التطبيق.");
      }
    });
    $("#owner-search").addEventListener("input", function () {
      ownerUi.query = this.value;
      renderOwnerStudentList();
    });
    $("#owner-filter-grade").addEventListener("change", function () {
      ownerUi.grade = this.value;
      renderOwnerStudentList();
    });
    $("#owner-filter-station").addEventListener("change", function () {
      ownerUi.station = this.value;
      renderOwnerStudentList();
    });
    $("#owner-filter-status").addEventListener("change", function () {
      ownerUi.status = this.value;
      renderOwnerStudentList();
    });
    $("#owner-se-station").addEventListener("change", function () {
      ownerUi.examStation = +this.value || 1;
      ownerUi.pickedWords = {};
      renderOwnerExamWords();
    });
    $("#owner-se-mode").addEventListener("change", function () {
      ownerUi.examMode = this.value;
      renderOwnerExamMode();
    });
    $("#owner-se-word-search").addEventListener("input", function () {
      ownerUi.examWordQuery = this.value;
      renderOwnerExamWords();
    });
    $("#owner-se-manual").addEventListener("input", ownerUpdateManualCount);
    $("#owner-se-save").addEventListener("click", ownerSaveExam);
    var revealModeBind = $("#owner-se-reveal-mode");
    if (revealModeBind) {
      revealModeBind.addEventListener("change", renderOwnerRevealMode);
      renderOwnerRevealMode();
    }
    var annPublish = $("#owner-ann-publish");
    if (annPublish) annPublish.addEventListener("click", ownerPublishAnnouncement);
    renderOwnerAnnouncements();
    $("#owner-se-reset").addEventListener("click", ownerResetExamForm);
    $("#owner-word-search").addEventListener("input", function () {
      ownerUi.wordQuery = this.value;
      renderOwnerWordPanel();
    });
    $("#owner-word-station").addEventListener("change", function () {
      ownerUi.wordStation = this.value;
      renderOwnerWordPanel();
    });
    renderOwnerStatus();
    renderOwnerStats();
    renderOwnerStudentList();
    renderOwnerExamList();
    renderOwnerExamResults();
    renderOwnerExamTargets();
    renderOwnerExamMode();
    renderOwnerNotifications();
    renderOwnerNotifBadge();
    renderOwnerWordPanel();
    if (ownerUi.selectedUid) renderOwnerStudentDetail(ownerUi.selectedUid, false);
    if (!ownerUi.loaded && !ownerUi.loading) loadOwnerData();
  }

  // ---- حسابي ----
  function renderAccount() {
    renderStudentCards();
    applyTheme();
    var owner = isOwnerMode();
    var ownerBox = $("#account-owner");
    if (ownerBox) {
      ownerBox.innerHTML = owner
        ? '<div class="card owner-account-card">' +
          '<h2 class="card-title">داشبورد مالك كنوز</h2>' +
          "<p>تابع كل طالب واسمه وكوده وامتحاناته اللي فاتت وتقدمه، وتحكم في " +
          "محطاته وحسابه، وانشر امتحانات المحطات وعدّل كلمات القاموس من جوه التطبيق.</p>" +
          '<button class="btn-primary btn-gold" id="account-owner-dashboard">' +
          "افتح داشبورد المالك</button>" +
          '<p class="muted-note">إنت مش مسجل كطالب: مفيش كود طالب ولا ملف طالب ' +
          "باسمك، وتصفحك لباقي التطبيق معاينة منفصلة.</p>" +
          '<button class="btn-ghost" id="account-owner-logout" ' +
          'style="width:100%;margin-top:10px">تسجيل خروج المالك</button></div>'
        : "";
      if (owner) {
        $("#account-owner-dashboard").addEventListener("click", function () {
          nav("owner");
        });
        $("#account-owner-logout").addEventListener("click", logoutStudent);
      }
    }
    $("#account-code-card").hidden = owner;
    $("#account-student-data-card").hidden = owner;
    $("#reset-progress").hidden = owner;
    var prof = state.profile;
    $("#account-sub").textContent = owner
      ? "حساب مالك كنوز وداشبورده، ومعاينة طالب منفصلة."
      : !prof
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
    // المرحلة للعرض بس ومقفولة: الاختيار معطّل، والحفظ ما يغيّرهاش.
    sel.innerHTML = DATA.grades.map(function (g) {
      return '<option value="' + g.id + '"' +
        ((prof ? prof.grade : state.grade) === g.id ? " selected" : "") +
        ">" + esc(g.label) + "</option>";
    }).join("");
    sel.disabled = true;
    sel.setAttribute("aria-readonly", "true");
    var gradeNote = $("#account-grade-note");
    if (gradeNote) gradeNote.textContent = STAGE_LOCK_NOTE;
    renderProgress($("#account-progress"));
    renderReviewSummary("account");
    var v = "2.7";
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
  var stationsDictSearch = $("#stations-dict-search");
  if (stationsDictSearch) stationsDictSearch.addEventListener("click", function () {
    nav("dictionary");
    setTimeout(function () { var i = $("#dict-search"); if (i) i.focus(); }, 350);
  });
  var dictStations = $("#dict-stations");
  if (dictStations) dictStations.addEventListener("click", function () { nav("stations"); });
  $("#flash-back").addEventListener("click", function () { nav("home"); });
  $("#mistakes-back").addEventListener("click", function () { nav("exams"); });
  $("#home-flash").addEventListener("click", function () { nav("flashcards"); });
  $("#detail-back").addEventListener("click", function () { nav("home"); });
  $("#home-wod-btn").addEventListener("click", function () { openDetail("word-day"); });
  $("#home-progress-title-btn").addEventListener("click", function () { nav("progress"); });
  $("#home-next-btn").addEventListener("click", function () { nav("stations"); });
  $("#sidebar-student").addEventListener("click", function () {
    closeSidebar();
    nav(isOwnerMode() ? "owner" : "account");
  });
  $("#home-mistakes").addEventListener("click", function () { nav("mistakes"); });
  $("#dict-flash").addEventListener("click", function () { nav("flashcards"); });
  $("#exam-mistakes-open").addEventListener("click", function () { nav("mistakes"); });
  $("#account-flash").addEventListener("click", function () { nav("flashcards"); });
  $("#account-mistakes").addEventListener("click", function () { nav("mistakes"); });
  bindAudio();
  var grammarSearchEl = $("#grammar-search");
  if (grammarSearchEl) grammarSearchEl.addEventListener("input", function () {
    grammarFilter.query = grammarSearchEl.value; renderGrammar();
    var el = $("#grammar-search");
    if (el && document.activeElement !== el) el.focus();
  });
  $("#dict-search").addEventListener("input", function () {
    dictFilter.lockedStation = 0; dictFilter.shown = 40; renderDictionary();
  });
  $("#dict-fav-only").addEventListener("change", function () {
    dictFilter.lockedStation = 0; dictFilter.shown = 40; renderDictionary();
  });
  $("#account-save").addEventListener("click", function () {
    if (isOwnerMode()) return;
    if (Core.isAdminEmail(CONFIG, $("#account-email").value)) {
      var adminErr = $("#account-error");
      adminErr.textContent = "حساب مالك كنوز بيسجل بحساب Google نفسه وبيدخل وضع المالك، مش كطالب.";
      adminErr.hidden = false;
      return;
    }
    var old = state.profile || {};
    var v = Core.validateRegistration({
      fullName: $("#account-name").value,
      email: $("#account-email").value,
      // المرحلة مقفولة من التسجيل: قيمة الملف الحالي هي اللي تتحفظ،
      // مهما كانت قيمة الاختيار المعطّل في الواجهة.
      grade: old.grade || $("#account-grade").value,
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
    dictFilter.group = "all"; dictFilter.station = "all"; dictFilter.shown = 60;
    grammarFilter.part = "all";
    saveState();
    renderStudentCards();
    syncProfileToCloud();
    $("#account-save-note").hidden = false;
    toast("اتحفظت بياناتك. مرحلتك المقفولة: " + gradeLabel(state.grade) + ".");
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
    showRegisterGate(old ? { email: old.email, fullName: old.fullName, grade: old.grade, lockGrade: true } : {});
    toast("سجّل بحساب Google، وتقدمك ومفضلتك هيفضلوا زي ما هما.");
  });

  // ---- v0.3: ربط السايدبار والثيم والتسجيل ----
  var ownerPreviewBtn = $("#owner-preview-dashboard");
  if (ownerPreviewBtn) ownerPreviewBtn.addEventListener("click", function () {
    nav("owner");
  });
  $("#menu-btn").addEventListener("click", openSidebar);
  initSidebarDrag();
  var topAccount = $("#top-account");
  if (topAccount) topAccount.addEventListener("click", function () {
    nav(isOwnerMode() ? "owner" : "account");
  });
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
      var el = $("#audio-sources");
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  });
  $all(".theme-btn").forEach(function (b) {
    b.addEventListener("click", function () { setTheme(b.getAttribute("data-theme")); });
  });
  $("#register-google").addEventListener("click", startGoogleSignIn);
  $("#register-name").addEventListener("input", updateNameHint);
  // v1.8: لو الكيبورد صغّر الشاشة، الحقل اللي بتكتب فيه يفضل باين
  // بتمرير ناعم (من غير شريط جانبي) بدل ما يتغطى.
  ["#register-name", "#register-email", "#register-governorate",
   "#register-city"].forEach(function (sel) {
    var field = $(sel);
    if (!field) return;
    field.addEventListener("focus", function () {
      var gate = $("#register-gate");
      if (!gate || gate.scrollHeight <= gate.clientHeight) return;
      setTimeout(function () {
        try { field.scrollIntoView({ block: "center", behavior: "smooth" }); }
        catch (e) { /* تجاهل */ }
      }, 250);
    });
  });
  var registerBack = $("#register-back");
  if (registerBack) registerBack.addEventListener("click", function () {
    registerError("");
    setRegisterStep(1);
  });
  // جرس إشعارات الطالب + مشاركة التطبيق + بحث الرئيسية
  var homeBell = $("#top-notif-bell");
  if (homeBell) homeBell.addEventListener("click", function () {
    if (isOwnerMode()) {
      ownerUi.tab = "notifications";
      nav("owner");
      return;
    }
    // إذن إشعارات الجهاز يطلب عند أول دوسة جرس، مش عند الفتح.
    try {
      if (isAndroidApp() &&
          typeof window.KonozAndroid.requestNotificationPermission === "function") {
        window.KonozAndroid.requestNotificationPermission();
      } else if ("Notification" in window &&
                 Notification.permission === "default") {
        Notification.requestPermission();
      }
    } catch (e) { /* الجرس شغال من غير إذن نظام */ }
    openNotifPanel();
  });
  var homeShare = $("#top-share");
  if (homeShare) homeShare.addEventListener("click", shareApp);
  $("#notif-close").addEventListener("click", closeNotifPanel);
  $("#notif-backdrop").addEventListener("click", closeNotifPanel);
  $("#notif-read-all").addEventListener("click", function () {
    studentNotifications().forEach(function (n) {
      if (state.notifReadIds.indexOf(n.id) === -1) {
        state.notifReadIds.push(n.id);
      }
    });
    state.notifReadIds = Core.sanitizeNotifReadIds(state.notifReadIds);
    saveState();
    renderNotifPanel();
    renderHomeStations();
  });
  var homeSearchInput = $("#home-search");
  if (homeSearchInput) {
    homeSearchInput.addEventListener("input", renderHomeSearch);
    homeSearchInput.addEventListener("focus", renderHomeSearch);
  }
  var homeSearchClear = $("#home-search-clear");
  if (homeSearchClear) homeSearchClear.addEventListener("click", function () {
    $("#home-search").value = "";
    renderHomeSearch();
    $("#home-search").focus();
  });
  $("#register-submit").addEventListener("click", submitRegistration);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sidebarOpen) closeSidebar();
    if (e.key === "Escape" && !$("#modal-backdrop").hidden) closeConfirm(false);
  });
  $("#reset-progress").addEventListener("click", function () {
    $("#modal-title").textContent = "تصفير التقدم؟";
    $("#modal-text").textContent =
      "هيتمسح تقدمك المحلي: الكلمات المفضلة، والدروس المكتملة، ونتائج التدريب والامتحانات، وحالة الواجبات، وسلسلة المذاكرة، وتقدم الفلاش كاردز، وبنك أخطائي. ملف الطالب ومرحلتك هيفضلوا زي ما هما. الإجراء ده مش بيتراجع.";
    var btn = $("#modal-confirm");
    btn.textContent = "أيوه، صفّر التقدم";
    btn.className = "btn-danger";
    $("#modal-cancel").textContent = "إلغاء";
    $("#modal-backdrop").hidden = false;
  });
  $("#modal-cancel").addEventListener("click", function () {
    closeConfirm(false);
  });
  $("#modal-backdrop").addEventListener("click", function (e) {
    if (e.target === this) closeConfirm(false);
  });
  $("#modal-confirm").addEventListener("click", function () {
    if (confirmResolve) { closeConfirm(true); return; }
    state = Core.resetProgress(state);
    saveState();
    $("#modal-backdrop").hidden = true;
    renderAccount();
    toast("اتصفّر تقدمك. بداية جديدة موفقة!");
  });

  // ---- التحديث داخل التطبيق (أندرويد عبر الجسر، آيفون PWA عبر Service Worker) ----
  var CURRENT_VERSION_CODE = 24;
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

  // ---- v2.3: مستمعات حماية الامتحان والاتصال ----
  // الخروج: إخفاء الصفحة/تبديل تطبيق/قفل شاشة/فقدان تركيز/إيقاف
  // أندرويد. الرجوع قبل 5 ثواني تنبيه وعدّاد، وبعدها تسليم قسري
  // بيتقاس بوقت الحائط حتى لو JS اتجمد في الخلفية (آيفون PWA:
  // المتصفح قد يجمد الصفحة، فالتسليم يتنفذ لحظة الرجوع قبل ما
  // الطالب يجاوب أي سؤال تاني).
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) examAway("hidden");
    else examReturned();
  });
  window.addEventListener("blur", function () { examAway("blur"); });
  window.addEventListener("focus", function () { examReturned(); });
  window.addEventListener("pagehide", function () { examAway("pagehide"); });
  window.addEventListener("pageshow", function () { examReturned(); });
  document.addEventListener("freeze", function () { examAway("freeze"); });
  document.addEventListener("resume", function () { examReturned(); });
  window.onKonozAppPause = function () { examAway("android-pause"); };
  window.onKonozAppResume = function () {
    examReturned();
    // رجوع للتطبيق: فك مشفر جه وقته + ابعت المعلّق لو فيه نت.
    unsealDueExams();
    if (!isOwnerMode() && state.profile && pendingSyncCount()) {
      syncProfileToCloud();
    }
  };
  window.addEventListener("online", function () {
    // النت رجع: ابعت النتائج المعلّقة ونزّل الامتحانات للكاش.
    if (!isOwnerMode() && state.profile) {
      if (pendingSyncCount()) toast("النت رجع — بنبعت نتيجتك المحفوظة للمستر…");
      syncProfileToCloud();
      fetchAnnouncements(true);
    }
    if (currentView === "exams") renderExams();
  });
  window.addEventListener("offline", function () {
    if (stationExamRun && !stationExamRun.submitted) {
      toast("النت قطع — كمّل امتحانك عادي، نتيجتك هتتحفظ على الجهاز وتتبعت لما النت يرجع.");
    }
    if (currentView === "exams") renderExams();
  });
  // فحص دوري خفيف: امتحان مخفي جه وقت ظهوره والتطبيق مفتوح يظهر
  // لوحده حتى من غير نت (فك محلي من الكاش المشفر).
  setInterval(function () {
    unsealDueExams();
  }, 30000);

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
  if (!isOwnerMode() && state.profile && state.profile.blocked) showBlockedOverlay();
  if (!isOwnerMode() && state.profile) {
    // آخر دخول يتحدّث مع كل فتح (لملف الطالب والداشبورد).
    state.profile.lastLoginAt = Date.now();
    saveState();
    syncProfileToCloud();
  }
  try { route(); } catch (e) { show("home"); }
  // v2.3 عند الفتح: فك امتحان مخفي جه وقته من الكاش المشفر (حتى
  // أوفلاين)، واسترجع/سلّم مسودة امتحان اتقفل التطبيق أثناءه.
  try { unsealDueExams(); } catch (e) { /* تجاهل */ }
  try { restoreExamDraft(); } catch (e) { /* المسودة ما تعطلش الفتح */ }
  if (isOwnerMode()) {
    state.owner.lastLoginAt = Date.now();
    saveState();
    fetchWordEdits(true);
    // فحص إشعارات إكمال المراحل عند الفتح وكل 5 دقائق والتطبيق
    // مفتوح (من غير دفع فوري وهو مقفول).
    setTimeout(function () { try { loadOwnerData(); } catch (e) {} }, 700);
    setInterval(function () {
      if (isOwnerMode()) { try { loadOwnerData(); } catch (e) {} }
    }, 5 * 60 * 1000);
    try {
      if (isAndroidApp() &&
          typeof window.KonozAndroid.getPendingOwnerTarget === "function") {
        var pending = JSON.parse(
          window.KonozAndroid.getPendingOwnerTarget() || "{}");
        if (pending && pending.station) {
          setTimeout(function () {
            openOwnerExamResults(+pending.station || 0,
                                 String(pending.grade || ""));
          }, 900);
        }
      }
    } catch (e) { /* تجاهل */ }
  }
  if (!isOwnerMode() && state.profile) {
    // جدولة التذكير تفضل متزامنة مع اختيار الطالب، وتنبيه داخل التطبيق
    // لو معاد المذاكرة عدى ولسه ما ذاكرش (بديل الآيفون الصادق).
    try {
      if (isAndroidApp() && typeof window.KonozAndroid.setDailyReminder === "function") {
        window.KonozAndroid.setDailyReminder(state.reminder.enabled,
          state.reminder.hour, state.reminder.minute, false);
      }
    } catch (e) { /* التذكير لا يعطل الفتح */ }
    try { checkReminderOnOpen(); } catch (e) { /* تجاهل */ }
    // إعلانات المستر عند الفتح وكل 5 دقائق والتطبيق مفتوح، وإشعار
    // أندرويد محلي لو فيه جديد (مفيش دفع فوري وهو مقفول).
    try { fetchAnnouncements(true); } catch (e) { /* تجاهل */ }
    setInterval(function () {
      if (!isOwnerMode() && state.profile) {
        try { fetchAnnouncements(true); } catch (e) { /* تجاهل */ }
        // إعادة محاولة إرسال النتائج المعلّقة كل 5 دقائق.
        try {
          if (pendingSyncCount()) syncProfileToCloud();
        } catch (e) { /* تجاهل */ }
      }
    }, 5 * 60 * 1000);
    try {
      if (isAndroidApp() &&
          typeof window.KonozAndroid.getPendingStudentTarget === "function") {
        var sp = JSON.parse(
          window.KonozAndroid.getPendingStudentTarget() || "{}");
        if (sp && sp.kind === "exam" && sp.station) {
          setTimeout(function () { openTeacherExam(+sp.station); }, 900);
        } else if (sp && sp.kind === "homework") {
          setTimeout(function () { nav("homework"); }, 900);
        }
      }
    } catch (e) { /* تجاهل */ }
    // طالب قديم اسمه مش عربي ثلاثي: استكمال مرة واحدة عند الفتح.
    if (!state.profile.blocked) {
      try { showLegacyNameGate(); } catch (e) { hideRegisterGate(); }
    }
  }
  if (!state.profile && !isOwnerMode()) {
    // بوابة أول فتح (أو ترقية من نسخة قديمة): الاسم والمرحلة القدام
    // يتمليوا جاهزين، والتقدم والمفضلة والأخطاء زي ما هما.
    try { showRegisterGate({}); } catch (e) { hideRegisterGate(); }
    // لو رجعنا من تحويل تسجيل Google على الويب، كمّل من هناك.
    try { checkWebGoogleRedirect(); } catch (e) { /* تجاهل */ }
  }
})();
