// KONOZ v0.2 — pure logic, shared by the app UI and the Node test suite.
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

  // Quick training: 10 mixed questions (5 grammar from lesson quizzes,
  // 5 vocabulary meaning questions built from the sample words).
  function buildExam(data, rand) {
    var r = rand || Math.random;
    var grammarPool = [];
    data.lessons.forEach(function (lesson) {
      lesson.quiz.forEach(function (q) {
        grammarPool.push({
          kind: "grammar", source: lesson.title, lessonId: lesson.id,
          key: "grammar:" + lesson.id + ":" + q.q,
          q: q.q, options: q.options.slice(), answer: q.answer, why: q.why
        });
      });
    });
    var grammar = shuffle(grammarPool, r).slice(0, 5);

    var vocabWords = shuffle(data.words, r).slice(0, 5);
    var vocab = vocabWords.map(function (w) {
      var others = shuffle(data.words.filter(function (x) { return x.id !== w.id; }), r)
        .slice(0, 3).map(function (x) { return x.meaning; });
      var options = shuffle([w.meaning].concat(others), r);
      return {
        kind: "vocab", source: "قاموس", wordId: w.id,
        key: "vocab:" + w.id,
        q: "ما معنى كلمة «" + w.word + "»؟",
        options: options, answer: options.indexOf(w.meaning),
        why: w.word + " تعني: " + w.meaning + ". مثال: " + w.example
      };
    });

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
  function defaultState() {
    return { name: "", grade: "", favorites: [], completed: [],
             quizAttempts: 0, bestScore: null, lastScore: null,
             flashcards: {}, mistakes: [] };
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

  function sanitizeMistake(m) {
    if (!m || typeof m !== "object") return null;
    if (typeof m.q !== "string" || !m.q) return null;
    if (!Array.isArray(m.options) || m.options.length < 2) return null;
    var options = m.options.filter(function (o) { return typeof o === "string"; });
    if (options.length !== m.options.length) return null;
    if (typeof m.answer !== "number" || m.answer < 0 || m.answer >= options.length) return null;
    return {
      key: (typeof m.key === "string" && m.key) ? m.key : mistakeKey(m),
      kind: m.kind === "vocab" ? "vocab" : "grammar",
      source: typeof m.source === "string" ? m.source : "",
      q: m.q, options: options, answer: Math.floor(m.answer),
      why: typeof m.why === "string" ? m.why : "",
      yourAnswer: (typeof m.yourAnswer === "number" && m.yourAnswer >= 0 && m.yourAnswer < options.length)
        ? Math.floor(m.yourAnswer) : null,
      times: (typeof m.times === "number" && m.times > 0) ? Math.floor(m.times) : 1
    };
  }

  function sanitizeMistakes(raw) {
    if (!Array.isArray(raw)) return [];
    var seen = {}, out = [];
    raw.forEach(function (m) {
      var clean = sanitizeMistake(m);
      if (clean && !seen[clean.key]) { seen[clean.key] = true; out.push(clean); }
    });
    return out;
  }

  function sanitizeState(raw) {
    var s = defaultState();
    if (!raw || typeof raw !== "object") return s;
    if (typeof raw.name === "string") s.name = raw.name;
    if (typeof raw.grade === "string") s.grade = raw.grade;
    if (Array.isArray(raw.favorites)) s.favorites = raw.favorites.filter(function (x) { return typeof x === "string"; });
    if (Array.isArray(raw.completed)) s.completed = raw.completed.filter(function (x) { return typeof x === "string"; });
    if (typeof raw.quizAttempts === "number" && raw.quizAttempts >= 0) s.quizAttempts = Math.floor(raw.quizAttempts);
    if (typeof raw.bestScore === "number") s.bestScore = raw.bestScore;
    if (typeof raw.lastScore === "number") s.lastScore = raw.lastScore;
    s.flashcards = sanitizeFlashcards(raw.flashcards);
    s.mistakes = sanitizeMistakes(raw.mistakes);
    return s;
  }

  function resetProgress(state) {
    var s = sanitizeState(state);
    s.favorites = []; s.completed = [];
    s.quizAttempts = 0; s.bestScore = null; s.lastScore = null;
    s.flashcards = {}; s.mistakes = [];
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
  function mistakeKey(q) {
    if (q && typeof q.key === "string" && q.key) return q.key;
    return (q && q.kind ? q.kind : "grammar") + ":" +
           (q && q.source ? q.source : "") + ":" + (q && q.q ? q.q : "");
  }

  function addMistake(mistakes, question, yourAnswer) {
    var list = sanitizeMistakes(mistakes);
    var entry = sanitizeMistake({
      key: mistakeKey(question), kind: question.kind, source: question.source,
      q: question.q, options: question.options, answer: question.answer,
      why: question.why, yourAnswer: yourAnswer, times: 1
    });
    if (!entry) return list;
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === entry.key) {
        list[i].times += 1;
        list[i].yourAnswer = entry.yourAnswer;
        return list;
      }
    }
    list.push(entry);
    return list;
  }

  function removeMistake(mistakes, questionOrKey) {
    var key = typeof questionOrKey === "string" ? questionOrKey : mistakeKey(questionOrKey);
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
    sanitizeMistakes: sanitizeMistakes, sanitizeFlashcards: sanitizeFlashcards
  };
})();
if (typeof module !== "undefined" && module.exports) { module.exports = KonozCore; }
