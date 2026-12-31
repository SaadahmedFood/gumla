/* Warsha — app logic. Vanilla JS, no build step, no network calls.
   Progress lives in localStorage under "warsha.v1". */

const KEY = "warsha.v1";
const app = document.getElementById("app");

/* ---------------- store ---------------- */
function load() {
  const base = {
    lessons: {}, tasks: {}, unlock: false, lastDay: null, streak: 0, clips: [],
    words: null, typing: { best: {}, runs: [] }, listen: { correct: 0, total: 0 },
    theme: "light", sheetUrl: (typeof SHEET_URL === "string" ? SHEET_URL : ""), seedVersion: 1,
    account: null, study: [], stats: { words: 0, sentences: 0 }
  };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    const s = Object.assign({}, base, raw);
    s.lessons = raw.lessons || {};
    s.tasks = raw.tasks || {};
    s.clips = raw.clips || [];
    s.sheetUrl = (raw.sheetUrl && String(raw.sheetUrl).trim()) ? raw.sheetUrl : (typeof SHEET_URL === "string" ? SHEET_URL : "");
    s.typing = Object.assign({ best: {}, runs: [] }, raw.typing || {});
    s.listen = Object.assign({ correct: 0, total: 0 }, raw.listen || {});
    s.stats = Object.assign({ words: 0, sentences: 0 }, raw.stats || {});
    s.study = Array.isArray(raw.study) ? raw.study : [];
    if (!Array.isArray(s.words)) {
      s.words = WORD_SEEDS.map(w => ({ en: w.en, ar: w.ar, src: w.src, ts: Date.now(), known: false }));
    }
    return s;
  } catch (e) {
    const s = Object.assign({}, base);
    s.words = WORD_SEEDS.map(w => ({ en: w.en, ar: w.ar, src: w.src, ts: Date.now(), known: false }));
    return s;
  }
}
function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
}
let state = load();

/* ---------------- theme ---------------- */
function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme === "dark" ? "dark" : "light");
  const b = document.getElementById("theme-btn");
  if (b) {
    b.textContent = state.theme === "dark" ? "☀" : "☾";
    b.setAttribute("aria-label", state.theme === "dark" ? "الوضع الفاتح" : "الوضع الغامق");
  }
}
function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  save(state); applyTheme();
}

/* shared surface for the feature pages (assets/features.js) */
const App = {
  get state() { return state; },
  set state(v) { state = v; },
  save: (...a) => save(...a),
  esc: (...a) => esc(...a),
  toast: (...a) => toast(...a),
  speak: (...a) => speak(...a),
  mountDrill: (...a) => mountDrill(...a),
  applyTheme: () => applyTheme(),
  today: () => today(),
  touchStreak: () => touchStreak(),
  countSentence: () => { state.stats.sentences = (state.stats.sentences || 0) + 1; save(state); if (typeof syncProgress === "function") syncProgress(); },
  rerender: () => render()
};

function today() { return new Date().toISOString().slice(0, 10); }
function touchStreak() {
  const d = today();
  if (state.lastDay === d) return;
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  state.streak = state.lastDay === y ? state.streak + 1 : 1;
  state.lastDay = d;
  save(state);
}

/* ---------------- speech ---------------- */
let voices = [];
function pickVoice() {
  voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  return voices.find(v => /en[-_]US/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang)) || null;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}
