/* Gumla — feature pages: typing speed, listening lab, word bank.
   Loaded after app.js; uses the shared App surface (state, save, esc, toast, speak, mountDrill). */

/* =========================================================
   Typing speed test
   ========================================================= */
function typingPool() {
  const fromLessons = LESSONS.flatMap(l => l.sentences.map(s => s.en));
  const fromSeries = SERIES.flatMap(s => s.episodes.flatMap(e => e.sentences.map(x => x.en)));
  return fromLessons.concat(fromSeries, EXTRA_SENTENCES.map(s => s.en));
}
function typingText(minLen) {
  const pool = typingPool();
  let out = "";
  while (out.length < minLen) {
    const s = pool[Math.floor(Math.random() * pool.length)];
    out += (out ? " " : "") + s;
  }
  return out;
}

function viewTyping() {
  const best = App.state.typing.best || {};
  app.innerHTML = `
  <section class="block wrap area-typing">
    <div class="block-head"><h2>سرعة الكتابة</h2><span class="pill area">تايبينج</span></div>
    <p class="hint" style="margin-bottom:var(--s4)">اكتب الجمل زي ما هي. المؤشر بيتحرك لوحده، والحرف الغلط بيتعلّم أحمر وبيتحسب في الدقة.</p>
    <div class="tabs" role="tablist" id="dur-tabs">
      ${[15, 30, 60].map(d => `<button role="tab" data-dur="${d}" aria-selected="${d === 30}">${d} ثانية</button>`).join("")}
    </div>
    <div class="live">
      <div class="hot"><b id="t-wpm">0</b><span>كلمة/دقيقة</span></div>
      <div><b id="t-acc">100%</b><span>دقة</span></div>
      <div><b id="t-time">30</b><span>ثانية فاضلة</span></div>
      <div><b id="t-best">${best["30"] || 0}</b><span>أفضل ٣٠ ثانية</span></div>
    </div>
    <div class="type-stage">
      <div class="type-text" id="type-text" dir="ltr" tabindex="0" aria-label="اكتب النص هنا"></div>
      <div class="result" id="type-result" hidden></div>
    </div>
  </section>`;

  let seconds = 30;
  let stop = null;
  const tabs = app.querySelector("#dur-tabs");
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dur]");
    if (!b) return;
    seconds = Number(b.getAttribute("data-dur"));
    tabs.querySelectorAll("button").forEach(x => x.setAttribute("aria-selected", String(x === b)));
    if (stop) stop();
    stop = mountTyping(seconds);
  });
  stop = mountTyping(seconds);
}

function mountTyping(seconds) {
  const host = app.querySelector("#type-text");
  const resEl = app.querySelector("#type-result");
  const wpmEl = app.querySelector("#t-wpm");
  const accEl = app.querySelector("#t-acc");
  const timeEl = app.querySelector("#t-time");
  const bestEl = app.querySelector("#t-best");
  resEl.hidden = true;
  resEl.innerHTML = "";

  const text = typingText(240);
  let i = 0, errors = 0, startedAt = null, ended = false, timer = null;
  const spans = [];

  host.innerHTML = "";
  [...text].forEach((ch, idx) => {
    const sp = document.createElement("span");
    sp.className = "tw pending";
    sp.textContent = ch;
    if (idx === 0) sp.className = "tw now";
    host.appendChild(sp);
    spans.push(sp);
  });

  function stats() {
    const mins = startedAt ? (Date.now() - startedAt) / 60000 : 0;
    const correct = Math.max(0, i - errors);
    const wpm = mins > 0.02 ? Math.round((correct / 5) / mins) : 0;
    const acc = i > 0 ? Math.max(0, Math.round((correct / i) * 100)) : 100;
    return { wpm, acc };
  }
  function paint() {
    const { wpm, acc } = stats();
    wpmEl.textContent = wpm;
    accEl.textContent = acc + "%";
    if (startedAt) {
      const left = Math.max(0, seconds - Math.floor((Date.now() - startedAt) / 1000));
      timeEl.textContent = left;
      if (left <= 0) finish();
    }
  }
  function finish() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    document.removeEventListener("keydown", onKey, true);
    const { wpm, acc } = stats();
    const st = App.state;
    st.typing.best = st.typing.best || {};
    const prev = st.typing.best[String(seconds)] || 0;
    if (wpm > prev) st.typing.best[String(seconds)] = wpm;
    st.typing.runs = (st.typing.runs || []).concat([{ wpm, acc, seconds, ts: Date.now() }]).slice(-30);
    App.touchStreak();
    App.save(st);
    bestEl.textContent = st.typing.best[String(seconds)] || 0;
    resEl.hidden = false;
    resEl.innerHTML = `
      <div class="big">${wpm} <span style="font-size:var(--fs-base);color:var(--text-muted)">WPM</span></div>
      <div>دقة ${acc}% · ${errors} غلطة · ${seconds} ثانية</div>
      <div><button class="btn sm" id="t-again" type="button">جرّب تاني</button></div>`;
    resEl.querySelector("#t-again").addEventListener("click", () => {
      document.removeEventListener("keydown", onKey, true);
      mountTyping(seconds);
    });
    resEl.querySelector("#t-again").focus();
  }

  function onKey(e) {
    if (ended) return;
    const ae = document.activeElement;
    const tag = ae ? ae.tagName : "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (tag === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
    if (e.key === "Escape") { finish(); return; }
    if (e.key === "Backspace" || e.key === "Tab") { e.preventDefault(); return; }
    if (e.key.length !== 1) return;
    e.preventDefault();
    if (!startedAt) {
      startedAt = Date.now();
      timer = setInterval(paint, 200);
    }
    if (i >= text.length) { finish(); return; }
    const want = text[i];
    const ok = e.key.toLowerCase() === want.toLowerCase();
    spans[i].className = "tw " + (ok ? "done" : "wrong");
    if (!ok) errors += 1;
    i += 1;
    if (spans[i]) spans[i].className = "tw now";
    paint();
    if (i >= text.length) finish();
  }

  document.addEventListener("keydown", onKey, true);
  host.focus();
  paint();

  return function stopTyping() {
    ended = true;
    clearInterval(timer);
    document.removeEventListener("keydown", onKey, true);
  };
}

