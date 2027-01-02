// KONOZ v1.5 — pure logic: full-screen guided registration, top-bar
// notifications/share, simpler home, and a verified human-audio index
// (Wikimedia/Wiktionary/Lingua Libre) on top of v1.4.
var KonozCore = (function () {
  "use strict";

  function normalizeAr(s) {
    return String(s || "")
      .replace(/[\u064B-\u0652\u0640]/g, "")        // diacritics + tatweel
      .replace(/[إأآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .trim().toLowerCase();
  }

  function searchWords(words, query) {
    var q = normalizeAr(query);
    if (!q) return words.slice();
    return words.filter(function (w) {
      return normalizeAr(w.word).indexOf(q) !== -1 ||
             normalizeAr(w.meaning).indexOf(q) !== -1 ||
             normalizeAr(w.synonym || "").indexOf(q) !== -1;
    });
  }

  function filterWords(words, opts) {
    opts = opts || {};
    var out = words.slice();
    if (opts.grade && opts.grade !== "all") out = out.filter(function (w) { return w.grade === opts.grade; });
    if (opts.unit && opts.unit !== "all") out = out.filter(function (w) { return w.unit === opts.unit; });
    if (opts.favOnly) {
      var favs = opts.favorites || [];
      out = out.filter(function (w) { return favs.indexOf(w.id) !== -1; });
    }
    if (opts.query) out = searchWords(out, opts.query);
    return out;
  }

  function unitsFor(words, grade) {
    var seen = [], out = [];
    words.forEach(function (w) {
      if (grade && grade !== "all" && w.grade !== grade) return;
      if (seen.indexOf(w.unit) === -1) { seen.push(w.unit); out.push(w.unit); }
    });
    return out;
  }

  function dayIndex(date) {
    var start = new Date(date.getFullYear(), 0, 0);
    return Math.floor((date - start) / 86400000);
  }

  function wordOfDay(words, grade, date) {
    var pool = (grade && grade !== "all")
      ? words.filter(function (w) { return w.grade === grade; })
      : words;
    if (!pool.length) pool = words;
    if (!pool.length) return null;
    return pool[dayIndex(date || new Date()) % pool.length];
  }

  function shuffle(arr, rand) {
    var a = arr.slice(), r = rand || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // v2.1: مدخل مطبوع بلا معنى في الكتاب (cricket محطة 81) موجود في
  // القاموس والمحطة بوسم صريح بدل حذفه، من غير اختراع معنى. ما يدخلش
  // امتحانًا ولا كلمة اليوم لحد ما المالك/المستر يديله معنى حقيقي
  // بتعديل كلمة (ساعتها معناه المعدّل ما يبقاش الوسم فيدخل عادي).
  var NO_MEANING_TAG = "بلا معنى في الكتاب";
  function isNoMeaningWord(w) {
    return !!w && String(w.meaning || "").trim() === NO_MEANING_TAG;
  }

  // Quick training: 10 mixed questions (5 grammar from the sample lesson
  // quizzes, 5 vocabulary questions from the teacher's station dictionary
  // words — diverse stations, same single source as the dictionary).
  function buildExam(data, rand, edits, stationProgress) {
    var r = rand || Math.random;
    var grammarPool = [];
    data.lessons.forEach(function (lesson) {
      lesson.quiz.forEach(function (q) {
        if (!Array.isArray(q.options) || q.options.length !== 4) return;
        if(q.type&&q.type!=="mcq")return; if(!q.options||q.options.length!==4)return; grammarPool.push({
          kind: "grammar", source: lesson.title, lessonId: lesson.id,
          key: "grammar:" + lesson.id + ":" + q.q + "|" + q.options.join("|"),
          q: q.q, options: q.options.slice(), answer: q.answer, why: q.why
        });
      });
    });
    var grammar = shuffle(grammarPool, r).slice(0, 5);

    var dict = (stationProgress
      ? accessibleDictionaryWords(data, stationProgress, edits)
      : dictionaryWords(data, edits)).filter(function (w) {
      return !isNoMeaningWord(w);
    });
    var vocab = [];
    if (dict.length >= 8) {
      var seenWord = {}, seenStation = {}, picked = [];
      shuffle(dict, r).forEach(function (w) {
        if (picked.length >= 5) return;
        var wk = normalizeAr(w.word) + "|" + normalizeAr(w.meaning);
        if (seenWord[wk] || seenStation[w.station]) return;
        seenWord[wk] = true; seenStation[w.station] = true;
        picked.push(w);
      });
      // لو المحطات المستوردة قليلة، كمّل من غير شرط تنوع المحطة.
      if (picked.length < 5) {
        shuffle(dict, r).forEach(function (w) {
          if (picked.length >= 5) return;
          var wk = normalizeAr(w.word) + "|" + normalizeAr(w.meaning);
          if (!seenWord[wk]) { seenWord[wk] = true; picked.push(w); }
        });
      }
      picked.forEach(function (w, i) {
        var q = dictionaryQuestion(dict, w, i % 2 === 0 ? "meaning" : "word", r);
        if (q) vocab.push(q);
      });
    }
    return shuffle(grammar.concat(vocab), r);
  }

  function scoreExam(questions, answers) {
    var correct = 0, wrong = [];
    questions.forEach(function (q, i) {
      if (answers[i] === q.answer) correct++;
      else wrong.push(i);
    });
    return { correct: correct, total: questions.length, wrong: wrong };
  }

  // v0.2 adds flashcards + mistakes to the SAME stored state object
  // (same localStorage key), so upgrading from v0.1 keeps name, grade,
  // favorites and progress, and the new fields simply start empty.
  // ---- v0.3: المراحل الست + ملف الطالب + الوضع الليلي ----
  var STAGES = [
    { id: "p1", label: "أولى إعدادي" }, { id: "p2", label: "تانية إعدادي" },
    { id: "p3", label: "تالتة إعدادي" }, { id: "g1", label: "أولى ثانوي" },
    { id: "g2", label: "تانية ثانوي" }, { id: "g3", label: "تالتة ثانوي" }
  ];
  function isStage(id) {
    return STAGES.some(function (g) { return g.id === id; });
  }
  function stageLabel(id) {
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return STAGES[i].label;
    return "";
  }
  // ترقية صف قديم (v0.2.1 وما قبلها): «إعدادي» العام أقرب مرحلة له
  // تانية إعدادي (الوسط)، وصفوف الثانوي زي ما هي.
  function migrateGrade(grade) {
    if (grade === "prep") return "p2";
    return isStage(grade) ? grade : "";
  }
  function nameParts(name) {
    return String(name || "").trim().split(/\s+/).filter(Boolean);
  }
  // v1.4: الاسم ثلاثي بالعربي إجباري (طلب كريم): 3 كلمات عربية على
  // الأقل، وكل كلمة حروف عربية بس (من غير إنجليزي/أرقام/رموز).
  // التشكيل والتطويل مقبولين وبيتشالوا من القيمة المحفوظة.
  var ARABIC_WORD = /^[\u0621-\u064A\u0671-\u06D3]+$/;
  function cleanArabicWord(w) {
    return String(w || "").replace(/[\u064B-\u0652\u0640]/g, "");
  }
  function validateFullName(name) {
    var rawParts = nameParts(name);
    var parts = rawParts.map(cleanArabicWord);
    var value = parts.join(" ");
    var nonArabic = parts.some(function (w) { return !ARABIC_WORD.test(w); });
    if (nonArabic) {
      return { ok: false, value: value, parts: parts.length,
        error: "اكتب اسمك بالعربي بس، ثلاثيًا (الاسم الأول واسم الأب واسم العيلة)، زي: أحمد محمد علي. الإنجليزي والأرقام مش مقبولين." };
    }
    var valid = parts.filter(function (w) { return w.length >= 2; });
    if (valid.length >= 3 && valid.length === parts.length) {
      return { ok: true, value: value, parts: parts.length, error: "" };
    }
    return { ok: false, value: value, parts: valid.length,
      error: "اكتب اسمك ثلاثيًا بالعربي على الأقل (الاسم الأول واسم الأب واسم العيلة)، زي: أحمد محمد علي." };
  }
  function isArabicTripleName(name) { return validateFullName(name).ok; }
  function validateEmail(email) {
    var v = String(email || "").trim().toLowerCase();
    var ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    return { ok: ok, value: v,
      error: ok ? "" : "اكتب بريد Gmail صحيح، زي: name@gmail.com" };
  }
  // تحقق تسجيل كامل قبل الحفظ (محلي تجريبي أو Google).
  function validateRegistration(input) {
    input = input || {};
    var name = validateFullName(input.fullName);
    if (!name.ok) return { ok: false, field: "fullName", error: name.error };
    var email = validateEmail(input.email);
    if (!email.ok) return { ok: false, field: "email", error: email.error };
    if (!isStage(input.grade)) {
      return { ok: false, field: "grade",
        error: "اختر مرحلتك الدراسية من أولى إعدادي لحد تالتة ثانوي." };
    }
    return { ok: true, error: "", profile: {
      fullName: name.value, email: email.value, grade: input.grade,
      photo: typeof input.photo === "string" ? input.photo : "",
      provider: input.provider === "google" ? "google" : "local",
      uid: typeof input.uid === "string" ? input.uid : "",
      registeredAt: typeof input.registeredAt === "number" ? input.registeredAt : 0,
      lastLoginAt: typeof input.lastLoginAt === "number" ? input.lastLoginAt : 0,
      studentCode: normalizeStudentCode(input.studentCode),
      governorate: isGovernorate(input.governorate) ? input.governorate : "",
      city: typeof input.city === "string" ? input.city.trim().slice(0, 60) : "",
      blocked: input.blocked === true
    } };
  }
  // تنقية ملف محفوظ: طالب قديم اسمه مش عربي ثلاثي يفضل ملفه وتقدمه
  // زي ما هما (التطبيق يطلب استكمال الاسم مرة واحدة)، فالاسم هنا
  // ما يبوّظش الملف كله. التحقق الصارم في validateRegistration بس.
  // v2.8 أمان: صورة البروفايل https بس وبلا مسافات/علامات اقتباس،
  // فما تبقاش javascript:/data: ولا تكسر attribute في innerHTML.
  function safePhotoUrl(raw) {
    var v = typeof raw === "string" ? raw.trim() : "";
    if (v.length > 500 || !/^https:\/\/[A-Za-z0-9.-]+\.googleusercontent\.com(?:\/[^\s"'<>]*)?$/.test(v)) return "";
    return v;
  }
  function sanitizeProfile(raw) {
    if (!raw || typeof raw !== "object") return null;
    var email = validateEmail(raw.email);
    if (!email.ok || !isStage(raw.grade)) return null;
    var name = typeof raw.fullName === "string"
      ? raw.fullName.trim().replace(/\s+/g, " ").slice(0, 120) : "";
    if (!name) return null;
    return { fullName: name, email: email.value, grade: raw.grade,
      photo: safePhotoUrl(raw.photo),
      provider: raw.provider === "google" ? "google" : "local",
      uid: typeof raw.uid === "string" ? raw.uid : "",
      registeredAt: typeof raw.registeredAt === "number" ? raw.registeredAt : 0,
      lastLoginAt: typeof raw.lastLoginAt === "number" ? raw.lastLoginAt : 0,
      studentCode: normalizeStudentCode(raw.studentCode),
      governorate: isGovernorate(raw.governorate) ? raw.governorate : "",
      city: typeof raw.city === "string" ? raw.city.trim().slice(0, 60) : "",
      blocked: raw.blocked === true };
  }
  function resolveTheme(pref, systemDark) {
    if (pref === "dark") return "dark";
    if (pref === "light") return "light";
    return systemDark ? "dark" : "light"; // system / أي قيمة تانية
  }
  function sanitizeTheme(pref) {
    return (pref === "dark" || pref === "light" || pref === "system") ? pref : "system";
  }
  // إعدادات Firebase/Google: التسجيل الحقيقي لا يعمل إلا لما تتملأ كلها
  // (authDomain لازم لتسجيل الويب على الآيفون PWA).
  function firebaseConfigured(config) {
    if (!config || typeof config !== "object") return false;
    var fb = config.firebase || {};
    return !!(String(config.googleWebClientId || "").trim() &&
              String(fb.apiKey || "").trim() &&
              String(fb.projectId || "").trim() &&
              String(fb.authDomain || "").trim());
  }
  // مستند ملف الطالب في Firestore (REST) — حقول عادية فقط، بلا أسرار.
  function firestoreProfileFields(profile, summary) {
    var p = sanitizeProfile(profile) || {};
    function str(v) { return { stringValue: String(v || "") }; }
    function num(v) { return { integerValue: String(Math.max(0, Math.floor(+v || 0))) }; }
    function ts(ms) {
      var d = (typeof ms === "number" && ms > 0) ? new Date(ms) : new Date();
      return { timestampValue: d.toISOString() };
    }
    var fields = {
      fullName: str(p.fullName), email: str(p.email), grade: str(p.grade),
      gradeLabel: str(stageLabel(p.grade)), photo: str(p.photo),
      provider: str(p.provider), uid: str(p.uid),
      registeredAt: ts(p.registeredAt), lastLoginAt: ts(p.lastLoginAt),
      studentCode: str(p.studentCode), governorate: str(p.governorate),
      city: str(p.city), blocked: { booleanValue: p.blocked === true },
      updatedAt: { timestampValue: new Date().toISOString() }
    };
    // v0.4: ملخص الامتحانات والواجبات في نفس مستند الطالب students/{uid}
    // (نفس قواعد الأمان: المالك يكتب ملفه، ولا مستندات جديدة).
    if (summary && typeof summary === "object") {
      var ex = summary.exams || {};
      fields.examAttempts = num(ex.attempts);
      fields.bestExamPercent = num(ex.bestPercent);
      fields.lastExamPercent = num(ex.lastPercent);
      fields.lastExamScore = num(ex.lastScore);
      fields.lastExamTotal = num(ex.lastTotal);
      if (ex.lastAt) fields.lastExamAt = ts(ex.lastAt);
      fields.examSummary = { mapValue: { fields: {
        attempts: num(ex.attempts), bestPercent: num(ex.bestPercent),
        lastPercent: num(ex.lastPercent), lastScore: num(ex.lastScore),
        lastTotal: num(ex.lastTotal),
        lastExamId: str(ex.lastExamId), lastExamTitle: str(ex.lastExamTitle)
      } } };
      var hw = summary.homework || {};
      fields.homeworkSubmitted = num(hw.submitted);
      fields.homeworkTotal = num(hw.total);
      var hwFields = {};
      var statuses = (hw.statuses && typeof hw.statuses === "object") ? hw.statuses : {};
      Object.keys(statuses).slice(0, 40).forEach(function (id) {
        if (statuses[id] === "submitted" || statuses[id] === "in_progress") {
          hwFields[id] = str(statuses[id]);
        }
      });
      fields.homeworkStatus = { mapValue: { fields: hwFields } };
      var pr = summary.progress || {};
      fields.wordsKnown = num(pr.wordsKnown);
      fields.wordsTotal = num(pr.wordsTotal);
      fields.masteryPercent = num(pr.masteryPercent);
      fields.lessonsDone = num(pr.lessonsDone);
      fields.lessonsTotal = num(pr.lessonsTotal);
      fields.streakDays = num(pr.streak);
      fields.dailyGoal = num(pr.dailyGoal);
      fields.todayActivity = num(pr.todayCount);
      fields.mistakesCount = num(pr.mistakes);
      fields.favoritesCount = num(pr.favorites);
      var history = Array.isArray(summary.examResults) ? summary.examResults.slice(-20) : [];
      fields.examResults = { arrayValue: { values: history.map(function (r) {
        return { mapValue: { fields: {
          examId: str(r.examId), title: str(r.title), grade: str(r.grade),
          score: num(r.score), total: num(r.total), percent: num(r.percent),
          at: ts(r.at), durationSec: num(r.durationSec)
        } } };
      }) } };
      fields.progressUpdatedAt = { timestampValue: new Date().toISOString() };
      // v0.5: تقدم محطات القاموس في نفس مستند الطالب.
      var st = summary.stations || {};
      fields.stationCurrent = num(st.current);
      fields.stationDoneCount = num(st.doneCount);
      fields.stationAttemptsCount = num(st.attempts);
      fields.stationLastPercent = num(st.lastPercent);
      if (st.lastAt) fields.stationLastAt = ts(st.lastAt);
      fields.stationDone = { arrayValue: { values: (st.done || []).slice(0, 100).map(function (d) {
        return { mapValue: { fields: {
          station: num(d.station), bestPercent: num(d.bestPercent),
          attempts: num(d.attempts), passedAt: ts(d.passedAt)
        } } };
      }) } };
      var sattempts = Array.isArray(summary.stationAttempts)
        ? summary.stationAttempts.slice(-50) : [];
      fields.stationAttempts = { arrayValue: { values: sattempts.map(function (a) {
        return { mapValue: { fields: {
          station: num(a.station), title: str(a.title),
          score: num(a.score), total: num(a.total), percent: num(a.percent),
          passed: { booleanValue: a.passed === true },
          passPercent: num(a.passPercent),
          examType: str(a.examType), examId: str(a.examId),
          attemptNo: num(a.attemptNo), at: ts(a.at),
          durationSec: num(a.durationSec),
          // v2.3: وسم التسليم القسري/الأوفلاين يوصل للمالك زي ما هو.
          // syncPending في نسخة المنصة دايمًا false: وصولها هنا معناه
          // إنها اتزامنت فعلًا، والانتظار حالة محلية على الجهاز بس.
          forcedSubmit: { booleanValue: a.forcedSubmit === true },
          submitReason: str(a.submitReason),
          awayMs: num(a.awayMs),
          submittedOffline: { booleanValue: a.submittedOffline === true },
          syncPending: { booleanValue: false },
          syncedAt: ts(a.syncedAt || a.at),
          wrongWords: { arrayValue: { values: (a.wrongWords || []).slice(0, 40).map(str) } },
          wrongDetails: { arrayValue: { values: (a.wrongDetails || []).slice(0, 60).map(function (d) {
            return { mapValue: { fields: {
              q: str(d.q), your: str(d.your), correct: str(d.correct),
              why: str(d.why), word: str(d.word) } } };
          }) } }
        } } };
      }) } };
      // حقول تحكم المدير: التطبيق يعيد كتابتها زي ما قرأها من المنصة بس،
      // وقواعد Firestore بتمنع الطالب يغيّرها بنفسه.
      var adm = summary.stationAdmin || {};
      fields.stationAdminUnlock = num(adm.unlockThrough);
      fields.stationPassPercent = num(adm.passPercent);
      if (adm.resetAt) fields.stationResetAt = ts(adm.resetAt);
      // v2.4: تقدم مراحل القواعد (دروس + Practise) في نفس المستند.
      var gr = summary.grammar || {};
      fields.grammarCurrent = num(gr.current);
      fields.grammarPracticeCurrent = num(gr.practiceCurrent);
      fields.grammarPracticeDoneCount = num(gr.practiceDoneCount);
      fields.grammarPracticeTotal = num(gr.practiceTotal);
      fields.grammarLessonsDoneCount = num(gr.lessonsDoneCount);
      fields.grammarLessonsTotal = num(gr.lessonsTotal);
      fields.grammarDoneCount = num(gr.doneCount);
      fields.grammarTotal = num(gr.total);
      fields.grammarAttemptsCount = num(gr.attempts);
      fields.grammarLastPercent = num(gr.lastPercent);
      if (gr.lastAt) fields.grammarLastAt = ts(gr.lastAt);
      fields.grammarDone = { arrayValue: { values: (gr.done || []).slice(0, 160).map(function (d) {
        return { mapValue: { fields: {
          unit: str(d.unit), title: str(d.title),
          bestPercent: num(d.bestPercent), attempts: num(d.attempts),
          passedAt: ts(d.passedAt) } } };
      }) } };
      fields.grammarAttempts = { arrayValue: { values: (summary.grammarAttempts || []).slice(-50).map(function (a) {
        return { mapValue: { fields: {
          unit: str(a.unit), kind: str(a.kind), title: str(a.title),
          score: num(a.score), total: num(a.total), percent: num(a.percent),
          passed: { booleanValue: a.passed === true },
          passPercent: num(a.passPercent), attemptNo: num(a.attemptNo),
          at: ts(a.at),
          wrongDetails: { arrayValue: { values: (a.wrongDetails || []).slice(0, 60).map(function (d) {
            return { mapValue: { fields: {
              q: str(d.q), your: str(d.your), correct: str(d.correct),
              why: str(d.why), word: str(d.word) } } };
          }) } } } } };
      }) } };
      var gadm = summary.grammarAdmin || {};
      fields.grammarAdminUnlock = num(gadm.unlockThrough);
      fields.grammarPracticeAdminUnlock = num(gadm.practiceUnlockThrough);
      fields.grammarPassPercent = num(gadm.passPercent);
      if (gadm.resetAt) fields.grammarResetAt = ts(gadm.resetAt);
    }
    return { fields: fields };
  }
  // قراءة مستند طالب راجع من Firestore REST (طالب راجع يسجل من جديد):
  // الاسم والمرحلة يتمليوا جاهزين وتاريخ التسجيل الأصلي يفضل زي ما هو.
  function firestoreProfileFromDoc(doc) {
    if (!doc || typeof doc !== "object" || !doc.fields) return null;
    var f = doc.fields;
    function str(k) { return (f[k] && typeof f[k].stringValue === "string") ? f[k].stringValue : ""; }
    function ms(k) {
      var v = f[k] && f[k].timestampValue;
      var t = v ? Date.parse(v) : NaN;
      return isFinite(t) && t > 0 ? t : 0;
    }
    var profile = {
      fullName: str("fullName"), email: str("email"), grade: str("grade"),
      photo: str("photo"), provider: str("provider") === "google" ? "google" : "local",
      uid: str("uid"), registeredAt: ms("registeredAt"), lastLoginAt: ms("lastLoginAt"),
      studentCode: normalizeStudentCode(str("studentCode")),
      governorate: isGovernorate(str("governorate")) ? str("governorate") : "",
      city: str("city"),
      blocked: !!(f.blocked && f.blocked.booleanValue === true),
      stationAdminUnlock: Math.max(0, Math.min(100,
        parseInt(f.stationAdminUnlock && f.stationAdminUnlock.integerValue, 10) || 0)),
      stationPassPercent: Math.max(0, Math.min(100,
        parseInt(f.stationPassPercent && f.stationPassPercent.integerValue, 10) || 0)),
      stationResetAt: ms("stationResetAt"),
      grammarAdminUnlock: Math.max(0, Math.min(200,
        parseInt(f.grammarAdminUnlock && f.grammarAdminUnlock.integerValue, 10) || 0)),
      grammarPassPercent: Math.max(0, Math.min(100,
        parseInt(f.grammarPassPercent && f.grammarPassPercent.integerValue, 10) || 0)),
      grammarResetAt: ms("grammarResetAt"),
      grammarPracticeAdminUnlock: Math.max(0, Math.min(100,
        parseInt(f.grammarPracticeAdminUnlock && f.grammarPracticeAdminUnlock.integerValue, 10) || 0))
    };
    if (!profile.fullName && !profile.email && !profile.grade) return null;
    return profile;
  }
  // v0.8 قفل المرحلة: مرحلة الطالب في ملفه على المنصة هي المرجع.
  // الطالب يختارها مرة عند التسجيل، وبعدها المالك/المستر بس يغيّرها من
  // الداشبورد؛ فأي قيمة محلية مختلفة (تعديل قديم أو محاولة تغيير)
  // تتلغي لصالح قيمة المنصة عند المزامنة، وتغيير المالك ينعكس على
  // تطبيق الطالب أول ما يفتح/يزامن. باقي الحقول: الكود وتاريخ التسجيل
  // والحظر من المنصة، والمحافظة/المدينة من المنصة لو المحلي فاضي.
  function mergeCloudProfile(local, cloud) {
    var out = {};
    Object.keys(local || {}).forEach(function (k) { out[k] = local[k]; });
    if (!cloud || typeof cloud !== "object") return out;
    if (isStage(cloud.grade)) out.grade = cloud.grade;
    if (cloud.registeredAt &&
        (!out.registeredAt || cloud.registeredAt < out.registeredAt)) {
      out.registeredAt = cloud.registeredAt;
    }
    if (cloud.studentCode) out.studentCode = cloud.studentCode;
    if (!out.governorate && cloud.governorate) out.governorate = cloud.governorate;
    if (!out.city && cloud.city) out.city = cloud.city;
    out.blocked = cloud.blocked === true;
    return out;
  }


  // ---- كود الطالب الفريد + المحافظة (من غير GPS) ----
  // حروف/أرقام بلا التباس: من غير I وL وO و0 و1.
  var CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  function generateStudentCode(rand) {
    var r = rand || Math.random, out = "KZ-";
    for (var i = 0; i < 6; i++) {
      out += CODE_ALPHABET.charAt(Math.floor(r() * CODE_ALPHABET.length) %
                                  CODE_ALPHABET.length);
    }
    return out;
  }
  function normalizeStudentCode(code) {
    var v = String(code || "").trim().toUpperCase().replace(/\s+/g, "");
    if (/^[A-Z0-9]{6}$/.test(v)) v = "KZ-" + v;
    return isValidStudentCode(v) ? v : "";
  }
  function isValidStudentCode(code) {
    return /^KZ-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(String(code || ""));
  }
  var GOVERNORATES = ["القاهرة", "الجيزة", "الإسكندرية", "الدقهلية",
    "البحر الأحمر", "البحيرة", "الفيوم", "الغربية", "الإسماعيلية",
    "المنوفية", "المنيا", "القليوبية", "الوادي الجديد", "السويس",
    "أسوان", "أسيوط", "بني سويف", "بورسعيد", "دمياط", "الشرقية",
    "جنوب سيناء", "كفر الشيخ", "مطروح", "الأقصر", "قنا",
    "شمال سيناء", "سوهاج"];
  function isGovernorate(name) {
    return GOVERNORATES.indexOf(String(name || "")) !== -1;
  }
  // إيميلات المدير من الإعدادات (مكان واحد: config.js adminEmails).
  function adminEmails(config) {
    var list = (config && Array.isArray(config.adminEmails)) ? config.adminEmails : [];
    if (config && typeof config.adminEmail === "string" && config.adminEmail) {
      list = list.concat([config.adminEmail]);
    }
    var seen = {}, out = [];
    list.forEach(function (e) {
      var v = String(e || "").trim().toLowerCase();
      if (v && !seen[v]) { seen[v] = true; out.push(v); }
    });
    return out;
  }
  function isAdminEmail(config, email) {
    return adminEmails(config).indexOf(String(email || "").trim().toLowerCase()) !== -1;
  }

  // ---- v0.6: وضع مالك كنوز (منفصل تمامًا عن ملف الطالب) ----
  // المالك لا ينشئ ملف طالب ولا كودًا؛ هويته من Google فقط، وإيميله
  // لازم يكون في adminEmails. الدالة دي تنقّي الهوية المخزنة محليًا بس،
  // والتحقق من كونه مالكًا فعليًا بيحصل بـisAdminEmail + قواعد Firestore.
  function sanitizeOwner(raw) {
    if (!raw || typeof raw !== "object") return null;
    var email = validateEmail(raw.email);
    if (!email.ok) return null;
    var uid = typeof raw.uid === "string" ? raw.uid.trim().slice(0, 160) : "";
    if (!uid) return null;
    return { email: email.value, uid: uid,
      displayName: typeof raw.displayName === "string"
        ? raw.displayName.trim().slice(0, 120) : "",
      photo: typeof raw.photo === "string" ? raw.photo.slice(0, 600) : "",
      provider: "google",
      lastLoginAt: (typeof raw.lastLoginAt === "number" && raw.lastLoginAt > 0)
        ? raw.lastLoginAt : 0 };
  }
  function ownerFromGoogle(config, pending, now) {
    if (!pending || !isAdminEmail(config, pending.email)) return null;
    return sanitizeOwner({ email: pending.email, uid: pending.uid,
      displayName: pending.displayName || "", photo: pending.photo || "",
      lastLoginAt: now || Date.now() });
  }
  function isOwnerAccount(config, owner) {
    var clean = sanitizeOwner(owner);
    return !!clean && isAdminEmail(config, clean.email);
  }

  function sanitizeNotifReadIds(raw) {
    if (!Array.isArray(raw)) return [];
    var seen = {}, out = [];
    raw.forEach(function (id) {
      if (typeof id === "string" && id && id.length <= 160 && !seen[id]) {
        seen[id] = true; out.push(id);
      }
    });
    return out.slice(-300);
  }
  // v1.4 مسار Google: أندرويد أصلي، آيفون/آيباد (Safari أو PWA مثبّتة)
  // تحويل redirect على طول لأن popup بيقف/بيتبلوك هناك، وباقي الويب
  // popup مع بديل تحويل لو اتبلوك.
  function googleSignInMode(opts) {
    opts = opts || {};
    if (opts.android) return "android";
    var ua = String(opts.userAgent || "");
    var ios = /iPhone|iPad|iPod/i.test(ua) ||
      (/Macintosh/i.test(ua) && (+opts.maxTouchPoints || 0) > 1);
    if (ios || opts.standalone) return "redirect";
    return "popup";
  }
  var SHARE_URL = "https://kareemahmed22.github.io/konoz/";
  function shareAppText() {
    return "تطبيق كنوز مع مستر خالد الباز — No Pain No Gain 📚\n" +
      "قاموس المستر 100 محطة وامتحانات وواجبات ومتابعة تقدمك في مكان واحد.\n" +
      "نزّله من هنا (أندرويد وآيفون): " + SHARE_URL;
  }

  function defaultState() {
    return { name: "", grade: "", favorites: [], completed: [],
             quizAttempts: 0, bestScore: null, lastScore: null,
             flashcards: {}, mistakes: [],
             profile: null, owner: null, theme: "system",
             examResults: [], homework: {}, activityDays: [],
             dailyCounts: {}, dailyGoal: 10,
             reminder: { enabled: false, hour: 19, minute: 0 },
             notifReadIds: [],
             stations: defaultStationProgress(), grammar: defaultGrammarProgress() };
  }

  function sanitizeFlashcards(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (id) {
      var e = raw[id];
      if (!e || typeof e !== "object") return;
      var known = (typeof e.known === "number" && e.known > 0) ? Math.floor(e.known) : 0;
      var learning = (typeof e.learning === "number" && e.learning > 0) ? Math.floor(e.learning) : 0;
      if (!known && !learning) return;
      out[id] = { known: known, learning: learning,
                  last: e.last === "known" ? "known" : "learning" };
    });
    return out;
  }

  function mistakeWordOf(m) {
    if (m && typeof m.word === "string" && m.word.trim()) return m.word.trim();
    var q = m && typeof m.q === "string" ? m.q : "";
    var hit = q.match(/«([^»]+)»/);
    if (hit && /[A-Za-z]/.test(hit[1])) return hit[1].trim();
    var why = m && typeof m.why === "string" ? m.why : "";
    hit = why.match(/^\s*([A-Za-z][A-Za-z' -]*)\s+تعني/);
    return hit ? hit[1].trim() : "";
  }
  function mistakeStationOf(m) {
    if (m && +m.station >= 1 && +m.station <= 100) return Math.floor(+m.station);
    var src = String((m && m.source) || "") + " " + String((m && m.key) || "");
    var hit = src.match(/(?:محطة|station:)\s*(\d{1,3})/i);
    if (hit) { var n = parseInt(hit[1], 10); if (n >= 1 && n <= 100) return n; }
    var id = String((m && (m.wordId || m.key)) || "");
    hit = id.match(/st(\d{1,3})-/);
    if (hit) { var n2 = parseInt(hit[1], 10); if (n2 >= 1 && n2 <= 100) return n2; }
    return 0;
  }
  // v2.7: الكلمة الواحدة من نفس المحطة مدخل واحد في بنك الأخطاء مهما
  // اتسألت معنى أو عكس أو من قاموس/امتحان؛ التكرار يزوّد العداد بس.
  function canonicalMistakeKey(m) {
    if (!m) return "";
    if (m.kind === "vocab" || mistakeWordOf(m)) {
      var word = normalizeAr(mistakeWordOf(m));
      var station = mistakeStationOf(m);
      if (word) return "vocab:" + (station || "all") + ":" + word;
    }
    if (m.kind === "grammar") {
      return "grammar:" + normalizeAr(m.source || "") + ":" + normalizeAr(m.q || "");
    }
    return (m && typeof m.key === "string" && m.key) ? m.key
      : (m && m.kind ? m.kind : "grammar") + ":" + (m && m.source ? m.source : "") +
        ":" + (m && m.q ? m.q : "");
  }
  function sanitizeMistake(m) {
    if (!m || typeof m !== "object") return null;
    if (typeof m.q !== "string" || !m.q) return null;
    if (!Array.isArray(m.options) || m.options.length < 2) return null;
    var options = m.options.filter(function (o) { return typeof o === "string"; });
    if (options.length !== m.options.length) return null;
    if (typeof m.answer !== "number" || m.answer < 0 || m.answer >= options.length) return null;
    return {
      key: canonicalMistakeKey(m),
      kind: m.kind === "vocab" ? "vocab" : "grammar",
      source: typeof m.source === "string" ? m.source : "",
      station: mistakeStationOf(m), word: mistakeWordOf(m),
      wordId: typeof m.wordId === "string" ? m.wordId : "",
      q: m.q, options: options, answer: Math.floor(m.answer),
      why: typeof m.why === "string" ? m.why : "",
      yourAnswer: (typeof m.yourAnswer === "number" && m.yourAnswer >= 0 && m.yourAnswer < options.length)
        ? Math.floor(m.yourAnswer) : null,
      times: (typeof m.times === "number" && m.times > 0) ? Math.floor(m.times) : 1,
      lastAt: (typeof m.lastAt === "number" && m.lastAt > 0) ? Math.floor(m.lastAt) : 0
    };
  }

  function sanitizeMistakes(raw) {
    if (!Array.isArray(raw)) return [];
    var byKey = {}, out = [];
    raw.forEach(function (m) {
      var clean = sanitizeMistake(m);
      if (!clean) return;
      var old = byKey[clean.key];
      if (!old) { byKey[clean.key] = clean; out.push(clean); return; }
      // تنضيف تكرارات موجودة أصلًا: نسخة واحدة بعدّاد مجموع وآخر إجابة.
      old.times += clean.times;
      if (clean.lastAt >= old.lastAt) {
        old.q = clean.q; old.options = clean.options; old.answer = clean.answer;
        old.why = clean.why || old.why; old.yourAnswer = clean.yourAnswer;
        old.source = clean.source || old.source; old.lastAt = clean.lastAt;
      }
    });
    return out;
  }

  function sanitizeState(raw) {
    var s = defaultState();
    if (!raw || typeof raw !== "object") return s;
    if (typeof raw.name === "string") s.name = raw.name;
    if (typeof raw.grade === "string") s.grade = migrateGrade(raw.grade);
    s.profile = sanitizeProfile(raw.profile);
    s.owner = sanitizeOwner(raw.owner);
    if (s.owner) {
      // وضع مالك: لا ملف طالب في الواجهة أبدًا (حتى لو قديم).
      s.profile = null;
      s.name = s.owner.displayName || "";
    } else if (s.profile) { s.name = s.profile.fullName; s.grade = s.profile.grade; }
    s.theme = sanitizeTheme(raw.theme);
    if (Array.isArray(raw.favorites)) s.favorites = raw.favorites.filter(function (x) { return typeof x === "string"; });
    if (Array.isArray(raw.completed)) s.completed = raw.completed.filter(function (x) { return typeof x === "string"; });
    if (typeof raw.quizAttempts === "number" && raw.quizAttempts >= 0) s.quizAttempts = Math.floor(raw.quizAttempts);
    if (typeof raw.bestScore === "number") s.bestScore = raw.bestScore;
    if (typeof raw.lastScore === "number") s.lastScore = raw.lastScore;
    s.flashcards = sanitizeFlashcards(raw.flashcards);
    s.mistakes = sanitizeMistakes(raw.mistakes);
    s.examResults = sanitizeExamResults(raw.examResults);
    s.homework = sanitizeHomeworkState(raw.homework);
    s.activityDays = sanitizeActivityDays(raw.activityDays);
    s.dailyCounts = sanitizeDailyCounts(raw.dailyCounts);
    s.dailyGoal = sanitizeDailyGoal(raw.dailyGoal);
    s.reminder = sanitizeReminder(raw.reminder);
    s.notifReadIds = sanitizeNotifReadIds(raw.notifReadIds);
    s.stations = sanitizeStationProgress(raw.stations);
    s.grammar = sanitizeGrammarProgress(raw.grammar);
    return s;
  }

  function resetProgress(state) {
    var s = sanitizeState(state);
    s.favorites = []; s.completed = [];
    s.quizAttempts = 0; s.bestScore = null; s.lastScore = null;
    s.flashcards = {}; s.mistakes = [];
    s.examResults = []; s.homework = {};
    s.activityDays = []; s.dailyCounts = {};
    s.stations = defaultStationProgress();
    s.grammar = defaultGrammarProgress();
    return s;
  }

  // ---- فلاش كاردز ----
  // Hard words (marked "لسه بحفظها" more often than "أعرفها") come first
  // and return more often; unseen words sit in the middle.
  function flashWeight(entry) {
    if (!entry) return 0;
    return entry.learning * 2 - entry.known;
  }

  function buildFlashQueue(words, grade, flashcards, rand) {
    var pool = (grade && grade !== "all")
      ? words.filter(function (w) { return w.grade === grade; })
      : words.slice();
    if (!pool.length) pool = words.slice();
    var shuffled = shuffle(pool, rand);
    // Stable sort by weight desc (Array.sort is stable in modern JS).
    shuffled.sort(function (a, b) {
      return flashWeight((flashcards || {})[b.id]) - flashWeight((flashcards || {})[a.id]);
    });
    return shuffled.map(function (w) { return w.id; });
  }

  function recordFlash(flashcards, id, known) {
    var out = sanitizeFlashcards(flashcards);
    var e = out[id] || { known: 0, learning: 0, last: "learning" };
    if (known) { e.known += 1; e.last = "known"; }
    else { e.learning += 1; e.last = "learning"; }
    out[id] = e;
    return out;
  }

  function flashStats(words, grade, flashcards) {
    var pool = (grade && grade !== "all")
      ? words.filter(function (w) { return w.grade === grade; })
      : words;
    var known = 0, learning = 0;
    pool.forEach(function (w) {
      var e = (flashcards || {})[w.id];
      if (!e) return;
      if (e.last === "known") known++; else learning++;
    });
    return { total: pool.length, known: known, learning: learning,
             unseen: pool.length - known - learning };
  }

  // ---- بنك «أخطائي» ----
  function mistakeKey(q) { return canonicalMistakeKey(q); }

  function addMistake(mistakes, question, yourAnswer) {
    var list = sanitizeMistakes(mistakes);
    var entry = sanitizeMistake({
      key: mistakeKey(question), kind: question.kind, source: question.source,
      station: question.station, word: question.word, wordId: question.wordId,
      q: question.q, options: question.options, answer: question.answer,
      why: question.why, yourAnswer: yourAnswer, times: 1, lastAt: Date.now()
    });
    if (!entry) return list;
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === entry.key) {
        list[i].times += 1;
        list[i].yourAnswer = entry.yourAnswer;
        list[i].q = entry.q; list[i].options = entry.options;
        list[i].answer = entry.answer; list[i].why = entry.why;
        list[i].lastAt = entry.lastAt;
        return list;
      }
    }
    list.push(entry);
    return list;
  }

  function removeMistake(mistakes, questionOrKey) {
    var key = typeof questionOrKey === "string" ? questionOrKey : mistakeKey(questionOrKey);
    // مفاتيح قديمة قبل v2.7 تتحول لصيغتها الموحدة قبل المقارنة.
    if (typeof questionOrKey === "string") {
      var probe = sanitizeMistakes(mistakes).filter(function (m) {
        return m.key === key;
      })[0];
      if (!probe) {
        var legacy = (mistakes || []).filter(function (m) {
          return m && m.key === key;
        })[0];
        if (legacy) key = canonicalMistakeKey(legacy);
        else {
          var lm = key.match(/^vocab:([^:]+)$/);
          if (lm) key = "vocab:all:" + normalizeAr(lm[1]);
          lm = key.match(/^station:(\d+):(?:meaning|word):(.+)$/);
          if (lm) key = "vocab:" + lm[1] + ":" + normalizeAr(lm[2]);
        }
      }
    }
    return sanitizeMistakes(mistakes).filter(function (m) { return m.key !== key; });
  }

  function toggleIn(list, id) {
    var out = list.slice(), i = out.indexOf(id);
    if (i === -1) out.push(id); else out.splice(i, 1);
    return out;
  }

  // ---- التحديث داخل التطبيق ----
  function parseUpdate(raw) {
    var u = raw;
    if (typeof raw === "string") { try { u = JSON.parse(raw); } catch (e) { return null; } }
    if (!u || typeof u !== "object") return null;
    var vc = (typeof u.versionCode === "number") ? Math.floor(u.versionCode) : NaN;
    if (!isFinite(vc) || vc <= 0) return null;
    return {
      version: typeof u.version === "string" ? u.version : "",
      versionCode: vc,
      sha256: (typeof u.sha256 === "string" && /^[0-9a-fA-F]{64}$/.test(u.sha256))
        ? u.sha256.toLowerCase() : "",
      notes: Array.isArray(u.notes)
        ? u.notes.filter(function (n) { return typeof n === "string"; }) : [],
      released: typeof u.released === "string" ? u.released : ""
    };
  }

  // newer -> banner (once per version unless manual), equal/older -> nothing.
  function updateDecision(currentVersionCode, remote, seenVersionCode, manual) {
    var u = parseUpdate(remote);
    if (!u) return { action: "error", update: null };
    if (u.versionCode <= currentVersionCode) return { action: "none", update: u };
    if (!manual && seenVersionCode >= u.versionCode) return { action: "silent", update: u };
    return { action: "banner", update: u };
  }

  function hashMatches(expected, actual) {
    return !!expected && !!actual &&
      String(expected).toLowerCase() === String(actual).toLowerCase();
  }


  // ---- v0.4: امتحانات مرحلة الطالب + واجبات + تقدم + تذكير ----
  // المحركات عامة: التعريفات في data.js (exams/homework) عينة موسومة
  // دلوقتي، ولما يوصل محتوى المستر الحقيقي تتبدل التعريفات بس.
  function examsForGrade(data, grade) {
    return (data.exams || []).filter(function (e) { return e.grade === grade; });
  }
  function homeworkForGrade(data, grade) {
    return (data.homework || []).filter(function (h) { return h.grade === grade; });
  }
  function lessonById(data, id) {
    var found = null;
    (data.lessons || []).forEach(function (l) { if (l.id === id) found = l; });
    return found;
  }
  function wordByIdCore(data, id) {
    var found = null;
    (data.words || []).forEach(function (w) { if (w.id === id) found = w; });
    return found;
  }
  // سؤال كلمة: mode=meaning «ما معنى كلمة X؟» أو mode=word «إيه الكلمة
  // اللي معناها كذا؟». المشتتات من نفس المرحلة الأول.
  function vocabQuestion(data, word, mode, rand) {
    var r = rand || Math.random;
    var sameGrade = data.words.filter(function (x) {
      return x.id !== word.id && x.grade === word.grade;
    });
    var others = shuffle(sameGrade.length >= 3 ? sameGrade
      : data.words.filter(function (x) { return x.id !== word.id; }), r).slice(0, 3);
    if (mode === "word") {
      var wopts = shuffle([word.word].concat(others.map(function (x) { return x.word; })), r);
      return { kind: "vocab", source: "قاموس", wordId: word.id,
        key: "vocab-word:" + word.id,
        q: "إيه الكلمة الإنجليزية اللي معناها «" + word.meaning + "»؟",
        options: wopts, answer: wopts.indexOf(word.word), optionsEn: true,
        why: word.word + " تعني: " + word.meaning + ". مثال: " + word.example };
    }
    var mopts = shuffle([word.meaning].concat(others.map(function (x) { return x.meaning; })), r);
    return { kind: "vocab", source: "قاموس", wordId: word.id,
      key: "vocab:" + word.id,
      q: "ما معنى كلمة «" + word.word + "»؟",
      options: mopts, answer: mopts.indexOf(word.meaning), optionsEn: false,
      why: word.word + " تعني: " + word.meaning + ". مثال: " + word.example };
  }
  function grammarQuestions(data, lessonId) {
    var lesson = lessonById(data, lessonId);
    if (!lesson) return [];
    return (lesson.quiz||[]).filter(function (q) { return q.type!=="fill"&&q.type!=="correct"&&q.type!=="open"&&q.options&&q.options.length===4; })
      .map(function (q) {
      return { kind: "grammar", source: lesson.title, lessonId: lesson.id,
        key: "grammar:" + lesson.id + ":" + q.q + "|" + q.options.join("|"),
        q: q.q, options: q.options.slice(), answer: q.answer, why: q.why,
        optionsEn: true };
    });
  }
  // أسئلة امتحان/واجب من تعريفه: قواعد الدرس المرتبط + كلماته.
  function buildDefinedQuestions(data, def, rand) {
    var r = rand || Math.random;
    // دروس الكتاب تدريباتها لحد 15 سؤالًا؛ الواجب/الامتحان المعرف ياخد
    // 3 أسئلة قواعد عشوائية منها + كلماته، زي حجم العينة قبل كده.
    var qs = shuffle(grammarQuestions(data, def.lessonId), r).slice(0, 3);
    (def.wordIds || []).forEach(function (id) {
      var w = wordByIdCore(data, id);
      if (w) qs.push(vocabQuestion(data, w, def.mode === "word" ? "word" : "meaning", r));
    });
    return shuffle(qs, r);
  }
  function percentOf(score, total) {
    return total > 0 ? Math.round((score / total) * 100) : 0;
  }
  function sanitizeExamResults(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (r) {
      if (!r || typeof r !== "object") return;
      if (typeof r.examId !== "string" || !r.examId) return;
      var total = Math.floor(+r.total || 0), score = Math.floor(+r.score || 0);
      if (total <= 0 || score < 0 || score > total) return;
      out.push({ examId: r.examId,
        title: typeof r.title === "string" ? r.title : "",
        grade: isStage(r.grade) ? r.grade : "",
        score: score, total: total, percent: percentOf(score, total),
        at: (typeof r.at === "number" && r.at > 0) ? r.at : 0,
        durationSec: Math.max(0, Math.floor(+r.durationSec || 0)) });
    });
    return out.slice(-50);
  }
  function recordExamResult(results, result) {
    var list = sanitizeExamResults(results);
    var clean = sanitizeExamResults([result]);
    if (clean.length) list.push(clean[0]);
    return list.slice(-50);
  }
  function examSummary(results, examId) {
    var list = sanitizeExamResults(results).filter(function (r) {
      return !examId || r.examId === examId;
    });
    if (!list.length) {
      return { attempts: 0, bestPercent: 0, lastPercent: 0, lastScore: 0,
               lastTotal: 0, lastAt: 0, lastExamId: "", lastExamTitle: "",
               averagePercent: 0 };
    }
    var best = 0, sum = 0;
    list.forEach(function (r) { if (r.percent > best) best = r.percent; sum += r.percent; });
    var last = list[list.length - 1];
    return { attempts: list.length, bestPercent: best,
             lastPercent: last.percent, lastScore: last.score,
             lastTotal: last.total, lastAt: last.at,
             lastExamId: last.examId, lastExamTitle: last.title,
             averagePercent: Math.round(sum / list.length) };
  }
  function sanitizeHomeworkState(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 60).forEach(function (id) {
      var e = raw[id];
      if (!e || typeof e !== "object") return;
      var status = (e.status === "submitted" || e.status === "in_progress")
        ? e.status : "new";
      out[id] = { status: status,
        assignedAt: (typeof e.assignedAt === "number" && e.assignedAt > 0) ? e.assignedAt : 0,
        dueAt: (typeof e.dueAt === "number" && e.dueAt > 0) ? e.dueAt : 0,
        startedAt: (typeof e.startedAt === "number" && e.startedAt > 0) ? e.startedAt : 0,
        submittedAt: (typeof e.submittedAt === "number" && e.submittedAt > 0) ? e.submittedAt : 0,
        score: (typeof e.score === "number" && e.score >= 0) ? Math.floor(e.score) : null,
        total: (typeof e.total === "number" && e.total > 0) ? Math.floor(e.total) : null };
    });
    return out;
  }
  // موعد التسليم يتحسب من أول ظهور الواجب للطالب ويتثبت بعدها.
  function ensureHomeworkAssigned(homework, def, now) {
    var out = sanitizeHomeworkState(homework);
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    if (!out[def.id] || !out[def.id].assignedAt) {
      var prev = out[def.id] || { status: "new", startedAt: 0, submittedAt: 0,
                                   score: null, total: null };
      prev.assignedAt = at;
      prev.dueAt = at + Math.max(1, Math.floor(+def.dueInDays || 3)) * 86400000;
      out[def.id] = prev;
    }
    return out;
  }
  function startHomework(homework, def, now) {
    var out = ensureHomeworkAssigned(homework, def, now);
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    if (out[def.id].status !== "submitted") {
      out[def.id].status = "in_progress";
      if (!out[def.id].startedAt) out[def.id].startedAt = at;
    }
    return out;
  }
  function submitHomework(homework, def, score, total, now) {
    var out = ensureHomeworkAssigned(homework, def, now);
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    out[def.id].status = "submitted";
    out[def.id].submittedAt = at;
    if (!out[def.id].startedAt) out[def.id].startedAt = at;
    out[def.id].score = Math.max(0, Math.floor(+score || 0));
    out[def.id].total = Math.max(0, Math.floor(+total || 0)) || null;
    return out;
  }
  function homeworkSummary(data, grade, homework) {
    var defs = homeworkForGrade(data, grade);
    var state = sanitizeHomeworkState(homework);
    var submitted = 0, inProgress = 0, statuses = {};
    defs.forEach(function (d) {
      var st = state[d.id] ? state[d.id].status : "new";
      statuses[d.id] = st;
      if (st === "submitted") submitted++;
      else if (st === "in_progress") inProgress++;
    });
    return { total: defs.length, submitted: submitted,
             inProgress: inProgress, pending: defs.length - submitted,
             statuses: statuses };
  }
  // ---- نشاط يومي وسلسلة مذاكرة وهدف يومي ----
  function dayKey(date) {
    var d = date || new Date();
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function sanitizeActivityDays(raw) {
    if (!Array.isArray(raw)) return [];
    var seen = {}, out = [];
    raw.forEach(function (k) {
      if (typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k) && !seen[k]) {
        seen[k] = true; out.push(k);
      }
    });
    out.sort();
    return out.slice(-366);
  }
  function sanitizeDailyCounts(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).sort().slice(-60).forEach(function (k) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof raw[k] === "number" && raw[k] > 0) {
        out[k] = Math.min(999, Math.floor(raw[k]));
      }
    });
    return out;
  }
  function sanitizeDailyGoal(raw) {
    var n = Math.floor(+raw || 0);
    return (n >= 1 && n <= 100) ? n : 10;
  }
  // تسجيل نشاط مذاكرة: يحدّث أيام السلسلة وعدّاد اليوم في نسخة جديدة.
  function recordActivity(state, amount, date) {
    var s = sanitizeState(state);
    var key = dayKey(date || new Date());
    if (s.activityDays.indexOf(key) === -1) {
      s.activityDays.push(key); s.activityDays.sort();
      s.activityDays = s.activityDays.slice(-366);
    }
    var add = Math.max(1, Math.floor(+amount || 1));
    s.dailyCounts[key] = Math.min(999, (s.dailyCounts[key] || 0) + add);
    return s;
  }
  function streakDays(activityDays, today) {
    var days = sanitizeActivityDays(activityDays);
    if (!days.length) return 0;
    var cursor = new Date((today || new Date()).getFullYear(),
                          (today || new Date()).getMonth(),
                          (today || new Date()).getDate());
    // السلسلة ما تنكسرش لو لسه ما ذاكرش النهاردة: تبدأ من امبارح.
    if (days.indexOf(dayKey(cursor)) === -1) cursor.setDate(cursor.getDate() - 1);
    var streak = 0;
    while (days.indexOf(dayKey(cursor)) !== -1) {
      streak++; cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }
  function progressReport(data, state, date) {
    var s = sanitizeState(state);
    var grade = s.grade || "";
    // إتقان الكلمات من قاموس محطات المستر (نفس مصدر قسم القاموس).
    var dict = dictionaryWords(data);
    var fs = flashStats(dict.length ? dict : data.words, "all", s.flashcards);
    // v1.9: دروس القواعد من كتاب المستر بترتيب الكتاب، والكتاب مش
    // متقسم مراحل، فالتقدم على الدروس كلها مش درس مرحلة الطالب بس.
    var gradeLessons = (data.lessons || []);
    var doneLessons = gradeLessons.filter(function (l) {
      return s.completed.indexOf(l.id) !== -1;
    }).length;
    var todayKey = dayKey(date || new Date());
    var todayCount = s.dailyCounts[todayKey] || 0;
    return {
      grade: grade,
      wordsKnown: fs.known, wordsLearning: fs.learning,
      wordsTotal: fs.total, wordsUnseen: fs.unseen,
      masteryPercent: percentOf(fs.known, fs.total),
      lessonsDone: doneLessons, lessonsTotal: gradeLessons.length,
      lessonsPercent: percentOf(doneLessons, gradeLessons.length),
      exams: examSummary(s.examResults.concat(
        (s.stations && s.stations.attempts || []).map(function (a) {
          return { score: a.score, total: a.total, percent: a.percent,
                   at: a.at };
        }))),
      examResults: s.examResults.concat(
        (s.stations && s.stations.attempts || []).map(function (a) {
          return { score: a.score, total: a.total, percent: a.percent,
                   at: a.at };
        })).sort(function (a, b) { return (a.at || 0) - (b.at || 0); }),
      homework: homeworkSummary(data, grade, s.homework),
      streak: streakDays(s.activityDays, date || new Date()),
      studiedToday: s.activityDays.indexOf(todayKey) !== -1,
      todayCount: todayCount, dailyGoal: s.dailyGoal,
      dailyPercent: Math.min(100, percentOf(todayCount, s.dailyGoal)),
      mistakes: s.mistakes.length, favorites: s.favorites.length
    };
  }
  // ملخص يترفع لملف الطالب (امتحانات + واجبات) — بلا تفاصيل أسئلة.
  function cloudProgressSummary(data, state, date) {
    var s = sanitizeState(state);
    var report = progressReport(data, s, date || new Date());
    return { exams: examSummary(s.examResults),
             homework: homeworkSummary(data, s.grade, s.homework),
             progress: report, examResults: s.examResults.slice(-20),
             stations: stationSummary(data, s.stations),
             stationAttempts: s.stations.attempts.slice(-50),
             stationAdmin: { unlockThrough: s.stations.adminUnlockThrough,
                             passPercent: s.stations.adminPassPercent,
                             resetAt: s.stations.adminResetAt },
             grammar: grammarSummary(data, s),
             grammarAttempts: s.grammar.attempts.slice(-50),
             grammarAdmin: { unlockThrough: s.grammar.adminUnlockThrough,
                             passPercent: s.grammar.adminPassPercent,
                             practiceUnlockThrough: s.grammar.practiceAdminUnlockThrough,
                             resetAt: s.grammar.adminResetAt } };
  }
  // ---- تذكير مذاكرة يومي ----
  function sanitizeReminder(raw) {
    var r = (raw && typeof raw === "object") ? raw : {};
    var hour = Math.floor(+r.hour), minute = Math.floor(+r.minute);
    if (!(hour >= 0 && hour <= 23)) hour = 19;
    if (!(minute >= 0 && minute <= 59)) minute = 0;
    return { enabled: r.enabled === true, hour: hour, minute: minute };
  }
  function nextReminderAt(reminder, now) {
    var r = sanitizeReminder(reminder);
    if (!r.enabled) return 0;
    var base = now ? new Date(now) : new Date();
    var next = new Date(base.getFullYear(), base.getMonth(), base.getDate(),
                        r.hour, r.minute, 0, 0);
    if (next.getTime() <= base.getTime()) next.setDate(next.getDate() + 1);
    return next.getTime();
  }
  function reminderDueNow(reminder, state, date) {
    var r = sanitizeReminder(reminder);
    if (!r.enabled) return false;
    var now = date || new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    if (mins < r.hour * 60 + r.minute) return false;
    var s = sanitizeState(state);
    return s.activityDays.indexOf(dayKey(now)) === -1;
  }

  // ---- v0.5: محطات كنوز (قاموس مستر خالد، 100 محطة متسلسلة) ----
  // المحطة تفتح اللي بعدها بنجاح امتحانها (حد نجاح افتراضي 70٪،
  // والمدير يقدر يغيّره لطالب أو يفتح له محطة أو يصفّر تقدمه من
  // الداشبورد؛ الحقول دي بتتقرأ من ملف الطالب على المنصة).
  var STATION_PASS_DEFAULT = 70;
  var STATION_EXAM_QUESTIONS = 20;
  var STATION_EXAM_MINUTES = 15;
  function sanitizePassPercent(raw, fallback) {
    var n = Math.floor(+raw || 0);
    if (n >= 1 && n <= 100) return n;
    return (fallback >= 1 && fallback <= 100) ? fallback : STATION_PASS_DEFAULT;
  }
  function defaultStationProgress() {
    return { attempts: [], adminUnlockThrough: 0, adminPassPercent: 0,
             adminResetAt: 0, resetAppliedAt: 0 };
  }
  // تفاصيل غلطات المحاولة (سؤال/إجابتك/الصح/الشرح) عشان الطالب يراجعها
  // من سجل امتحاناته والمالك يشوفها في الداشبورد.
  function sanitizeWrongDetails(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.slice(0, 60).forEach(function (d) {
      if (!d || typeof d !== "object") return;
      var q = typeof d.q === "string" ? d.q.trim().slice(0, 500) : "";
      if (!q) return;
      out.push({ q: q,
        your: typeof d.your === "string" ? d.your.slice(0, 200) : "",
        correct: typeof d.correct === "string" ? d.correct.slice(0, 200) : "",
        why: typeof d.why === "string" ? d.why.slice(0, 500) : "",
        word: typeof d.word === "string" ? d.word.slice(0, 80) : "" });
    });
    return out;
  }
  function sanitizeStationAttempt(a) {
    if (!a || typeof a !== "object") return null;
    var station = Math.floor(+a.station || 0);
    var total = Math.floor(+a.total || 0), score = Math.floor(+a.score || 0);
    if (station < 1 || station > 100 || total <= 0 || score < 0 || score > total) return null;
    var passPercent = sanitizePassPercent(a.passPercent, STATION_PASS_DEFAULT);
    var percent = percentOf(score, total);
    return { id: (typeof a.id === "string" &&
        /^[A-Za-z0-9][A-Za-z0-9_-]{7,79}$/.test(a.id)) ? a.id
        : ((typeof a.at === "number" && a.at > 0)
          ? "att-legacy-" + Math.floor(a.at).toString(36) + "-" + station +
            "-" + Math.max(1, Math.floor(+a.attemptNo || 1)) : ""),
      station: station,
      title: typeof a.title === "string" ? a.title.slice(0, 120) : "",
      score: score, total: total, percent: percent,
      passed: percent >= passPercent, passPercent: passPercent,
      examType: a.examType === "teacher" ? "teacher" : "smart",
      examId: typeof a.examId === "string" ? a.examId.slice(0, 80) : "",
      attemptNo: Math.max(1, Math.floor(+a.attemptNo || 1)),
      at: (typeof a.at === "number" && a.at > 0) ? a.at : 0,
      durationSec: Math.max(0, Math.floor(+a.durationSec || 0)),
      // v2.3: تسليم قسري بسبب الخروج + تسليم أوفلاين + انتظار مزامنة.
      // المحاولات القديمة بلا الحقول دي تفضل عادية (مش معلّقة).
      forcedSubmit: a.forcedSubmit === true ||
        a.submitReason === "exit",
      submitReason: (a.submitReason === "exit" ||
                     a.submitReason === "timeout" ||
                     a.submitReason === "manual") ? a.submitReason : "",
      awayMs: Math.max(0, Math.min(86400000, Math.floor(+a.awayMs || 0))),
      submittedOffline: a.submittedOffline === true,
      syncPending: a.syncPending === true,
      syncedAt: (typeof a.syncedAt === "number" && a.syncedAt > 0)
        ? a.syncedAt : 0,
      wrongWords: Array.isArray(a.wrongWords)
        ? a.wrongWords.filter(function (w) { return typeof w === "string"; })
            .slice(0, 40).map(function (w) { return w.slice(0, 80); }) : [],
      wrongDetails: sanitizeWrongDetails(a.wrongDetails),
      // v2.8: إجابات الطالب نفسها (نص المختار لكل سؤال) عشان المالك
      // يعيد حساب الدرجة من مفتاح الامتحان/القاموس ويكشف أي تزوير.
      answersDetail: sanitizeAnswersDetail(a.answersDetail) };
  }
  function sanitizeAnswersDetail(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.slice(0, 60).forEach(function (d) {
      if (!d || typeof d !== "object") return;
      out.push({
        key: typeof d.key === "string" ? d.key.slice(0, 600) : "",
        q: typeof d.q === "string" ? d.q.slice(0, 500) : "",
        word: typeof d.word === "string" ? d.word.slice(0, 80) : "",
        chosen: typeof d.chosen === "string" ? d.chosen.slice(0, 300) : ""
      });
    });
    return out;
  }
  // إجابات جولة امتحان كما اختارها الطالب فعلًا (نص الخيار، لأن
  // ترتيب الخيارات بيتخلط لكل طالب فالرقم وحده لا يتحقق منه).
  function attemptAnswersDetail(questions, answers) {
    return (questions || []).slice(0, 60).map(function (q, i) {
      var idx = answers ? answers[i] : null;
      return { key: q.key || "", q: q.q || "", word: q.word || "",
        chosen: (idx == null || !q.options || q.options[idx] == null)
          ? "" : String(q.options[idx]) };
    });
  }
  function newAttemptId(now, rand) {
    var r = rand || Math.random;
    var part = Math.floor(r() * 0xffffffff).toString(36) +
      Math.floor(r() * 0xffffffff).toString(36);
    return "att-" + Math.floor(now || Date.now()).toString(36) + "-" + part;
  }
  // v2.8 إعادة حساب درجة محاولة من إجاباتها: امتحان مستر يدوي يقارن
  // بمفتاح الامتحان نفسه، وكلمات المحطة/الذكي تقارن بقاموس المحطة.
  // legacy = محاولة قبل نظام الإجابات (تتحسب بوسمها)، suspicious =
  // الدرجة لا تطابق الإجابات (لا تدخل ترتيب ولا متوسط).
  function verifyAttempt(attempt, exam, words) {
    var a = attempt || {};
    var total = Math.floor(+a.total || 0), score = Math.floor(+a.score || 0);
    var detail = sanitizeAnswersDetail(a.answersDetail);
    if (!detail.length) return { status: "legacy", recomputed: null,
      total: total, reason: "محاولة قبل نظام التحقق بالإجابات" };
    if (detail.length !== total) return { status: "suspicious",
      recomputed: null, total: total,
      reason: "عدد الإجابات لا يطابق عدد الأسئلة" };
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
      if (d.key.indexOf("teacher:") === 0) {
        correct = manual[normalizeAr(d.q)];
      } else {
        var w = byWord[normalizeAr(d.word)];
        if (w) {
          var dirWord = /:(word):/.test(d.key) ||
            d.q.indexOf("الكلمة الإنجليزية") !== -1;
          correct = dirWord ? w.word : w.meaning;
        }
      }
      if (correct == null || correct === "") { unverifiable++; return; }
      if (normalizeAr(d.chosen) === normalizeAr(correct)) recomputed++;
    });
    if (unverifiable) return { status: "unverifiable",
      recomputed: recomputed, total: total,
      reason: unverifiable + " سؤال لا يمكن التحقق منه (امتحان/كلمة تغيرت)" };
    if (recomputed !== score) return { status: "suspicious",
      recomputed: recomputed, total: total,
      reason: "الدرجة لا تطابق الإجابات: المرسلة " + score +
        " والمعاد حسابها " + recomputed };
    return { status: "verified", recomputed: recomputed, total: total,
      reason: "متحقق ✓ الدرجة تطابق الإجابات" };
  }
  // مستند محاولة append-only في students/{uid}/attempts/{id} (REST).
  function attemptDocFields(attempt, uid) {
    var a = sanitizeStationAttempt(attempt);
    if (!a || !a.id) return null;
    function str(v) { return { stringValue: String(v || "") }; }
    function num(v) { return { integerValue: String(Math.floor(+v || 0)) }; }
    function ts(ms) { return { timestampValue:
      new Date((typeof ms === "number" && ms > 0) ? ms : Date.now()).toISOString() }; }
    return { fields: {
      uid: str(uid), station: num(a.station), title: str(a.title),
      score: num(a.score), total: num(a.total), percent: num(a.percent),
      passed: { booleanValue: a.passed === true },
      passPercent: num(a.passPercent), examType: str(a.examType),
      examId: str(a.examId), attemptNo: num(a.attemptNo), at: ts(a.at),
      durationSec: num(a.durationSec),
      forcedSubmit: { booleanValue: a.forcedSubmit === true },
      submitReason: str(a.submitReason), awayMs: num(a.awayMs),
      submittedOffline: { booleanValue: a.submittedOffline === true },
      answersDetail: { arrayValue: { values: a.answersDetail.map(function (d) {
        return { mapValue: { fields: { key: str(d.key), q: str(d.q),
          word: str(d.word), chosen: str(d.chosen) } } };
      }) } },
      wrongWords: { arrayValue: { values: a.wrongWords.map(str) } },
      wrongDetails: { arrayValue: { values: a.wrongDetails.map(function (d) {
        return { mapValue: { fields: { q: str(d.q), your: str(d.your),
          correct: str(d.correct), why: str(d.why), word: str(d.word) } } };
      }) } }
    } };
  }
  function sanitizeStationProgress(raw) {
    var out = defaultStationProgress();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    if (Array.isArray(raw.attempts)) {
      raw.attempts.forEach(function (a) {
        var clean = sanitizeStationAttempt(a);
        if (clean) out.attempts.push(clean);
      });
      out.attempts = out.attempts.slice(-200);
    }
    out.adminUnlockThrough = Math.max(0, Math.min(100,
      Math.floor(+raw.adminUnlockThrough || 0)));
    out.adminPassPercent = Math.max(0, Math.min(100,
      Math.floor(+raw.adminPassPercent || 0)));
    out.adminResetAt = (typeof raw.adminResetAt === "number" && raw.adminResetAt > 0)
      ? raw.adminResetAt : 0;
    out.resetAppliedAt = (typeof raw.resetAppliedAt === "number" && raw.resetAppliedAt > 0)
      ? raw.resetAppliedAt : 0;
    return out;
  }
  // حد النجاح الفعّال: قيمة المدير للطالب لو موجودة، وإلا 70٪.
  function stationPassPercent(progress, examPassPercent) {
    if (examPassPercent) return sanitizePassPercent(examPassPercent, STATION_PASS_DEFAULT);
    var p = sanitizeStationProgress(progress);
    return p.adminPassPercent ? sanitizePassPercent(p.adminPassPercent, STATION_PASS_DEFAULT)
                              : STATION_PASS_DEFAULT;
  }
  function stationAttemptsFor(progress, station) {
    return sanitizeStationProgress(progress).attempts.filter(function (a) {
      return a.station === station;
    });
  }
  function stationBest(progress, station) {
    var list = stationAttemptsFor(progress, station), best = null;
    list.forEach(function (a) { if (!best || a.percent > best.percent) best = a; });
    return best;
  }
  function stationPassed(progress, station) {
    return stationAttemptsFor(progress, station).some(function (a) { return a.passed; });
  }
  // المحطة متاحة لو هي الأولى، أو اللي قبلها ناجحة، أو المدير فتح لحدها.
  function stationAccessible(progress, station) {
    var p = sanitizeStationProgress(progress);
    if (station <= 1) return true;
    if (p.adminUnlockThrough >= station) return true;
    return stationPassed(p, station - 1);
  }
  // حالة كل محطة في الخريطة: done / current / locked / soon.
  // soon = لسه ما اتستوردتش كلماتها (تظهر في الخريطة «قريبًا»).
  function stationStates(data, progress) {
    var p = sanitizeStationProgress(progress);
    var stations = (data && data.stations) || [];
    var currentAssigned = false;
    return stations.map(function (st) {
      var imported = Array.isArray(st.words) && st.words.length > 0;
      var best = stationBest(p, st.n);
      var passed = stationPassed(p, st.n);
      var accessible = stationAccessible(p, st.n);
      var status;
      if (passed) status = "done";
      else if (!imported) status = accessible && !currentAssigned ? "soon-current" : "soon";
      else if (accessible && !currentAssigned) status = "current";
      else if (accessible) status = "open";
      else status = "locked";
      if (status === "current" || status === "soon-current") currentAssigned = true;
      return { n: st.n, titleEn: st.titleEn, titleAr: st.titleAr,
               group: st.group || "", imported: imported,
               wordCount: imported ? st.words.length : 0,
               status: status, accessible: accessible, passed: passed,
               bestPercent: best ? best.percent : 0,
               attempts: stationAttemptsFor(p, st.n).length,
               adminUnlocked: p.adminUnlockThrough >= st.n && st.n > 1 &&
                              !stationPassed(p, st.n - 1) };
    });
  }
  function currentStation(data, progress) {
    var states = stationStates(data, progress);
    for (var i = 0; i < states.length; i++) {
      if (states[i].status === "current" || states[i].status === "soon-current") {
        return states[i].n;
      }
    }
    return states.length ? states[states.length - 1].n : 1;
  }
  function recordStationAttempt(progress, attempt) {
    var p = sanitizeStationProgress(progress);
    var clean = sanitizeStationAttempt(attempt);
    if (!clean) return p;
    clean.attemptNo = stationAttemptsFor(p, clean.station).length + 1;
    if (!clean.id) clean.id = newAttemptId(clean.at || Date.now());
    p.attempts.push(clean);
    p.attempts = p.attempts.slice(-200);
    return p;
  }
  // ---- v2.3: حماية الامتحان + امتحان المستر أوفلاين ----
  // الخروج من التطبيق أثناء أي امتحان (مستر/محطة ذكي) أكتر من 5
  // ثواني = تسليم قسري بالإجابات الحالية ووسم واضح للمالك.
  var EXAM_GUARD_MS = 5000;
  function examGuardDecision(awayStartedAt, now, limitMs) {
    var limit = (typeof limitMs === "number" && limitMs > 0)
      ? limitMs : EXAM_GUARD_MS;
    var start = +awayStartedAt || 0, at = +now || 0;
    if (!start || !at || at < start) {
      return { away: false, expired: false, awayMs: 0,
               remainingMs: limit };
    }
    var awayMs = at - start;
    return { away: true, expired: awayMs >= limit, awayMs: awayMs,
             remainingMs: Math.max(0, limit - awayMs) };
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
    if (a.syncPending === true) {
      parts.push("محفوظ على الجهاز وهيتبعت لما النت يرجع");
    }
    return parts.join(" · ");
  }
  function pendingSyncAttempts(progress) {
    return sanitizeStationProgress(progress).attempts.filter(function (a) {
      return a.syncPending === true;
    });
  }
  // بعد نجاح رفع ملف الطالب فعلًا: المعلّق يبقى متزامنًا محليًا،
  // ونسخة المنصة أصلًا مكتوبة syncPending=false.
  function markAttemptsSynced(progress, syncedAt) {
    var p = sanitizeStationProgress(progress);
    var at = (typeof syncedAt === "number" && syncedAt > 0)
      ? syncedAt : Date.now();
    p.attempts = p.attempts.map(function (a) {
      if (!a.syncPending) return a;
      var out = {}; Object.keys(a).forEach(function (k) { out[k] = a[k]; });
      out.syncPending = false; out.syncedAt = at;
      return out;
    });
    return p;
  }
  // كاش امتحانات المستر على الجهاز: {station: {exam, fetchedAt}}.
  // الامتحان ينزّل أول ما الطالب يفتح بنت (من الإعلانات الموجهة
  // لمرحلته) ويتخزن هنا، فيمتحن أوفلاين بالكامل بعد كده. المنشور
  // بس هو اللي يتخزن؛ إلغاء النشر عند الجلب الجاي يمسحه من الكاش.
  function sanitizeCachedTeacherExams(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (k) {
      var entry = raw[k];
      if (!entry || typeof entry !== "object") return;
      var exam = sanitizeTeacherExam(entry.exam || entry);
      if (!exam || exam.published !== true) return;
      out[String(exam.station)] = {
        exam: exam,
        fetchedAt: (typeof entry.fetchedAt === "number" &&
                    entry.fetchedAt > 0) ? entry.fetchedAt : 0
      };
    });
    return out;
  }
  function cachedTeacherExam(cache, station, stage, now) {
    var clean = sanitizeCachedTeacherExams(cache);
    var entry = clean[String(Math.floor(+station || 0))];
    if (!entry) return null;
    // الكاش الصريح ما يرجعش قبل وقت الظهور أبدًا، حتى لو اتخزن
    // قبل ما المستر يخفي الامتحان أو يأجل ظهوره.
    if (!examRevealed(entry.exam, now)) return null;
    if (stage && !examVisibleToStage(entry.exam, stage, now)) return null;
    return entry;
  }
  // دمج تحكم المدير القادم من المنصة: فتح محطة / حد نجاح / تصفير.
  // التصفير يمسح المحاولات مرة واحدة لكل طلب تصفير جديد.
  function applyStationAdmin(progress, admin) {
    var p = sanitizeStationProgress(progress);
    if (!admin || typeof admin !== "object") return p;
    var unlock = Math.max(0, Math.min(100, Math.floor(+admin.unlockThrough || 0)));
    var pass = Math.max(0, Math.min(100, Math.floor(+admin.passPercent || 0)));
    var resetAt = (typeof admin.resetAt === "number" && admin.resetAt > 0)
      ? admin.resetAt : 0;
    p.adminUnlockThrough = unlock;
    p.adminPassPercent = pass;
    if (resetAt > p.resetAppliedAt) {
      p.attempts = [];
      p.adminResetAt = resetAt;
      p.resetAppliedAt = resetAt;
    } else if (resetAt) {
      p.adminResetAt = Math.max(p.adminResetAt, resetAt);
    }
    return p;
  }
  function stationSummary(data, progress) {
    var p = sanitizeStationProgress(progress);
    var states = stationStates(data, p);
    var done = states.filter(function (s) { return s.passed; }).map(function (s) {
      var passedAttempt = null;
      stationAttemptsFor(p, s.n).forEach(function (a) {
        if (a.passed && !passedAttempt) passedAttempt = a;
      });
      return { station: s.n, bestPercent: s.bestPercent,
               attempts: s.attempts,
               passedAt: passedAttempt ? passedAttempt.at : 0 };
    });
    var last = p.attempts.length ? p.attempts[p.attempts.length - 1] : null;
    return { current: currentStation(data, p), doneCount: done.length,
             done: done, attempts: p.attempts.length,
             lastPercent: last ? last.percent : 0,
             lastStation: last ? last.station : 0,
             lastAt: last ? last.at : 0,
             lastPassed: last ? last.passed : false,
             passPercent: stationPassPercent(p) };
  }

  // ---- v2.4: مراحل القواعد المتسلسلة (ذي محطات القاموس) ----
  // التسلسل: دروس الكتاب 83 بترتيبه ثم مراحل Practise بترتيب الكتاب.
  // اللي بعده لا يفتح إلا بنجاح الحالي بحد 70% (أو حد المالك للطالب).
  // التقدم القديم محفوظ: أي درس في completed يفضل مفتوحًا/مخلّصًا،
  // وكل ما قبله مفتوح (وصل له قبل كده فلا يُقفل عليه شيء).
  var GRAMMAR_PASS_DEFAULT = 70;
  function grammarUnits(data) {
    var units = [];
    var practice = (data && data.practice) || [];
    function pushPractice(pr, i) {
      units.push({ id: pr.id, kind: "practice", n: i + 1, part: "practice",
        title: pr.title || "", titleAr: pr.titleAr || "", pages: pr.pages || [],
        quiz: pr.quiz || [], explain: pr.explain || "",
        afterLesson: pr.afterLesson || 0 });
    }
    ((data && data.lessons) || []).forEach(function (l) {
      units.push({ id: l.id, kind: "lesson", n: l.n, part: l.part || "",
        title: l.title || "", titleAr: l.titleAr || "", pages: l.pages || [],
        quiz: l.quiz || [], explain: l.explain || "" });
      // Practise on Tenses ص211-213 مطبوعة بين درسي 61 و62: مكانها
      // في التسلسل بعد درسها في الكتاب، وباقي Practise بعد الدرس 83.
      practice.forEach(function (pr, i) {
        if (pr.afterLesson === l.n) pushPractice(pr, i);
      });
    });
    practice.forEach(function (pr, i) {
      if (!pr.afterLesson) pushPractice(pr, i);
    });
    return units;
  }
  function defaultGrammarProgress() {
    return { attempts: [], adminUnlockThrough: 0, practiceAdminUnlockThrough: 0, adminPassPercent: 0,
             adminResetAt: 0, resetAppliedAt: 0 };
  }
  function sanitizeGrammarAttempt(a) {
    if (!a || typeof a !== "object") return null;
    var unit = typeof a.unit === "string" ? a.unit.slice(0, 40) : "";
    var total = Math.floor(+a.total || 0), score = Math.floor(+a.score || 0);
    if (!unit || total < 0 || score < 0 || score > Math.max(total, 0)) return null;
    var passPercent = sanitizePassPercent(a.passPercent, GRAMMAR_PASS_DEFAULT);
    var percent = total > 0 ? percentOf(score, total) : 100;
    return { unit: unit, kind: a.kind === "practice" ? "practice" : "lesson",
      title: typeof a.title === "string" ? a.title.slice(0, 160) : "",
      score: score, total: total, percent: percent,
      passed: percent >= passPercent, passPercent: passPercent,
      attemptNo: Math.max(1, Math.floor(+a.attemptNo || 1)),
      at: (typeof a.at === "number" && a.at > 0) ? a.at : 0,
      wrongDetails: sanitizeWrongDetails(a.wrongDetails) };
  }
  function sanitizeGrammarProgress(raw) {
    var out = defaultGrammarProgress();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    if (Array.isArray(raw.attempts)) {
      raw.attempts.forEach(function (a) {
        var clean = sanitizeGrammarAttempt(a);
        if (clean) out.attempts.push(clean);
      });
      out.attempts = out.attempts.slice(-300);
    }
    out.adminUnlockThrough = Math.max(0, Math.min(200,
      Math.floor(+raw.adminUnlockThrough || 0)));
    out.practiceAdminUnlockThrough = Math.max(0, Math.min(100,
      Math.floor(+raw.practiceAdminUnlockThrough || 0)));
    out.adminPassPercent = Math.max(0, Math.min(100,
      Math.floor(+raw.adminPassPercent || 0)));
    out.adminResetAt = (typeof raw.adminResetAt === "number" && raw.adminResetAt > 0)
      ? raw.adminResetAt : 0;
    out.resetAppliedAt = (typeof raw.resetAppliedAt === "number" && raw.resetAppliedAt > 0)
      ? raw.resetAppliedAt : 0;
    return out;
  }
  function grammarPassPercent(progress) {
    var p = sanitizeGrammarProgress(progress);
    return p.adminPassPercent
      ? sanitizePassPercent(p.adminPassPercent, GRAMMAR_PASS_DEFAULT)
      : GRAMMAR_PASS_DEFAULT;
  }
  function grammarAttemptsFor(progress, unitId) {
    return sanitizeGrammarProgress(progress).attempts.filter(function (a) {
      return a.unit === unitId;
    });
  }
  function grammarUnitPassed(data, state, unitId) {
    var s = state || {};
    if ((s.completed || []).indexOf(unitId) !== -1) return true;
    return grammarAttemptsFor(s.grammar, unitId).some(function (a) { return a.passed; });
  }
  // حالات التسلسل: done/current/open/locked + سبب القفل الواضح.
  function grammarStates(data, state) {
    var s = state || {};
    var p = sanitizeGrammarProgress(s.grammar);
    var units = grammarUnits(data);
    // v2.5: مساران مستقلان — دروس القواعد تسلسل، وPractise تسلسل
    // محطات مستقل أوله (pr01) مفتوح من البداية من غير إنهاء الدروس.
    var trackPos = {}, counters = { lesson: 0, practice: 0 };
    units.forEach(function (u) { counters[u.kind]++; trackPos[u.id] = counters[u.kind]; });
    var legacyThrough = { lesson: 0, practice: 0 };
    units.forEach(function (u) {
      if ((s.completed || []).indexOf(u.id) !== -1)
        legacyThrough[u.kind] = Math.max(legacyThrough[u.kind], trackPos[u.id]);
    });
    var prevInTrack = {}, lastOfTrack = {};
    units.forEach(function (u) {
      prevInTrack[u.id] = lastOfTrack[u.kind] || null;
      lastOfTrack[u.kind] = u;
    });
    var currentAssigned = { lesson: false, practice: false };
    return units.map(function (u, i) {
      var pos = i + 1, tpos = trackPos[u.id];
      var attempts = grammarAttemptsFor(p, u.id);
      var best = null;
      attempts.forEach(function (a) { if (!best || a.percent > best.percent) best = a; });
      var passed = grammarUnitPassed(data, s, u.id);
      var prev = prevInTrack[u.id];
      var prevPassed = !prev || grammarUnitPassed(data, s, prev.id);
      var adminOpen = u.kind === "practice"
        ? (p.practiceAdminUnlockThrough >= tpos || p.adminUnlockThrough >= pos)
        : (p.adminUnlockThrough >= tpos || p.adminUnlockThrough >= pos);
      var accessible = tpos === 1 || passed || prevPassed || adminOpen ||
        legacyThrough[u.kind] >= tpos;
      var status;
      if (passed) status = "done";
      else if (accessible && !currentAssigned[u.kind]) status = "current";
      else if (accessible) status = "open";
      else status = "locked";
      if (status === "current") currentAssigned[u.kind] = true;
      return { id: u.id, kind: u.kind, track: u.kind, n: u.n, pos: pos,
        trackPos: tpos, part: u.part,
        title: u.title, titleAr: u.titleAr, pages: u.pages,
        questionCount: (u.quiz || []).length, status: status,
        accessible: accessible, passed: passed,
        bestPercent: best ? best.percent : (passed ? 100 : 0),
        attempts: attempts.length,
        adminUnlocked: adminOpen && !prevPassed && tpos > 1,
        legacy: (s.completed || []).indexOf(u.id) !== -1,
        lockReason: status === "locked" && prev
          ? "خلّص " + (prev.kind === "practice" ? "محطة Practise " + trackPos[prev.id] : "درس " + prev.n) +
            " «" + prev.titleAr + "» بنجاح " + grammarPassPercent(p) + "٪ على الأقل عشان تفتح دي."
          : "" };
    });
  }
  function grammarAccessible(data, state, unitId) {
    var found = null;
    grammarStates(data, state).forEach(function (u) { if (u.id === unitId) found = u; });
    return !!(found && found.accessible);
  }
  function currentGrammarUnit(data, state, track) {
    var states = grammarStates(data, state).filter(function (u) {
      return !track || u.kind === track;
    });
    for (var i = 0; i < states.length; i++) {
      if (states[i].status === "current") return states[i];
    }
    return states.length ? states[states.length - 1] : null;
  }
  function recordGrammarAttempt(progress, attempt) {
    var p = sanitizeGrammarProgress(progress);
    var clean = sanitizeGrammarAttempt(attempt);
    if (!clean) return p;
    clean.attemptNo = grammarAttemptsFor(p, clean.unit).length + 1;
    p.attempts.push(clean);
    p.attempts = p.attempts.slice(-300);
    return p;
  }
  function applyGrammarAdmin(progress, admin) {
    var p = sanitizeGrammarProgress(progress);
    if (!admin || typeof admin !== "object") return p;
    p.adminUnlockThrough = Math.max(0, Math.min(200,
      Math.floor(+admin.unlockThrough || 0)));
    p.practiceAdminUnlockThrough = Math.max(0, Math.min(100,
      Math.floor(+admin.practiceUnlockThrough || 0)));
    p.adminPassPercent = Math.max(0, Math.min(100,
      Math.floor(+admin.passPercent || 0)));
    var resetAt = (typeof admin.resetAt === "number" && admin.resetAt > 0)
      ? admin.resetAt : 0;
    if (resetAt > p.resetAppliedAt) {
      p.attempts = [];
      p.adminResetAt = resetAt;
      p.resetAppliedAt = resetAt;
    } else if (resetAt) {
      p.adminResetAt = Math.max(p.adminResetAt, resetAt);
    }
    return p;
  }
  function grammarSummary(data, state) {
    var s = state || {};
    var p = sanitizeGrammarProgress(s.grammar);
    var states = grammarStates(data, s);
    var done = states.filter(function (u) { return u.passed; }).map(function (u) {
      var passedAttempt = null;
      grammarAttemptsFor(p, u.id).forEach(function (a) {
        if (a.passed && !passedAttempt) passedAttempt = a;
      });
      return { unit: u.id, title: u.titleAr || u.title,
        bestPercent: u.bestPercent, attempts: u.attempts,
        passedAt: passedAttempt ? passedAttempt.at : 0 };
    });
    var last = p.attempts.length ? p.attempts[p.attempts.length - 1] : null;
    var cur = currentGrammarUnit(data, s, "lesson");
    var pcur = currentGrammarUnit(data, s, "practice");
    var lessons = states.filter(function (u) { return u.kind === "lesson"; });
    var practice = states.filter(function (u) { return u.kind === "practice"; });
    return { current: cur ? cur.trackPos : 1, currentId: cur ? cur.id : "",
      practiceCurrent: pcur ? pcur.trackPos : 1,
      practiceCurrentId: pcur ? pcur.id : "",
      lessonsDoneCount: lessons.filter(function (u) { return u.passed; }).length,
      lessonsTotal: lessons.length,
      practiceDoneCount: practice.filter(function (u) { return u.passed; }).length,
      practiceTotal: practice.length,
      doneCount: done.length, total: states.length, done: done,
      attempts: p.attempts.length,
      lastPercent: last ? last.percent : 0, lastAt: last ? last.at : 0,
      passPercent: grammarPassPercent(p) };
  }
  // مقارنة مرنة لإجابات ملء الفراغ/التصحيح: حالة أحرف ومسافات
  // وعلامات ترقيم طرفية واختصارات شائعة، من غير تساهل يغيّر المعنى.
  function normalizeAnswerText(v) {
    var t = String(v == null ? "" : v).trim().toLowerCase()
      .replace(/[’‘]/g, "'").replace(/[“”]/g, '"')
      .replace(/\s+/g, " ").replace(/[.!?]+$/, "");
    var contractions = { "don't": "do not", "doesn't": "does not",
      "didn't": "did not", "can't": "cannot", "won't": "will not",
      "isn't": "is not", "aren't": "are not", "wasn't": "was not",
      "weren't": "were not", "haven't": "have not", "hasn't": "has not",
      "hadn't": "had not", "i'm": "i am", "it's": "it is",
      "that's": "that is", "there's": "there is", "i've": "i have",
      "we've": "we have", "they've": "they have", "i'll": "i will",
      "he's": "he is", "she's": "she is" };
    Object.keys(contractions).forEach(function (k) {
      t = t.split(k).join(contractions[k]);
    });
    return t.replace(/\s+/g, " ").trim();
  }
  function checkTextAnswer(question, value) {
    var given = normalizeAnswerText(value);
    if (!given) return false;
    var accepts = (question && question.accept) || [];
    if (question && question.model) accepts = accepts.concat([question.model]);
    return accepts.some(function (a) { return normalizeAnswerText(a) === given; });
  }

  // كلمات محطة بصيغة موحدة {id, word, meaning, extra} من التخزين
  // المضغوط. المعرف ثابت st{محطة}-{ترتيب}، وتعديلات المالك/المستر
  // (wordEdits من Firestore) بتتطبق هنا في طبقة البيانات نفسها، فتوصل
  // للمحطة والقاموس والفلاش كاردز والامتحانات وكلمة اليوم مرة واحدة.
  // الكلمة المعدّلة شايلة original (نص الكتاب) وedited=true.
  function stationWords(data, station, edits) {
    var st = null;
    ((data && data.stations) || []).forEach(function (s) {
      if (s.n === station) st = s;
    });
    if (!st || !Array.isArray(st.words)) return [];
    var cleanEdits = sanitizeWordEdits(edits);
    return st.words.map(function (w) {
      if (Array.isArray(w)) {
        return { word: w[0] || "", meaning: w[1] || "", extra: w[2] || "" };
      }
      return { word: w.word || "", meaning: w.meaning || "", extra: w.extra || "" };
    }).filter(function (w) { return w.word && w.meaning; })
      .map(function (w, i) {
        var id = "st" + station + "-" + i;
        var edit = cleanEdits[id];
        if (!edit) {
          return { id: id, word: w.word, meaning: w.meaning,
                   extra: w.extra || "", edited: false };
        }
        return { id: id, word: edit.word, meaning: edit.meaning,
                 extra: edit.extra || "", edited: true,
                 original: { word: w.word, meaning: w.meaning,
                             extra: w.extra || "" },
                 editedBy: edit.editedBy || "",
                 editedAt: edit.updatedAt || 0 };
      });
  }
  function stationByNumber(data, station) {
    var found = null;
    ((data && data.stations) || []).forEach(function (s) {
      if (s.n === station) found = s;
    });
    return found;
  }

  // ---- v0.8: قسم القاموس من كلمات محطات الكتاب (مصدر واحد) ----
  // كلمات القاموس مش نسخة تانية من البيانات: بتتولّد من نفس
  // KONOZ_DATA.stations المستوردة، وكل كلمة شايلة مصدرها (رقم المحطة
  // وعنوانها ومجموعتها). المعرف ثابت st{محطة}-{ترتيبها في المحطة}
  // عشان المفضلة والفلاش كاردز يفضلوا مربوطين بيها عبر النسخ.
  function dictionaryWords(data, edits) {
    var out = [];
    ((data && data.stations) || []).forEach(function (st) {
      if (!Array.isArray(st.words) || !st.words.length) return;
      stationWords(data, st.n, edits).forEach(function (w, i) {
        out.push({ id: w.id, word: w.word,
          meaning: w.meaning, extra: w.extra || "",
          edited: w.edited === true, original: w.original || null,
          editedBy: w.editedBy || "", editedAt: w.editedAt || 0,
          station: st.n, stationTitleAr: st.titleAr || "",
          stationTitleEn: st.titleEn || "", group: st.group || "" });
      });
    });
    return out;
  }

  // v2.6: القاموس لمحطات الطالب المفتوحة/المخلّصة فقط. المحطة
  // المقفولة لا تظهر كلماتها بحثًا ولا تصفحًا ولا كلمة يوم ولا فلاش.
  function accessibleStationNumbers(data, progress) {
    return stationStates(data, progress).filter(function (st) {
      return st.accessible && st.imported;
    }).map(function (st) { return st.n; });
  }
  function accessibleDictionaryWords(data, progress, edits) {
    var open = {};
    accessibleStationNumbers(data, progress).forEach(function (n) { open[n] = true; });
    return dictionaryWords(data, edits).filter(function (w) { return !!open[w.station]; });
  }
  function dictionaryBrowse(data, progress, edits) {
    var states = stationStates(data, progress);
    var counts = {};
    dictionaryWords(data, edits).forEach(function (w) {
      counts[w.station] = (counts[w.station] || 0) + 1;
    });
    var stations = states.map(function (st) {
      return { n: st.n, titleAr: st.titleAr, titleEn: st.titleEn,
        group: st.group || "", wordCount: counts[st.n] || st.wordCount || 0,
        status: st.status, accessible: !!(st.accessible && st.imported),
        passed: !!st.passed, imported: !!st.imported };
    });
    var groups = [], byGroup = {};
    stations.forEach(function (st) {
      var g = st.group || "أقسام الكتاب";
      if (!byGroup[g]) {
        byGroup[g] = { id: g, label: g, stations: [], stationCount: 0,
          openStations: 0, lockedStations: 0, wordCount: 0, openWords: 0 };
        groups.push(byGroup[g]);
      }
      var row = byGroup[g];
      row.stations.push(st); row.stationCount++;
      row.wordCount += st.wordCount;
      if (st.accessible) { row.openStations++; row.openWords += st.wordCount; }
      else row.lockedStations++;
    });
    var openStations = stations.filter(function (st) { return st.accessible; });
    return { groups: groups, stations: stations,
      openStations: openStations.length,
      lockedStations: stations.length - openStations.length,
      openWords: openStations.reduce(function (a, st) { return a + st.wordCount; }, 0),
      totalWords: stations.reduce(function (a, st) { return a + st.wordCount; }, 0) };
  }
  function dictionaryGroups(words) {
    var seen = [], out = [];
    (words || []).forEach(function (w) {
      if (w.group && seen.indexOf(w.group) === -1) {
        seen.push(w.group); out.push(w.group);
      }
    });
    return out;
  }
  function dictionaryStations(words) {
    var seen = {}, out = [];
    (words || []).forEach(function (w) {
      if (seen[w.station]) return;
      seen[w.station] = true;
      out.push({ n: w.station, titleAr: w.stationTitleAr,
                 titleEn: w.stationTitleEn, group: w.group });
    });
    return out.sort(function (a, b) { return a.n - b.n; });
  }
  // ترتيب متنوع للعرض العام: تناوب بين المحطات (كلمة من كل محطة
  // بالدور) مع إزاحة بداية كل محطة، فأول شاشة فيها كلمات من محطات
  // كتير مختلفة مش محطة واحدة ورا بعضها، والترتيب ثابت كل فتح.
  function diverseDictionaryOrder(words) {
    var byStation = {}, order = [];
    (words || []).forEach(function (w) {
      if (!byStation[w.station]) { byStation[w.station] = []; order.push(w.station); }
      byStation[w.station].push(w);
    });
    order.sort(function (a, b) { return a - b; });
    var queues = order.map(function (n) {
      var list = byStation[n];
      var start = list.length ? (n * 37) % list.length : 0;
      return list.slice(start).concat(list.slice(0, start));
    });
    var out = [], remaining = (words || []).length, idx = 0;
    while (remaining > 0) {
      queues.forEach(function (q) {
        if (idx < q.length) { out.push(q[idx]); remaining--; }
      });
      idx++;
    }
    return out;
  }
  // فلترة القاموس: بحث عربي/إنجليزي (في الكلمة والمعنى والملحوظة) +
  // مجموعة + محطة + مفضلة. محطة واحدة أو بحث = ترتيب الكتاب؛ عرض
  // عام/مجموعة من غير بحث = ترتيب متنوع بين المحطات.
  function filterDictionaryWords(words, opts) {
    opts = opts || {};
    var out = (words || []).slice();
    var station = Math.floor(+opts.station || 0);
    if (station >= 1) out = out.filter(function (w) { return w.station === station; });
    if (opts.group && opts.group !== "all") {
      out = out.filter(function (w) { return w.group === opts.group; });
    }
    if (opts.favOnly) {
      var favs = opts.favorites || [];
      out = out.filter(function (w) { return favs.indexOf(w.id) !== -1; });
    }
    var q = normalizeAr(opts.query || "");
    if (q) {
      out = out.filter(function (w) {
        return normalizeAr(w.word).indexOf(q) !== -1 ||
               normalizeAr(w.meaning).indexOf(q) !== -1 ||
               normalizeAr(w.extra || "").indexOf(q) !== -1;
      });
      return out;
    }
    if (station >= 1 || opts.favOnly) return out;
    return diverseDictionaryOrder(out);
  }
  // كلمة اليوم من كلمات محطات الكتاب، ثابتة طول اليوم وتتغير كل يوم.
  function dictionaryWordOfDay(data, date, edits, stationProgress) {
    var pool = (stationProgress ? accessibleDictionaryWords(data, stationProgress, edits) : dictionaryWords(data, edits)).filter(function (w) {
      return !isNoMeaningWord(w);
    });
    if (!pool.length) return null;
    var d = date || new Date();
    var idx = (d.getFullYear() * 372 + dayIndex(d)) % pool.length;
    return pool[idx];
  }
  // جولة فلاش كاردز من كلمات القاموس: 20 بطاقة متنوعة، الصعب الأول.
  function buildDictionaryFlashQueue(words, flashcards, rand, limit) {
    var cap = Math.max(1, Math.floor(+limit || 20));
    var shuffled = shuffle((words || []).slice(), rand);
    shuffled.sort(function (a, b) {
      return flashWeight((flashcards || {})[b.id]) -
             flashWeight((flashcards || {})[a.id]);
    });
    return shuffled.slice(0, cap).map(function (w) { return w.id; });
  }
  // ---- مذاكرة المحطة للحفظ: مسار واحد لكل الكلمات + مراجعة صعب ----
  // علامة «حفظتها/لسه» لكل كلمة بتتخزن في نفس flashcards بتاعة
  // القاموس (نفس معرف st{محطة}-{ترتيب})، فتقدم المحطة والقاموس واحد
  // وبيفضل زي ما هو مهما اتغير شكل المذاكرة.
  function stationWordStatus(word, flashcards) {
    var e = word && (flashcards || {})[word.id];
    if (!e) return "new";
    return e.last === "known" ? "known" : "learning";
  }
  function stationStudyStats(words, flashcards) {
    var known = 0, learning = 0;
    (words || []).forEach(function (w) {
      var st = stationWordStatus(w, flashcards);
      if (st === "known") known++;
      else if (st === "learning") learning++;
    });
    var total = (words || []).length;
    return { total: total, known: known, learning: learning,
             unseen: total - known - learning,
             percent: percentOf(known, total) };
  }
  // نقطة استكمال المسار: أول كلمة لسه ما اتحفظتش (لسه بحفظها أو جديدة)
  // بترتيب الكتاب، فالطالب يكمّل من مكانه من غير ما يختار حاجة.
  // -1 معناها كل كلمات المحطة محفوظة.
  function stationResumeIndex(words, flashcards) {
    for (var i = 0; i < (words || []).length; i++) {
      if (stationWordStatus(words[i], flashcards) !== "known") return i;
    }
    return -1;
  }
  // قائمة كلمات المحطة كلها في مكان واحد: فلترة بالحالة + بحث.
  // filter: all | known | learning | new
  function filterStationWords(words, flashcards, filter, query) {
    var q = normalizeAr(query || "");
    return (words || []).filter(function (w) {
      if (filter && filter !== "all" &&
          stationWordStatus(w, flashcards) !== filter) return false;
      if (!q) return true;
      return normalizeAr(w.word).indexOf(q) !== -1 ||
             normalizeAr(w.meaning).indexOf(q) !== -1 ||
             normalizeAr(w.extra || "").indexOf(q) !== -1;
    });
  }
  // مراجعة سريعة قبل الامتحان: الصعب (لسه بحفظها) الأول، بعده اللي
  // ما شافهاش، ولو كله محفوظ يراجع عينة من المحفوظ للتثبيت.
  function buildStationReviewQueue(words, flashcards, limit, rand) {
    var cap = Math.max(1, Math.floor(+limit || 10));
    var learning = [], unseen = [], known = [];
    (words || []).forEach(function (w) {
      var e = (flashcards || {})[w.id];
      if (!e) unseen.push(w);
      else if (e.last === "known") known.push(w);
      else learning.push(w);
    });
    learning.sort(function (a, b) {
      return flashWeight((flashcards || {})[b.id]) -
             flashWeight((flashcards || {})[a.id]);
    });
    var queue = learning.concat(shuffle(unseen, rand));
    if (queue.length < cap) queue = queue.concat(shuffle(known, rand));
    return queue.slice(0, cap).map(function (w) { return w.id; });
  }
  // سؤال تدريب من كلمة قاموس (معنى/عكس) بمشتتات من كلمات القاموس
  // نفسها، من غير تكرار ومن غير بديل صحيح تاني لنفس المدخل.
  function dictionaryQuestion(words, word, mode, rand) {
    var r = rand || Math.random;
    if (isNoMeaningWord(word)) return null;
    var pool = (words || []).filter(function (x) {
      return !isNoMeaningWord(x) &&
             normalizeAr(x.word) !== normalizeAr(word.word) &&
             normalizeAr(x.meaning) !== normalizeAr(word.meaning);
    });
    var distractors = [], seen = {};
    shuffle(pool, r).forEach(function (x) {
      var key = normalizeAr(mode === "word" ? x.word : x.meaning);
      if (distractors.length < 3 && !seen[key]) {
        seen[key] = true; distractors.push(x);
      }
    });
    if (distractors.length < 3) return null;
    var source = "قاموس المحطة " + word.station + " — " + word.stationTitleAr;
    var why = word.word + " تعني: " + word.meaning +
              (word.extra ? " (" + word.extra + ")" : "") +
              ". من المحطة " + word.station + " — " + word.stationTitleAr + ".";
    if (mode === "word") {
      var wopts = shuffle([word.word].concat(distractors.map(function (x) {
        return x.word;
      })), r);
      return { kind: "vocab", source: source, wordId: word.id,
        station: word.station, word: word.word, meaning: word.meaning,
        key: "dict:word:" + word.id,
        q: "إيه الكلمة الإنجليزية اللي معناها «" + word.meaning + "»؟",
        options: wopts, answer: wopts.indexOf(word.word), optionsEn: true,
        why: why };
    }
    var mopts = shuffle([word.meaning].concat(distractors.map(function (x) {
      return x.meaning;
    })), r);
    return { kind: "vocab", source: source, wordId: word.id,
      station: word.station, word: word.word, meaning: word.meaning,
      key: "dict:meaning:" + word.id,
      q: "ما معنى كلمة «" + word.word + "»؟",
      options: mopts, answer: mopts.indexOf(word.meaning), optionsEn: false,
      why: why };
  }
  // سؤال كلمة من محطة: معنى الكلمة أو العكس، مشتتات من نفس المحطة
  // من غير تكرار ومن غير معنى/كلمة بديلة صحيحة لنفس المدخل.
  function stationQuestion(words, word, mode, rand, station) {
    var r = rand || Math.random;
    if (isNoMeaningWord(word)) return null;
    var pool = words.filter(function (x) {
      return !isNoMeaningWord(x) &&
             normalizeAr(x.word) !== normalizeAr(word.word) &&
             normalizeAr(x.meaning) !== normalizeAr(word.meaning);
    });
    var distractors = [], seen = {};
    shuffle(pool, r).forEach(function (x) {
      var key = normalizeAr(mode === "word" ? x.word : x.meaning);
      if (distractors.length < 3 && !seen[key]) {
        seen[key] = true; distractors.push(x);
      }
    });
    if (distractors.length < 3) return null;
    if (mode === "word") {
      var wopts = shuffle([word.word].concat(distractors.map(function (x) {
        return x.word;
      })), r);
      return { kind: "vocab", source: "محطة " + station, station: station,
        word: word.word, meaning: word.meaning, wordId: word.id || "",
        key: "station:" + station + ":word:" + normalizeAr(word.word),
        q: "إيه الكلمة الإنجليزية اللي معناها «" + word.meaning + "»؟",
        options: wopts, answer: wopts.indexOf(word.word), optionsEn: true,
        why: word.word + " تعني: " + word.meaning +
             (word.extra ? " (" + word.extra + ")" : "") };
    }
    var mopts = shuffle([word.meaning].concat(distractors.map(function (x) {
      return x.meaning;
    })), r);
    return { kind: "vocab", source: "محطة " + station, station: station,
      word: word.word, meaning: word.meaning, wordId: word.id || "",
      key: "station:" + station + ":meaning:" + normalizeAr(word.word),
      q: "ما معنى كلمة «" + word.word + "»؟",
      options: mopts, answer: mopts.indexOf(word.meaning), optionsEn: false,
      why: word.word + " تعني: " + word.meaning +
           (word.extra ? " (" + word.extra + ")" : "") };
  }
  // الامتحان الذكي: كلمات عشوائية من المحطة من غير تكرار، نصها معنى
  // ونصها عكس، ولو المحطة صغيرة يمتحن على كلماتها كلها.
  function buildStationExam(data, station, opts) {
    opts = opts || {};
    var r = opts.rand || Math.random;
    var words = stationWords(data, station, opts.edits);
    var seen = {}, unique = [];
    words.forEach(function (w) {
      if (isNoMeaningWord(w)) return;
      var key = normalizeAr(w.word) + "|" + normalizeAr(w.meaning);
      if (!seen[key]) { seen[key] = true; unique.push(w); }
    });
    var count = Math.max(1, Math.min(
      Math.floor(+opts.count || STATION_EXAM_QUESTIONS), unique.length));
    var picked = shuffle(unique, r).slice(0, count);
    var questions = [];
    picked.forEach(function (w, i) {
      var q = stationQuestion(unique, w, i % 2 === 0 ? "meaning" : "word", r, station);
      if (q) questions.push(q);
    });
    return shuffle(questions, r);
  }
  // امتحان المستر المنشور في Firestore (مجموعة stationExams).
  function sanitizeTeacherExam(raw) {
    if (!raw || typeof raw !== "object") return null;
    var station = Math.floor(+raw.station || 0);
    if (station < 1 || station > 100) return null;
    var questions = [];
    if (Array.isArray(raw.questions)) {
      raw.questions.slice(0, 60).forEach(function (q) {
        if (!q || typeof q.q !== "string" || !q.q.trim()) return;
        if (!Array.isArray(q.options)) return;
        var options = q.options.filter(function (o) {
          return typeof o === "string" && o.trim();
        }).slice(0, 6);
        var answer = Math.floor(+q.answer);
        if (options.length < 2 || !(answer >= 0 && answer < options.length)) return;
        questions.push({ q: q.q.trim().slice(0, 500), options: options,
          answer: answer,
          why: typeof q.why === "string" ? q.why.slice(0, 500) : "",
          word: typeof q.word === "string" ? q.word.slice(0, 80) : "" });
      });
    }
    var wordKeys = Array.isArray(raw.wordKeys)
      ? raw.wordKeys.filter(function (w) { return typeof w === "string" && w.trim(); })
          .slice(0, 200).map(function (w) { return w.trim().toLowerCase(); }) : [];
    var mode = raw.mode === "manual" ? "manual" : "words";
    var targetStages = sanitizeTargetStages(raw.targetStages);
    if (mode === "manual" && !questions.length) return null;
    return { id: typeof raw.id === "string" ? raw.id.slice(0, 80) : "",
      station: station,
      title: typeof raw.title === "string" && raw.title.trim()
        ? raw.title.trim().slice(0, 120) : "امتحان المحطة " + station,
      mode: mode, wordKeys: wordKeys, questions: questions,
      questionCount: Math.max(1, Math.min(60,
        Math.floor(+raw.questionCount || STATION_EXAM_QUESTIONS))),
      durationMin: Math.max(1, Math.min(180,
        Math.floor(+raw.durationMin || STATION_EXAM_MINUTES))),
      passPercent: sanitizePassPercent(raw.passPercent, STATION_PASS_DEFAULT),
      targetStages: targetStages,
      completionPercent: sanitizeCompletionPercent(raw.completionPercent),
      publishedAt: (typeof raw.publishedAt === "number" && raw.publishedAt > 0)
        ? raw.publishedAt : 0,
      published: raw.published === true,
      // v2.3 إظهار مجدول/يدوي: revealAt وقت الظهور (0 = فورًا)،
      // وmanualHidden مخفي لحد ما المستر يظهره بدوسة.
      revealAt: (typeof raw.revealAt === "number" && raw.revealAt > 0)
        ? raw.revealAt : 0,
      manualHidden: raw.manualHidden === true,
      updatedAt: (typeof raw.updatedAt === "number" && raw.updatedAt > 0)
        ? raw.updatedAt : 0,
      updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy.slice(0, 120) : "" };
  }
  // أسئلة امتحان المستر: يدوية زي ما كتبها (خيارات مخلوطة)، أو من
  // كلمات اختارها من المحطة، أو عدد أسئلة عشوائي من المحطة.
  function buildTeacherExamQuestions(data, exam, rand, edits) {
    var r = rand || Math.random;
    var clean = sanitizeTeacherExam(exam);
    if (!clean) return [];
    if (clean.mode === "manual") {
      return shuffle(clean.questions.map(function (q) {
        var order = shuffle(q.options.map(function (o, i) { return i; }), r);
        return { kind: "vocab", source: clean.title, station: clean.station,
          word: q.word || "", meaning: "",
          key: "teacher:" + clean.id + ":" + q.q,
          q: q.q, options: order.map(function (i) { return q.options[i]; }),
          answer: order.indexOf(q.answer),
          optionsEn: /[A-Za-z]/.test(q.options[0] || ""),
          why: q.why || ("الإجابة الصحيحة: " + q.options[q.answer]) };
      }), r);
    }
    var words = stationWords(data, clean.station, edits);
    if (clean.wordKeys.length) {
      var wanted = {};
      clean.wordKeys.forEach(function (k) { wanted[normalizeAr(k)] = true; });
      var chosen = words.filter(function (w) {
        if (isNoMeaningWord(w)) return false;
        // كلمات اختارها المستر قبل تعديل إملائها تفضل مربوطة بالكلمة
        // نفسها: المطابقة بالصيغة المعدّلة أو بصيغة الكتاب الأصلية.
        return wanted[normalizeAr(w.word)] ||
               (w.original && wanted[normalizeAr(w.original.word)]);
      });
      if (chosen.length) {
        var qs = [];
        shuffle(chosen, r).slice(0, clean.questionCount).forEach(function (w, i) {
          var q = stationQuestion(words, w, i % 2 === 0 ? "meaning" : "word",
                                  r, clean.station);
          if (q) qs.push(q);
        });
        return shuffle(qs, r);
      }
    }
    return buildStationExam(data, clean.station,
                            { count: clean.questionCount, rand: r, edits: edits });
  }
  // فك مستند امتحان محطة راجع من Firestore REST.
  function teacherExamFromDoc(doc) {
    if (!doc || !doc.fields) return null;
    var f = doc.fields;
    function str(k) { return (f[k] && typeof f[k].stringValue === "string") ? f[k].stringValue : ""; }
    function num(k) { return parseInt(f[k] && f[k].integerValue, 10) || 0; }
    function arr(k) {
      return ((f[k] && f[k].arrayValue && f[k].arrayValue.values) || []);
    }
    var exam = {
      id: String(doc.name || "").split("/").pop() || str("id"),
      station: num("station"), title: str("title"), mode: str("mode"),
      questionCount: num("questionCount"), durationMin: num("durationMin"),
      passPercent: num("passPercent"),
      published: !!(f.published && f.published.booleanValue === true),
      revealAt: f.revealAt && f.revealAt.timestampValue
        ? Date.parse(f.revealAt.timestampValue) || 0 : 0,
      manualHidden: !!(f.manualHidden &&
        f.manualHidden.booleanValue === true),
      targetStages: arr("targetStages").map(function (v) {
        return v.stringValue || ""; }),
      completionPercent: num("completionPercent"),
      publishedAt: f.publishedAt && f.publishedAt.timestampValue
        ? Date.parse(f.publishedAt.timestampValue) || 0 : 0,
      updatedBy: str("updatedBy"),
      updatedAt: f.updatedAt && f.updatedAt.timestampValue
        ? Date.parse(f.updatedAt.timestampValue) || 0 : 0,
      wordKeys: arr("wordKeys").map(function (v) { return v.stringValue || ""; }),
      questions: arr("questions").map(function (v) {
        var qf = (v.mapValue && v.mapValue.fields) || {};
        return { q: (qf.q && qf.q.stringValue) || "",
          options: ((qf.options && qf.options.arrayValue &&
                     qf.options.arrayValue.values) || [])
            .map(function (o) { return o.stringValue || ""; }),
          answer: parseInt(qf.answer && qf.answer.integerValue, 10) || 0,
          why: (qf.why && qf.why.stringValue) || "",
          word: (qf.word && qf.word.stringValue) || "" };
      })
    };
    return sanitizeTeacherExam(exam);
  }

  // ---- v2.7: نطق مكتوب بالعربي بلهجة مصرية مبسطة ----
  // تقريبي تعليمي من إملاء الكلمة وقواعد صوتية شائعة، مش بديل عن
  // التسجيل البشري. الصوت نفسه أمريكي أولًا من الفهرس الموثق،
  // والبريطاني/غيره بس لو الأمريكي مش متاح أصلًا.
  var PRON_EXCEPTIONS = {
    archaeologist:"أركيولوجيست", archaeology:"أركيولوجي", school:"سكول",
    chemistry:"كيمستري", chemical:"كيميكال", character:"كاركتر",
    chorus:"كورس", stomach:"ستمك", technique:"تكنيك", machine:"مشين",
    chef:"شيف", sugar:"شوجر", sure:"شور", busy:"بيزي", business:"بيزنس",
    women:"ويمين", woman:"وومان", people:"بيبول", enough:"إنف",
    laugh:"لاف", cough:"كوف", tough:"تف", rough:"رف", through:"ثرو",
    thought:"ثوت", bought:"بوت", caught:"كوت", taught:"توت",
    island:"آيلاند", listen:"ليسن", often:"أوفن", answer:"أنسر",
    sword:"سورد", debt:"ديت", doubt:"داوت", receipt:"ريسيت",
    psychology:"سايكولوجي", pneumonia:"نومونيا", knowledge:"نوليدج",
    wednesday:"وينزداي", february:"فيبريواري", comfortable:"كمفتبل",
    vegetable:"فيجتبل", chocolate:"تشوكلت", favourite:"فيفريت",
    favorite:"فيفريت", neighbour:"نيبر", neighbor:"نيبر",
    egypt:"إيجيبت", egyptian:"إيجيبشن", cairo:"كايرو", pharaoh:"فيرو",
    mosque:"موسك", quran:"قرآن", molokhia:"ملوخية", galabiya:"جلابية",
    youtube:"يوتيوب", phd:"بي إتش دي", one:"وان", two:"تو",
    three:"ثري", four:"فور", five:"فايف", six:"سيكس", seven:"سيفن",
    eight:"إيت", nine:"ناين", ten:"تين", eleven:"إليفن",
    twelve:"تويلف", twenty:"توينتي", thirty:"ثيرتي", forty:"فورتي",
    fifty:"فيفتي", hundred:"هندرد", thousand:"ثاوزند", million:"ميليون",
    the:"ذا", this:"ذيس", that:"ذات", they:"ذاي", them:"ذيم",
    their:"ذير", there:"ذير", then:"ذين", than:"ذان", with:"ويذ",
    without:"ويذاوت", mother:"ماذر", father:"فاذر", brother:"براذر",
    other:"أذر", another:"أناذر", weather:"ويذر", together:"توجيذر",
    heart:"هارت", learn:"ليرن", early:"إيرلي", earth:"إيرث",
    world:"ويرلد", work:"ويرك", word:"ويرد", worse:"ويرس",
    great:"جريت", break:"بريك", steak:"ستيك", bread:"بريد",
    head:"هيد", dead:"ديد", ready:"ريدي", already:"أولريدي",
    height:"هايت", weight:"ويت", either:"إيذر", neither:"نيذر",
    foreign:"فورين", science:"ساينس", scientist:"ساينتست",
    society:"سوسايتي", ancient:"إينشنت", journey:"جيرني",
    environment:"إنفايرونمنت", government:"جفرنمنت",
    development:"ديفيلوبمنت", important:"إمبورتنت",
    different:"ديفرنت", difficult:"ديفيكلت", beautiful:"بيوتيفل",
    necessary:"نيسيسري", successful:"سكسيسفل", available:"أفيلبل",
    experience:"إكسبيرينس", education:"إديوكيشن",
    information:"إنفورميشن", university:"يونيفيرسيتي",
    technology:"تكنولوجي", economy:"إيكونومي", history:"هيستوري",
    geography:"جيوغرافي", literature:"ليترتشر", agriculture:"أجريكلتشر",
    archaeologists:"أركيولوجيستس", tangible:"تانجيبل",
    results:"ريزالتس", karate:"كاراتيه", cricket:"كريكيت", build:"بيلد", choose:"تشوز",
    station:"ستيشن", dictionary:"ديكشنري", examination:"إجزامينيشن",
    student:"ستيودنت", failure:"فيليير", office:"أوفيس",
    practice:"براكتيس", question:"كويستشن", answer:"أنسر",
    lesson:"ليسن", grammar:"جرامر", vocabulary:"فوكابيولري",
    pronunciation:"برونانسييشن", language:"لانجويج", english:"إنجلش",
    arabic:"أرابيك", reading:"ريدينج", writing:"رايتينج",
    listening:"ليسنينج", speaking:"سبيكينج", homework:"هوم ويرك",
    notebook:"نوت بوك", blackboard:"بلاك بورد", whiteboard:"وايت بورد"
  };
  function pronounceToken(raw) {
    var w = String(raw || "").toLowerCase().replace(/[^a-z0-9']/g, "");
    if (!w) return "";
    if (PRON_EXCEPTIONS[w]) return PRON_EXCEPTIONS[w];
    if (/^\d+$/.test(w)) {
      var digits = {0:"زيرو",1:"وان",2:"تو",3:"ثري",4:"فور",5:"فايف",
        6:"سيكس",7:"سيفن",8:"إيت",9:"ناين"};
      return w.split("").map(function (d) { return digits[d]; }).join(" ");
    }
    w = w.replace(/'s$/, "س").replace(/'/g, "");
    var out = "", i = 0;
    function peek(n) { return w.slice(i, i + n); }
    function vowelAt(j) { return "aeiou".indexOf(w[j] || "") !== -1; }
    while (i < w.length) {
      var rest = w.slice(i), c = w[i], next = w[i + 1] || "";
      // نهايات شائعة
      if (i > 0 && rest === "tionary") { out += "شنري"; break; }
      if (i > 0 && rest === "tional") { out += "شنال"; break; }
      if (i > 0 && rest === "tion") { out += "شن"; break; }
      if (i > 0 && rest === "sion") { out += "جن"; break; }
      if (i > 0 && rest === "cian") { out += "شن"; break; }
      if (i > 0 && rest === "ture") { out += "تشر"; break; }
      if (i > 0 && rest === "sure") { out += "جر"; break; }
      if (i > 0 && rest === "ous") { out += "س"; break; }
      if (i > 0 && rest === "ious") { out += "يس"; break; }
      if (i > 0 && rest === "eous") { out += "يس"; break; }
      if (i > 0 && rest === "age" && w.length > 5) { out += "يدج"; break; }
      if (i > 0 && rest === "ate" && w.length > 5) { out += "يت"; break; }
      if (i > 0 && rest === "ible") { out += "يبل"; break; }
      if (i > 0 && rest === "able") { out += "بل"; break; }
      if (i > 0 && rest === "ful") { out += "فل"; break; }
      if (i > 0 && rest === "less") { out += "ليس"; break; }
      if (i > 0 && rest === "ness") { out += "نيس"; break; }
      if (i > 0 && rest === "ment") { out += "منت"; break; }
      if (i > 0 && rest === "ity") { out += "يتي"; break; }
      if (i > 0 && rest === "ive") { out += "يف"; break; }
      if (i > 0 && rest === "ing") { out += "ينج"; break; }
      if (i > 0 && rest === "ed") {
        out += /[td]$/.test(w.slice(0, i)) ? "يد" : "د"; break;
      }
      if (i > 0 && rest === "ly") { out += "لي"; break; }
      if (i > 0 && rest === "er") { out += "ر"; break; }
      if (i > 0 && rest === "or") { out += "ر"; break; }
      if (i > 0 && rest === "ar") { out += "ر"; break; }
      if (i > 0 && rest === "y") { out += "ي"; break; }
      if (i > 0 && rest === "e") break; // e صامتة أخيرة
      // تراكيب
      if (peek(3) === "sch") { out += "سك"; i += 3; continue; }
      if (peek(3) === "tch") { out += "تش"; i += 3; continue; }
      if (peek(3) === "dge") { out += "دج"; i += 3; continue; }
      if (peek(3) === "igh") { out += "اي"; i += 3; continue; }
      if (peek(3) === "eigh") { out += "اي"; i += 4; continue; }
      if (peek(4) === "ough") { out += "أو"; i += 4; continue; }
      if (peek(4) === "augh") { out += "أو"; i += 4; continue; }
      if (peek(2) === "ph") { out += "ف"; i += 2; continue; }
      if (peek(2) === "ch") { out += "تش"; i += 2; continue; }
      if (peek(2) === "sh") { out += "ش"; i += 2; continue; }
      if (peek(2) === "th") { out += "ث"; i += 2; continue; }
      if (peek(2) === "wh") { out += next === "o" ? "ه" : "و"; i += 2; continue; }
      if (peek(2) === "ck") { out += "ك"; i += 2; continue; }
      if (peek(2) === "qu") { out += "كو"; i += 2; continue; }
      if (peek(2) === "ng") { out += "نج"; i += 2; continue; }
      if (peek(2) === "kn" && i === 0) { out += "ن"; i += 2; continue; }
      if (peek(2) === "wr" && i === 0) { out += "ر"; i += 2; continue; }
      if (peek(2) === "gn" && i === 0) { out += "ن"; i += 2; continue; }
      if (peek(2) === "mb" && i + 2 === w.length) { out += "م"; i += 2; continue; }
      // حروف متحركة مركبة
      var pair = peek(2);
      if (pair === "ee" || pair === "ea" || pair === "ei" || pair === "ie") {
        out += "ي"; i += 2; continue;
      }
      if (pair === "ai" || pair === "ay" || pair === "ey") {
        out += "اي"; i += 2; continue;
      }
      if (pair === "oa" || pair === "oe") { out += "و"; i += 2; continue; }
      if (pair === "oo") { out += "و"; i += 2; continue; }
      if (pair === "ou") { out += "او"; i += 2; continue; }
      if (pair === "ow") { out += i + 2 === w.length ? "و" : "او"; i += 2; continue; }
      if (pair === "au" || pair === "aw") { out += "و"; i += 2; continue; }
      if (pair === "oi" || pair === "oy") { out += "وي"; i += 2; continue; }
      if (pair === "eu" || pair === "ew") { out += "يو"; i += 2; continue; }
      if (pair === "ia") { out += "يا"; i += 2; continue; }
      if (pair === "io") { out += "يو"; i += 2; continue; }
      if (pair === "iu") { out += "يو"; i += 2; continue; }
      if ((c === "a" || c === "e" || c === "i" || c === "o" || c === "u") &&
          next && !vowelAt(i + 1) && w[i + 2] === "e" && i + 3 === w.length) {
        out += {a:"اي", e:"ي", i:"اي", o:"و", u:"يو"}[c]; i += 1; continue;
      }
      if (c === "a") { out += i === 0 ? "أ" : "ا"; i++; continue; }
      if (c === "e") { out += i === 0 ? "إ" : "ي"; i++; continue; }
      if (c === "i") { out += i === 0 ? "إ" : "ي"; i++; continue; }
      if (c === "o") { out += i === 0 ? "أو" : "و"; i++; continue; }
      if (c === "u") { out += i === 0 ? "أ" : "ا"; i++; continue; }
      if (c === "y") { out += vowelAt(i + 1) ? "ي" : "ي"; i++; continue; }
      if (c === "c") { out += "eiy".indexOf(next) !== -1 ? "س" : "ك"; i++; continue; }
      if (c === "g") { out += "ج"; i++; continue; }
      if (c === "j") { out += "ج"; i++; continue; }
      if (c === "x") { out += i === 0 ? "ز" : "كس"; i++; continue; }
      if (c === "h" && i > 0 && !vowelAt(i + 1)) { i++; continue; }
      var map = {b:"ب", d:"د", f:"ف", k:"ك", l:"ل", m:"م", n:"ن",
        p:"ب", r:"ر", s:"س", t:"ت", v:"ف", w:"و", z:"ز", h:"ه"};
      if (map[c]) {
        if (!(next === c && "bcdfgklmnprstz".indexOf(c) !== -1)) out += map[c];
        i++; continue;
      }
      i++;
    }
    return out.replace(/اا+/g, "ا").replace(/يي+/g, "ي").replace(/وو+/g, "و");
  }
  function arabicPronunciation(word) {
    return String(word || "").trim().split(/[\s\/\-–—+]+/).map(pronounceToken)
      .filter(Boolean).join(" ");
  }
  // امتحان مستر منتظر فعلًا: إعلان ظاهر لم يتسلم بعده محاولة معلم
  // لنفس المحطة. التسليم من أي مكان (رئيسية/امتحانات/محطة) يخفيه.
  function waitingTeacherExam(notifications, attempts) {
    var list = (notifications || []).filter(function (n) {
      return n && n.kind === "exam" && n.station;
    }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      var done = (attempts || []).some(function (a) {
        return a && a.suspicious !== true && a.examType === "teacher" && +a.station === +n.station &&
          (+a.at || 0) >= (+n.at || 0);
      });
      if (!done && !n.read) return n;
      if (!done && n.read) continue;
    }
    return null;
  }

  // ---- v1.5: نطق بشري حقيقي بفهرس موثّق ----
  // audio-index.js فيه خريطة كلمة -> ملف تسجيل بشري حر موجود فعليًا على
  // Wikimedia Commons (Wiktionary/Lingua Libre)، اتبنت واتقاست آليًا على
  // كل مداخل المحطات الـ9100. التشغيل عند الطلب + كاش على الجهاز، فحجم
  // التطبيق ما يكبرش بملفات صوت. مفيش نطق جهاز ولا صوت مولّد أبدًا:
  // العبارة اللي ملهاش تسجيل كامل بتتنطق بتسجيلات كلماتها ورا بعض،
  // والجمع/الملكية اللي ملهمش تسجيل بيتنطقوا بأقرب صيغة مسجلة (موسومة
  // close)، واللي ملوش أي تسجيل حر بيظهر له تنبيه صريح.
  var AUDIO_FILE_BASE = "https://commons.wikimedia.org/wiki/Special:FilePath/";
  function audioFileUrl(file) {
    return AUDIO_FILE_BASE + encodeURIComponent(String(file || ""));
  }
  function audioKey(word) {
    return String(word || "").trim().toLowerCase().replace(/\s+/g, " ");
  }
  function audioUsVariants(w) {
    var out = [];
    if (w.indexOf("our") !== -1) out.push(w.replace(/our/g, "or"));
    if (/isation$/.test(w)) out.push(w.replace(/isation$/, "ization"));
    if (/ised$/.test(w)) out.push(w.replace(/ised$/, "ized"));
    else if (/ise$/.test(w)) out.push(w.replace(/ise$/, "ize"));
    if (w.indexOf("ae") !== -1) out.push(w.replace(/ae/g, "e"));
    if (/[^aeiou]re$/.test(w) && w.length > 4) out.push(w.slice(0, -2) + "er");
    if (/ogue$/.test(w)) out.push(w.replace(/ogue$/, "og"));
    return out;
  }
  function audioLookup(index, word) {
    if (!index) return "";
    var w = audioKey(word);
    if (index[w]) return index[w];
    var variants = audioUsVariants(w);
    for (var i = 0; i < variants.length; i++) {
      if (index[variants[i]]) return index[variants[i]];
    }
    // من غير تشكيل/لكنات: café -> cafe والعكس لو الفهرس فيه الصيغة التانية
    var plain = w.normalize ? w.normalize("NFKD").replace(/[\u0300-\u036f]/g, "") : w;
    if (plain !== w && index[plain]) return index[plain];
    return "";
  }
  function audioComponents(word, hyphen) {
    var parts = audioKey(word).split(hyphen ? /[\s\/=–—…+\-]+/ : /[\s\/=–—…+]+/);
    return parts.map(function (p) { return p.replace(/^[.,()]+|[.,()]+$/g, ""); })
      .filter(Boolean);
  }
  function audioCloseBases(w) {
    var out = [];
    if (/'s$/.test(w)) out.push(w.slice(0, -2));
    if (/ies$/.test(w)) out.push(w.slice(0, -3) + "y");
    if (/es$/.test(w)) out.push(w.slice(0, -2));
    if (/s$/.test(w)) out.push(w.slice(0, -1));
    if (/ing$/.test(w)) { out.push(w.slice(0, -3)); out.push(w.slice(0, -3) + "e"); }
    if (/ed$/.test(w)) { out.push(w.slice(0, -2)); out.push(w.slice(0, -1)); }
    return out;
  }
  // خطة نطق كلمة: {kind: direct|components|close|candidate|none, files, urls}
  function audioPlan(word, index) {
    var idx = index || (typeof KONOZ_AUDIO_INDEX !== "undefined"
      ? KONOZ_AUDIO_INDEX : null);
    var w = audioKey(word);
    if (!w) return { kind: "none", files: [], urls: [] };
    var direct = audioLookup(idx, w);
    if (direct) {
      return { kind: "direct", files: [direct], urls: [audioFileUrl(direct)] };
    }
    var tiers = [false, true];
    for (var t = 0; t < tiers.length; t++) {
      var parts = audioComponents(w, tiers[t]);
      if (parts.length > 1) {
        var files = parts.map(function (p) { return audioLookup(idx, p); });
        if (files.every(Boolean)) {
          return { kind: "components", files: files,
                   urls: files.map(audioFileUrl) };
        }
      }
    }
    // أقرب صيغة مسجلة: مفرد الجمع أو أصل الملكية/التصريف، أو عبارة
    // مكوّناتها كلها مباشرة أو قريبة.
    var bases = audioCloseBases(w);
    for (var i = 0; i < bases.length; i++) {
      var bf = audioLookup(idx, bases[i]);
      if (bf) return { kind: "close", files: [bf], urls: [audioFileUrl(bf)] };
    }
    var cparts = audioComponents(w, true);
    if (cparts.length > 1) {
      var cfiles = [], cok = true, anyClose = false;
      cparts.forEach(function (p) {
        var f = audioLookup(idx, p);
        if (!f) {
          var pb = audioCloseBases(p);
          for (var j = 0; j < pb.length && !f; j++) f = audioLookup(idx, pb[j]);
          if (f) anyClose = true;
        }
        if (!f) cok = false; else cfiles.push(f);
      });
      if (cok && anyClose) {
        return { kind: "close", files: cfiles, urls: cfiles.map(audioFileUrl) };
      }
    }
    // كلمة معدّلة من المالك أو جديدة مش في الفهرس: مرشحات Commons
    // المعتادة بالترتيب، واللي يفشل بيتنقل للي بعده.
    var single = w.replace(/[^a-z' -]/g, "").trim();
    if (single && single.indexOf(" ") === -1 && single.indexOf("-") === -1) {
      var cap = single.charAt(0).toUpperCase() + single.slice(1);
      var cand = ["En-us-" + single + ".ogg", "en-us-" + single + ".ogg",
                  "En-uk-" + single + ".ogg", "en-uk-" + single + ".ogg",
                  "En-au-" + single + ".ogg", "En-us-" + cap + ".ogg"];
      return { kind: "candidate", files: cand, urls: cand.map(audioFileUrl) };
    }
    return { kind: "none", files: [], urls: [] };
  }
  function stationAudioUrls(word, index) {
    return audioPlan(word, index).urls;
  }



  // ---- v0.9: تعديل كلمات للمالك/المستر بس (wordEdits) ----
  // التعديل طبقة فوق كلمات الكتاب المضغوطة في التطبيق، بمعرف ثابت
  // st{محطة}-{ترتيب}، وبيتحفظ في Firestore مجموعة wordEdits من غير
  // إعادة بناء التطبيق. الطالب المسجل يقرأ التعديلات بس (القواعد)،
  // والمدير بس يكتب/يحذف، وحذف التعديل = رجوع لنص الكتاب. كل عملية
  // بتتسجل في wordEditHistory (الأصل/الجديد/مين/إمتى) للمدير بس.
  // تعديل كلمة طالب امتحن محطتها خلاص ما بيغيّرش نتيجته القديمة:
  // النتائج محفوظة بدرجتها، والتعديل يبان في المذاكرة والامتحانات الجاية.
  var WORD_EDIT_LIMITS = { word: 80, meaning: 200, extra: 400 };
  function parseWordEditId(id) {
    var m = /^st([1-9][0-9]?|100)-([0-9]{1,4})$/.exec(String(id || ""));
    if (!m) return null;
    var station = parseInt(m[1], 10), index = parseInt(m[2], 10);
    if (station < 1 || station > 100 || index < 0 || index > 9999) return null;
    return { id: "st" + station + "-" + index, station: station, index: index };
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
    var original = (raw.original && typeof raw.original === "object")
      ? raw.original : {};
    return { id: parsed.id, station: parsed.station, index: parsed.index,
      word: word, meaning: meaning,
      extra: cleanWordText(raw.extra, WORD_EDIT_LIMITS.extra),
      originalWord: cleanWordText(raw.originalWord || original.word,
                                  WORD_EDIT_LIMITS.word),
      originalMeaning: cleanWordText(raw.originalMeaning || original.meaning,
                                     WORD_EDIT_LIMITS.meaning),
      originalExtra: cleanWordText(raw.originalExtra || original.extra,
                                   WORD_EDIT_LIMITS.extra),
      editedBy: cleanWordText(raw.editedBy, 120).toLowerCase(),
      createdAt: (typeof raw.createdAt === "number" && raw.createdAt > 0)
        ? raw.createdAt : 0,
      updatedAt: (typeof raw.updatedAt === "number" && raw.updatedAt > 0)
        ? raw.updatedAt : 0 };
  }
  // قائمة أو خريطة تعديلات -> خريطة نظيفة بالمعرف (الأحدث يكسب).
  function sanitizeWordEdits(raw) {
    var out = {};
    var list = Array.isArray(raw) ? raw
      : (raw && typeof raw === "object")
        ? Object.keys(raw).map(function (k) {
            var e = raw[k];
            if (e && typeof e === "object" && !e.id && !e.wordId) {
              e = Object.assign({}, e, { id: k });
            }
            return e;
          })
        : [];
    list.forEach(function (e) {
      var clean = sanitizeWordEdit(e);
      if (!clean) return;
      if (!out[clean.id] || clean.updatedAt >= out[clean.id].updatedAt) {
        out[clean.id] = clean;
      }
    });
    return out;
  }
  // تحقق تعديل قبل الحفظ: الكلمة والمعنى لازمين، وحدود أطوال، ولازم
  // يكون فيه تغيير فعلي عن نص الكتاب (الرجوع للأصل بيتم بحذف التعديل).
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
    if (meaning.length > WORD_EDIT_LIMITS.meaning) return { ok: false,
      field: "meaning",
      error: "المعنى طويل قوي (أقصى حد " + WORD_EDIT_LIMITS.meaning + " حرف)." };
    if (extra.length > WORD_EDIT_LIMITS.extra) return { ok: false, field: "extra",
      error: "السياق/الملحوظة طويلة قوي (أقصى حد " + WORD_EDIT_LIMITS.extra + " حرف)." };
    var original = (input.original && typeof input.original === "object")
      ? input.original : {};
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
  // بحث المالك عن أي كلمة: إنجليزي/عربي/سياق/رقم أو عنوان محطة،
  // وبالصيغة الأصلية كمان لو الكلمة اتعدلت قبل كده.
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
  function wordEditFields(edit, adminEmail, now) {
    var clean = sanitizeWordEdit(edit) || {};
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    var created = clean.createdAt || at;
    return {
      wordId: firestoreValue(clean.id || ""),
      station: firestoreValue(clean.station || 0),
      index: firestoreValue(clean.index || 0),
      word: firestoreValue(clean.word || ""),
      meaning: firestoreValue(clean.meaning || ""),
      extra: firestoreValue(clean.extra || ""),
      originalWord: firestoreValue(clean.originalWord || ""),
      originalMeaning: firestoreValue(clean.originalMeaning || ""),
      originalExtra: firestoreValue(clean.originalExtra || ""),
      editedBy: firestoreValue(String(adminEmail || clean.editedBy || "")
        .trim().toLowerCase()),
      createdAt: { timestampValue: new Date(created).toISOString() },
      updatedAt: { timestampValue: new Date(at).toISOString() }
    };
  }
  function wordEditFromDoc(doc) {
    if (!doc || !doc.fields) return null;
    var raw = { id: String(doc.name || "").split("/").pop() || "" };
    Object.keys(doc.fields).forEach(function (k) {
      raw[k] = parseFirestoreValue(doc.fields[k]);
    });
    if (!raw.id) raw.id = raw.wordId;
    return sanitizeWordEdit(raw);
  }
  // سجل عملية تعديل/تراجع (wordEditHistory، للمدير بس قراءة وكتابة).
  function wordEditHistoryFields(entry, adminEmail, now) {
    entry = entry || {};
    var before = entry.before || {}, after = entry.after || {};
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    return {
      wordId: firestoreValue(String(entry.wordId || entry.id || "")),
      station: firestoreValue(Math.floor(+entry.station || 0)),
      action: firestoreValue(entry.action === "revert" ? "revert"
        : entry.action === "update" ? "update" : "create"),
      beforeWord: firestoreValue(cleanWordText(before.word, WORD_EDIT_LIMITS.word)),
      beforeMeaning: firestoreValue(cleanWordText(before.meaning, WORD_EDIT_LIMITS.meaning)),
      beforeExtra: firestoreValue(cleanWordText(before.extra, WORD_EDIT_LIMITS.extra)),
      afterWord: firestoreValue(cleanWordText(after.word, WORD_EDIT_LIMITS.word)),
      afterMeaning: firestoreValue(cleanWordText(after.meaning, WORD_EDIT_LIMITS.meaning)),
      afterExtra: firestoreValue(cleanWordText(after.extra, WORD_EDIT_LIMITS.extra)),
      editedBy: firestoreValue(String(adminEmail || "").trim().toLowerCase()),
      at: { timestampValue: new Date(at).toISOString() }
    };
  }

  // ---- v0.6: داشبورد المالك جوه التطبيق (نفس بيانات داشبورد الويب) ----
  function parseFirestoreValue(v) {
    if (!v || typeof v !== "object") return null;
    if ("stringValue" in v) return v.stringValue;
    if ("integerValue" in v) return parseInt(v.integerValue, 10) || 0;
    if ("doubleValue" in v) return +v.doubleValue || 0;
    if ("booleanValue" in v) return v.booleanValue === true;
    if ("timestampValue" in v) return Date.parse(v.timestampValue) || 0;
    if ("nullValue" in v) return null;
    if ("mapValue" in v) {
      var out = {}, fields = (v.mapValue && v.mapValue.fields) || {};
      Object.keys(fields).forEach(function (k) {
        out[k] = parseFirestoreValue(fields[k]);
      });
      return out;
    }
    if ("arrayValue" in v) {
      return ((v.arrayValue && v.arrayValue.values) || [])
        .map(parseFirestoreValue);
    }
    return null;
  }
  function parseStudentDoc(doc) {
    if (!doc || !doc.fields) return null;
    var uid = String(doc.name || "").split("/").pop() || "";
    var student = { uid: uid };
    Object.keys(doc.fields).forEach(function (k) {
      student[k] = parseFirestoreValue(doc.fields[k]);
    });
    if (!student.uid) student.uid = uid;
    student.studentCode = normalizeStudentCode(student.studentCode);
    student.blocked = student.blocked === true;
    student.photo = safePhotoUrl(student.photo);
    student.gradeLabel = student.gradeLabel || stageLabel(student.grade);
    student.stationCurrent = Math.max(1, Math.min(100,
      Math.floor(+student.stationCurrent || 1)));
    student.stationDoneCount = Math.max(0,
      Math.floor(+student.stationDoneCount || 0));
    student.stationAttemptsCount = Math.max(0,
      Math.floor(+student.stationAttemptsCount || 0));
    if (!Array.isArray(student.examResults)) student.examResults = [];
    if (!Array.isArray(student.stationAttempts)) student.stationAttempts = [];
    if (!Array.isArray(student.stationDone)) student.stationDone = [];
    student.grammarCurrent = Math.max(1, Math.floor(+student.grammarCurrent || 1));
    student.grammarDoneCount = Math.max(0, Math.floor(+student.grammarDoneCount || 0));
    student.grammarAttemptsCount = Math.max(0, Math.floor(+student.grammarAttemptsCount || 0));
    student.grammarPracticeCurrent = Math.max(1, Math.floor(+student.grammarPracticeCurrent || 1));
    student.grammarPracticeDoneCount = Math.max(0, Math.floor(+student.grammarPracticeDoneCount || 0));
    student.grammarPracticeTotal = Math.max(0, Math.floor(+student.grammarPracticeTotal || 0));
    student.grammarLessonsDoneCount = Math.max(0, Math.floor(+student.grammarLessonsDoneCount || 0));
    student.grammarLessonsTotal = Math.max(0, Math.floor(+student.grammarLessonsTotal || 0));
    student.grammarPracticeAdminUnlock = Math.max(0, Math.floor(+student.grammarPracticeAdminUnlock || 0));
    if (!Array.isArray(student.grammarAttempts)) student.grammarAttempts = [];
    if (!Array.isArray(student.grammarDone)) student.grammarDone = [];
    if (!student.homeworkStatus || typeof student.homeworkStatus !== "object") {
      student.homeworkStatus = {};
    }
    // v2.8 أمان: كل حقل رقمي يتحول رقمًا فعلًا قبل أي innerHTML، فطالب
    // يكتب HTML في حقل «رقمي» بمستنده ما يقدرش ينفذه في شاشة المالك.
    ["examAttempts","bestExamPercent","lastExamPercent","lastExamScore",
     "lastExamTotal","lastExamAt","homeworkSubmitted","homeworkTotal",
     "wordsKnown","wordsTotal","masteryPercent","lessonsDone",
     "lessonsTotal","streakDays","dailyGoal","todayActivity",
     "mistakesCount","favoritesCount","stationLastPercent","stationLastAt",
     "grammarLastPercent","grammarLastAt","registeredAt","lastLoginAt",
     "stationAdminUnlock","stationPassPercent","grammarAdminUnlock",
     "grammarPassPercent"].forEach(function (k) {
      student[k] = Math.max(0, Math.floor(+student[k] || 0));
    });
    ["stationAttempts","grammarAttempts","examResults"].forEach(function (k) {
      student[k] = student[k].map(function (a) {
        if (!a || typeof a !== "object") return null;
        ["station","score","total","percent","passPercent","attemptNo",
         "at","durationSec","awayMs"].forEach(function (f) {
          if (f in a) a[f] = Math.max(0, Math.floor(+a[f] || 0));
        });
        a.passed = a.passed === true;
        a.forcedSubmit = a.forcedSubmit === true;
        a.submittedOffline = a.submittedOffline === true;
        return a;
      }).filter(Boolean);
    });
    ["stationDone","grammarDone"].forEach(function (k) {
      student[k] = student[k].map(function (d) {
        if (!d || typeof d !== "object") return null;
        ["station","bestPercent","attempts","passedAt"].forEach(function (f) {
          if (f in d) d[f] = Math.max(0, Math.floor(+d[f] || 0));
        });
        return d;
      }).filter(Boolean);
    });
    return student;
  }
  // v2.8: دمج محاولات append-only (students/{uid}/attempts) في ملف
  // الطالب عند المالك مع إعادة حساب كل درجة من إجاباتها. المحاولة
  // المشبوهة تتوسم وتخرج من الترتيب والمتوسط، والقديمة بلا إجابات
  // تفضل محسوبة بوسم legacy عشان نتائج قبل v2.8 ما تختفيش.
  function parseAttemptDoc(doc) {
    if (!doc || !doc.fields) return null;
    var parts = String(doc.name || "").split("/");
    var a = { id: parts.pop() || "" };
    // .../students/{uid}/attempts/{id}
    a.uid = parts.length >= 2 ? parts[parts.length - 2] : "";
    Object.keys(doc.fields).forEach(function (k) {
      a[k] = parseFirestoreValue(doc.fields[k]);
    });
    if (!a.uid) a.uid = parts.length >= 2 ? parts[parts.length - 2] : "";
    var clean = sanitizeStationAttempt(a);
    if (!clean) return null;
    clean.id = a.id; clean.uid = a.uid;
    return clean;
  }
  function mergeAttemptDocs(students, attemptDocs, exams, data, edits) {
    var examByStation = {};
    (exams || []).forEach(function (e) { if (e) examByStation[e.station] = e; });
    var wordsCache = {};
    function wordsFor(n) {
      if (!wordsCache[n]) wordsCache[n] = stationWords(data, n, edits);
      return wordsCache[n];
    }
    var byUid = {};
    (attemptDocs || []).forEach(function (doc) {
      var a = (doc && doc.fields) ? parseAttemptDoc(doc) : doc;
      if (!a || !a.uid) return;
      (byUid[a.uid] = byUid[a.uid] || []).push(a);
    });
    (students || []).forEach(function (student) {
      var legacy = (Array.isArray(student.stationAttempts)
        ? student.stationAttempts : []).map(function (a) {
          var c = sanitizeStationAttempt(a);
          if (!c) return null;
          c.verifyStatus = c.answersDetail.length ? "" : "legacy";
          return c;
        }).filter(Boolean);
      var seen = {};
      legacy.forEach(function (a) {
        seen[(a.id || "") + "|" + a.station + "|" + a.at + "|" + a.score] = true;
      });
      var merged = legacy.slice();
      (byUid[student.uid] || []).forEach(function (a) {
        var key = (a.id || "") + "|" + a.station + "|" + a.at + "|" + a.score;
        var dupIdx = -1;
        merged.forEach(function (m, i) {
          if ((a.id && m.id === a.id) ||
              (m.station === a.station && m.at === a.at && m.score === a.score &&
               m.total === a.total)) dupIdx = i;
        });
        if (dupIdx >= 0) merged[dupIdx] = a; else merged.push(a);
        seen[key] = true;
      });
      merged.sort(function (x, y) { return (x.at || 0) - (y.at || 0); });
      student.suspiciousAttempts = 0;
      merged.forEach(function (a) {
        var v = verifyAttempt(a, examByStation[a.station], wordsFor(a.station));
        a.verifyStatus = v.status;
        a.verifyReason = v.reason;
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
  function filterOwnerStudents(students, opts) {
    opts = opts || {};
    var q = normalizeAr(opts.query || "");
    var codeQ = normalizeStudentCode(opts.query || "");
    var station = Math.floor(+opts.station || 0);
    return (students || []).filter(function (student) {
      if (opts.grade && opts.grade !== "all" && student.grade !== opts.grade) {
        return false;
      }
      if (station >= 1 && station <= 100 &&
          (student.stationCurrent || 1) !== station) return false;
      if (opts.status === "blocked" && !student.blocked) return false;
      if (opts.status === "active" && student.blocked) return false;
      if (!q) return true;
      if (codeQ && student.studentCode === codeQ) return true;
      return normalizeAr(student.fullName).indexOf(q) !== -1 ||
             normalizeAr(student.email).indexOf(q) !== -1 ||
             normalizeAr(student.studentCode).indexOf(q) !== -1 ||
             normalizeAr(student.city).indexOf(q) !== -1 ||
             normalizeAr(student.governorate).indexOf(q) !== -1;
    });
  }
  function ownerStats(students, now) {
    var list = students || [];
    var base = now ? new Date(now) : new Date();
    var startToday = new Date(base.getFullYear(), base.getMonth(),
                              base.getDate()).getTime();
    var weekAgo = base.getTime() - 7 * 86400000;
    var byGrade = {}, byStation = {}, blocked = 0, newToday = 0, newWeek = 0;
    var bestSum = 0, bestCount = 0, lastSum = 0, lastCount = 0;
    var examAttempts = 0, stationAttempts = 0, stationDone = 0;
    var stationPercentSum = 0, stationPercentCount = 0;
    list.forEach(function (student) {
      byGrade[student.grade || "?"] = (byGrade[student.grade || "?"] || 0) + 1;
      var current = student.stationCurrent || 1;
      byStation[current] = (byStation[current] || 0) + 1;
      if (student.blocked) blocked++;
      if (student.registeredAt >= startToday) newToday++;
      if (student.registeredAt >= weekAgo) newWeek++;
      examAttempts += student.examAttempts || 0;
      stationAttempts += student.stationAttemptsCount || 0;
      stationDone += student.stationDoneCount || 0;
      if (student.examAttempts > 0) {
        bestSum += student.bestExamPercent || 0; bestCount++;
        lastSum += student.lastExamPercent || 0; lastCount++;
      }
      (student.stationAttempts || []).forEach(function (a) {
        if (a && a.suspicious !== true && typeof a.percent === "number") {
          stationPercentSum += a.percent; stationPercentCount++;
        }
      });
    });
    return { total: list.length, blocked: blocked,
      active: list.length - blocked, newToday: newToday, newWeek: newWeek,
      byGrade: byGrade, byStation: byStation, examAttempts: examAttempts,
      avgBestPercent: bestCount ? Math.round(bestSum / bestCount) : 0,
      avgLastPercent: lastCount ? Math.round(lastSum / lastCount) : 0,
      stationAttempts: stationAttempts, stationDone: stationDone,
      avgStationPercent: stationPercentCount
        ? Math.round(stationPercentSum / stationPercentCount) : 0 };
  }
  // صيغة الأسئلة اليدوية نفسها في داشبورد الويب: سؤال، اختيارات
  // (الصح قبلها أو بعدها *)، شرح اختياري، وفاصل --- بين الأسئلة.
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
  function firestoreValue(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return { integerValue: String(Math.floor(v)) };
    if (Array.isArray(v)) {
      return { arrayValue: { values: v.map(firestoreValue) } };
    }
    if (typeof v === "object") {
      var fields = {};
      Object.keys(v).forEach(function (k) { fields[k] = firestoreValue(v[k]); });
      return { mapValue: { fields: fields } };
    }
    return { stringValue: String(v) };
  }
  function teacherExamFields(exam, adminEmail) {
    var fields = {
      station: firestoreValue(exam.station), title: firestoreValue(exam.title),
      mode: firestoreValue(exam.mode),
      questionCount: firestoreValue(exam.questionCount),
      durationMin: firestoreValue(exam.durationMin),
      passPercent: firestoreValue(exam.passPercent),
      published: firestoreValue(exam.published === true),
      manualHidden: firestoreValue(exam.manualHidden === true),
      targetStages: firestoreValue(sanitizeTargetStages(exam.targetStages)),
      completionPercent: firestoreValue(
        sanitizeCompletionPercent(exam.completionPercent)),
      wordKeys: firestoreValue(exam.wordKeys || []),
      questions: firestoreValue((exam.questions || []).map(function (q) {
        return { q: q.q, options: q.options, answer: q.answer,
                 why: q.why || "", word: q.word || "" };
      })),
      updatedBy: firestoreValue(adminEmail || ""),
      updatedAt: { timestampValue: new Date().toISOString() }
    };
    // publishedAt = بداية جولة النشر الحالية: محاولات قبلها ما تتحسبش
    // في إكمال الجولة دي. المسودة من غيره، وإعادة النشر تبدأ جولة جديدة.
    if (exam.published === true) {
      var publishedAt = (typeof exam.publishedAt === "number" &&
                         exam.publishedAt > 0) ? exam.publishedAt : Date.now();
      fields.publishedAt = { timestampValue: new Date(publishedAt).toISOString() };
    }
    // وقت الظهور: القواعد تمنع قراءة المحتوى الصريح قبله، والنسخة
    // المشفرة في stationExamsSealed هي اللي تنزّل للكاش قبل الوقت.
    if (typeof exam.revealAt === "number" && exam.revealAt > 0) {
      fields.revealAt = {
        timestampValue: new Date(exam.revealAt).toISOString() };
    }
    return fields;
  }
  // ---- v2.3: إظهار مجدول/يدوي + نسخة مشفرة للكاش الأوفلاين ----
  // بصراحة: الظهور الأوفلاين في وقته يفرض إن مفتاح فك التشفير يكون
  // على الجهاز قبل الوقت، فالتشفير هنا يمنع القراءة العادية/المباشرة
  // قبل الوقت (القواعد تمنع النص الصريح، والواجهة تخفي الامتحان،
  // والكاش مشفر AES-GCM) لكنه مش سرية مطلقة ضد طالب مصمم يستخرج
  // المفتاح من التطبيق نفسه. السرية المطلقة + ظهور أوفلاين مستحيلة
  // من غير إفراج عن المفتاح بنت وقت الظهور.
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
  var SEALED_ALG = "AES-GCM-256";
  function sanitizeSealedExam(raw) {
    if (!raw || typeof raw !== "object") return null;
    var station = Math.floor(+raw.station || 0);
    if (station < 1 || station > 100) return null;
    var cipher = typeof raw.cipher === "string" ? raw.cipher : "";
    var iv = typeof raw.iv === "string" ? raw.iv : "";
    if (!/^[A-Za-z0-9+/=]+$/.test(cipher) || cipher.length < 40 ||
        cipher.length > 400000) return null;
    if (!/^[A-Za-z0-9+/=]+$/.test(iv) || iv.length < 8 ||
        iv.length > 64) return null;
    return { id: typeof raw.id === "string" ? raw.id.slice(0, 80) : "",
      station: station, alg: SEALED_ALG, cipher: cipher, iv: iv,
      published: raw.published === true,
      revealAt: (typeof raw.revealAt === "number" && raw.revealAt > 0)
        ? raw.revealAt : 0,
      manualHidden: raw.manualHidden === true,
      targetStages: sanitizeTargetStages(raw.targetStages),
      publishedAt: (typeof raw.publishedAt === "number" &&
                    raw.publishedAt > 0) ? raw.publishedAt : 0,
      updatedAt: (typeof raw.updatedAt === "number" && raw.updatedAt > 0)
        ? raw.updatedAt : 0,
      updatedBy: typeof raw.updatedBy === "string"
        ? raw.updatedBy.slice(0, 120) : "" };
  }
  function sealedExamFields(sealed, adminEmail) {
    var clean = sanitizeSealedExam(sealed) || {};
    var fields = {
      station: firestoreValue(clean.station || 0),
      alg: firestoreValue(SEALED_ALG),
      cipher: firestoreValue(clean.cipher || ""),
      iv: firestoreValue(clean.iv || ""),
      published: firestoreValue(clean.published === true),
      manualHidden: firestoreValue(clean.manualHidden === true),
      targetStages: firestoreValue(clean.targetStages || []),
      updatedBy: firestoreValue(adminEmail || clean.updatedBy || ""),
      updatedAt: { timestampValue: new Date().toISOString() }
    };
    if (clean.revealAt > 0) {
      fields.revealAt = {
        timestampValue: new Date(clean.revealAt).toISOString() };
    }
    if (clean.publishedAt > 0) {
      fields.publishedAt = {
        timestampValue: new Date(clean.publishedAt).toISOString() };
    }
    return fields;
  }
  function sealedExamFromDoc(doc) {
    if (!doc || !doc.fields) return null;
    var f = doc.fields;
    function str(k) { return (f[k] && typeof f[k].stringValue === "string") ? f[k].stringValue : ""; }
    function ts(k) {
      return f[k] && f[k].timestampValue
        ? Date.parse(f[k].timestampValue) || 0 : 0;
    }
    return sanitizeSealedExam({
      id: String(doc.name || "").split("/").pop() || "",
      station: parseInt(f.station && f.station.integerValue, 10) || 0,
      alg: str("alg"), cipher: str("cipher"), iv: str("iv"),
      published: !!(f.published && f.published.booleanValue === true),
      manualHidden: !!(f.manualHidden &&
        f.manualHidden.booleanValue === true),
      revealAt: ts("revealAt"), publishedAt: ts("publishedAt"),
      updatedAt: ts("updatedAt"), updatedBy: str("updatedBy"),
      targetStages: ((f.targetStages && f.targetStages.arrayValue &&
        f.targetStages.arrayValue.values) || []).map(function (v) {
          return v.stringValue || ""; }) });
  }
  function sanitizeCachedSealedExams(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (k) {
      var entry = raw[k];
      if (!entry || typeof entry !== "object") return;
      var sealed = sanitizeSealedExam(entry.sealed || entry);
      if (!sealed || sealed.published !== true) return;
      out[String(sealed.station)] = { sealed: sealed,
        fetchedAt: (typeof entry.fetchedAt === "number" &&
                    entry.fetchedAt > 0) ? entry.fetchedAt : 0 };
    });
    return out;
  }
  // مفتاح الجهاز: مشتق من ثابت التطبيق + المحطة. موجود في الكود
  // بضرورة الظهور الأوفلاين (انظر التنبيه فوق) — حماية من القراءة
  // العادية والمباشرة، مش من الاستخراج المصمم.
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
  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function sealKey(station) {
    var c = sealCrypto();
    if (!c) return Promise.reject(new Error("no-webcrypto"));
    return c.subtle.digest("SHA-256",
      new TextEncoder().encode(SEAL_SECRET + "::station-" + station))
      .then(function (hash) {
        return c.subtle.importKey("raw", hash,
          { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
      });
  }
  function sealTeacherExam(exam) {
    var clean = sanitizeTeacherExam(exam);
    var c = sealCrypto();
    if (!clean || !c) return Promise.reject(new Error("no-webcrypto"));
    var iv = new Uint8Array(12);
    c.getRandomValues(iv);
    return sealKey(clean.station).then(function (key) {
      return c.subtle.encrypt({ name: "AES-GCM", iv: iv }, key,
        new TextEncoder().encode(JSON.stringify(clean)));
    }).then(function (buf) {
      return sanitizeSealedExam({
        id: "station-" + clean.station, station: clean.station,
        cipher: bytesToB64(new Uint8Array(buf)),
        iv: bytesToB64(iv), published: clean.published,
        revealAt: clean.revealAt, manualHidden: clean.manualHidden,
        targetStages: clean.targetStages,
        publishedAt: clean.publishedAt, updatedAt: Date.now(),
        updatedBy: clean.updatedBy });
    });
  }
  function unsealTeacherExam(sealed) {
    var clean = sanitizeSealedExam(sealed);
    var c = sealCrypto();
    if (!clean || !c) return Promise.reject(new Error("no-webcrypto"));
    return sealKey(clean.station).then(function (key) {
      return c.subtle.decrypt(
        { name: "AES-GCM", iv: b64ToBytes(clean.iv) }, key,
        b64ToBytes(clean.cipher));
    }).then(function (buf) {
      var exam = sanitizeTeacherExam(
        JSON.parse(new TextDecoder().decode(buf)));
      if (!exam || exam.station !== clean.station) {
        throw new Error("sealed-mismatch");
      }
      // وقت الظهور الأحدث من الغلاف (إظهار يدوي حدّث الغلاف) يغلب
      // النسخة اللي جوه التشفير.
      exam.revealAt = clean.revealAt;
      exam.manualHidden = clean.manualHidden;
      exam.published = clean.published;
      return exam;
    });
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
    // الظهور للطالب = منشور + ظهر وقته/اتظهر يدويًا + مرحلته مستهدفة.
    if (!examRevealed(exam, now)) return false;
    var targets = examTargetStages(exam);
    return !targets.length || targets.indexOf(stage) !== -1;
  }
  // مستهدف لمرحلته بغض النظر عن وقت الظهور (لتنزيل النسخة المشفرة
  // للكاش قبل الوقت من غير ما تبان للطالب).
  function examTargetedToStage(exam, stage) {
    if (!exam || exam.published !== true) return false;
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
  function round1(n) { return Math.round((+n || 0) * 10) / 10; }
  // درجة الطالب للترتيب العام: متوسط أفضل نسبة في كل محطة امتحنها
  // (درجة = مجموع أفضل درجات المحطات / مجموع أسئلتها). اللي ما امتحنش
  // محطات يترتب بدرجة امتحان المرحلة لو عنده، واللي ما امتحنش خالص آخر.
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
        attemptNo: Math.max(1, Math.floor(+a.attemptNo || 1)),
        id: a.id || "", answersDetail: a.answersDetail || [],
        verifyStatus: a.verifyStatus || "", suspicious: a.suspicious === true };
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

  // ---- v1.4: إعلانات المالك/المستر + إشعارات الطالب ----
  // مجموعة announcements في Firestore: المالك ينشر إعلانًا (امتحان/
  // واجب/عام) لمرحلة أو الكل، ونشر امتحان محطة بيولّد إعلان امتحان
  // تلقائيًا بمعرف ثابت لجولة النشر. الطالب المسجل يقرأ الإعلانات
  // والتطبيق يفلتر بمرحلته؛ الامتحان نفسه محمي بقواعده زي ما هو.
  var ANNOUNCEMENT_TYPES = ["exam", "homework", "general"];
  function sanitizeAnnouncement(raw) {
    if (!raw || typeof raw !== "object") return null;
    var id = typeof raw.id === "string" ? raw.id.trim().slice(0, 120) : "";
    var title = typeof raw.title === "string" ? raw.title.trim().slice(0, 160) : "";
    if (!id || !title ||
        !/^[A-Za-z0-9][A-Za-z0-9_-]{2,119}$/.test(id)) return null;
    var station = Math.floor(+raw.station || 0);
    return { id: id,
      type: ANNOUNCEMENT_TYPES.indexOf(raw.type) !== -1 ? raw.type : "general",
      title: title,
      body: typeof raw.body === "string" ? raw.body.trim().slice(0, 600) : "",
      targetStages: sanitizeTargetStages(raw.targetStages),
      station: (station >= 1 && station <= 100) ? station : 0,
      homeworkId: typeof raw.homeworkId === "string"
        ? raw.homeworkId.trim().slice(0, 80) : "",
      createdAt: (typeof raw.createdAt === "number" && raw.createdAt > 0)
        ? raw.createdAt : 0,
      createdBy: typeof raw.createdBy === "string"
        ? raw.createdBy.trim().toLowerCase().slice(0, 120) : "",
      // v2.3: إعلان امتحان مخفي لحد وقت ظهوره (التنزيل المشفر
      // للكاش بيحصل من وراه، والطالب ما يشوفوش قبل الوقت).
      revealAt: (typeof raw.revealAt === "number" && raw.revealAt > 0)
        ? raw.revealAt : 0,
      manualHidden: raw.manualHidden === true };
  }
  function announcementRevealed(ann, now) {
    var clean = sanitizeAnnouncement(ann);
    if (!clean) return false;
    if (clean.manualHidden) return false;
    var at = (typeof now === "number" && now > 0) ? now : Date.now();
    return !(clean.revealAt > at);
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
  function announcementVisibleToStage(ann, stage) {
    var clean = sanitizeAnnouncement(ann);
    if (!clean) return false;
    return !clean.targetStages.length ||
      clean.targetStages.indexOf(stage) !== -1;
  }
  function announcementFromDoc(doc) {
    if (!doc || !doc.fields) return null;
    var f = doc.fields;
    function str(k) { return (f[k] && typeof f[k].stringValue === "string") ? f[k].stringValue : ""; }
    return sanitizeAnnouncement({
      id: String(doc.name || "").split("/").pop() || str("id"),
      type: str("type"), title: str("title"), body: str("body"),
      targetStages: ((f.targetStages && f.targetStages.arrayValue &&
        f.targetStages.arrayValue.values) || []).map(function (v) {
          return v.stringValue || ""; }),
      station: parseInt(f.station && f.station.integerValue, 10) || 0,
      homeworkId: str("homeworkId"),
      createdAt: f.createdAt && f.createdAt.timestampValue
        ? Date.parse(f.createdAt.timestampValue) || 0 : 0,
      createdBy: str("createdBy"),
      revealAt: f.revealAt && f.revealAt.timestampValue
        ? Date.parse(f.revealAt.timestampValue) || 0 : 0,
      manualHidden: !!(f.manualHidden &&
        f.manualHidden.booleanValue === true) });
  }
  function announcementFields(ann, adminEmail) {
    var clean = sanitizeAnnouncement(ann) || {};
    var fields = {
      type: firestoreValue(clean.type || "general"),
      title: firestoreValue(clean.title || ""),
      body: firestoreValue(clean.body || ""),
      targetStages: firestoreValue(clean.targetStages || []),
      station: firestoreValue(clean.station || 0),
      homeworkId: firestoreValue(clean.homeworkId || ""),
      createdAt: { timestampValue: new Date(
        clean.createdAt > 0 ? clean.createdAt : Date.now()).toISOString() },
      createdBy: firestoreValue(adminEmail || clean.createdBy || ""),
      manualHidden: firestoreValue(clean.manualHidden === true)
    };
    if (clean.revealAt > 0) {
      fields.revealAt = {
        timestampValue: new Date(clean.revealAt).toISOString() };
    }
    return fields;
  }
  // إعلان امتحان تلقائي عند نشر امتحان محطة: معرف ثابت لجولة النشر
  // فتعديل الامتحان المنشور ما يكررش الإشعار، وإعادة النشر تعمل جديد.
  function examAnnouncement(exam) {
    var clean = sanitizeTeacherExam(exam);
    if (!clean || !clean.published) return null;
    var at = clean.publishedAt > 0 ? clean.publishedAt : Date.now();
    var hidden = !examRevealed(clean);
    return sanitizeAnnouncement({
      id: "exam-station-" + clean.station + "-" + at,
      type: "exam",
      // المخفي إعلانه عام من غير عنوان الامتحان، وبيبان للطالب
      // بس في وقت ظهوره (الإشعار والبطاقة يظهروا ساعتها).
      title: hidden ? "امتحان جديد من المستر"
                    : "امتحان جديد من المستر: " + clean.title,
      body: hidden
        ? "المستر نشر امتحانًا لمرحلتك (" + targetStagesLabel(clean) +
          "). ادخل امتحن ودرجتك وغلطاتك بشرحها هيتحفظوا في سجل امتحاناتك."
        : "المستر نشر امتحان المحطة " + clean.station + " لمرحلتك (" +
          targetStagesLabel(clean) + "). ادخل امتحن ودرجتك وغلطاتك بشرحها " +
          "هيتحفظوا في سجل امتحاناتك.",
      targetStages: clean.targetStages, station: clean.station,
      createdAt: at, createdBy: clean.updatedBy || "",
      revealAt: clean.revealAt, manualHidden: clean.manualHidden });
  }
  // إشعارات الطالب: إعلانات موجهة لمرحلته + واجباته المنتظرة، بحالة
  // قراءة محلية (readIds). الأحدث فوق.
  function buildStudentNotifications(opts) {
    opts = opts || {};
    var read = {};
    sanitizeNotifReadIds(opts.readIds).forEach(function (id) { read[id] = true; });
    var out = [];
    sanitizeAnnouncements(opts.announcements).forEach(function (a) {
      if (!announcementVisibleToStage(a, opts.grade)) return;
      if (!announcementRevealed(a, opts.now)) return;
      var id = "ann:" + a.id;
      out.push({ id: id, kind: a.type, title: a.title, body: a.body,
        at: a.createdAt, station: a.station, homeworkId: a.homeworkId,
        read: !!read[id] });
    });
    var hwState = sanitizeHomeworkState(opts.homeworkState);
    (opts.homeworkDefs || []).forEach(function (def) {
      if (!def || def.grade !== opts.grade) return;
      var entry = hwState[def.id] || {};
      if (entry.status === "submitted") return;
      var id = "hw:" + def.id;
      out.push({ id: id, kind: "homework",
        title: "واجب منتظرك: " + def.title,
        body: entry.dueAt
          ? "موعد التسليم: " + new Date(entry.dueAt).toLocaleString("ar-EG")
          : "افتح واجباتك وابدأه.",
        at: entry.assignedAt || 0, station: 0, homeworkId: def.id,
        read: !!read[id] });
    });
    return out.sort(function (a, b) { return b.at - a.at; }).slice(0, 100);
  }
  // امتحانات المستر اللي تظهر في سكشن الامتحانات: أحدث إعلان امتحان
  // لكل محطة موجه لمرحلة الطالب (السكشن فاضي من غيرها).
  function teacherExamsForStage(announcements, grade, now) {
    var byStation = {};
    sanitizeAnnouncements(announcements).forEach(function (a) {
      if (a.type !== "exam" || !a.station) return;
      if (!announcementVisibleToStage(a, grade)) return;
      if (!announcementRevealed(a, now)) return;
      if (!byStation[a.station] ||
          a.createdAt > byStation[a.station].createdAt) {
        byStation[a.station] = a;
      }
    });
    return Object.keys(byStation).map(function (k) { return byStation[k]; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
  }
  // ---- v1.4: بحث الرئيسية (كلمات + محطات + دروس) ----
  function homeSearch(data, dictWords, query, limit) {
    var q = normalizeAr(query);
    var max = Math.max(1, Math.min(30, Math.floor(+limit || 12)));
    if (!q || (q.length < 2 && !/^[0-9]+$/.test(q))) {
      return { words: [], stations: [], lessons: [] };
    }
    var words = (dictWords || []).filter(function (w) {
      return normalizeAr(w.word).indexOf(q) !== -1 ||
             normalizeAr(w.meaning).indexOf(q) !== -1;
    }).slice(0, max);
    var stations = ((data && data.stations) || []).filter(function (st) {
      return normalizeAr(st.titleAr).indexOf(q) !== -1 ||
             normalizeAr(st.titleEn).indexOf(q) !== -1 ||
             String(st.n) === String(query || "").trim();
    }).slice(0, 6).map(function (st) {
      return { n: st.n, titleAr: st.titleAr, titleEn: st.titleEn,
               group: st.group || "" };
    });
    var lessons = ((data && data.lessons) || []).filter(function (l) {
      return normalizeAr(l.titleAr).indexOf(q) !== -1 ||
             normalizeAr(l.title).indexOf(q) !== -1 ||
             String(l.n || "") === String(query || "").trim();
    }).slice(0, 6).map(function (l) {
      return { id: l.id, n: l.n || 0, part: l.part || "",
               titleAr: l.titleAr, title: l.title, grade: l.grade || "" };
    });
    return { words: words, stations: stations, lessons: lessons };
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
    (exams || []).filter(function (e) {
        return e && examRevealed(e, now);
      })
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

  // ---- v2.0: سحب السايدبار بالإصبع (منطق نقي قابل للاختبار) ----
  // السايدبار على اليمين (RTL): الفتح سحب لليسار (dx سالب)، والقفل
  // سحب لليمين (dx موجب). progress: 0 مقفول تمامًا .. 1 مفتوح تمامًا.
  function sidebarDragProgress(startProgress, dx, width) {
    var w = Math.max(1, +width || 1);
    var p = (+startProgress || 0) - (+dx || 0) / w;
    return Math.max(0, Math.min(1, p));
  }
  // قرار الإفلات: سرعة واضحة تحسم (فتح لليسار/قفل لليمين)، وإلا
  // الأقرب: عدّى النص يفتح، أقل من النص يقفل. velocity px/ms بنفس
  // إشارة dx (سالب = بيتحرك لليسار = اتجاه الفتح).
  function sidebarDragDecision(progress, velocity) {
    var v = +velocity || 0;
    if (v <= -0.35) return true;
    if (v >= 0.35) return false;
    return (+progress || 0) >= 0.5;
  }
  // اتجاه السحبة أفقي فعلًا؟ (عشان ما نعطّلش التمرير العمودي)
  function sidebarDragIsHorizontal(dx, dy) {
    return Math.abs(+dx || 0) > 10 &&
      Math.abs(+dx || 0) > Math.abs(+dy || 0) * 1.4;
  }

  return {
    normalizeAr: normalizeAr, searchWords: searchWords, filterWords: filterWords,
    parseUpdate: parseUpdate, updateDecision: updateDecision, hashMatches: hashMatches,
    unitsFor: unitsFor, wordOfDay: wordOfDay, shuffle: shuffle,
    buildExam: buildExam, scoreExam: scoreExam,
    defaultState: defaultState, sanitizeState: sanitizeState,
    resetProgress: resetProgress, toggleIn: toggleIn,
    buildFlashQueue: buildFlashQueue, recordFlash: recordFlash,
    flashStats: flashStats, flashWeight: flashWeight,
    mistakeKey: mistakeKey, addMistake: addMistake, removeMistake: removeMistake,
    sanitizeMistakes: sanitizeMistakes, sanitizeFlashcards: sanitizeFlashcards,
    STAGES: STAGES, isStage: isStage, stageLabel: stageLabel,
    migrateGrade: migrateGrade, validateFullName: validateFullName,
    validateEmail: validateEmail, validateRegistration: validateRegistration,
    examsForGrade: examsForGrade, homeworkForGrade: homeworkForGrade,
    buildDefinedQuestions: buildDefinedQuestions, vocabQuestion: vocabQuestion,
    percentOf: percentOf, sanitizeExamResults: sanitizeExamResults,
    recordExamResult: recordExamResult, examSummary: examSummary,
    sanitizeHomeworkState: sanitizeHomeworkState,
    ensureHomeworkAssigned: ensureHomeworkAssigned,
    startHomework: startHomework, submitHomework: submitHomework,
    homeworkSummary: homeworkSummary, dayKey: dayKey,
    sanitizeActivityDays: sanitizeActivityDays,
    sanitizeDailyCounts: sanitizeDailyCounts,
    sanitizeDailyGoal: sanitizeDailyGoal, recordActivity: recordActivity,
    streakDays: streakDays, progressReport: progressReport,
    cloudProgressSummary: cloudProgressSummary,
    sanitizeReminder: sanitizeReminder, nextReminderAt: nextReminderAt,
    reminderDueNow: reminderDueNow,
    CODE_ALPHABET: CODE_ALPHABET, generateStudentCode: generateStudentCode,
    normalizeStudentCode: normalizeStudentCode,
    isValidStudentCode: isValidStudentCode,
    GOVERNORATES: GOVERNORATES, isGovernorate: isGovernorate,
    adminEmails: adminEmails, isAdminEmail: isAdminEmail,
    sanitizeOwner: sanitizeOwner, ownerFromGoogle: ownerFromGoogle,
    isOwnerAccount: isOwnerAccount, parseFirestoreValue: parseFirestoreValue,
    parseStudentDoc: parseStudentDoc, filterOwnerStudents: filterOwnerStudents,
    ownerStats: ownerStats, parseManualQuestions: parseManualQuestions,
    manualQuestionsToText: manualQuestionsToText,
    firestoreValue: firestoreValue, teacherExamFields: teacherExamFields,
    sanitizeProfile: sanitizeProfile, resolveTheme: resolveTheme,
    sanitizeTheme: sanitizeTheme, firebaseConfigured: firebaseConfigured,
    firestoreProfileFields: firestoreProfileFields,
    firestoreProfileFromDoc: firestoreProfileFromDoc,
    mergeCloudProfile: mergeCloudProfile,
    STATION_PASS_DEFAULT: STATION_PASS_DEFAULT,
    STATION_EXAM_QUESTIONS: STATION_EXAM_QUESTIONS,
    STATION_EXAM_MINUTES: STATION_EXAM_MINUTES,
    sanitizePassPercent: sanitizePassPercent,
    defaultStationProgress: defaultStationProgress,
    sanitizeStationProgress: sanitizeStationProgress,
    sanitizeStationAttempt: sanitizeStationAttempt,
    stationPassPercent: stationPassPercent,
    stationAttemptsFor: stationAttemptsFor, stationBest: stationBest,
    stationPassed: stationPassed, stationAccessible: stationAccessible,
    stationStates: stationStates, currentStation: currentStation,
    recordStationAttempt: recordStationAttempt,
    EXAM_GUARD_MS: EXAM_GUARD_MS, examGuardDecision: examGuardDecision,
    attemptSubmitLabel: attemptSubmitLabel,
    pendingSyncAttempts: pendingSyncAttempts,
    markAttemptsSynced: markAttemptsSynced,
    sanitizeCachedTeacherExams: sanitizeCachedTeacherExams,
    cachedTeacherExam: cachedTeacherExam,
    applyStationAdmin: applyStationAdmin, stationSummary: stationSummary,
    GRAMMAR_PASS_DEFAULT: GRAMMAR_PASS_DEFAULT,
    grammarUnits: grammarUnits,
    defaultGrammarProgress: defaultGrammarProgress,
    sanitizeGrammarProgress: sanitizeGrammarProgress,
    sanitizeGrammarAttempt: sanitizeGrammarAttempt,
    grammarPassPercent: grammarPassPercent,
    grammarAttemptsFor: grammarAttemptsFor,
    grammarUnitPassed: grammarUnitPassed,
    grammarStates: grammarStates, grammarAccessible: grammarAccessible,
    currentGrammarUnit: currentGrammarUnit,
    recordGrammarAttempt: recordGrammarAttempt,
    applyGrammarAdmin: applyGrammarAdmin, grammarSummary: grammarSummary,
    normalizeAnswerText: normalizeAnswerText,
    checkTextAnswer: checkTextAnswer,
    NO_MEANING_TAG: NO_MEANING_TAG, isNoMeaningWord: isNoMeaningWord,
    stationWords: stationWords, stationByNumber: stationByNumber,
    stationQuestion: stationQuestion, buildStationExam: buildStationExam,
    sanitizeTeacherExam: sanitizeTeacherExam,
    buildTeacherExamQuestions: buildTeacherExamQuestions,
    teacherExamFromDoc: teacherExamFromDoc,
    stationAudioUrls: stationAudioUrls, audioPlan: audioPlan,
    arabicPronunciation: arabicPronunciation,
    waitingTeacherExam: waitingTeacherExam,
    canonicalMistakeKey: canonicalMistakeKey,
    audioFileUrl: audioFileUrl,
    accessibleStationNumbers: accessibleStationNumbers,
    accessibleDictionaryWords: accessibleDictionaryWords,
    dictionaryBrowse: dictionaryBrowse,
    dictionaryWords: dictionaryWords, dictionaryGroups: dictionaryGroups,
    dictionaryStations: dictionaryStations,
    diverseDictionaryOrder: diverseDictionaryOrder,
    filterDictionaryWords: filterDictionaryWords,
    dictionaryWordOfDay: dictionaryWordOfDay,
    buildDictionaryFlashQueue: buildDictionaryFlashQueue,
    dictionaryQuestion: dictionaryQuestion,
    stationWordStatus: stationWordStatus,
    stationStudyStats: stationStudyStats,
    stationResumeIndex: stationResumeIndex,
    filterStationWords: filterStationWords,
    buildStationReviewQueue: buildStationReviewQueue,
    WORD_EDIT_LIMITS: WORD_EDIT_LIMITS, parseWordEditId: parseWordEditId,
    sanitizeWordEdit: sanitizeWordEdit, sanitizeWordEdits: sanitizeWordEdits,
    validateWordEdit: validateWordEdit,
    searchEditableWords: searchEditableWords,
    wordEditFields: wordEditFields, wordEditFromDoc: wordEditFromDoc,
    wordEditHistoryFields: wordEditHistoryFields,
    sanitizeTargetStages: sanitizeTargetStages,
    sanitizeCompletionPercent: sanitizeCompletionPercent,
    examTargetStages: examTargetStages,
    examVisibleToStage: examVisibleToStage,
    examTargetedToStage: examTargetedToStage,
    examRevealed: examRevealed, examRevealLabel: examRevealLabel,
    sanitizeSealedExam: sanitizeSealedExam,
    sealedExamFields: sealedExamFields,
    sealedExamFromDoc: sealedExamFromDoc,
    sanitizeCachedSealedExams: sanitizeCachedSealedExams,
    sealTeacherExam: sealTeacherExam,
    unsealTeacherExam: unsealTeacherExam,
    announcementRevealed: announcementRevealed,
    targetStagesLabel: targetStagesLabel,
    nextPublishedAt: nextPublishedAt,
    studentScoreSummary: studentScoreSummary,
    rankStudents: rankStudents,
    teacherAttemptsFor: teacherAttemptsFor,
    examResultsRanked: examResultsRanked,
    examStageProgress: examStageProgress,
    generateOwnerNotifications: generateOwnerNotifications,
    sanitizeOwnerNotifications: sanitizeOwnerNotifications,
    isArabicTripleName: isArabicTripleName,
    sanitizeNotifReadIds: sanitizeNotifReadIds,
    googleSignInMode: googleSignInMode,
    SHARE_URL: SHARE_URL, shareAppText: shareAppText,
    sanitizeWrongDetails: sanitizeWrongDetails,
    safePhotoUrl: safePhotoUrl,
    sanitizeAnswersDetail: sanitizeAnswersDetail,
    attemptAnswersDetail: attemptAnswersDetail,
    newAttemptId: newAttemptId, verifyAttempt: verifyAttempt,
    attemptDocFields: attemptDocFields,
    parseAttemptDoc: parseAttemptDoc,
    mergeAttemptDocs: mergeAttemptDocs,
    sanitizeAnnouncement: sanitizeAnnouncement,
    sanitizeAnnouncements: sanitizeAnnouncements,
    announcementVisibleToStage: announcementVisibleToStage,
    announcementFromDoc: announcementFromDoc,
    announcementFields: announcementFields,
    examAnnouncement: examAnnouncement,
    buildStudentNotifications: buildStudentNotifications,
    teacherExamsForStage: teacherExamsForStage,
    homeSearch: homeSearch, normalizeAr: normalizeAr,
    sidebarDragProgress: sidebarDragProgress,
    sidebarDragDecision: sidebarDragDecision,
    sidebarDragIsHorizontal: sidebarDragIsHorizontal
  };
})();
if (typeof module !== "undefined" && module.exports) { module.exports = KonozCore; }