function speak(text, rate = 0.92) {
  if (!window.speechSynthesis) { toast("المتصفح ده مش بيدعم الصوت."); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate;
  const v = pickVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/* ---------------- ui helpers ---------------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2200);
}
function isUnlocked() { return state.unlock; }
function lessonOpen(l) { return l.free || isUnlocked(); }
function episodeOpen(s, ep) { return ep.n <= (s.free || 0) || isUnlocked(); }

function lessonProgress() {
  const total = LESSONS.length;
  const done = LESSONS.filter(l => state.lessons[l.id]).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
function seriesProgress(s) {
  const total = s.episodes.length;
  const done = s.episodes.filter(ep => state.tasks[`ep:${s.slug}:${ep.n}:3`]).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/* ---------------- typing drill ---------------- */
let drill = null;

function mountDrill(host, sentences, opts = {}) {
  const st = { i: 0, pos: 0, errors: 0, typed: 0, hidden: !!opts.listen, results: [] };
  drill = { st, sentences, host, opts };

  host.innerHTML = `
    <div class="drill" id="drill-card">
      <div class="drill-head">
        <span class="pill" id="d-count"></span>
        <span class="pill" id="d-mode"></span>
        <button class="btn sm secondary" id="d-say" type="button">🔊 اسمع الجملة</button>
        <button class="btn sm ghost" id="d-toggle" type="button" aria-pressed="false"></button>
      </div>
      <div class="letters" id="d-letters" dir="ltr" aria-label="اكتب الجملة حرف حرف" tabindex="0"></div>
      <div class="drill-bar">
        <div class="meter" aria-hidden="true"><i id="d-meter"></i></div>
        <span class="hint" id="d-hint">اكتب على الكيبورد</span>
      </div>
      <div class="reveal" id="d-reveal" hidden></div>
    </div>`;

  const $ = (id) => host.querySelector(id);
  const letters = $("#d-letters");

  function paint() {
    const s = sentences[st.i].en;
    letters.innerHTML = [...s].map((ch, idx) => {
      const cls = ["letter"];
      if (ch === " ") cls.push("space");
      if (idx < st.pos) cls.push("done");
      else if (idx === st.pos) cls.push("now");
      if (st.hidden && idx >= st.pos) cls.push("hidden");
      const label = ch === " " ? "&nbsp;" : esc(ch);
      return `<span class="${cls.join(" ")}">${label}</span>`;
    }).join("");
    $("#d-count").textContent = `جملة ${st.i + 1} من ${sentences.length}`;
    $("#d-mode").textContent = st.hidden ? "وضع السمع" : "وضع النظر";
    $("#d-toggle").textContent = st.hidden ? "اظهر الحروف" : "اخفي الحروف";
    $("#d-toggle").setAttribute("aria-pressed", String(st.hidden));
    $("#d-meter").style.width = (st.pos / Math.max(1, s.length)) * 100 + "%";
  }

  function start() {
    $("#d-reveal").hidden = true;
    st.pos = 0; st.errors = 0; st.typed = 0;
    paint();
    if (opts.autoSpeak !== false) speak(sentences[st.i].en);
    letters.focus();
  }

  function finish() {
    const s = sentences[st.i];
    const acc = Math.max(0, Math.round((s.en.replace(/\s/g, "").length / Math.max(1, s.en.replace(/\s/g, "").length + st.errors)) * 100));
    st.results.push(acc);
    if (App.countSentence) App.countSentence();
    const r = $("#d-reveal");
    r.innerHTML = `${esc(s.ar)}<span class="score">دقة ${acc}% · أخطاء ${st.errors}</span>`;
    r.hidden = false;
    const last = st.i === sentences.length - 1;
    if (opts.hideNext) { if (last && opts.onComplete) opts.onComplete(acc); return; }
    const nextBtn = document.createElement("button");
    nextBtn.className = "btn";
    nextBtn.type = "button";
    nextBtn.style.marginTop = "var(--s4)";
    nextBtn.textContent = last ? "خلّص الدرس" : "الجملة اللي بعدها";
    nextBtn.addEventListener("click", () => {
      if (last) {
        const avg = Math.round(st.results.reduce((a, b) => a + b, 0) / st.results.length);
        if (opts.onDone) opts.onDone(avg);
      } else {
        st.i += 1;
        start();
      }
    });
    r.appendChild(nextBtn);
    nextBtn.focus();
    if (last && opts.onComplete) opts.onComplete(acc);
  }

  function onKey(e) {
    if (e.key === "Backspace") { e.preventDefault(); return; }
    if (e.key === "Enter") { e.preventDefault(); speak(sentences[st.i].en); return; }
    if (e.key.length !== 1) return;
    const s = sentences[st.i].en;
    if (st.pos >= s.length) return;
    e.preventDefault();
    if (e.key.toLowerCase() === s[st.pos].toLowerCase()) {
      st.pos += 1;
      if (st.pos >= s.length) { paint(); finish(); return; }
      paint();
    } else {
      st.errors += 1;
      const el = letters.querySelector(".letter.now");
      if (el) { el.classList.add("bad"); setTimeout(() => el.classList.remove("bad"), 200); }
    }
  }
  // typing works from anywhere on the page, not only when the letter row has focus
  document.addEventListener("keydown", (e) => {
    if (!drill || drill.host !== host || !document.body.contains(letters)) return;
    const ae = document.activeElement;
    const tag = ae ? ae.tagName : "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (tag === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
    if (ae !== letters) letters.focus({ preventScroll: true });
    onKey(e);
  });

  $("#d-say").addEventListener("click", () => speak(sentences[st.i].en));
  $("#d-toggle").addEventListener("click", () => { st.hidden = !st.hidden; paint(); });
  start();
}

/* ---------------- views ---------------- */
function viewHome() {
  const p = lessonProgress();
  const s = SERIES[0];
  const sp = seriesProgress(s);
  const daily = LESSONS[0].sentences[0];
  app.innerHTML = `
    <section class="hero wrap">
      <span class="eyebrow">${esc(BRAND.tagline)}</span>
      <h1>اسمع الجملة، اكتبها حرف حرف، واعرف معناها في نفس اللحظة.</h1>
      <p class="lede">جمل إنجليزي من الحياة اليومية: السوق، القهوة، المواصلات، الشغل. تتسمع وتتكتب بإيدك، فتثبت.</p>
      <div id="hero-drill"></div>
    </section>

    <section class="block wrap">
      <div class="block-head"><h2>الدروس</h2><p>${p.done} من ${p.total} خلصوا</p></div>
      <div class="grid">${LESSONS.slice(0, 3).map(lessonCard).join("")}</div>
      <p style="margin-top:var(--s4)"><a href="#/lessons">كل الدروس ←</a></p>
    </section>

    <section class="block wrap">
      <div class="block-head"><h2>التدريب</h2><p>أربع طرق تشتغل بيها على نفس الحلقة</p></div>
      <div class="grid">
        <article class="card area area-typing">
          <div class="row"><span class="pill area">تايبينج</span></div>
          <h3>سرعة الكتابة <span class="arrow">←</span></h3>
          <p>اختبار ١٥ أو ٣٠ أو ٦٠ ثانية يقيس WPM والدقة ويسجل أحسن نتيجة.</p>
          <div class="row end"><a class="btn sm" href="#/typing">اختبر نفسك</a></div>
        </article>
        <article class="card area area-listen">
          <div class="row"><span class="pill area">استماع</span></div>
          <h3>معمل الاستماع <span class="arrow">←</span></h3>
          <p>اسمع بسرعات مختلفة، واكتب اللي سمعته أو اختار الجملة الصح.</p>
          <div class="row end"><a class="btn sm" href="#/listen">افتح المعمل</a></div>
        </article>
        <article class="card area area-words">
          <div class="row"><span class="pill area">كلمات</span>${(state.words || []).length ? `<span class="pill">${(state.words || []).length}</span>` : ""}</div>
          <h3>بنك الكلمات <span class="arrow">←</span></h3>
          <p>ضيف كلمات من أي مصدر، أو حدّث من قائمة شائعة على جيت هاب، وزامنها مع شيت جوجل.</p>
          <div class="row end"><a class="btn sm" href="#/words">افتح البنك</a></div>
        </article>
        <article class="card area area-words">
          <div class="row"><span class="pill area">فيديو</span>${state.clips.length ? `<span class="pill">${state.clips.length}</span>` : ""}</div>
          <h3>إملاء يوتيوب <span class="arrow">←</span></h3>
          <p>حط لينك مقطع وجمله، والمقطع يتفتح جوه الصفحة وتتدرب عليه.</p>
          <div class="row end"><a class="btn sm" href="#/dictation">افتح الإملاء</a></div>
        </article>
      </div>
    </section>

    <section class="block wrap">
      <div class="block-head"><h2>تتابعات</h2><p>قصص قصيرة على حلقات</p></div>
      <div class="grid">${seriesCard(s, sp)}</div>
    </section>`;

  mountDrill(app.querySelector("#hero-drill"), [daily], { autoSpeak: false });
}

function lessonCard(l) {
  const rec = state.lessons[l.id];
  const open = lessonOpen(l);
  return `<article class="card ${open ? "" : "locked"}">
    <div class="row"><span class="pill">${esc(l.level)}</span>
      ${l.free ? '<span class="pill free">مجاني</span>' : '<span class="pill pro">مميز</span>'}</div>
    <h3>${esc(l.title)}</h3>
    <p>${esc(l.blurb)}</p>
    <div class="progress-line"><div class="meter"><i style="width:${rec ? rec.acc : 0}%"></i></div><span>${rec ? "أفضل دقة " + rec.acc + "%" : l.sentences.length + " جمل"}</span></div>
    <div class="row end">${open
      ? `<a class="btn sm" href="#/lesson/${l.id}">${rec ? "راجع تاني" : "ابدأ"}</a>`
      : `<button class="btn sm ghost" data-unlock="1">افتح النسخة الكاملة</button>`}</div>
  </article>`;
}

function seriesCard(s, sp) {
  return `<article class="card">
    <div class="row"><span class="pill">${esc(s.level)}</span><span class="pill">${s.episodes.length} حلقات</span></div>
    <h3>${esc(s.title)}</h3>
    <p>${esc(s.blurb)}</p>
    <div class="progress-line"><div class="meter"><i style="width:${sp.pct}%"></i></div><span>${sp.done} من ${sp.total}</span></div>
    <div class="row end"><a class="btn sm" href="#/series/${s.slug}">افتح التتابع</a></div>
  </article>`;
}

function dictationCard() {
  const n = state.clips.length;
  return `<article class="card">
    <div class="row"><span class="pill">فيديو</span><span class="pill">${n} مقطع محفوظ</span></div>
    <h3>إملاء من يوتيوب</h3>
    <p>حط لينك مقطع يوتيوب واكتب جمله (إنجليزي | عربي) مرة واحدة، وبعدها اتدرب عليها بالطريقة نفسها.</p>
    <div class="row end"><a class="btn sm" href="#/dictation">افتح الإملاء</a></div>
  </article>`;
}

function ytEmbed(url) {
  const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

function viewDictation() {
  app.innerHTML = `<section class="block wrap">
    <div class="block-head"><h2>إملاء يوتيوب</h2><p>المقطع بيتفتح من يوتيوب نفسه، والنص منك.</p></div>
    <div class="grid" style="grid-template-columns:minmax(0,1fr)">
      <article class="card">
        <label for="clip-url" style="font-weight:600">لينك المقطع</label>
        <input id="clip-url" type="url" dir="ltr" placeholder="https://www.youtube.com/watch?v=..." style="min-height:44px;border:1px solid var(--border-input);border-radius:var(--r-md);padding:0 var(--s3);font:inherit">
        <label for="clip-lines" style="font-weight:600">الجمل — سطر لكل جملة، وبعد كل جملة <code dir="ltr">|</code> الترجمة</label>
        <textarea id="clip-lines" rows="5" dir="ltr" placeholder="The train leaves at eight. | القطر بيقوم تمانية." style="border:1px solid var(--border-input);border-radius:var(--r-md);padding:var(--s3);font:inherit"></textarea>
        <div class="row"><button class="btn" id="clip-save" type="button">احفظ المقطع</button><span class="hint">بيتحفظ على الجهاز بس.</span></div>
      </article>
    </div>
    ${state.clips.length ? `<div class="block-head" style="margin-top:var(--s6)"><h2 style="font-size:var(--fs-lg)">المقاطع المحفوظة</h2></div>
    <div class="grid">${state.clips.map((c, i) => `<article class="card">
      <div class="row"><span class="pill">${c.sentences.length} جمل</span></div>
      <h3 style="font-size:var(--fs-base);word-break:break-all">${esc(c.title)}</h3>
      <div class="row end"><a class="btn sm" href="#/dictation/${i}">اتدرب</a>
        <button class="btn sm ghost" data-del="${i}" type="button">امسح</button></div>
    </article>`).join("")}</div>` : ""}
  </section>`;

  app.querySelector("#clip-save").addEventListener("click", () => {
    const url = app.querySelector("#clip-url").value.trim();
    const lines = app.querySelector("#clip-lines").value.split("\n").map(x => x.trim()).filter(Boolean);
    if (!url || !lines.length) { toast("محتاج لينك وجملة واحدة على الأقل."); return; }
    const sentences = lines.map(l => {
      const [en, ar] = l.split("|").map(x => (x || "").trim());
      return { en: en, ar: ar || "" };
    }).filter(x => x.en);
    if (!sentences.length) { toast("الجمل مش مقروءة."); return; }
    state.clips.push({ url: url, title: sentences[0].en.slice(0, 60), sentences: sentences });
    save(state);
    toast("اتحفظ.");
    viewDictation();
  });
  app.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", () => {
    state.clips.splice(Number(b.getAttribute("data-del")), 1);
    save(state); viewDictation();
  }));
}