/* =========================================================
   Listening lab
   ========================================================= */
function listenPool() {
  return LESSONS.flatMap(l => l.sentences.map(s => ({ en: s.en, ar: s.ar, from: l.title })))
    .concat(SERIES.flatMap(s => s.episodes.flatMap(e => e.sentences.map(x => ({ en: x.en, ar: x.ar, from: s.title + " · " + e.title })))));
}
function pickRandom(arr, n) {
  const copy = arr.slice();
  const out = [];
  while (copy.length && out.length < n) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return out;
}

function viewListen() {
  const l = App.state.listen || { correct: 0, total: 0 };
  const acc = l.total ? Math.round((l.correct / l.total) * 100) : 0;
  app.innerHTML = `
  <section class="block wrap area-listen">
    <div class="block-head"><h2>معمل الاستماع</h2><span class="pill area">استماع</span></div>
    <div class="live">
      <div class="hot"><b id="l-score">${acc}%</b><span>دقتك في الاستماع</span></div>
      <div><b id="l-count">${l.correct}/${l.total}</b><span>صح من الإجمالي</span></div>
      <div>
        <select class="select" id="l-speed" aria-label="سرعة الصوت">
          <option value="0.65">بطيء جدًا</option>
          <option value="0.85">بطيء</option>
          <option value="1" selected>عادي</option>
          <option value="1.15">سريع</option>
        </select>
      </div>
    </div>
    <div class="tabs" role="tablist" id="l-tabs">
      <button role="tab" data-mode="type" aria-selected="true">اكتب اللي سمعته</button>
      <button role="tab" data-mode="choose" aria-selected="false">اختار الجملة الصح</button>
    </div>
    <div class="listen-stage" id="listen-stage"></div>
  </section>`;

  const stage = app.querySelector("#listen-stage");
  const speedEl = app.querySelector("#l-speed");
  const rate = () => Number(speedEl.value);
  const pool = listenPool();

  function score(sentence, ok) {
    const st = App.state;
    st.listen.total += 1;
    if (ok) st.listen.correct += 1;
    App.touchStreak();
    App.save(st);
    const a = Math.round((st.listen.correct / st.listen.total) * 100);
    app.querySelector("#l-score").textContent = a + "%";
    app.querySelector("#l-count").textContent = st.listen.correct + "/" + st.listen.total;
  }

  function dictation() {
    const s = pickRandom(pool, 1)[0];
    stage.innerHTML = `
      <div class="row" style="justify-content:center"><button class="big-play" id="l-play" type="button" aria-label="اسمع">🔊</button></div>
      <p class="hint" style="text-align:center">اسمع الجملة، وبعدين اكتبها في المساحة تحت. الحروف مخفية.</p>
      <div id="l-drill"></div>`;
    stage.querySelector("#l-play").addEventListener("click", () => App.speak(s.en, rate()));
    App.speak(s.en, rate());
    App.mountDrill(stage.querySelector("#l-drill"), [{ en: s.en, ar: s.ar }], {
      autoSpeak: false,
      listen: true,
      hideNext: true,
      onComplete: () => {
        score(s.en, true);
        stage.insertAdjacentHTML("beforeend",
          `<div class="row" style="margin-top:var(--s4);justify-content:center"><button class="btn" id="l-next" type="button">جملة تانية</button></div>`);
        stage.querySelector("#l-next").addEventListener("click", dictation);
      },
      onDone: () => {
        stage.querySelector("#l-next") && stage.querySelector("#l-next").click();
      }
    });
  }

  function choose() {
    const right = pickRandom(pool, 1)[0];
    const others = pickRandom(pool.filter(x => x.en !== right.en), 2);
    const options = pickRandom([right].concat(others), 3);
    stage.innerHTML = `
      <div class="row" style="justify-content:center"><button class="big-play" id="l-play" type="button" aria-label="اسمع">🔊</button></div>
      <p class="hint" style="text-align:center">اسمع الجملة، وبعدين اختار اللي سمعته بالظبط.</p>
      <div class="options" id="l-opts">
        ${options.map((o, k) => `<button class="opt" type="button" data-k="${k}">${App.esc(o.en)}</button>`).join("")}
      </div>
      <div class="row" style="margin-top:var(--s4)"><button class="btn sm ghost" id="l-next" type="button">جملة تانية</button></div>`;
    stage.querySelector("#l-play").addEventListener("click", () => App.speak(right.en, rate()));
    App.speak(right.en, rate());
    stage.querySelectorAll(".opt").forEach(b => b.addEventListener("click", () => {
      const picked = options[Number(b.getAttribute("data-k"))];
      const ok = picked.en === right.en;
      b.classList.add(ok ? "correct" : "wrong");
      if (!ok) stage.querySelectorAll(".opt").forEach(x => { if (x.textContent === right.en) x.classList.add("correct"); });
      stage.querySelectorAll(".opt").forEach(x => x.disabled = true);
      score(right.en, ok);
      stage.insertAdjacentHTML("beforeend", `<p class="hint" style="margin-top:var(--s3)">${App.esc(right.ar)}</p>`);
    }));
    stage.querySelector("#l-next").addEventListener("click", choose);
  }

  const tabs = app.querySelector("#l-tabs");
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]");
    if (!b) return;
    tabs.querySelectorAll("button").forEach(x => x.setAttribute("aria-selected", String(x === b)));
    b.getAttribute("data-mode") === "type" ? dictation() : choose();
  });
  dictation();
}

