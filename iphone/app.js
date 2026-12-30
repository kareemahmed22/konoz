// KONOZ v0.2.1 — واجهة التطبيق. محتوى عينة، بيانات محلية فقط.
// نطق الكلمات تسجيلات بشرية مضمّنة (audio/)، لا نطق جهاز ولا صوت مولّد.
(function () {
  "use strict";
  var DATA = KONOZ_DATA, Core = KonozCore;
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

  // ---- الحالة المحلية ----
  var state = loadState();
  function loadState() {
    try { return Core.sanitizeState(JSON.parse(localStorage.getItem(LS_KEY) || "null")); }
    catch (e) { return Core.defaultState(); }
  }
  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* تخزين غير متاح */ }
  }

  // ---- التنقل ----
  var VIEWS = ["home", "grammar", "lesson", "dictionary", "exams", "quiz", "account",
               "flashcards", "mistakes"];
  var NAV_OF = { home: "home", grammar: "grammar", lesson: "grammar",
                 dictionary: "dictionary", exams: "exams", quiz: "exams", account: "account",
                 flashcards: "dictionary", mistakes: "exams" };
  var currentView = "home";

  function show(view) {
    currentView = view;
    VIEWS.forEach(function (v) { $("#view-" + v).hidden = (v !== view); });
    $all(".nav-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-nav") === NAV_OF[view]);
    });
    window.scrollTo(0, 0);
  }
  function nav(view) {
    if (location.hash !== "#" + view) location.hash = view;
    else show(view);
  }
  function route() {
    var h = (location.hash || "#home").slice(1);
    if (h.indexOf("lesson/") === 0) {
      var id = h.slice(7);
      if (openLesson(id, true)) { show("lesson"); return; }
      h = "grammar";
    }
    if (VIEWS.indexOf(h) === -1 || h === "lesson" || h === "quiz") h = "home";
    show(h);
    if (h === "home") renderHome();
    if (h === "grammar") renderGrammar();
    if (h === "dictionary") renderDictionary();
    if (h === "exams") renderExams();
    if (h === "account") renderAccount();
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
      sub.textContent = "كلمات " + (state.grade ? gradeLabel(state.grade) : "كل الصفوف") +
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
      ? "أهلًا بيك يا " + state.name + " في كنوز"
      : "أهلًا بيك في كنوز";
    var picker = $("#grade-picker");
    picker.innerHTML = DATA.grades.map(function (g) {
      return '<button class="chip' + (state.grade === g.id ? " active" : "") +
        '" data-grade="' + g.id + '">' + esc(g.label) + "</button>";
    }).join("");
    picker.querySelectorAll("[data-grade]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.grade = b.getAttribute("data-grade");
        saveState();
        dictFilter.grade = state.grade; dictFilter.unit = "all";
        grammarFilter.grade = state.grade;
        renderHome();
        toast("صفّك بقى: " + gradeLabel(state.grade) + ". القاموس والقواعد هيتفلتروا عليه.");
      });
    });
    $("#grade-note").textContent = state.grade
      ? "صفّك الحالي: " + gradeLabel(state.grade) + " — القاموس والقواعد مفلترين عليه، وتقدر تغيّره أي وقت."
      : "اختيارك بيتحفظ وبيفلتر القاموس والقواعد على صفّك.";
    var wod = Core.wordOfDay(DATA.words, state.grade, new Date());
    var wodEl = $("#word-of-day");
    wodEl.innerHTML = wod ? wordCard(wod) : "";
    bindWordCards(wodEl);
    renderReviewSummary("home");
    renderProgress($("#home-progress"));
  }

  // ---- القواعد ----
  var grammarFilter = { grade: state.grade || "all" };
  function gradeChips(el, current, onPick) {
    var items = [{ id: "all", label: "كل الصفوف" }].concat(DATA.grades);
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
      list.innerHTML = '<div class="empty-state"><div class="big">مفيش دروس عينة للصف ده لسه</div>جرّب «كل الصفوف».</div>';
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
        saveState();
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
        : '<div class="empty-state"><div class="big">مفيش نتائج مطابقة</div>جرّب كلمة تانية، أو غيّر فلتر الصف والوحدة.</div>';
      return;
    }
    list.innerHTML = words.map(wordCard).join("");
    bindWordCards(list);
  }

  // ---- الامتحانات / التدريب السريع ----
  function renderExams() {
    var badge = $("#exam-mistakes-count");
    badge.hidden = !state.mistakes.length;
    badge.textContent = state.mistakes.length;
    $("#exam-mistakes-note").textContent = state.mistakes.length
      ? "عندك " + state.mistakes.length + " سؤال في بنك أخطائي. حلّ كل سؤال صح عشان يتشال من البنك."
      : "أي سؤال تغلط فيه في تدريبات القواعد أو التدريب السريع بيتحفظ هنا بشرحه، وبيتشال لما تحله صح. دلوقتي البنك فاضي، أحسنت!";
    var el = $("#exam-stats");
    if (!state.quizAttempts) {
      el.textContent = "لسه ما عملتش تدريب سريع. أول محاولة هتتسجل في تقدّمك.";
    } else {
      el.textContent = "عدد محاولاتك: " + state.quizAttempts +
        (state.bestScore != null ? " · أفضل نتيجة: " + state.bestScore + " من 10" : "") +
        (state.lastScore != null ? " · آخر نتيجة: " + state.lastScore + " من 10" : "");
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
    saveState();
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
      '<div class="card score-hero"><div class="score-num">' + res.correct +
      '<span class="of"> / ' + res.total + "</span></div><p>" + msg + "</p>" +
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
      : "لسه ما اخترتش صفّك، فدي كلمات كل الصفوف (" + queue.length + " كلمة عينة). اختر صفّك من الرئيسية عشان تراجع كلماته بس.";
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
      '<div class="flash-hint">افتكر معناها، واسمع نطقها، وبعدين دوس على البطاقة لقلبها</div>';
    var back =
      '<div class="flash-word" style="font-size:30px">' + esc(w.word) + "</div>" +
      '<div class="flash-meaning">' + esc(w.meaning) + "</div>" +
      '<div class="flash-example"><span class="en">' + esc(w.example) + "</span>" + esc(w.exampleAr) + "</div>" +
      (w.synonym ? '<div class="flash-hint">مرادف: <span class="ltr">' + esc(w.synonym) + "</span>" +
        (w.antonym ? ' · عكس: <span class="ltr">' + esc(w.antonym) + "</span>" : "") + "</div>" : "");
    body.innerHTML =
      '<div class="quiz-meta"><span>فلاش كاردز — ' + esc(state.grade ? gradeLabel(state.grade) : "كل الصفوف") +
      '</span><span>بطاقة ' + (flash.idx + 1) + " من " + flash.queue.length + "</span></div>" +
      '<div class="quiz-progress"><div style="width:' + pct + '%"></div></div>' +
      '<div class="flash-card" id="flash-card" role="button" tabindex="0" aria-label="بطاقة ' + esc(w.word) + '، دوس لقلبها">' +
        (flash.flipped ? back : front) +
        '<div class="flash-audio-row">' +
          '<button class="icon-btn speak-btn" data-speak-id="' + esc(w.id) + '" data-rate="1" aria-label="اسمع نطق ' + esc(w.word) + ' بصوت بشري">' + ICONS.speaker + "</button>" +
          '<button class="slow-btn" data-speak-id="' + esc(w.id) + '" data-rate="0.65" aria-label="اسمع نطق ' + esc(w.word) + ' ببطء">ببطء</button>' +
        "</div>" +
        '<span class="meta-tag">محتوى عينة</span>' +
      "</div>" +
      '<div class="flash-actions">' +
        '<button class="btn-known" id="flash-known"' + (flash.flipped ? "" : " disabled") + ">أعرفها</button>" +
        '<button class="btn-learning" id="flash-learning"' + (flash.flipped ? "" : " disabled") + ">لسه بحفظها</button>" +
      "</div>" +
      (flash.flipped ? "" : '<p class="muted-note" style="text-align:center">اقلب البطاقة الأول عشان تختار أعرفها ولا لسه بحفظها.</p>');
    bindWordCards(body);
    markPlaying();
    var card = $("#flash-card");
    card.addEventListener("click", function (e) {
      if (e.target.closest("[data-speak-id]")) return;
      flash.flipped = !flash.flipped;
      renderFlash();
    });
    $("#flash-known").addEventListener("click", function () { markFlash(true); });
    $("#flash-learning").addEventListener("click", function () { markFlash(false); });
  }
  function markFlash(known) {
    var id = flash.queue[flash.idx];
    state.flashcards = Core.recordFlash(state.flashcards, id, known);
    saveState();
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
          saveState();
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

  // ---- حسابي ----
  function renderAccount() {
    $("#account-name").value = state.name || "";
    var sel = $("#account-grade");
    sel.innerHTML = '<option value="">اختر صفّك…</option>' + DATA.grades.map(function (g) {
      return '<option value="' + g.id + '"' + (state.grade === g.id ? " selected" : "") + ">" + esc(g.label) + "</option>";
    }).join("");
    renderProgress($("#account-progress"));
    renderReviewSummary("account");
    $("#audio-attribution").innerHTML = DATA.words.map(function (w) {
      return '<div class="attribution-row"><span class="en">' + esc(w.word) + "</span>" +
        '<span class="by">' + esc(w.audioBy || "") + " · " + esc(w.audioLicense || "") + "</span></div>";
    }).join("");
    var v = "0.2.1";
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
    state.name = $("#account-name").value.trim();
    var g = $("#account-grade").value;
    if (g) {
      state.grade = g;
      dictFilter.grade = g; dictFilter.unit = "all";
      grammarFilter.grade = g;
    }
    saveState();
    $("#account-save-note").hidden = false;
    toast("اتحفظت بياناتك على الجهاز.");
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
  var CURRENT_VERSION_CODE = 3;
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
  function showUpdateBanner(state, info, progress, statusText) {
    updateState = state;
    if (info) updateInfo = info;
    var banner = $("#update-banner");
    banner.hidden = false;
    var v = updateInfo && updateInfo.version ? " " + updateInfo.version : "";
    $("#update-title").textContent =
      state === "ready" ? "التحديث جاهز للتثبيت" + v
      : state === "downloading" ? "جاري تنزيل التحديث" + v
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
      : state === "pwa" ? "فعّل التحديث"
      : "نزّل التحديث";
  }
  function hideUpdateBanner() { $("#update-banner").hidden = true; updateState = "none"; }

  window.onKonozUpdateCheck = function (json, manual) {
    var decision = Core.updateDecision(currentVersionCode(), json, seenUpdateVc(), !!manual);
    if (decision.action === "banner") {
      markUpdateSeen(decision.update.versionCode);
      showUpdateBanner("available", decision.update);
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
      showUpdateBanner("available", updateInfo, 0,
        message || "التنزيل وقف. دوس «نزّل التحديث» وهيستكمل من مكانه.");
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
    if (window.KonozAndroid && typeof window.KonozAndroid.checkForUpdate === "function") {
      try { window.KonozAndroid.checkForUpdate(!!manual); return; }
      catch (e) { if (manual) toast("معرفناش نفحص التحديثات دلوقتي."); return; }
    }
    // آيفون PWA (أو متصفح): فحص update.json من نفس موقع النشر
    if (location.protocol !== "http:" && location.protocol !== "https:") {
      if (manual) toast("فحص التحديثات بيشتغل في نسخة الآيفون المنشورة أو تطبيق الأندرويد.");
      return;
    }
    fetch("../update.json", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (u) {
        var decision = Core.updateDecision(CURRENT_VERSION_CODE, u, 0, true);
        if (decision.action === "banner") {
          showUpdateBanner("pwa", decision.update);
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
    if (updateState === "available") {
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
        if (saved && (saved.state === "ready" || saved.state === "downloading")) {
          showUpdateBanner(saved.state,
            { version: saved.version || "", versionCode: saved.versionCode || 0, notes: saved.notes || [] },
            saved.progress || 0);
        }
      } catch (e) { /* تجاهل */ }
    }
    try { checkForUpdate(false); } catch (e) { /* فحص التحديث لا يمنع الفتح */ }
  })();

  // الواجهة تظهر حتى لو أي مكوّن جانبي فشل قبلها.
  try { route(); } catch (e) { show("home"); }
})();