function viewClip(i) {
  const c = state.clips[Number(i)];
  if (!c) { location.hash = "#/dictation"; return; }
  const src = ytEmbed(c.url);
  app.innerHTML = `<section class="block wrap">
    <p><a href="#/dictation">← الإملاء</a></p>
    <div class="block-head"><h2 style="font-size:var(--fs-lg)">${esc(c.title)}</h2></div>
    ${src ? `<div style="position:relative;padding-top:56.25%;border-radius:var(--r-lg);overflow:hidden;background:#000;margin-bottom:var(--s4)">
      <iframe src="${esc(src)}" title="YouTube" style="position:absolute;inset:0;width:100%;height:100%;border:0" allowfullscreen></iframe></div>`
      : `<p class="hint">اللينك ده مش واضح كفيديو يوتيوب، بس التدريب شغال عادي.</p>`}
    <div id="clip-drill"></div>
  </section>`;
  mountDrill(app.querySelector("#clip-drill"), c.sentences, { autoSpeak: false });
}

function viewLessons() {
  app.innerHTML = `<section class="block wrap">
    <div class="block-head"><h2>الدروس</h2><p>كل درس ٦ جمل. الدقة بتتسجل لوحدها.</p></div>
    <div class="grid">${LESSONS.map(lessonCard).join("")}</div>
  </section>`;
}