/* =========================================================
   Word bank + imports + Google Sheet sync
   ========================================================= */
function norm(s) { return String(s || "").trim().toLowerCase(); }
function wordKey(w) { return norm(w.en); }

function addWords(items, silent) {
  const st = App.state;
  const have = new Set(st.words.map(wordKey));
  const fresh = [];
  items.forEach(w => {
    const en = String(w.en || "").trim();
    if (!en || have.has(norm(en))) return;
    have.add(norm(en));
    fresh.push({ en, ar: String(w.ar || "").trim(), src: String(w.src || "يدوي").trim(), ts: Date.now(), known: false });
  });
  st.words = fresh.concat(st.words);
  App.save(st);
  if (!silent) App.toast(fresh.length ? `اتضاف ${fresh.length} كلمة` : "مفيش كلمات جديدة");
  if (fresh.length && st.sheetUrl) pushToSheet(fresh.map(w => [w.en, w.ar, w.src, new Date(w.ts).toISOString()]), "words");
  return fresh.length;
}

async function pushPayload(payload) {
  const url = App.state.sheetUrl;
  if (!url) return false;
  try {
    await fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return true;
  } catch (e) {
    return false;
  }
}
function pushToSheet(rows, type) {
  return pushPayload({ type: type || "words", account: accountPayload(), rows: rows });
}

function parseLines(text) {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const parts = l.split("|").map(x => x.trim());
    return { en: parts[0], ar: parts[1] || "", src: parts[2] || "استيراد" };
  }).filter(w => w.en);
}

async function refreshFromGitHub(big) {
  const url = big ? SOURCES.wordsBig : SOURCES.words;
  App.toast("بجيب الكلمات…");
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    const all = text.split(/\r?\n/).map(w => w.trim()).filter(w => /^[a-zA-Z][a-zA-Z'-]{2,}$/.test(w));
    const have = new Set(App.state.words.map(wordKey));
    const fresh = [];
    let guard = 0;
    while (fresh.length < 20 && guard < 5000) {
      guard += 1;
      const w = all[Math.floor(Math.random() * all.length)];
      if (!w || have.has(norm(w))) continue;
      have.add(norm(w));
      fresh.push({ en: w, ar: "", src: big ? SOURCES.wordsBigLabel : SOURCES.wordsLabel });
    }
    addWords(fresh, true);
    App.toast(`اتضاف ${fresh.length} كلمة من جيت هاب — كمّل ترجمتهم`);
    viewWords();
  } catch (e) {
    App.toast("معرفتش أجيب القائمة: " + e.message);
  }
}

async function importFromUrl(url) {
  App.toast("بقرأ اللينك…");
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    const items = parseLines(text.slice(0, 200000)).map(w => Object.assign(w, { src: "لينك" }));
    const n = addWords(items, true);
    App.toast(n ? `اتضاف ${n} كلمة من اللينك` : "مفيش كلمات جديدة في اللينك");
    viewWords();
  } catch (e) {
    App.toast("اللينك مش مقروء (لازم يسمح بالقراءة من المتصفح): " + e.message);
  }
}

