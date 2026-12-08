/**
 * 匠愛家園場地預訂系統（Google Apps Script 版）
 * 預訂資料存放在這份 Google 試算表的「預訂紀錄」工作表。
 *
 * 【管理密碼】
 * 留空（''）＝任何拿到連結的人都可以修改、標記清場、取消預訂。
 * 建議設定一組密碼，例如 const ADMIN_PIN = '8888';
 * 設定後，預訂不需要密碼，但修改、清場、取消都要輸入密碼。
 * 改完密碼後要重新「部署」（管理部署作業 → 編輯 → 新版本）才會生效。
 */
const ADMIN_PIN = '';

const SHEET = '預訂紀錄';
const HEAD = ['編號', '日期', '時段', '場地', '預訂者', '場地負責人', '用途', '其他補充', '清場狀態', '建立時間'];
const VENUES = { cafe: '咖啡廳', icepop: '冰棒工房', eggroll: '蛋捲工房', craft: '手作工房', church: '教堂' };
const FIRST_HOUR = 8, LAST_HOUR = 19; // 最後一格 19:00–20:00
const TZ = 'Asia/Taipei';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('匠愛家園場地預訂系統')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ---------- 工具 ---------- */
function pad_(n) { return ('0' + n).slice(-2); }
// 防止文字被試算表當成公式（例如以 = 開頭）
function clip_(x, max) {
  let s = String(x == null ? '' : x).trim().slice(0, max || 300);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function list_(a) {
  return clip_((Array.isArray(a) ? a : []).map(function (x) { return String(x).trim(); }).filter(String).join('、'), 300);
}
function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#f1ecf7');
    s.setFrozenRows(1);
    s.getRange('A:C').setNumberFormat('@'); // 編號、日期、時段一律存成文字
    s.setColumnWidth(1, 200);
  }
  return s;
}
function rows_(s) {
  const n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 1, n - 1, HEAD.length).getDisplayValues()
    .map(function (r, i) { return { row: i + 2, r: r }; })
    .filter(function (x) { return x.r[0]; });
}
function toObj_(r) {
  const p = r[0].split('_');
  return { key: r[0], date: r[1], venue: p[1], hour: Number(p[2]), booker: r[4], cleaner: r[5],
           reason: r[6], note: r[7], cleaned: r[8] === '已清理' };
}
function checkPin_(pin) {
  if (ADMIN_PIN && String(pin || '') !== String(ADMIN_PIN)) throw new Error('管理密碼不正確');
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('系統忙碌中，請稍後再試');
  try { return fn(); } finally { lock.releaseLock(); }
}
function find_(s, key) {
  const x = rows_(s).find(function (y) { return y.r[0] === key; });
  if (!x) throw new Error('找不到這個預訂，可能已被取消');
  return x;
}

/* ---------- 網頁呼叫的功能 ---------- */
function getBookings(date) {
  const rows = rows_(sheet_()).filter(function (x) { return x.r[1] === date; }).map(function (x) { return toObj_(x.r); });
  return { pinRequired: !!ADMIN_PIN, rows: rows };
}

function book(p) {
  if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error('日期不正確');
  if (!Array.isArray(p.bookers) || !p.bookers.some(function (x) { return String(x).trim(); })) throw new Error('請選擇至少一位預訂者');
  const slots = (p.slots || []).slice(0, 60);
  return withLock_(function () {
    const s = sheet_();
    const taken = new Set(rows_(s).map(function (x) { return x.r[0]; }));
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    const ok = [], bad = [], add = [];
    slots.forEach(function (k) {
      const q = String(k).split('_'), d = q[0], v = q[1], h = Number(q[2]);
      const valid = d === p.date && VENUES[v] && h >= FIRST_HOUR && h <= LAST_HOUR && String(k) === d + '_' + v + '_' + pad_(h);
      if (!valid || taken.has(k)) { bad.push(String(k)); return; }
      taken.add(k); ok.push(k);
      add.push([k, d, pad_(h) + ':00–' + pad_(h + 1) + ':00', VENUES[v],
        list_(p.bookers), list_(p.managers), list_(p.reasons), clip_(p.note, 500), '未清理', now]);
    });
    if (add.length) s.getRange(s.getLastRow() + 1, 1, add.length, HEAD.length).setValues(add);
    return { ok: ok, bad: bad };
  });
}

function updateBooking(key, f, pin) {
  checkPin_(pin);
  if (!f || !Array.isArray(f.bookers) || !f.bookers.some(function (x) { return String(x).trim(); })) throw new Error('請選擇至少一位預訂者');
  return withLock_(function () {
    const s = sheet_(), x = find_(s, key);
    s.getRange(x.row, 5, 1, 4).setValues([[list_(f.bookers), list_(f.managers), list_(f.reasons), clip_(f.note, 500)]]);
    return true;
  });
}

function setCleaned(key, value, pin) {
  checkPin_(pin);
  return withLock_(function () {
    const s = sheet_(), x = find_(s, key);
    s.getRange(x.row, 9).setValue(value ? '已清理' : '未清理');
    return true;
  });
}

function cancelBooking(key, pin) {
  checkPin_(pin);
  return withLock_(function () {
    const s = sheet_(), x = find_(s, key);
    s.deleteRow(x.row);
    return true;
  });
}

/* ---------- 給 GitHub Pages 網頁呼叫的 API ---------- */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    const fns = { getBookings: getBookings, book: book, updateBooking: updateBooking, setCleaned: setCleaned, cancelBooking: cancelBooking };
    const f = fns[req.fn];
    if (!f) throw new Error('未知的動作');
    out = { ok: true, data: f.apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, error: String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
