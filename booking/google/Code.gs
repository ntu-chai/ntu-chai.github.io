/**
 * CHAI 諮詢預約：Google 試算表後端
 *
 * 用法見 booking/README.md。這份程式要放在 chaiflntu@gmail.com 的試算表裡
 * （擴充功能 → Apps Script），先執行一次 setup，再部署成網頁應用程式。
 */

var TZ = 'Asia/Taipei';
var LEAD_DAYS = 7;                    // 至少幾天前預約
// 下面兩項是預設值，平常請在試算表「設定」分頁修改，不用重新部署
var CANCEL_DAYS = 0;                  // 最遲幾天前可以取消；0 代表諮詢當天以前隨時可取消
var GUIDE_URL = 'https://docs.google.com/document/d/1Rfzp0W0wtipNTTYFtKJj8HRDcZAaEbg1yvXEvfiF0CA/edit?usp=sharing'; // 老師使用說明
var PAGE_URL = 'https://ntu-chai.github.io/booking/#application';     // 諮詢當天／取消預約
var MODES = ['實體（CHAI）', '線上', 'CHAI 到我的系所'];
var SEND_EMAIL = true;                // 是否寄確認信給老師（含預約編號）
var EMAIL_RULE = /@(([a-z0-9-]+\.)*ntu\.edu\.tw|gmail\.com)$/i; // 只收臺大信箱與 Gmail
var MAX_FILES_BYTES = 20 * 1024 * 1024;
var FILE_TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', csv: 'text/csv', txt: 'text/plain', md: 'text/markdown', json: 'application/json' };
var RULES_VERSION = '2026-12-28e';
var RULE_IDS = ['identity', 'noshare', 'purpose', 'cleanup', 'nobackup', 'quota', 'queue', 'rights', 'renew', 'credit', 'vendor'];

var SLOT_SHEET = '時段', BOOK_SHEET = '預約', APP_SHEET = '申請表', STAFF_SHEET = '通知名單', SET_SHEET = '設定';
var SET_HEAD = ['項目', '內容', '說明'], SET_GUIDE = '使用說明連結', SET_CANCEL = '取消期限（幾天前）';
var STAFF_HEAD = ['姓名', 'Email', '通知', '備註'];
var SLOT_HEAD = ['日期', '開始', '分鐘', '狀態', '備註'];
var BOOK_HEAD = ['預約編號', '送出時間', '日期', '開始', '分鐘', '狀態', '研究主題', '教師姓名', '職稱', '系所', '研究領域', 'Email', '電話', '系上網頁', '人數', '晤談方式', '與會者', '服務類型', '需求說明', '資料型態', '資料量', '敏感度', '運算需求', '模型規模', '程式由誰撰寫', '技術經驗', '雲端連結', '附件資料夾', '備份已確認', '帳號已開通', '內部備註', '儲存位置（預填）', '月曆活動'];
var C = { code: 0, date: 2, time: 3, minutes: 4, status: 5, project: 6, pi: 7, rank: 8, dept: 9, email: 11, profile: 13, headcount: 14, mode: 15, attendees: 16, services: 17, needs: 18, opened: 29, plan: 31, event: 32 };
var APP_HEAD = ['預約編號', '送出時間', '教師姓名', 'Email', '同意條數', '規定版本', '儲存位置（預約時填）', '儲存位置', '助理 1 姓名', '助理 1 Email', '助理 2 姓名', '助理 2 Email'];

// 2027 年落在平日的國定假日（行政院人事行政總處公告）
var HOLIDAYS = ['2027-01-01', '2027-02-04', '2027-02-05', '2027-02-08', '2027-02-09', '2027-02-10', '2027-03-01', '2027-04-05', '2027-04-06', '2027-04-30', '2027-06-09', '2027-09-15', '2027-09-28', '2027-10-11', '2027-10-25', '2027-12-24', '2027-12-31'];
var CLOSED = ['2027-01-21', '2027-01-27', '2027-01-28']; // 另有安排，停開
var EXTRA = { '2027-01-25': ['10:00', '11:00', '14:00', '15:00'] }; // 加開

