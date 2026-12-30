// KONOZ dashboard — لوحة تحكم المدير (مستر خالد الباز / كريم).
// دخول Google، ولا يدخل إلا إيميلات المدير في config.js (adminEmails)،
// وقواعد Firestore هي الحماية الفعلية: غير المدير لا يقرأ أي طالب.
(function () {
  "use strict";

  // ---------- دوال نقية (تتختبر في Node) ----------
  var STAGES = [
    { id: "p1", label: "أولى إعدادي" }, { id: "p2", label: "تانية إعدادي" },
    { id: "p3", label: "تالتة إعدادي" }, { id: "g1", label: "أولى ثانوي" },
    { id: "g2", label: "تانية ثانوي" }, { id: "g3", label: "تالتة ثانوي" }
  ];
  var GOVERNORATES = ["القاهرة", "الجيزة", "الإسكندرية", "الدقهلية",
    "البحر الأحمر", "البحيرة", "الفيوم", "الغربية", "الإسماعيلية",
    "المنوفية", "المنيا", "القليوبية", "الوادي الجديد", "السويس",
    "أسوان", "أسيوط", "بني سويف", "بورسعيد", "دمياط", "الشرقية",
    "جنوب سيناء", "كفر الشيخ", "مطروح", "الأقصر", "قنا",
    "شمال سيناء", "سوهاج"];

  function stageLabel(id) {
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return STAGES[i].label;
    return id || "";
  }
  function normalizeCode(code) {
    var v = String(code || "").trim().toUpperCase().replace(/\s+/g, "");
    if (/^[A-Z0-9]{6}$/.test(v)) v = "KZ-" + v;
    return /^KZ-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(v) ? v : "";
  }
  function adminEmails(config) {
    var list = (config && Array.isArray(config.adminEmails)) ? config.adminEmails : [];
    if (config && typeof config.adminEmail === "string" && config.adminEmail) {
      list = list.concat([config.adminEmail]);
    }
    return list.map(function (e) { return String(e || "").trim().toLowerCase(); })
               .filter(Boolean);
  }
  function isAdminEmail(config, email) {
    return adminEmails(config).indexOf(String(email || "").trim().toLowerCase()) !== -1;
  }
  // فك قيم Firestore REST لأي نوع.
  function parseValue(v) {
    if (!v || typeof v !== "object") return null;
    if ("stringValue" in v) return v.stringValue;
    if ("integerValue" in v) return parseInt(v.integerValue, 10) || 0;
    if ("doubleValue" in v) return +v.doubleValue || 0;
    if ("booleanValue" in v) return v.booleanValue === true;
    if ("timestampValue" in v) return Date.parse(v.timestampValue) || 0;
    if ("nullValue" in v) return null;
    if ("mapValue" in v) {
      var out = {}, fields = (v.mapValue && v.mapValue.fields) || {};
      Object.keys(fields).forEach(function (k) { out[k] = parseValue(fields[k]); });
      return out;
    }
    if ("arrayValue" in v) {
      return ((v.arrayValue && v.arrayValue.values) || []).map(parseValue);
    }
    return null;
  }
  function parseStudentDoc(doc) {
    if (!doc || !doc.fields) return null;
    var uid = String(doc.name || "").split("/").pop() || "";
    var s = { uid: uid };
    Object.keys(doc.fields).forEach(function (k) { s[k] = parseValue(doc.fields[k]); });
    if (!s.uid) s.uid = uid;
    s.studentCode = normalizeCode(s.studentCode);
    s.blocked = s.blocked === true;
    s.gradeLabel = s.gradeLabel || stageLabel(s.grade);
    return s;
  }
  function normalizeAr(s) {
    return String(s || "").replace(/[ً-ٰٟ]/g, "")
      .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .trim().toLowerCase();
  }
  function filterStudents(students, opts) {
    opts = opts || {};
    var q = normalizeAr(opts.query || "");
    var codeQ = normalizeCode(opts.query || "");
    return (students || []).filter(function (s) {
      if (opts.grade && opts.grade !== "all" && s.grade !== opts.grade) return false;
      if (opts.governorate && opts.governorate !== "all" &&
          (s.governorate || "") !== opts.governorate) return false;
      if (opts.status === "blocked" && !s.blocked) return false;
      if (opts.status === "active" && s.blocked) return false;
      if (!q) return true;
      if (codeQ && s.studentCode === codeQ) return true;
      return normalizeAr(s.fullName).indexOf(q) !== -1 ||
             normalizeAr(s.email).indexOf(q) !== -1 ||
             normalizeAr(s.studentCode).indexOf(q) !== -1 ||
             normalizeAr(s.city).indexOf(q) !== -1;
    });
  }
  function computeStats(students, now) {
    var list = students || [];
    var base = now ? new Date(now) : new Date();
    var startToday = new Date(base.getFullYear(), base.getMonth(), base.getDate()).getTime();
    var weekAgo = base.getTime() - 7 * 86400000;
    var byGrade = {}, byGov = {}, blocked = 0, newToday = 0, newWeek = 0;
    var bestSum = 0, bestCount = 0, lastSum = 0, lastCount = 0, attempts = 0;
    var stationAttempts = 0, stationDone = 0, byStation = {};
    list.forEach(function (s) {
      byGrade[s.grade || "?"] = (byGrade[s.grade || "?"] || 0) + 1;
      var gov = s.governorate || "غير محددة";
      byGov[gov] = (byGov[gov] || 0) + 1;
      if (s.blocked) blocked++;
      if (s.registeredAt >= startToday) newToday++;
      if (s.registeredAt >= weekAgo) newWeek++;
      stationAttempts += s.stationAttemptsCount || 0;
      stationDone += s.stationDoneCount || 0;
      var cur = s.stationCurrent || 1;
      byStation[cur] = (byStation[cur] || 0) + 1;
      if (s.examAttempts > 0) {
        attempts += s.examAttempts;
        bestSum += s.bestExamPercent || 0; bestCount++;
        lastSum += s.lastExamPercent || 0; lastCount++;
      }
    });
    return { total: list.length, blocked: blocked, active: list.length - blocked,
             newToday: newToday, newWeek: newWeek, byGrade: byGrade, byGov: byGov,
             examAttempts: attempts,
             avgBestPercent: bestCount ? Math.round(bestSum / bestCount) : 0,
             avgLastPercent: lastCount ? Math.round(lastSum / lastCount) : 0,
             stationAttempts: stationAttempts, stationDone: stationDone,
             byStation: byStation };
  }
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function studentsToCsv(students) {
    var head = ["كود الطالب", "الاسم ثلاثيًا", "البريد", "المرحلة",
      "المحافظة", "المدينة/المركز", "تاريخ التسجيل", "آخر دخول", "الحالة",
      "أفضل درجة ٪", "آخر درجة ٪", "محاولات الامتحان", "واجبات اتسلّمت",
      "إتقان الكلمات ٪", "سلسلة المذاكرة (يوم)",
      "المحطة الحالية", "محطات خلصت", "محاولات محطات", "آخر درجة محطة ٪"];
    function date(ms) { return ms ? new Date(ms).toISOString().slice(0, 10) : ""; }
    var lines = [head.map(csvCell).join(",")];
    (students || []).forEach(function (s) {
      lines.push([s.studentCode || "", s.fullName || "", s.email || "",
        s.gradeLabel || stageLabel(s.grade), s.governorate || "", s.city || "",
        date(s.registeredAt), date(s.lastLoginAt),
        s.blocked ? "محظور" : "نشط",
        s.bestExamPercent || 0, s.lastExamPercent || 0, s.examAttempts || 0,
        (s.homeworkSubmitted || 0) + "/" + (s.homeworkTotal || 0),
        s.masteryPercent || 0, s.streakDays || 0,
        s.stationCurrent || 1, s.stationDoneCount || 0,
        s.stationAttemptsCount || 0, s.stationLastPercent || 0]
        .map(csvCell).join(","));
    });
    return "﻿" + lines.join("\r\n");
  }

  // ---- v0.5: امتحانات محطات المستر ----
  // صيغة الأسئلة اليدوية: سؤال، اختيارات (الصح قبلها *)، شرح اختياري،
  // وفاصل --- بين الأسئلة.
  function parseManualQuestions(text) {
    var blocks = String(text || "").split(/^\s*---\s*$/m);
    var out = [], errors = [];
    blocks.forEach(function (block, bi) {
      var lines = block.split(/\r?\n/).map(function (l) { return l.trim(); })
        .filter(Boolean);
      if (!lines.length) return;
      var q = lines[0], options = [], answer = -1, why = "";
      lines.slice(1).forEach(function (line) {
        if (/^(شرح|why)\s*[:：]/.test(line)) {
          why = line.replace(/^(شرح|why)\s*[:：]\s*/, "");
          return;
        }
        var correct = /\*\s*$/.test(line) || /^\*\s*/.test(line);
        var opt = line.replace(/^\*\s*/, "").replace(/\s*\*$/, "").trim();
        if (!opt) return;
        if (correct) answer = options.length;
        options.push(opt);
      });
      if (options.length < 2) {
        errors.push("سؤال " + (bi + 1) + ": محتاج اختيارين على الأقل.");
        return;
      }
      if (answer < 0) {
        errors.push("سؤال " + (bi + 1) + ": حط نجمة * قبل الإجابة الصحيحة.");
        return;
      }
      out.push({ q: q, options: options.slice(0, 6), answer: answer, why: why });
    });
    return { questions: out, errors: errors };
  }
  function manualQuestionsToText(questions) {
    return (questions || []).map(function (q) {
      var lines = [q.q];
      (q.options || []).forEach(function (o, i) {
        lines.push(o + (i === q.answer ? " *" : ""));
      });
      if (q.why) lines.push("شرح: " + q.why);
      return lines.join("\n");
    }).join("\n---\n");
  }
  function fsValue(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return { integerValue: String(Math.floor(v)) };
    if (Array.isArray(v)) {
      return { arrayValue: { values: v.map(fsValue) } };
    }
    if (typeof v === "object") {
      var fields = {};
      Object.keys(v).forEach(function (k) { fields[k] = fsValue(v[k]); });
      return { mapValue: { fields: fields } };
    }
    return { stringValue: String(v) };
  }
  // مستند امتحان محطة في Firestore stationExams/station-{n}.
  function teacherExamFields(exam, adminEmail) {
    var fields = {
      station: fsValue(exam.station), title: fsValue(exam.title),
      mode: fsValue(exam.mode), questionCount: fsValue(exam.questionCount),
      durationMin: fsValue(exam.durationMin),
      passPercent: fsValue(exam.passPercent),
      published: fsValue(exam.published === true),
      wordKeys: fsValue(exam.wordKeys || []),
      questions: fsValue((exam.questions || []).map(function (q) {
        return { q: q.q, options: q.options, answer: q.answer,
                 why: q.why || "", word: q.word || "" };
      })),
      updatedBy: fsValue(adminEmail || ""),
      updatedAt: { timestampValue: new Date().toISOString() }
    };
    return fields;
  }
  function parseTeacherExamDoc(doc) {
    if (!doc || !doc.fields) return null;
    var s = { id: String(doc.name || "").split("/").pop() || "" };
    Object.keys(doc.fields).forEach(function (k) {
      s[k] = parseValue(doc.fields[k]);
    });
    return s.station ? s : null;
  }

  var Pure = { STAGES: STAGES, GOVERNORATES: GOVERNORATES,
    stageLabel: stageLabel, normalizeCode: normalizeCode,
    adminEmails: adminEmails, isAdminEmail: isAdminEmail,
    parseValue: parseValue, parseStudentDoc: parseStudentDoc,
    filterStudents: filterStudents, computeStats: computeStats,
    studentsToCsv: studentsToCsv,
    parseManualQuestions: parseManualQuestions,
    manualQuestionsToText: manualQuestionsToText,
    fsValue: fsValue, teacherExamFields: teacherExamFields,
    parseTeacherExamDoc: parseTeacherExamDoc };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Pure;
    return;
  }

  // ---------- واجهة الداشبورد ----------
  var CONFIG = (typeof KONOZ_CONFIG !== "undefined") ? KONOZ_CONFIG : {};
  var students = [];
  var selectedUid = "";
  var authUser = null, idToken = "";

  function $(sel) { return document.querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtDate(ms) {
    if (!ms) return "—";
    try {
      return new Date(ms).toLocaleString("ar-EG",
        { day: "numeric", month: "long", year: "numeric",
          hour: "numeric", minute: "2-digit" });
    } catch (e) { return new Date(ms).toDateString(); }
  }
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.hidden = true; }, 3800);
  }
  function reducedMotion() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
    catch (e) { return false; }
  }
  function stagger(container) {
    if (!container || reducedMotion()) return;
    var kids = container.children;
    for (var i = 0; i < kids.length && i < 14; i++) {
      kids[i].classList.add("anim-in");
      kids[i].style.animationDelay = (i * 40) + "ms";
    }
  }
  function animateBars(container) {
    if (!container) return;
    Array.prototype.forEach.call(
      container.querySelectorAll(".bar-fill[data-w]"), function (b) {
        var w = b.getAttribute("data-w");
        if (reducedMotion()) { b.style.width = w + "%"; return; }
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { b.style.width = w + "%"; });
        });
      });
  }

  // الثيم
  function applyTheme() {
    var pref = "system";
    try { pref = localStorage.getItem("konoz_dashboard_theme") || "system"; } catch (e) {}
    var dark = pref === "dark" ||
      (pref === "system" && window.matchMedia &&
       window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    document.querySelectorAll("[data-theme-btn]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme-btn") === pref);
    });
  }
  document.querySelectorAll("[data-theme-btn]").forEach(function (b) {
    b.addEventListener("click", function () {
      try { localStorage.setItem("konoz_dashboard_theme",
        b.getAttribute("data-theme-btn")); } catch (e) {}
      applyTheme();
    });
  });
  applyTheme();

  // Firestore REST
  function fsBase() {
    return "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(CONFIG.firebase.projectId) +
      "/databases/(default)/documents";
  }
  function fsFetch(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ "Authorization": "Bearer " + idToken },
                                 opts.headers || {});
    return fetch(fsBase() + path, opts);
  }
  function loadStudents() {
    $("#students-status").textContent = "جاري تحميل الطلاب…";
    var all = [];
    function page(token) {
      var url = "/students?pageSize=300" +
        (token ? "&pageToken=" + encodeURIComponent(token) : "");
      return fsFetch(url).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      }).then(function (data) {
        (data.documents || []).forEach(function (doc) {
          var s = parseStudentDoc(doc);
          if (s) all.push(s);
        });
        if (data.nextPageToken) return page(data.nextPageToken);
        return all;
      });
    }
    return page("").then(function (list) {
      students = list.sort(function (a, b) {
        return (b.registeredAt || 0) - (a.registeredAt || 0);
      });
      $("#students-status").textContent =
        "اتحمّل " + students.length + " طالب من المنصة.";
      renderAll();
    }).catch(function () {
      $("#students-status").textContent =
        "معرفناش نحمّل الطلاب. اتأكد إن قواعد Firestore الجديدة اتنشرت وإن إيميلك في قائمة المديرين، وجرّب تاني.";
      toast("فشل تحميل الطلاب من المنصة.");
    });
  }
  function patchStudent(uid, fields) {
    var mask = Object.keys(fields).map(function (k) {
      return "updateMask.fieldPaths=" + encodeURIComponent(k);
    }).join("&");
    return fsFetch("/students/" + encodeURIComponent(uid) + "?" + mask, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: fields })
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }
  function strField(v) { return { stringValue: String(v || "") }; }

  // العرض
  function currentFilters() {
    return { query: $("#search").value, grade: $("#filter-grade").value,
             governorate: $("#filter-gov").value, status: $("#filter-status").value };
  }
  function distributionHtml(title, map, labelFn) {
    var entries = Object.keys(map).map(function (k) { return [k, map[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; });
    var max = entries.length ? entries[0][1] : 1;
    return '<div class="card"><h3>' + esc(title) + "</h3>" +
      (entries.length ? entries.map(function (e) {
        return '<div class="dist-row"><span>' + esc(labelFn(e[0])) +
          '</span><div class="bar-track"><div class="bar-fill" data-w="' +
          Math.round(e[1] / max * 100) + '"></div></div><strong>' + e[1] +
          "</strong></div>";
      }).join("") : "<p>مفيش بيانات لسه.</p>") + "</div>";
  }
  function renderStats() {
    var st = computeStats(students, Date.now());
    var cards = [
      ["إجمالي الطلاب", st.total], ["جدد النهاردة", st.newToday],
      ["جدد آخر أسبوع", st.newWeek], ["نشطين", st.active],
      ["محظورين", st.blocked], ["محاولات امتحان", st.examAttempts],
      ["متوسط أفضل درجة", st.avgBestPercent + "٪"],
      ["متوسط آخر درجة", st.avgLastPercent + "٪"],
      ["محاولات محطات", st.stationAttempts],
      ["محطات خلّصها الطلاب", st.stationDone]
    ];
    $("#stats").innerHTML = cards.map(function (c) {
      return '<div class="stat-card"><div class="stat-num">' + esc(c[1]) +
        '</div><div class="stat-label">' + esc(c[0]) + "</div></div>";
    }).join("");
    stagger($("#stats"));
    $("#distributions").innerHTML =
      distributionHtml("توزيع المراحل", st.byGrade, stageLabel) +
      distributionHtml("توزيع المحافظات", st.byGov, function (g) { return g; }) +
      distributionHtml("الطلاب على أي محطة دلوقتي", st.byStation,
                       function (n) { return "المحطة " + n; });
    animateBars($("#distributions"));
  }
  function renderTable() {
    var list = filterStudents(students, currentFilters());
    $("#result-count").textContent = "الظاهر: " + list.length +
      " من " + students.length + " طالب";
    var body = $("#students-body");
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="9" class="empty">مفيش طلاب مطابقين للبحث والفلاتر.</td></tr>';
      return;
    }
    body.innerHTML = list.map(function (s) {
      return '<tr data-uid="' + esc(s.uid) + '" class="' +
        (s.uid === selectedUid ? "selected" : "") + '">' +
        '<td><div class="student-cell">' +
        (s.photo ? '<img src="' + esc(s.photo) + '" alt="">'
                 : '<span class="avatar">' + esc((s.fullName || "ط").charAt(0)) + "</span>") +
        "<div><strong>" + esc(s.fullName || "—") + "</strong>" +
        '<div class="muted ltr">' + esc(s.email || "") + "</div></div></div></td>" +
        '<td><span class="code-chip" dir="ltr">' + esc(s.studentCode || "—") + "</span></td>" +
        "<td>" + esc(s.gradeLabel || stageLabel(s.grade)) + "</td>" +
        "<td>" + esc([s.governorate, s.city].filter(Boolean).join(" · ") || "—") + "</td>" +
        "<td>الحالية: <strong>" + (s.stationCurrent || 1) + "</strong> · خلّص " +
        (s.stationDoneCount || 0) +
        (s.stationAttemptsCount
          ? " · آخر " + (s.stationLastPercent || 0) + "٪ (" +
            s.stationAttemptsCount + " محاولة)"
          : " · لسه ما امتحنش محطات") + "</td>" +
        "<td>" + (s.examAttempts
          ? "<strong>" + (s.bestExamPercent || 0) + "٪</strong> أفضل · آخر " +
            (s.lastExamPercent || 0) + "٪ (" + s.examAttempts + " محاولة)"
          : "لسه ما امتحنش") + "</td>" +
        "<td>" + (s.homeworkSubmitted || 0) + "/" + (s.homeworkTotal || 0) + "</td>" +
        "<td>" + esc(fmtDate(s.lastLoginAt)) + "</td>" +
        "<td>" + (s.blocked
          ? '<span class="tag tag-blocked">محظور</span>'
          : '<span class="tag tag-active">نشط</span>') + "</td></tr>";
    }).join("");
    body.querySelectorAll("tr[data-uid]").forEach(function (row) {
      row.addEventListener("click", function () {
        selectStudent(row.getAttribute("data-uid"));
      });
    });
    stagger(body);
  }
  function homeworkLabel(id) {
    var parts = String(id).split("-");
    var kind = parts[parts.length - 1];
    return (kind === "lesson" ? "واجب الدرس" : kind === "words" ? "واجب الكلمات" : id) +
      " (" + stageLabel(parts[1] || "") + ")";
  }
  function selectStudent(uid) {
    selectedUid = uid;
    renderTable();
    var s = null;
    students.forEach(function (x) { if (x.uid === uid) s = x; });
    var panel = $("#student-detail");
    if (!s) { panel.innerHTML = ""; return; }
    var results = Array.isArray(s.examResults) ? s.examResults.slice().reverse() : [];
    var hw = (s.homeworkStatus && typeof s.homeworkStatus === "object")
      ? s.homeworkStatus : {};
    panel.innerHTML =
      '<div class="card detail-card anim-in">' +
      '<div class="detail-head">' +
      (s.photo ? '<img class="detail-photo" src="' + esc(s.photo) + '" alt="">'
               : '<span class="avatar big">' + esc((s.fullName || "ط").charAt(0)) + "</span>") +
      "<div><h2>" + esc(s.fullName || "—") + "</h2>" +
      '<div class="muted ltr">' + esc(s.email || "") + "</div>" +
      '<span class="code-chip" dir="ltr">' + esc(s.studentCode || "لسه ما صدرش كود") + "</span> " +
      (s.blocked ? '<span class="tag tag-blocked">محظور</span>'
                 : '<span class="tag tag-active">نشط</span>') +
      "</div></div>" +
      '<div class="detail-grid">' +
      detailItem("المرحلة", s.gradeLabel || stageLabel(s.grade)) +
      detailItem("المحافظة", s.governorate || "غير محددة") +
      detailItem("المدينة / المركز", s.city || "غير محددة") +
      detailItem("تاريخ التسجيل", fmtDate(s.registeredAt)) +
      detailItem("آخر دخول", fmtDate(s.lastLoginAt)) +
      detailItem("مزود التسجيل", s.provider === "google" ? "Google" : s.provider || "—") +
      detailItem("إتقان الكلمات", (s.masteryPercent || 0) + "٪ (" +
        (s.wordsKnown || 0) + " من " + (s.wordsTotal || 0) + ")") +
      detailItem("دروس مكتملة", (s.lessonsDone || 0) + " من " + (s.lessonsTotal || 0)) +
      detailItem("سلسلة المذاكرة", (s.streakDays || 0) + " يوم") +
      detailItem("هدف اليوم", (s.todayActivity || 0) + " من " + (s.dailyGoal || 0) + " نشاط") +
      detailItem("في بنك أخطائي", s.mistakesCount || 0) +
      detailItem("كلمات مفضلة", s.favoritesCount || 0) +
      "</div>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' +
      (s.masteryPercent || 0) + '"></div></div>' +

      "<h3>درجات الامتحانات</h3>" +
      (s.examAttempts
        ? "<p>محاولات: <strong>" + s.examAttempts + "</strong> · أفضل: <strong>" +
          (s.bestExamPercent || 0) + "٪</strong> · آخر: <strong>" +
          (s.lastExamScore || 0) + " من " + (s.lastExamTotal || 0) + " (" +
          (s.lastExamPercent || 0) + "٪)</strong> · " + esc(fmtDate(s.lastExamAt)) + "</p>"
        : "<p>لسه ما دخلش امتحانات.</p>") +
      (results.length
        ? '<div class="table-wrap"><table class="mini-table"><thead><tr>' +
          "<th>الامتحان</th><th>الدرجة</th><th>النسبة</th><th>التاريخ</th></tr></thead><tbody>" +
          results.map(function (r) {
            return "<tr><td>" + esc(r.title || r.examId) + "</td><td>" +
              (r.score || 0) + " من " + (r.total || 0) + "</td><td>" +
              (r.percent || 0) + "٪</td><td>" + esc(fmtDate(r.at)) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : "") +

      "<h3>محطات كنوز</h3>" +
      "<p>المحطة الحالية: <strong>" + (s.stationCurrent || 1) +
      "</strong> · خلّص: <strong>" + (s.stationDoneCount || 0) +
      " محطة</strong> · محاولات: <strong>" + (s.stationAttemptsCount || 0) +
      "</strong>" +
      (s.stationAttemptsCount
        ? " · آخر محاولة: " + (s.stationLastPercent || 0) + "٪ · " +
          esc(fmtDate(s.stationLastAt)) : "") +
      (s.stationAdminUnlock
        ? " · مفتوح له لحد المحطة " + s.stationAdminUnlock + " من المدير" : "") +
      (s.stationPassPercent
        ? " · حد نجاحه الخاص: " + s.stationPassPercent + "٪" : "") + "</p>" +
      stationDoneHtml(s) + stationAttemptsHtml(s) +
      '<div class="station-admin-grid">' +
      '<div><label class="field-label" for="station-unlock">فتح محطة للطالب لحد رقم</label>' +
      '<input id="station-unlock" type="number" min="0" max="100" value="' +
      (s.stationAdminUnlock || 0) + '"></div>' +
      '<div><label class="field-label" for="station-pass">حد نجاح خاص بالطالب ٪ (0 = الافتراضي 70)</label>' +
      '<input id="station-pass" type="number" min="0" max="100" value="' +
      (s.stationPassPercent || 0) + '"></div></div>' +
      '<div class="actions">' +
      '<button class="btn btn-gold" id="station-admin-save">حفظ تحكم المحطات</button>' +
      '<button class="btn btn-danger" id="station-reset">تصفير تقدم المحطات</button>' +
      "</div>" +

      "<h3>الواجبات</h3>" +
      "<p>اتسلّم: <strong>" + (s.homeworkSubmitted || 0) + " من " +
      (s.homeworkTotal || 0) + "</strong></p>" +
      (Object.keys(hw).length
        ? "<ul class='hw-list'>" + Object.keys(hw).map(function (id) {
            return "<li>" + esc(homeworkLabel(id)) + ": <strong>" +
              (hw[id] === "submitted" ? "اتسلّم ✓" : "جاري") + "</strong></li>";
          }).join("") + "</ul>"
        : "<p>مفيش حالة واجبات محفوظة لسه.</p>") +

      "<h3>تحكم المدير</h3>" +
      '<label class="field-label" for="edit-name">الاسم ثلاثيًا</label>' +
      '<input id="edit-name" type="text" value="' + esc(s.fullName || "") + '">' +
      '<label class="field-label" for="edit-grade">المرحلة (المالك/المستر بس يقدر يغيّرها)</label>' +
      '<select id="edit-grade">' + STAGES.map(function (g) {
        return '<option value="' + g.id + '"' +
          (s.grade === g.id ? " selected" : "") + ">" + g.label + "</option>";
      }).join("") + "</select>" +
      '<p class="muted-note">مرحلة الطالب مقفولة في تطبيقه من ساعة التسجيل؛ ' +
      "تغييرها من هنا هينعكس على تطبيقه عند الفتح/المزامنة.</p>" +
      '<label class="field-label" for="edit-gov">المحافظة</label>' +
      '<select id="edit-gov"><option value="">غير محددة</option>' +
      GOVERNORATES.map(function (g) {
        return '<option value="' + esc(g) + '"' +
          (s.governorate === g ? " selected" : "") + ">" + esc(g) + "</option>";
      }).join("") + "</select>" +
      '<label class="field-label" for="edit-city">المدينة / المركز</label>' +
      '<input id="edit-city" type="text" value="' + esc(s.city || "") + '">' +
      '<div class="actions">' +
      '<button class="btn btn-gold" id="edit-save">حفظ التعديلات</button>' +
      '<button class="btn" id="block-toggle">' +
      (s.blocked ? "فك الحظر" : "حظر الطالب") + "</button>" +
      '<button class="btn btn-danger" id="student-delete">حذف ملف الطالب</button>' +
      "</div></div>";
    animateBars(panel);
    panel.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth",
                           block: "start" });
    $("#station-admin-save").addEventListener("click", function () {
      saveStationAdmin(s);
    });
    $("#station-reset").addEventListener("click", function () {
      resetStationProgress(s);
    });
    $("#edit-save").addEventListener("click", function () { saveEdit(s); });
    $("#block-toggle").addEventListener("click", function () { toggleBlock(s); });
    $("#student-delete").addEventListener("click", function () { confirmDelete(s); });
  }
  function stationDoneHtml(s) {
    var done = Array.isArray(s.stationDone) ? s.stationDone : [];
    if (!done.length) return "<p>لسه ما خلّصش أي محطة بنجاح.</p>";
    return '<div class="table-wrap"><table class="mini-table"><thead><tr>' +
      "<th>المحطة</th><th>أفضل درجة</th><th>المحاولات</th><th>تاريخ النجاح</th>" +
      "</tr></thead><tbody>" + done.map(function (d) {
        return "<tr><td>المحطة " + (d.station || "") + "</td><td>" +
          (d.bestPercent || 0) + "٪</td><td>" + (d.attempts || 0) +
          "</td><td>" + esc(fmtDate(d.passedAt)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function stationAttemptsHtml(s) {
    var list = Array.isArray(s.stationAttempts)
      ? s.stationAttempts.slice().reverse() : [];
    if (!list.length) return "";
    return '<div class="table-wrap"><table class="mini-table"><thead><tr>' +
      "<th>المحطة</th><th>نوع الامتحان</th><th>الدرجة</th><th>النتيجة</th>" +
      "<th>أخطاء الكلمات</th><th>التاريخ</th></tr></thead><tbody>" +
      list.slice(0, 20).map(function (a) {
        return "<tr><td>المحطة " + (a.station || "") + "</td><td>" +
          (a.examType === "teacher" ? "امتحان المستر" : "امتحان ذكي") +
          " · محاولة " + (a.attemptNo || 1) + "</td><td>" +
          (a.score || 0) + " من " + (a.total || 0) + " (" +
          (a.percent || 0) + "٪)</td><td>" +
          (a.passed ? "ناجح ✓" : "راسب") + "</td><td>" +
          esc((a.wrongWords || []).join("، ") || "—") + "</td><td>" +
          esc(fmtDate(a.at)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function saveStationAdmin(s) {
    var unlock = Math.max(0, Math.min(100,
      Math.floor(+$("#station-unlock").value || 0)));
    var pass = Math.max(0, Math.min(100,
      Math.floor(+$("#station-pass").value || 0)));
    patchStudent(s.uid, {
      stationAdminUnlock: { integerValue: String(unlock) },
      stationPassPercent: { integerValue: String(pass) }
    }).then(function () {
      toast("اتحفظ تحكم محطات " + (s.fullName || "الطالب") +
            "، وهيتطبق أول ما يفتح التطبيق.");
      return loadStudents();
    }).then(function () { selectStudent(s.uid); })
      .catch(function () { toast("معرفناش نحفظ تحكم المحطات. جرّب تاني."); });
  }
  function resetStationProgress(s) {
    if (!window.confirm("تصفير تقدم محطات " + (s.fullName || "الطالب") +
        "؟ هيمسح محاولاته ودرجات محطاته ويرجع للمحطة الأولى أول ما يفتح التطبيق.")) {
      return;
    }
    patchStudent(s.uid, {
      stationResetAt: { timestampValue: new Date().toISOString() },
      stationAdminUnlock: { integerValue: "0" },
      stationCurrent: { integerValue: "1" },
      stationDoneCount: { integerValue: "0" },
      stationAttemptsCount: { integerValue: "0" },
      stationLastPercent: { integerValue: "0" },
      stationDone: { arrayValue: { values: [] } },
      stationAttempts: { arrayValue: { values: [] } }
    }).then(function () {
      toast("اتصفّر تقدم محطات " + (s.fullName || "الطالب") + ".");
      return loadStudents();
    }).then(function () { selectStudent(s.uid); })
      .catch(function () { toast("معرفناش نصفّر تقدم المحطات. جرّب تاني."); });
  }

  function detailItem(label, value) {
    return '<div class="detail-item"><span>' + esc(label) +
      "</span><strong>" + esc(value) + "</strong></div>";
  }
  function saveEdit(s) {
    var name = $("#edit-name").value.trim();
    if (name.split(/\s+/).filter(Boolean).length < 3) {
      toast("اكتب الاسم ثلاثيًا على الأقل.");
      return;
    }
    var grade = $("#edit-grade").value;
    patchStudent(s.uid, {
      fullName: strField(name), grade: strField(grade),
      gradeLabel: strField(stageLabel(grade)),
      governorate: strField($("#edit-gov").value),
      city: strField($("#edit-city").value.trim())
    }).then(function () {
      toast("اتحفظت تعديلات " + name + "." +
        (grade !== s.grade
          ? " مرحلته بقت " + stageLabel(grade) +
            " وهتنعكس على تطبيقه عند الفتح/المزامنة."
          : ""));
      return loadStudents();
    }).then(function () { selectStudent(s.uid); })
      .catch(function () { toast("معرفناش نحفظ التعديلات. جرّب تاني."); });
  }
  function toggleBlock(s) {
    var next = !s.blocked;
    patchStudent(s.uid, {
      blocked: { booleanValue: next },
      blockedAt: { timestampValue: new Date().toISOString() },
      blockedBy: strField(authUser ? authUser.email : "")
    }).then(function () {
      toast(next ? "اتحظر " + (s.fullName || "الطالب") +
                   "، والتطبيق هيعرض له رسالة الوقف."
                 : "اتفك حظر " + (s.fullName || "الطالب") + ".");
      return loadStudents();
    }).then(function () { selectStudent(s.uid); })
      .catch(function () { toast("معرفناش نغيّر حالة الحظر. جرّب تاني."); });
  }
  function confirmDelete(s) {
    var modal = $("#delete-modal");
    $("#delete-text").textContent =
      "هيتمسح ملف الطالب «" + (s.fullName || "") + "» (" +
      (s.studentCode || "من غير كود") + ") ودرجاته وواجباته من المنصة نهائيًا. " +
      "حساب Google نفسه مش هيتمسح. الإجراء ده مش بيتراجع.";
    modal.hidden = false;
    $("#delete-cancel").onclick = function () { modal.hidden = true; };
    $("#delete-confirm").onclick = function () {
      modal.hidden = true;
      fsFetch("/students/" + encodeURIComponent(s.uid), { method: "DELETE" })
        .then(function (r) {
          if (!r.ok) throw new Error("http " + r.status);
          if (s.studentCode) {
            return fsFetch("/codes/" + encodeURIComponent(s.studentCode),
                           { method: "DELETE" }).catch(function () {});
          }
        }).then(function () {
          toast("اتمسح ملف الطالب من المنصة.");
          selectedUid = "";
          $("#student-detail").innerHTML = "";
          return loadStudents();
        }).catch(function () { toast("معرفناش نمسح ملف الطالب. جرّب تاني."); });
    };
  }
  function renderAll() { renderStats(); renderTable(); }

  // بحث بالكود: لو مش في القائمة المحملة، هاته من codes/{code}
  function searchByCodeIfNeeded() {
    var code = normalizeCode($("#search").value);
    if (!code) return;
    var found = students.some(function (s) { return s.studentCode === code; });
    if (found) return;
    fsFetch("/codes/" + encodeURIComponent(code))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (doc) {
        if (!doc || !doc.fields || !doc.fields.uid) {
          toast("مفيش طالب بالكود " + code + ".");
          return null;
        }
        var uid = doc.fields.uid.stringValue;
        return fsFetch("/students/" + encodeURIComponent(uid))
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (sdoc) {
            var s = parseStudentDoc(sdoc);
            if (s) {
              students.push(s);
              renderAll();
              selectStudent(s.uid);
              toast("لقينا الطالب بالكود " + code + ".");
            }
          });
      }).catch(function () { toast("معرفناش نبحث بالكود دلوقتي."); });
  }

  // ---- v0.5: محرر امتحانات محطات المستر ----
  var stationExams = [];
  var sePickedWords = {};
  function stationCatalog() {
    return (typeof KONOZ_DATA !== "undefined" && KONOZ_DATA.stations)
      ? KONOZ_DATA.stations : [];
  }
  function stationTitle(n) {
    var found = null;
    stationCatalog().forEach(function (st) { if (st.n === n) found = st; });
    return found ? "المحطة " + n + " — " + found.titleAr : "المحطة " + n;
  }
  function loadStationExams() {
    return fsFetch("/stationExams?pageSize=200").then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).then(function (data) {
      stationExams = (data.documents || []).map(parseTeacherExamDoc)
        .filter(Boolean)
        .sort(function (a, b) { return a.station - b.station; });
      renderStationExams();
    }).catch(function () {
      $("#station-exams-list").innerHTML =
        '<p class="muted">معرفناش نحمّل امتحانات المحطات. اتأكد إن قواعد ' +
        "Firestore الجديدة اتنشرت (مجموعة stationExams) وجرّب تحديث البيانات.</p>";
    });
  }
  function renderStationExams() {
    var el = $("#station-exams-list");
    if (!stationExams.length) {
      el.innerHTML = '<p class="muted">لسه مفيش امتحانات مستر منشورة لأي محطة، ' +
        "فكل الطلاب بيمتحنوا الامتحان الذكي التلقائي. انشر أول امتحان من تحت.</p>";
      return;
    }
    el.innerHTML = stationExams.map(function (e) {
      return '<div class="station-exam-row"><div><strong>' +
        esc(stationTitle(e.station)) + "</strong> — " + esc(e.title || "") +
        '<div class="muted small">' +
        (e.mode === "manual"
          ? "أسئلة يدوية: " + ((e.questions || []).length) + " سؤال"
          : "من كلمات المحطة: " + (e.questionCount || 20) + " سؤال" +
            ((e.wordKeys || []).length
              ? " من " + e.wordKeys.length + " كلمة مختارة" : " عشوائي")) +
        " · " + (e.durationMin || 15) + " دقيقة · النجاح من " +
        (e.passPercent || 70) + "٪ · " +
        (e.published ? "منشور للطلاب ✓" : "مسودة (مش منشور)") +
        (e.updatedBy ? " · آخر تعديل: " + esc(e.updatedBy) : "") +
        '</div></div><div class="actions">' +
        '<button class="btn" data-se-edit="' + e.station + '">تعديل</button>' +
        '<button class="btn btn-danger" data-se-delete="' + e.station +
        '">حذف</button></div></div>';
    }).join("");
    el.querySelectorAll("[data-se-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        editStationExam(+b.getAttribute("data-se-edit"));
      });
    });
    el.querySelectorAll("[data-se-delete]").forEach(function (b) {
      b.addEventListener("click", function () {
        deleteStationExam(+b.getAttribute("data-se-delete"));
      });
    });
  }
  function seStationWords() {
    var n = +$("#se-station").value || 1;
    var found = null;
    stationCatalog().forEach(function (st) { if (st.n === n) found = st; });
    if (!found || !Array.isArray(found.words)) return [];
    return found.words.map(function (w) {
      return Array.isArray(w) ? { word: w[0], meaning: w[1] }
                              : { word: w.word, meaning: w.meaning };
    });
  }
  function renderSeWords() {
    var words = seStationWords();
    var q = normalizeAr($("#se-word-search").value || "");
    var shown = words.filter(function (w) {
      return !q || normalizeAr(w.word).indexOf(q) !== -1 ||
             normalizeAr(w.meaning).indexOf(q) !== -1;
    }).slice(0, 160);
    var pickedCount = Object.keys(sePickedWords).filter(function (k) {
      return sePickedWords[k];
    }).length;
    $("#se-words-count").textContent = words.length
      ? "كلمات المحطة: " + words.length + " · مختار: " + pickedCount +
        (pickedCount ? " (الأسئلة هتيجي من المختار بس)"
                     : " (من غير اختيار الأسئلة عشوائية من المحطة كلها)")
      : "المحطة دي كلماتها لسه ما اتستوردتش، فالأسئلة اليدوية بس هي المتاحة لها دلوقتي.";
    $("#se-words").innerHTML = shown.map(function (w) {
      var key = w.word.toLowerCase();
      return '<button type="button" class="word-pick' +
        (sePickedWords[key] ? " picked" : "") + '" data-se-word="' +
        esc(key) + '"><span class="ltr">' + esc(w.word) + "</span> · " +
        esc(w.meaning) + "</button>";
    }).join("") || '<span class="muted">مفيش كلمات مطابقة.</span>';
    $("#se-words").querySelectorAll("[data-se-word]").forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-se-word");
        sePickedWords[key] = !sePickedWords[key];
        renderSeWords();
      });
    });
  }
  function renderSeMode() {
    var manual = $("#se-mode").value === "manual";
    $("#se-manual-box").hidden = !manual;
    $("#se-words-box").hidden = manual;
    if (manual) updateManualCount(); else renderSeWords();
  }
  function updateManualCount() {
    var parsed = parseManualQuestions($("#se-manual").value);
    $("#se-manual-count").textContent = parsed.questions.length
      ? "أسئلة سليمة: " + parsed.questions.length +
        (parsed.errors.length ? " · أخطاء: " + parsed.errors.join(" ") : "")
      : (parsed.errors.join(" ") || "اكتب الأسئلة بالصيغة اللي فوق.");
  }
  function resetSeForm() {
    sePickedWords = {};
    $("#se-title").value = "";
    $("#se-mode").value = "words";
    $("#se-count").value = 20;
    $("#se-duration").value = 15;
    $("#se-pass").value = 70;
    $("#se-manual").value = "";
    $("#se-word-search").value = "";
    $("#se-published").checked = true;
    $("#se-error").hidden = true;
    $("#station-exam-form-title").textContent = "امتحان محطة جديد";
    renderSeMode();
  }
  function editStationExam(n) {
    var exam = null;
    stationExams.forEach(function (e) { if (e.station === n) exam = e; });
    if (!exam) return;
    $("#se-station").value = String(n);
    $("#se-title").value = exam.title || "";
    $("#se-mode").value = exam.mode === "manual" ? "manual" : "words";
    $("#se-count").value = exam.questionCount || 20;
    $("#se-duration").value = exam.durationMin || 15;
    $("#se-pass").value = exam.passPercent || 70;
    $("#se-published").checked = exam.published === true;
    sePickedWords = {};
    (exam.wordKeys || []).forEach(function (k) {
      sePickedWords[String(k).toLowerCase()] = true;
    });
    $("#se-manual").value = manualQuestionsToText(exam.questions || []);
    $("#station-exam-form-title").textContent =
      "تعديل امتحان " + stationTitle(n);
    renderSeMode();
    $("#station-exams-card").scrollIntoView({ behavior: "smooth" });
  }
  function saveStationExam() {
    var err = $("#se-error");
    function fail(msg) { err.textContent = msg; err.hidden = false; }
    err.hidden = true;
    var station = +$("#se-station").value || 0;
    if (station < 1 || station > 100) { fail("اختر المحطة الأول."); return; }
    var mode = $("#se-mode").value === "manual" ? "manual" : "words";
    var questions = [], wordKeys = [];
    if (mode === "manual") {
      var parsed = parseManualQuestions($("#se-manual").value);
      if (parsed.errors.length) { fail(parsed.errors.join(" ")); return; }
      if (!parsed.questions.length) {
        fail("اكتب سؤالًا واحدًا على الأقل بالصيغة المطلوبة.");
        return;
      }
      questions = parsed.questions;
    } else {
      if (!seStationWords().length) {
        fail("المحطة دي كلماتها لسه ما اتستوردتش. اختر الأسئلة اليدوية أو محطة جاهزة.");
        return;
      }
      wordKeys = Object.keys(sePickedWords).filter(function (k) {
        return sePickedWords[k];
      });
    }
    var exam = {
      station: station,
      title: $("#se-title").value.trim() ||
        "امتحان " + stationTitle(station),
      mode: mode,
      questionCount: Math.max(1, Math.min(60, +$("#se-count").value || 20)),
      durationMin: Math.max(1, Math.min(180, +$("#se-duration").value || 15)),
      passPercent: Math.max(1, Math.min(100, +$("#se-pass").value || 70)),
      published: $("#se-published").checked,
      wordKeys: wordKeys, questions: questions
    };
    fsFetch("/stationExams/station-" + station, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: teacherExamFields(
        exam, authUser ? authUser.email : "") })
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      toast((exam.published ? "اتنشر امتحان " : "اتحفظت مسودة امتحان ") +
            stationTitle(station) + ".");
      return loadStationExams();
    }).catch(function () {
      fail("معرفناش نحفظ الامتحان. اتأكد إن قواعد Firestore الجديدة اتنشرت وجرّب تاني.");
    });
  }
  function deleteStationExam(n) {
    if (!window.confirm("حذف امتحان " + stationTitle(n) +
        "؟ الطلاب هيرجعوا للامتحان الذكي التلقائي في المحطة دي.")) return;
    fsFetch("/stationExams/station-" + n, { method: "DELETE" })
      .then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        toast("اتحذف امتحان " + stationTitle(n) + ".");
        return loadStationExams();
      }).catch(function () { toast("معرفناش نحذف الامتحان. جرّب تاني."); });
  }
  function initStationExamEditor() {
    var sel = $("#se-station");
    if (!sel) return;
    var catalog = stationCatalog();
    sel.innerHTML = (catalog.length ? catalog : []).map(function (st) {
      return '<option value="' + st.n + '">المحطة ' + st.n + " — " +
        esc(st.titleAr) + (Array.isArray(st.words) && st.words.length
          ? " (" + st.words.length + " كلمة)" : " (قريبًا)") + "</option>";
    }).join("") || '<option value="1">المحطة 1</option>';
    sel.addEventListener("change", function () {
      sePickedWords = {};
      renderSeWords();
    });
    $("#se-mode").addEventListener("change", renderSeMode);
    $("#se-word-search").addEventListener("input", renderSeWords);
    $("#se-manual").addEventListener("input", updateManualCount);
    $("#se-save").addEventListener("click", saveStationExam);
    $("#se-reset-form").addEventListener("click", resetSeForm);
    renderSeMode();
  }

  // فلاتر وبحث وتصدير
  ["search", "filter-grade", "filter-gov", "filter-status"].forEach(function (id) {
    $("#" + id).addEventListener("input", renderTable);
    $("#" + id).addEventListener("change", renderTable);
  });
  $("#search").addEventListener("change", searchByCodeIfNeeded);
  $("#export-csv").addEventListener("click", function () {
    var list = filterStudents(students, currentFilters());
    var blob = new Blob([studentsToCsv(list)],
                        { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "konoz-students.csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      document.body.removeChild(a);
    }, 400);
    toast("اتصدّر " + list.length + " طالب في ملف CSV.");
  });
  $("#refresh").addEventListener("click", function () {
    loadStudents(); loadStationExams();
  });
  initStationExamEditor();

  // تسجيل دخول المدير بجوجل
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  var authPromise = null;
  function loadAuth() {
    if (authPromise) return authPromise;
    var ready = (window.firebase && window.firebase.auth)
      ? Promise.resolve()
      : loadScript(
          "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js")
          .then(function () {
            return loadScript(
              "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");
          });
    authPromise = ready.then(function () {
        if (!window.firebase.apps.length) {
          window.firebase.initializeApp({
            apiKey: CONFIG.firebase.apiKey,
            authDomain: CONFIG.firebase.authDomain,
            projectId: CONFIG.firebase.projectId
          });
        }
        var auth = window.firebase.auth();
        try { auth.languageCode = "ar"; } catch (e) {}
        return auth;
      });
    authPromise.catch(function () { authPromise = null; });
    return authPromise;
  }
  function denyAccess(email) {
    $("#gate-error").textContent =
      "الإيميل " + (email || "") + " مش من إيميلات المدير، فمش هتقدر تدخل الداشبورد. " +
      "سجّل بحساب المدير المعتمد.";
    $("#gate-error").hidden = false;
    $("#app").hidden = true;
    $("#gate").hidden = false;
  }
  function enterDashboard(user, token) {
    authUser = user; idToken = token;
    $("#admin-email").textContent = user.email || "";
    $("#gate").hidden = true;
    $("#app").hidden = false;
    loadStudents();
    loadStationExams();
  }
  function handleUser(user) {
    if (!user) return;
    if (!isAdminEmail(CONFIG, user.email)) {
      denyAccess(user.email);
      loadAuth().then(function (auth) { auth.signOut(); }).catch(function () {});
      return;
    }
    user.getIdToken().then(function (token) {
      enterDashboard(user, token);
    }).catch(function () {
      $("#gate-error").textContent = "معرفناش نأكد حساب المدير. جرّب تاني.";
      $("#gate-error").hidden = false;
    });
  }
  $("#login-google").addEventListener("click", function () {
    $("#gate-error").hidden = true;
    loadAuth().then(function (auth) {
      var provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      return auth.signInWithPopup(provider).then(function (result) {
        handleUser(result && result.user);
      }).catch(function (err) {
        var code = err && err.code ? String(err.code) : "";
        if (code === "auth/popup-blocked" ||
            code === "auth/operation-not-supported-in-this-environment") {
          return auth.signInWithRedirect(provider);
        }
        $("#gate-error").textContent =
          "تسجيل Google ما كملش. جرّب تاني بحساب المدير.";
        $("#gate-error").hidden = false;
      });
    }).catch(function () {
      $("#gate-error").textContent =
        "معرفناش نوصل لخدمة تسجيل Google. اتأكد من النت وجرّب تاني.";
      $("#gate-error").hidden = false;
    });
  });
  $("#logout").addEventListener("click", function () {
    loadAuth().then(function (auth) { return auth.signOut(); })
      .catch(function () {}).then(function () {
        authUser = null; idToken = ""; students = []; selectedUid = "";
        $("#app").hidden = true;
        $("#gate").hidden = false;
        toast("سجّلت خروج من الداشبورد.");
      });
  });
  // جلسة موجودة أو رجوع من تحويل Google
  loadAuth().then(function (auth) {
    auth.onAuthStateChanged(function (user) {
      if (user && !authUser) handleUser(user);
    });
    return auth.getRedirectResult();
  }).then(function (result) {
    if (result && result.user) handleUser(result.user);
  }).catch(function () { /* البوابة تفضل ظاهرة */ });

  // خيارات الفلاتر
  $("#filter-grade").innerHTML = '<option value="all">كل المراحل</option>' +
    STAGES.map(function (g) {
      return '<option value="' + g.id + '">' + g.label + "</option>";
    }).join("");
  $("#filter-gov").innerHTML = '<option value="all">كل المحافظات</option>' +
    GOVERNORATES.map(function (g) {
      return '<option value="' + esc(g) + '">' + esc(g) + "</option>";
    }).join("");
})();
