/* Wariant E: Aplikacja na telefon.
   Jedna strona z adresami #/dzis, #/instalacje, #/instalacja/12, #/mapa, #/alerty, #/wiecej,
   #/raporty, #/whatsapp, #/powiadomienia, #/logowanie.
   Dane: ../../wspolne/dane.js (PV), widoki raportów i WhatsApp: wspolne.js (W), mapy Google: mapa.js (GMAP). */
(function () {
  'use strict';
  const PV = window.PV, W = window.W, GMAP = window.GMAP;
  const D = PV.installations, AL = PV.alerts;
  const { STATUS, fmt, fmtDate, badge, prodBar, byId } = W;
  const SEV = ['fault', 'check', 'nodata', 'nokwp'];
  const ALLST = ['fault', 'check', 'nodata', 'nokwp', 'ok'];
  const ME = { name: 'M. Wiśniewski', ini: 'MW', role: 'Serwis' };
  const STAMP = '11.12, 11:20';
  const OFFLINE_TIME = '10:45';

  /* ---------- Ikony (brakujące w W.icon) ---------- */
  const EP = {
    nav: '<path d="M4 11.5 20 4l-7.5 16-1.8-6.7z"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
    wifioff: '<path d="M3 3l18 18"/><path d="M8.6 15.8a5 5 0 0 1 6.8 0"/><path d="M5.2 12.3a10 10 0 0 1 4-2.2"/><path d="M14.5 10.2a10 10 0 0 1 4.3 2.1"/><path d="M2 8.8a15 15 0 0 1 4.3-2.6"/><path d="M10.5 5.1A15 15 0 0 1 22 8.8"/><path d="M12 19.5h.01"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    install: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v6.5"/><path d="m9.2 10.8 2.8 2.8 2.8-2.8"/><path d="M10.5 18.5h3"/>',
    logout: '<path d="M14 4h5v16h-5"/><path d="m9.5 8-4 4 4 4"/><path d="M5.5 12H15"/>',
    ext: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  };
  const ic = (n, cls = 'i') => (EP[n] ? `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${EP[n]}</svg>` : W.icon(n, cls));
  const dot = (s) => `<span class="w-dot" style="background:${STATUS[s].hex}" aria-hidden="true">${W.icon(STATUS[s].icon)}</span>`;

  /* ---------- Pomocnicze ---------- */
  const plural = (n, one, few, many) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  const inst = (n) => plural(n, 'instalacja', 'instalacje', 'instalacji');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const openAlerts = () => AL.filter((a) => !a.checked);
  const alertFor = (id) => AL.find((a) => a.inst === id && !a.checked);
  const isDesk = () => matchMedia('(min-width: 1024px)').matches;
  const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const toMin = (s) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
  const kwp = (x) => (x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak mocy kWp');
  // Nawigacja w Mapach Google z bieżącego położenia telefonu (bez punktu startowego Google bierze lokalizację urządzenia)
  const navUrl = (x) => `https://www.google.com/maps/dir/?api=1&destination=${x.lat.toFixed(5)},${x.lon.toFixed(5)}&travelmode=driving`;
  const go = (h) => { location.hash = h; };
  const toast = (m) => W.toast(m);

  const app = {
    offline: false, deferred: null, installed: false, installHidden: false,
    list: { q: '', status: '', producer: '', sort: 'status', battery: false, shown: 25, mode: 'cards' },
    alerts: { tab: 'open', status: '', more: {} },
    map: { filter: 'all', picked: null },
    notif: { fault: true, check: true, nodata: false, report: true, collector: false, night: true, size: 'all' },
    scroll: {}, stack: [],
  };
  try { app.installHidden = localStorage.getItem('pv-e-install') === '1'; } catch (e) { /* bez pamięci przeglądarki */ }
  app.installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const dataTime = () => (app.offline ? OFFLINE_TIME : PV.NOW.time);

  /* ---------- Dane floty na dziś ---------- */
  const SUNRISE = 7 * 60 + 40, SUNSET = 15 * 60 + 25, NOWM = 11 * 60 + 15;
  const shape = (m) => Math.max(0, Math.sin(Math.PI * (m - SUNRISE) / (SUNSET - SUNRISE)));
  const FL = (() => {
    const pNow = D.reduce((a, x) => a + (x.power || 0), 0);
    const tNow = D.reduce((a, x) => a + (x.today || 0), 0);
    const base = D.filter((x) => x.pct != null && x.status !== 'nodata');
    const pct = Math.round(base.reduce((a, x) => a + x.pct * x.kWpTrue, 0) / base.reduce((a, x) => a + x.kWpTrue, 0));
    const rr = PV.rng(99), act = [], exp = [];
    for (let m = 465; m <= NOWM; m += 15) act.push({ m, v: shape(m) * (0.88 + rr() * 0.16) });
    const sc = pNow / act[act.length - 1].v; act.forEach((p) => (p.v = p.v * sc / 1000));
    const peak = pNow / (pct / 100) / shape(NOWM);
    for (let m = 465; m <= 915; m += 15) exp.push({ m, v: peak * shape(m) / 1000 });
    return { pNow, tNow, pct, expSoFar: tNow / (pct / 100), act, exp };
  })();

  /* ---------- Wykresy (jedna oś Y, dotyk i najechanie pokazują wartości) ---------- */
  function niceTicks(max, count = 4) {
    if (!(max > 0)) return [0, 1];
    const raw = max / count, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    const out = []; for (let v = 0; v <= Math.ceil(max / step) * step + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }
  const tickFmt = (v) => { const s = String(v); return fmt(v, s.includes('.') ? Math.min(2, s.split('.')[1].length) : 0); };
  const tipHtml = (title, rows) => `<b>${title}</b>` + rows.map(([c, k, v, dash]) =>
    `<div><span>${c ? `<i class="${dash ? 'td' : ''}" style="${dash ? 'border-color' : 'background'}:${c}"></i>` : '<i class="tn"></i>'}${k}</span><span>${v}</span></div>`).join('');
  const legend = (items) => `<ul class="legend">${items.map(([t, c, l]) => `<li><i class="sw-${t}" style="${t === 'bar' ? 'background' : 'border-color'}:${c}"></i>${l}</li>`).join('')}</ul>`;

  const charts = new Set();
  document.addEventListener('pointerdown', (e) => {
    charts.forEach((c) => { if (!document.contains(c.el)) charts.delete(c); else if (!c.el.contains(e.target)) c.hide(); });
  });

  function mountChart(el, build) {
    el.classList.add('chart');
    el.innerHTML = '<div class="ch-svg"></div><div class="tip" aria-hidden="true"></div>';
    const wrap = el.firstChild, tip = el.lastChild;
    let g = null, idx = -1, lastW = 0;
    function draw() {
      const w = Math.floor(wrap.clientWidth);
      if (w < 120 || w === lastW) return;
      lastW = w; idx = -1; tip.classList.remove('on');
      g = build(w);
      wrap.innerHTML = g.svg;
      const svg = wrap.firstChild;
      const at = (e) => g.idxAt(e.clientX - svg.getBoundingClientRect().left);
      svg.addEventListener('pointermove', (e) => show(at(e)));
      svg.addEventListener('pointerdown', (e) => show(at(e)));
      svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
      svg.addEventListener('focus', () => show(idx < 0 ? g.n - 1 : idx));
      svg.addEventListener('blur', hide);
      svg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const from = idx < 0 ? g.n - 1 : idx;
          show(Math.max(0, Math.min(g.n - 1, from + (e.key === 'ArrowLeft' ? -1 : 1))));
        }
        if (e.key === 'Escape') hide();
      });
    }
    function show(i) {
      if (!g || i < 0) return;
      idx = i;
      const xh = wrap.querySelector('.xh'), x = g.xAt(i);
      xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.setAttribute('visibility', 'visible');
      tip.innerHTML = g.tip(i); tip.classList.add('on');
      const ox = wrap.offsetLeft, tw = tip.offsetWidth, cw = el.clientWidth;
      let left = ox + x + 14;
      if (left + tw > cw - 4) left = ox + x - tw - 14;
      tip.style.left = Math.max(4, left) + 'px';
    }
    function hide() {
      idx = -1; tip.classList.remove('on');
      const xh = wrap.querySelector('.xh'); if (xh) xh.setAttribute('visibility', 'hidden');
    }
    draw(); new ResizeObserver(draw).observe(wrap);
    charts.add({ el, hide });
  }

  // Słupki i linie na jednej osi Y
  function barChart(el, o) {
    const H = o.height || 220, M = { t: 12, r: 8, b: 24, l: 42 };
    mountChart(el, (w) => {
      const n = o.labels.length, iw = w - M.l - M.r, ih = H - M.t - M.b;
      const all = [...o.bars.values, ...o.lines.flatMap((l) => l.values)].filter((v) => v != null);
      const ticks = niceTicks(Math.max(...all, 0.01) * 1.05), top = ticks[ticks.length - 1];
      const y = (v) => M.t + ih - (v / top) * ih;
      const band = iw / n, bw = Math.max(2, Math.min(16, band * 0.62)), x = (i) => M.l + band * i + band / 2;
      let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${o.aria}" tabindex="0">`;
      s += ticks.map((t) => `<line class="gl" x1="${M.l}" x2="${w - M.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${M.l - 8}" y="${y(t) + 4}" text-anchor="end">${tickFmt(t)}</text>`).join('');
      const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 56))));
      o.labels.forEach((l, i) => { if (i % every === 0) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${l}</text>`; });
      o.bars.values.forEach((v, i) => {
        if (v == null) return;
        const h = Math.max(0, y(0) - y(v)), x0 = x(i) - bw / 2, rr = Math.min(3, h, bw / 2), b = y(0), tp = b - h;
        s += `<path d="M${x0},${b}V${tp + rr}Q${x0},${tp} ${x0 + rr},${tp}H${x0 + bw - rr}Q${x0 + bw},${tp} ${x0 + bw},${tp + rr}V${b}Z" fill="${o.bars.color}"/>`;
      });
      o.lines.forEach((l) => {
        let d = '';
        l.values.forEach((v, i) => {
          if (v == null) return;
          if (l.step) { const a = x(i) - band / 2, b = x(i) + band / 2; d += (d ? `L${a},${y(v)}` : `M${a},${y(v)}`) + `L${b},${y(v)}`; }
          else d += (d ? 'L' : 'M') + `${x(i)},${y(v)}`;
        });
        s += `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="1.75" ${l.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      });
      s += `<line class="xh" x1="0" x2="0" y1="${M.t}" y2="${y(0)}" visibility="hidden"/></svg>`;
      return { svg: s, n, xAt: x, idxAt: (px) => Math.max(0, Math.min(n - 1, Math.floor((px - M.l) / band))), tip: (i) => tipHtml(o.tips[i], o.rows(i)) };
    });
  }

  // Moc w ciągu dnia: krzywe na osi czasu 7:00–16:00
  function powerChart(el, o) {
    const H = o.height || 200, M = { t: 14, r: 10, b: 24, l: 42 }, t0 = 7 * 60, t1 = 16 * 60;
    const times = [...new Set(o.series.flatMap((s) => s.pts.map((p) => p.m)))].sort((a, b) => a - b);
    const val = (s, m) => { const p = s.pts.find((q) => q.m === m); return p ? p.v : null; };
    mountChart(el, (w) => {
      const iw = w - M.l - M.r, ih = H - M.t - M.b;
      const max = Math.max(o.min || 0.01, ...o.series.flatMap((s) => s.pts.map((p) => p.v)));
      const ticks = niceTicks(max * 1.08, 3), top = ticks[ticks.length - 1];
      const x = (m) => M.l + (m - t0) / (t1 - t0) * iw, y = (v) => M.t + ih - v / top * ih;
      let s = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${o.aria}" tabindex="0">`;
      s += ticks.map((t) => `<line class="gl" x1="${M.l}" x2="${w - M.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${M.l - 8}" y="${y(t) + 4}" text-anchor="end">${tickFmt(t)}</text>`).join('');
      [8, 10, 12, 14, 16].forEach((h) => { s += `<text x="${x(h * 60)}" y="${H - 6}" text-anchor="middle">${h}:00</text>`; });
      o.series.forEach((se) => {
        if (!se.pts.length) return;
        const line = se.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.m)},${y(p.v)}`).join('');
        if (se.fill) s += `<path d="${line}L${x(se.pts[se.pts.length - 1].m)},${y(0)}L${x(se.pts[0].m)},${y(0)}Z" fill="${se.color}" fill-opacity=".1"/>`;
        s += `<path d="${line}" fill="none" stroke="${se.color}" stroke-width="${se.dash ? 1.5 : 2}" ${se.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`;
      });
      const main = o.series.find((se) => se.now && se.pts.length);
      if (main) {
        const last = main.pts[main.pts.length - 1];
        s += `<line x1="${x(last.m)}" x2="${x(last.m)}" y1="${M.t}" y2="${y(0)}" stroke="#1B182E" stroke-opacity=".18"/>`;
        s += `<circle cx="${x(last.m)}" cy="${y(last.v)}" r="4.5" fill="${main.color}" stroke="#fff" stroke-width="2"/>`;
        s += `<text x="${x(last.m) + 7}" y="${M.t - 2}">${o.nowLabel || 'teraz'}</text>`;
      }
      s += `<line class="xh" x1="0" x2="0" y1="${M.t}" y2="${y(0)}" visibility="hidden"/></svg>`;
      return {
        svg: s, n: times.length, xAt: (i) => x(times[i]),
        idxAt: (px) => { const m = t0 + (px - M.l) / iw * (t1 - t0); let bi = 0; times.forEach((t, i) => { if (Math.abs(t - m) < Math.abs(times[bi] - m)) bi = i; }); return bi; },
        tip: (i) => tipHtml(hm(times[i]), o.series.filter((se) => val(se, times[i]) != null).map((se) => [se.color, se.name, fmt(val(se, times[i]), 2) + ' ' + o.unit, se.dash])),
      };
    });
  }

  /* ---------- Arkusz od dołu (na komputerze okno) ---------- */
  let sheetClose = null;
  function sheet(html, label, mount) {
    if (sheetClose) sheetClose(true);
    const prev = document.activeElement;
    const s = document.createElement('div');
    s.className = 'sheet';
    s.innerHTML = `<div class="sheet-bg" data-x></div><div class="sheet-in" role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1"><div class="sheet-grab" aria-hidden="true"></div>${html}</div>`;
    document.body.append(s);
    const inner = s.querySelector('.sheet-in');
    function close(instant) {
      if (sheetClose !== close) return;
      sheetClose = null;
      s.classList.remove('on');
      if (instant === true) s.remove(); else setTimeout(() => s.remove(), 260);
      if (prev && document.contains(prev) && prev.focus) prev.focus({ preventScroll: true });
    }
    sheetClose = close;
    s.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) close(); });
    s.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = [...inner.querySelectorAll('button, a[href], input, textarea, select')].filter((n) => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === inner)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    requestAnimationFrame(() => { s.classList.add('on'); inner.focus({ preventScroll: true }); });
    if (mount) mount(inner, close);
    return close;
  }
  const sheetHead = (title) => `<header class="sh-h"><h2>${title}</h2><button type="button" class="hbtn" data-x aria-label="Zamknij">${ic('x')}</button></header>`;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetClose) sheetClose(); });

  /* ---------- Akcje wspólne: WhatsApp, sprawdzone, instalacja PWA ---------- */
  function waSheet(id) {
    const x = byId[id], al = alertFor(id), S = STATUS[x.status];
    const msg = al
      ? `${S.label}: ${x.name}. ${al.reason.replace(/\.$/, '')}.`
      : `${x.name}: ${x.pct == null ? 'brak oceny produkcji' : x.pct + '% oczekiwanej produkcji z 7 dni'}. Moc teraz ${fmt(x.power, 1)} kW.`;
    sheet(`${sheetHead('Wyślij na WhatsApp')}
      <form class="sh-form">
        <fieldset class="opts"><legend>Do kogo</legend>
          ${PV.waGroups.map((g, i) => `<label class="opt"><input type="radio" name="g" value="${g.id}" ${i === 0 ? 'checked' : ''}><span><b>${g.name}</b><small>${g.people} ${plural(g.people, 'osoba', 'osoby', 'osób')}</small></span></label>`).join('')}
        </fieldset>
        <p class="lbl">Podgląd wiadomości</p>
        <div class="wa-prev"><div class="w-bubble"><p>${msg}</p><a>Otwórz w panelu</a><time>11:20</time></div></div>
        <p class="hint">Wiadomość wyśle firmowy numer SPR Polska według zatwierdzonego szablonu.</p>
        <button type="submit" class="btn btn-pri btn-block">${ic('send')}Wyślij do grupy</button>
      </form>`, 'Wyślij na WhatsApp', (el, close) => {
      el.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const g = PV.waGroups.find((v) => v.id === el.querySelector('input[name="g"]:checked').value);
        PV.waLog.unshift({ time: '11:20', group: g.name, text: msg, state: app.offline ? 'Czeka na internet' : 'Wysłano' });
        close();
        toast(app.offline ? `Wyślę do grupy ${g.name}, gdy wróci internet` : `Wysłano do grupy ${g.name}`);
      });
    });
  }

  const QUICK = ['Zdalny restart falownika, produkcja wróciła', 'Umówiony wyjazd serwisu', 'Klient poinformowany', 'Zabrudzone panele', 'Zacienienie, bez działań'];
  function doneSheet(aid) {
    const a = AL.find((v) => v.id === aid); if (!a || a.checked) return;
    const x = byId[a.inst];
    sheet(`${sheetHead('Oznacz jako sprawdzone')}
      <p class="sh-inst">${badge(a.status)}<b>${x.name}</b></p>
      <p class="sh-why">${a.reason}</p>
      <form class="sh-form">
        <label class="lbl" for="note">Notatka</label>
        <div class="qnotes" role="group" aria-label="Gotowe notatki">${QUICK.map((q) => `<button type="button" class="qn" data-q="${q}">${q}</button>`).join('')}</div>
        <textarea id="note" class="input ta" placeholder="Co sprawdzono i co dalej, np. wyjazd serwisu 14.12"></textarea>
        <div class="sh-act"><button type="submit" class="btn btn-pri">${ic('check')}Zapisz jako sprawdzone</button><button type="button" class="btn btn-ghost" data-x>Anuluj</button></div>
      </form>`, 'Oznacz jako sprawdzone', (el, close) => {
      const ta = el.querySelector('textarea');
      el.querySelector('.qnotes').addEventListener('click', (e) => {
        const b = e.target.closest('[data-q]'); if (!b) return;
        ta.value = ta.value.trim() ? ta.value.trim().replace(/\.$/, '') + '. ' + b.dataset.q + '.' : b.dataset.q + '.';
      });
      el.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        a.checked = { note: ta.value.trim() || 'Sprawdzone, bez uwag.', by: ME.name, at: STAMP };
        close();
        toast(app.offline ? 'Zapisane na telefonie. Wyślę, gdy wróci internet.' : 'Oznaczone jako sprawdzone');
        render(true);
      });
    });
  }

  function installFlow() {
    if (app.deferred) {
      const ev = app.deferred; app.deferred = null;
      ev.prompt();
      ev.userChoice.then((c) => { if (c.outcome === 'accepted') { app.installed = true; toast('Panel PV jest na ekranie głównym'); render(true); } });
      return;
    }
    sheet(`${sheetHead('Dodaj do ekranu głównego')}
      <p class="sh-p">Panel PV otworzy się wtedy jak zwykła aplikacja, bez paska przeglądarki. Nie trzeba niczego pobierać ze sklepu.</p>
      <ol class="steps">
        <li><b>iPhone, Safari</b>Dotknij <em>Udostępnij</em> na dole ekranu, potem <em>Do ekranu początkowego</em>.</li>
        <li><b>Android, Chrome</b>Dotknij menu w prawym górnym rogu, potem <em>Dodaj do ekranu głównego</em>.</li>
        <li><b>Komputer, Chrome lub Edge</b>Kliknij ikonę instalacji na końcu paska adresu.</li>
      </ol>
      <button type="button" class="btn btn-pri btn-block" data-x>Rozumiem</button>`, 'Dodaj do ekranu głównego');
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); app.deferred = e; });
  window.addEventListener('appinstalled', () => { app.installed = true; render(true); });

  function hideInstall() {
    app.installHidden = true;
    try { localStorage.setItem('pv-e-install', '1'); } catch (e) { /* bez pamięci przeglądarki */ }
    render(true);
  }

  function notifyDemo() {
    const a = openAlerts().find((v) => v.status === 'fault') || openAlerts()[0];
    if (!a) return toast('Brak otwartych alertów do pokazania');
    const x = byId[a.inst];
    let n = document.querySelector('.notif');
    if (!n) { n = document.createElement('button'); n.type = 'button'; n.className = 'notif'; document.body.append(n); }
    n.innerHTML = `<span class="notif-i">${W.logo('notif-logo')}</span><span class="notif-t"><small>Panel PV · teraz</small><b>${STATUS[a.status].label}: ${x.name}</b><span>${a.reason}</span></span>`;
    n.setAttribute('aria-label', `Powiadomienie: ${STATUS[a.status].label}, ${x.name}. Otwórz instalację.`);
    n.onclick = () => { n.classList.remove('on'); go('#/instalacja/' + x.id); };
    requestAnimationFrame(() => n.classList.add('on'));
    clearTimeout(n._h); n._h = setTimeout(() => n.classList.remove('on'), 6500);
  }

  document.addEventListener('click', (e) => {
    const t = e.target;
    let b;
    if ((b = t.closest('[data-wa]'))) return waSheet(+b.dataset.wa);
    if ((b = t.closest('[data-done]'))) return doneSheet(+b.dataset.done);
    if (t.closest('[data-install]')) return installFlow();
    if (t.closest('[data-install-no]')) return hideInstall();
    if (t.closest('[data-admin]')) return toast('Panel admina otwiera się w przeglądarce: progi, moc kWp, użytkownicy');
    if (t.closest('[data-notify]')) return notifyDemo();
    if ((b = t.closest('[data-pdf]'))) {
      const x = byId[+b.dataset.pdf];
      PV.reports.unshift({ name: `Raport dla klienta: ${x.name}`, type: 'Raport dla klienta', range: '01–30.11.2026', fmt: 'PDF', by: ME.name, when: STAMP, size: '380 KB' });
      return toast('Raport dla klienta jest gotowy, znajdziesz go w Raportach');
    }
  });

  /* ---------- Szkielet: nagłówek, dolny pasek, stan bez internetu ---------- */
  const NAV = [
    { k: 'dzis', label: 'Dziś', icon: 'sun', tab: 1 },
    { k: 'instalacje', label: 'Instalacje', icon: 'list', tab: 1 },
    { k: 'mapa', label: 'Mapa', icon: 'map', tab: 1 },
    { k: 'alerty', label: 'Do sprawdzenia', icon: 'bell', tab: 1, badge: 1 },
    { k: 'raporty', label: 'Raporty', icon: 'file' },
    { k: 'whatsapp', label: 'WhatsApp', icon: 'chat' },
    { k: 'wiecej', label: 'Więcej', icon: 'menu', tab: 1 },
  ];
  const TOPSEC = { instalacja: 'instalacje', powiadomienia: 'wiecej' };
  const TABSEC = { instalacja: 'instalacje', raporty: 'wiecej', whatsapp: 'wiecej', powiadomienia: 'wiecej' };
  const PARENT = { instalacja: 'instalacje', raporty: 'wiecej', whatsapp: 'wiecej', powiadomienia: 'wiecej' };
  const LABEL = { dzis: 'Dziś', instalacje: 'Instalacje', mapa: 'Mapa', alerty: 'Do sprawdzenia', wiecej: 'Więcej' };

  const hdr = document.getElementById('hdr'), tabbar = document.getElementById('tabbar');
  let main = document.getElementById('main');
  hdr.innerHTML = `<div class="hdr-in">
      <button type="button" class="hdr-back" id="back">${ic('back')}<span></span></button>
      <a class="brand" href="#/dzis">${W.logo('brand-mark')}<b>SPR Polska</b><small>Panel PV</small></a>
      <nav class="topnav" aria-label="Główna">${NAV.map((n) => `<a href="#/${n.k}" data-k="${n.k}">${n.label}${n.badge ? '<span class="nbadge" data-badge></span>' : ''}</a>`).join('')}</nav>
      <div class="hdr-r">
        <span class="sync" title="Kolektor pobiera dane z portali co 15 minut"><i aria-hidden="true"></i><span class="sync-l">Dane z </span><span data-time></span></span>
        <button type="button" class="hbtn" id="refresh" aria-label="Odśwież dane">${ic('refresh')}</button>
        <span class="avatar" title="${ME.name}, ${ME.role.toLowerCase()}">${ME.ini}</span>
      </div>
    </div>
    <div class="offline" id="offline" role="status" hidden>${ic('wifioff')}<span>Brak internetu, pokazuję dane z ${OFFLINE_TIME}</span><button type="button" id="retry">Spróbuj ponownie</button></div>`;
  tabbar.innerHTML = NAV.filter((n) => n.tab).map((n) => `<a href="#/${n.k}" data-k="${n.k}"><span class="tb-i">${ic(n.icon)}${n.badge ? '<span class="tb-b" data-badge></span>' : ''}</span><span class="tb-l">${n.label}</span></a>`).join('');

  function setVars() {
    document.documentElement.style.setProperty('--hdr-h', hdr.offsetHeight + 'px');
    document.documentElement.style.setProperty('--tab-h', tabbar.offsetHeight + 'px');
  }
  new ResizeObserver(setVars).observe(hdr);
  new ResizeObserver(setVars).observe(tabbar);
  setVars();

  function shell(r) {
    const top = TOPSEC[r.name] || r.name, tab = TABSEC[r.name] || r.name;
    hdr.querySelectorAll('.topnav a').forEach((a) => (a.dataset.k === top ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    tabbar.querySelectorAll('a').forEach((a) => (a.dataset.k === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const n = openAlerts().length;
    document.querySelectorAll('[data-badge]').forEach((b) => { b.textContent = n; b.hidden = !n; });
    hdr.querySelectorAll('.topnav [data-badge]').forEach((b) => b.setAttribute('aria-label', `${n} otwartych`));
    tabbar.querySelectorAll('[data-badge]').forEach((b) => b.setAttribute('aria-label', `${n} otwartych`));
    hdr.querySelector('[data-time]').textContent = dataTime();
    const prev = app.stack[app.stack.length - 2];
    const prevName = prev && prev.split('/')[0];
    const backTo = r.name === 'instalacja' && LABEL[prevName] ? LABEL[prevName] : LABEL[PARENT[r.name]] || 'Wstecz';
    hdr.querySelector('#back span').textContent = backTo;
    hdr.querySelector('#back').setAttribute('aria-label', 'Wróć: ' + backTo);
  }
  hdr.querySelector('#back').addEventListener('click', () => {
    if (app.stack.length > 1) history.back(); else go('#/' + (PARENT[cur.name] || 'dzis'));
  });
  hdr.querySelector('#refresh').addEventListener('click', () => {
    toast(app.offline ? 'Brak internetu. Odświeżę dane, gdy wróci zasięg.' : 'Dane są aktualne. Kolejny odczyt około 11:30.');
  });
  hdr.querySelector('#retry').addEventListener('click', () => {
    if (!navigator.onLine) return toast('Nadal brak internetu');
    setOffline(false); toast('Połączono. Dane z ' + PV.NOW.time);
  });
  function setOffline(v) {
    app.offline = v;
    document.body.classList.toggle('is-offline', v);
    hdr.querySelector('#offline').hidden = !v;
    render(true);
  }
  window.addEventListener('offline', () => setOffline(true));
  window.addEventListener('online', () => { if (app.offline) { setOffline(false); toast('Połączono. Dane z ' + PV.NOW.time); } });
  document.querySelector('.skip').addEventListener('click', () => main.focus());

  /* ---------- Ekran: Dziś ---------- */
  function acard(a) {
    const x = byId[a.inst], S = STATUS[a.status];
    const act = a.checked
      ? `<p class="acard-note"><b>${a.checked.by}</b>, ${a.checked.at}: ${a.checked.note}</p>`
      : `<div class="qa">
          ${a.status === 'nokwp'
            ? `<button type="button" data-admin>${ic('settings')}Wpisz moc</button>`
            : `<a href="${navUrl(x)}" target="_blank" rel="noopener">${ic('nav')}Nawiguj</a>`}
          <button type="button" data-wa="${x.id}">${ic('chat')}WhatsApp</button>
          <button type="button" class="qa-pri" data-done="${a.id}">${ic('check')}Sprawdzone</button>
        </div>`;
    return `<article class="acard" style="--c:${S.hex}">
      <a class="acard-main" href="#/instalacja/${x.id}">
        <span class="acard-top">${badge(a.status)}<span class="acard-t">Od: ${a.since}</span></span>
        <span class="acard-n">${x.name}</span>
        <span class="acard-r">${a.reason}</span>
        <span class="acard-m">${x.producer} · ${kwp(x)}${x.power != null ? ` · teraz ${fmt(x.power, 1)} kW` : ''}</span>
      </a>${act}</article>`;
  }

  function installCard() {
    if (app.installed || app.installHidden) return '';
    return `<section class="install" aria-labelledby="ins-h">
      <span class="install-ico">${W.logo('install-logo')}</span>
      <div><h2 id="ins-h">Dodaj Panel PV do ekranu głównego</h2><p>Otworzysz go jednym dotknięciem, jak zwykłą aplikację. Bez internetu pokaże ostatnie pobrane dane.</p></div>
      <div class="install-act"><button type="button" class="btn btn-pri" data-install>${ic('install')}Dodaj</button><button type="button" class="btn btn-ghost" data-install-no>Nie teraz</button></div>
    </section>`;
  }

  function vDzis() {
    const op = openAlerts(), cnt = (s) => op.filter((a) => a.status === s).length;
    const f = cnt('fault'), c = cnt('check'), nd = cnt('nodata'), nk = cnt('nokwp');
    const counts = Object.fromEntries(ALLST.map((s) => [s, D.filter((x) => x.status === s).length]));
    const parts = [];
    if (f) parts.push(`${f} ${plural(f, 'awaria', 'awarie', 'awarii')}`);
    if (c) parts.push(`${c} ${inst(c)} do sprawdzenia`);
    const head = parts.length ? parts.join(' i ') : 'Nic pilnego, alerty są sprawdzone';
    const subs = [`${counts.ok} ${plural(counts.ok, 'instalacja pracuje', 'instalacje pracują', 'instalacji pracuje')} normalnie.`];
    const tail = [];
    if (nd) tail.push(`${nd} ${plural(nd, 'instalacja nie przysyła', 'instalacje nie przysyłają', 'instalacji nie przysyła')} danych`);
    if (nk) tail.push(`${nk} ${plural(nk, 'czeka', 'czekają', 'czeka')} na wpisanie mocy kWp`);
    if (tail.length) subs.push(tail.join(', ') + '.');
    const day = new Date(2026, 11, 11).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
    const byK = (a, b) => byId[b.inst].kWpTrue - byId[a.inst].kWpTrue;
    const byP = (a, b) => (byId[a.inst].pct ?? 0) - (byId[b.inst].pct ?? 0);
    const urgent = [...op.filter((a) => a.status === 'fault').sort(byK).slice(0, 4), ...op.filter((a) => a.status === 'check').sort(byP).slice(0, 2)];
    const pctW = Math.min(FL.pct, 130) / 130 * 100;

    main.innerHTML = `<div class="dz">
      <div class="dz-main">
        <section class="hero" aria-labelledby="dz-h">
          <p class="hero-date">${day[0].toUpperCase() + day.slice(1)} · dane z ${dataTime()}${app.offline ? ', bez internetu' : ''}</p>
          <h1 id="dz-h"><span class="sr">Dziś: </span>${head}</h1>
          <p class="hero-sub">${subs.join(' ')}</p>
          <div class="hero-kpi">
            <div><span>Moc wszystkich teraz</span><b>${fmt(FL.pNow / 1000, 2)}<small>MW</small></b></div>
            <div><span>Produkcja dzisiaj</span><b>${fmt(FL.tNow / 1000, 2)}<small>MWh</small></b></div>
            <div class="hero-prog"><span><b>${FL.pct}%</b> oczekiwanej do tej pory (${fmt(FL.expSoFar / 1000, 2)} MWh według PVGIS)</span>
              <div class="pbar" title="Kreska: próg 70% i 100% oczekiwanej"><i style="width:${pctW}%"></i><em style="left:${70 / 130 * 100}%"></em><em style="left:${100 / 130 * 100}%"></em></div></div>
          </div>
        </section>
        ${installCard()}
        <div class="sec-h"><h2>Wymaga działania</h2><a class="link" href="#/alerty">Wszystkie (${op.length})${ic('chev')}</a></div>
        ${urgent.length ? `<div class="agrid">${urgent.map(acard).join('')}</div>`
          : '<div class="panel empty"><b>Nic pilnego</b>Awarie i spadki produkcji są sprawdzone. Nowe pojawią się po kolejnym odczycie.</div>'}
      </div>
      <div class="dz-side">
        <section class="panel" aria-labelledby="st-h">
          <div class="ph"><div><h2 id="st-h">Stan instalacji</h2><p>${D.length} instalacji, ocena z ${dataTime()}</p></div></div>
          <div class="sbar" aria-hidden="true">${['ok', 'check', 'fault', 'nodata', 'nokwp'].map((s) => `<i style="flex:${counts[s]};background:${STATUS[s].hex}"></i>`).join('')}</div>
          <ul class="slist">${ALLST.map((s) => `<li><a href="#/instalacje?status=${s}"><span class="slist-t">${badge(s)}<small>${STATUS[s].hint}</small></span><b>${counts[s]}</b>${ic('chev', 'i chev')}</a></li>`).join('')}</ul>
        </section>
        <section class="panel" aria-labelledby="pw-h">
          <div class="ph"><div><h2 id="pw-h">Moc wszystkich instalacji dzisiaj</h2><p>Suma odczytów co 15 minut, w MW</p></div></div>
          ${legend([['line', '#1F427F', 'Moc'], ['dash', '#1B182E', 'Oczekiwana (PVGIS)']])}
          <div id="ch-pw"></div>
        </section>
        <section class="panel" aria-labelledby="m30-h">
          <div class="ph"><div><h2 id="m30-h">Ostatnie 30 dni</h2><p>Produkcja wszystkich instalacji, w MWh</p></div></div>
          ${legend([['bar', '#1F427F', 'Produkcja'], ['dash', '#1B182E', 'Oczekiwana (PVGIS)']])}
          <div id="ch-30"></div>
        </section>
        <section class="panel" aria-labelledby="src-h">
          <div class="ph"><div><h2 id="src-h">Skąd są dane</h2><p>Kolektor pobiera dane z portali co 15 minut. Następny odczyt około 11:30.</p></div></div>
          <ul class="src">${PV.sources.map((s) => {
            const fails = s.runs.filter((r) => !r.ok);
            return `<li>${dot(s.last.ok ? 'ok' : 'fault')}<div><b>${s.name}</b><small>${s.plants} ${inst(s.plants)} · ostatni odczyt ${app.offline ? OFFLINE_TIME : s.last.time}</small>${fails.length ? `<small class="src-w">Dzisiaj ${fails.length} ${plural(fails.length, 'nieudany przebieg', 'nieudane przebiegi', 'nieudanych przebiegów')} (${fails.map((r) => r.time).join(', ')}), dane uzupełnione w kolejnym</small>` : ''}</div></li>`;
          }).join('')}</ul>
        </section>
      </div>
    </div>`;

    powerChart(main.querySelector('#ch-pw'), {
      aria: `Moc wszystkich instalacji dzisiaj, teraz ${fmt(FL.pNow / 1000, 2)} MW`, unit: 'MW', height: 190,
      series: [{ name: 'Oczekiwana', color: '#1B182E', pts: FL.exp, dash: true }, { name: 'Moc', color: '#1F427F', pts: FL.act, fill: true, now: true }],
    });
    const fd = PV.fleetDaily;
    const longDays = fd.map((_, i) => new Date(2026, 11, 11 - (30 - i)).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }));
    barChart(main.querySelector('#ch-30'), {
      aria: 'Produkcja wszystkich instalacji z ostatnich 30 dni na tle oczekiwanej', height: 190,
      labels: fd.map((d) => d.date), tips: longDays,
      bars: { values: fd.map((d) => d.act / 1000), color: '#1F427F' },
      lines: [{ values: fd.map((d) => d.exp / 1000), color: '#1B182E', dash: true, step: true }],
      rows: (i) => [['#1F427F', 'Produkcja', fmt(fd[i].act / 1000, 1) + ' MWh'], ['#1B182E', 'Oczekiwana', fmt(fd[i].exp / 1000, 1) + ' MWh', true], [null, 'Względem oczekiwanej', Math.round(fd[i].act / fd[i].exp * 100) + '%']],
    });
  }

  /* ---------- Ekran: Instalacje ---------- */
  const SORTS = [['status', 'Najpierw problemy'], ['name', 'Nazwa A–Z'], ['power', 'Największa moc teraz'], ['pct', 'Najniższa produkcja względem oczekiwanej'], ['kWp', 'Największa moc instalacji']];
  const PRODUCERS = ['', 'Huawei', 'Deye', 'Solplanet'];
  function sortFn(k) {
    if (k === 'name') return (a, b) => a.name.localeCompare(b.name, 'pl');
    if (k === 'power') return (a, b) => (b.power ?? -1) - (a.power ?? -1);
    if (k === 'pct') return (a, b) => (a.pct ?? 999) - (b.pct ?? 999);
    if (k === 'kWp') return (a, b) => b.kWpTrue - a.kWpTrue;
    return (a, b) => (STATUS[a.status].rank * 1000 + (a.pct ?? 999)) - (STATUS[b.status].rank * 1000 + (b.pct ?? 999));
  }
  const icard = (x) => `<li><a class="icard" href="#/instalacja/${x.id}" style="--c:${STATUS[x.status].hex}">
      <span class="icard-n">${x.name}</span>
      <span class="icard-p">${x.power == null ? '–' : fmt(x.power, 1) + ' kW'}<small>${x.status === 'nodata' ? 'odczyt ' + x.last : 'teraz'}</small></span>
      <span class="icard-s">${x.producer} · ${kwp(x)}${x.today != null ? ` · dzisiaj ${fmt(x.today, 1)} kWh` : ''}${x.battery ? ' · akumulator' : ''}</span>
      <span class="icard-b">${badge(x.status)}${prodBar(x.pct, x.status)}</span></a></li>`;

  function vInstalacje(r) {
    const st = app.list;
    const qs = r.q.get('status');
    if (qs !== null) {
      st.status = STATUS[qs] ? qs : ''; st.shown = 25;
      // usuń ?status z adresu, żeby powrót ze szczegółów nie nadpisał filtra (na file:// Chrome nie pozwala na replaceState)
      try { history.replaceState(null, '', '#/instalacje'); } catch (e) { setTimeout(() => location.replace('#/instalacje'), 0); }
    }
    const table = st.mode === 'table' && isDesk();
    main.innerHTML = `<div class="phead"><div><h1>Instalacje</h1><p>${D.length} instalacji. Dane z ${dataTime()}, odświeżane co 15 minut.</p></div>
        <div class="seg desk-only" role="group" aria-label="Widok listy">
          <button type="button" data-mode="cards" aria-pressed="${!table}">${ic('grid')}Karty</button>
          <button type="button" data-mode="table" aria-pressed="${table}">${ic('list')}Tabela</button></div></div>
      <div id="lv"></div>`;
    main.querySelector('.phead .seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]'); if (!b) return;
      st.mode = b.dataset.mode; render(true);
    });
    const lv = main.querySelector('#lv');
    if (table) {
      lv.className = 'panel lv-table';
      W.installList(lv, { per: 25, state: { status: st.status, producer: st.producer }, onOpen: (id) => go('#/instalacja/' + id) });
      return;
    }
    lv.innerHTML = `<div class="filt">
        <div class="filt-row">
          <label class="search"><span class="sr">Szukaj instalacji</span>${ic('search')}<input class="input" type="search" id="lq" placeholder="Szukaj po nazwie lub miejscowości" value="${esc(st.q)}" autocomplete="off" enterkeyhint="search"></label>
          <button type="button" class="btn btn-ghost filt-btn phone-only" id="lf" aria-label="Filtry i sortowanie">${ic('sliders')}<span class="nbadge" id="lfn" hidden></span></button>
          <div class="seg desk-only" role="group" aria-label="Producent">${PRODUCERS.map((p) => `<button type="button" data-prod="${p}">${p || 'Wszyscy'}</button>`).join('')}</div>
          <label class="desk-only"><span class="sr">Sortowanie</span><select class="input select" id="ls">${SORTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
          <label class="desk-only chk"><input type="checkbox" id="lb"> Z akumulatorem</label>
        </div>
        <div class="chips" role="group" aria-label="Status" id="lc"></div>
      </div>
      <div class="lmeta"><span id="ln" aria-live="polite"></span><button type="button" class="link" id="lx">Wyczyść filtry</button></div>
      <ul class="ilist" id="il"></ul>
      <div class="panel empty" id="le" hidden><b>Żadna instalacja nie pasuje do filtrów</b>Zmień wyszukiwaną frazę albo wyczyść filtry.</div>
      <div class="lmore"><button type="button" class="btn btn-ghost" id="lm"></button></div>`;
    const $ = (s) => lv.querySelector(s);
    const base = () => { const q = st.q.trim().toLowerCase(); return D.filter((x) => (!st.producer || x.producer === st.producer) && (!st.battery || x.battery) && (!q || (x.name + ' ' + x.place).toLowerCase().includes(q))); };
    const active = () => !!(st.q.trim() || st.status || st.producer || st.battery || st.sort !== 'status');
    function draw() {
      const b = base(), rows = b.filter((x) => !st.status || x.status === st.status).sort(sortFn(st.sort));
      $('#lc').innerHTML = `<button type="button" class="chip" data-st="" aria-pressed="${!st.status}">Wszystkie <em>${b.length}</em></button>` +
        ALLST.map((s) => `<button type="button" class="chip" data-st="${s}" aria-pressed="${st.status === s}">${dot(s)}${STATUS[s].label} <em>${b.filter((x) => x.status === s).length}</em></button>`).join('');
      $('#il').innerHTML = rows.slice(0, st.shown).map(icard).join('');
      $('#il').hidden = !rows.length;
      $('#le').hidden = rows.length > 0;
      $('#ln').textContent = `${rows.length} ${inst(rows.length)}${st.sort !== 'status' ? ', ' + SORTS.find((v) => v[0] === st.sort)[1].toLowerCase() : ', najpierw problemy'}`;
      $('#lx').hidden = !active();
      const more = rows.length - st.shown;
      $('#lm').parentNode.hidden = more <= 0;
      $('#lm').textContent = `Pokaż kolejne ${Math.min(25, more)} (pokazano ${Math.min(st.shown, rows.length)} z ${rows.length})`;
      const nf = (st.producer ? 1 : 0) + (st.battery ? 1 : 0) + (st.sort !== 'status' ? 1 : 0);
      $('#lfn').hidden = !nf; $('#lfn').textContent = nf;
      lv.querySelectorAll('[data-prod]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.prod === st.producer)));
      $('#ls').value = st.sort; $('#lb').checked = st.battery;
    }
    $('#lq').addEventListener('input', (e) => { st.q = e.target.value; st.shown = 25; draw(); });
    $('#lc').addEventListener('click', (e) => { const b = e.target.closest('[data-st]'); if (!b) return; st.status = b.dataset.st; st.shown = 25; draw(); });
    lv.querySelector('.filt-row').addEventListener('click', (e) => { const b = e.target.closest('[data-prod]'); if (!b) return; st.producer = b.dataset.prod; st.shown = 25; draw(); });
    $('#ls').addEventListener('change', (e) => { st.sort = e.target.value; draw(); });
    $('#lb').addEventListener('change', (e) => { st.battery = e.target.checked; st.shown = 25; draw(); });
    $('#lx').addEventListener('click', () => { Object.assign(st, { q: '', status: '', producer: '', battery: false, sort: 'status', shown: 25 }); $('#lq').value = ''; draw(); });
    $('#lm').addEventListener('click', () => { st.shown += 25; draw(); });
    $('#lf').addEventListener('click', () => filterSheet(draw));
    draw();
  }

  function filterSheet(onChange) {
    const st = app.list;
    sheet(`${sheetHead('Filtry i sortowanie')}
      <p class="lbl" id="fp-l">Producent</p>
      <div class="seg seg-wide" role="group" aria-labelledby="fp-l">${PRODUCERS.map((p) => `<button type="button" data-fp="${p}" aria-pressed="${st.producer === p}">${p || 'Wszyscy'}</button>`).join('')}</div>
      <fieldset class="opts"><legend>Sortowanie</legend>
        ${SORTS.map(([k, l]) => `<label class="opt opt-s"><input type="radio" name="fs" value="${k}" ${st.sort === k ? 'checked' : ''}><span><b>${l}</b></span></label>`).join('')}
      </fieldset>
      <label class="setrow"><span><b>Tylko z akumulatorem</b><small>${D.filter((x) => x.battery).length} instalacji ma akumulator</small></span><span class="w-switch"><input type="checkbox" id="fb" ${st.battery ? 'checked' : ''}><span></span></span></label>
      <div class="sh-act"><button type="button" class="btn btn-pri" data-x id="fgo"></button><button type="button" class="btn btn-ghost" id="fr">Wyczyść</button></div>`, 'Filtry i sortowanie', (el) => {
      const upd = () => {
        const q = st.q.trim().toLowerCase();
        const n = D.filter((x) => (!st.status || x.status === st.status) && (!st.producer || x.producer === st.producer) && (!st.battery || x.battery) && (!q || (x.name + ' ' + x.place).toLowerCase().includes(q))).length;
        el.querySelector('#fgo').textContent = `Pokaż ${n} ${inst(n)}`;
        el.querySelectorAll('[data-fp]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fp === st.producer)));
        el.querySelectorAll('input[name="fs"]').forEach((i) => (i.checked = i.value === st.sort));
        el.querySelector('#fb').checked = st.battery;
        st.shown = 25; onChange();
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-fp]'); if (b) { st.producer = b.dataset.fp; upd(); }
        if (e.target.closest('#fr')) { Object.assign(st, { producer: '', battery: false, sort: 'status' }); upd(); }
      });
      el.addEventListener('change', (e) => {
        if (e.target.name === 'fs') st.sort = e.target.value;
        if (e.target.id === 'fb') st.battery = e.target.checked;
        upd();
      });
      upd();
    });
  }

  /* ---------- Ekran: szczegóły instalacji ---------- */
  function detailData(x) {
    const k = x.kWpTrue, target = (x.pct ?? 95) / 100;
    const days = W.series(x);
    const tips = days.map((_, i) => new Date(2026, 11, 11 - (30 - i)).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }));
    const avg7 = days.map((_, i) => (i < 6 ? null : days.slice(i - 6, i + 1).reduce((a, v) => a + v.act, 0) / 7));
    const last7 = days.slice(-7);
    const sumAct7 = last7.reduce((a, v) => a + v.act, 0), sumExp7 = last7.reduce((a, v) => a + v.exp, 0);
    const rm = PV.rng(x.id * 31 + 7), pvgis = [22, 40, 80, 118, 145, 146, 147, 126, 90, 55, 26, 17];
    const months = pvgis.map((p, m) => { const exp = k * p * (m === 11 ? 10 / 31 : 1); return { exp, act: exp * (0.9 + rm() * 0.18) * (m === 11 ? target : 1) }; });
    const rp = PV.rng(x.id * 53 + 1);
    const endM = x.status === 'nodata' && !x.last.startsWith('wczoraj') ? toMin(x.last) : NOWM;
    const pts = [];
    for (let m = 465; m <= endM; m += 15) {
      let v = k * 0.16 * shape(m) * (0.82 + rp() * 0.2) * target;
      if (x.status === 'fault' && m >= 540) v = 0;
      pts.push({ m, v: Math.max(0, v) });
    }
    if (pts.length && x.power > 0 && pts[pts.length - 1].v > 0) { const sc = x.power / pts[pts.length - 1].v; pts.forEach((p) => (p.v *= sc)); }
    const exp = [];
    for (let m = 465; m <= 915; m += 15) exp.push({ m, v: k * 0.165 * shape(m) });
    const showPower = !(x.status === 'nodata' && x.last.startsWith('wczoraj'));
    const models = { Huawei: k <= 12 ? 'SUN2000-10KTL-M1' : k <= 35 ? 'SUN2000-30KTL-M3' : 'SUN2000-50KTL-M3', Deye: k <= 12 ? 'SUN-10K-SG04LP3-EU' : 'SUN-50K-SG01HP3-EU', Solplanet: k <= 12 ? 'ASW10K-LT-G2' : 'ASW50K-LT' };
    const inv = Array.from({ length: x.inverters }, (_, i) => {
      const share = x.status === 'check' && x.inverters >= 2 && i === 1 ? 0.38 : 1;
      const alive = !(x.status === 'fault' || x.status === 'nodata');
      return { n: i + 1, model: models[x.producer], sn: `${x.producer.slice(0, 2).toUpperCase()}${21 + i}****${(x.id * 7 + i).toString(36).toUpperCase().padStart(3, '0')}`, alive, share,
        power: alive ? (x.power || 0) / x.inverters * share : 0, today: alive ? (x.today || 0) / x.inverters * share : null };
    });
    return { days, tips, avg7, sumAct7, sumExp7, months, pts, exp, showPower, inv, lowInv: inv.find((v) => v.share < 1) };
  }

  function vInst(r) {
    const x = byId[+r.arg];
    if (!x) { main.innerHTML = '<div class="panel empty"><b>Nie ma takiej instalacji</b><a class="link" href="#/instalacje">Wróć do listy</a></div>'; return; }
    const S = STATUS[x.status], al = alertFor(x.id), d = detailData(x), hasExp = x.kWp > 0;
    const call = {
      ok: ['Produkcja zgodna z oczekiwaną', `Ostatnie 7 dni: ${x.pct}% oczekiwanej produkcji.`],
      check: ['Do sprawdzenia', `Ostatnie 7 dni: ${x.pct}% oczekiwanej produkcji. Próg to 70% przez 3 dni.${d.lowInv ? ` Falownik ${d.lowInv.n} produkuje o ${Math.round((1 - d.lowInv.share) * 100)}% mniej niż pozostałe.` : ''}`],
      fault: ['Awaria', al ? al.reason + '.' : 'Zero produkcji w ciągu dnia.'],
      nodata: ['Brak danych', `Ostatni odczyt: ${x.last}. Sprawdź, czy falownik ma połączenie z internetem.`],
      nokwp: ['Brak mocy kWp', 'Portal zwraca moc 0 kWp, więc nie liczymy produkcji względem oczekiwanej. Wpisz moc instalacji w panelu admina.'],
    }[x.status];
    const invWord = x.inverters === 1 ? 'falownik' : x.inverters < 5 ? 'falowniki' : 'falowników';
    document.title = `${x.name} – Wariant E: Aplikacja na telefon – Panel PV`;

    main.innerHTML = `<nav class="crumbs desk-only" aria-label="Ścieżka"><a href="#/instalacje">Instalacje</a>${ic('chev')}<span>${x.name}</span></nav>
      <header class="dhead"><h1>${x.name}</h1>
        <p class="dmeta"><span>${x.producer}</span><span>${kwp(x)}</span><span>${x.place}</span>${x.battery ? '<span>z akumulatorem</span>' : ''}</p></header>
      <div class="det">
        <div class="det-main">
          <section class="callout" style="--c:${S.hex}" aria-label="Status">${dot(x.status)}<p><b>${call[0]}</b><span>${call[1]}</span></p></section>
          <div class="dact">
            ${x.status === 'nokwp' ? `<button type="button" class="btn btn-pri btn-block" data-admin>${ic('settings')}Wpisz moc w panelu admina</button>` : ''}
            ${al ? `<button type="button" class="btn ${x.status === 'nokwp' ? 'btn-ghost' : 'btn-pri'} btn-block" data-done="${al.id}">${ic('check')}Oznacz jako sprawdzone</button>` : ''}
            <div class="qa">
              <button type="button" data-wa="${x.id}">${ic('chat')}Wyślij na WhatsApp</button>
              <a href="${navUrl(x)}" target="_blank" rel="noopener">${ic('nav')}Nawiguj</a>
              <button type="button" data-pdf="${x.id}">${ic('file')}Raport dla klienta</button>
            </div>
          </div>
          <section class="panel stats" aria-label="Najważniejsze liczby">
            <div class="stat"><div class="stat-l">Moc teraz</div><div class="stat-v">${fmt(x.power)}<span>kW</span></div><div class="stat-s">${x.kWp ? fmt(x.kWp, 1) + ' kWp zainstalowane' : 'moc kWp nieznana'}</div></div>
            <div class="stat"><div class="stat-l">Produkcja dzisiaj</div><div class="stat-v">${fmt(x.today)}<span>kWh</span></div><div class="stat-s">do ${x.status === 'nodata' ? x.last : dataTime()}</div></div>
            <div class="stat"><div class="stat-l">Względem oczekiwanej, 7 dni</div><div class="stat-v">${x.pct == null ? '–' : x.pct + '%'}</div><div class="stat-s">${hasExp ? `${fmt(d.sumAct7, 0)} z ${fmt(d.sumExp7, 0)} kWh` : 'wymaga mocy kWp'}</div></div>
            <div class="stat"><div class="stat-l">Ostatni odczyt</div><div class="stat-v">${x.last}</div><div class="stat-s">${x.producer}, co 15 minut</div></div>
          </section>
          <section class="panel" aria-labelledby="pw-h">
            <div class="ph"><div><h2 id="pw-h">Moc dzisiaj</h2><p>Odczyty co 15 minut, w kW</p></div></div>
            ${d.showPower ? `${legend([['line', '#1F427F', 'Moc'], ...(hasExp ? [['dash', '#1B182E', 'Oczekiwana (PVGIS)']] : [])])}<div id="ch-pw"></div>`
              : '<div class="empty"><b>Brak odczytów z dzisiaj</b>Ostatnie dane pochodzą z wczoraj.</div>'}
          </section>
          <section class="panel" aria-labelledby="pr-h">
            <div class="ph"><div><h2 id="pr-h">Produkcja na tle oczekiwanej</h2><p id="pr-p"></p></div>
              <div class="seg" role="group" aria-label="Zakres"><button type="button" data-rg="d" aria-pressed="true">30 dni</button><button type="button" data-rg="m" aria-pressed="false">2026</button></div></div>
            <div id="pr-lg"></div><div id="ch-pr"></div>
          </section>
          <section class="panel" aria-labelledby="inv-h">
            <div class="ph"><div><h2 id="inv-h">Falowniki</h2><p>${x.inverters} ${invWord}</p></div></div>
            <ul class="inv">${d.inv.map((v) => `<li><div><b>Falownik ${v.n}</b><small>${v.model} · ${v.sn}</small>${v.share < 1 ? `<span class="flag">o ${Math.round((1 - v.share) * 100)}% mniej niż pozostałe</span>` : ''}</div>
              <div class="inv-v">${fmt(v.power)} kW<small>${v.alive ? 'Praca' : x.status === 'nodata' ? 'Brak połączenia' : 'Zatrzymany'}${v.today != null ? ', dzisiaj ' + fmt(v.today, 1) + ' kWh' : ''}</small></div></li>`).join('')}</ul>
          </section>
        </div>
        <aside class="det-side">
          <section class="panel" aria-labelledby="loc-h">
            <div class="ph"><div><h2 id="loc-h">Lokalizacja</h2><p>${x.place}, ${x.lat.toFixed(4)}, ${x.lon.toFixed(4)}</p></div>
              <div class="seg" role="group" aria-label="Rodzaj mapy"><button type="button" data-mt="m" aria-pressed="true">Mapa</button><button type="button" data-mt="k" aria-pressed="false">Satelita</button></div></div>
            <div class="dmap"><iframe title="Mapa Google: ${x.name}" src="${GMAP.embedUrl(x.lat, x.lon, 13, 'm')}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
            <div class="dmap-act"><a class="btn btn-pri" href="${navUrl(x)}" target="_blank" rel="noopener">${ic('nav')}Nawiguj</a><a class="btn btn-ghost" href="#/mapa/${x.id}">${ic('map')}Duża mapa</a></div>
          </section>
          <section class="panel" aria-labelledby="alm-h">
            <div class="ph"><div><h2 id="alm-h">Alarmy z portalu</h2><p>Aktywne i z ostatnich 30 dni</p></div></div>
            <ul class="alarms">
              ${x.status === 'fault' ? `<li>${dot('fault')}<p><b>${(al ? al.reason : 'Zero produkcji').replace('Alarm z portalu: ', '')}</b><span class="sev sev-hi">Poważny</span><small>Aktywny od: ${al ? al.since : 'dzisiaj'}</small></p></li>` : ''}
              <li>${dot('nodata')}<p><b>Odłączenie od sieci</b><span class="sev">Ostrzeżenie</span><small>28.11.2026, 13:02 do 13:41, zakończony</small></p></li>
              <li>${dot('nodata')}<p><b>Przekroczenie napięcia sieci</b><span class="sev">Mniejszy</span><small>19.11.2026, 12:15 do 12:30, zakończony</small></p></li>
            </ul>
          </section>
          <section class="panel" aria-labelledby="inf-h">
            <div class="ph"><div><h2 id="inf-h">Dane instalacji</h2></div></div>
            <dl class="dl">
              <dt>Producent</dt><dd>${x.producer}</dd>
              <dt>Moc</dt><dd>${x.kWp ? fmt(x.kWp) + ' kWp' : 'brak (0 kWp z portalu)'}</dd>
              <dt>Podłączona</dt><dd>${fmtDate(x.connected)}</dd>
              <dt>Dach</dt><dd>azymut 180°, nachylenie 30°</dd>
              <dt>Akumulator</dt><dd>${x.battery ? 'tak' : 'nie'}</dd>
              <dt>Uzysk skumulowany</dt><dd>${fmt(x.cumulative / 1000, 1)} MWh</dd>
              <dt>Rodzaj obiektu</dt><dd>${x.type}</dd>
            </dl>
          </section>
        </aside>
      </div>`;

    if (d.showPower) {
      powerChart(main.querySelector('#ch-pw'), {
        aria: `Moc instalacji w ciągu dzisiejszego dnia, teraz ${fmt(x.power)} kW`, unit: 'kW', min: x.kWpTrue * 0.05,
        nowLabel: x.status === 'nodata' ? 'ostatni odczyt' : 'teraz',
        series: [...(hasExp ? [{ name: 'Oczekiwana', color: '#1B182E', pts: d.exp, dash: true }] : []), { name: 'Moc', color: '#1F427F', pts: d.pts, fill: true, now: true }],
      });
    }
    const MN = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
    const MF = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień (do 10.12)'];
    function prod(mode) {
      const host = main.querySelector('#ch-pr'), lg = main.querySelector('#pr-lg'), p = main.querySelector('#pr-p');
      host.replaceWith(Object.assign(document.createElement('div'), { id: 'ch-pr' }));
      const el = main.querySelector('#ch-pr');
      if (mode === 'd') {
        p.textContent = 'Dzienna produkcja w kWh. Oczekiwana według PVGIS dla tej lokalizacji i dachu.';
        lg.innerHTML = legend([['bar', '#1F427F', 'Produkcja'], ...(hasExp ? [['dash', '#1B182E', 'Oczekiwana (PVGIS)']] : []), ['line', '#EF7421', 'Średnia z 7 dni']]);
        barChart(el, {
          aria: 'Produkcja dzienna z ostatnich 30 dni na tle oczekiwanej', height: 220,
          labels: d.days.map((v) => v.date), tips: d.tips,
          bars: { values: d.days.map((v) => v.act), color: '#1F427F' },
          lines: [...(hasExp ? [{ values: d.days.map((v) => v.exp), color: '#1B182E', dash: true, step: true }] : []), { values: d.avg7, color: '#EF7421' }],
          rows: (i) => [['#1F427F', 'Produkcja', fmt(d.days[i].act, 1) + ' kWh'],
            ...(hasExp ? [['#1B182E', 'Oczekiwana', fmt(d.days[i].exp, 1) + ' kWh', true], [null, 'Względem oczekiwanej', Math.round(d.days[i].act / d.days[i].exp * 100) + '%']] : []),
            ...(d.avg7[i] != null ? [['#EF7421', 'Średnia z 7 dni', fmt(d.avg7[i], 1) + ' kWh']] : [])],
        });
      } else {
        p.textContent = 'Miesięczna produkcja w kWh. Grudzień do 10.12, oczekiwana liczona za te same dni.';
        lg.innerHTML = legend([['bar', '#1F427F', 'Produkcja'], ...(hasExp ? [['dash', '#1B182E', 'Oczekiwana (PVGIS)']] : [])]);
        barChart(el, {
          aria: 'Produkcja miesięczna w 2026 roku na tle oczekiwanej', height: 220,
          labels: MN, tips: MF,
          bars: { values: d.months.map((v) => v.act), color: '#1F427F' },
          lines: hasExp ? [{ values: d.months.map((v) => v.exp), color: '#1B182E', dash: true, step: true }] : [],
          rows: (i) => [['#1F427F', 'Produkcja', fmt(d.months[i].act, 0) + ' kWh'],
            ...(hasExp ? [['#1B182E', 'Oczekiwana', fmt(d.months[i].exp, 0) + ' kWh', true], [null, 'Względem oczekiwanej', Math.round(d.months[i].act / d.months[i].exp * 100) + '%']] : [])],
        });
      }
    }
    prod('d');
    main.querySelector('[data-rg]').parentNode.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rg]'); if (!b) return;
      b.parentNode.querySelectorAll('button').forEach((v) => v.setAttribute('aria-pressed', String(v === b)));
      prod(b.dataset.rg);
    });
    main.querySelector('[data-mt]').parentNode.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mt]'); if (!b) return;
      b.parentNode.querySelectorAll('button').forEach((v) => v.setAttribute('aria-pressed', String(v === b)));
      main.querySelector('.dmap iframe').src = GMAP.embedUrl(x.lat, x.lon, b.dataset.mt === 'k' ? 18 : 13, b.dataset.mt);
    });
  }

  /* ---------- Ekran: Mapa ---------- */
  const MAPF = [['all', 'Wszystkie'], ['problems', 'Z problemami'], ['fault', 'Awaria'], ['check', 'Do sprawdzenia'], ['nodata', 'Brak danych']];
  const PIN = { fault: 20, check: 16, nodata: 13, nokwp: 13, ok: 10 };
  const DRAW = ['ok', 'nokwp', 'nodata', 'check', 'fault'];
  function vMapa(r) {
    const st = app.map;
    if (r.arg && byId[+r.arg]) st.picked = +r.arg;
    main.classList.add('is-map');
    const match = (x) => st.filter === 'all' || (st.filter === 'problems' ? x.status !== 'ok' : x.status === st.filter);
    const problems = openAlerts().filter((a) => a.status === 'fault' || a.status === 'check').map((a) => byId[a.inst]).sort((a, b) => b.kWpTrue - a.kWpTrue);
    main.innerHTML = `<div class="mapv">
        <div class="mapbox"><div class="gmap" id="gm"></div>
          <div class="chips mchips" role="group" aria-label="Pokaż na mapie">${MAPF.map(([k, l]) => `<button type="button" class="chip" data-mf="${k}" aria-pressed="${st.filter === k}">${k !== 'all' && k !== 'problems' ? dot(k) : ''}${l}</button>`).join('')}</div>
        </div>
        <aside class="mside">
          <h1 class="map-h">Mapa instalacji</h1>
          <div class="msel" id="msel" aria-live="polite"></div>
          <section class="panel mlist desk-only" aria-labelledby="ml-h">
            <div class="ph"><div><h2 id="ml-h">Wymagają uwagi</h2><p>Awarie i do sprawdzenia, od największych</p></div></div>
            <ul>${problems.map((x) => `<li><button type="button" data-pick="${x.id}">${dot(x.status)}<span><b>${x.name}</b><small>${kwp(x)} · ${x.pct == null ? '–' : x.pct + '%'} oczekiwanej</small></span></button></li>`).join('')}</ul>
          </section>
        </aside>
      </div>`;
    const pts = () => D.filter(match).sort((a, b) => DRAW.indexOf(a.status) - DRAW.indexOf(b.status)).map((x) => ({
      id: x.id, lat: x.lat, lon: x.lon, color: STATUS[x.status].hex, size: PIN[x.status], title: x.name,
      sub: `${STATUS[x.status].label}${x.power != null ? ', teraz ' + fmt(x.power, 1) + ' kW' : ''}`,
      icon: x.status === 'fault' || x.status === 'check' ? W.icon(STATUS[x.status].icon) : '',
    }));
    if (st.picked && !match(byId[st.picked])) st.picked = null;
    const focus = r.arg && byId[+r.arg];
    const gm = GMAP(main.querySelector('#gm'), { points: pts(), fit: !focus, center: focus ? [focus.lat, focus.lon] : undefined, zoom: focus ? 12 : 9, onPick: (p) => pick(p.id) });
    if (st.picked) gm.select(st.picked);
    const msel = main.querySelector('#msel');
    function sel() {
      const x = st.picked && byId[st.picked];
      if (!x) {
        const n = D.filter(match).length;
        msel.className = 'msel msel-hint';
        msel.innerHTML = `${ic('pin')}<p>Dotknij kropki, żeby zobaczyć instalację. Na mapie: ${n} ${inst(n)}.</p>`;
        return;
      }
      const al = alertFor(x.id);
      msel.className = 'msel';
      msel.innerHTML = `<div class="msel-h">${badge(x.status)}<button type="button" class="hbtn hbtn-d" data-unpick aria-label="Zamknij podgląd">${ic('x')}</button></div>
        <a class="msel-n" href="#/instalacja/${x.id}">${x.name}</a>
        <p class="msel-m">${x.producer} · ${kwp(x)} · teraz ${x.power == null ? '–' : fmt(x.power, 1) + ' kW'}</p>
        <p class="msel-r">${al ? al.reason : STATUS[x.status].hint}</p>
        <div class="msel-p">${x.pct == null ? '' : `<span>Względem oczekiwanej</span>${prodBar(x.pct, x.status)}`}</div>
        <div class="qa">
          <a href="#/instalacja/${x.id}">${ic('list')}Szczegóły</a>
          <a href="${navUrl(x)}" target="_blank" rel="noopener">${ic('nav')}Nawiguj</a>
          <button type="button" data-wa="${x.id}">${ic('chat')}WhatsApp</button>
        </div>`;
    }
    function pick(id) { st.picked = id; gm.select(id); sel(); }
    main.addEventListener('click', (e) => {
      const f = e.target.closest('[data-mf]');
      if (f) {
        st.filter = f.dataset.mf;
        main.querySelectorAll('[data-mf]').forEach((b) => b.setAttribute('aria-pressed', String(b === f)));
        if (st.picked && !match(byId[st.picked])) st.picked = null;
        gm.set(pts(), true); if (st.picked) gm.select(st.picked); sel();
        return;
      }
      if (e.target.closest('[data-unpick]')) { st.picked = null; gm.select(null); sel(); return; }
      const p = e.target.closest('[data-pick]');
      if (p) {
        const x = byId[+p.dataset.pick];
        if (!match(x)) { st.filter = 'all'; main.querySelectorAll('[data-mf]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mf === 'all'))); gm.set(pts()); }
        gm.view([x.lat, x.lon], Math.max(gm.zoom, 11)); pick(x.id);
      }
    });
    sel();
  }

  /* ---------- Ekran: Do sprawdzenia ---------- */
  function vAlerty() {
    const st = app.alerts;
    const op = openAlerts(), done = AL.filter((a) => a.checked);
    const byP = (a, b) => (byId[a.inst].pct ?? 0) - (byId[b.inst].pct ?? 0);
    main.innerHTML = `<div class="phead"><div><h1>Do sprawdzenia</h1><p>Alerty od najpoważniejszych. Po sprawdzeniu instalacji oznacz alert i dopisz, co ustalono.</p></div></div>
      <div class="seg seg-wide atabs" role="group" aria-label="Które alerty">
        <button type="button" data-tab="open" aria-pressed="${st.tab === 'open'}">Otwarte <em>${op.length}</em></button>
        <button type="button" data-tab="done" aria-pressed="${st.tab === 'done'}">Sprawdzone <em>${done.length}</em></button></div>
      ${st.tab === 'open' ? `<div class="chips achips" role="group" aria-label="Rodzaj alertu">
        <button type="button" class="chip" data-as="" aria-pressed="${!st.status}">Wszystkie <em>${op.length}</em></button>
        ${SEV.map((s) => `<button type="button" class="chip" data-as="${s}" aria-pressed="${st.status === s}">${dot(s)}${STATUS[s].label} <em>${op.filter((a) => a.status === s).length}</em></button>`).join('')}</div>` : ''}
      <div id="al"></div>`;
    const box = main.querySelector('#al');
    if (st.tab === 'done') {
      const list = done.slice().sort((a, b) => (a.checked.at < b.checked.at ? 1 : -1));
      box.innerHTML = list.length ? `<div class="agrid agrid-3">${list.map(acard).join('')}</div>` : '<div class="panel empty"><b>Nic jeszcze nie sprawdzono</b>Sprawdzone alerty z notatkami trafią tutaj.</div>';
    } else {
      const groups = SEV.filter((g) => !st.status || st.status === g).map((g) => {
        const items = op.filter((a) => a.status === g).sort(byP);
        if (!items.length) return '';
        const lim = st.more[g] ? items.length : 6;
        return `<section class="grp" aria-labelledby="g-${g}">
          <div class="grp-h"><h2 id="g-${g}">${badge(g)}<span class="grp-n">${items.length}</span></h2><p>${STATUS[g].hint}</p></div>
          <div class="agrid agrid-3">${items.slice(0, lim).map(acard).join('')}</div>
          ${items.length > lim ? `<div class="lmore"><button type="button" class="btn btn-ghost" data-more="${g}">Pokaż jeszcze ${items.length - lim}</button></div>` : ''}
        </section>`;
      }).join('');
      box.innerHTML = groups || '<div class="panel empty"><b>Wszystko sprawdzone</b>Nowe alerty pojawią się po kolejnym odczycie z portali.</div>';
    }
    main.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { st.tab = t.dataset.tab; render(true); return; }
      const s = e.target.closest('[data-as]'); if (s) { st.status = s.dataset.as; render(true); return; }
      const m = e.target.closest('[data-more]'); if (m) { st.more[m.dataset.more] = true; render(true); }
    });
  }

  /* ---------- Ekran: Więcej ---------- */
  function vWiecej() {
    const last = PV.reports[0];
    main.innerHTML = `<div class="phead"><div><h1>Więcej</h1></div></div>
      <div class="more">
        <div class="more-col">
          <section class="panel acct" aria-label="Konto"><span class="avatar avatar-l" aria-hidden="true">${ME.ini}</span><div><b>${ME.name}</b><small>${ME.role}: wszystkie instalacje, oznaczanie alertów</small></div></section>
          <section class="panel" aria-labelledby="mt-h"><h2 class="sr" id="mt-h">Narzędzia</h2><ul class="menu">
            <li><a class="mrow" href="#/raporty"><span class="mrow-i">${ic('file')}</span><span class="mrow-t"><b>Raporty</b><small>Ostatni: ${last.name}, ${last.when}</small></span>${ic('chev', 'i chev')}</a></li>
            <li><a class="mrow" href="#/whatsapp"><span class="mrow-i mrow-wa">${ic('chat')}</span><span class="mrow-t"><b>Powiadomienia WhatsApp</b><small>${PV.waGroups.length} grupy odbiorców, ${PV.waLog.length} ostatnich wiadomości</small></span>${ic('chev', 'i chev')}</a></li>
            <li><a class="mrow" href="#/powiadomienia"><span class="mrow-i">${ic('bell')}</span><span class="mrow-t"><b>Powiadomienia na tym telefonie</b><small>Awarie od razu, reszta zbiorczo o 16:00</small></span>${ic('chev', 'i chev')}</a></li>
          </ul></section>
        </div>
        <div class="more-col">
          ${app.installed ? `<section class="panel install-ok">${ic('check')}<p><b>Panel PV jest na ekranie głównym</b>Otwierasz go jak aplikację. Bez internetu pokaże ostatnie pobrane dane.</p></section>`
            : `<section class="install install-m" aria-labelledby="ins2-h"><span class="install-ico">${W.logo('install-logo')}</span><div><h2 id="ins2-h">Dodaj Panel PV do ekranu głównego</h2><p>Bez sklepu z aplikacjami. Ikona pojawi się obok innych aplikacji na telefonie.</p></div><div class="install-act"><button type="button" class="btn btn-pri" data-install>${ic('install')}Dodaj</button></div></section>`}
          <section class="panel" aria-labelledby="mo-h"><h2 class="sr" id="mo-h">Ustawienia i konto</h2><ul class="menu">
            <li><label class="mrow"><span class="mrow-i">${ic('wifioff')}</span><span class="mrow-t"><b>Pokaż widok bez internetu</b><small>Do makiety: tak wygląda aplikacja przy braku zasięgu</small></span><span class="w-switch"><input type="checkbox" id="offT" ${app.offline ? 'checked' : ''}><span></span></span></label></li>
            <li><button type="button" class="mrow" data-admin><span class="mrow-i">${ic('settings')}</span><span class="mrow-t"><b>Panel admina</b><small>Progi, moc kWp, użytkownicy. Otwiera się w przeglądarce.</small></span>${ic('ext', 'i chev')}</button></li>
            <li><a class="mrow" href="#/logowanie"><span class="mrow-i">${ic('logout')}</span><span class="mrow-t"><b>Wyloguj się</b><small>Na tym telefonie</small></span></a></li>
          </ul></section>
        </div>
      </div>
      <p class="foot">Panel PV, wersja 0.1. Dane z ${dataTime()}. <a href="../../index.html">Wszystkie warianty</a></p>`;
    main.querySelector('#offT').addEventListener('change', (e) => setOffline(e.target.checked));
  }

  /* ---------- Ekran: powiadomienia na telefonie ---------- */
  function vPowiadomienia() {
    const n = app.notif;
    const rows = [
      ['fault', 'Awaria instalacji', 'Od razu'],
      ['check', 'Nowe do sprawdzenia', 'Zbiorczo o 7:30 i 16:00'],
      ['nodata', 'Brak danych dłużej niż 4 godziny', 'Od razu'],
      ['report', 'Raport gotowy', 'Gdy raport tygodniowy lub miesięczny jest gotowy'],
      ['collector', 'Błąd kolektora', 'Dla działu IT: nieudane pobieranie z portalu'],
    ];
    main.innerHTML = `<nav class="crumbs desk-only" aria-label="Ścieżka"><a href="#/wiecej">Więcej</a>${ic('chev')}<span>Powiadomienia na tym telefonie</span></nav>
      <div class="phead"><div><h1>Powiadomienia na tym telefonie</h1><p>Co ma przychodzić na ten telefon. Wiadomości WhatsApp dla grup ustawiasz osobno.</p></div></div>
      <div class="more">
        <div class="more-col">
          <section class="panel pstate" aria-label="Stan powiadomień">
            <span class="pstate-i">${ic('bell')}</span><p><b>Powiadomienia są włączone</b>Przychodzą także przy zamkniętej aplikacji. Dotknięcie otwiera instalację.</p>
            <button type="button" class="btn btn-ghost btn-block" data-notify>${ic('send')}Wyślij próbne powiadomienie</button>
          </section>
          <section class="panel" aria-labelledby="pn-h"><div class="ph"><div><h2 id="pn-h">O czym powiadamiać</h2></div></div><ul class="menu">
            ${rows.map(([k, t, s]) => `<li><label class="mrow"><span class="mrow-t"><b>${t}</b><small>${s}</small></span><span class="w-switch"><input type="checkbox" data-n="${k}" ${n[k] ? 'checked' : ''}><span></span></span></label></li>`).join('')}
          </ul></section>
        </div>
        <div class="more-col">
          <section class="panel" aria-labelledby="ps-h"><div class="ph"><div><h2 id="ps-h">Które instalacje</h2><p>Mniejsze instalacje i tak trafiają na listę Do sprawdzenia.</p></div></div>
            <div class="pb"><div class="seg seg-wide" role="group" aria-label="Wielkość instalacji">${[['all', 'Wszystkie'], ['50', 'Od 50 kWp'], ['100', 'Od 100 kWp']].map(([k, l]) => `<button type="button" data-size="${k}" aria-pressed="${n.size === k}">${l}</button>`).join('')}</div></div></section>
          <section class="panel" aria-label="Cisza nocna"><ul class="menu"><li><label class="mrow"><span class="mrow-t"><b>Cisza nocna od 21:00 do 6:00</b><small>Awarie instalacji powyżej 100 kWp przychodzą zawsze</small></span><span class="w-switch"><input type="checkbox" data-n="night" ${n.night ? 'checked' : ''}><span></span></span></label></li></ul></section>
          <section class="panel"><ul class="menu"><li><a class="mrow" href="#/whatsapp"><span class="mrow-i mrow-wa">${ic('chat')}</span><span class="mrow-t"><b>Powiadomienia WhatsApp dla grup</b><small>Serwis, nadzór prac, właściciel, dział IT</small></span>${ic('chev', 'i chev')}</a></li></ul></section>
        </div>
      </div>`;
    main.addEventListener('change', (e) => { const k = e.target.dataset.n; if (k) { n[k] = e.target.checked; toast('Zapisano'); } });
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-size]'); if (!b) return;
      n.size = b.dataset.size; main.querySelectorAll('[data-size]').forEach((v) => v.setAttribute('aria-pressed', String(v === b))); toast('Zapisano');
    });
  }

  /* ---------- Ekrany z widokami wspólnymi ---------- */
  function vRaporty() {
    main.innerHTML = `<div class="phead"><div><h1>Raporty</h1><p>Gotowe raporty dla nadzoru, właściciela i klientów. Pobierz od razu albo ustaw wysyłkę co tydzień lub co miesiąc.</p></div></div>
      <section class="panel view" id="view"></section>`;
    W.reports(main.querySelector('#view'));
  }
  function vWhatsapp() {
    main.innerHTML = `<div class="phead"><div><h1>Powiadomienia WhatsApp</h1><p>Kto dostaje jakie wiadomości z panelu. Pojedynczą instalację wyślesz przyciskiem „Wyślij na WhatsApp” w jej szczegółach.</p></div></div>
      <section class="panel view" id="view"></section>`;
    W.whatsapp(main.querySelector('#view'));
  }

  /* ---------- Ekran: logowanie ---------- */
  function vLogin() {
    main.innerHTML = `<div class="login">
      <div class="login-art"><div class="brand">${W.logo('brand-mark')}<b>SPR Polska</b></div>
        <div><h1>Panel PV</h1><p>Instalacje fotowoltaiczne SPR Polska w jednym miejscu. Awarie i spadki produkcji widać od razu, także na telefonie.</p></div></div>
      <div class="login-form"><form novalidate>
        <h2>Zaloguj się</h2>
        <div class="field"><label for="em">E-mail</label><input class="input" id="em" type="email" autocomplete="username" inputmode="email"></div>
        <div class="field"><label for="pw">Hasło</label><div class="pw"><input class="input" id="pw" type="password" autocomplete="current-password"><button type="button" id="pws" aria-pressed="false">Pokaż</button></div></div>
        <label class="chk"><input type="checkbox" checked> Nie wylogowuj mnie na tym urządzeniu</label>
        <button class="btn btn-pri btn-block" type="submit">Zaloguj się</button>
        <p class="help">Nie pamiętasz hasła? Napisz do działu IT. Konto zakłada administrator.</p>
        <p class="help"><a href="../../index.html">Wszystkie warianty</a></p>
      </form></div></div>`;
    const pw = main.querySelector('#pw'), b = main.querySelector('#pws');
    b.addEventListener('click', () => { const s = pw.type === 'password'; pw.type = s ? 'text' : 'password'; b.textContent = s ? 'Ukryj' : 'Pokaż'; b.setAttribute('aria-pressed', String(s)); });
    main.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); go('#/dzis'); });
  }

  /* ---------- Routing ---------- */
  const VIEWS = { dzis: vDzis, instalacje: vInstalacje, instalacja: vInst, mapa: vMapa, alerty: vAlerty, wiecej: vWiecej, raporty: vRaporty, whatsapp: vWhatsapp, powiadomienia: vPowiadomienia, logowanie: vLogin };
  const TITLES = { dzis: 'Dziś', instalacje: 'Instalacje', mapa: 'Mapa', alerty: 'Do sprawdzenia', wiecej: 'Więcej', raporty: 'Raporty', whatsapp: 'WhatsApp', powiadomienia: 'Powiadomienia', logowanie: 'Logowanie' };
  let cur = null;
  function parse() {
    const h = location.hash.replace(/^#\/?/, '') || 'dzis';
    const [path, qs] = h.split('?');
    const [name, arg] = path.split('/');
    return { name, arg, q: new URLSearchParams(qs || ''), key: name + '/' + (arg || '') };
  }
  function render(keep) {
    const r = parse();
    if (!VIEWS[r.name]) { location.replace('#/dzis'); return; }
    const from = cur, y = window.scrollY;
    if (from && !keep) app.scroll[from.key] = y;
    if (!keep) {
      const s = app.stack;
      if (s[s.length - 2] === r.key) s.pop(); else if (s[s.length - 1] !== r.key) s.push(r.key);
      if (s.length > 50) s.shift();
    }
    cur = r;
    if (sheetClose) sheetClose(true);
    main.className = '';
    document.body.classList.toggle('no-shell', r.name === 'logowanie');
    document.body.classList.toggle('sub', !!PARENT[r.name]);
    document.title = `${TITLES[r.name]} – Wariant E: Aplikacja na telefon – Panel PV`;
    if (r.name === 'dzis') document.title = 'Wariant E: Aplikacja na telefon – Panel PV';
    shell(r);
    // nowy element main, żeby nasłuchiwania poprzedniego ekranu nie zostały
    const fresh = main.cloneNode(false); main.replaceWith(fresh); mainRef(fresh);
    VIEWS[r.name](r);
    if (keep) { window.scrollTo(0, y); return; }
    const back = from && from.name === 'instalacja' && (r.name === 'instalacje' || r.name === 'alerty' || r.name === 'dzis');
    window.scrollTo(0, back && app.scroll[r.key] != null ? app.scroll[r.key] : 0);
    if (from) main.focus({ preventScroll: true });
  }
  function mainRef(el) { main = el; }
  window.addEventListener('hashchange', () => render());
  render();
})();