/** 第一次使用、或更新程式後執行：建立分頁、排好時段、設定月曆同步。重複執行不會覆蓋資料。 */
function setup() {
  // 從試算表的「擴充功能」開啟時用該試算表；從 script.google.com 開啟時自動建立一份
  var ss = SpreadsheetApp.getActiveSpreadsheet() || (PropertiesService.getScriptProperties().getProperty('SHEET_ID') ? ss_() : SpreadsheetApp.create('CHAI 諮詢預約'));
  ss.setSpreadsheetTimeZone(TZ);
  var slots = sheet_(ss, SLOT_SHEET, SLOT_HEAD);
  sheet_(ss, BOOK_SHEET, BOOK_HEAD);
  sheet_(ss, APP_SHEET, APP_HEAD);
  var staff = sheet_(ss, STAFF_SHEET, STAFF_HEAD);
  if (staff.getLastRow() < 2) staff.getRange(2, 1, 1, 4).setValues([['CHAI 共用信箱', 'chaiflntu@gmail.com', '是', '「通知」填「是」才會收到信；要加人就往下加一列']]);
  var set = sheet_(ss, SET_SHEET, SET_HEAD);
  if (set.getLastRow() < 2) set.getRange(2, 1, 2, 3).setNumberFormat('@').setValues([[SET_GUIDE, GUIDE_URL, '附在給老師的確認信裡'], [SET_CANCEL, String(CANCEL_DAYS), '0 代表隨時可以取消；填 2 代表最遲諮詢兩天前']]);
  if (slots.getLastRow() < 2) {
    var rows = defaultSlots_();
    slots.getRange(2, 1, rows.length, SLOT_HEAD.length).setNumberFormat('@').setValues(rows);
  }
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'onBookingEdit') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onBookingEdit').forSpreadsheet(ss).onEdit().create();
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  rows_(BOOK_SHEET).forEach(function (r) { if (ymd_(r[C.date]) >= today) syncEvent_(r); });
  console.log('試算表：' + ss.getUrl());
}

function defaultSlots_() {
  var rows = [];
  for (var d = Date.UTC(2027, 0, 4); d <= Date.UTC(2027, 5, 30); d += 86400000) {
    var x = new Date(d), ymd = x.toISOString().slice(0, 10), w = x.getUTCDay();
    if (HOLIDAYS.indexOf(ymd) >= 0 || CLOSED.indexOf(ymd) >= 0) continue;
    var plan = { 3: ['14:00', '15:00'], 4: ['10:00', '11:00'] }; // 週三下午、週四上午
    (EXTRA[ymd] || plan[w] || []).forEach(function (t) { rows.push([ymd, t, '60', '開放', '']); });
  }
  return rows;
}