function viewLesson(id) {
  const l = LESSONS.find(x => x.id === id);
  if (!l) { location.hash = "#/lessons"; return; }
  if (!lessonOpen(l)) { app.innerHTML = lockedView(l.title); return; }
  app.innerHTML = `<section class="block wrap">
    <p><a href="#/lessons">← الدروس</a></p>
    <div class="block-head"><h2>${esc(l.title)}</h2><span class="pill">${esc(l.level)}</span></div>
    <p class="hint" style="margin-bottom:var(--s4)">${esc(l.blurb)}</p>
    <div id="lesson-drill"></div>
  </section>`;
  mountDrill(app.querySelector("#lesson-drill"), l.sentences, {
    autoSpeak: true,
    onDone: (avg) => {
      const prev = state.lessons[l.id];
      state.lessons[l.id] = { acc: Math.max(avg, prev ? prev.acc : 0), date: today() };
      touchStreak();
      save(state);
      toast(`خلصت الدرس بدقة ${avg}%`);
      location.hash = "#/progress";
    }
  });
}

function lockedView(title) {
  return `<section class="block wrap">
    <p><a href="#/lessons">← الدروس</a></p>
    <div class="card" style="max-width:520px">
      <span class="pill pro">مميز</span>
      <h3>${esc(title)}</h3>
      <p>الدرس ده مقفول في النسخة المجانية. في النموذج ده الفتح تجريبي وبيفتح كل حاجة على الجهاز بتاعك بس.</p>
      <div class="row end"><button class="btn" data-unlock="1">افتح النسخة الكاملة (تجريبي)</button></div>
    </div>
  </section>`;
}