async function youtubeTitle(url) {
  const res = await fetch("https://noembed.com/embed?url=" + encodeURIComponent(url));
  const j = await res.json();
  return j && j.title ? j.title : "";
}

function exportCsv() {
  const rows = [["word", "arabic", "source", "known"]].concat(
    App.state.words.map(w => [w.en, w.ar, w.src, w.known ? "yes" : "no"])
  );
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gumla-words.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

function viewWords() {
  const st = App.state;
  const words = st.words || [];
  const connected = !!st.sheetUrl;
  app.innerHTML = `
  <section class="block wrap area-words">
    <div class="block-head"><h2>بنك الكلمات</h2><span class="pill area">${words.length} كلمة</span></div>

    <div class="toolbar">
      <input class="input" id="w-search" type="search" placeholder="دوّر على كلمة" style="flex:1 1 200px">
      <select class="select" id="w-filter">
        <option value="all">الكل</option>
        <option value="new">لسه مش عارفها</option>
        <option value="known">عارفها</option>
        <option value="notrans">من غير ترجمة</option>
      </select>
      <button class="btn sm" id="w-fresh" type="button">كلمات جديدة من الإنترنت</button>
      <a class="btn sm ghost" href="#/study">قائمة دراسة</a>
      <button class="btn sm secondary" id="w-export" type="button">صدّر CSV</button>
      <button class="btn sm ${connected ? "" : "secondary"}" id="w-sync" type="button">${connected ? "زامن مع الشيت" : "شيت جوجل"}</button>
    </div>

    <div class="word-list" id="w-list"></div>

    <div class="grid two" style="margin-top:var(--s6)">
      <article class="card tight">
        <h4>ضيف كلمة</h4>
        <div class="toolbar" style="margin:0">
          <input class="input" id="w-en" placeholder="word" dir="ltr" style="flex:1 1 120px">
          <input class="input" id="w-ar" placeholder="الترجمة" style="flex:1 1 120px">
        </div>
        <div class="row" style="margin-top:var(--s2)"><button class="btn sm" id="w-add" type="button">ضيف</button></div>
      </article>

      <article class="card tight">
        <h4>من جيت هاب</h4>
        <p class="hint">قوائم كلمات إنجليزية عامة على جيت هاب، بيضيف منها ٢٠ كلمة كل مرة. زرار «كلمات جديدة من الإنترنت» بيجيب كلمات مختلفة كل مرة ومعاها الترجمة.</p>
        <div class="row" style="margin-top:var(--s2)">
          <button class="btn sm secondary" id="w-gh" type="button">${SOURCES.wordsLabel}</button>
          <button class="btn sm ghost" id="w-gh-big" type="button">${SOURCES.wordsBigLabel}</button>
        </div>
      </article>

      <article class="card tight">
        <h4>من لينك</h4>
        <p class="hint">أي لينك نصي بيسمح بالقراءة، أو لينك يوتيوب (هياخد اسم الفيديو كمصدر وتكتب الكلمات بعده).</p>
        <div class="toolbar" style="margin:0">
          <input class="input" id="w-url" placeholder="https://…" dir="ltr" style="flex:1 1 200px">
          <button class="btn sm secondary" id="w-url-go" type="button">استورد</button>
          <button class="btn sm ghost" id="w-yt" type="button">يوتيوب</button>
        </div>
      </article>

      <article class="card tight">
        <h4>لزق كلمات</h4>
        <p class="hint">سطر لكل كلمة: <code dir="ltr">word | الترجمة</code></p>
        <textarea class="textarea" id="w-paste" rows="4" placeholder="neighbour | جار"></textarea>
        <div class="row" style="margin-top:var(--s2)"><button class="btn sm" id="w-paste-go" type="button">ضيفهم</button></div>
      </article>
    </div>

    <div class="card tight" style="margin-top:var(--s4)">
      <h4>شيت جوجل</h4>
      <p class="hint">كل كلمة أو جملة تتضاف بتتبعت للشيت لو اللينك متسجل هنا. اللينك هو Web App URL من Apps Script (الكود في <code>apps-script/Code.gs</code> في الريبو).</p>
      <div class="toolbar" style="margin:var(--s2) 0 0">
        <input class="input" id="w-sheet" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec" value="${App.esc(st.sheetUrl)}" style="flex:1 1 260px">
        <button class="btn sm secondary" id="w-sheet-save" type="button">احفظ اللينك</button>
        <button class="btn sm ghost" id="w-sheet-test" type="button">اختبر</button>
      </div>
    </div>
  </section>`;

  let filter = "all", q = "";
  const list = app.querySelector("#w-list");

  function paintList() {
    const items = (App.state.words || []).filter(w => {
      if (filter === "known" && !w.known) return false;
      if (filter === "new" && w.known) return false;
      if (filter === "notrans" && String(w.ar || "").trim()) return false;
      if (q && !(norm(w.en).includes(q) || String(w.ar).includes(q))) return false;
      return true;
    });
    if (!items.length) {
      list.innerHTML = `<div class="empty">مفيش كلمات هنا. ضيف من فوق أو استورد من لينك.</div>`;
      return;
    }
    list.innerHTML = items.slice(0, 300).map((w) => {
      const idx = App.state.words.indexOf(w);
      return `<div class="wrow ${w.known ? "known" : ""}">
        <span class="en">${App.esc(w.en)}</span>
        <span class="ar" contenteditable="true" data-edit="${idx}" title="اضغط لتكتب الترجمة">${App.esc(w.ar || "اكتب الترجمة")}</span>
        <span class="src">${App.esc(w.src || "")}</span>
        <button class="icon-btn" type="button" data-say="${App.esc(w.en)}" aria-label="اسمع ${App.esc(w.en)}">🔊</button>
        <button class="btn sm ghost" type="button" data-known="${idx}">${w.known ? "أعرفها" : "أعرفها؟"}</button>
        <button class="icon-btn" type="button" data-del="${idx}" aria-label="امسح ${App.esc(w.en)}">✕</button>
      </div>`;
    }).join("");
    list.querySelectorAll("[data-edit]").forEach(el => {
      el.addEventListener("focus", () => { if (el.textContent === "اكتب الترجمة") el.textContent = ""; });
      el.addEventListener("blur", () => {
        const i = Number(el.getAttribute("data-edit"));
        const v = el.textContent.trim();
        if (App.state.words[i] && App.state.words[i].ar !== v) {
          App.state.words[i].ar = v;
          App.save(App.state);
          if (v && App.state.sheetUrl) pushToSheet([[App.state.words[i].en, v, App.state.words[i].src, new Date().toISOString()]], "words");
        }
        if (!v) el.textContent = "اكتب الترجمة";
      });
    });
    list.querySelectorAll("[data-say]").forEach(b => b.addEventListener("click", () => App.speak(b.getAttribute("data-say"))));
    list.querySelectorAll("[data-known]").forEach(b => b.addEventListener("click", () => {
      const i = Number(b.getAttribute("data-known"));
      App.state.words[i].known = !App.state.words[i].known;
      App.save(App.state); paintList();
    }));
    list.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", () => {
      const i = Number(b.getAttribute("data-del"));
      const gone = App.state.words.splice(i, 1)[0];
      App.save(App.state);
      App.toast(`اتمسحت ${gone.en}`);
      paintList();
      app.querySelector(".block-head .pill").textContent = App.state.words.length + " كلمة";
    }));
  }
  paintList();

  app.querySelector("#w-search").addEventListener("input", (e) => { q = norm(e.target.value); paintList(); });
  app.querySelector("#w-filter").addEventListener("change", (e) => { filter = e.target.value; paintList(); });
  app.querySelector("#w-export").addEventListener("click", exportCsv);
  app.querySelector("#w-fresh").addEventListener("click", () => freshWords(10));

  app.querySelector("#w-add").addEventListener("click", () => {
    const en = app.querySelector("#w-en").value;
    const ar = app.querySelector("#w-ar").value;
    if (!en.trim()) { App.toast("اكتب الكلمة الأول"); return; }
    addWords([{ en, ar, src: "يدوي" }]);
    app.querySelector("#w-en").value = "";
    app.querySelector("#w-ar").value = "";
    paintList();
  });
  app.querySelector("#w-paste-go").addEventListener("click", () => {
    const items = parseLines(app.querySelector("#w-paste").value);
    if (!items.length) { App.toast("مفيش سطور"); return; }
    addWords(items);
    app.querySelector("#w-paste").value = "";
    paintList();
  });
  app.querySelector("#w-gh").addEventListener("click", () => refreshFromGitHub(false));
  app.querySelector("#w-gh-big").addEventListener("click", () => refreshFromGitHub(true));

  app.querySelector("#w-url-go").addEventListener("click", () => {
    const u = app.querySelector("#w-url").value.trim();
    if (!u) { App.toast("حط لينك"); return; }
    importFromUrl(u);
  });
  app.querySelector("#w-yt").addEventListener("click", async () => {
    const u = app.querySelector("#w-url").value.trim();
    if (!u) { App.toast("حط لينك يوتيوب"); return; }
    App.toast("بجيب اسم الفيديو…");
    try {
      const title = await youtubeTitle(u);
      if (!title) { App.toast("معرفتش أقرا الفيديو، اكتب الكلمات يدوي."); return; }
      const box = app.querySelector("#w-paste");
      box.value = "";
      box.placeholder = "word | الترجمة";
      App.toast("المصدر: " + title + " — الزق الكلمات تحت");
      box.dataset.src = title;
      box.focus();
    } catch (e) {
      App.toast("معرفتش أقرا الفيديو: " + e.message);
    }
  });

  app.querySelector("#w-sheet-save").addEventListener("click", () => {
    App.state.sheetUrl = app.querySelector("#w-sheet").value.trim();
    App.save(App.state);
    App.toast(App.state.sheetUrl ? "اتحفظ لينك الشيت" : "اتمسح لينك الشيت");
    viewWords();
  });
  app.querySelector("#w-sheet-test").addEventListener("click", async () => {
    if (!App.state.sheetUrl) { App.toast("حط لينك الشيت الأول"); return; }
    const ok = await pushToSheet([["ping", "اختبار", "test", new Date().toISOString()]], "words");
    App.toast(ok ? "اتبعت للشيت (لو الـApps Script متنشر صح هتلاقي صف اختبار)" : "اللينك مش شغال");
  });
  app.querySelector("#w-sync").addEventListener("click", async () => {
    if (!App.state.sheetUrl) { app.querySelector("#w-sheet").focus(); App.toast("حط لينك الشيت تحت الأول"); return; }
    const rows = App.state.words.map(w => [w.en, w.ar, w.src, new Date(w.ts).toISOString()]);
    App.toast("بزامن " + rows.length + " كلمة…");
    const ok = await pushToSheet(rows);
    App.toast(ok ? "اتبعتوا للشيت" : "فشل الإرسال");
  });
}

