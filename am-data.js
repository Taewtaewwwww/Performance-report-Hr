/* ActiveMedia Performance Report — shared data layer.
   Every page loads this and reads/writes the SAME source (localStorage key 'pulsehr_data').
   PRODUCTION: replace load()/save() with your API or Google Sheet calls — keep the shape:
   { employees:[{ id,name,nick,dept,role,joined,
       m:[{late,abs,vac,per,sick} x6], sales:[{rev,target,deals} x6]|null }],
     depts:[{name,head,color}] }                                                          */
(function () {
  const DMETA = [
    { name: 'Sales', head: 'Nattaya P.', color: '#2f5fe0' },
    { name: 'Support', head: 'Kittipong R.', color: '#0e9f8f' },
    { name: 'Marketing', head: 'Preeya S.', color: '#a855f7' },
    { name: 'Accounting', head: 'Somchai T.', color: '#d97706' },
    { name: 'Education', head: 'Warunee L.', color: '#e5533c' },
    { name: 'HR', head: 'Chalida M.', color: '#64748b' }
  ];
  const PALETTE = ['#2f5fe0', '#0e9f8f', '#a855f7', '#d97706', '#e5533c', '#64748b', '#0891b2', '#7c3aed', '#c026d3', '#059669', '#dc2626', '#475569'];
  const NICKS = ['Nok', 'Ploy', 'Boss', 'Beam', 'Mint', 'Aof', 'Fern', 'Gift', 'Ice', 'Jame', 'Kwan', 'Nune', 'Oat', 'Pat', 'Tar', 'View', 'Aim', 'Cake', 'Dew', 'Earn', 'Film', 'Gan', 'Hong', 'Ink', 'Jay', 'May', 'Non', 'Ohm', 'Pun', 'Ryan', 'Sun', 'Tao', 'Ubon', 'Wan', 'Yok', 'Bua', 'Champ', 'Da', 'Eve', 'Fah', 'Guy', 'Ivy', 'Joe', 'Ken', 'Lek', 'Mos', 'Ning', 'Om', 'Pop', 'Q'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(m => m + ' 2026');
  const WORKDAYS = 22, ENTITLE = 10, NMONTHS = 12;
  const KEY = 'pulsehr_data';

  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function initials(n) { const p = (n || '?').trim().split(' '); return ((p[0][0] || '?') + (p[1] ? p[1][0] : '')).toUpperCase(); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function lvOf(r) { return (+(r && r.vac || 0)) + (+(r && r.per || 0)) + (+(r && r.sick || 0)); }
  function attOf(r) { return +Math.max(0, Math.min(100, (WORKDAYS - (+(r && r.abs) || 0)) / WORKDAYS * 100)).toFixed(1); }
  function balOf(e, m) { let used = 0; for (let i = 0; i <= m; i++) used += lvOf(e.m && e.m[i]); return +Math.max(0, ENTITLE - used).toFixed(1); }

  function generateSample() {
    const rnd = rng(42); const m = [], sales = [];
    for (let mo = 0; mo < NMONTHS; mo++) {
      const lvT = Math.round(rnd() * 3), vac = Math.round(lvT * 0.5), sick = Math.round((lvT - vac) * 0.5), per = Math.max(0, lvT - vac - sick);
      m.push({ late: Math.round(rnd() * 3), abs: Math.round(rnd() * 2), vac, per, sick });
      sales.push({ rev: Math.round((0.9 + rnd() * 1.1) * 1e6), target: 2000000, deals: Math.round(5 + rnd() * 10) });
    }
    return { employees: [{ id: 1, name: 'Somchai T.', nick: 'Nok', dept: 'Sales', role: 'Sales Executive', joined: '2026-05-01', bday: '1994-08-14', m, sales }], depts: DMETA.map(d => ({ ...d })) };
  }
  function normalize(ds) {
    if (!ds || typeof ds !== 'object') ds = {};
    if (!Array.isArray(ds.employees)) ds.employees = [];
    if (!Array.isArray(ds.depts) || !ds.depts.length) ds.depts = DMETA.map(d => ({ ...d }));
    ds.employees.forEach((e, idx) => {
      e.id = (e.id == null || e.id === '' || isNaN(+e.id)) ? idx + 1 : +e.id;
      if (e.nick == null || e.nick === '') e.nick = NICKS[((e.id || 1) - 1) % NICKS.length];
      if (e.bday == null || e.bday === '') e.bday = genBirthday(e.id || 1);
      e.m = (e.m || []).map(r => { r = r || {}; if (r.vac == null && r.per == null && r.sick == null) { const lv = +(r.lv || 0); r.vac = Math.round(lv * 0.5); r.sick = Math.round(lv * 0.3); r.per = Math.max(0, lv - r.vac - r.sick); } r.vac = +(r.vac || 0); r.per = +(r.per || 0); r.sick = +(r.sick || 0); r.late = +(r.late || 0); r.abs = +(r.abs || 0); return r; });
      while (e.m.length < NMONTHS) e.m.push({ late: 0, abs: 0, vac: 0, per: 0, sick: 0 });
    });
    // Auto-register any department referenced by an employee but missing from the meta list,
    // so entering rows in the Sheet's Data tab alone surfaces them on every page (Team Report,
    // Profile picker) without also maintaining the Departments tab.
    const known = {}; ds.depts.forEach(d => { known[d.name] = true; });
    let pi = ds.depts.length;
    ds.employees.forEach(e => {
      const nm = (e.dept == null ? '' : String(e.dept).trim());
      if (nm && !known[nm]) { known[nm] = true; ds.depts.push({ name: nm, head: '', color: PALETTE[pi++ % PALETTE.length] }); }
    });
    return ds;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) { const d = JSON.parse(raw); if (d && Array.isArray(d.employees) && d.employees.length) return normalize(d); } } catch (e) {}
    return generateSample();
  }
  function save(ds) { try { localStorage.setItem(KEY, JSON.stringify(ds)); } catch (e) {} }
  function isSaved() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }

  function metasOf(ds) { return (ds.depts && ds.depts.length) ? ds.depts : DMETA; }
  function deptColor(ds, n) { const d = metasOf(ds).find(x => x.name === n); return d ? d.color : '#64748b'; }
  function deptHead(ds, n) { const d = metasOf(ds).find(x => x.name === n); return d ? d.head : ''; }

  function empFlat(ds, e, m) {
    const r = (e.m && e.m[m]) || { late: 0, abs: 0, vac: 0, per: 0, sick: 0 };
    return { id: e.id, name: e.name, nick: e.nick || '', initials: initials(e.name), dept: e.dept, deptColor: deptColor(ds, e.dept), role: e.role, joined: e.joined, bday: e.bday, att: attOf(r), late: +(r.late || 0), abs: +(r.abs || 0), vac: +(r.vac || 0), per: +(r.per || 0), sick: +(r.sick || 0), lv: lvOf(r), bal: balOf(e, m), sales: e.sales };
  }
  function employeesFor(ds, m) { return ds.employees.map(e => empFlat(ds, e, m)); }

  function derive(ds) {
    const emps = ds.employees, metas = metasOf(ds);
    const depts = metas.map(dm => {
      const es = emps.filter(e => e.dept === dm.name);
      const att = [], late = [], abs = [], lv = [];
      for (let mo = 0; mo < NMONTHS; mo++) {
        att.push(es.length ? +(es.reduce((s, e) => s + attOf(e.m[mo]), 0) / es.length).toFixed(1) : 0);
        late.push(es.reduce((s, e) => s + (e.m[mo] ? +e.m[mo].late || 0 : 0), 0));
        abs.push(es.reduce((s, e) => s + (e.m[mo] ? +e.m[mo].abs || 0 : 0), 0));
        lv.push(es.reduce((s, e) => s + lvOf(e.m[mo]), 0));
      }
      const leaveBal = es.length ? +(es.reduce((s, e) => s + balOf(e, NMONTHS - 1), 0) / es.length).toFixed(1) : 0;
      return { name: dm.name, head: dm.head, color: dm.color, count: es.length, att, late, abs, lv, leaveBal };
    }).filter(d => d.count > 0);
    const orgTrend = [];
    for (let mo = 0; mo < NMONTHS; mo++) orgTrend.push(emps.length ? +(emps.reduce((s, e) => s + attOf(e.m[mo]), 0) / emps.length).toFixed(1) : 0);
    return { depts, orgTrend };
  }
  function kpiFor(ds, m) {
    const es = employeesFor(ds, m), n = es.length || 1;
    return { att: +(es.reduce((s, e) => s + e.att, 0) / n).toFixed(1), emp: es.length, late: es.reduce((s, e) => s + e.late, 0), abs: es.reduce((s, e) => s + e.abs, 0), lv: es.reduce((s, e) => s + e.lv, 0), bal: +(es.reduce((s, e) => s + e.bal, 0) / n).toFixed(1) };
  }

  function statusOf(a) { return a >= 96 ? 'good' : a >= 93.5 ? 'watch' : 'issue'; }
  function sColor(st) { return { good: '#16a34a', watch: '#d97706', issue: '#dc2626' }[st]; }
  function sBg(st) { return { good: '#e9f7ef', watch: '#fdf3e7', issue: '#fdecea' }[st]; }
  function sLabel(st) { return { good: 'On track', watch: 'Watch', issue: 'Needs attention' }[st]; }

  function trendGeo(v, w, h, pad, sel) {
    if (!v.length) v = [0];
    const min = Math.min(...v) - 0.8, max = Math.max(...v) + 0.8, n = v.length, span = (max - min) || 1;
    const xs = i => n > 1 ? pad + i * (w - 2 * pad) / (n - 1) : w / 2, ys = x => h - pad - (x - min) / span * (h - 2 * pad);
    const pts = v.map((val, i) => { const y = +ys(val).toFixed(1); return { x: +xs(i).toFixed(1), y, val, label: MONTHS[i].slice(0, 3), sel: i === sel, labelY: +(y - 12).toFixed(1) }; });
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ');
    const area = line + ' L ' + (+xs(n - 1).toFixed(1)) + ' ' + (h - pad) + ' L ' + (+xs(0).toFixed(1)) + ' ' + (h - pad) + ' Z';
    return { line, area, pts };
  }

  function genEvents(emp, m) {
    const rnd = rng(emp.id * 97 + m * 13 + 7);
    const dim = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m], sb = [4, 0, 0, 3, 5, 1, 3, 6, 2, 4, 0, 2][m];
    const wd = []; for (let d = 1; d <= dim; d++) { const dow = (sb + d - 1) % 7; if (dow !== 0 && dow !== 6) wd.push({ day: d, status: 'present' }); }
    const pick = (n, st) => { let k = 0, g = 0; while (k < n && g < 200) { g++; const i = Math.floor(rnd() * wd.length); if (wd[i] && wd[i].status === 'present') { wd[i].status = st; k++; } } };
    pick(emp.abs, 'absent'); pick(Math.min(emp.lv, 4), 'leave'); pick(emp.late, 'late');
    const col = { late: '#d97706', absent: '#dc2626', leave: '#2f5fe0' }, lab = { late: 'Late arrival', absent: 'Absent · unplanned', leave: 'On approved leave' };
    const mn = MONTHS[m].split(' ')[0];
    return wd.filter(w => w.status !== 'present').sort((a, b) => b.day - a.day).slice(0, 6).map(w => ({ date: mn + ' ' + w.day, color: col[w.status], label: lab[w.status] }));
  }

  // ---- Probation ----
  // Standard 3-month probation. Everything is computed against the REAL current date
  // (new Date()) — NOT the reporting-month selector — so in production the alert flips
  // to "Review due" on its own the day probation ends. Warn 30 days out (~2 months in).
  const PROBATION_MONTHS = 3, PROBATION_WARN = 2, WARN_DAYS = 30, DUE_GRACE_DAYS = 21;
  const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY_MS = 86400000;
  function parseJoined(s) {
    if (s instanceof Date && !isNaN(s)) return { y: s.getFullYear(), mo: s.getMonth() };
    if (!s) return null; s = String(s).trim();
    let m = s.match(/^(\d{4})-(\d{1,2})/); if (m) return { y: +m[1], mo: Math.min(11, Math.max(0, (+m[2]) - 1)) };
    m = s.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/); if (m) { const mi = MON3.findIndex(x => x.toLowerCase() === m[1].slice(0, 3).toLowerCase()); if (mi >= 0) return { y: +m[2], mo: mi }; }
    const d = parseJoinedDate(s); return d ? { y: d.getFullYear(), mo: d.getMonth() } : null;
  }
  function parseJoinedDate(s) {
    if (s instanceof Date) return isNaN(s) ? null : s;
    if (!s) return null; s = String(s).trim(); if (!s) return null;
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) { let a = +m[1], b = +m[2], day, mo; if (a > 12) { day = a; mo = b; } else if (b > 12) { day = b; mo = a; } else { day = a; mo = b; } return new Date(+m[3], mo - 1, day); }
    const j = parseJoined(s); return j ? new Date(j.y, j.mo, 1) : null;
  }
  function formatJoined(s) { const d = parseJoinedDate(s); if (!d) return s || '\u2014'; const hasDay = /^\d{4}-\d{1,2}-\d{1,2}/.test(String(s).trim()); return (hasDay ? d.getDate() + ' ' : '') + MON3[d.getMonth()] + ' ' + d.getFullYear(); }
  function formatDate(d) { return d ? d.getDate() + ' ' + MON3[d.getMonth()] + ' ' + d.getFullYear() : '\u2014'; }
  function addMonths(d, n) { const x = new Date(d.getTime()); const day = x.getDate(); x.setMonth(x.getMonth() + n); if (x.getDate() < day) x.setDate(0); return x; }
  function tenureMonths(joined, refY, refMo) { const j = parseJoined(joined); if (!j) return null; return (refY == null ? new Date().getFullYear() : refY) * 12 + (refMo == null ? new Date().getMonth() : refMo) - j.y * 12 - j.mo; }
  // today defaults to the real current date; pass a Date only for testing
  function probationInfo(joined, today) {
    const j = parseJoinedDate(joined); if (!j) return { state: 'none' };
    today = today || new Date();
    const end = addMonths(j, PROBATION_MONTHS);
    const daysLeft = Math.round((end - today) / DAY_MS);
    const tenureDays = Math.round((today - j) / DAY_MS);
    if (tenureDays < 0) return { state: 'none' };
    const base = { end, endLabel: formatDate(end), daysLeft, tenureDays };
    if (daysLeft <= 0) return { ...base, state: daysLeft > -DUE_GRACE_DAYS ? 'due' : 'passed', overdue: -daysLeft };
    if (daysLeft <= WARN_DAYS) return { ...base, state: 'near' };
    return { ...base, state: 'early' };
  }

  // ---- Birthdays ----
  function genBirthday(id) { const r = rng((id || 1) * 131 + 9); const y = 1986 + Math.floor(r() * 15); const mo = Math.floor(r() * 12); const day = 1 + Math.floor(r() * 28); return y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0'); }
  function birthdayParts(s) { const d = parseJoinedDate(s); return d ? { y: d.getFullYear(), mo: d.getMonth(), day: d.getDate() } : null; }
  function formatBday(s) { const b = birthdayParts(s); return b ? b.day + ' ' + MON3[b.mo] : '\u2014'; }
  function birthdaysInMonth(ds, mo, refYear) {
    refYear = refYear || new Date().getFullYear();
    return ds.employees.map(e => { const b = birthdayParts(e.bday); return b ? { e, b } : null; })
      .filter(x => x && x.b.mo === mo)
      .sort((a, b) => a.b.day - b.b.day)
      .map(x => ({ id: x.e.id, day: x.b.day, mo: x.b.mo, age: refYear - x.b.y }));
  }

  // shared UI context, persisted so it carries across pages
  function getMonth() { try { const v = +localStorage.getItem('pulsehr_month'); return (v >= 0 && v <= NMONTHS - 1) ? v : 5; } catch (e) { return 5; } }
  function setMonth(m) { try { localStorage.setItem('pulsehr_month', m); } catch (e) {} }
  function getEmp() { try { const v = +localStorage.getItem('pulsehr_emp'); return v || null; } catch (e) { return null; } }
  function setEmp(id) { try { localStorage.setItem('pulsehr_emp', id); } catch (e) {} }

  window.AMData = {
    DMETA, PALETTE, NICKS, MONTHS, WORKDAYS, ENTITLE, NMONTHS,
    rng, initials, clone, lvOf, attOf, balOf,
    generateSample, normalize, load, save, isSaved,
    metasOf, deptColor, deptHead, empFlat, employeesFor, derive, kpiFor,
    statusOf, sColor, sBg, sLabel, trendGeo, genEvents,
    PROBATION_MONTHS, PROBATION_WARN, WARN_DAYS, parseJoined, parseJoinedDate, formatJoined, formatDate, tenureMonths, probationInfo,
    genBirthday, birthdayParts, formatBday, birthdaysInMonth,
    getMonth, setMonth, getEmp, setEmp
  };
})();