function viewSeries() {
  const s = SERIES[0];
  app.innerHTML = `<section class="block wrap">
    <div class="block-head"><h2>${esc(s.title)}</h2><span class="pill">${esc(s.level)}</span></div>
    <p class="hint" style="margin-bottom:var(--s4)">${esc(s.blurb)}</p>
    <ol class="eps">${s.episodes.map(ep => {
      const done = state.tasks[`ep:${s.slug}:${ep.n}:3`];
      return `<li><a href="#/series/${s.slug}/${ep.n}">
        <span class="n">${ep.n}</span>
        <span><span class="t">${esc(ep.title)}</span><br><span class="s">${ep.sentences.length} جمل · ${ep.words.length} كلمات ${done ? "· ✅ خلصت" : ""}</span></span>
      </a></li>`;
    }).join("")}</ol>
  </section>`;
}

function viewEpisode(slug, n) {
  const s = SERIES.find(x => x.slug === slug);
  const ep = s && s.episodes.find(e => e.n === Number(n));
  if (!s || !ep) { location.hash = "#/series"; return; }
  if (!episodeOpen(s, ep)) { app.innerHTML = lockedView(ep.title); return; }
  const t = (k) => !!state.tasks[`ep:${s.slug}:${ep.n}:${k}`];
  app.innerHTML = `<section class="block wrap">
    <p><a href="#/series/${s.slug}">← ${esc(s.title)}</a></p>
    <div class="block-head"><h2>${ep.n}. ${esc(ep.title)}</h2><span class="pill">${esc(s.level)}</span></div>
    <div class="tasks">
      <div class="task ${t(1) ? "done" : ""}"><b>١. اسمع الحلقة</b><span>الجمل الثلاثة بالصوت، مرة ورا مرة.</span></div>
      <div class="task ${t(2) ? "done" : ""}"><b>٢. اكتب المشهد</b><span>اكتب الجمل اللي سمعتها حرف حرف.</span></div>
      <div class="task ${t(3) ? "done" : ""}"><b>٣. كلمات المشهد</b><span>ثلاث كلمات جديدة من الحلقة.</span></div>
    </div>

    <div class="drill" style="margin-bottom:var(--s4)">
      <div class="drill-head"><span class="pill">المهمة ١</span>
        <button class="btn sm secondary" id="play-all" type="button">🔊 اسمع الحلقة كلها</button>
      </div>
      <div class="reveal" id="ep-script" hidden>${ep.sentences.map(x => `<div dir="ltr" style="text-align:left;font-family:var(--font-mono);font-size:var(--fs-sm)">${esc(x.en)}</div>`).join("")}</div>
      <div class="drill-bar"><span class="hint">اسمع الأول من غير ما تبص على النص.</span>
        <button class="btn sm ghost" id="show-script" type="button">اظهر النص</button></div>
    </div>

    <div id="ep-drill"></div>

    <div class="block-head" style="margin-top:var(--s6)"><h2 style="font-size:var(--fs-lg)">كلمات المشهد</h2></div>
    <div class="words">${ep.words.map(w => `<div class="word">
      <span class="en">${esc(w.en)}</span><span class="ar">${esc(w.ar)}</span>
      <button class="icon-btn" type="button" data-say="${esc(w.en)}" aria-label="اسمع ${esc(w.en)}">🔊</button>
    </div>`).join("")}</div>
    <div class="row" style="margin-top:var(--s4)"><button class="btn secondary" id="word-done" type="button">خلصت الكلمات</button></div>
  </section>`;

  app.querySelector("#play-all").addEventListener("click", () => {
    ep.sentences.forEach((x, i) => setTimeout(() => speak(x.en), i * 3200));
    state.tasks[`ep:${s.slug}:${ep.n}:1`] = true; save(state);
  });
  app.querySelector("#show-script").addEventListener("click", (e) => {
    const el = app.querySelector("#ep-script");
    el.hidden = !el.hidden;
    e.target.textContent = el.hidden ? "اظهر النص" : "اخفي النص";
  });
  app.querySelectorAll("[data-say]").forEach(b => b.addEventListener("click", () => speak(b.getAttribute("data-say"))));
  app.querySelector("#word-done").addEventListener("click", () => {
    state.tasks[`ep:${s.slug}:${ep.n}:3`] = true;
    touchStreak(); save(state);
    toast("اتسجلت. الحلقة خلصت.");
    viewEpisode(slug, n);
  });
  mountDrill(app.querySelector("#ep-drill"), ep.sentences, {
    autoSpeak: true,
    onDone: () => {
      state.tasks[`ep:${s.slug}:${ep.n}:2`] = true;
      touchStreak(); save(state);
      toast("المهمة ٢ خلصت.");
      viewEpisode(slug, n);
    }
  });
}