/* =========================================================
   Account (name + number) and progress sync
   ========================================================= */
function paintAccountChip() {
  const chip = document.getElementById("account-chip");
  if (!chip) return;
  const a = App.state.account;
  chip.textContent = a && a.name ? a.name : "أكونت";
  chip.setAttribute("aria-label", a && a.name ? "الأكونت: " + a.name : "اعمل أكونت");
}

function accountPayload() {
  const a = App.state.account;
  if (!a || !a.name) return { name: "", number: "" };
  /* the sheet keeps the number as a plain number, so send the same shape it stores */
  const digits = String(a.number || "").replace(/\D/g, "").replace(/^0+/, "");
  return { name: a.name, number: digits };
}

let syncTimer = null;
function syncProgress() {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const st = App.state;
    if (!st.sheetUrl) return;
    pushPayload({
      type: "progress",
      account: accountPayload(),
      counts: { words: (st.words || []).filter(w => w.known).length, sentences: st.stats.sentences || 0 }
    });
  }, 2500);
}

function syncAccount() {
  const st = App.state;
  if (!st.sheetUrl || !st.account) return;
  pushPayload({ type: "account", account: accountPayload() });
}

function viewAccount() {
  const a = App.state.account;
  const known = (App.state.words || []).filter(w => w.known).length;
  app.innerHTML = `
  <section class="block wrap">
    <div class="block-head"><h2>الأكونت</h2><span class="pill">اسم + رقم</span></div>
    <p class="hint" style="margin-bottom:var(--s4)">الأكونت بسيط: اسم ورقم. بيتسجل على الجهاز، وبيتبعت للشيت مع تقدمك لو لينك الشيت متسجل في صفحة الكلمات.</p>
    <div class="grid two">
      <article class="card">
        <h4>${a && a.name ? "أكونتك الحالي" : "اعمل أكونت"}</h4>
        <div class="toolbar" style="margin:0">
          <input class="input" id="ac-name" placeholder="الاسم" value="${App.esc(a ? a.name : "")}" style="flex:1 1 140px">
          <input class="input" id="ac-num" placeholder="الرقم" inputmode="tel" dir="ltr" value="${App.esc(a ? a.number : "")}" style="flex:1 1 140px">
        </div>
        <div class="row" style="margin-top:var(--s3)">
          <button class="btn sm" id="ac-save" type="button">${a && a.name ? "حدّث" : "أنشئ الأكونت"}</button>
          ${a && a.name ? '<button class="btn sm ghost" id="ac-out" type="button">اطلع من الأكونت</button>' : ""}
        </div>
      </article>
      <article class="card">
        <h4>تقدّمك</h4>
        <p>${known} كلمة عارفها · ${App.state.stats.sentences || 0} جملة كتبتها</p>
        <p class="hint">الأرقام دي هي اللي بتتكتب في أعمدة «كلمات خلصت» و«جمل ذاكرها» في الشيت.</p>
        <div class="row" style="margin-top:var(--s2)"><button class="btn sm secondary" id="ac-sync" type="button">زامن دلوقتي</button></div>
      </article>
    </div>
  </section>`;

  app.querySelector("#ac-save").addEventListener("click", () => {
    const name = app.querySelector("#ac-name").value.trim();
    const number = app.querySelector("#ac-num").value.trim();
    if (!name) { App.toast("اكتب الاسم"); return; }
    if (!/^[0-9+\s-]{4,}$/.test(number)) { App.toast("الرقم مش مظبوط"); return; }
    App.state.account = { name, number, created: (App.state.account && App.state.account.created) || Date.now() };
    App.save(App.state);
    syncAccount();
    syncProgress();
    paintAccountChip();
    App.toast("الأكونت اتسجل: " + name);
    viewAccount();
  });
  const out = app.querySelector("#ac-out");
  if (out) out.addEventListener("click", () => {
    App.state.account = null;
    App.save(App.state);
    paintAccountChip();
    App.toast("طلعنا من الأكونت");
    viewAccount();
  });
  app.querySelector("#ac-sync").addEventListener("click", async () => {
    if (!App.state.sheetUrl) { App.toast("لينك الشيت مش متسجل — روح صفحة الكلمات"); return; }
    syncAccount();
    const ok = await pushPayload({
      type: "progress", account: accountPayload(),
      counts: { words: (App.state.words || []).filter(w => w.known).length, sentences: App.state.stats.sentences || 0 }
    });
    App.toast(ok ? "اتبعت للشيت" : "اللينك مش شغال");
  });
}

