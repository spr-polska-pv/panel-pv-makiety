/* Wspólne widoki makiet: lista instalacji, raporty, WhatsApp, panel szczegółów.
   Wygląd ustawia każdy wariant przez zmienne CSS (--w-*) w swoim pliku. */
(function () {
  const PV = window.PV;
  const P = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    warn: '<path d="M12 8v5"/><path d="M12 16.5v.5"/>',
    bolt: '<path d="M13 3 5 13.5h6l-1 7.5 8-10.5h-6z"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2"/>',
    question: '<path d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6v.5"/><path d="M12 17v.4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M22 11v2"/><path d="M7 10.5v3M10.5 10.5v3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    back: '<path d="m15 6-6 6 6 6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',
    download: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
    chat: '<path d="M4 19.5 5.3 15A8 8 0 1 1 9 18.7z"/><path d="M9 10.5c.4 1.8 2 3.4 4 4l1.2-1.2 2 .8-.6 1.8c-3.7.2-7.4-3.5-7.2-7.2l1.8-.6.8 2z"/>',
    map: '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5z"/><path d="M9 4v13M15 6.5v13"/>',
    server: '<rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/><path d="M8 7.5h.01M8 16.5h.01"/>',
    inbox: '<path d="M4 13 6.5 5h11L20 13v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
    send: '<path d="M4 12 20 4l-6 16-3-7z"/><path d="m11 13 9-9"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  };
  const icon = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

  const STATUS = {
    fault:  { label: 'Awaria', short: 'Awaria', hex: '#D63B2F', icon: 'bolt', rank: 0, hint: 'Alarm z portalu albo zero produkcji w dzień' },
    check:  { label: 'Do sprawdzenia', short: 'Do sprawdzenia', hex: '#E3A008', icon: 'warn', rank: 1, hint: 'Poniżej 70% oczekiwanej produkcji przez 3 dni' },
    nodata: { label: 'Brak danych', short: 'Brak danych', hex: '#8A8F9C', icon: 'clock', rank: 2, hint: 'Brak odczytu ponad 2 godziny w dzień' },
    nokwp:  { label: 'Brak mocy kWp', short: 'Brak kWp', hex: '#6B5FB5', icon: 'question', rank: 3, hint: 'Portal zwraca 0 kWp, wpisz moc w panelu admina' },
    ok:     { label: 'OK', short: 'OK', hex: '#2E9D5B', icon: 'check', rank: 4, hint: 'Produkcja zgodna z oczekiwaną' },
  };
  const ORDER = ['ok', 'check', 'fault', 'nodata', 'nokwp'];
  const SEVERITY = ['fault', 'check', 'nodata', 'nokwp'];

  const nf = (d) => new Intl.NumberFormat('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = (v, d = 2) => (v == null ? '–' : nf(d).format(v));
  const fmtDate = (iso) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
  const byId = Object.fromEntries(PV.installations.map((x) => [x.id, x]));
  const openAlerts = () => PV.alerts.filter((a) => !a.checked);

  const badge = (s, withLabel = true) => {
    const m = STATUS[s];
    return `<span class="w-st"><span class="w-dot" style="background:${m.hex}">${icon(m.icon)}</span>${withLabel ? m.short : `<span class="w-sr">${m.label}</span>`}</span>`;
  };
  const prodBar = (pct, status) => {
    if (pct == null) return '<span class="w-dim">–</span>';
    const max = 130, w = Math.min(pct, max) / max * 100;
    const col = status === 'fault' ? STATUS.fault.hex : pct < 70 ? STATUS.check.hex : 'var(--w-brand)';
    return `<span class="w-prod"><b>${pct}%</b><span class="w-track"><span style="width:${w}%;background:${col}"></span><i style="left:${70 / max * 100}%"></i><i class="t100" style="left:${100 / max * 100}%"></i></span></span>`;
  };
  const logo = (cls = 'w-logo') => `<svg class="${cls}" viewBox="0 0 40 40" aria-hidden="true"><g fill="#E0322A">${Array.from({ length: 14 }, (_, i) => `<path d="M20 1.5 22 9h-4z" transform="rotate(${i * 360 / 14} 20 20)"/>`).join('')}</g><circle cx="20" cy="20" r="10.5" fill="#F5D20F"/></svg>`;

  function toast(msg) {
    let t = document.querySelector('.w-toast');
    if (!t) { t = document.createElement('div'); t.className = 'w-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.innerHTML = icon('check') + msg; t.classList.add('on');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
  }

  // Dzienna produkcja instalacji, 30 dni (zgodna z % z listy)
  function series(x) {
    const r = PV.rng(x.id * 97 + 3), wr = PV.rng(777), k = x.kWpTrue, out = [];
    for (let d = 30; d >= 1; d--) {
      const dt = new Date(2026, 11, 11 - d), per = dt.getMonth() === 10 ? 0.95 : 0.55, w = 0.4 + wr() * 1.05;
      out.push({ date: `${dt.getDate()}.${String(dt.getMonth() + 1).padStart(2, '0')}`, exp: k * per, raw: k * per * w * (0.9 + r() * 0.15) });
    }
    const last = out.slice(-7), t = (x.pct ?? 95) / 100;
    const f = t * last.reduce((a, v) => a + v.exp, 0) / last.reduce((a, v) => a + v.raw, 0);
    out.forEach((v, i) => (v.act = i >= 23 ? v.raw * f : v.raw));
    if (x.status === 'fault') out[29].act = 0;
    return out;
  }

  // Prosty wykres słupkowy z linią oczekiwaną (SVG jako tekst)
  function barsSvg(data, { w = 520, h = 140, bar = 'var(--w-brand)', line = 'var(--w-text)', label = 'Produkcja dzienna' } = {}) {
    const max = Math.max(...data.map((d) => Math.max(d.act, d.exp))) * 1.1 || 1;
    const n = data.length, band = w / n, bw = Math.min(14, band * 0.62);
    const y = (v) => h - 18 - v / max * (h - 26);
    let s = `<svg class="w-bars" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">`;
    s += `<line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" stroke="var(--w-line)"/>`;
    data.forEach((d, i) => {
      const x = band * i + band / 2, hh = Math.max(0, y(0) - y(d.act)), r = Math.min(3, hh);
      s += `<path d="M${x - bw / 2},${y(0)}V${y(0) - hh + r}Q${x - bw / 2},${y(0) - hh} ${x - bw / 2 + r},${y(0) - hh}H${x + bw / 2 - r}Q${x + bw / 2},${y(0) - hh} ${x + bw / 2},${y(0) - hh + r}V${y(0)}Z" fill="${bar}"><title>${d.date || d.m}: ${fmt(d.act, 0)} (oczekiwana ${fmt(d.exp, 0)})</title></path>`;
    });
    let p = '';
    data.forEach((d, i) => { const a = band * i, b = a + band; p += (i ? `L${a},${y(d.exp)}` : `M${a},${y(d.exp)}`) + `L${b},${y(d.exp)}`; });
    s += `<path d="${p}" fill="none" stroke="${line}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
    [0, Math.floor(n / 2), n - 1].forEach((i) => { s += `<text x="${band * i + band / 2}" y="${h - 3}" text-anchor="middle">${data[i].date || data[i].m}</text>`; });
    return s + '</svg>';
  }

  /* ---------- Panel szczegółów instalacji (wysuwany z prawej) ---------- */
  function drawer(id) {
    const x = byId[id], S = STATUS[x.status], al = PV.alerts.find((a) => a.inst === x.id && !a.checked);
    let d = document.querySelector('.w-drawer');
    if (!d) {
      d = document.createElement('div'); d.className = 'w-drawer';
      d.innerHTML = '<div class="w-drawer-bg" data-close></div><aside class="w-drawer-in" role="dialog" aria-modal="true" aria-labelledby="w-dr-h"></aside>';
      document.body.append(d);
      d.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) close();
        const act = e.target.closest('[data-act]'); if (!act) return;
        if (act.dataset.act === 'wa') toast('Wysłano do grupy Serwis SPR na WhatsApp');
        if (act.dataset.act === 'pdf') toast('Raport dla klienta generuje się, pojawi się w Raportach');
        if (act.dataset.act === 'done') { const a = PV.alerts.find((v) => v.id === +act.dataset.id); a.checked = { note: 'Sprawdzone z panelu szczegółów.', by: 'M. Wiśniewski', at: '11.12, 11:20' }; toast('Alert oznaczony jako sprawdzony'); close(); document.dispatchEvent(new CustomEvent('pv:changed')); }
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    }
    function close() { d.classList.remove('on'); }
    const s = series(x), sum7 = s.slice(-7).reduce((a, v) => a + v.act, 0);
    d.querySelector('.w-drawer-in').innerHTML = `
      <header class="w-dr-head"><div><p class="w-dim">${x.producer}, ${x.place}</p><h2 id="w-dr-h">${x.name}</h2></div>
        <button class="w-iconbtn" data-close aria-label="Zamknij">${icon('x')}</button></header>
      <div class="w-dr-status" style="--c:${S.hex}">${badge(x.status)}<p>${al ? al.reason : S.hint}</p></div>
      <dl class="w-dr-grid">
        <div><dt>Moc bieżąca</dt><dd>${fmt(x.power)} kW</dd></div>
        <div><dt>Produkcja dzisiaj</dt><dd>${fmt(x.today)} kWh</dd></div>
        <div><dt>Względem oczekiwanej, 7 dni</dt><dd>${x.pct == null ? '–' : x.pct + '%'}</dd></div>
        <div><dt>Ostatnie 7 dni</dt><dd>${fmt(sum7, 0)} kWh</dd></div>
        <div><dt>Moc instalacji</dt><dd>${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak'}</dd></div>
        <div><dt>Ostatni odczyt</dt><dd>${x.last}</dd></div>
      </dl>
      <h3 class="w-dr-h3">Ostatnie 30 dni</h3>
      <p class="w-dim w-small">Słupki: produkcja w kWh. Linia przerywana: oczekiwana według PVGIS.</p>
      ${barsSvg(s, { w: 420, h: 130 })}
      <div class="w-dr-actions">
        <button class="w-btn w-btn-pri" data-act="wa">${icon('chat')}Wyślij do serwisu na WhatsApp</button>
        ${al ? `<button class="w-btn" data-act="done" data-id="${al.id}">${icon('check')}Oznacz jako sprawdzone</button>` : ''}
        <button class="w-btn" data-act="pdf">${icon('file')}Raport dla klienta (PDF)</button>
      </div>`;
    requestAnimationFrame(() => d.classList.add('on'));
    d.querySelector('[data-close].w-iconbtn').focus();
  }

  /* ---------- Lista instalacji ---------- */
  function installList(el, opt = {}) {
    const D = PV.installations;
    const st = Object.assign({ q: '', producer: '', status: '', sort: 'status', dir: 1, page: 1, per: opt.per || 10 }, opt.state || {});
    const COLS = [['status', 'Status'], ['name', 'Nazwa instalacji'], ['producer', 'Producent'], ['connected', 'Podłączona'], ['kWp', 'Moc (kWp)', 1],
      ['battery', 'Akumu&shy;lator'], ['power', 'Moc bieżąca (kW)', 1], ['specific', 'Energia właściwa (kWh/kWp)', 1], ['today', 'Dzisiaj (kWh)', 1],
      ['cumulative', 'Uzysk skumulowany (kWh)', 1], ['pct', 'Względem oczekiwanej', 1]];
    el.innerHTML = `<div class="w-filters">
        <label class="w-search"><span class="w-sr">Szukaj instalacji</span>${icon('search')}<input class="w-input" type="search" placeholder="Szukaj po nazwie lub miejscowości" data-f="q"></label>
        <div class="w-seg" role="group" aria-label="Producent">${['', 'Huawei', 'Deye', 'Solplanet'].map((p) => `<button type="button" data-p="${p}">${p || 'Wszyscy'}</button>`).join('')}</div>
        <label class="w-sr" for="w-stsel">Status</label>
        <select class="w-input w-select" id="w-stsel" data-f="status"><option value="">Wszystkie statusy</option>${ORDER.map((s) => `<option value="${s}">${STATUS[s].label}</option>`).join('')}</select>
        <button type="button" class="w-link" data-reset>Wyczyść filtry</button>
        <span class="w-grow"></span>
        <button type="button" class="w-btn" data-export>${icon('download')}Eksport do Excela</button>
      </div>
      <div class="w-tblwrap"><table class="w-tbl"><thead><tr></tr></thead><tbody></tbody></table></div>
      <ul class="w-cards"></ul>
      <div class="w-empty" hidden><b>Żadna instalacja nie pasuje do filtrów</b>Zmień wyszukiwaną frazę albo wyczyść filtry.</div>
      <div class="w-tfoot"><span class="w-dim" data-total></span><div class="w-pager"></div>
        <label class="w-perpage">Wierszy na stronę <select class="w-input w-select" data-f="per"><option>10</option><option>25</option><option>50</option></select></label></div>`;
    const $ = (s) => el.querySelector(s);
    $('[data-f="per"]').value = st.per;
    const val = (x, k) => k === 'status' ? STATUS[x.status].rank * 1000 + (x.pct ?? 999) : k === 'battery' ? +x.battery : ['name', 'producer', 'connected'].includes(k) ? x[k] : x[k];
    function render() {
      el.querySelectorAll('[data-p]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === st.producer)));
      $('[data-f="status"]').value = st.status;
      const q = st.q.trim().toLowerCase();
      const rows = D.filter((x) => (!st.producer || x.producer === st.producer) && (!st.status || x.status === st.status) && (!q || x.name.toLowerCase().includes(q)))
        .sort((a, b) => { const va = val(a, st.sort), vb = val(b, st.sort); if (va == null || vb == null) return (va == null) - (vb == null); return (va > vb ? 1 : va < vb ? -1 : 0) * st.dir; });
      $('thead tr').innerHTML = COLS.map(([k, l, n]) => `<th class="${n ? 'w-num' : ''}" ${st.sort === k ? `aria-sort="${st.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-k="${k}">${l}${st.sort === k ? `<span>${st.dir > 0 ? '▲' : '▼'}</span>` : ''}</button></th>`).join('');
      const pages = Math.max(1, Math.ceil(rows.length / st.per)); st.page = Math.min(st.page, pages);
      const sl = rows.slice((st.page - 1) * st.per, st.page * st.per);
      $('tbody').innerHTML = sl.map((x) => `<tr data-id="${x.id}" tabindex="0">
        <td>${badge(x.status)}</td><td class="w-name"><b>${x.name}</b>${x.status === 'nodata' ? `<small>Ostatni odczyt: ${x.last}</small>` : ''}</td>
        <td>${x.producer}</td><td>${fmtDate(x.connected)}</td><td class="w-num">${x.kWp ? fmt(x.kWp) : '<span class="w-dim">brak</span>'}</td>
        <td>${x.battery ? `<span class="w-batt" title="Akumulator">${icon('battery')}</span><span class="w-sr">tak</span>` : '<span class="w-dim">–</span>'}</td>
        <td class="w-num">${fmt(x.power)}</td><td class="w-num">${fmt(x.specific)}</td><td class="w-num">${fmt(x.today)}</td>
        <td class="w-num">${fmt(x.cumulative, 1)}</td><td class="w-num">${prodBar(x.pct, x.status)}</td></tr>`).join('');
      $('.w-cards').innerHTML = sl.map((x) => `<li><button type="button" class="w-card" data-id="${x.id}" style="--c:${STATUS[x.status].hex}">
        <span class="w-card-n">${x.name}</span><span class="w-card-p">${x.power == null ? '–' : fmt(x.power, 1) + ' kW'}</span>
        <span class="w-card-s">${x.producer}, ${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak mocy kWp'}</span>
        <span class="w-card-b">${badge(x.status)}${prodBar(x.pct, x.status)}</span></button></li>`).join('');
      $('.w-empty').hidden = rows.length > 0;
      $('[data-total]').textContent = `Razem: ${rows.length} z ${D.length}`;
      const p = st.page, nums = [];
      for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - p) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
      $('.w-pager').innerHTML = `<button type="button" data-pg="${p - 1}" ${p === 1 ? 'disabled' : ''} aria-label="Poprzednia strona">‹</button>` +
        nums.map((n) => n === '…' ? '<span>…</span>' : `<button type="button" data-pg="${n}" ${n === p ? 'aria-current="page"' : ''}>${n}</button>`).join('') +
        `<button type="button" data-pg="${p + 1}" ${p === pages ? 'disabled' : ''} aria-label="Następna strona">›</button>`;
    }
    el.addEventListener('click', (e) => {
      const t = e.target;
      const k = t.closest('[data-k]'); if (k) { const v = k.dataset.k; if (st.sort === v) st.dir *= -1; else { st.sort = v; st.dir = ['name', 'producer', 'status'].includes(v) ? 1 : -1; } render(); return; }
      const pb = t.closest('[data-p]'); if (pb) { st.producer = pb.dataset.p; st.page = 1; render(); return; }
      const pg = t.closest('[data-pg]'); if (pg && !pg.disabled) { st.page = +pg.dataset.pg; render(); return; }
      if (t.closest('[data-reset]')) { Object.assign(st, { q: '', producer: '', status: '', page: 1 }); $('[data-f="q"]').value = ''; render(); return; }
      if (t.closest('[data-export]')) { toast('Eksport gotowy: instalacje.xlsx'); return; }
      const row = t.closest('[data-id]'); if (row) (opt.onOpen || drawer)(+row.dataset.id);
    });
    el.addEventListener('keydown', (e) => { const row = e.target.closest('tr[data-id]'); if (row && e.key === 'Enter') (opt.onOpen || drawer)(+row.dataset.id); });
    el.addEventListener('input', (e) => { if (e.target.dataset.f === 'q') { st.q = e.target.value; st.page = 1; render(); } });
    el.addEventListener('change', (e) => { const f = e.target.dataset.f; if (f === 'status') st.status = e.target.value; if (f === 'per') st.per = +e.target.value; st.page = 1; render(); });
    render();
    return { setStatus(s) { st.status = s; st.page = 1; render(); }, render };
  }

  /* ---------- Raporty ---------- */
  const REPORT_TYPES = [
    { id: 'week', name: 'Tygodniowy dla nadzoru', who: 'Nadzór prac', desc: 'Alerty z tygodnia, reakcje serwisu, instalacje poniżej progu.' },
    { id: 'month', name: 'Miesięczny dla właściciela', who: 'Właściciel', desc: 'Produkcja wszystkich instalacji względem oczekiwanej, wartość energii, najsłabsze instalacje.' },
    { id: 'alerts', name: 'Alerty i czas reakcji', who: 'Nadzór prac, serwis', desc: 'Każdy alert: kiedy powstał, kto i kiedy sprawdził, notatka.' },
    { id: 'client', name: 'Raport dla klienta', who: 'Klient instalacji', desc: 'Jedna instalacja: produkcja, porównanie z oczekiwaną, wykonany serwis.' },
    { id: 'export', name: 'Eksport danych', who: 'Dział IT, analizy', desc: 'Surowe dane dzienne wszystkich instalacji do Excela lub CSV.' }];

  function reports(el) {
    const st = { type: 'month', fmt: 'PDF' };
    const fm = PV.fleetMonthly, nov = fm[10];
    const weakest = PV.installations.filter((x) => x.pct != null && x.status !== 'nodata').sort((a, b) => a.pct - b.pct).slice(0, 5);
    el.innerHTML = `<div class="w-rep">
      <form class="w-rep-form" novalidate>
        <fieldset><legend>Rodzaj raportu</legend>
          <div class="w-rep-types">${REPORT_TYPES.map((t) => `<label class="w-rtype"><input type="radio" name="rt" value="${t.id}" ${t.id === st.type ? 'checked' : ''}><span><b>${t.name}</b><small>${t.desc}</small><em>Dla: ${t.who}</em></span></label>`).join('')}</div>
        </fieldset>
        <div class="w-row2">
          <label class="w-field"><span>Okres</span><select class="w-input w-select"><option>Poprzedni miesiąc (listopad 2026)</option><option>Ostatni tydzień</option><option>Od początku roku</option><option>Własny zakres…</option></select></label>
          <label class="w-field"><span>Instalacje</span><select class="w-input w-select"><option>Wszystkie (${PV.installations.length})</option><option>Tylko Huawei</option><option>Tylko Deye</option><option>Tylko z problemami</option><option>Wybrana instalacja…</option></select></label>
        </div>
        <div class="w-field"><span>Format</span><div class="w-seg" role="group" aria-label="Format">${['PDF', 'Excel', 'CSV'].map((f) => `<button type="button" data-fmt="${f}" aria-pressed="${f === st.fmt}">${f}</button>`).join('')}</div></div>
        <fieldset class="w-auto"><legend>Wysyłka automatyczna</legend>
          <label class="w-check"><input type="checkbox" checked> Generuj co miesiąc, 1. dnia o 7:00</label>
          <label class="w-check"><input type="checkbox" checked> Wyślij e-mailem do: Właściciel</label>
          <label class="w-check"><input type="checkbox" checked> Powiadom na WhatsApp z linkiem do PDF</label>
        </fieldset>
        <div class="w-rep-go"><button type="submit" class="w-btn w-btn-pri">${icon('file')}Wygeneruj raport</button><span class="w-dim w-small">Gotowy raport trafi do historii poniżej.</span></div>
      </form>
      <div class="w-rep-prev" aria-label="Podgląd pierwszej strony raportu">
        <div class="w-a4">
          <div class="w-a4-h">${logo('w-a4-logo')}<span>SPR Polska<br><small>Panel PV</small></span><em data-ptitle></em></div>
          <h4 data-pname></h4><p class="w-a4-sub">01–30.11.2026, wszystkie instalacje (${PV.installations.length})</p>
          <div class="w-a4-kpi">
            <div><b>${fmt(nov.act, 0)} MWh</b><span>produkcja</span></div>
            <div><b>${Math.round(nov.act / nov.exp * 100)}%</b><span>oczekiwanej</span></div>
            <div><b>${fmt(nov.act * 1000 * PV.PRICE / 1000, 0)} tys. zł</b><span>wartość energii</span></div>
          </div>
          <p class="w-a4-lbl">Produkcja w 2026 na tle oczekiwanej (MWh)</p>
          ${barsSvg(fm.slice(0, 11), { w: 300, h: 92, label: 'Produkcja miesięczna' })}
          <p class="w-a4-lbl">Najsłabsze instalacje</p>
          <table>${weakest.map((x) => `<tr><td>${x.name}</td><td>${x.pct}%</td></tr>`).join('')}</table>
          <p class="w-a4-foot">Strona 1 z 4</p>
        </div>
      </div>
    </div>
    <h3 class="w-h3">Historia raportów</h3>
    <div class="w-tblwrap"><table class="w-tbl w-tbl-s"><thead><tr><th>Raport</th><th>Okres</th><th>Utworzony</th><th>Format</th><th></th></tr></thead><tbody data-hist></tbody></table></div>`;
    const hist = () => (el.querySelector('[data-hist]').innerHTML = PV.reports.map((r) => `<tr><td><b>${r.name}</b><small class="w-block w-dim">${r.type}</small></td><td>${r.range}</td><td>${r.when}<small class="w-block w-dim">${r.by}</small></td><td><span class="w-tag">${r.fmt}</span></td><td class="w-num"><button type="button" class="w-btn w-btn-s" data-dl>${icon('download')}Pobierz <span class="w-dim">${r.size}</span></button></td></tr>`).join(''));
    const prev = () => { const t = REPORT_TYPES.find((v) => v.id === st.type); el.querySelector('[data-pname]').textContent = t.name; el.querySelector('[data-ptitle]').textContent = st.fmt; };
    el.addEventListener('change', (e) => { if (e.target.name === 'rt') { st.type = e.target.value; prev(); } });
    el.addEventListener('click', (e) => {
      const f = e.target.closest('[data-fmt]'); if (f) { st.fmt = f.dataset.fmt; el.querySelectorAll('[data-fmt]').forEach((b) => b.setAttribute('aria-pressed', String(b === f))); prev(); }
      if (e.target.closest('[data-dl]')) toast('Pobieranie raportu');
    });
    el.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const t = REPORT_TYPES.find((v) => v.id === st.type);
      PV.reports.unshift({ name: `${t.name}, listopad 2026`, type: t.name, range: '01–30.11.2026', fmt: st.fmt === 'Excel' ? 'XLSX' : st.fmt, by: 'M. Wiśniewski', when: '11.12, 11:20', size: '640 KB' });
      hist(); toast('Raport gotowy, jest w historii');
    });
    hist(); prev();
  }

  /* ---------- Powiadomienia WhatsApp ---------- */
  function whatsapp(el) {
    let sel = 'serwis';
    const templates = [
      ['awaria_instalacji', 'Awaria: {{instalacja}}. {{powód}}. Szczegóły: {{link}}'],
      ['do_sprawdzenia', 'Do sprawdzenia: {{liczba}} instalacji poniżej {{próg}}% oczekiwanej produkcji. Lista: {{link}}'],
      ['podsumowanie_dnia', 'Podsumowanie dnia: {{ok}} OK, {{do_sprawdzenia}} do sprawdzenia, {{awarie}} awarii. Sprawdzono {{sprawdzone}} alertów.'],
      ['raport_gotowy', 'Raport {{nazwa}} jest gotowy: {{link}}'],
      ['blad_kolektora', 'Kolektor {{źródło}}: {{liczba}} nieudane przebiegi z rzędu. Ostatni błąd: {{błąd}}']];
    el.innerHTML = `<div class="w-wa-info">${icon('chat')}<p><b>Wiadomości wysyła firmowy numer SPR Polska przez WhatsApp Business.</b> Meta wymaga zatwierdzonych szablonów wiadomości, dlatego treści poniżej mają stały układ, a panel wstawia tylko nazwy i liczby. Cisza nocna od 21:00 do 6:00, z wyjątkiem awarii instalacji powyżej 100 kWp.</p></div>
      <div class="w-wa">
        <div>
          <h3 class="w-h3">Kto dostaje jakie wiadomości</h3>
          <div class="w-wa-groups">${PV.waGroups.map((g) => `<div class="w-wa-g" data-g="${g.id}" tabindex="0" role="button" aria-pressed="${g.id === sel}">
              <div class="w-wa-g-h"><b>${g.name}</b><span class="w-dim">${g.people} ${g.people === 1 ? 'osoba' : 'osoby'}</span>
                <label class="w-switch" onclick="event.stopPropagation()"><input type="checkbox" checked aria-label="Wysyłaj do grupy ${g.name}"><span></span></label></div>
              <div class="w-chips">${g.rules.map((r) => `<span class="w-chip">${r}</span>`).join('')}</div>
              <small class="w-dim">${icon('clock')}${g.mode}</small></div>`).join('')}</div>
          <h3 class="w-h3">Szablony wiadomości</h3>
          <ul class="w-tpl">${templates.map(([n, t]) => `<li><code>${n}</code><p>${t.replace(/\{\{(.+?)\}\}/g, '<mark>$1</mark>')}</p><span class="w-tag w-tag-ok">Zatwierdzony</span></li>`).join('')}</ul>
        </div>
        <div class="w-phone-wrap">
          <div class="w-phone" aria-label="Podgląd rozmowy na telefonie">
            <div class="w-phone-top">${logo('w-phone-logo')}<div><b>SPR Polska Panel PV</b><small>konto firmowe</small></div></div>
            <div class="w-phone-chat" data-chat></div>
          </div>
          <button type="button" class="w-btn" data-test>${icon('send')}Wyślij wiadomość testową</button>
        </div>
      </div>
      <h3 class="w-h3">Wysłane dzisiaj i wcześniej</h3>
      <div class="w-tblwrap"><table class="w-tbl w-tbl-s"><thead><tr><th>Kiedy</th><th>Do</th><th>Treść</th><th>Stan</th></tr></thead>
      <tbody>${PV.waLog.map((m) => `<tr><td>${m.time}</td><td>${m.group}</td><td class="w-wrap">${m.text}</td><td>${m.state}</td></tr>`).join('')}</tbody></table></div>`;
    function chat() {
      const g = PV.waGroups.find((v) => v.id === sel);
      const msgs = PV.waLog.filter((m) => m.group === g.name);
      const list = msgs.length ? msgs : [{ time: '07:00', text: 'Raport tygodniowy jest gotowy. PDF w panelu.' }];
      el.querySelector('[data-chat]').innerHTML = `<p class="w-chat-day">Do: ${g.name}</p>` + list.slice().reverse().map((m) => `<div class="w-bubble"><p>${m.text}</p><a href="#" onclick="return false">Otwórz w panelu</a><time>${m.time}</time></div>`).join('');
      el.querySelectorAll('[data-g]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === sel)));
    }
    el.addEventListener('click', (e) => {
      const g = e.target.closest('[data-g]'); if (g && !e.target.closest('.w-switch')) { sel = g.dataset.g; chat(); }
      if (e.target.closest('[data-test]')) toast('Wiadomość testowa wysłana do grupy');
    });
    el.addEventListener('keydown', (e) => { const g = e.target.closest('[data-g]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = g.dataset.g; chat(); } });
    chat();
  }

  window.W = { icon, STATUS, ORDER, SEVERITY, fmt, fmtDate, badge, prodBar, logo, toast, drawer, installList, reports, whatsapp, series, barsSvg, byId, openAlerts };
})();