function viewProgress() {
  const p = lessonProgress();
  const s = SERIES[0];
  const sp = seriesProgress(s);
  const accs = Object.values(state.lessons).map(r => r.acc);
  const avg = accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : 0;
  app.innerHTML = `<section class="block wrap">
    <div class="block-head"><h2>تقدمي</h2></div>
    <div class="stats">
      <div class="stat"><b>${state.streak}</b><span>يوم ورا يوم</span></div>
      <div class="stat"><b>${p.done}/${p.total}</b><span>دروس خلصت</span></div>
      <div class="stat"><b>${avg}%</b><span>متوسط الدقة</span></div>
      <div class="stat"><b>${sp.done}/${sp.total}</b><span>حلقات التتابع</span></div>
      <div class="stat"><b>${(state.typing.best["30"] || 0)}</b><span>أفضل WPM (٣٠ ثانية)</span></div>
      <div class="stat"><b>${state.listen.total ? Math.round((state.listen.correct / state.listen.total) * 100) : 0}%</b><span>دقة الاستماع</span></div>
      <div class="stat"><b>${(state.words || []).length}</b><span>كلمة في بنكك</span></div>
    </div>
    <div class="block-head" style="margin-top:var(--s6)"><h2 style="font-size:var(--fs-lg)">دقة كل درس</h2></div>
    <div class="grid">${LESSONS.map(l => {
      const rec = state.lessons[l.id];
      return `<article class="card"><div class="row"><span class="pill">${esc(l.level)}</span></div>
        <h3>${esc(l.title)}</h3>
        <div class="progress-line"><div class="meter"><i style="width:${rec ? rec.acc : 0}%"></i></div><span>${rec ? rec.acc + "%" : "لسه"}</span></div>
      </article>`;
    }).join("")}</div>
    <p style="margin-top:var(--s5)"><button class="btn ghost sm" id="reset" type="button">امسح تقدمي على الجهاز ده</button></p>
  </section>`;
  app.querySelector("#reset").addEventListener("click", () => {
    state = { lessons: {}, tasks: {}, unlock: state.unlock, lastDay: null, streak: 0, clips: state.clips };
    save(state);
    toast("اتمسح.");
    viewProgress();
  });
}

