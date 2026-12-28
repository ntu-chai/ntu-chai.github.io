(() => {
  'use strict';
  const ENDPOINT = ((window.CHAI_BOOKING || {}).endpoint || '').trim();
  const RULES_VERSION = '2026-12-28e'; // 改規定時，google/Code.gs 的 RULES_VERSION 與 RULE_IDS 要一起改
  const RULES = [
    ['identity', '我是文學院專任或合聘教師，對我的帳號與助理帳號的所有使用負責。', 'I am full-time or joint-appointment faculty and responsible for all use of my account and my assistants’ accounts.'],
    ['noshare', '帳號、密碼與金鑰不借給別人；助理使用自己的帳號（至多兩位）。', 'I will not share accounts, passwords or keys; up to two assistants use their own accounts.'],
    ['purpose', '帳號僅能存放研究需要的資料，不作商業或其他用途。', 'The account holds data needed for research only; no commercial or other use.'],
    ['cleanup', '我知道工作用資料會定期清理：暫存區 30 天未使用的檔案自動刪除，帳號停用 30 天後刪除專案空間。需要長期保留的常駐型資料庫，我會另外申請洽談。', 'Working data is cleaned regularly: scratch after 30 unused days, project storage 30 days after the account closes. Databases to be kept long-term need a separate application.'],
    ['nobackup', '我知道 CHAI 不提供備份，也不負責網路管理；檔案遺失無法復原，我已另外保存一份，儲存位置填在這裡：', 'CHAI provides no backups or network management; I keep my own copy, stored at:'],
    ['quota', '專案空間 100 GB，用滿就無法寫入；不夠時另外申請。', 'Project storage is 100 GB; writes stop at the limit.'],
    ['queue', '主機由全院共用，工作需要排隊；一次超過 24 小時的工作須事先申請，在排定並公告的時段執行。', 'The machine is shared; jobs queue, and jobs over 24 hours run only in slots scheduled and announced in advance.'],
    ['rights', '資料的版權與個資由我負責；含個資的資料已取得同意或倫理審查。', 'I am responsible for copyright and personal data, with consent or ethics approval where needed.'],
    ['renew', '帳號每年 6 月續約；每學期末繳交使用報告（使用內容、成效與滿意度）。未續約就停用。', 'Accounts are renewed every June, with a usage report each semester; otherwise they close.'],
    ['credit', '發表、上課或展示時，在致謝中提到 CHAI。', 'I will acknowledge CHAI in publications, teaching and exhibitions.'],
    ['vendor', '程式與資料庫由我自行維護，CHAI 不負責網路管理與資料維護。', 'I maintain my own programs and databases; CHAI does not manage networking or maintain data.']
  ];
  const KEEP_HINT = '例：系辦 NAS／清代檔案資料夾';
  const EXT = ['pdf', 'png', 'jpg', 'jpeg', 'csv', 'txt', 'md', 'json'];
  const ERR = {
    taken: '這個時段剛被選走，請換一個。', email: '請填臺大信箱（ntu.edu.tw）或 Gmail。', file: '附件格式不符或超過 20 MB。',
    invalid: '有欄位沒填完，請檢查後再送出。', notfound: '找不到這筆預約，請確認編號與 Email。', cancelled: '這筆預約已取消，請重新預約。',
    opened: '帳號已開通，請直接聯絡 CHAI。', late: '這筆預約已不能在這裡取消，請直接回覆預約確認信聯絡 CHAI。', server: '系統暫時無法處理，請稍後再試。', network: '連線失敗，請稍後再試。'
  };
  const HOLIDAYS = ['2027-02-04', '2027-02-05', '2027-02-08', '2027-02-09', '2027-02-10', '2027-03-01', '2027-04-05', '2027-04-06', '2027-04-30', '2027-06-09'];
  const CLOSED = ['2027-01-21', '2027-01-27', '2027-01-28']; // 另有安排，停開
  const EXTRA = { '2027-01-25': ['10:00', '11:00', '14:00', '15:00'] }; // 加開

  const $ = s => document.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'text') n.textContent = v; else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.flat(2).filter(k => k != null)); return n;
  };
  const note = (kind, ...kids) => { const n = $('#note'); n.className = 'note ' + kind; n.replaceChildren(...kids); n.hidden = false; };
  const post = async body => {
    try {
      // 不設 Content-Type，瀏覽器會用 text/plain，Apps Script 才收得到
      const r = await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(body) });
      return await r.json();
    } catch (e) { return { ok: false, error: 'network' }; }
  };
  const day = d => new Intl.DateTimeFormat('zh-TW', { timeZone: 'UTC', month: 'numeric', day: 'numeric', weekday: 'short' }).format(new Date(d + 'T00:00:00Z'));
  const end = (t, m) => { const [h, i] = t.split(':').map(Number), x = h * 60 + i + m; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };

  // 還沒接上後端時，用同一套規則展示時段
  const previewSlots = () => {
    const out = [];
    for (let d = Date.UTC(2027, 0, 4); d <= Date.UTC(2027, 5, 30); d += 864e5) {
      const x = new Date(d), date = x.toISOString().slice(0, 10);
      if (HOLIDAYS.includes(date) || CLOSED.includes(date)) continue;
      const plan = { 3: ['14:00', '15:00'], 4: ['10:00', '11:00'] }; // 週三下午、週四上午
      (EXTRA[date] || plan[x.getUTCDay()] || []).forEach(time => { if (Date.parse(date + 'T' + time + ':00+08:00') >= Date.now() + 7 * 864e5) out.push({ id: date + ' ' + time, date, time, minutes: 60 }); });
    }
    return out;
  };

  let slots = [], picked = null, month = '', files = [], busy = false;
  const form = $('#book');

  function drawSlots() {
    const box = $('#slots');
    if (picked && !slots.some(s => s.id === picked)) picked = null;
    if (!slots.length) return box.replaceChildren(el('p', { text: '目前沒有開放的時段，請稍後再來。' }));
    const months = [...new Set(slots.map(s => s.date.slice(0, 7)))];
    if (!months.includes(month)) month = months[0];
    const days = [...new Set(slots.filter(s => s.date.startsWith(month)).map(s => s.date))];
    box.replaceChildren(
      el('div', { class: 'month' }, months.map(m => el('button', { type: 'button', 'aria-pressed': String(m === month), onclick: () => { month = m; drawSlots(); } }, Number(m.slice(5)) + ' 月'))),
      el('div', { class: 'days' }, days.map(d => el('div', { class: 'day' }, el('b', { text: day(d) }), el('div', {}, slots.filter(s => s.date === d).map(s =>
        el('button', { type: 'button', class: 'slot', 'aria-pressed': String(s.id === picked), onclick: () => { picked = s.id; drawSlots(); } }, s.time + '–' + end(s.time, s.minutes))))))));
  }
  async function loadSlots() {
    if (!ENDPOINT) { slots = previewSlots(); return drawSlots(); }
    try {
      const r = await (await fetch(ENDPOINT + '?action=slots')).json();
      if (!r.ok) throw r;
      slots = r.slots; drawSlots();
    } catch (e) {
      $('#slots').replaceChildren(el('p', { text: '時段載入失敗。' }), el('button', { type: 'button', class: 'slot', onclick: loadSlots }, '再試一次'));
    }
  }

  // ---------- tabs ----------
  const show = n => [1, 2].forEach(i => { $('#t' + i).setAttribute('aria-selected', String(i === n)); $('#p' + i).hidden = i !== n; });
  $('#t1').onclick = () => show(1); $('#t2').onclick = () => show(2);
  if (location.hash === '#application') show(2);

  // ---------- booking ----------
  RULES.forEach(r => $('#preview').append(el('li', {}, r[1], el('span', { class: 'en', text: r[2] }),
    r[0] === 'nobackup' ? el('label', { class: 'keep' }, '儲存位置（可先填）', el('input', { name: 'backupPlan', maxlength: 300, placeholder: KEEP_HINT })) : null)));
  form.headcount.addEventListener('input', () => { if (Number(form.headcount.value) > 1) form.mode.value = 'CHAI 到我的系所'; });
  const size = () => files.reduce((a, f) => a + f.size, 0);
  function drawFiles() {
    $('#files').replaceChildren(...files.map((f, i) => el('li', {}, f.name, el('button', { type: 'button', 'aria-label': '移除 ' + f.name, onclick: () => { files.splice(i, 1); drawFiles(); } }, '移除'))));
  }
  $('#file').addEventListener('change', e => {
    $('#msg').textContent = '';
    for (const f of e.target.files) {
      if (!EXT.includes(f.name.split('.').pop().toLowerCase()) || size() + f.size > 20 * 1048576 || files.length >= 10) { $('#msg').textContent = ERR.file; continue; }
      files.push(f);
    }
    e.target.value = ''; drawFiles();
  });
  const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
  const ticks = id => [...document.querySelectorAll('#' + id + ' :checked')].map(i => i.value);

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy || !ENDPOINT || form.website.value) return;
    const msg = $('#msg');
    if (!picked) { msg.textContent = '請先選擇時段。'; $('#slots').scrollIntoView({ block: 'center' }); return; }
    const bad = [...form.elements].find(i => i.required && !i.value.trim());
    if (bad) { msg.textContent = '有必填欄位沒填。'; bad.focus(); return; }
    if (!form.email.checkValidity() || !/@(([a-z0-9-]+\.)*ntu\.edu\.tw|gmail\.com)$/i.test(form.email.value.trim())) { msg.textContent = ERR.email; form.email.focus(); return; }
    if (!form.profile.checkValidity() || !/^https?:\/\//i.test(form.profile.value.trim())) { msg.textContent = '系上網頁連結請貼完整網址（https://…）。'; form.profile.focus(); return; }
    if (!ticks('services').length) { msg.textContent = '請選擇服務類型。'; $('#services input').focus(); return; }
    busy = true; $('#send').disabled = true; msg.textContent = '送出中，請不要關閉頁面…';
    const body = { action: 'book', slot: picked, services: ticks('services'), dataTypes: ticks('dataTypes'), files: [] };
    ['project', 'pi', 'rank', 'dept', 'field', 'email', 'phone', 'profile', 'headcount', 'mode', 'attendees', 'needs', 'dataSize', 'sensitivity', 'compute', 'model', 'coder', 'skill', 'link', 'backupPlan'].forEach(k => { body[k] = form[k].value.trim(); });
    let r;
    try { for (const f of files) body.files.push({ name: f.name, data: await b64(f) }); r = await post(body); } catch (x) { r = { ok: false, error: 'file' }; }
    busy = false; $('#send').disabled = false;
    if (!r.ok) { msg.textContent = ERR[r.error] || ERR.server; if (r.error === 'taken') loadSlots(); return; }
    msg.textContent = ''; form.reset(); files = []; drawFiles(); picked = null; loadSlots();
    note('ok', el('b', { text: '預約完成：' + day(r.date) + ' ' + r.time }), el('div', { class: 'code', text: r.code }), '這是您的預約編號，諮詢當天要用它開啟申請表，請記下來。確認信會寄到您的信箱；若要取消，請儘早到「諮詢當天／取消預約」取消。');
    $('#note').scrollIntoView({ block: 'center' });
  });

  // ---------- application on the day ----------
  async function openBooking(then) {
    if (busy || !ENDPOINT) return;
    const f = $('#find'), key = { code: f.code.value.trim(), email: f.email.value.trim() };
    if (!key.code || !key.email) { $('#fmsg').textContent = '請填預約編號與 Email。'; return; }
    busy = true; $('#fmsg').textContent = '查詢中…'; $('#app').hidden = true;
    const r = await post({ action: 'lookup', ...key }); busy = false;
    if (!r.ok) { $('#fmsg').textContent = ERR[r.error] || ERR.server; return; }
    $('#fmsg').textContent = '';
    then(key, r);
  }
  $('#find').addEventListener('submit', e => { e.preventDefault(); openBooking(drawApp); });
  $('#cancel').addEventListener('click', () => openBooking(drawCancel));

  function drawCancel(key, r) {
    const box = $('#app'); box.hidden = false;
    const when = day(r.date) + ' ' + r.time, msg = el('span', { role: 'alert' });
    const head = [el('h2', { text: '取消預約' }), el('p', { text: when + ' · ' + r.project })];
    if (r.status === '已取消') return box.replaceChildren(...head, el('p', { text: '這筆預約先前已取消。' }));
    if (r.opened) return box.replaceChildren(...head, el('p', { text: ERR.opened }));
    if (r.canCancel === false) return box.replaceChildren(...head, el('p', { text: ERR.late }));
    const yes = el('button', { type: 'button', class: 'btn', onclick: async () => {
      if (busy) return;
      busy = true; yes.disabled = no.disabled = true; msg.textContent = '取消中…';
      const c = await post({ action: 'cancel', ...key }); busy = false;
      if (!c.ok) { msg.textContent = ERR[c.error] || ERR.server; yes.disabled = no.disabled = false; return; }
      box.replaceChildren(el('h2', { text: '預約已取消' }), el('p', { text: when + ' 的預約已取消，時段已重新開放。' })); loadSlots();
    } }, '確定取消');
    const no = el('button', { type: 'button', class: 'btn plain', onclick: () => { box.hidden = true; } }, '保留預約');
    box.replaceChildren(...head, el('p', { text: '確定要取消這次預約嗎？取消後要重新選時段。' }), el('div', { class: 'row' }, yes, no, msg));
  }

  function drawApp(key, r) {
    const box = $('#app'); box.hidden = false;
    const head = [el('h2', { text: r.project }), el('p', { class: 'hint', text: day(r.date) + ' ' + r.time + ' · 狀態：' + r.status })];
    if (r.status === '已取消') return box.replaceChildren(...head, el('p', { text: ERR.cancelled }));
    if (r.opened) return box.replaceChildren(...head, el('p', { text: '帳號已開通。' }));
    if (r.applied) return box.replaceChildren(...head, el('p', { text: '申請表已完成，CHAI 確認儲存位置後當場開通帳號。' }));
    const count = el('span'), btn = el('button', { class: 'btn', disabled: true }, '送出申請表 Submit');
    const cbs = RULES.map(x => el('input', { type: 'checkbox', value: x[0], id: 'r-' + x[0] }));
    const where = el('input', { maxlength: 300, placeholder: KEEP_HINT }); where.value = r.backupPlan || '';
    const asst = [0, 1].map(() => ({ name: el('input', { maxlength: 80 }), email: el('input', { type: 'email', maxlength: 120 }) }));
    const sync = () => {
      const n = cbs.filter(c => c.checked).length, ready = where.value.trim();
      count.textContent = '已同意 ' + n + '／' + RULES.length + ' 條' + (ready ? '' : '，儲存位置未填');
      btn.disabled = busy || n < RULES.length || !ready;
    };
    const f = el('form', { novalidate: true }, cbs.map((c, i) => el('div', { class: 'rule' }, c, el('div', {}, el('label', { for: c.id }, (i + 1) + '. ' + RULES[i][1], el('span', { class: 'en', text: RULES[i][2] })),
        RULES[i][0] === 'nobackup' ? el('label', { class: 'keep' }, '儲存位置 *', where) : null))),
      el('h3', { text: '助理帳號（選填，至多兩位）' }),
      el('div', { class: 'grid' }, asst.map((a, i) => [el('label', { class: 'f' }, '助理 ' + (i + 1) + ' 姓名', a.name), el('label', { class: 'f' }, '助理 ' + (i + 1) + ' Email', a.email)])),
      el('div', { class: 'row', style: 'margin-top:20px' }, btn, count));
    f.addEventListener('input', sync); f.addEventListener('change', sync);
    f.addEventListener('submit', async e => {
      e.preventDefault(); if (btn.disabled) return;
      busy = true; sync(); count.textContent = '送出中…';
      const s = await post({ action: 'apply', ...key, rulesVersion: RULES_VERSION, agreed: cbs.filter(c => c.checked).map(c => c.value), backupDetail: where.value.trim(), assistants: asst.map(a => ({ name: a.name.value.trim(), email: a.email.value.trim() })) });
      busy = false; sync();
      if (!s.ok) { count.textContent = ERR[s.error] || ERR.server; return; }
      drawApp(key, { ...r, applied: true });
    });
    sync(); box.replaceChildren(...head, f);
  }

  if (!ENDPOINT) {
    note('warn', el('b', { text: '預約系統準備中，目前還不能送出。' }), el('span', { class: 'en', text: 'Booking is not open yet. You can look at the slots and the form.' }));
    $('#send').disabled = true; $('#open').disabled = true; $('#cancel').disabled = true;
  }
  loadSlots();
})();
