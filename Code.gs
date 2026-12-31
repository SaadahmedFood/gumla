/**
 * جملة — الجسر بين التطبيق وشيت جوجل.
 *
 * التركيب (مرة واحدة):
 * 1) افتح الشيت: https://docs.google.com/spreadsheets/d/1MqTpiH-9jSJg8VUnpOsIzdmbk2tpU0_ea1oeNe76cEA/edit
 * 2) Extensions > Apps Script.
 * 3) امسح الكود اللي هناك، الزق الكود ده، واحفظ.
 * 4) Deploy > New deployment > Web app.
 *      Execute as: Me   |   Who has access: Anyone
 * 5) خد لينك الـ /exec وحطه في التطبيق: صفحة «الكلمات» > شيت جوجل.
 *
 * الشيت بيتبني لوحده لو الأوراق مش موجودة. خمس أوراق:
 *   accounts           الاسم | الرقم | تاريخ الإنشاء | آخر تحديث
 *   words              word | الترجمة | المصدر | التاريخ | الاسم | الرقم
 *   sentences          sentence | الترجمة | المصدر | التاريخ | الاسم | الرقم
 *   progress_words     الاسم | الرقم | كلمات خلصت | آخر تحديث
 *   progress_sentences الاسم | الرقم | جمل ذاكرها | آخر تحديث
 *
 * صف واحد لكل أكونت في أوراق التقدم، وصف لكل كلمة/جملة في أوراق المحتوى،
 * فالتصميم بيكبر لحد صفوف كتير من غير معادلات.
 */

const TABS = {
  accounts: ['الاسم', 'الرقم', 'تاريخ الإنشاء', 'آخر تحديث'],
  words: ['word', 'الترجمة', 'المصدر', 'التاريخ', 'الاسم', 'الرقم'],
  sentences: ['sentence', 'الترجمة', 'المصدر', 'التاريخ', 'الاسم', 'الرقم'],
  progress_words: ['الاسم', 'الرقم', 'كلمات خلصت', 'آخر تحديث'],
  progress_sentences: ['الاسم', 'الرقم', 'جمل ذاكرها', 'آخر تحديث']
};

/**
 * إصلاح مرة واحدة: يخلي عمود الرقم نص (عشان الصفر اللي في الأول ميتشالش)،
 * ويصلّح الأرقام القديمة، ويشيل الصفوف المكررة في أوراق التقدم والأكونتات.
 * شغّله من المحرّر مرة واحدة: اختار setup من القائمة واضغط تشغيل.
 */
function setup() {
  const book = ss();
  const cols = { accounts: 2, progress_words: 2, progress_sentences: 2, words: 6, sentences: 6 };
  Object.keys(cols).forEach(function (name) {
    const sh = book.getSheetByName(name);
    if (!sh) return;
    const col = cols[name];
    sh.getRange(1, col, sh.getMaxRows(), 1).setNumberFormat('@');
    const last = sh.getLastRow();
    if (last < 2) return;
    const range = sh.getRange(2, col, last - 1, 1);
    const fixed = range.getValues().map(function (r) {
      let d = digits(r[0]);
      if (!d) return [''];
      if (d.length === 10) d = '0' + d;
      return [asText(d)];
    });
    range.setValues(fixed);
  });
  ['accounts', 'progress_words', 'progress_sentences'].forEach(dedupeByNumber);
  return 'done';
}

function dedupeByNumber(name) {
  const sh = ss().getSheetByName(name);
  if (!sh) return;
  const last = sh.getLastRow();
  if (last < 3) return;
  const rows = sh.getRange(2, 1, last - 1, 4).getValues();
  const seen = {};
  const keep = [];
  rows.forEach(function (r, i) {
    const key = digits(r[1]) || ('row' + i);
    seen[key] = i;
  });
  rows.forEach(function (r, i) {
    const key = digits(r[1]) || ('row' + i);
    if (seen[key] === i) keep.push(r);
  });
  sh.getRange(2, 1, rows.length, 4).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, 4).setValues(keep);
}

function doGet() {
  return json({ ok: true, app: 'gumla', tabs: Object.keys(TABS) });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const acct = body.account || {};
    const type = String(body.type || 'words');
    let result = { ok: true, type: type };

    if (type === 'account') {
      result.account = upsertAccount(acct);
    } else if (type === 'progress') {
      const c = body.counts || {};
      result.words = setProgress('progress_words', acct, c.words, 'كلمات خلصت');
      result.sentences = setProgress('progress_sentences', acct, c.sentences, 'جمل ذاكرها');
      if (acct && acct.name) upsertAccount(acct);
    } else if (type === 'sentences') {
      result.added = appendRows('sentences', body.rows || [], acct);
    } else {
      result.added = appendRows('words', body.rows || [], acct);
      if (acct && acct.name) upsertAccount(acct);
    }
    return json(result);
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function ss() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheetOf(name) {
  const book = ss();
  let sh = book.getSheetByName(name);
  if (!sh) {
    sh = book.insertSheet(name);
    sh.appendRow(TABS[name] || []);
  }
  return sh;
}

function digits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }

/* keep the number as text so a leading zero is not eaten by the sheet */
function asText(v) { return "'" + String(v == null ? '' : v); }

function appendRows(name, rows, acct) {
  if (!rows || !rows.length) return 0;
  const sh = sheetOf(name);
  const keyCol = 1;
  const existing = new Set(column(sh, keyCol).map(function (v) { return String(v).toLowerCase(); }));
  const stamp = new Date();
  const out = [];
  rows.forEach(function (r) {
    const key = String(r[0] || '').toLowerCase();
    if (!key || existing.has(key)) return;
    existing.add(key);
    out.push([r[0], r[1] || '', r[2] || '', r[3] || stamp, acct.name || '', acct.number ? asText(acct.number) : '']);
  });
  if (out.length) sh.getRange(sh.getLastRow() + 1, 1, out.length, out[0].length).setValues(out);
  return out.length;
}

function upsertAccount(acct) {
  if (!acct || !acct.name) return 0;
  const sh = sheetOf('accounts');
  const numbers = column(sh, 2).map(digits);
  const idx = numbers.indexOf(digits(acct.number));
  const now = new Date();
  if (idx >= 0) {
    const row = idx + 2;
    sh.getRange(row, 1, 1, 4).setValues([[acct.name, asText(acct.number), sh.getRange(row, 3).getValue() || now, now]]);
    return 1;
  }
  sh.appendRow([acct.name, asText(acct.number), now, now]);
  return 1;
}

function setProgress(name, acct, count, label) {
  if (!acct || !acct.name) return 0;
  const sh = sheetOf(name);
  const numbers = column(sh, 2).map(digits);
  const idx = numbers.indexOf(digits(acct.number));
  const now = new Date();
  const value = Number(count || 0);
  if (idx >= 0) {
    sh.getRange(idx + 2, 1, 1, 4).setValues([[acct.name, asText(acct.number), value, now]]);
    return value;
  }
  sh.appendRow([acct.name, asText(acct.number), value, now]);
  return value;
}

function column(sheet, col) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, col, last - 1, 1).getValues().map(function (r) { return r[0]; });
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
