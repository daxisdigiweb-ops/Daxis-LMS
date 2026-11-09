/* D-Axis LMS — prototype interactions (no backend, sample data only) */
(function () {
  'use strict';
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

  /* ---------- toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------- router ---------- */
  const TITLES = {
    'admin/dashboard': 'Dashboard', 'admin/courses': 'Courses', 'admin/students': 'Students',
    'admin/student-detail': 'Student detail', 'admin/batches': 'Batches', 'admin/live-classes': 'Live classes',
    'admin/consultations': 'Consultations', 'admin/tests': 'Test builder', 'admin/fees': 'Fees & payments',
    'admin/support': 'Support', 'admin/reports': 'Reports', 'admin/settings': 'Settings'
  };
  const STU_NAV = { 'student/home': 'home', 'student/my-courses': 'my-courses', 'student/course-player': 'my-courses',
    'student/tests': 'tests', 'student/test-player': 'tests', 'student/test-result': 'tests',
    'student/live': 'live', 'student/doubts': 'doubts', 'student/profile': 'profile' };

  function route() {
    let r = (location.hash || '').replace(/^#\//, '');
    if (!r) { location.hash = '#/admin/dashboard'; return; }
    if (!document.querySelector(`[data-screen="${r}"]`)) r = 'admin/dashboard';
    const group = r.split('/')[0];

    $$('.shell').forEach(s => s.classList.remove('active'));
    $('#shell-' + group).classList.add('active');
    $$('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === r));

    // prototype bar sync
    $$('.proto-group').forEach(g => g.classList.toggle('active', g.dataset.group === group));
    $$('.proto-row2').forEach(row => row.classList.toggle('hide', row.dataset.links !== group));
    $$('.proto-link').forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#/' + r));

    // admin chrome
    if (group === 'admin') {
      $('#pageTitle').textContent = TITLES[r] || 'Dashboard';
      const key = r === 'admin/student-detail' ? 'students' : r.split('/')[1];
      $$('.side-link').forEach(l => l.classList.toggle('active', l.dataset.nav === key));
    }
    // student nav active
    if (group === 'student') {
      const k = STU_NAV[r];
      $$('.stu-link').forEach(l => l.classList.toggle('active', l.dataset.nav === k));
    }
    // body hook for route-specific CSS
    document.body.className = document.body.className.replace(/\broute-\S+/g, '').trim();
    document.body.classList.add('route-' + r.replace('/', '-'));

    closeAllFloaters();
    window.scrollTo(0, 0);
    if (r === 'student/test-player') initPalette();
    if (r === 'admin/dashboard') renderChart();
  }

  function closeAllFloaters() {
    closeDrawers();
    $$('.row-menu.open').forEach(m => m.classList.remove('open'));
    $('#instMenu').classList.remove('open');
    $('#shell-admin').classList.remove('nav-open');
    $('#paletteCard') && $('#paletteCard').classList.remove('open');
  }

  /* ---------- drawers ---------- */
  function openDrawer(id) { $('#overlay').classList.add('show'); $('#drawer-' + id).classList.add('open'); }
  function closeDrawers() { $('#overlay').classList.remove('show'); $$('.drawer.open').forEach(d => d.classList.remove('open')); }

  /* ---------- revenue chart (inline SVG) ---------- */
  function renderChart() {
    const box = $('#revChart');
    if (!box || box.dataset.done) return;
    box.dataset.done = '1';
    const data = [2.90, 3.40, 3.15, 4.05, 4.40, 4.82];      // Rs lakh
    const labels = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
    const W = 600, H = 250, L = 46, R = 14, T = 18, B = 34, MAX = 5;
    const X = i => L + i * ((W - L - R) / (labels.length - 1));
    const Y = v => T + (H - T - B) * (1 - v / MAX);
    let grid = '';
    for (let g = 0; g <= MAX; g++) {
      grid += `<line x1="${L}" y1="${Y(g)}" x2="${W - R}" y2="${Y(g)}" stroke="${g === 0 ? '#DDE1EA' : '#EEF0F4'}" stroke-width="1"/>
               <text x="${L - 8}" y="${Y(g) + 3.5}" text-anchor="end" font-size="10" fill="#9AA1B5" font-weight="600">${g}L</text>`;
    }
    const pts = data.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
    const dots = data.map((v, i) =>
      `<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="#fff" stroke="#D93C3C" stroke-width="2.5"/>
       <text x="${X(i)}" y="${Y(v) - 10}" text-anchor="middle" font-size="10" fill="#454E60" font-weight="700">${v.toFixed(2)}</text>`).join('');
    const xl = labels.map((l, i) => `<text x="${X(i)}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="#7A8299" font-weight="600">${l}</text>`).join('');
    box.innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue chart, last 6 months">
        <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#D93C3C" stop-opacity=".18"/><stop offset="1" stop-color="#D93C3C" stop-opacity="0"/>
        </linearGradient></defs>
        ${grid}
        <path d="M${L},${Y(0)} L${pts.replace(/ /g, ' L')} L${X(5)},${Y(0)} Z" fill="url(#rg)"/>
        <polyline points="${pts}" fill="none" stroke="#D93C3C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        ${dots}${xl}
      </svg>`;
  }

  /* ---------- calendar (November 2026, Mon-first) ---------- */
  function renderCalendar() {
    const grid = $('#calGrid');
    if (!grid || grid.dataset.done) return;
    grid.dataset.done = '1';
    const ev = {
      2: [['ev-blue', 'Economy · 6 PM']], 4: [['ev-blue', 'Geography · 6 PM']],
      6: [['ev-green', 'NEET Bio · 7 AM']], 7: [['ev-red', 'Polity · 6 PM']],
      8: [['ev-blue', 'Monsoon · 7 AM']], 9: [['ev-purple', '1857 Revolt · 6 PM']],
      11: [['ev-green', 'Genetics · 7 AM']], 13: [['ev-red', 'Federalism · 6 PM']],
      14: [['ev-blue', 'SSC Quant · 5 PM']], 16: [['ev-purple', 'Ethics · 6 PM']],
      18: [['ev-red', 'Polity · 6 PM'], ['ev-green', 'NEET Bio · 7 AM']],
      20: [['ev-blue', 'Geography · 6 PM']], 24: [['ev-green', 'CSAT · 6 PM']],
      27: [['ev-purple', 'History · 6 PM']]
    };
    const dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let html = dows.map(d => `<div class="cal-dow">${d}</div>`).join('');
    // Nov 1 2026 is a Sunday → first row starts Mon Oct 26
    const cells = [];
    for (let i = 26; i <= 31; i++) cells.push({ d: i, pad: true });
    for (let i = 1; i <= 30; i++) cells.push({ d: i, pad: false });
    for (let i = 1; i <= 6; i++) cells.push({ d: i, pad: true });
    html += cells.map(c => {
      const today = !c.pad && c.d === 7;
      const events = !c.pad && ev[c.d] ? ev[c.d] : [];
      const show = events.slice(0, 2).map(e => `<div class="cal-ev ${e[0]}" title="${e[1]}">${e[1]}</div>`).join('');
      const more = events.length > 2 ? `<div class="cal-more">+${events.length - 2} more</div>` : '';
      return `<div class="cal-cell${c.pad ? ' pad' : ''}${today ? ' today' : ''}"><span class="d">${c.d}</span>${show}${more}</div>`;
    }).join('');
    grid.innerHTML = html;
  }

  /* ---------- test builder presets ---------- */
  const PRESETS = {
    upsc: { name: 'UPSC Prelims', plus: '+2', minus: '\u22120.66', sections: [['GS Paper I', 100, 120]], neg: '\u22120.66 per wrong answer' },
    neet: { name: 'NEET', plus: '+4', minus: '\u22121', sections: [['Physics', 45, 45], ['Chemistry', 45, 45], ['Botany', 45, 45], ['Zoology', 45, 45]], neg: '\u22121 per wrong answer' },
    jee: { name: 'JEE Main', plus: '+4', minus: '\u22121', sections: [['Physics', 25, 60], ['Chemistry', 25, 60], ['Mathematics', 25, 60]], neg: '\u22121 per wrong answer' },
    ssc: { name: 'SSC CGL', plus: '+2', minus: '\u22120.50', sections: [['General Intelligence', 25, 15], ['General Awareness', 25, 15], ['Quantitative Aptitude', 25, 15], ['English Comprehension', 25, 15]], neg: '\u22120.50 per wrong answer' },
    custom: { name: 'Custom', plus: '+2', minus: '\u22120.66', sections: [['Section A', 50, 60]], neg: '\u22120.66 per wrong answer' }
  };
  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    const qs = p.sections.reduce((a, s) => a + s[1], 0);
    const mins = p.sections.reduce((a, s) => a + s[2], 0);
    const per = parseFloat(p.plus.slice(1));
    $('#sectionList').innerHTML = p.sections.map(s =>
      `<div class="sect-row"><span class="sect-name">${s[0]}</span>
        <span class="sect-chip">${s[1]} questions</span><span class="sect-chip">${s[2]} min</span>
        <span class="sect-meta" style="flex:1"></span>
        <button class="kebab" data-toast="Edit section (prototype)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg></button></div>`).join('');
    $('#sumPattern').textContent = p.name;
    $('#sumSections').textContent = p.sections.length;
    $('#sumQuestions').textContent = qs;
    $('#sumMarks').textContent = qs * per;
    $('#sumDuration').textContent = `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
    $('#sumNeg').textContent = p.neg;
    $('#qCountSub').textContent = `Showing 6 of ${qs} picked from the question bank`;
    $$('[data-mk-plus]').forEach(e => e.textContent = p.plus);
    $$('[data-mk-minus]').forEach(e => e.innerHTML = p.minus.replace('-', '&minus;'));
  }

  /* ---------- test player palette ---------- */
  const N = 100;
  const state = new Array(N + 1).fill('nv');
  const answers = {};
  let cur = 14, paletteInit = false;
  function initPalette() {
    if (paletteInit) return;
    paletteInit = true;
    for (let i = 1; i <= 8; i++) { state[i] = 'an'; answers[i] = i % 4; }
    state[9] = 'na'; state[10] = 'na'; state[11] = 'mk'; state[12] = 'am'; answers[12] = 2; state[13] = 'na';
    const grid = $('#palGrid');
    grid.innerHTML = Array.from({ length: N }, (_, i) => `<button class="pal nv" data-q="${i + 1}">${i + 1}</button>`).join('');
    grid.addEventListener('click', e => {
      const b = e.target.closest('.pal'); if (!b) return;
      jump(parseInt(b.dataset.q, 10));
    });
    paint();
    // countdown
    let secs = 1 * 3600 + 42 * 60 + 36;
    setInterval(() => {
      secs = Math.max(0, secs - 1);
      const h = String(Math.floor(secs / 3600)).padStart(2, '0'),
        m = String(Math.floor(secs % 3600 / 60)).padStart(2, '0'),
        s = String(secs % 60).padStart(2, '0');
      const t = `${h}:${m}:${s}`;
      const el = $('#tpTimerTxt'); if (el) el.textContent = t;
      $$('.tp-mob-time').forEach(e => e.textContent = t);
    }, 1000);
    $('#btnSave').addEventListener('click', () => { saveCur(false); next(); });
    $('#btnMark').addEventListener('click', () => { saveCur(true); next(); });
    $('#btnClear').addEventListener('click', () => {
      delete answers[cur];
      if (state[cur] === 'an' || state[cur] === 'am') state[cur] = 'na';
      syncOpts(); paint(); toast('Response cleared');
    });
  }
  function selectedOpt() { const r = $('#optList input:checked'); return r ? parseInt(r.value, 10) : undefined; }
  function saveCur(mark) {
    const sel = selectedOpt();
    if (sel !== undefined) { answers[cur] = sel; state[cur] = mark ? 'am' : 'an'; }
    else { state[cur] = mark ? 'mk' : (state[cur] === 'nv' ? 'na' : state[cur]); }
  }
  function next() {
    paint();
    if (cur >= N) { toast('You are on the last question'); jump(N); return; }
    jump(cur + 1);
  }
  function jump(q) {
    if (state[cur] === 'nv') state[cur] = 'na';
    cur = q; $('#qNum').textContent = q;
    syncOpts(); paint();
    $('#paletteCard').classList.remove('open');
  }
  function syncOpts() {
    $$('#optList input').forEach(r => { r.checked = answers[cur] === parseInt(r.value, 10); });
  }
  function paint() {
    $$('#palGrid .pal').forEach(b => {
      const q = parseInt(b.dataset.q, 10);
      b.className = 'pal ' + state[q] + (q === cur ? ' cur' : '');
    });
  }

  /* ---------- consultation booking ---------- */
  function buildBooking() {
    const strip = $('#dateStrip');
    if (!strip || strip.dataset.done) return;
    strip.dataset.done = '1';
    const days = [];
    const start = new Date(2026, 10, 8); // Sun 8 Nov 2026
    for (let i = 0; i < 10; i++) days.push(new Date(start.getTime() + i * 864e5));
    const DW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    strip.innerHTML = days.map(d =>
      `<button class="date-chip" data-label="${DW[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}">
        <div class="dw">${DW[d.getDay()]}</div><div class="dm">${d.getDate()}</div><div class="dw">${MO[d.getMonth()]}</div></button>`).join('');
    const slots = ['10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM'];
    const off = ['11:00 AM', '05:30 PM'];
    $('#slotGrid').innerHTML = slots.map(s => `<button class="slot${off.includes(s) ? ' off' : ''}" ${off.includes(s) ? 'disabled' : ''}>${s}</button>`).join('');

    strip.addEventListener('click', e => {
      const c = e.target.closest('.date-chip'); if (!c) return;
      $$('.date-chip', strip).forEach(x => x.classList.remove('sel')); c.classList.add('sel');
      $('#sumDate').textContent = c.dataset.label; $('#sumDate').style.color = 'inherit';
      maybeEnable();
    });
    $('#slotGrid').addEventListener('click', e => {
      const s = e.target.closest('.slot'); if (!s || s.classList.contains('off')) return;
      $$('#slotGrid .slot').forEach(x => x.classList.remove('sel')); s.classList.add('sel');
      $('#sumTime').textContent = s.textContent + ' IST'; $('#sumTime').style.color = 'inherit';
      maybeEnable();
    });
    $$('input[name="stype"]').forEach(r => r.addEventListener('change', () => {
      const sel = $('input[name="stype"]:checked');
      $('#sumType').textContent = sel.value;
      $('#sumDur').textContent = sel.dataset.dur;
      $('#sumPrice').textContent = 'Rs ' + Number(sel.dataset.price).toLocaleString('en-IN');
    }));
    $('#payConfirm').addEventListener('click', () => {
      if ($('#payConfirm').classList.contains('disabled')) { toast('Select a date and time first'); return; }
      location.hash = '#/public/checkout';
    });
  }
  function maybeEnable() {
    if ($('.date-chip.sel') && $('#slotGrid .slot.sel')) {
      const b = $('#payConfirm');
      b.classList.remove('disabled'); b.removeAttribute('data-toast');
      b.textContent = 'Pay ' + $('#sumPrice').textContent + ' and confirm';
    }
  }

  /* ---------- progress rings ---------- */
  function setRing(sel, pct, c) {
    const el = $(sel); if (el) el.style.strokeDashoffset = (c * (1 - pct)).toFixed(1);
  }

  /* ---------- global click delegation ---------- */
  document.addEventListener('click', e => {
    const t = e.target;

    const dt = t.closest('[data-toast]');
    if (dt) toast(dt.dataset.toast.replace(/&amp;/g, '&'));

    const tl = t.closest('[data-toast-link]');
    if (tl) { e.preventDefault(); toast('Prototype — this page is not part of the tour'); }

    const od = t.closest('[data-open-drawer]');
    if (od) openDrawer(od.dataset.openDrawer);

    if (t.closest('[data-close-drawer]')) closeDrawers();
    if (t.id === 'overlay') closeDrawers();

    const kb = t.closest('.kebab');
    if (kb && kb.parentElement.classList.contains('row-menu-wrap')) {
      const m = kb.parentElement.querySelector('.row-menu');
      const was = m.classList.contains('open');
      $$('.row-menu.open').forEach(x => x.classList.remove('open'));
      if (!was) m.classList.add('open');
    } else if (!t.closest('.row-menu')) {
      $$('.row-menu.open').forEach(x => x.classList.remove('open'));
    }

    const ah = t.closest('.acc-head');
    if (ah) ah.parentElement.classList.toggle('open');

    const tab = t.closest('[data-tabs] .tab');
    if (tab) {
      const wrap = tab.closest('.card') || tab.parentElement.parentElement;
      $$('.tab', tab.parentElement).forEach(x => x.classList.toggle('active', x === tab));
      $$(':scope > .tab-pane', wrap).forEach(p => p.classList.toggle('active', p.dataset.pane === tab.dataset.tab));
    }

    const seg = t.closest('#calViewSeg button');
    if (seg) {
      $$('#calViewSeg button').forEach(b => b.classList.toggle('active', b === seg));
      $('#calWrap').classList.toggle('hide', seg.dataset.view !== 'calendar');
      $('#calList').classList.toggle('hide', seg.dataset.view !== 'list');
    }
    const pl = t.closest('#platformSeg button');
    if (pl) $$('#platformSeg button').forEach(b => b.classList.toggle('active', b === pl));

    const rf = t.closest('#revFilter button');
    if (rf) {
      $$('#revFilter button').forEach(b => b.classList.toggle('active', b === rf));
      $$('#revList .rev-item').forEach(it => it.style.display = (rf.dataset.f === 'all' || it.dataset.state === rf.dataset.f) ? '' : 'none');
    }
  });

  document.addEventListener('change', e => {
    if (e.target.id === 'patternPreset') applyPreset(e.target.value);
    if (e.target.id === 'recurringChk') $('#recurringOpt').classList.toggle('hide', !e.target.checked);
  });

  /* ---------- proto bar group switch ---------- */
  $$('.proto-group').forEach(g => g.addEventListener('click', () => {
    const grp = g.dataset.group;
    const first = { admin: '#/admin/dashboard', student: '#/student/home', public: '#/public/course' }[grp];
    if (location.hash === first) route(); else location.hash = first;
  }));

  /* ---------- institute switcher ---------- */
  $('#instBtn').addEventListener('click', e => { e.stopPropagation(); $('#instMenu').classList.toggle('open'); });
  $$('.inst-opt').forEach(o => o.addEventListener('click', () => {
    $$('.inst-opt').forEach(x => x.classList.toggle('active', x === o));
    $('#instName').textContent = o.dataset.name;
    $('#instSub').textContent = o.dataset.sub;
    $('#instLogo').textContent = o.dataset.logo;
    $('#greetInst').textContent = o.dataset.name;
    $('#instMenu').classList.remove('open');
    toast('Switched to ' + o.dataset.name + ' (sample data stays the same)');
  }));
  document.addEventListener('click', e => { if (!e.target.closest('.inst-switch')) $('#instMenu').classList.remove('open'); });

  /* ---------- hamburger ---------- */
  $('#hamburger').addEventListener('click', () => $('#shell-admin').classList.toggle('nav-open'));
  $('#sideOverlay').addEventListener('click', () => $('#shell-admin').classList.remove('nav-open'));

  /* ---------- palette bottom sheet ---------- */
  const palOpen = $('#palOpen'), palClose = $('#palClose');
  if (palOpen) palOpen.addEventListener('click', () => $('#paletteCard').classList.add('open'));
  if (palClose) palClose.addEventListener('click', () => $('#paletteCard').classList.remove('open'));

  /* ---------- coupon ---------- */
  const cA = $('#couponApply'), cR = $('#couponRemove');
  if (cA) cA.addEventListener('click', () => {
    const v = $('#couponInput').value.trim().toUpperCase();
    if (v !== 'PREP500') { toast('Coupon not valid for these items'); return; }
    $('#couponBox').classList.add('hide'); $('#couponDone').classList.remove('hide');
    $('#discRow').style.display = ''; $('#coTotal').textContent = 'Rs 6,487.64';
    toast('PREP500 applied — Rs 500 off');
  });
  if (cR) cR.addEventListener('click', () => {
    $('#couponBox').classList.remove('hide'); $('#couponDone').classList.add('hide');
    $('#discRow').style.display = 'none'; $('#coTotal').textContent = 'Rs 7,077.64';
    toast('Coupon removed');
  });

  /* ---------- preview scroll ---------- */
  const pv = $('#previewBtn');
  if (pv) pv.addEventListener('click', () => { const c = $('#curriculum'); c.scrollIntoView({ behavior: 'smooth' }); });

  /* ---------- search inputs → toast on Enter (prototype) ---------- */
  $$('[data-toast-input] input, .search-box .input').forEach(i => i.addEventListener('keydown', e => {
    if (e.key === 'Enter' && i.value.trim()) toast('Search is visual only in this prototype');
  }));

  /* ---------- boot ---------- */
  window.addEventListener('hashchange', route);
  renderCalendar();
  applyPreset('upsc');
  buildBooking();
  setRing('#ringHome', 0.62, 238.8);
  setRing('#ringResult', 0.56, 289);
  // coupon starts applied
  if ($('#couponBox')) { $('#couponBox').classList.add('hide'); $('#couponDone').classList.remove('hide'); }
  route();
})();