/* ---------------- router ---------------- */
function render() {
  if (drill) drill = null;
  const h = location.hash.replace(/^#/, "") || "/";
  const parts = h.split("/").filter(Boolean);
  document.querySelectorAll(".nav a").forEach(a => {
    const target = a.getAttribute("href").replace(/^#/, "");
    const active = (target === "/" && parts.length === 0) || (target !== "/" && h.startsWith(target));
    if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (parts.length === 0) viewHome();
  else if (parts[0] === "lessons") viewLessons();
  else if (parts[0] === "lesson") viewLesson(parts[1]);
  else if (parts[0] === "series") parts[1] ? viewEpisode(parts[1], parts[2]) : viewSeries();
  else if (parts[0] === "progress") viewProgress();
  else if (parts[0] === "dictation") parts[1] !== undefined ? viewClip(parts[1]) : viewDictation();
  else if (parts[0] === "typing" && typeof viewTyping === "function") viewTyping();
  else if (parts[0] === "listen" && typeof viewListen === "function") viewListen();
  else if (parts[0] === "words" && typeof viewWords === "function") viewWords();
  else if (parts[0] === "account" && typeof viewAccount === "function") viewAccount();
  else if (parts[0] === "study" && typeof viewStudy === "function") viewStudy();
  else viewHome();
  window.scrollTo(0, 0);
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-unlock]");
  if (b) {
    state.unlock = true;
    save(state);
    toast("اتفتح تجريبيًا على الجهاز ده.");
    render();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName)) {
    const l = document.querySelector("#d-letters");
    if (l) { e.preventDefault(); l.focus(); }
  }
});

window.addEventListener("hashchange", render);

function boot() {
  applyTheme();
  document.getElementById("unlock-btn").addEventListener("click", () => {
    state.unlock = !state.unlock;
    save(state);
    toast(state.unlock ? "النسخة الكاملة اتفتحت (تجريبي)" : "رجعنا للمجاني");
    render();
  });
  const t = document.getElementById("theme-btn");
  if (t) t.addEventListener("click", toggleTheme);
  if (typeof paintAccountChip === "function") paintAccountChip();
  render();
}
