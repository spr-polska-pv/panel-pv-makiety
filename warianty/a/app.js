/* Wspólne elementy makiet: ikony, formaty, nagłówek, wykresy */
(function () {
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
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',
    chat: '<path d="M4 19.5 5.3 15A8 8 0 1 1 9 18.7z"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  };
  const icon = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

  const STATUS = {
    fault:  { label: 'Awaria', short: 'Awaria', color: 'var(--fault)', hex: '#D63B2F', icon: 'bolt', rank: 0,
              hint: 'Alarm z portalu albo zero produkcji w dzień' },
    check:  { label: 'Do sprawdzenia', short: 'Do sprawdzenia', color: 'var(--check)', hex: '#E3A008', icon: 'warn', rank: 1,
              hint: 'Poniżej 70% oczekiwanej produkcji przez 3 dni' },
    nodata: { label: 'Brak danych', short: 'Brak danych', color: 'var(--nodata)', hex: '#8A8F9C', icon: 'clock', rank: 2,
              hint: 'Brak odczytu ponad 2 godziny w dzień' },
    nokwp:  { label: 'Brak mocy kWp', short: 'Brak kWp', color: 'var(--nokwp)', hex: '#6B5FB5', icon: 'question', rank: 3,
              hint: 'Portal zwraca 0 kWp, wpisz moc w panelu admina' },
    ok:     { label: 'OK', short: 'OK', color: 'var(--ok)', hex: '#2E9D5B', icon: 'check', rank: 4,
              hint: 'Produkcja zgodna z oczekiwaną' },
  };
  const ORDER = ['ok', 'check', 'fault', 'nodata', 'nokwp'];

  const nf = (d) => new Intl.NumberFormat('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = (v, d = 2) => (v == null ? '–' : nf(d).format(v));
  const fmtDate = (iso) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };

  const statusBadge = (s, withLabel = true) => {
    const m = STATUS[s];
    return `<span class="st"><span class="dot" style="background:${m.color}">${icon(m.icon)}</span>${withLabel ? m.short : `<span class="sr">${m.label}</span>`}</span>`;
  };

  const prodBar = (pct, status) => {
    if (pct == null) return '<span class="dim">–</span>';
    const max = 130;
    const w = Math.min(pct, max) / max * 100;
    const col = status === 'fault' ? 'var(--fault)' : pct < 70 ? 'var(--check)' : 'var(--blue)';
    return `<span class="prod"><span class="prod-v">${pct}%</span><span class="prod-track" title="Próg 70% i 100% oczekiwanej"><span class="prod-bar" style="width:${w}%;background:${col}"></span><i class="t70" style="left:${70 / max * 100}%"></i><i class="t100" style="left:${100 / max * 100}%"></i></span></span>`;
  };

  const logo = `<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
    <g fill="#E0322A">${Array.from({ length: 14 }, (_, i) => `<path d="M20 1.5 22 9h-4z" transform="rotate(${i * 360 / 14} 20 20)"/>`).join('')}</g>
    <circle cx="20" cy="20" r="10.5" fill="#F5D20F"/></svg>`;

  function shell(active) {
    const open = window.PV.alerts.filter((a) => !a.checked).length;
    const top = document.createElement('header');
    top.className = 'top';
    top.innerHTML = `<div class="top-in">
      <a class="brand" href="lista.html">${logo}<span>SPR Polska</span><small>Panel PV</small></a>
      <nav class="nav" aria-label="Główna">
        <a href="lista.html" ${active === 'lista' ? 'aria-current="page"' : ''}>Instalacje</a>
        <a href="alerty.html" ${active === 'alerty' ? 'aria-current="page"' : ''}>Do sprawdzenia <span class="badge">${open}</span></a>
        <a href="raporty.html" ${active === 'raporty' ? 'aria-current="page"' : ''}>Raporty</a>
        <a href="powiadomienia.html" ${active === 'wa' ? 'aria-current="page"' : ''}>WhatsApp</a>
      </nav>
      <div class="top-right">
        <span class="sync" title="Kolektor pobiera dane co 15 minut">Dane z ${window.PV.NOW.time}</span>
        <a class="admin-link" href="#" onclick="return false" title="Ustawienia progów i mocy kWp">Panel admina</a>
        <span class="user"><span class="avatar">MW</span><span>M. Wiśniewski</span></span>
      </div></div>`;
    document.body.prepend(top);

    const tab = document.createElement('nav');
    tab.className = 'tabbar';
    tab.setAttribute('aria-label', 'Główna');
    tab.innerHTML = `
      <a href="lista.html" ${active === 'lista' || active === 'inst' ? 'aria-current="page"' : ''}>${icon('list')}Instalacje</a>
      <a href="alerty.html" ${active === 'alerty' ? 'aria-current="page"' : ''}>${icon('bell')}<span class="badge">${open}</span>Do sprawdzenia</a>
      <a href="raporty.html" ${active === 'raporty' ? 'aria-current="page"' : ''}>${icon('file')}Raporty</a>
      <a href="powiadomienia.html" ${active === 'wa' ? 'aria-current="page"' : ''}>${icon('chat')}WhatsApp</a>`;
    document.body.append(tab);
  }

  /* ---------- Wykresy (SVG) ---------- */
  function niceTicks(max, count = 4) {
    if (max <= 0) return [0, 1];
    const raw = max / count, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    const out = []; for (let v = 0; v <= Math.ceil(max / step) * step + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }
  const tickFmt = (v) => (v >= 10000 ? nf(0).format(v / 1000) + ' tys.' : nf(v % 1 ? 1 : 0).format(v));

  // Słupki + linie na jednej osi Y
  function combo(el, o) {
    const tip = document.createElement('div'); tip.className = 'tip'; el.append(tip);
    const svgWrap = document.createElement('div'); el.prepend(svgWrap);
    const H = o.height || 260, M = { t: 10, r: 8, b: 26, l: 46 };
    function draw() {
      const W = el.clientWidth - 22; if (W < 100) return;
      const n = o.labels.length, iw = W - M.l - M.r, ih = H - M.t - M.b;
      const all = [...o.bars.values, ...o.lines.flatMap((l) => l.values)].filter((v) => v != null);
      const ticks = niceTicks(Math.max(...all) * 1.05);
      const top = ticks[ticks.length - 1];
      const y = (v) => M.t + ih - (v / top) * ih;
      const band = iw / n, bw = Math.min(24, band * 0.62);
      const x = (i) => M.l + band * i + band / 2;
      let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${o.aria}">`;
      s += '<g class="grid">' + ticks.map((t) => `<line x1="${M.l}" x2="${W - M.r}" y1="${y(t)}" y2="${y(t)}"/>`).join('') + '</g>';
      s += '<g class="axis">' + ticks.map((t) => `<text x="${M.l - 8}" y="${y(t) + 4}" text-anchor="end">${tickFmt(t)}</text>`).join('');
      const every = Math.ceil(n / Math.max(2, Math.floor(iw / 58)));
      o.labels.forEach((l, i) => { if (i % every === 0 || i === n - 1 && n < 15) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${l}</text>`; });
      s += '</g>';
      o.bars.values.forEach((v, i) => {
        if (v == null) return;
        const h = Math.max(0, y(0) - y(v)), x0 = x(i) - bw / 2, rr = Math.min(4, h, bw / 2);
        const col = o.bars.colorFn ? o.bars.colorFn(i) : o.bars.color;
        s += `<path d="M${x0},${y(0)}V${y(0) - h + rr}Q${x0},${y(0) - h} ${x0 + rr},${y(0) - h}H${x0 + bw - rr}Q${x0 + bw},${y(0) - h} ${x0 + bw},${y(0) - h + rr}V${y(0)}Z" fill="${col}"/>`;
      });
      o.lines.forEach((l) => {
        let d = '';
        l.values.forEach((v, i) => {
          if (v == null) return;
          if (l.step) { const a = x(i) - band / 2, b = x(i) + band / 2; d += (d ? `L${a},${y(v)}` : `M${a},${y(v)}`) + `L${b},${y(v)}`; }
          else d += (d ? 'L' : 'M') + `${x(i)},${y(v)}`;
        });
        s += `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="2" ${l.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      });
      s += `<line class="xh" x1="0" x2="0" y1="${M.t}" y2="${y(0)}" stroke="#1B182E" stroke-opacity=".25" visibility="hidden"/>`;
      s += `<rect x="${M.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      svgWrap.innerHTML = s;
      const svg = svgWrap.querySelector('svg'), xh = svg.querySelector('.xh');
      svg.onmousemove = (e) => {
        const rect = svg.getBoundingClientRect(), px = (e.clientX - rect.left) * (W / rect.width);
        const i = Math.max(0, Math.min(n - 1, Math.floor((px - M.l) / band)));
        xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('visibility', 'visible');
        tip.innerHTML = `<b>${o.tipLabels[i]}</b>` + o.tipRows(i).map(([c, k, v]) => `<div><span><i style="background:${c}"></i>${k}</span><span>${v}</span></div>`).join('');
        const left = (x(i) / W) * rect.width + 22;
        tip.style.left = Math.min(left, el.clientWidth - tip.offsetWidth - 8) + 'px';
        tip.style.top = '12px'; tip.classList.add('on');
      };
      svg.onmouseleave = () => { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); };
    }
    draw(); new ResizeObserver(draw).observe(el);
    return { redraw: draw };
  }

  // Wykres mocy w ciągu dnia (krzywa z delikatnym wypełnieniem)
  function area(el, o) {
    const tip = document.createElement('div'); tip.className = 'tip'; el.append(tip);
    const svgWrap = document.createElement('div'); el.prepend(svgWrap);
    const H = o.height || 200, M = { t: 10, r: 10, b: 26, l: 40 };
    const t0 = 6 * 60, t1 = 17 * 60;
    function draw() {
      const W = el.clientWidth - 22; if (W < 100) return;
      const iw = W - M.l - M.r, ih = H - M.t - M.b;
      const ticks = niceTicks(o.max * 1.05, 3), top = ticks[ticks.length - 1];
      const x = (m) => M.l + (m - t0) / (t1 - t0) * iw, y = (v) => M.t + ih - v / top * ih;
      let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${o.aria}">`;
      s += '<g class="grid">' + ticks.map((t) => `<line x1="${M.l}" x2="${W - M.r}" y1="${y(t)}" y2="${y(t)}"/>`).join('') + '</g><g class="axis">';
      s += ticks.map((t) => `<text x="${M.l - 8}" y="${y(t) + 4}" text-anchor="end">${tickFmt(t)}</text>`).join('');
      [6, 8, 10, 12, 14, 16].forEach((h) => { s += `<text x="${x(h * 60)}" y="${H - 6}" text-anchor="middle">${h}:00</text>`; });
      s += '</g>';
      const pts = o.points;
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.m)},${y(p.v)}`).join('');
      s += `<path d="${line}L${x(pts[pts.length - 1].m)},${y(0)}L${x(pts[0].m)},${y(0)}Z" fill="#1F427F" fill-opacity=".1"/>`;
      if (o.expected) s += `<path d="${o.expected.map((p, i) => `${i ? 'L' : 'M'}${x(p.m)},${y(p.v)}`).join('')}" fill="none" stroke="#1B182E" stroke-width="2" stroke-dasharray="5 4"/>`;
      s += `<path d="${line}" fill="none" stroke="#1F427F" stroke-width="2" stroke-linejoin="round"/>`;
      const last = pts[pts.length - 1];
      s += `<line x1="${x(last.m)}" x2="${x(last.m)}" y1="${M.t}" y2="${y(0)}" stroke="#1B182E" stroke-opacity=".2"/>`;
      s += `<circle cx="${x(last.m)}" cy="${y(last.v)}" r="5" fill="#1F427F" stroke="#fff" stroke-width="2"/>`;
      s += `<text x="${x(last.m) + 8}" y="${M.t + 10}" font-size="11.5" fill="#6E6C80">teraz</text>`;
      s += `<line class="xh" y1="${M.t}" y2="${y(0)}" stroke="#1B182E" stroke-opacity=".25" visibility="hidden"/>`;
      s += `<rect x="${M.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      svgWrap.innerHTML = s;
      const svg = svgWrap.querySelector('svg'), xh = svg.querySelector('.xh');
      svg.onmousemove = (e) => {
        const rect = svg.getBoundingClientRect(), px = (e.clientX - rect.left) * (W / rect.width);
        const m = t0 + (px - M.l) / iw * (t1 - t0);
        let best = pts[0]; pts.forEach((p) => { if (Math.abs(p.m - m) < Math.abs(best.m - m)) best = p; });
        xh.setAttribute('x1', x(best.m)); xh.setAttribute('x2', x(best.m)); xh.setAttribute('visibility', 'visible');
        const hh = `${Math.floor(best.m / 60)}:${String(best.m % 60).padStart(2, '0')}`;
        tip.innerHTML = `<b>${hh}</b><div><span><i style="background:#1F427F"></i>Moc</span><span>${fmt(best.v)} kW</span></div>`;
        tip.style.left = Math.min((x(best.m) / W) * rect.width + 22, el.clientWidth - tip.offsetWidth - 8) + 'px';
        tip.style.top = '12px'; tip.classList.add('on');
      };
      svg.onmouseleave = () => { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); };
    }
    draw(); new ResizeObserver(draw).observe(el);
  }

  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.innerHTML = icon('ok') + msg; t.classList.add('on');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
  }

  window.UI = { icon, STATUS, ORDER, fmt, fmtDate, statusBadge, prodBar, logo, shell, combo, area, toast };
})();