/* =========================================================
   Fresh words from the internet
   ========================================================= */
async function translateWord(word) {
  try {
    const res = await fetch(LIVE_SOURCES.translate + encodeURIComponent(word) + "&langpair=en|ar");
    const j = await res.json();
    const t = j && j.responseData && j.responseData.translatedText;
    if (!t) return "";
    const first = String(t).split(/[,;]/)[0].trim();
    return first.length > 40 ? "" : first;
  } catch (e) {
    return "";
  }
}

async function freshWords(n) {
  const wanted = n || 10;
  const have = new Set(App.state.words.map(wordKey));
  const pool = [];
  const push = (w, freq) => {
    const clean = String(w || "").trim().toLowerCase();
    if (!/^[a-z][a-z'-]{2,13}$/.test(clean)) return;
    if (freq !== undefined && freq < 1.2) return;          // keep words people actually use
    if (have.has(clean) || pool.indexOf(clean) >= 0) return;
    pool.push(clean);
  };
  const seeds = (LIVE_SOURCES.seeds || ["everyday"]).slice().sort(() => Math.random() - 0.5).slice(0, 3);
  for (const seed of seeds) {
    try {
      const res = await fetch(LIVE_SOURCES.datamuse + encodeURIComponent(seed));
      const arr = await res.json();
      if (Array.isArray(arr)) {
        arr.forEach(x => {
          const tag = (x.tags || []).find(t => String(t).indexOf("f:") === 0);
          const freq = tag ? parseFloat(String(tag).slice(2)) : undefined;
          push(x.word, freq);
        });
      }
    } catch (e) {}
  }
  if (pool.length < wanted) {
    try {
      const res = await fetch(LIVE_SOURCES.randomWords);
      const arr = await res.json();
      if (Array.isArray(arr)) arr.forEach(w => push(w));
    } catch (e) {}
  }
  const picked = pool.slice(0, wanted);
  if (!picked.length) { App.toast("مفيش كلمات جديدة جت، جرّب تاني"); return; }
  App.toast("بجيب الترجمات…");
  const rows = [];
  for (const w of picked) {
    const ar = await translateWord(w);
    rows.push({ en: w, ar: ar, src: "الإنترنت" });
  }
  const st = App.state;
  const known = new Set(st.words.map(wordKey));
  const fresh = rows.filter(w => !known.has(norm(w.en)))
    .map(w => ({ en: w.en, ar: w.ar, src: w.src, ts: Date.now(), known: false }));
  st.words = fresh.concat(st.words);
  App.save(st);
  if (st.sheetUrl) pushPayload({ type: "words", account: accountPayload(), rows: fresh.map(w => [w.en, w.ar, w.src, new Date(w.ts).toISOString()]) });
  App.toast(`اتضاف ${fresh.length} كلمة جديدة بالترجمة`);
  viewWords();
}

/* =========================================================
   Study list from an uploaded sheet (CSV / TXT / XLSX)
   ========================================================= */
async function parseStudyFile(file) {
  const name = String(file.name || "").toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    if (!window.XLSX) throw new Error("ملف إكسل محتاج مكتبة مش محمّلة — احفظه CSV وارفعه");
    const buf = await file.arrayBuffer();
    const wb = window.XLSX.read(buf, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = window.XLSX.utils.sheet_to_json(ws, { header: 1 });
    return rows.map(r => [r[0], r[1]]);
  }
  const text = await file.text();
  return text.split(/\r?\n/).map(l => l.split(/[,\t|;]/).map(x => x.trim()));
}

function rowsToStudy(rows) {
  const out = [];
  rows.forEach((r, i) => {
    const en = String((r && r[0]) || "").trim();
    if (!en) return;
    if (i === 0 && /^(word|english|كلمة|الكلمة)$/i.test(en)) return; // header row
    const ar = String((r && r[1]) || "").trim();
    out.push({ en, ar });
  });
  return out;
}

function viewStudy() {
  const study = App.state.study || [];
  const done = App.state.studyDone || 0;
  app.innerHTML = `
  <section class="block wrap area-words">
    <div class="block-head"><h2>قائمة الدراسة</h2><span class="pill area">${study.length} كلمة</span></div>
    <p class="hint" style="margin-bottom:var(--s4)">ارفع شيت إكسل أو CSV فيه كلمات بترتيب معيّن (العمود الأول الكلمة، والتاني الترجمة اختياري) وهتتدرّب عليها بالترتيب اللي إنت كتبته.</p>

    <div class="grid two">
      <article class="card">
        <h4>ارفع ملف</h4>
        <div class="row" style="margin-top:var(--s2)">
          <input class="input" type="file" id="st-file" accept=".csv,.txt,.tsv,.xlsx,.xls" style="padding:8px">
        </div>
        <p class="hint">CSV أو TXT أو TSV مباشرة. إكسل (xlsx) بيتقرا لو مكتبة الإكسل اتحمّلت من النت.</p>
      </article>
      <article class="card">
        <h4>أو الزق</h4>
        <textarea class="textarea" id="st-paste" rows="4" placeholder="brake | فرامل&#10;clutch | دبرياج"></textarea>
        <div class="row" style="margin-top:var(--s2)"><button class="btn sm" id="st-paste-go" type="button">اعمل القائمة</button></div>
      </article>
    </div>

    ${study.length ? `
      <div class="block-head" style="margin-top:var(--s6)"><h2 style="font-size:var(--fs-lg)">الترتيب</h2><p>${done} من ${study.length} اتدربت</p></div>
      <div class="word-list">${study.slice(0, 300).map((w, i) => `<div class="wrow ${i < done ? "known" : ""}">
        <span class="en">${i + 1}. ${App.esc(w.en)}</span>
        <span class="ar">${App.esc(w.ar || "—")}</span>
        <button class="icon-btn" type="button" data-say="${App.esc(w.en)}" aria-label="اسمع ${App.esc(w.en)}">🔊</button>
      </div>`).join("")}</div>
      <div class="row" style="margin-top:var(--s4)">
        <button class="btn" id="st-drill" type="button">ابدأ التدريب بالترتيب</button>
        <button class="btn sm secondary" id="st-add" type="button">ضيفهم لبنك الكلمات</button>
        <button class="btn sm ghost" id="st-clear" type="button">امسح القائمة</button>
      </div>
      <div id="st-drill-host" style="margin-top:var(--s4)"></div>` : ""}
  </section>`;

  const setStudy = (items) => {
    App.state.study = items;
    App.state.studyDone = 0;
    App.save(App.state);
    App.toast(`القائمة جاهزة: ${items.length} كلمة`);
    viewStudy();
  };

  app.querySelector("#st-file").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const rows = await parseStudyFile(f);
      const items = rowsToStudy(rows);
      if (!items.length) { App.toast("الملف مفيهوش كلمات"); return; }
      setStudy(items);
    } catch (err) {
      App.toast(err.message || "الملف مش مقروء");
    }
  });

  app.querySelector("#st-paste-go").addEventListener("click", () => {
    const items = parseLines(app.querySelector("#st-paste").value).map(x => ({ en: x.en, ar: x.ar }));
    if (!items.length) { App.toast("مفيش كلمات"); return; }
    setStudy(items);
  });

  if (!study.length) return;

  app.querySelectorAll("[data-say]").forEach(b => b.addEventListener("click", () => App.speak(b.getAttribute("data-say"))));
  app.querySelector("#st-clear").addEventListener("click", () => {
    App.state.study = []; App.state.studyDone = 0; App.save(App.state); viewStudy();
  });
  app.querySelector("#st-add").addEventListener("click", () => {
    addWords(study.map(w => ({ en: w.en, ar: w.ar, src: "قائمة دراسة" })));
  });
  app.querySelector("#st-drill").addEventListener("click", () => {
    const host = app.querySelector("#st-drill-host");
    App.mountDrill(host, study.map(w => ({ en: w.en, ar: w.ar || "—" })), {
      autoSpeak: true,
      onEach: () => {},
      onDone: () => {
        App.state.studyDone = study.length;
        App.save(App.state);
        App.toast("خلصت القائمة كلها");
        viewStudy();
      }
    });
    host.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}
