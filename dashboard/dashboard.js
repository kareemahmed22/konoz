// KONOZ dashboard v2.3 — لوحة تحكم المدير (مستر خالد الباز / كريم):
// إظهار مجدول/يدوي لامتحان المستر (المخفي ينزّل مشفرًا لأجهزة
// الطلاب ويظهر في وقته حتى أوفلاين) + وسم التسليم القسري/الأوفلاين.
// طلاب مرتبين + امتحانات موجهة لمراحل + إشعارات إكمال + تعديل كلمات.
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
    s.photo = safePhotoUrl(s.photo);
    s.gradeLabel = s.gradeLabel || stageLabel(s.grade);
    // v2.8 أمان: تحويل رقمي صارم قبل innerHTML (XSS مخزّن من طالب).
    ["examAttempts","bestExamPercent","lastExamPercent","lastExamScore",
     "lastExamTotal","lastExamAt","homeworkSubmitted","homeworkTotal",
     "wordsKnown","wordsTotal","masteryPercent","lessonsDone",
     "lessonsTotal","streakDays","dailyGoal","todayActivity",
     "mistakesCount","favoritesCount","stationCurrent","stationDoneCount",
     "stationAttemptsCount","stationLastPercent","stationLastAt",
     "grammarCurrent","grammarDoneCount","grammarTotal",
     "grammarAttemptsCount","grammarLastPercent","grammarPracticeCurrent",
     "grammarPracticeDoneCount","grammarPracticeTotal",
     "grammarLessonsDoneCount","grammarLessonsTotal","registeredAt",
     "lastLoginAt"].forEach(function (k) {
      s[k] = Math.max(0, Math.floor(+s[k] || 0));
    });
    ["stationAttempts","grammarAttempts","examResults"].forEach(function (k) {
      s[k] = (Array.isArray(s[k]) ? s[k] : []).map(function (a) {
        if (!a || typeof a !== "object") return null;
        ["station","score","total","percent","passPercent","attemptNo",
         "at","durationSec","awayMs"].forEach(function (f) {
          if (f in a) a[f] = Math.max(0, Math.floor(+a[f] || 0));
        });
        a.passed = a.passed === true;
        return a;
      }).filter(Boolean);
    });
    ["stationDone","grammarDone"].forEach(function (k) {
      s[k] = (Array.isArray(s[k]) ? s[k] : []).map(function (d) {
        if (!d || typeof d !== "object") return null;
        ["station","bestPercent","attempts","passedAt"].forEach(function (f) {
          if (f in d) d[f] = Math.max(0, Math.floor(+d[f] || 0));
        });
        return d;
      }).filter(Boolean);
    });
    return s;
  }
  // v2.8 أمان: صورة https بس بلا مسافات/اقتباس (لا javascript:/data:).
  function safePhotoUrl(raw) {
    var v = typeof raw === "string" ? raw.trim() : "";
    if (v.length > 500 ||
        !/^https:\/\/[A-Za-z0-9.-]+\.googleusercontent\.com(?:\/[^\s"'<>]*)?$/.test(v)) return "";
    return v;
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
    // v2.8: تحييد حقن صيغ CSV عند فتح الملف في Excel/Sheets.
    if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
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
      manualHidden: fsValue(exam.manualHidden === true),
      targetStages: fsValue(sanitizeTargetStages(exam.targetStages)),
      completionPercent: fsValue(
        sanitizeCompletionPercent(exam.completionPercent)),
      wordKeys: fsValue(exam.wordKeys || []),
      questions: fsValue((exam.questions || []).map(function (q) {
        return { q: q.q, options: q.options, answer: q.answer,
                 why: q.why || "", word: q.word || "" };
      })),
      updatedBy: fsValue(adminEmail || ""),
      updatedAt: { timestampValue: new Date().toISOString() }
    };
    if (exam.published === true) {
      var publishedAt = (typeof exam.publishedAt === "number" &&
                         exam.publishedAt > 0) ? exam.publishedAt : Date.now();
      fields.publishedAt = {
        timestampValue: new Date(publishedAt).toISOString() };
    }
    if (typeof exam.revealAt === "number" && exam.revealAt > 0) {
      fields.revealAt = {
        timestampValue: new Date(exam.revealAt).toISOString() };
    }
    return fields;
  }
  // ---- v2.3: إظهار مجدول/يدوي + نسخة مشفرة (نفس عقد التطبيق) ----
  // بصراحة: مفتاح الفك على جهاز الطالب بضرورة الظهور الأوفلاين،
  // فالتشفير يمنع القراءة العادية/المباشرة قبل الوقت (القواعد
  // تمنع النص الصريح) مش سرية مطلقة ضد استخراج المفتاح.
  function examRevealed(exam, now) {
    if (!exam || exam.published !== true) return false;
    if (exam.manualHidden === true) return false;
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    return !(typeof exam.revealAt === "number" && exam.revealAt > at);
  }
  function examRevealLabel(exam, now) {
    if (!exam || exam.published !== true) return "مسودة (مش منشور)";
    if (exam.manualHidden === true) {
      return "مخفي عن الطلبة — هيظهر لما تدوس «إظهار دلوقتي»";
    }
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    if (typeof exam.revealAt === "number" && exam.revealAt > at) {
      return "مخفي — هيظهر للطلبة " +
        new Date(exam.revealAt).toLocaleString("ar-EG",
          { day: "numeric", month: "long", hour: "numeric",
            minute: "2-digit" });
    }
    return "ظاهر للطلبة ✓";
  }
  function attemptSubmitLabel(a) {
    if (!a) return "";
    var parts = [];
    if (a.forcedSubmit === true || a.submitReason === "exit") {
      parts.push("تسليم قسري — خرج من التطبيق" +
        (a.awayMs ? " " + Math.round(a.awayMs / 1000) + " ثانية" : ""));
    } else if (a.submitReason === "timeout") {
      parts.push("اتسلّم لما الوقت خلص");
    }
    if (a.submittedOffline === true) parts.push("اتسلّم أوفلاين");
    return parts.join(" · ");
  }
  var SEAL_SECRET = "konoz-sealed-exam-v23::elbaz::offline-reveal";
  function sealCrypto() {
    var c = (typeof crypto !== "undefined") ? crypto : null;
    return (c && c.subtle && typeof TextEncoder !== "undefined")
      ? c : null;
  }
  function bytesToB64(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i += 8192) {
      bin += String.fromCharCode.apply(null,
        Array.prototype.slice.call(bytes.subarray(i, i + 8192)));
    }
    return btoa(bin);
  }
  function sealTeacherExam(exam) {
    var c = sealCrypto();
    if (!exam || !c) return Promise.reject(new Error("no-webcrypto"));
    var clean = {
      id: exam.id || ("station-" + exam.station),
      station: Math.floor(+exam.station || 0),
      title: String(exam.title || "").slice(0, 120),
      mode: exam.mode === "manual" ? "manual" : "words",
      wordKeys: Array.isArray(exam.wordKeys) ? exam.wordKeys : [],
      questions: Array.isArray(exam.questions) ? exam.questions : [],
      questionCount: Math.max(1, Math.min(60,
        Math.floor(+exam.questionCount || 20))),
      durationMin: Math.max(1, Math.min(180,
        Math.floor(+exam.durationMin || 15))),
      passPercent: Math.max(1, Math.min(100,
        Math.floor(+exam.passPercent || 70))),
      targetStages: sanitizeTargetStages(exam.targetStages),
      completionPercent: sanitizeCompletionPercent(
        exam.completionPercent),
      publishedAt: +exam.publishedAt || 0,
      published: exam.published === true,
      revealAt: +exam.revealAt || 0,
      manualHidden: exam.manualHidden === true,
      updatedAt: Date.now(), updatedBy: exam.updatedBy || ""
    };
    var iv = new Uint8Array(12);
    c.getRandomValues(iv);
    return c.subtle.digest("SHA-256",
      new TextEncoder().encode(
        SEAL_SECRET + "::station-" + clean.station))
      .then(function (hash) {
        return c.subtle.importKey("raw", hash,
          { name: "AES-GCM" }, false, ["encrypt"]);
      }).then(function (key) {
        return c.subtle.encrypt({ name: "AES-GCM", iv: iv }, key,
          new TextEncoder().encode(JSON.stringify(clean)));
      }).then(function (buf) {
        return { station: clean.station, alg: "AES-GCM-256",
          cipher: bytesToB64(new Uint8Array(buf)),
          iv: bytesToB64(iv), published: clean.published,
          revealAt: clean.revealAt, manualHidden: clean.manualHidden,
          targetStages: clean.targetStages,
          publishedAt: clean.publishedAt, updatedAt: Date.now(),
          updatedBy: clean.updatedBy };
      });
  }
  function sealedExamFields(sealed, adminEmail) {
    var fields = {
      station: fsValue(sealed.station || 0),
      alg: fsValue("AES-GCM-256"),
      cipher: fsValue(sealed.cipher || ""),
      iv: fsValue(sealed.iv || ""),
      published: fsValue(sealed.published === true),
      manualHidden: fsValue(sealed.manualHidden === true),
      targetStages: fsValue(sanitizeTargetStages(sealed.targetStages)),
      updatedBy: fsValue(adminEmail || sealed.updatedBy || ""),
      updatedAt: { timestampValue: new Date().toISOString() }
    };
    if (sealed.revealAt > 0) {
      fields.revealAt = {
        timestampValue: new Date(sealed.revealAt).toISOString() };
    }
    if (sealed.publishedAt > 0) {
      fields.publishedAt = {
        timestampValue: new Date(sealed.publishedAt).toISOString() };
    }
    return fields;
  }
  function parseTeacherExamDoc(doc) {
    if (!doc || !doc.fields) return null;
    var s = { id: String(doc.name || "").split("/").pop() || "" };
    Object.keys(doc.fields).forEach(function (k) {
      s[k] = parseValue(doc.fields[k]);
    });
    if (!s.station) return null;
    s.targetStages = sanitizeTargetStages(s.targetStages);
    s.completionPercent = sanitizeCompletionPercent(s.completionPercent);
    s.publishedAt = (typeof s.publishedAt === "number" && s.publishedAt > 0)
      ? s.publishedAt : 0;
    s.published = s.published === true;
    s.revealAt = (typeof s.revealAt === "number" && s.revealAt > 0)
      ? s.revealAt : 0;
    s.manualHidden = s.manualHidden === true;
    return s;
  }

  // ---- v0.9: تعديل كلمات القاموس للمالك/المستر بس (wordEdits) ----
  // نفس عقد التطبيق: معرف ثابت st{محطة}-{ترتيب}، تعديل فوق نص الكتاب
  // في Firestore wordEdits، حذف التعديل = رجوع للأصل، وكل عملية في
  // wordEditHistory. الطالب المسجل يقرأ التعديلات بس (القواعد).
  var WORD_EDIT_LIMITS = { word: 80, meaning: 200, extra: 400 };
  function parseWordEditId(id) {
    var m = /^st([1-9][0-9]?|100)-([0-9]{1,4})$/.exec(String(id || ""));
    if (!m) return null;
    return { id: "st" + (+m[1]) + "-" + (+m[2]),
             station: +m[1], index: +m[2] };
  }
  function cleanWordText(v, max) {
    return typeof v === "string" ? v.trim().slice(0, max) : "";
  }
  function sanitizeWordEdit(raw) {
    if (!raw || typeof raw !== "object") return null;
    var parsed = parseWordEditId(raw.id || raw.wordId);
    if (!parsed) return null;
    if (raw.station != null && Math.floor(+raw.station) !== parsed.station) return null;
    if (raw.index != null && Math.floor(+raw.index) !== parsed.index) return null;
    var word = cleanWordText(raw.word, WORD_EDIT_LIMITS.word);
    var meaning = cleanWordText(raw.meaning, WORD_EDIT_LIMITS.meaning);
    if (!word || !meaning) return null;
    return { id: parsed.id, station: parsed.station, index: parsed.index,
      word: word, meaning: meaning,
      extra: cleanWordText(raw.extra, WORD_EDIT_LIMITS.extra),
      originalWord: cleanWordText(raw.originalWord, WORD_EDIT_LIMITS.word),
      originalMeaning: cleanWordText(raw.originalMeaning, WORD_EDIT_LIMITS.meaning),
      originalExtra: cleanWordText(raw.originalExtra, WORD_EDIT_LIMITS.extra),
      editedBy: cleanWordText(raw.editedBy, 120).toLowerCase(),
      createdAt: (typeof raw.createdAt === "number" && raw.createdAt > 0) ? raw.createdAt : 0,
      updatedAt: (typeof raw.updatedAt === "number" && raw.updatedAt > 0) ? raw.updatedAt : 0 };
  }
  function sanitizeWordEdits(raw) {
    var out = {};
    (Array.isArray(raw) ? raw : []).forEach(function (e) {
      var clean = sanitizeWordEdit(e);
      if (clean && (!out[clean.id] || clean.updatedAt >= out[clean.id].updatedAt)) {
        out[clean.id] = clean;
      }
    });
    return out;
  }
  function parseWordEditDoc(doc) {
    if (!doc || !doc.fields) return null;
    var raw = { id: String(doc.name || "").split("/").pop() || "" };
    Object.keys(doc.fields).forEach(function (k) {
      raw[k] = parseValue(doc.fields[k]);
    });
    if (!raw.id) raw.id = raw.wordId;
    return sanitizeWordEdit(raw);
  }
  // كلمات الكتالوج (data.js) + التعديلات مطبقة، بنفس معرفات التطبيق.
  function catalogWords(catalog, edits) {
    var clean = sanitizeWordEdits(Object.keys(edits || {}).map(function (k) {
      return edits[k];
    }));
    var out = [];
    (catalog || []).forEach(function (st) {
      if (!Array.isArray(st.words)) return;
      st.words.map(function (w) {
        return Array.isArray(w)
          ? { word: w[0] || "", meaning: w[1] || "", extra: w[2] || "" }
          : { word: w.word || "", meaning: w.meaning || "", extra: w.extra || "" };
      }).filter(function (w) { return w.word && w.meaning; })
        .forEach(function (w, i) {
          var id = "st" + st.n + "-" + i;
          var edit = clean[id];
          out.push({ id: id, station: st.n,
            stationTitleAr: st.titleAr || "", stationTitleEn: st.titleEn || "",
            word: edit ? edit.word : w.word,
            meaning: edit ? edit.meaning : w.meaning,
            extra: edit ? edit.extra : (w.extra || ""),
            edited: !!edit,
            original: edit ? { word: w.word, meaning: w.meaning, extra: w.extra || "" } : null,
            editedBy: edit ? edit.editedBy : "",
            editedAt: edit ? edit.updatedAt : 0 });
        });
    });
    return out;
  }
  function searchEditableWords(words, query, station, limit) {
    var q = normalizeAr(query || "");
    var st = Math.floor(+station || 0);
    var cap = Math.max(1, Math.floor(+limit || 60));
    var out = (words || []).filter(function (w) {
      if (st >= 1 && w.station !== st) return false;
      if (!q) return true;
      var o = w.original || {};
      return normalizeAr(w.word).indexOf(q) !== -1 ||
             normalizeAr(w.meaning).indexOf(q) !== -1 ||
             normalizeAr(w.extra || "").indexOf(q) !== -1 ||
             normalizeAr(o.word || "").indexOf(q) !== -1 ||
             normalizeAr(o.meaning || "").indexOf(q) !== -1 ||
             normalizeAr(w.stationTitleAr || "").indexOf(q) !== -1 ||
             normalizeAr(w.stationTitleEn || "").indexOf(q) !== -1 ||
             String(w.station) === q || w.id === q;
    });
    return { total: out.length, words: out.slice(0, cap) };
  }
  function validateWordEdit(input) {
    input = input || {};
    var parsed = parseWordEditId(input.id || input.wordId);
    if (!parsed) return { ok: false, error: "معرف الكلمة مش سليم." };
    var word = String(input.word || "").trim();
    var meaning = String(input.meaning || "").trim();
    var extra = String(input.extra || "").trim();
    if (!word) return { ok: false, field: "word",
      error: "اكتب الكلمة الإنجليزية، ما تسيبهاش فاضية." };
    if (word.length > WORD_EDIT_LIMITS.word) return { ok: false, field: "word",
      error: "الكلمة الإنجليزية طويلة قوي (أقصى حد " + WORD_EDIT_LIMITS.word + " حرف)." };
    if (!meaning) return { ok: false, field: "meaning",
      error: "اكتب المعنى العربي، ما تسيبوش فاضي." };
    if (meaning.length > WORD_EDIT_LIMITS.meaning) return { ok: false, field: "meaning",
      error: "المعنى طويل قوي (أقصى حد " + WORD_EDIT_LIMITS.meaning + " حرف)." };
    if (extra.length > WORD_EDIT_LIMITS.extra) return { ok: false, field: "extra",
      error: "السياق/الملحوظة طويلة قوي (أقصى حد " + WORD_EDIT_LIMITS.extra + " حرف)." };
    var original = input.original || {};
    var oWord = String(input.originalWord || original.word || "").trim();
    var oMeaning = String(input.originalMeaning || original.meaning || "").trim();
    var oExtra = String(input.originalExtra || original.extra || "").trim();
    if (oWord && word === oWord && meaning === oMeaning && extra === oExtra) {
      return { ok: false, error: "ده نفس نص الكتاب بالظبط، مفيش تغيير يتحفظ. " +
        "لو عايز ترجع للأصل احذف التعديل." };
    }
    return { ok: true, error: "", edit: {
      id: parsed.id, station: parsed.station, index: parsed.index,
      word: word, meaning: meaning, extra: extra,
      originalWord: oWord, originalMeaning: oMeaning, originalExtra: oExtra } };
  }
  function wordEditFields(edit, adminEmail, now) {
    var clean = sanitizeWordEdit(edit) || {};
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    return {
      wordId: fsValue(clean.id || ""), station: fsValue(clean.station || 0),
      index: fsValue(clean.index || 0), word: fsValue(clean.word || ""),
      meaning: fsValue(clean.meaning || ""), extra: fsValue(clean.extra || ""),
      originalWord: fsValue(clean.originalWord || ""),
      originalMeaning: fsValue(clean.originalMeaning || ""),
      originalExtra: fsValue(clean.originalExtra || ""),
      editedBy: fsValue(String(adminEmail || clean.editedBy || "").trim().toLowerCase()),
      createdAt: { timestampValue: new Date(clean.createdAt || at).toISOString() },
      updatedAt: { timestampValue: new Date(at).toISOString() }
    };
  }
  function wordEditHistoryFields(entry, adminEmail, now) {
    entry = entry || {};
    var before = entry.before || {}, after = entry.after || {};
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    return {
      wordId: fsValue(String(entry.wordId || entry.id || "")),
      station: fsValue(Math.floor(+entry.station || 0)),
      action: fsValue(entry.action === "revert" ? "revert"
        : entry.action === "update" ? "update" : "create"),
      beforeWord: fsValue(cleanWordText(before.word, WORD_EDIT_LIMITS.word)),
      beforeMeaning: fsValue(cleanWordText(before.meaning, WORD_EDIT_LIMITS.meaning)),
      beforeExtra: fsValue(cleanWordText(before.extra, WORD_EDIT_LIMITS.extra)),
      afterWord: fsValue(cleanWordText(after.word, WORD_EDIT_LIMITS.word)),
      afterMeaning: fsValue(cleanWordText(after.meaning, WORD_EDIT_LIMITS.meaning)),
      afterExtra: fsValue(cleanWordText(after.extra, WORD_EDIT_LIMITS.extra)),
      editedBy: fsValue(String(adminEmail || "").trim().toLowerCase()),
      at: { timestampValue: new Date(at).toISOString() }
    };
  }

  function isStage(id) {
    return STAGES.some(function (g) { return g.id === id; });
  }
  function percentOf(score, total) {
    return total > 0 ? Math.round(score / total * 100) : 0;
  }

  // ---- v1.0: امتحان مستر موجه لمراحل + إشعارات إكمال + ترتيب ----
  // targetStages فاضية/غايبة = كل المراحل (الامتحانات القديمة زي ما هي).
  // اختيار الست مراحل كلهم بيتنظّم لفاضية برضه، فمفيش فرق بين «الكل»
  // صراحة وبين امتحان قديم من غير تحديد.
  function sanitizeTargetStages(raw) {
    if (!Array.isArray(raw)) return [];
    var wanted = {};
    raw.forEach(function (g) { if (isStage(g)) wanted[g] = true; });
    var out = STAGES.map(function (g) { return g.id; })
      .filter(function (g) { return wanted[g]; });
    return out.length === STAGES.length ? [] : out;
  }
  function sanitizeCompletionPercent(raw) {
    var n = Math.floor(+raw || 0);
    return (n >= 1 && n <= 100) ? n : 100;
  }
  function examTargetStages(exam) {
    return sanitizeTargetStages(exam && exam.targetStages);
  }
  // الامتحان المنشور يبان بس لطالب مرحلته مستهدفة؛ غير المستهدف ما
  // يشوفوش ولا يدخله (وبياخد الامتحان الذكي مكانه في المحطة).
  function examVisibleToStage(exam, stage, now) {
    if (!examRevealed(exam, now)) return false;
    var targets = examTargetStages(exam);
    return !targets.length || targets.indexOf(stage) !== -1;
  }
  function targetStagesLabel(exam) {
    var targets = examTargetStages(exam);
    if (!targets.length) return "كل المراحل";
    return targets.map(stageLabel).join(" + ");
  }
  // بداية جولة النشر: تعديل امتحان منشور يحافظ عليها، والتحويل من
  // مسودة لمنشور (أو أول نشر) يبدأ جولة جديدة من دلوقتي.
  function nextPublishedAt(existing, published, now) {
    if (!published) return 0;
    if (existing && existing.published === true &&
        typeof existing.publishedAt === "number" && existing.publishedAt > 0) {
      return existing.publishedAt;
    }
    return (typeof now === "number" && now > 0) ? now : Date.now();
  }
  // ---- v1.4: إعلانات للطلاب (announcements) ----
  function sanitizeAnnouncement(raw) {
    if (!raw || typeof raw !== "object") return null;
    var id = typeof raw.id === "string" ? raw.id.trim() : "";
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,120}$/.test(id)) return null;
    var type = ["exam", "homework", "general"].indexOf(raw.type) !== -1
      ? raw.type : "general";
    var title = typeof raw.title === "string" ? raw.title.trim().slice(0, 160) : "";
    if (!title) return null;
    var station = Math.floor(+raw.station || 0);
    return { id: id, type: type, title: title,
      body: typeof raw.body === "string" ? raw.body.trim().slice(0, 600) : "",
      targetStages: sanitizeTargetStages(raw.targetStages),
      station: (station >= 0 && station <= 100) ? station : 0,
      homeworkId: typeof raw.homeworkId === "string"
        ? raw.homeworkId.slice(0, 80) : "",
      createdAt: (typeof raw.createdAt === "number" && raw.createdAt > 0)
        ? raw.createdAt : 0,
      createdBy: typeof raw.createdBy === "string" ? raw.createdBy : "",
      revealAt: (typeof raw.revealAt === "number" && raw.revealAt > 0)
        ? raw.revealAt : 0,
      manualHidden: raw.manualHidden === true };
  }
  function sanitizeAnnouncements(raw) {
    var seen = {}, out = [];
    (Array.isArray(raw) ? raw : []).forEach(function (a) {
      var clean = sanitizeAnnouncement(a);
      if (clean && !seen[clean.id]) { seen[clean.id] = true; out.push(clean); }
    });
    return out.sort(function (a, b) { return b.createdAt - a.createdAt; })
      .slice(0, 100);
  }
  function announcementFromDoc(doc) {
    if (!doc || typeof doc.name !== "string" || !doc.fields) return null;
    var raw = { id: doc.name.split("/").pop() };
    Object.keys(doc.fields).forEach(function (k) {
      raw[k] = parseValue(doc.fields[k]);
    });
    return sanitizeAnnouncement(raw);
  }
  function announcementFields(a, adminEmail) {
    var fields = { type: fsValue(a.type), title: fsValue(a.title),
      body: fsValue(a.body), targetStages: fsValue(a.targetStages),
      station: fsValue(a.station), homeworkId: fsValue(a.homeworkId),
      createdAt: { timestampValue: new Date(a.createdAt || Date.now())
        .toISOString() },
      createdBy: fsValue(adminEmail || a.createdBy || ""),
      manualHidden: fsValue(a.manualHidden === true) };
    if (a.revealAt > 0) {
      fields.revealAt = {
        timestampValue: new Date(a.revealAt).toISOString() };
    }
    return fields;
  }
  function examAnnouncement(exam) {
    if (!exam || exam.published !== true) return null;
    var station = Math.floor(+exam.station || 0);
    if (station < 1 || station > 100) return null;
    var publishedAt = (typeof exam.publishedAt === "number" &&
      exam.publishedAt > 0) ? Math.floor(exam.publishedAt) : 0;
    if (!publishedAt) return null;
    var hidden = !examRevealed(exam);
    return sanitizeAnnouncement({
      id: "exam-station-" + station + "-" + publishedAt, type: "exam",
      title: hidden ? "امتحان جديد من المستر"
        : (exam.title || ("امتحان المستر — " + stationTitle(station))),
      body: "المستر نشر امتحانًا جديدًا لمرحلتك. ادخل سكشن الامتحانات وامتحن، ودرجتك وغلطاتك بشرحها هتتحفظ عندك.",
      targetStages: sanitizeTargetStages(exam.targetStages),
      station: station, homeworkId: "", createdAt: publishedAt,
      createdBy: exam.updatedBy || "",
      revealAt: +exam.revealAt || 0,
      manualHidden: exam.manualHidden === true });
  }
  function round1(n) { return Math.round((+n || 0) * 10) / 10; }
  // درجة الطالب للترتيب العام: متوسط أفضل نسبة في كل محطة امتحنها
  // (درجة = مجموع أفضل درجات المحطات / مجموع أسئلتها). اللي ما امتحنش
  // محطات يترتب بدرجة امتحان المرحلة لو عنده، واللي ما امتحنش خالص آخر.
  // v2.8 إعادة حساب درجة محاولة من إجابات الطالب المرسلة معها:
  // يدوي يقارن بمفتاح الامتحان، وكلمات تقارن بقاموس المحطة.
  function verifyAttempt(attempt, exam, words) {
    var a = attempt || {};
    var total = Math.floor(+a.total || 0), score = Math.floor(+a.score || 0);
    var detail = Array.isArray(a.answersDetail) ? a.answersDetail : [];
    if (!detail.length) return { status: "legacy", recomputed: null,
      reason: "محاولة قبل نظام التحقق بالإجابات" };
    if (detail.length !== total) return { status: "suspicious",
      recomputed: null, reason: "عدد الإجابات لا يطابق عدد الأسئلة" };
    var manual = {};
    if (exam && exam.mode === "manual" && Array.isArray(exam.questions)) {
      exam.questions.forEach(function (q) {
        var k = normalizeAr(q.q);
        var correct = q.options && q.options[q.answer];
        if (manual[k] && manual[k] !== correct) manual[k] = null;
        else manual[k] = correct;
      });
    }
    var byWord = {};
    (words || []).forEach(function (w) {
      if (!w || !w.word) return;
      byWord[normalizeAr(w.word)] = w;
      if (w.original && w.original.word) byWord[normalizeAr(w.original.word)] = w;
    });
    var recomputed = 0, unverifiable = 0;
    detail.forEach(function (d) {
      var correct = null;
      if (String(d.key || "").indexOf("teacher:") === 0) {
        correct = manual[normalizeAr(d.q)];
      } else {
        var w = byWord[normalizeAr(d.word)];
        if (w) {
          var dirWord = /:(word):/.test(d.key || "") ||
            String(d.q || "").indexOf("الكلمة الإنجليزية") !== -1;
          correct = dirWord ? w.word : w.meaning;
        }
      }
      if (correct == null || correct === "") { unverifiable++; return; }
      if (normalizeAr(d.chosen) === normalizeAr(correct)) recomputed++;
    });
    if (unverifiable) return { status: "unverifiable",
      recomputed: recomputed, reason: unverifiable + " سؤال لا يمكن التحقق منه" };
    if (recomputed !== score) return { status: "suspicious",
      recomputed: recomputed,
      reason: "الدرجة لا تطابق الإجابات: المرسلة " + score +
        " والمعاد حسابها " + recomputed };
    return { status: "verified", recomputed: recomputed,
      reason: "متحقق ✓ الدرجة تطابق الإجابات" };
  }
  function parseAttemptDoc(doc) {
    if (!doc || !doc.fields) return null;
    var parts = String(doc.name || "").split("/");
    var a = { id: parts.pop() || "" };
    a.uid = parts.length >= 2 ? parts[parts.length - 2] : "";
    Object.keys(doc.fields).forEach(function (k) {
      a[k] = parseValue(doc.fields[k]);
    });
    if (!a.uid) a.uid = parts.length >= 2 ? parts[parts.length - 2] : "";
    return a;
  }
  // دمج محاولات append-only في الطلاب مع وسم التحقق؛ المشبوهة بره
  // الترتيب والمتوسط، والقديمة بلا إجابات محسوبة بوسم legacy.
  function mergeAttemptDocs(students, attemptDocs, exams, words) {
    var examByStation = {};
    (exams || []).forEach(function (e) { if (e) examByStation[e.station] = e; });
    var byUid = {};
    (attemptDocs || []).forEach(function (doc) {
      var a = (doc && doc.fields) ? parseAttemptDoc(doc) : doc;
      if (!a || !a.uid) return;
      (byUid[a.uid] = byUid[a.uid] || []).push(a);
    });
    (students || []).forEach(function (student) {
      var merged = (Array.isArray(student.stationAttempts)
        ? student.stationAttempts.slice() : []);
      (byUid[student.uid] || []).forEach(function (a) {
        var dupIdx = -1;
        merged.forEach(function (m, i) {
          if ((a.id && m.id === a.id) ||
              (m.station === a.station && m.at === a.at &&
               m.score === a.score && m.total === a.total)) dupIdx = i;
        });
        if (dupIdx >= 0) merged[dupIdx] = a; else merged.push(a);
      });
      merged.sort(function (x, y) { return (x.at || 0) - (y.at || 0); });
      student.suspiciousAttempts = 0;
      merged.forEach(function (a) {
        var v = verifyAttempt(a, examByStation[a.station],
          (words || []).filter(function (w) { return w.station === a.station; }));
        a.verifyStatus = v.status; a.verifyReason = v.reason;
        a.recomputedScore = v.recomputed;
        a.suspicious = v.status === "suspicious";
        if (a.suspicious) student.suspiciousAttempts++;
      });
      student.stationAttempts = merged;
      student.stationAttemptsCount = Math.max(
        student.stationAttemptsCount || 0, merged.length);
    });
    return students;
  }
  function studentScoreSummary(student) {
    var s = student || {};
    var bestByStation = {};
    (Array.isArray(s.stationAttempts) ? s.stationAttempts : [])
      .forEach(function (a) {
        if (!a || !(+a.total > 0) || a.suspicious === true) return;
        var station = Math.floor(+a.station || 0);
        if (station < 1 || station > 100) return;
        var percent = (typeof a.percent === "number")
          ? a.percent : percentOf(+a.score || 0, +a.total);
        var cur = bestByStation[station];
        if (!cur || percent > cur.percent ||
            (percent === cur.percent && (+a.score || 0) > cur.score)) {
          bestByStation[station] = { station: station,
            score: Math.floor(+a.score || 0), total: Math.floor(+a.total),
            percent: percent, at: +a.at || 0 };
        }
      });
    var stations = Object.keys(bestByStation).map(function (k) {
      return bestByStation[k];
    });
    if (stations.length) {
      var score = 0, total = 0, percentSum = 0, lastAt = 0;
      stations.forEach(function (b) {
        score += b.score; total += b.total;
        percentSum += b.percent; lastAt = Math.max(lastAt, b.at);
      });
      return { hasScore: true, source: "stations",
        percent: round1(percentSum / stations.length),
        score: score, total: total, stationsExamined: stations.length,
        lastAt: lastAt };
    }
    if (+s.examAttempts > 0) {
      return { hasScore: true, source: "stage-exam",
        percent: round1(+s.bestExamPercent || 0),
        score: Math.floor(+s.lastExamScore || 0),
        total: Math.floor(+s.lastExamTotal || 0),
        stationsExamined: 0, lastAt: +s.lastExamAt || 0 };
    }
    return { hasScore: false, source: "none", percent: 0, score: 0,
      total: 0, stationsExamined: 0, lastAt: 0 };
  }
  function studentNameKey(s) { return normalizeAr(s && s.fullName); }
  // ترتيب الطلاب من الأعلى للأقل افتراضيًا. المركز بدرجة الطالب
  // (النسبة) ومراكز مشتركة عند التعادل (1، 2، 2، 4)، وترتيب العرض
  // الثانوي: محطات مخلصة أكتر، محطة حالية أعلى، الاسم أبجديًا.
  // بدائل: recent (آخر نشاط/دخول) وname وstation — والمركز يفضل
  // مركز الدرجة حتى مع البدائل عشان ما يتلخبطش.
  function rankStudents(students, opts) {
    opts = opts || {};
    var rows = (students || []).filter(function (s) {
      return !opts.grade || opts.grade === "all" || s.grade === opts.grade;
    }).map(function (s) {
      var summary = studentScoreSummary(s);
      return { student: s, rank: 0, percent: summary.percent,
        score: summary.score, total: summary.total,
        hasScore: summary.hasScore, source: summary.source,
        stationsExamined: summary.stationsExamined,
        stationCurrent: Math.max(1, Math.floor(+s.stationCurrent || 1)),
        stationDone: Math.max(0, Math.floor(+s.stationDoneCount || 0)),
        recentAt: Math.max(+s.lastLoginAt || 0, summary.lastAt,
                           +s.registeredAt || 0) };
    });
    function scoreKey(r) { return r.hasScore ? r.percent : -1; }
    var byScore = rows.slice().sort(function (a, b) {
      return scoreKey(b) - scoreKey(a) ||
        b.stationDone - a.stationDone ||
        b.stationCurrent - a.stationCurrent ||
        (studentNameKey(a.student) < studentNameKey(b.student) ? -1 :
         studentNameKey(a.student) > studentNameKey(b.student) ? 1 : 0);
    });
    byScore.forEach(function (r, i) {
      r.rank = (i > 0 && scoreKey(r) === scoreKey(byScore[i - 1]))
        ? byScore[i - 1].rank : i + 1;
    });
    var sort = opts.sort || "score";
    if (sort === "recent") {
      rows.sort(function (a, b) {
        return b.recentAt - a.recentAt || a.rank - b.rank;
      });
    } else if (sort === "name") {
      rows.sort(function (a, b) {
        var ka = studentNameKey(a.student), kb = studentNameKey(b.student);
        return ka < kb ? -1 : ka > kb ? 1 : a.rank - b.rank;
      });
    } else if (sort === "station") {
      rows.sort(function (a, b) {
        return b.stationCurrent - a.stationCurrent ||
          b.stationDone - a.stationDone || a.rank - b.rank;
      });
    } else {
      rows = byScore;
    }
    return rows;
  }
  // محاولات طالب في امتحان مستر بعينه داخل جولة النشر الحالية.
  function teacherAttemptsFor(student, exam) {
    if (!student || !exam) return [];
    var since = (typeof exam.publishedAt === "number" && exam.publishedAt > 0)
      ? exam.publishedAt : 0;
    return (Array.isArray(student.stationAttempts)
      ? student.stationAttempts : []).filter(function (a) {
      return a && a.suspicious !== true && a.examType === "teacher" &&
        Math.floor(+a.station || 0) === exam.station &&
        (!a.examId || a.examId === "station-" + exam.station) &&
        (+a.at || 0) >= since && +a.total > 0;
    }).map(function (a) {
      return { station: exam.station, score: Math.floor(+a.score || 0),
        total: Math.floor(+a.total),
        percent: (typeof a.percent === "number")
          ? a.percent : percentOf(+a.score || 0, +a.total),
        passed: a.passed === true, at: +a.at || 0,
        forcedSubmit: a.forcedSubmit === true ||
          a.submitReason === "exit",
        submitReason: typeof a.submitReason === "string"
          ? a.submitReason : "",
        awayMs: Math.max(0, Math.floor(+a.awayMs || 0)),
        submittedOffline: a.submittedOffline === true,
        attemptNo: Math.max(1, Math.floor(+a.attemptNo || 1)) };
    }).sort(function (a, b) { return a.at - b.at; });
  }
  function isCountedStudent(s, excludeEmails) {
    if (!s || s.blocked === true) return false;
    var email = String(s.email || "").trim().toLowerCase();
    return (excludeEmails || []).indexOf(email) === -1;
  }
  // نتائج امتحان مرتبة من الأعلى للأقل (أفضل محاولة لكل طالب) +
  // اللي لسه ما سلّمش. فلترة مرحلة اختيارية فوق مراحل الامتحان.
  function examResultsRanked(students, exam, opts) {
    opts = opts || {};
    var targets = examTargetStages(exam);
    var rows = [], pending = [];
    (students || []).forEach(function (s) {
      if (!isCountedStudent(s, opts.excludeEmails)) return;
      if (targets.length && targets.indexOf(s.grade) === -1) return;
      if (opts.grade && opts.grade !== "all" && s.grade !== opts.grade) return;
      var attempts = teacherAttemptsFor(s, exam);
      if (!attempts.length) { pending.push(s); return; }
      var best = attempts[0];
      attempts.forEach(function (a) {
        if (a.percent > best.percent ||
            (a.percent === best.percent && a.score > best.score)) best = a;
      });
      rows.push({ student: s, rank: 0, percent: round1(best.percent),
        score: best.score, total: best.total, passed: best.passed,
        attempts: attempts.length,
        lastAt: attempts[attempts.length - 1].at,
        stationCurrent: Math.max(1, Math.floor(+s.stationCurrent || 1)) });
    });
    var byScore = rows.slice().sort(function (a, b) {
      return b.percent - a.percent || b.score - a.score ||
        a.lastAt - b.lastAt ||
        (studentNameKey(a.student) < studentNameKey(b.student) ? -1 : 1);
    });
    byScore.forEach(function (r, i) {
      r.rank = (i > 0 && r.percent === byScore[i - 1].percent)
        ? byScore[i - 1].rank : i + 1;
    });
    var sort = opts.sort || "score";
    if (sort === "recent") {
      rows.sort(function (a, b) { return b.lastAt - a.lastAt || a.rank - b.rank; });
    } else if (sort === "name") {
      rows.sort(function (a, b) {
        var ka = studentNameKey(a.student), kb = studentNameKey(b.student);
        return ka < kb ? -1 : ka > kb ? 1 : a.rank - b.rank;
      });
    } else if (sort === "station") {
      rows.sort(function (a, b) {
        return b.stationCurrent - a.stationCurrent || a.rank - b.rank;
      });
    } else {
      rows = byScore;
    }
    pending.sort(function (a, b) {
      var ka = studentNameKey(a), kb = studentNameKey(b);
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    return { rows: rows, pending: pending };
  }
  // تقدم إكمال كل مرحلة مستهدفة: x/y ومتوسط الدرجات وهل وصلت حد
  // الإكمال اللي حدده المالك (الكل افتراضيًا). المحظور وملف المالك
  // القديم ما يتحسبوش في المقام.
  function examStageProgress(students, exam, opts) {
    opts = opts || {};
    var targets = examTargetStages(exam);
    var stages = targets.length ? targets
      : STAGES.map(function (g) { return g.id; });
    var threshold = sanitizeCompletionPercent(exam && exam.completionPercent);
    return stages.map(function (grade) {
      var inStage = (students || []).filter(function (s) {
        return s.grade === grade && isCountedStudent(s, opts.excludeEmails);
      });
      var result = examResultsRanked(inStage, exam,
        { excludeEmails: opts.excludeEmails });
      var done = result.rows.length, total = inStage.length;
      var percentSum = 0;
      result.rows.forEach(function (r) { percentSum += r.percent; });
      return { grade: grade, gradeLabel: stageLabel(grade),
        done: done, total: total,
        percent: total ? Math.round(done / total * 100) : 0,
        avgPercent: done ? round1(percentSum / done) : 0,
        threshold: threshold,
        complete: total > 0 && done / total * 100 >= threshold,
        rows: result.rows, pending: result.pending };
    });
  }
  function attemptKey(student, attempt) {
    return String(student.uid || student.email || "") + ":" +
      attempt.station + ":" + attempt.at + ":" + attempt.attemptNo;
  }
  // توليد إشعارات المالك عند الفحص (فتح التطبيق/تحديث الداشبورد):
  // إكمال مرحلة مرة واحدة لكل جولة نشر وعدد طلاب وحد إكمال، وتسليم
  // جديد اختياريًا. seenAttemptKeys بتتحدث دايمًا حتى لو التسليم
  // مقفول، وأول فحص بيبني خط أساس من غير إغراق بتسليمات قديمة.
  // مفيش دفع فوري والتطبيق مقفول من غير خادم دفع — الإشعار بيظهر
  // أول ما المالك يفتح التطبيق أو يحدّث الداشبورد.
  function generateOwnerNotifications(students, exams, existing, opts) {
    opts = opts || {};
    var now = (typeof opts.now === "number" && opts.now > 0)
      ? opts.now : Date.now();
    var known = {};
    (existing || []).forEach(function (n) { if (n && n.id) known[n.id] = true; });
    var firstCheck = !Array.isArray(opts.seenAttemptKeys);
    var seen = {};
    (opts.seenAttemptKeys || []).forEach(function (k) { seen[k] = true; });
    var fresh = [];
    (exams || []).filter(function (e) { return e && examRevealed(e, now); })
      .forEach(function (exam) {
        examStageProgress(students, exam,
          { excludeEmails: opts.excludeEmails }).forEach(function (p) {
          if (!p.complete) return;
          var id = "complete:station-" + exam.station + ":" + p.grade +
            ":" + (exam.publishedAt || 0) + ":" + p.threshold + ":" + p.total;
          if (known[id]) return;
          known[id] = true;
          fresh.push({ id: id, type: "complete", station: exam.station,
            examTitle: exam.title || ("امتحان المحطة " + exam.station),
            grade: p.grade, gradeLabel: p.gradeLabel,
            done: p.done, total: p.total, avgPercent: p.avgPercent,
            threshold: p.threshold, at: now, read: false,
            title: "مرحلة " + p.gradeLabel + " خلّصت امتحانها",
            body: "«" + (exam.title || ("امتحان المحطة " + exam.station)) +
              "» — " + p.gradeLabel + ": سلّم " + p.done + " من " +
              p.total + " طالب، ومتوسط الدرجات " + p.avgPercent + "٪." });
        });
        (students || []).forEach(function (s) {
          if (!isCountedStudent(s, opts.excludeEmails)) return;
          if (!examVisibleToStage(exam, s.grade)) return;
          teacherAttemptsFor(s, exam).forEach(function (a) {
            var key = attemptKey(s, a);
            var isNew = !seen[key];
            seen[key] = true;
            if (firstCheck || !isNew || opts.notifyEachSubmission !== true) {
              return;
            }
            var id = "submission:" + key;
            if (known[id]) return;
            known[id] = true;
            fresh.push({ id: id, type: "submission", station: exam.station,
              examTitle: exam.title || ("امتحان المحطة " + exam.station),
              grade: s.grade, gradeLabel: stageLabel(s.grade),
              studentName: s.fullName || "", done: 0, total: 0,
              avgPercent: round1(a.percent), threshold: 0,
              at: now, read: false,
              title: "تسليم جديد في «" +
                (exam.title || ("امتحان المحطة " + exam.station)) + "»",
              body: (s.fullName || "طالب") + " (" + stageLabel(s.grade) +
                ") سلّم وجاب " + a.score + " من " + a.total +
                " (" + round1(a.percent) + "٪)." });
          });
        });
      });
    return { notifications: fresh,
      seenAttemptKeys: Object.keys(seen).slice(-2000) };
  }
  function sanitizeOwnerNotifications(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (n) {
      if (!n || typeof n.id !== "string" || !n.id || seen[n.id]) return;
      seen[n.id] = true;
      out.push({ id: n.id.slice(0, 200),
        type: n.type === "submission" ? "submission" : "complete",
        station: Math.max(0, Math.min(100, Math.floor(+n.station || 0))),
        examTitle: String(n.examTitle || "").slice(0, 120),
        grade: isStage(n.grade) ? n.grade : "",
        gradeLabel: String(n.gradeLabel || stageLabel(n.grade)).slice(0, 40),
        studentName: String(n.studentName || "").slice(0, 120),
        done: Math.max(0, Math.floor(+n.done || 0)),
        total: Math.max(0, Math.floor(+n.total || 0)),
        avgPercent: round1(+n.avgPercent || 0),
        threshold: Math.max(0, Math.floor(+n.threshold || 0)),
        at: (typeof n.at === "number" && n.at > 0) ? n.at : 0,
        read: n.read === true,
        title: String(n.title || "").slice(0, 160),
        body: String(n.body || "").slice(0, 320) });
    });
    return out.sort(function (a, b) { return b.at - a.at; }).slice(0, 100);
  }

  var Pure = { STAGES: STAGES, GOVERNORATES: GOVERNORATES,
    stageLabel: stageLabel, normalizeCode: normalizeCode,
    adminEmails: adminEmails, isAdminEmail: isAdminEmail,
    parseValue: parseValue, parseStudentDoc: parseStudentDoc,
    safePhotoUrl: safePhotoUrl, verifyAttempt: verifyAttempt,
    parseAttemptDoc: parseAttemptDoc, mergeAttemptDocs: mergeAttemptDocs,
    filterStudents: filterStudents, computeStats: computeStats,
    studentsToCsv: studentsToCsv,
    parseManualQuestions: parseManualQuestions,
    manualQuestionsToText: manualQuestionsToText,
    fsValue: fsValue, teacherExamFields: teacherExamFields,
    parseTeacherExamDoc: parseTeacherExamDoc,
    WORD_EDIT_LIMITS: WORD_EDIT_LIMITS, parseWordEditId: parseWordEditId,
    sanitizeWordEdit: sanitizeWordEdit, sanitizeWordEdits: sanitizeWordEdits,
    parseWordEditDoc: parseWordEditDoc, catalogWords: catalogWords,
    searchEditableWords: searchEditableWords,
    validateWordEdit: validateWordEdit, wordEditFields: wordEditFields,
    wordEditHistoryFields: wordEditHistoryFields,
    sanitizeTargetStages: sanitizeTargetStages,
    sanitizeCompletionPercent: sanitizeCompletionPercent,
    examTargetStages: examTargetStages,
    examVisibleToStage: examVisibleToStage,
    examRevealed: examRevealed, examRevealLabel: examRevealLabel,
    attemptSubmitLabel: attemptSubmitLabel,
    sealTeacherExam: sealTeacherExam,
    sealedExamFields: sealedExamFields,
    targetStagesLabel: targetStagesLabel,
    nextPublishedAt: nextPublishedAt,
    sanitizeAnnouncement: sanitizeAnnouncement,
    sanitizeAnnouncements: sanitizeAnnouncements,
    announcementFromDoc: announcementFromDoc,
    announcementFields: announcementFields,
    examAnnouncement: examAnnouncement,
    studentScoreSummary: studentScoreSummary,
    rankStudents: rankStudents,
    teacherAttemptsFor: teacherAttemptsFor,
    examResultsRanked: examResultsRanked,
    examStageProgress: examStageProgress,
    generateOwnerNotifications: generateOwnerNotifications,
    sanitizeOwnerNotifications: sanitizeOwnerNotifications };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Pure;
    return;
  }

  // ---------- واجهة الداشبورد ----------
  var CONFIG = (typeof KONOZ_CONFIG !== "undefined") ? KONOZ_CONFIG : {};
  var students = [];
  var selectedUid = "";
  var authUser = null, idToken = "";
  // ---- v1.0: إشعارات مالك + ترتيب + توجيه مراحل (داشبورد الويب) ----
  var studentsLoaded = false, examsLoaded = false;
  var studentSort = "score";
  var seTargets = [];
  var announcements = [], annTargets = [];
  var resultsStation = 0, resultsGrade = "all", resultsSort = "score";
  var NOTIF_KEY = "konoz_owner_notifications_v1";
  function loadNotifStore() {
    try {
      var raw = JSON.parse(localStorage.getItem(NOTIF_KEY) || "null");
      if (raw && typeof raw === "object") {
        return { notifications: sanitizeOwnerNotifications(raw.notifications),
          notifyEachSubmission: raw.notifyEachSubmission === true,
          seenAttemptKeys: Array.isArray(raw.seenAttemptKeys)
            ? raw.seenAttemptKeys.filter(function (k) {
                return typeof k === "string"; }).slice(-2000)
            : null };
      }
    } catch (e) { /* مخزن تالف */ }
    return { notifications: [], notifyEachSubmission: false,
             seenAttemptKeys: null };
  }
  var notifStore = loadNotifStore();
  function saveNotifStore() {
    try { localStorage.setItem(NOTIF_KEY, JSON.stringify(notifStore)); }
    catch (e) { /* تجاهل */ }
  }
  function unreadCount() {
    return notifStore.notifications.filter(function (n) {
      return !n.read;
    }).length;
  }
  function renderNotifBadge() {
    var count = unreadCount();
    ["#notif-badge", "#notif-badge-2", "#notif-badge-3"].forEach(function (sel) {
      var badge = $(sel);
      if (badge) { badge.hidden = !count; badge.textContent = count; }
    });
    renderOverview();
  }
  // نظرة سريعة: أهم 4 أرقام، وكل بطاقة توديك لمكانها بدوسة.
  function renderOverview() {
    var grid = $("#overview-grid");
    if (!grid) return;
    var exams = (typeof stationExams !== "undefined" &&
                 Array.isArray(stationExams)) ? stationExams : [];
    var published = exams.filter(function (e) { return e.published; });
    var submissions = 0, percentSum = 0;
    if (studentsLoaded) {
      published.forEach(function (exam) {
        examStageProgress(students, exam,
          { excludeEmails: adminEmails(CONFIG) }).forEach(function (pr) {
          submissions += pr.done;
          percentSum += pr.avgPercent * pr.done;
        });
      });
    }
    var avg = submissions ? Math.round(percentSum / submissions * 10) / 10 : 0;
    var unread = unreadCount();
    var cards = [
      { num: studentsLoaded ? students.length : "…", label: "طالب مسجل",
        sub: studentsLoaded
          ? computeStats(students, Date.now()).newWeek + " جدد آخر أسبوع"
          : "جاري التحميل…", target: "#students-card", hero: true },
      { num: examsLoaded ? published.length : "…", label: "امتحان منشور",
        sub: examsLoaded
          ? (exams.length - published.length) + " مسودة"
          : "جاري التحميل…", target: "#station-exams-card" },
      { num: studentsLoaded && examsLoaded ? submissions : "…",
        label: "تسليم امتحان مستر",
        sub: submissions ? "متوسط الدرجات " + avg + "٪" : "لسه مفيش تسليمات",
        target: "#station-exams-card" },
      { num: unread, label: "إشعار غير مقروء",
        sub: unread ? "دوس عشان تشوفهم" : "كله مقروء ✓",
        target: "#notifications-card", alert: unread > 0 }
    ];
    grid.innerHTML = cards.map(function (c) {
      return '<button type="button" class="overview-card' +
        (c.hero ? " overview-hero" : "") + (c.alert ? " overview-alert" : "") +
        '" data-overview-target="' + c.target + '">' +
        '<span class="ov-num">' + esc(c.num) + "</span>" +
        '<span class="ov-label">' + esc(c.label) + "</span>" +
        '<span class="ov-sub">' + esc(c.sub) + "</span></button>";
    }).join("");
    grid.querySelectorAll("[data-overview-target]").forEach(function (b) {
      b.addEventListener("click", function () {
        goTo(b.getAttribute("data-overview-target"));
      });
    });
    stagger(grid);
  }
  function showBrowserNotification(n) {
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        var notif = new Notification(n.title, { body: n.body, tag: n.id });
        notif.onclick = function () {
          window.focus();
          openExamResults(n.station, n.grade);
        };
      }
    } catch (e) { /* مركز الإشعارات هو الأساس */ }
  }
  function processNotifications() {
    if (!studentsLoaded || !examsLoaded) return;
    var result = generateOwnerNotifications(
      students, stationExams, notifStore.notifications, {
        now: Date.now(),
        notifyEachSubmission: notifStore.notifyEachSubmission,
        seenAttemptKeys: notifStore.seenAttemptKeys,
        excludeEmails: adminEmails(CONFIG) });
    notifStore.seenAttemptKeys = result.seenAttemptKeys;
    if (result.notifications.length) {
      notifStore.notifications = sanitizeOwnerNotifications(
        result.notifications.concat(notifStore.notifications));
      result.notifications.slice(0, 5).forEach(showBrowserNotification);
    }
    saveNotifStore();
    renderNotifBadge();
    renderNotifications();
  }
  function openExamResults(station, grade) {
    if (station >= 1 && station <= 100) resultsStation = station;
    resultsGrade = grade && isStage(grade) ? grade : "all";
    resultsSort = "score";
    renderExamResults();
    var panel = $("#station-exam-results");
    if (panel && panel.scrollIntoView) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function renderNotifications() {
    var el = $("#notifications-list");
    if (!el) return;
    var toggle = $("#notify-each");
    if (toggle) toggle.checked = notifStore.notifyEachSubmission;
    var list = notifStore.notifications;
    el.innerHTML = list.length ? list.map(function (n) {
      return '<button type="button" class="notif-row' +
        (n.read ? "" : " unread") + '" data-notif="' + esc(n.id) + '">' +
        '<span class="notif-main"><strong>' + esc(n.title) + "</strong>" +
        "<span>" + esc(n.body) + "</span>" +
        '<span class="muted small">' + esc(fmtDate(n.at)) +
        (n.read ? "" : " · جديد") + "</span></span>" +
        '<span class="tag ' +
        (n.type === "complete" ? "tag-active" : "tag-progress") + '">' +
        (n.type === "complete" ? "إكمال مرحلة" : "تسليم") +
        "</span></button>";
    }).join("")
      : '<p class="muted">لسه مفيش إشعارات. لما مرحلة مستهدفة تخلّص ' +
        "امتحان منشور هيوصلك إشعار هنا، ودوسه يفتح النتائج مرتبة.</p>";
    el.querySelectorAll("[data-notif]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-notif"), found = null;
        notifStore.notifications.forEach(function (n) {
          if (n.id === id) { n.read = true; found = n; }
        });
        saveNotifStore();
        renderNotifBadge();
        renderNotifications();
        if (found) openExamResults(found.station, found.grade);
      });
    });
  }
  function examProgressHtml(exam) {
    if (!exam.published) {
      return '<div class="muted small">مسودة — انشره عشان يظهر تقدم المراحل.</div>';
    }
    var progress = examStageProgress(students, exam,
      { excludeEmails: adminEmails(CONFIG) });
    return '<div class="exam-progress">' + progress.map(function (pr) {
      return '<div class="progress-row"><span>' + esc(pr.gradeLabel) +
        ": <strong>" + pr.done + "/" + pr.total + "</strong> سلّموا" +
        (pr.done ? " · متوسط " + pr.avgPercent + "٪" : "") +
        (pr.complete ? " · اكتملت ✓" : "") +
        '</span><div class="bar-track"><div class="bar-fill" data-w="' +
        pr.percent + '"></div></div><strong>' + pr.percent +
        "٪</strong></div>";
    }).join("") + "</div>";
  }
  function renderExamResults() {
    var el = $("#station-exam-results");
    if (!el) return;
    var exam = null;
    stationExams.forEach(function (e) {
      if (e.station === resultsStation) exam = e;
    });
    if (!exam) { el.innerHTML = ""; return; }
    var result = examResultsRanked(students, exam, {
      grade: resultsGrade, sort: resultsSort,
      excludeEmails: adminEmails(CONFIG) });
    var progress = examStageProgress(students, exam,
      { excludeEmails: adminEmails(CONFIG) });
    var targets = examTargetStages(exam);
    var gradeOptions = ['<option value="all"' +
      (resultsGrade === "all" ? " selected" : "") +
      ">كل المراحل المستهدفة</option>"]
      .concat((targets.length ? targets
        : STAGES.map(function (g) { return g.id; })).map(function (g) {
        return '<option value="' + g + '"' +
          (resultsGrade === g ? " selected" : "") + ">" +
          esc(stageLabel(g)) + "</option>";
      })).join("");
    el.innerHTML =
      '<div class="results-box"><h3>نتائج «' + esc(exam.title || "") +
      "» — " + esc(stationTitle(exam.station)) + "</h3>" +
      '<p class="muted small">موجه لـ: ' + esc(targetStagesLabel(exam)) +
      " · مرتبة من الأعلى للأقل بالدرجة (أفضل محاولة لكل طالب، " +
      "والتعادل مركز مشترك). " +
      progress.map(function (pr) {
        return esc(pr.gradeLabel) + ": " + pr.done + "/" + pr.total +
          (pr.done ? " (متوسط " + pr.avgPercent + "٪)" : "");
      }).join(" · ") + "</p>" +
      '<div class="filters">' +
      '<select id="results-grade" aria-label="فلترة النتائج بالمرحلة">' +
      gradeOptions + "</select>" +
      '<select id="results-sort" aria-label="ترتيب النتائج">' +
      [["score", "الأعلى درجة"], ["recent", "الأحدث تسليمًا"],
       ["name", "الاسم"], ["station", "المحطة الحالية"]].map(function (o) {
        return '<option value="' + o[0] + '"' +
          (resultsSort === o[0] ? " selected" : "") + ">" + o[1] +
          "</option>";
      }).join("") + "</select></div>" +
      (result.rows.length
        ? '<div class="table-wrap"><table class="mini-table"><thead><tr>' +
          "<th>المركز</th><th>الطالب</th><th>المرحلة</th><th>الدرجة</th>" +
          "<th>النسبة</th><th>المحطة</th><th>محاولات</th><th>آخر تسليم</th>" +
          "</tr></thead><tbody>" +
          result.rows.map(function (r) {
            return '<tr' + (r.rank <= 3 ? ' class="top-rank"' : "") +
              '><td><span class="rank-badge' +
              (r.rank <= 3 ? " rank-" + r.rank : "") + '">' + r.rank +
              "</span></td><td>" +
              esc(r.student.fullName || "طالب") +
              ' <span class="muted small" dir="ltr">' +
              esc(r.student.studentCode || "") + "</span></td><td>" +
              esc(r.student.gradeLabel || stageLabel(r.student.grade)) +
              "</td><td><strong>" + r.score + " من " + r.total +
              "</strong></td><td>" + r.percent + "٪ " +
              (r.passed ? "ناجح ✓" : "راسب") + "</td><td>" +
              r.stationCurrent + "</td><td>" + r.attempts + "</td><td>" +
              esc(fmtDate(r.lastAt)) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : '<p class="muted">لسه مفيش تسليمات في النطاق ده.</p>') +
      (result.pending.length
        ? '<p class="muted small">لسه ما سلّمش (' + result.pending.length +
          "): " + result.pending.map(function (s) {
            return esc(s.fullName || "طالب") + " (" +
              esc(s.gradeLabel || stageLabel(s.grade)) + ")";
          }).join("، ") + "</p>"
        : '<p class="muted small">كل المستهدفين في النطاق ده سلّموا ✓</p>') +
      "</div>";
    $("#results-grade").addEventListener("change", function () {
      resultsGrade = this.value;
      renderExamResults();
    });
    $("#results-sort").addEventListener("change", function () {
      resultsSort = this.value;
      renderExamResults();
    });
  }
  function renderSeTargets() {
    var box = $("#se-targets");
    if (!box) return;
    var targets = sanitizeTargetStages(seTargets);
    box.innerHTML =
      '<button type="button" class="chip' + (!targets.length ? " active" : "") +
      '" data-se-target="all">كل المراحل</button>' +
      STAGES.map(function (g) {
        return '<button type="button" class="chip' +
          (targets.indexOf(g.id) !== -1 ? " active" : "") +
          '" data-se-target="' + g.id + '">' + esc(g.label) + "</button>";
      }).join("");
    box.querySelectorAll("[data-se-target]").forEach(function (b) {
      b.addEventListener("click", function () {
        var value = b.getAttribute("data-se-target");
        if (value === "all") {
          seTargets = [];
        } else {
          var next = sanitizeTargetStages(seTargets);
          var idx = next.indexOf(value);
          if (idx === -1) next.push(value); else next.splice(idx, 1);
          seTargets = sanitizeTargetStages(next);
        }
        renderSeTargets();
      });
    });
    var note = $("#se-targets-note");
    if (note) {
      note.textContent = targets.length
        ? "الامتحان هيظهر بس لطلاب: " +
          targetStagesLabel({ targetStages: targets }) +
          ". باقي المراحل ما تشوفوش وتاخد الامتحان الذكي في المحطة."
        : "الامتحان هيظهر لكل المراحل الست.";
    }
  }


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
    return isNaN(d.getTime()) ? v : d.toLocaleString('ar-EG',{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'});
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

  function toast(msg, type) {
    var t = $("#toast");
    if (!type) {
      type = /معرفناش|فشل|مفيش طالب|اكتب الاسم|مش من إيميلات/.test(msg)
        ? "error" : "success";
    }
    t.className = "toast toast-" + type;
    t.innerHTML = '<span class="toast-icon" aria-hidden="true">' +
      (type === "error" ? "!" : "✓") + "</span><span>" + esc(msg) + "</span>";
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.hidden = true; }, 4200);
  }
  // تأكيد أنيق بدل confirm المتصفح: يرجع Promise<boolean>.
  var confirmResolve = null;
  function confirmDialog(opts) {
    opts = opts || {};
    var modal = $("#confirm-modal");
    $("#confirm-title").textContent = opts.title || "متأكد؟";
    $("#confirm-text").textContent = opts.text || "";
    var ok = $("#confirm-ok");
    ok.textContent = opts.confirmLabel || "أيوه، كمّل";
    ok.className = "btn " + (opts.danger === false ? "btn-gold" : "btn-danger");
    modal.hidden = false;
    $("#confirm-cancel").focus();
    return new Promise(function (resolve) {
      confirmResolve = resolve;
    });
  }
  function closeConfirm(result) {
    $("#confirm-modal").hidden = true;
    if (confirmResolve) { var r = confirmResolve; confirmResolve = null; r(result); }
  }
  function setBusy(btn, busy, busyLabel) {
    if (!btn) return;
    if (busy) {
      if (!btn.getAttribute("data-label")) {
        btn.setAttribute("data-label", btn.textContent);
      }
      btn.disabled = true;
      btn.classList.add("is-busy");
      if (busyLabel) btn.textContent = busyLabel;
    } else {
      btn.disabled = false;
      btn.classList.remove("is-busy");
      var label = btn.getAttribute("data-label");
      if (label) { btn.textContent = label; btn.removeAttribute("data-label"); }
    }
  }
  function goTo(sel, focusSel) {
    var el = $(sel);
    if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth",
                        block: "start" });
    if (focusSel) {
      setTimeout(function () {
        var f = $(focusSel);
        if (f) f.focus({ preventScroll: true });
      }, reducedMotion() ? 0 : 450);
    }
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
  // v2.8: توكن جديد من Firebase SDK عند كل طلب (بيتجدد لوحده قبل
  // انتهائه)، وإعادة محاولة واحدة بتوكن قسري عند 401 بدل ما المدير
  // يعيد تحميل الداشبورد. 403 تفضل خطأ صلاحية واضح للمستدعي.
  function fsFetch(path, opts) {
    opts = opts || {};
    function attempt(forceRefresh) {
      var tokenPromise = (authUser && authUser.getIdToken)
        ? authUser.getIdToken(forceRefresh === true)
        : Promise.resolve(idToken);
      return tokenPromise.then(function (token) {
        idToken = token || idToken;
        var o = Object.assign({}, opts);
        o.headers = Object.assign(
          { "Authorization": "Bearer " + idToken }, opts.headers || {});
        return fetch(fsBase() + path, o);
      });
    }
    return attempt(false).then(function (r) {
      if (r.status === 401 && authUser) return attempt(true);
      return r;
    });
  }
  function loadStudents() {
    $("#students-status").innerHTML =
      '<span class="spinner" aria-hidden="true"></span> جاري تحميل الطلاب…';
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
      studentsLoaded = true;
      mergeAttemptDocs(students, attemptDocs, stationExams,
        catalogWords(stationCatalog(), wordEdits));
      renderAll();
      renderStationExams();
      renderExamResults();
      processNotifications();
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
  function filtersActive() {
    var f = currentFilters();
    return !!(f.query.trim() || f.grade !== "all" ||
              f.governorate !== "all" || f.status !== "all");
  }
  function syncFilterUi() {
    var clear = $("#clear-filters");
    if (clear) clear.hidden = !filtersActive();
    var grade = $("#filter-grade").value;
    document.querySelectorAll("[data-grade-chip]").forEach(function (chip) {
      var active = chip.getAttribute("data-grade-chip") === grade;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }
  function clearFilters() {
    $("#search").value = "";
    $("#filter-grade").value = "all";
    $("#filter-gov").value = "all";
    $("#filter-status").value = "all";
    renderTable();
    toast("اتمسحت الفلاتر، وكل الطلاب ظاهرين.", "success");
  }
  function renderTable() {
    var filtered = filterStudents(students, currentFilters());
    var list = rankStudents(filtered, { sort: studentSort });
    syncFilterUi();
    $("#result-count").textContent = "الظاهر: " + list.length +
      " من " + students.length + " طالب · مرتبين " +
      (studentSort === "score"
        ? "من الأعلى للأقل بالدرجة (متوسط أفضل محطات، والتعادل مركز مشترك)"
        : "حسب اختيارك، وعمود المركز هو مركز الدرجة");
    var body = $("#students-body");
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="10"><div class="empty-state">' +
        '<div class="empty-icon" aria-hidden="true">⌕</div>' +
        "<strong>مفيش طلاب مطابقين</strong>" +
        "<span>جرّب كلمة بحث تانية، أو امسح الفلاتر وارجع لكل الطلاب.</span>" +
        '<button type="button" class="btn btn-gold" data-clear-filters>' +
        "مسح الفلاتر وعرض الكل</button></div></td></tr>";
      var clearBtn = body.querySelector("[data-clear-filters]");
      if (clearBtn) clearBtn.addEventListener("click", clearFilters);
      return;
    }
    body.innerHTML = list.map(function (row) {
      var s = row.student;
      return '<tr data-uid="' + esc(s.uid) + '" class="' +
        (s.uid === selectedUid ? "selected " : "") +
        (row.rank <= 3 && row.hasScore ? "top-rank" : "") + '">' +
        '<td><span class="rank-badge' +
        (row.rank <= 3 && row.hasScore ? " rank-" + row.rank : "") + '">' +
        row.rank + "</span>" +
        (row.rank <= 3 && row.hasScore
          ? '<div class="rank-medal">' +
            ["الأول", "التاني", "التالت"][row.rank - 1] + "</div>" : "") +
        "</td>" +
        '<td><div class="student-cell">' +
        (s.photo ? '<img src="' + esc(s.photo) + '" alt="">'
                 : '<span class="avatar">' + esc((s.fullName || "ط").charAt(0)) + "</span>") +
        '<div class="student-cell-main"><strong class="student-cell-name">' +
        esc(s.fullName || "—") + "</strong>" +
        '<div class="student-cell-email" dir="ltr" title="' +
        esc(s.email || "") + '">' + esc(s.email || "") +
        "</div></div></div></td>" +
        '<td><span class="code-chip" dir="ltr">' + esc(s.studentCode || "—") + "</span></td>" +
        "<td>" + esc(s.gradeLabel || stageLabel(s.grade)) + "</td>" +
        "<td>" + esc([s.governorate, s.city].filter(Boolean).join(" · ") || "—") + "</td>" +
        "<td>الدرجة: <strong>" +
        (row.hasScore
          ? row.percent + "٪" + (row.total
              ? " (" + row.score + " من " + row.total + ")" : "")
          : "لسه ما امتحنش") +
        "</strong><br>الحالية: <strong>" + (s.stationCurrent || 1) +
        "</strong> · خلّص " +
        (s.stationDoneCount || 0) +
        (s.stationAttemptsCount
          ? " · آخر " + (s.stationLastPercent || 0) + "٪ (" +
            s.stationAttemptsCount + " محاولة)"
          : " · لسه ما امتحنش محطات") +
        (row.hasScore
          ? '<div class="bar-track score-bar"><div class="bar-fill' +
            (row.percent >= 70 ? " green" : "") + '" data-w="' +
            Math.max(0, Math.min(100, Math.round(row.percent || 0))) +
            '"></div></div>' : "") + "</td>" +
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
    animateBars(body);
  }
  function homeworkLabel(id) {
    var parts = String(id).split("-");
    var kind = parts[parts.length - 1];
    return (kind === "lesson" ? "واجب الدرس" : kind === "words" ? "واجب الكلمات" : id) +
      " (" + stageLabel(parts[1] || "") + ")";
  }
  var studentDetailTab = "data";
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
      '<div class="detail-email" dir="ltr" title="' + esc(s.email || "") +
      '">' + esc(s.email || "") + "</div>" +
      '<span class="code-chip" dir="ltr">' + esc(s.studentCode || "لسه ما صدرش كود") + "</span> " +
      (s.blocked ? '<span class="tag tag-blocked">محظور</span>'
                 : '<span class="tag tag-active">نشط</span>') +
      "</div></div>" +
      '<div class="detail-tabs" role="tablist" aria-label="أقسام صفحة الطالب">' +
      [["data", "بيانات"], ["scores", "الدرجات"], ["homework", "الواجبات"],
       ["progress", "المحطات والقواعد"], ["admin", "تحكم المدير"]]
        .map(function (t) {
          return '<button type="button" role="tab" class="detail-tab' +
            (studentDetailTab === t[0] ? " active" : "") +
            '" data-detail-tab="' + t[0] + '" aria-selected="' +
            (studentDetailTab === t[0] ? "true" : "false") + '">' +
            t[1] + "</button>";
        }).join("") + "</div>" +
      '<div class="detail-panel" data-detail-panel="data"' +
      (studentDetailTab === "data" ? "" : " hidden") + ">" +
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
      detailItem("درس القواعد الحالي", s.grammarCurrent || 1) +
      detailItem("محطة Practise الحالية", s.grammarPracticeCurrent || 1) +
      detailItem("Practise خلّصها", (s.grammarPracticeDoneCount || 0) + " من " + (s.grammarPracticeTotal || 35)) +
      detailItem("مراحل قواعد خلّصها", (s.grammarDoneCount || 0) + " من " + (s.grammarTotal || 0)) +
      detailItem("محاولات قواعد", s.grammarAttemptsCount || 0) +
      detailItem("آخر درجة قواعد", s.grammarAttemptsCount ? (s.grammarLastPercent || 0) + "٪" : "—") +
      detailItem("سلسلة المذاكرة", (s.streakDays || 0) + " يوم") +
      detailItem("هدف اليوم", (s.todayActivity || 0) + " من " + (s.dailyGoal || 0) + " نشاط") +
      detailItem("في بنك أخطائي", s.mistakesCount || 0) +
      detailItem("كلمات مفضلة", s.favoritesCount || 0) +
      "</div>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' +
      (s.masteryPercent || 0) + '"></div></div></div>' +

      '<div class="detail-panel" data-detail-panel="scores"' +
      (studentDetailTab === "scores" ? "" : " hidden") + ">" +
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
        : "") + "</div>" +

      '<div class="detail-panel" data-detail-panel="progress"' +
      (studentDetailTab === "progress" ? "" : " hidden") + ">" +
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
      "<h3>مراحل القواعد وPractise</h3>" +
      "<p>الدرس الحالي: <strong>" + (s.grammarCurrent || 1) +
      "</strong> · محطة Practise الحالية: <strong>" + (s.grammarPracticeCurrent || 1) +
      "</strong> · دروس خلّصها: <strong>" + (s.grammarLessonsDoneCount || 0) + "/" + (s.grammarLessonsTotal || 83) +
      "</strong> · Practise خلّصها: <strong>" + (s.grammarPracticeDoneCount || 0) + "/" + (s.grammarPracticeTotal || 35) +
      "</strong> · خلّص: <strong>" + (s.grammarDoneCount || 0) + " من " +
      (s.grammarTotal || 0) + " مرحلة</strong> · محاولات: <strong>" +
      (s.grammarAttemptsCount || 0) + "</strong>" +
      (s.grammarAttemptsCount
        ? " · آخر محاولة: " + (s.grammarLastPercent || 0) + "٪" : "") +
      (s.grammarAdminUnlock
        ? " · مفتوح له لحد مرحلة " + s.grammarAdminUnlock + " من المدير" : "") +
      (s.grammarPassPercent
        ? " · حد نجاحه الخاص: " + s.grammarPassPercent + "٪" : "") + "</p>" +
      grammarAttemptsHtml(s) +
      '<div class="station-admin-grid">' +
      '<div><label class="field-label" for="grammar-unlock">فتح دروس قواعد لحد درس رقم</label>' +
      '<input id="grammar-unlock" type="number" min="0" max="200" value="' +
      (s.grammarAdminUnlock || 0) + '"></div>' +
      '<div><label class="field-label" for="practice-unlock">فتح محطات Practise لحد محطة رقم (الأولى مفتوحة أصلًا)</label>' +
      '<input id="practice-unlock" type="number" min="0" max="100" value="' +
      (s.grammarPracticeAdminUnlock || 0) + '"></div>' +
      '<div><label class="field-label" for="grammar-pass">حد نجاح قواعد خاص ٪ (0 = الافتراضي 70)</label>' +
      '<input id="grammar-pass" type="number" min="0" max="100" value="' +
      (s.grammarPassPercent || 0) + '"></div></div>' +
      '<div class="actions">' +
      '<button class="btn btn-gold" id="grammar-admin-save">حفظ تحكم القواعد</button>' +
      '<button class="btn btn-danger" id="grammar-reset">تصفير تقدم القواعد</button>' +
      "</div></div>" +

      '<div class="detail-panel" data-detail-panel="homework"' +
      (studentDetailTab === "homework" ? "" : " hidden") + ">" +
      "<h3>الواجبات</h3>" +
      "<p>اتسلّم: <strong>" + (s.homeworkSubmitted || 0) + " من " +
      (s.homeworkTotal || 0) + "</strong></p>" +
      (Object.keys(hw).length
        ? "<ul class='hw-list'>" + Object.keys(hw).map(function (id) {
            return "<li>" + esc(homeworkLabel(id)) + ": <strong>" +
              (hw[id] === "submitted" ? "اتسلّم ✓" : "جاري") + "</strong></li>";
          }).join("") + "</ul>"
        : "<p>مفيش حالة واجبات محفوظة لسه.</p>") + "</div>" +

      '<div class="detail-panel" data-detail-panel="admin"' +
      (studentDetailTab === "admin" ? "" : " hidden") + ">" +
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
      "</div></div></div>";
    animateBars(panel);
    panel.querySelectorAll("[data-detail-tab]").forEach(function (tab) {
      tab.addEventListener("click", function () {
        studentDetailTab = tab.getAttribute("data-detail-tab");
        panel.querySelectorAll("[data-detail-tab]").forEach(function (t) {
          var active = t === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });
        panel.querySelectorAll("[data-detail-panel]").forEach(function (pn) {
          var show = pn.getAttribute("data-detail-panel") === studentDetailTab;
          pn.hidden = !show;
          if (show) {
            pn.classList.remove("anim-in");
            void pn.offsetWidth;
            pn.classList.add("anim-in");
            animateBars(pn);
          }
        });
      });
    });
    panel.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth",
                           block: "start" });
    $("#station-admin-save").addEventListener("click", function () {
      saveStationAdmin(s);
    });
    $("#station-reset").addEventListener("click", function () {
      resetStationProgress(s);
    });
    $("#grammar-admin-save").addEventListener("click", function () {
      saveGrammarAdmin(s);
    });
    $("#grammar-reset").addEventListener("click", function () {
      resetGrammarProgress(s);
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
          (a.passed ? "ناجح ✓" : "راسب") +
          (attemptSubmitLabel(a)
            ? '<div class="muted small">' +
              esc(attemptSubmitLabel(a)) + "</div>" : "") +
          (a.verifyStatus === "verified"
            ? '<div class="muted small">متحقق ✓</div>'
            : a.suspicious
              ? '<div class="muted small">مشبوهة: الدرجة لا تطابق الإجابات</div>'
              : a.verifyStatus === "legacy"
                ? '<div class="muted small">قبل نظام التحقق</div>' : "") +
          "</td><td>" +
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
    confirmDialog({ title: "تصفير تقدم المحطات؟",
      text: "تصفير تقدم محطات " + (s.fullName || "الطالب") +
        " هيمسح محاولاته ودرجات محطاته ويرجع للمحطة الأولى أول ما يفتح التطبيق.",
      confirmLabel: "أيوه، صفّر التقدم" }).then(function (ok) {
      if (!ok) return;
    // v2.8 تصفير حقيقي يمسح محاولات append-only كمان (للمدير بس).
    var delChain = Promise.resolve();
    (s.stationAttempts || []).forEach(function (a) {
      if (!a.id) return;
      delChain = delChain.then(function () {
        return fsFetch("/students/" + encodeURIComponent(s.uid) +
          "/attempts/" + encodeURIComponent(a.id), { method: "DELETE" });
      });
    });
    delChain.then(function () { return patchStudent(s.uid, {
      stationResetAt: { timestampValue: new Date().toISOString() },
      stationAdminUnlock: { integerValue: "0" },
      stationCurrent: { integerValue: "1" },
      stationDoneCount: { integerValue: "0" },
      stationAttemptsCount: { integerValue: "0" },
      stationLastPercent: { integerValue: "0" },
      stationDone: { arrayValue: { values: [] } },
      stationAttempts: { arrayValue: { values: [] } }
    }); }).then(function () {
      toast("اتصفّر تقدم محطات " + (s.fullName || "الطالب") + ".");
      return loadStudents();
    }).then(function () { selectStudent(s.uid); })
      .catch(function () { toast("معرفناش نصفّر تقدم المحطات. جرّب تاني."); });
    });
  }

  function grammarAttemptsHtml(s) {
    var list = Array.isArray(s.grammarAttempts)
      ? s.grammarAttempts.slice().reverse() : [];
    if (!list.length) return "<p>لسه ما حلّش مراحل قواعد.</p>";
    return '<div class="table-wrap"><table class="mini-table"><thead><tr>' +
      "<th>المرحلة</th><th>الدرجة</th><th>النتيجة</th><th>التاريخ</th>" +
      "</tr></thead><tbody>" + list.slice(0, 30).map(function (a) {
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
          "</td><td>" + esc(fmtDate(a.at)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function saveGrammarAdmin(s) {
    var unlock = Math.max(0, Math.min(200,
      Math.floor(+$("#grammar-unlock").value || 0)));
    var pass = Math.max(0, Math.min(100,
      Math.floor(+$("#grammar-pass").value || 0)));
    var punlock = Math.max(0, Math.min(100,
      Math.floor(+(($("#practice-unlock") || {}).value) || 0)));
    patchStudent(s.uid, {
      grammarAdminUnlock: { integerValue: String(unlock) },
      grammarPracticeAdminUnlock: { integerValue: String(punlock) },
      grammarPassPercent: { integerValue: String(pass) }
    }).then(function () {
      toast("اتحفظ تحكم قواعد " + (s.fullName || "الطالب") +
            "، وهيتطبق أول ما يفتح التطبيق.");
      return loadStudents();
    }).then(function () { selectStudent(s.uid); })
      .catch(function () { toast("معرفناش نحفظ تحكم القواعد. جرّب تاني."); });
  }
  function resetGrammarProgress(s) {
    confirmDialog({ title: "تصفير تقدم القواعد؟",
      text: "تصفير تقدم قواعد " + (s.fullName || "الطالب") +
        " هيمسح محاولات مراحل القواعد ويرجع للدرس الأول أول ما يفتح التطبيق.",
      confirmLabel: "أيوه، صفّر التقدم" }).then(function (ok) {
      if (!ok) return;
      patchStudent(s.uid, {
        grammarResetAt: { timestampValue: new Date().toISOString() },
        grammarAdminUnlock: { integerValue: "0" },
        grammarPracticeAdminUnlock: { integerValue: "0" },
        grammarPracticeCurrent: { integerValue: "1" },
        grammarPracticeDoneCount: { integerValue: "0" },
        grammarLessonsDoneCount: { integerValue: "0" },
        grammarCurrent: { integerValue: "1" },
        grammarDoneCount: { integerValue: "0" },
        grammarAttemptsCount: { integerValue: "0" },
        grammarLastPercent: { integerValue: "0" },
        grammarDone: { arrayValue: { values: [] } },
        grammarAttempts: { arrayValue: { values: [] } }
      }).then(function () {
        toast("اتصفّر تقدم قواعد " + (s.fullName || "الطالب") + ".");
        return loadStudents();
      }).then(function () { selectStudent(s.uid); })
        .catch(function () { toast("معرفناش نصفّر تقدم القواعد. جرّب تاني."); });
    });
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

  // ---- v1.4: إعلانات للطلاب من داشبورد الويب ----
  function loadAnnouncements() {
    return fsFetch("/announcements?pageSize=100").then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).then(function (data) {
      announcements = sanitizeAnnouncements(
        (data.documents || []).map(announcementFromDoc));
      renderAnnouncements();
      backfillExamAnnouncements();
    }).catch(function () {
      var el = $("#ann-list");
      if (el) el.innerHTML = '<p class="muted">معرفناش نحمّل الإعلانات. ' +
        "اتأكد إن قواعد Firestore المنشورة فيها مجموعة announcements " +
        "(انشر القواعد الجديدة الأول) وجرّب تحديث البيانات.</p>";
    });
  }
  function publishAnnouncement(ann) {
    var clean = sanitizeAnnouncement(ann);
    if (!clean) return Promise.resolve(false);
    return fsFetch("/announcements/" + encodeURIComponent(clean.id), {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: announcementFields(
        clean, authUser ? authUser.email : "") })
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      announcements = sanitizeAnnouncements([clean].concat(
        announcements.filter(function (a) { return a.id !== clean.id; })));
      renderAnnouncements();
      return true;
    });
  }
  function announceExam(exam, force) {
    var ann = examAnnouncement(exam);
    if (!ann || (!force &&
        announcements.some(function (a) { return a.id === ann.id; }))) {
      return Promise.resolve(false);
    }
    return publishAnnouncement(ann).catch(function () { return false; });
  }
  function backfillExamAnnouncements() {
    var chain = Promise.resolve();
    stationExams.forEach(function (exam) {
      chain = chain.then(function () { return announceExam(exam); });
    });
    return chain;
  }
  function renderAnnTargets() {
    var box = $("#ann-targets");
    if (!box) return;
    box.innerHTML = STAGES.map(function (g) {
      var on = annTargets.indexOf(g.id) !== -1;
      return '<button type="button" class="chip' + (on ? " active" : "") +
        '" data-ann-target="' + g.id + '" aria-pressed="' + on + '">' +
        esc(g.label) + "</button>";
    }).join("");
    box.querySelectorAll("[data-ann-target]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-ann-target");
        var i = annTargets.indexOf(id);
        if (i === -1) annTargets.push(id); else annTargets.splice(i, 1);
        renderAnnTargets();
      });
    });
    var note = $("#ann-targets-note");
    if (note) note.textContent = annTargets.length
      ? "الإعلان هيوصل لطلاب: " + annTargets.map(stageLabel).join(" + ") + " بس."
      : "من غير اختيار: الإعلان هيوصل لكل المراحل.";
  }
  function renderAnnouncements() {
    renderAnnTargets();
    var el = $("#ann-list");
    if (!el) return;
    el.innerHTML = announcements.length
      ? announcements.map(function (a) {
          return '<div class="station-exam-row"><div><strong>' +
            esc(a.title) + '</strong><div class="muted small">' +
            (a.type === "exam" ? "امتحان المستر"
              : a.type === "homework" ? "طلب واجب" : "إعلان عام") +
            " · موجه لـ: <strong>" +
            esc(a.targetStages.length
              ? a.targetStages.map(stageLabel).join(" + ") : "كل المراحل") +
            "</strong></div>" + (a.body ? "<p>" + esc(a.body) + "</p>" : "") +
            '</div><div class="actions">' +
            '<button class="btn btn-danger" data-ann-delete="' + esc(a.id) +
            '">حذف</button></div></div>';
        }).join("")
      : '<p class="muted">لسه مفيش إعلانات منشورة للطلاب.</p>';
    el.querySelectorAll("[data-ann-delete]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-ann-delete");
        confirmDialog({ title: "حذف الإعلان؟",
          text: "هيتشال من إشعارات الطلاب" +
            (id.indexOf("exam-station-") === 0
              ? " ومن سكشن امتحاناتهم (الامتحان نفسه يفضل في محطته)." : "."),
          confirmLabel: "أيوه، احذف" })
          .then(function (ok) {
            if (!ok) return;
            fsFetch("/announcements/" + encodeURIComponent(id),
              { method: "DELETE" }).then(function (r) {
              if (!r.ok) throw new Error("http " + r.status);
              announcements = announcements.filter(function (a) {
                return a.id !== id;
              });
              renderAnnouncements();
              toast("اتحذف الإعلان.");
            }).catch(function () { toast("معرفناش نحذف الإعلان. جرّب تاني."); });
          });
      });
    });
  }
  function publishManualAnnouncement() {
    var error = $("#ann-error");
    function fail(msg) { error.textContent = msg; error.hidden = false; }
    error.hidden = true;
    var title = $("#ann-title").value.trim();
    if (!title) { fail("اكتب عنوان الإعلان الأول."); return; }
    var ann = { id: "ann-" + Date.now() + "-" +
        Math.floor(Math.random() * 100000),
      type: $("#ann-type").value, title: title,
      body: $("#ann-body").value.trim(),
      targetStages: sanitizeTargetStages(annTargets), station: 0,
      homeworkId: "", createdAt: Date.now(),
      createdBy: authUser ? authUser.email : "" };
    publishAnnouncement(ann).then(function () {
      $("#ann-title").value = ""; $("#ann-body").value = "";
      toast("اتنشر الإعلان وهيوصل لطلاب " +
        (ann.targetStages.length
          ? ann.targetStages.map(stageLabel).join(" + ") : "كل المراحل") +
        " في جرس الإشعارات عند فتح التطبيق.");
    }).catch(function () {
      fail("معرفناش ننشر الإعلان. اتأكد إن قواعد Firestore الجديدة (announcements) منشورة وجرّب تاني.");
    });
  }
  var attemptDocs = [];
  function mergeAndRenderAttempts() {
    if (!studentsLoaded) return;
    mergeAttemptDocs(students, attemptDocs, stationExams,
      catalogWords(stationCatalog(), wordEdits));
    renderAll(); renderStationExams(); renderExamResults();
    processNotifications();
  }
  function loadAttempts() {
    return fsFetch(":runQuery", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: "attempts", allDescendants: true }],
        limit: 5000 } })
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).then(function (rows) {
      attemptDocs = (rows || []).map(function (row) {
        return row.document;
      }).filter(Boolean);
      mergeAndRenderAttempts();
    }).catch(function () { attemptDocs = []; });
  }
  function loadStationExams() {
    return fsFetch("/stationExams?pageSize=200").then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).then(function (data) {
      stationExams = (data.documents || []).map(parseTeacherExamDoc)
        .filter(Boolean)
        .sort(function (a, b) { return a.station - b.station; });
      examsLoaded = true;
      mergeAndRenderAttempts();
      renderStationExams();
      renderExamResults();
      processNotifications();
    }).catch(function () {
      $("#station-exams-list").innerHTML =
        '<p class="muted">معرفناش نحمّل امتحانات المحطات. اتأكد إن قواعد ' +
        "Firestore الجديدة اتنشرت (مجموعة stationExams) وجرّب تحديث البيانات.</p>";
    });
  }
  function renderStationExams() {
    renderOverview();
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
        (e.passPercent || 70) + "٪ · موجه لـ: <strong>" +
        esc(targetStagesLabel(e)) + "</strong> · إشعار الإكمال عند " +
        (e.completionPercent || 100) + "٪ · " +
        esc(examRevealLabel(e)) +
        (e.updatedBy ? " · آخر تعديل: " + esc(e.updatedBy) : "") +
        "</div>" + examProgressHtml(e) +
        '</div><div class="actions">' +
        '<button class="btn" data-se-results="' + e.station +
        '">النتائج مرتبة</button>' +
        (e.published && !examRevealed(e)
          ? '<button class="btn" data-se-reveal="' + e.station +
            '">إظهار دلوقتي</button>' : "") +
        '<button class="btn" data-se-edit="' + e.station + '">تعديل</button>' +
        '<button class="btn btn-danger" data-se-delete="' + e.station +
        '">حذف</button></div></div>';
    }).join("");
    animateBars(el);
    el.querySelectorAll("[data-se-results]").forEach(function (b) {
      b.addEventListener("click", function () {
        openExamResults(+b.getAttribute("data-se-results"), "");
      });
    });
    el.querySelectorAll("[data-se-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        editStationExam(+b.getAttribute("data-se-edit"));
      });
    });
    el.querySelectorAll("[data-se-reveal]").forEach(function (b) {
      b.addEventListener("click", function () {
        revealStationExamNow(+b.getAttribute("data-se-reveal"));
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
    // كلمات الامتحان بصيغتها المعدّلة لو المستر عدّلها.
    return catalogWords(stationCatalog(), wordEdits).filter(function (w) {
      return w.station === n;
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
    seTargets = [];
    $("#se-title").value = "";
    $("#se-mode").value = "words";
    $("#se-count").value = 20;
    $("#se-duration").value = 15;
    $("#se-pass").value = 70;
    $("#se-completion").value = 100;
    $("#se-manual").value = "";
    $("#se-word-search").value = "";
    $("#se-published").checked = true;
    if ($("#se-reveal-mode")) $("#se-reveal-mode").value = "now";
    if ($("#se-reveal-at")) $("#se-reveal-at").value = "";
    renderRevealMode();
    $("#se-error").hidden = true;
    $("#station-exam-form-title").textContent = "امتحان محطة جديد";
    renderSeTargets();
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
    seTargets = examTargetStages(exam);
    $("#se-completion").value = exam.completionPercent || 100;
    $("#se-published").checked = exam.published === true;
    if ($("#se-reveal-mode")) {
      $("#se-reveal-mode").value = revealModeOf(exam);
    }
    if ($("#se-reveal-at")) {
      $("#se-reveal-at").value = exam.revealAt
        ? toLocalInputValue(exam.revealAt) : "";
    }
    renderRevealMode();
    sePickedWords = {};
    (exam.wordKeys || []).forEach(function (k) {
      sePickedWords[String(k).toLowerCase()] = true;
    });
    $("#se-manual").value = manualQuestionsToText(exam.questions || []);
    $("#station-exam-form-title").textContent =
      "تعديل امتحان " + stationTitle(n);
    renderSeTargets();
    renderSeMode();
    $("#station-exams-card").scrollIntoView({ behavior: "smooth" });
  }
  function toLocalInputValue(ms) {
    var d = new Date(ms);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" +
      pad(d.getDate()) + "T" + pad(d.getHours()) + ":" +
      pad(d.getMinutes());
  }
  function revealModeOf(exam) {
    if (!exam || !exam.published) return "now";
    if (exam.manualHidden) return "manual";
    if (exam.revealAt && exam.revealAt > Date.now()) return "scheduled";
    return "now";
  }
  function renderRevealMode() {
    var modeEl = $("#se-reveal-mode");
    if (!modeEl) return;
    var mode = modeEl.value;
    var atBox = $("#se-reveal-at-box");
    if (atBox) atBox.hidden = mode !== "scheduled";
    var note = $("#se-reveal-note");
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
  function syncSealedExam(exam) {
    var path = "/stationExamsSealed/station-" + exam.station;
    if (!exam.published || examRevealed(exam)) {
      return fsFetch(path, { method: "DELETE" })
        .catch(function () { /* مفيش نسخة مشفرة */ });
    }
    return sealTeacherExam(exam).then(function (sealed) {
      return fsFetch(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: sealedExamFields(
          sealed, authUser ? authUser.email : "") })
      });
    }).then(function (r) {
      if (r && !r.ok) throw new Error("http " + r.status);
    });
  }
  function revealStationExamNow(n) {
    var exam = null;
    stationExams.forEach(function (e) { if (e.station === n) exam = e; });
    if (!exam) return;
    confirmDialog({ title: "إظهار الامتحان دلوقتي؟",
      text: "امتحان «" + (exam.title || "") + "» هيبان للطلاب " +
        "المستهدفين أول ما يفتحوا التطبيق بنت، وهيوصلهم إشعار بيه.",
      confirmLabel: "أيوه، اظهره دلوقتي" }).then(function (ok) {
      if (!ok) return;
      var revealed = Object.assign({}, exam,
        { manualHidden: false, revealAt: Date.now(),
          updatedBy: authUser ? authUser.email : "" });
      fsFetch("/stationExams/station-" + n, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: teacherExamFields(
          revealed, authUser ? authUser.email : "") })
      }).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return syncSealedExam(revealed);
      }).then(function () {
        return announceExam(revealed, true);
      }).then(function () {
        toast("ظهر امتحان " + stationTitle(n) +
              " للطلاب المستهدفين ✓");
        return loadStationExams();
      }).catch(function () {
        toast("معرفناش نظهر الامتحان. اتأكد من النت وقواعد Firestore وجرّب تاني.");
      });
    });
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
      targetStages: sanitizeTargetStages(seTargets),
      completionPercent: sanitizeCompletionPercent(
        +$("#se-completion").value || 100),
      published: $("#se-published").checked,
      wordKeys: wordKeys, questions: questions,
      revealAt: 0, manualHidden: false,
      updatedBy: authUser ? authUser.email : ""
    };
    var revealMode = ($("#se-reveal-mode") || {}).value || "now";
    if (exam.published && revealMode === "manual") {
      exam.manualHidden = true;
    } else if (exam.published && revealMode === "scheduled") {
      var revealVal = ($("#se-reveal-at") || {}).value || "";
      var revealMs = revealVal ? new Date(revealVal).getTime() : 0;
      if (!revealMs || revealMs <= Date.now()) {
        fail("اختر تاريخ وساعة ظهور في المستقبل، أو اختر «يظهر فورًا».");
        return;
      }
      exam.revealAt = revealMs;
    }
    var existingExam = null;
    stationExams.forEach(function (e) {
      if (e.station === station) existingExam = e;
    });
    exam.publishedAt = nextPublishedAt(existingExam, exam.published,
                                       Date.now());
    setBusy($("#se-save"), true, "جاري الحفظ…");
    fsFetch("/stationExams/station-" + station, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: teacherExamFields(
        exam, authUser ? authUser.email : "") })
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return syncSealedExam(exam);
    }).then(function () {
      setBusy($("#se-save"), false);
      toast((exam.published
              ? (examRevealed(exam)
                  ? "اتنشر وظهر امتحان " : "اتنشر مخفي امتحان ")
              : "اتحفظت مسودة امتحان ") +
            stationTitle(station) + " لـ" + targetStagesLabel(exam) +
            (exam.published && !examRevealed(exam)
              ? " — " + examRevealLabel(exam) + "." : "."));
      if (exam.published) announceExam(exam, true);
      return loadStationExams();
    }).catch(function () {
      setBusy($("#se-save"), false);
      fail("معرفناش نحفظ الامتحان أو نسخته المشفرة. اتأكد إن قواعد Firestore الجديدة منشورة (stationExamsSealed ووقت الظهور) وجرّب تاني.");
      toast("معرفناش نحفظ الامتحان. جرّب تاني.");
    });
  }
  function deleteStationExam(n) {
    confirmDialog({ title: "حذف الامتحان؟",
      text: "حذف امتحان " + stationTitle(n) +
        " هيخلي الطلاب يرجعوا للامتحان الذكي التلقائي في المحطة دي.",
      confirmLabel: "أيوه، احذف الامتحان" }).then(function (ok) {
      if (!ok) return;
      if (resultsStation === n) resultsStation = 0;
    fsFetch("/stationExams/station-" + n, { method: "DELETE" })
      .then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return fsFetch("/stationExamsSealed/station-" + n,
          { method: "DELETE" }).catch(function () { /* مفيش مشفر */ });
      })
      .then(function () {
        toast("اتحذف امتحان " + stationTitle(n) + ".");
        return loadStationExams();
      }).catch(function () { toast("معرفناش نحذف الامتحان. جرّب تاني."); });
    });
  }
  // ---- v0.9: تعديل كلمات القاموس (للمالك/المستر بس) ----
  var wordEdits = {};
  var wordEditsError = "";
  var selectedWordId = "";
  var wordEditorNonce = 0;
  function allCatalogWords() { return catalogWords(stationCatalog(), wordEdits); }
  function wordById(id) {
    var found = null;
    allCatalogWords().forEach(function (w) { if (w.id === id) found = w; });
    return found;
  }
  function loadWordEdits() {
    var all = [];
    function page(token) {
      var url = "/wordEdits?pageSize=1000" +
        (token ? "&pageToken=" + encodeURIComponent(token) : "");
      return fsFetch(url).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      }).then(function (data) {
        (data.documents || []).forEach(function (doc) {
          var edit = parseWordEditDoc(doc);
          if (edit) all.push(edit);
        });
        if (data.nextPageToken) return page(data.nextPageToken);
        return all;
      });
    }
    return page("").then(function (list) {
      wordEdits = sanitizeWordEdits(list);
      wordEditsError = "";
      renderWordPanel();
      renderSeWords();
    }).catch(function (err) {
      wordEditsError = err && /http 403/.test(err.message)
        ? "تعديلات الكلمات مش متاحة لسه: انشر قواعد Firestore الجديدة (مجموعة wordEdits) الأول، وبعدها حدّث البيانات."
        : "معرفناش نحمّل تعديلات الكلمات من المنصة. جرّب تحديث البيانات.";
      renderWordPanel();
    });
  }
  function wordRowHtml(w) {
    return '<button type="button" class="word-result-row' +
      (selectedWordId === w.id ? " selected" : "") +
      '" data-word-edit="' + esc(w.id) + '">' +
      '<span><span class="ltr"><strong>' + esc(w.word) + "</strong></span> · " +
      esc(w.meaning) +
      (w.extra ? ' <span class="muted small">(' + esc(w.extra) + ")</span>" : "") +
      '</span><span class="muted small">المحطة ' + w.station + " — " +
      esc(w.stationTitleAr) +
      (w.edited ? ' · <strong class="edited-tag">معدّلة</strong>' : "") +
      "</span></button>";
  }
  function bindWordRows(container) {
    if (!container) return;
    container.querySelectorAll("[data-word-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        selectedWordId = b.getAttribute("data-word-edit");
        wordEditorNonce++;
        renderWordPanel();
        var ed = $("#word-editor");
        if (ed && ed.scrollIntoView) ed.scrollIntoView({ behavior: "smooth" });
      });
    });
    container.querySelectorAll("[data-word-revert]").forEach(function (b) {
      b.addEventListener("click", function () {
        revertWord(b.getAttribute("data-word-revert"));
      });
    });
  }
  function renderWordPanel() {
    var results = $("#word-results");
    if (!results) return;
    var words = allCatalogWords();
    var query = $("#word-search").value.trim();
    var station = $("#word-station").value;
    var count = $("#word-count");
    if (!query && station === "all") {
      count.textContent = "ابحث بكلمة إنجليزية أو معنى عربي أو اختر محطة، من " +
        words.length + " كلمة في 100 محطة.";
      results.innerHTML = "";
    } else {
      var found = searchEditableWords(words, query,
        station === "all" ? 0 : +station, 60);
      count.textContent = found.total
        ? "لقينا " + found.total + " كلمة مطابقة" +
          (found.total > found.words.length
            ? " — باين أول " + found.words.length + "، ضيّق البحث أو المحطة."
            : ". دوس على الكلمة عشان تعدّلها.")
        : "مفيش كلمات مطابقة. جرّب كلمة تانية أو محطة تانية.";
      results.innerHTML = found.words.map(wordRowHtml).join("");
      bindWordRows(results);
    }
    var list = $("#word-edited-list");
    var edits = Object.keys(wordEdits).map(function (k) { return wordEdits[k]; })
      .sort(function (a, b) { return a.station - b.station || a.index - b.index; });
    list.innerHTML = (wordEditsError
      ? '<p class="form-error">' + esc(wordEditsError) + "</p>" : "") +
      (edits.length ? edits.map(function (e) {
        var w = wordById(e.id);
        return '<div class="station-exam-row"><div>' +
          '<span class="ltr"><strong>' + esc(e.word) + "</strong></span> · " +
          esc(e.meaning) +
          (e.extra ? ' <span class="muted small">(' + esc(e.extra) + ")</span>" : "") +
          '<div class="muted small">المحطة ' + e.station +
          (w ? " — " + esc(w.stationTitleAr) : "") +
          ' · الأصل: <span class="ltr">' + esc(e.originalWord) + "</span> · " +
          esc(e.originalMeaning) +
          (e.editedBy ? " · عدّلها " + esc(e.editedBy) : "") +
          (e.updatedAt ? " · " + esc(fmtDate(e.updatedAt)) : "") +
          '</div></div><div class="actions">' +
          '<button class="btn" data-word-edit="' + esc(e.id) + '">تعديل</button>' +
          '<button class="btn btn-danger" data-word-revert="' + esc(e.id) +
          '">رجوع للأصل</button></div></div>';
      }).join("")
      : '<p class="muted">لسه مفيش كلمات معدّلة. أي تعديل تحفظه هيظهر هنا وتقدر ترجع عنه.</p>');
    bindWordRows(list);
    renderWordEditor();
  }
  function renderWordEditor() {
    var box = $("#word-editor");
    if (!box) return;
    var w = selectedWordId ? wordById(selectedWordId) : null;
    if (!w) { box.innerHTML = ""; box.removeAttribute("data-editor-key"); return; }
    var key = w.id + ":" + wordEditorNonce;
    if (box.getAttribute("data-editor-key") === key) return;
    box.setAttribute("data-editor-key", key);
    var original = w.original || { word: w.word, meaning: w.meaning, extra: w.extra || "" };
    box.innerHTML =
      '<h3>تعديل كلمة من المحطة ' + w.station + " — " + esc(w.stationTitleAr) + "</h3>" +
      '<p class="muted">نص الكتاب الأصلي: <span class="ltr"><strong>' +
      esc(original.word) + "</strong></span> · " + esc(original.meaning) +
      (original.extra ? " (" + esc(original.extra) + ")" : "") + "</p>" +
      (w.edited
        ? '<p class="muted">الكلمة دي معدّلة حاليًا' +
          (w.editedBy ? " بواسطة " + esc(w.editedBy) : "") +
          (w.editedAt ? " · " + esc(fmtDate(w.editedAt)) : "") +
          ". الحفظ هيحدّث التعديل، و«رجوع للأصل» هيحذفه ويرجع نص الكتاب.</p>"
        : "") +
      '<div class="exam-form-grid"><div>' +
      '<label class="field-label" for="word-en">الكلمة الإنجليزية</label>' +
      '<input id="word-en" type="text" dir="ltr" value="' + esc(w.word) + '"></div><div>' +
      '<label class="field-label" for="word-ar">المعنى العربي</label>' +
      '<input id="word-ar" type="text" value="' + esc(w.meaning) + '"></div><div>' +
      '<label class="field-label" for="word-extra">السياق / ملحوظة (extra)</label>' +
      '<input id="word-extra" type="text" dir="auto" value="' + esc(w.extra || "") + '"></div></div>' +
      '<p class="form-error" id="word-error" role="alert" hidden></p>' +
      '<div class="actions">' +
      '<button class="btn btn-gold" id="word-save">حفظ التعديل لكل الطلاب</button>' +
      (w.edited ? '<button class="btn btn-danger" id="word-revert">رجوع للأصل</button>' : "") +
      '<button class="btn" id="word-close">إغلاق</button></div>' +
      '<p class="muted small">التعديل يوصل للطلاب عند فتح التطبيق/المزامنة ' +
      "ويظهر في المحطة والقاموس والفلاش كاردز والامتحانات الذكية وكلمة اليوم، " +
      "والنطق عند الطلب هيستخدم الصيغة الجديدة. تعديل كلمة في محطة طالب " +
      "امتحنها خلاص ما يغيّرش نتيجته القديمة.</p>";
    $("#word-save").addEventListener("click", saveWord);
    var revert = $("#word-revert");
    if (revert) revert.addEventListener("click", function () { revertWord(w.id); });
    $("#word-close").addEventListener("click", function () {
      selectedWordId = "";
      renderWordPanel();
    });
  }
  function wordHistory(entry) {
    return fsFetch("/wordEditHistory", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: wordEditHistoryFields(
        entry, authUser ? authUser.email : "") })
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return true;
    });
  }
  function saveWord() {
    var w = wordById(selectedWordId);
    var err = $("#word-error");
    if (!w || !err) return;
    var original = w.original || { word: w.word, meaning: w.meaning, extra: w.extra || "" };
    var v = validateWordEdit({ id: w.id, word: $("#word-en").value,
      meaning: $("#word-ar").value, extra: $("#word-extra").value,
      original: original });
    if (!v.ok) { err.textContent = v.error; err.hidden = false; return; }
    err.hidden = true;
    var before = { word: w.word, meaning: w.meaning, extra: w.extra || "" };
    var existing = wordEdits[w.id];
    var now = Date.now();
    var edit = Object.assign({}, v.edit, {
      editedBy: authUser ? authUser.email : "",
      createdAt: existing && existing.createdAt ? existing.createdAt : now,
      updatedAt: now });
    setBusy($("#word-save"), true, "جاري الحفظ…");
    fsFetch("/wordEdits/" + encodeURIComponent(w.id), {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: wordEditFields(edit, edit.editedBy, now) })
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return wordHistory({ wordId: w.id, station: w.station,
        action: existing ? "update" : "create", before: before,
        after: { word: edit.word, meaning: edit.meaning, extra: edit.extra } })
        .catch(function () { return false; });
    }).then(function (historyOk) {
      wordEdits[w.id] = edit;
      wordEditsError = "";
      wordEditorNonce++;
      renderWordPanel();
      renderSeWords();
      toast(historyOk
        ? "اتحفظ تعديل «" + edit.word + "» وهيوصل لكل الطلاب عند الفتح/المزامنة."
        : "اتحفظ التعديل، بس سجل التعديلات ما اتكتبش. جرّب تحديث البيانات.");
    }).catch(function () {
      setBusy($("#word-save"), false);
      err.textContent = "معرفناش نحفظ التعديل. اتأكد إن قواعد Firestore " +
        "الجديدة (wordEdits) اتنشرت وإن النت شغال، وجرّب تاني.";
      err.hidden = false;
    });
  }
  function revertWord(id) {
    var w = wordById(id);
    var existing = wordEdits[id];
    if (!w || !existing) return;
    var original = w.original || { word: existing.originalWord,
      meaning: existing.originalMeaning, extra: existing.originalExtra };
    confirmDialog({ title: "رجوع لنص الكتاب؟",
      text: "رجوع كلمة «" + existing.word + "» لنص الكتاب الأصلي «" +
        original.word + "» هيحذف التعديل ويوصل التراجع لكل الطلاب عند الفتح/المزامنة.",
      confirmLabel: "أيوه، ارجع للأصل" }).then(function (ok) {
      if (!ok) return;
    var before = { word: existing.word, meaning: existing.meaning,
                   extra: existing.extra || "" };
    fsFetch("/wordEdits/" + encodeURIComponent(id), { method: "DELETE" })
      .then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return wordHistory({ wordId: id, station: existing.station,
          action: "revert", before: before, after: original })
          .catch(function () { return false; });
      }).then(function (historyOk) {
        delete wordEdits[id];
        wordEditorNonce++;
        renderWordPanel();
        renderSeWords();
        toast(historyOk
          ? "رجعت الكلمة لنص الكتاب الأصلي «" + original.word + "»."
          : "رجعت الكلمة للأصل، بس سجل التراجع ما اتكتبش.");
      }).catch(function () {
        toast("معرفناش نرجع بالكلمة للأصل. اتأكد من النت وقواعد wordEdits وجرّب تاني.");
      });
    });
  }
  function initWordEditor() {
    var sel = $("#word-station");
    if (!sel) return;
    sel.innerHTML = '<option value="all">كل المحطات</option>' +
      stationCatalog().map(function (st) {
        return '<option value="' + st.n + '">المحطة ' + st.n + " — " +
          esc(st.titleAr) + "</option>";
      }).join("");
    $("#word-search").addEventListener("input", renderWordPanel);
    sel.addEventListener("change", renderWordPanel);
    renderWordPanel();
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
    if ($("#se-reveal-mode")) {
      $("#se-reveal-mode").addEventListener("change", renderRevealMode);
      renderRevealMode();
    }
    $("#se-reset-form").addEventListener("click", resetSeForm);
    renderSeTargets();
    renderSeMode();
  }

  // فلاتر وبحث وتصدير
  ["search", "filter-grade", "filter-gov", "filter-status"].forEach(function (id) {
    $("#" + id).addEventListener("input", renderTable);
    $("#" + id).addEventListener("change", renderTable);
  });
  $("#search").addEventListener("change", searchByCodeIfNeeded);
  $("#student-sort").addEventListener("change", function () {
    studentSort = this.value;
    renderTable();
  });
  $("#notif-bell").addEventListener("click", function () {
    var card = $("#notifications-card");
    if (card && card.scrollIntoView) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  $("#notify-each").addEventListener("change", function () {
    notifStore.notifyEachSubmission = this.checked;
    saveNotifStore();
    toast(this.checked
      ? "هيوصلك إشعار عند كل تسليم امتحان مستر جديد عند التحقق."
      : "اتقفل إشعار كل تسليم، وإشعار إكمال المرحلة شغال زي ما هو.");
  });
  $("#notif-read-all").addEventListener("click", function () {
    notifStore.notifications.forEach(function (n) { n.read = true; });
    saveNotifStore();
    renderNotifBadge();
    renderNotifications();
  });
  $("#notif-permission").addEventListener("click", function () {
    if ("Notification" in window) {
      Notification.requestPermission().then(function (perm) {
        toast(perm === "granted"
          ? "إشعارات المتصفح مفعّلة."
          : "الإشعارات مقفولة من المتصفح، ومركز الإشعارات شغال في الداشبورد.");
      });
    } else {
      toast("المتصفح ده ما يدعمش إشعارات نظام، ومركز الإشعارات شغال في الداشبورد.");
    }
  });
  renderNotifications();
  renderNotifBadge();
  renderOverview();
  // إجراءات سريعة: دوسة واحدة توصلك لمكان الشغل وتركّز عليه.
  $("#qa-new-exam").addEventListener("click", function () {
    resetSeForm();
    goTo("#station-exam-form-title", "#se-title");
    toast("امتحان جديد: اختر المحطة والمرحلة واكتب العنوان.", "success");
  });
  $("#qa-edit-word").addEventListener("click", function () {
    goTo("#word-edits-card", "#word-search");
  });
  $("#qa-notifications").addEventListener("click", function () {
    goTo("#notifications-card");
  });
  $("#qa-students").addEventListener("click", function () {
    goTo("#students-card", "#search");
  });
  $("#clear-filters").addEventListener("click", clearFilters);
  document.querySelectorAll("[data-grade-chip]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      $("#filter-grade").value = chip.getAttribute("data-grade-chip");
      renderTable();
    });
  });
  $("#confirm-ok").addEventListener("click", function () { closeConfirm(true); });
  $("#confirm-cancel").addEventListener("click", function () { closeConfirm(false); });
  $("#confirm-modal").addEventListener("click", function (e) {
    if (e.target === this) closeConfirm(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("#confirm-modal").hidden) closeConfirm(false);
    if (e.key === "Escape" && !$("#delete-modal").hidden) {
      $("#delete-modal").hidden = true;
    }
  });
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
    var btn = this;
    setBusy(btn, true, "جاري التحديث…");
    Promise.all([loadStudents(), loadStationExams(), loadWordEdits(),
      loadAnnouncements()])
      .then(function () {
        setBusy(btn, false);
      }).catch(function () { setBusy(btn, false); });
  });
  initStationExamEditor();
  initWordEditor();
  var annPublishBtn = $("#ann-publish");
  if (annPublishBtn) {
    annPublishBtn.addEventListener("click", publishManualAnnouncement);
  }
  renderAnnTargets();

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
    setBusy($("#login-google"), false);
    $("#gate-error").textContent =
      "الإيميل " + (email || "") + " مش من إيميلات المدير، فمش هتقدر تدخل الداشبورد. " +
      "سجّل بحساب المدير المعتمد.";
    $("#gate-error").hidden = false;
    $("#app").hidden = true;
    $("#gate").hidden = false;
  }
  function enterDashboard(user, token) {
    setBusy($("#login-google"), false);
    authUser = user; idToken = token;
    $("#admin-email").textContent = user.email || "";
    $("#gate").hidden = true;
    $("#app").hidden = false;
    loadStudents();
    loadStationExams();
    loadAttempts();
    loadWordEdits();
    loadAnnouncements();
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
    setBusy(this, true, "جاري فتح Google…");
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
        setBusy($("#login-google"), false);
        $("#gate-error").textContent =
          "تسجيل Google ما كملش. جرّب تاني بحساب المدير.";
        $("#gate-error").hidden = false;
      });
    }).catch(function () {
      setBusy($("#login-google"), false);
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