function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.action === 'slots') return json_({ ok: true, slots: openSlots_() });
    return json_({ ok: true, service: 'CHAI booking' });
  } catch (err) { console.error(err); return json_({ ok: false, error: 'server' }); }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var req = JSON.parse(e.postData.contents);
    lock.waitLock(20000);
    if (req.action === 'book') return json_(book_(req));
    if (req.action === 'lookup') return json_(lookup_(req));
    if (req.action === 'apply') return json_(apply_(req));
    if (req.action === 'cancel') return json_(cancel_(req));
    return json_({ ok: false, error: 'invalid' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

// ---------- 預約 ----------
function book_(q) {
  var need = ['project', 'pi', 'rank', 'dept', 'field', 'email', 'profile', 'attendees', 'needs'];
  for (var i = 0; i < need.length; i++) if (!str_(q[need[i]])) return { ok: false, error: 'invalid' };
  var email = str_(q.email, 120).toLowerCase();
  if (!EMAIL_RULE.test(email)) return { ok: false, error: 'email' };
  if (!/^https?:\/\//i.test(str_(q.profile))) return { ok: false, error: 'invalid' };
  if (!list_(q.services)) return { ok: false, error: 'invalid' };
  var slot = openSlots_().filter(function (s) { return s.id === q.slot; })[0];
  if (!slot) return { ok: false, error: 'taken' };

  var files = Array.isArray(q.files) ? q.files.slice(0, 10) : [], total = 0, blobs = [];
  for (var j = 0; j < files.length; j++) {
    var name = str_(files[j].name, 150).replace(/[\\\/]/g, '_'), type = FILE_TYPES[(name.split('.').pop() || '').toLowerCase()];
    if (!type) return { ok: false, error: 'file' };
    var bytes = Utilities.base64Decode(String(files[j].data || ''));
    total += bytes.length;
    if (total > MAX_FILES_BYTES) return { ok: false, error: 'file' };
    blobs.push(Utilities.newBlob(bytes, type, name));
  }
  var code = newCode_(), folder = '';
  if (blobs.length) {
    var f = attachmentRoot_().createFolder(code);
    blobs.forEach(function (b) { f.createFile(b); });
    folder = f.getUrl();
  }
  var count = Math.max(1, Math.min(10, Number(q.headcount) || 1));
  var mode = MODES.indexOf(q.mode) >= 0 ? q.mode : MODES[0];
  append_(BOOK_SHEET, [code, now_(), slot.date, slot.time, slot.minutes, '待確認', str_(q.project, 200), str_(q.pi, 80), str_(q.rank, 40), str_(q.dept, 120), str_(q.field, 100), email, str_(q.phone, 40), str_(q.profile, 500), count, mode, str_(q.attendees, 1000), list_(q.services), str_(q.needs, 3000), list_(q.dataTypes), str_(q.dataSize, 40), str_(q.sensitivity, 60), str_(q.compute, 60), str_(q.model, 40), str_(q.coder, 40), str_(q.skill, 60), str_(q.link, 500), folder, '', '', '', str_(q.backupPlan, 300), '']);
  var row = find_({ code: code, email: email });
  syncEvent_(row);
  mail_(email, 'CHAI 諮詢預約：' + when_(row), [
    '您好，CHAI 已收到您的諮詢預約。', '',
    '時間：' + when_(row) + '（約 ' + slot.minutes + ' 分鐘）', '方式：' + mode, '預約編號：' + code, '',
    '諮詢前請先閱讀〈CHAI 運算服務：老師使用說明〉：', guideUrl_(), '',
    '若要取消預約，請' + (cancelDays_() ? '在 ' + label_(cancelBy_(row)) + '以前' : '儘早') + '到「諮詢當天／取消預約」頁面，輸入預約編號與這個 Email 取消：', PAGE_URL, '',
    '諮詢當天也在同一個頁面，和 CHAI 一起逐條確認規定並填寫申請表，完成後當場開通帳號。', '',
    '若不是您本人預約，請直接回覆這封信。'].join('\n'));
  notifyStaff_('新的諮詢預約', row);
  return { ok: true, code: code, date: slot.date, time: slot.time };
}

// ---------- 諮詢當天的申請表 ----------
function find_(q) {
  var code = str_(q.code, 20).toUpperCase(), email = str_(q.email, 120).toLowerCase();
  var hit = null;
  rows_(BOOK_SHEET).forEach(function (r) { if (code && r[0] === code && String(r[11]).toLowerCase() === email) hit = r; });
  return hit;
}
function lookup_(q) {
  var r = find_(q);
  if (!r) return { ok: false, error: 'notfound' };
  var done = rows_(APP_SHEET).some(function (a) { return a[0] === r[0]; });
  return { ok: true, project: r[6], date: ymd_(r[2]), time: hm_(r[3]), status: r[5], applied: done, opened: isTrue_(r[C.opened]), canCancel: canCancel_(r), backupPlan: String(r[C.plan] || '') };
}
function apply_(q) {
  var r = find_(q);
  if (!r) return { ok: false, error: 'notfound' };
  if (r[5] === '已取消') return { ok: false, error: 'cancelled' };
  var agreed = Array.isArray(q.agreed) ? q.agreed : [];
  var all = RULE_IDS.every(function (id) { return agreed.indexOf(id) >= 0; });
  if (!all || q.rulesVersion !== RULES_VERSION || !str_(q.backupDetail)) return { ok: false, error: 'invalid' };
  var a = (Array.isArray(q.assistants) ? q.assistants : []).filter(function (x) { return x && str_(x.name); }).slice(0, 2);
  var cell = function (i, k) { return a[i] ? str_(a[i][k], 120) : ''; };
  append_(APP_SHEET, [r[0], now_(), r[7], r[11], RULE_IDS.length + '／' + RULE_IDS.length, RULES_VERSION, String(r[C.plan] || ''), str_(q.backupDetail, 300), cell(0, 'name'), cell(0, 'email'), cell(1, 'name'), cell(1, 'email')]);
  return { ok: true };
}
function cancel_(q) {
  var r = find_(q);
  if (!r) return { ok: false, error: 'notfound' };
  if (isTrue_(r[C.opened])) return { ok: false, error: 'opened' };
  if (r[C.status] === '已取消') return { ok: true };
  if (!canCancel_(r)) return { ok: false, error: 'late' };
  book_sheet_().getRange(r.row, C.status + 1).setValue('已取消');
  r[C.status] = '已取消';
  syncEvent_(r);
  mail_(r[C.email], 'CHAI 諮詢預約已取消：' + when_(r), [
    '您好，您的諮詢預約已取消。', '', '原時間：' + when_(r), '預約編號：' + r[C.code], '',
    '如需重新預約：https://ntu-chai.github.io/booking/', '', '若不是您本人取消，請直接回覆這封信。'].join('\n'));
  notifyStaff_('諮詢預約已取消', r);
  return { ok: true };
}
function setting_(name) {
  try { var hit = rows_(SET_SHEET).filter(function (x) { return String(x[0]).trim() === name; })[0]; return hit ? String(hit[1]).trim() : ''; } catch (err) { return ''; }
}
function guideUrl_() { var u = setting_(SET_GUIDE); return /^https:\/\/\S+$/.test(u) ? u : GUIDE_URL; }
function cancelDays_() { var n = setting_(SET_CANCEL); return /^\d{1,2}$/.test(n) ? Number(n) : CANCEL_DAYS; }
function cancelBy_(r) { return new Date(Date.parse(ymd_(r[C.date]) + 'T00:00:00Z') - cancelDays_() * 86400000).toISOString().slice(0, 10); }
function canCancel_(r) { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') <= cancelBy_(r); }

// ---------- 月曆與通知 ----------
/** 讓月曆和這一列一致：已取消就刪除活動，否則建立或更新時間。回傳做了什麼。 */
function syncEvent_(r) {
  try {
    var cal = CalendarApp.getDefaultCalendar(), id = String(r[C.event] || ''), ev = id ? cal.getEventById(id) : null;
    var cell = book_sheet_().getRange(r.row, C.event + 1);
    if (r[C.status] === '已取消') {
      if (ev) { try { ev.deleteEvent(); } catch (gone) { console.warn(gone); } }
      if (id) cell.setValue('');
      r[C.event] = '';
      return id ? 'deleted' : '';
    }
    var start = new Date(ymd_(r[C.date]) + 'T' + hm_(r[C.time]) + ':00+08:00');
    if (isNaN(start.getTime())) return '';
    var stop = new Date(start.getTime() + (Number(r[C.minutes]) || 60) * 60000);
    if (ev) { ev.setTime(start, stop); return 'updated'; }
    ev = cal.createEvent('CHAI 諮詢：' + r[C.pi] + '（' + r[C.dept] + '）', start, stop, { location: r[C.mode] === MODES[2] ? String(r[C.dept]) : String(r[C.mode]), description: summary_(r) });
    cell.setValue(ev.getId()); r[C.event] = ev.getId();
    return 'created';
  } catch (err) { console.error(err); return ''; }
}
/** 有人在試算表的「預約」分頁改狀態、日期或時間時，同步月曆；改成「已取消」時通知名單上的人。 */
function onBookingEdit(e) {
  var s = e && e.range && e.range.getSheet();
  if (!s || s.getName() !== BOOK_SHEET) return;
  var c1 = e.range.getColumn(), c2 = e.range.getLastColumn(), r1 = e.range.getRow(), r2 = e.range.getLastRow();
  if (c2 < C.date + 1 || c1 > C.status + 1) return;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    rows_(BOOK_SHEET).forEach(function (r) {
      if (r.row < r1 || r.row > r2 || !r[C.code]) return;
      if (syncEvent_(r) === 'deleted') notifyStaff_('諮詢預約已取消（由 CHAI 在試算表取消）', r);
    });
  } finally { lock.releaseLock(); }
}
function notifyStaff_(title, r) {
  try {
    var to = rows_(STAFF_SHEET).filter(function (x) { return isTrue_(x[2]) && /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(String(x[1]).trim()); }).map(function (x) { return String(x[1]).trim(); });
    if (to.length) mail_(to.slice(0, 20).join(','), title + '：' + when_(r) + ' ' + r[C.pi], [title, '', '時間：' + when_(r), summary_(r)].join('\n'));
  } catch (err) { console.error(err); }
}
function summary_(r) {
  return ['教師：' + r[C.pi] + '（' + r[C.dept] + '，' + r[C.rank] + '）', '研究主題：' + r[C.project], '服務類型：' + r[C.services], '需求：' + r[C.needs],
    '方式：' + r[C.mode] + '，' + r[C.headcount] + ' 人', '與會者：' + r[C.attendees], '系上網頁：' + r[C.profile], '預約編號：' + r[C.code], '', '預約網站（諮詢當天／取消預約）：' + PAGE_URL, '完整資料：' + ss_().getUrl()].join('\n');
}
function label_(ymd) { var d = new Date(ymd + 'T00:00:00Z'); return (d.getUTCMonth() + 1) + ' 月 ' + d.getUTCDate() + ' 日（週' + '日一二三四五六'.charAt(d.getUTCDay()) + '）'; }
function when_(r) { return ymd_(r[C.date]).slice(0, 4) + ' 年 ' + label_(ymd_(r[C.date])) + hm_(r[C.time]); }

// ---------- 時段 ----------
function openSlots_() {
  var taken = {};
  rows_(BOOK_SHEET).forEach(function (r) { if (r[5] !== '已取消') taken[ymd_(r[2]) + ' ' + hm_(r[3])] = true; });
  var earliest = Date.now() + LEAD_DAYS * 86400000, seen = {};
  return rows_(SLOT_SHEET).map(function (r) {
    var date = ymd_(r[0]), time = hm_(r[1]);
    return { id: date + ' ' + time, date: date, time: time, minutes: Number(r[2]) || 60, open: r[3] === '開放', start: Date.parse(date + 'T' + time + ':00+08:00') };
  }).filter(function (s) {
    if (!s.open || !(s.start >= earliest) || taken[s.id] || seen[s.id]) return false;
    seen[s.id] = true; return true;
  }).sort(function (a, b) { return a.start - b.start; }).map(function (s) { return { id: s.id, date: s.date, time: s.time, minutes: s.minutes }; });
}

// ---------- 小工具 ----------
function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}
function book_sheet_() { return ss_().getSheetByName(BOOK_SHEET); }
function sheet_(ss, name, head) {
  var s = ss.getSheetByName(name) || ss.insertSheet(name);
  if (s.getMaxColumns() < head.length) s.insertColumnsAfter(s.getMaxColumns(), head.length - s.getMaxColumns());
  s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); s.setFrozenRows(1); // 更新程式時補上新欄位
  return s;
}
function rows_(name) {
  var s = ss_().getSheetByName(name), n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 1, n - 1, s.getLastColumn()).getValues().map(function (r, i) { r.row = i + 2; return r; });
}
function append_(name, values) {
  var s = ss_().getSheetByName(name);
  s.getRange(s.getLastRow() + 1, 1, 1, values.length).setNumberFormat('@').setValues([values.map(safe_)]);
}
/** 避免使用者輸入被試算表當成公式執行 */
function safe_(v) { v = String(v == null ? '' : v); return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function str_(v, max) { return (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max || 200); }
function list_(v) { return (Array.isArray(v) ? v : []).slice(0, 12).map(function (x) { return str_(x, 60); }).filter(String).join('、'); }
function isTrue_(v) { return v === true || /^(true|是|已開通|v|✓)$/i.test(String(v).trim()); }
function ymd_(v) { return isDate_(v) ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v).trim().replace(/\//g, '-').replace(/-(\d)(?=-|$)/g, '-0$1'); }
function hm_(v) { return isDate_(v) ? Utilities.formatDate(v, ss_().getSpreadsheetTimeZone(), 'HH:mm') : String(v).trim().replace(/^(\d):/, '0$1:').slice(0, 5); }
function isDate_(v) { return Object.prototype.toString.call(v) === '[object Date]'; }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function newCode_() {
  var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = '', hex = Utilities.getUuid().replace(/-/g, '');
  for (var i = 0; i < 8; i++) out += abc.charAt(parseInt(hex.substr(i * 3, 3), 16) % abc.length);
  return out;
}
function attachmentRoot_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  var f = DriveApp.createFolder('CHAI 諮詢預約附件');
  p.setProperty('FOLDER_ID', f.getId());
  return f;
}
function mail_(to, subject, body) {
  if (!SEND_EMAIL) return;
  try { MailApp.sendEmail({ to: to, subject: subject, body: body, name: 'CHAI Future Lab' }); } catch (err) { console.error(err); }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
