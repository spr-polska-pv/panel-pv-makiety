/* Wariant B: Pulpit. Jedna strona z trasami w adresie (#pulpit, #instalacje, #alerty, #raporty, #whatsapp). */
(function () {
  const PV = window.PV, W = window.W;
  const { icon, STATUS: S, ORDER, fmt, badge, prodBar, byId } = W;
  const D = PV.installations;
  const SEV = ['fault', 'check', 'nodata', 'nokwp'];
  const BLUE = '#1F427F', INK = '#1B182E';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sum = (k) => D.reduce((a, x) => a + (x[k] || 0), 0);
  const openAlerts = () => PV.alerts.filter((a) => !a.checked);
  const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const NOW_M = +PV.NOW.time.slice(0, 2) * 60 + +PV.NOW.time.slice(3);
  const NEXT = hm(NOW_M + 15);
  const CO2 = 0.7; // kg CO₂ na kWh, przybliżony wskaźnik dla energii z sieci w Polsce
  const plural = (n, one, few, many) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
  const zl = (v) => (v >= 1e6 ? fmt(v / 1e6, 2) + ' mln zł' : v >= 1e4 ? fmt(v / 1000, 1) + ' tys. zł' : fmt(v, 0) + ' zł');
  const energy = (kwh) => (kwh >= 1e6 ? [fmt(kwh / 1e6, 2), 'GWh'] : kwh >= 1e4 ? [fmt(kwh / 1e3, 1), 'MWh'] : [fmt(kwh, 0), 'kWh']);
  const dot = (s) => `<span class="w-dot" style="background:${S[s].hex}" aria-hidden="true">${icon(S[s].icon)}</span>`;
  const sevSort = (a, b) => SEV.indexOf(a.status) - SEV.indexOf(b.status) ||
    (a.status === 'fault' ? byId[b.inst].kWpTrue - byId[a.inst].kWpTrue : (byId[a.inst].pct ?? 0) - (byId[b.inst].pct ?? 0));

  /* ---------- Nagłówek ---------- */
  $('#logo').outerHTML = W.logo('brand-mark');
  $('#sync').textContent = `Dane z ${PV.NOW.time}`;
  $('#admin').addEventListener('click', () => W.toast('Panel admina Django nie jest częścią makiety'));
  function badges() { const n = openAlerts().length; $$('[data-badge]').forEach((b) => (b.textContent = n)); }
  badges();

  /* ---------- Wykres: słupki, linie i obszar na jednej osi Y ---------- */
  function niceTicks(max, count = 4) {
    if (max <= 0) return [0, 1];
    const raw = max / count, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    const out = []; for (let v = 0; v <= Math.ceil(max / step) * step + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }
  const tickFmt = (v) => fmt(v, v % 1 ? (v * 10 % 1 ? 2 : 1) : 0);

  function chart(el, o) {
    el.innerHTML = '';
    const wrap = document.createElement('div'), tip = document.createElement('div');
    tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); el.append(wrap, tip);
    const H = o.height || 260, M = { t: 24, r: 10, b: 26, l: 46 };
    let g = null, cur = -1;
    function draw() {
      const Wd = el.clientWidth - 22; if (Wd < 100) return;
      const n = o.labels.length, iw = Wd - M.l - M.r, ih = H - M.t - M.b;
      const ticks = niceTicks(Math.max(...o.series.flatMap((s) => s.values).filter((v) => v != null)) * 1.05);
      const top = ticks[ticks.length - 1];
      const y = (v) => M.t + ih - (v / top) * ih, band = iw / n, x = (i) => M.l + band * i + band / 2;
      const bw = Math.min(18, band * 0.6);
      let s = `<svg viewBox="0 0 ${Wd} ${H}" height="${H}" role="img" aria-label="${o.aria}" tabindex="0">`;
      s += '<g class="grid">' + ticks.map((t) => `<line x1="${M.l}" x2="${Wd - M.r}" y1="${y(t)}" y2="${y(t)}"/>`).join('') + '</g>';
      s += `<g class="axis"><text x="${M.l - 8}" y="11" text-anchor="end">${o.unit}</text>`;
      s += ticks.map((t) => `<text x="${M.l - 8}" y="${y(t) + 4}" text-anchor="end">${tickFmt(t)}</text>`).join('');
      const every = Math.ceil(n / Math.max(2, Math.floor(iw / 58)));
      o.labels.forEach((l, i) => { if (o.xShow ? o.xShow(i, band) : i % every === 0) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${l}</text>`; });
      s += '</g>';
      o.series.forEach((se) => {
        if (se.type === 'bar') {
          se.values.forEach((v, i) => {
            if (v == null) return;
            const h = Math.max(0, y(0) - y(v)), x0 = x(i) - bw / 2, rr = Math.min(4, h, bw / 2), b = y(0);
            s += `<path d="M${x0},${b}V${b - h + rr}Q${x0},${b - h} ${x0 + rr},${b - h}H${x0 + bw - rr}Q${x0 + bw},${b - h} ${x0 + bw},${b - h + rr}V${b}Z" fill="${se.color}"/>`;
          });
          return;
        }
        let d = '', first = null, last = null;
        se.values.forEach((v, i) => {
          if (v == null) return;
          if (se.step) { const a = x(i) - band / 2, b = x(i) + band / 2; d += (d ? `L${a},${y(v)}` : `M${a},${y(v)}`) + `L${b},${y(v)}`; }
          else d += (d ? 'L' : 'M') + `${x(i)},${y(v)}`;
          if (first == null) first = i; last = i;
        });
        if (se.type === 'area' && d) s += `<path d="${d}L${x(last)},${y(0)}L${x(first)},${y(0)}Z" fill="${se.color}" fill-opacity=".12"/>`;
        s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2" ${se.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      });
      if (o.now != null) {
        const se = o.series[0], v = se.values[o.now];
        s += `<line x1="${x(o.now)}" x2="${x(o.now)}" y1="${M.t}" y2="${y(0)}" stroke="${INK}" stroke-opacity=".2"/>`;
        s += `<text x="${x(o.now) + 7}" y="${M.t + 10}" font-size="11.5" fill="#6E6C80">teraz</text>`;
        if (v != null) s += `<circle cx="${x(o.now)}" cy="${y(v)}" r="5" fill="${se.color}" stroke="#fff" stroke-width="2"/>`;
      }
      s += `<line class="xh" x1="0" x2="0" y1="${M.t}" y2="${y(0)}" stroke="${INK}" stroke-opacity=".3" visibility="hidden"/>`;
      s += `<rect x="${M.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      wrap.innerHTML = s;
      g = { Wd, n, band, x, svg: wrap.querySelector('svg') };
      const svg = g.svg;
      svg.addEventListener('mousemove', (e) => {
        const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * (Wd / r.width);
        show(Math.max(0, Math.min(n - 1, Math.floor((px - M.l) / band))));
      });
      svg.addEventListener('mouseleave', hide);
      svg.addEventListener('focus', () => show(cur >= 0 ? cur : o.now ?? n - 1));
      svg.addEventListener('blur', hide);
      svg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)))); }
      });
    }
    function show(i) {
      if (!g) return;
      cur = i;
      const xh = g.svg.querySelector('.xh');
      xh.setAttribute('x1', g.x(i)); xh.setAttribute('x2', g.x(i)); xh.setAttribute('visibility', 'visible');
      const rows = o.series.filter((se) => se.values[i] != null).map((se) => `<div><span><i style="background:${se.color}"></i>${se.name}</span><span>${o.fmt(se.values[i])}</span></div>`);
      const a = o.series[0].values[i], b = o.series[1] && o.series[1].values[i];
      if (o.ratio && a != null && b) rows.push(`<div><span>Względem oczekiwanej</span><span>${Math.round(a / b * 100)}%</span></div>`);
      tip.innerHTML = `<b>${o.tipLabels[i]}</b>${rows.join('') || '<div><span>Brak danych</span></div>'}`;
      const scale = g.svg.getBoundingClientRect().width / g.Wd || 1, px = 8 + g.x(i) * scale;
      let left = px + 14;
      if (left + tip.offsetWidth > el.clientWidth - 4) left = px - 14 - tip.offsetWidth;
      tip.style.left = Math.max(4, left) + 'px'; tip.style.top = '28px'; tip.classList.add('on');
    }
    function hide() { tip.classList.remove('on'); g && g.svg.querySelector('.xh').setAttribute('visibility', 'hidden'); }
    draw(); new ResizeObserver(draw).observe(el);
  }

  /* ================= Pulpit ================= */
  let pulpitReady = false, map = null;

  // Moc całej floty dzisiaj co 15 minut (MW), dopasowana do bieżącej mocy z listy
  const powerNow = sum('power'), todayKwh = sum('today');
  const SR = 7 * 60 + 40, SS = 15 * 60 + 25, shape = (m) => Math.max(0, Math.sin(Math.PI * (m - SR) / (SS - SR)));
  const dayRatio = 0.93, peak = powerNow / dayRatio / shape(NOW_M);
  const wr = PV.rng(31), slots = [];
  for (let m = 7 * 60 + 30; m <= 15 * 60 + 30; m += 15) slots.push(m);
  const dayExp = slots.map((m) => peak * shape(m) / 1000);
  const dayAct = slots.map((m, i) => (m > NOW_M ? null : m === NOW_M ? powerNow / 1000 : dayExp[i] * (0.82 + wr() * 0.18)));
  const nowIdx = slots.indexOf(NOW_M);

  const fd = PV.fleetDaily, fm = PV.fleetMonthly;
  const last7 = fd.slice(-7), pct7 = Math.round(last7.reduce((a, v) => a + v.act, 0) / last7.reduce((a, v) => a + v.exp, 0) * 100);
  const sum30 = fd.reduce((a, v) => a + v.act, 0), exp30 = fd.reduce((a, v) => a + v.exp, 0);
  const sumY = fm.reduce((a, v) => a + v.act, 0), expY = fm.reduce((a, v) => a + v.exp, 0);
  const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
  const dayDate = (j) => new Date(2026, 11, 11 - (fd.length - j));

  function renderKpis() {
    const counts = PV.statusCounts, attention = D.length - counts.ok;
    const k = [
      [fmt(powerNow / 1000, 2), 'MW', 'Moc bieżąca', `${Math.round(powerNow / PV.totalKwp * 100)}% mocy zainstalowanej`],
      [fmt(todayKwh / 1000, 2), 'MWh', 'Produkcja dzisiaj', `oczekiwana na cały dzień ${fmt(PV.totalKwp * 0.55 / 1000, 1)} MWh`],
      [pct7 + '%', '', 'Względem oczekiwanej', 'wszystkie instalacje, ostatnie 7 dni'],
      [fmt(PV.totalKwp / 1000, 2), 'MWp', 'Moc zainstalowana', `${D.length} instalacji, ${attention} wymaga uwagi`, 1],
      [zl(todayKwh * PV.PRICE), '', 'Wartość energii dzisiaj', `przy ${fmt(PV.PRICE, 2)} zł za kWh`],
    ];
    $('#kpis').innerHTML = k.map(([v, u, l, sub, mh]) => `<div class="b-kpi${mh ? ' m-hide' : ''}"><div class="kpi-l">${l}</div><div class="kpi-v">${v}${u ? `<span>${u}</span>` : ''}</div><div class="b-kpi-s">${sub}</div></div>`).join('');
    $('#hello-sub').textContent = `Wszystkie instalacje SPR Polska, stan na ${PV.NOW.label}`;
    $('#fresh').innerHTML = `<i aria-hidden="true"></i>Dane z ${PV.NOW.time}, następny odczyt ok. ${NEXT}`;
  }

  function renderChart(r) {
    const el = $('#chart'), lg = $('#chart-lg');
    const sw = (c, dash, line) => `<i class="${line ? (dash ? 'sw-dash' : 'sw-line') : 'sw-bar'}" style="${line ? 'border-color' : 'background'}:${c}"></i>`;
    if (r === 'day') {
      $('#chart-sub').textContent = 'Moc wszystkich instalacji co 15 minut, w MW. Oczekiwana według PVGIS.';
      $('#chart-sum').innerHTML = `Teraz <b>${fmt(powerNow / 1000, 2)} MW</b>, ${Math.round(dayRatio * 100)}% mocy oczekiwanej o tej porze`;
      lg.innerHTML = `<span>${sw(BLUE, 0, 1)}Moc</span><span>${sw(INK, 1, 1)}Oczekiwana (PVGIS)</span>`;
      chart(el, {
        aria: 'Moc wszystkich instalacji w ciągu dzisiejszego dnia na tle oczekiwanej', unit: 'MW', ratio: true, now: nowIdx,
        labels: slots.map(hm), tipLabels: slots.map((m) => 'Dzisiaj, ' + hm(m)),
        xShow: (i, band) => slots[i] % (band * 4 >= 46 ? 60 : 120) === 0,
        series: [{ name: 'Moc', type: 'area', values: dayAct, color: BLUE }, { name: 'Oczekiwana', type: 'line', dash: true, values: dayExp, color: INK }],
        fmt: (v) => fmt(v, 2) + ' MW',
      });
    } else if (r === 'month') {
      $('#chart-sub').textContent = 'Produkcja dzienna z ostatnich 30 dni, w MWh. Oczekiwana według PVGIS.';
      $('#chart-sum').innerHTML = `30 dni: <b>${fmt(sum30 / 1000, 1)} MWh</b>, ${Math.round(sum30 / exp30 * 100)}% oczekiwanej`;
      lg.innerHTML = `<span>${sw(BLUE)}Produkcja</span><span>${sw(INK, 1, 1)}Oczekiwana (PVGIS)</span>`;
      chart(el, {
        aria: 'Produkcja dzienna wszystkich instalacji z ostatnich 30 dni na tle oczekiwanej', unit: 'MWh', ratio: true,
        labels: fd.map((v) => v.date), tipLabels: fd.map((_, j) => dayDate(j).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })),
        series: [{ name: 'Produkcja', type: 'bar', values: fd.map((v) => v.act / 1000), color: BLUE }, { name: 'Oczekiwana', type: 'line', dash: true, step: true, values: fd.map((v) => v.exp / 1000), color: INK }],
        fmt: (v) => fmt(v, 2) + ' MWh',
      });
    } else {
      $('#chart-sub').textContent = 'Produkcja miesięczna w 2026, w MWh. Grudzień do 10.12, oczekiwana za te same dni.';
      $('#chart-sum').innerHTML = `2026: <b>${fmt(sumY / 1000, 2)} GWh</b>, ${Math.round(sumY / expY * 100)}% oczekiwanej`;
      lg.innerHTML = `<span>${sw(BLUE)}Produkcja</span><span>${sw(INK, 1, 1)}Oczekiwana (PVGIS)</span>`;
      chart(el, {
        aria: 'Produkcja miesięczna wszystkich instalacji w 2026 roku na tle oczekiwanej', unit: 'MWh', ratio: true,
        labels: fm.map((v) => v.m), tipLabels: MONTHS.map((m, i) => (i === 11 ? m + ' (do 10.12)' : m)),
        xShow: (i, band) => band >= 30 || i % 2 === 0,
        series: [{ name: 'Produkcja', type: 'bar', values: fm.map((v) => v.act), color: BLUE }, { name: 'Oczekiwana', type: 'line', dash: true, step: true, values: fm.map((v) => v.exp), color: INK }],
        fmt: (v) => fmt(v, 0) + ' MWh',
      });
    }
  }

  function renderStatus() {
    const c = PV.statusCounts, total = D.length, R = 62, C = 2 * Math.PI * R, GAP = 3;
    let off = 0, arcs = '';
    ORDER.forEach((s) => {
      const len = c[s] / total * C;
      arcs += `<circle cx="75" cy="75" r="${R}" fill="none" stroke="${S[s].hex}" stroke-width="15" stroke-dasharray="${Math.max(len - GAP, 1.5)} ${C}" stroke-dashoffset="${-off}"/>`;
      off += len;
    });
    $('#donut').innerHTML = `<svg viewBox="0 0 150 150" aria-hidden="true">${arcs}</svg><div class="b-donut-c"><b>${total}</b><span>instalacji</span></div>`;
    $('#stlist').innerHTML = ORDER.map((s) => `<li><a href="#instalacje/${s}" title="${S[s].hint}">
      ${dot(s)}<span class="b-stl">${S[s].label}</span><b>${c[s]}</b><span class="b-stp">${Math.round(c[s] / total * 100)}%</span></a></li>`).join('');
  }

  function renderAlerts() {
    const open = openAlerts();
    $('#asum').innerHTML = SEV.map((s) => `<a href="#alerty/${s}" class="b-asum-i">${dot(s)}<b>${open.filter((a) => a.status === s).length}</b><span>${S[s].short}</span></a>`).join('');
    $('#alist').innerHTML = open.slice().sort(sevSort).slice(0, 6).map((a) => {
      const x = byId[a.inst];
      return `<li><button type="button" class="b-arow" data-open="${x.id}" style="--c:${S[a.status].hex}">
        ${badge(a.status, false)}<span class="b-arow-t"><b>${x.name}</b><span>${a.reason}</span></span><span class="b-arow-m">${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak kWp'}<small>${a.since}</small></span></button></li>`;
    }).join('') || '<li class="empty"><b>Wszystko sprawdzone</b>Nowe alerty pojawią się po kolejnym przebiegu kolektora.</li>';
    $('#amore').innerHTML = `Wszystkie alerty (${open.length})${icon('chev')}`;
  }

  function renderRank(k) {
    const pool = D.filter((x) => x.pct != null && x.status !== 'nodata');
    const list = k === 'low' ? pool.slice().sort((a, b) => a.pct - b.pct) : pool.filter((x) => x.status === 'ok').sort((a, b) => b.pct - a.pct);
    $('#rank').innerHTML = list.slice(0, 6).map((x, i) => `<li><button type="button" class="b-rrow" data-open="${x.id}">
      <span class="b-rn">${i + 1}</span><span class="b-rt"><b>${x.name}</b><span>${badge(x.status)}<span class="b-rs">${x.producer}, ${fmt(x.kWp, 1)} kWp</span></span></span>${prodBar(x.pct, x.status)}</button></li>`).join('');
    $('#rmore').innerHTML = (k === 'low' ? 'Pełna lista od najsłabszych' : 'Pełna lista od najlepszych') + icon('chev');
    $('#rmore').href = k === 'low' ? '#instalacje/najslabsze' : '#instalacje/najlepsze';
  }

  function renderEnv(p) {
    const kwh = p === 'day' ? todayKwh : p === 'month' ? fm[11].act * 1000 + todayKwh : sumY * 1000 + todayKwh;
    const [ev, eu] = energy(kwh), t = kwh * CO2 / 1000;
    $('#env').innerHTML = `
      <div><dt>Wyprodukowana energia</dt><dd>${ev}<span>${eu}</span></dd></div>
      <div><dt>Wartość energii</dt><dd>${zl(kwh * PV.PRICE).replace(/ (tys\. zł|mln zł|zł)$/, '<span>$1</span>')}</dd></div>
      <div><dt>Uniknięta emisja CO₂</dt><dd>${fmt(t, t < 10 ? 1 : 0)}<span>t</span></dd></div>`;
    $('#envnote').textContent = `Szacunek: ${fmt(PV.PRICE, 2)} zł i ${fmt(CO2, 1)} kg CO₂ na każdą kWh. ${p === 'day' ? `Dzisiaj do ${PV.NOW.time}.` : p === 'month' ? `Od 1 grudnia do ${PV.NOW.time} dzisiaj.` : `Od 1 stycznia do ${PV.NOW.time} dzisiaj.`}`;
  }

  function renderCollector() {
    $('#coll-sub').innerHTML = `Ostatni przebieg kolektora o ${PV.NOW.time}. Następny o ${NEXT}.`;
    $('#coll').innerHTML = PV.sources.map((s) => {
      const fails = s.runs.filter((r) => !r.ok);
      const ok = s.last.ok;
      return `<li>
        <div class="b-src-h"><b>${s.name}</b><span class="dim">${s.plants} ${plural(s.plants, 'instalacja', 'instalacje', 'instalacji')}</span>
          <span class="b-src-st ${ok ? 'is-ok' : 'is-bad'}">${dot(ok ? 'ok' : 'fault')}${ok ? 'Działa' : 'Błąd'}, ${s.last.time}</span></div>
        <div class="b-runs" role="img" aria-label="Ostatnie 24 przebiegi: ${24 - fails.length} udanych, ${fails.length} nieudanych">${s.runs.map((r) => `<i class="${r.ok ? '' : 'bad'}" title="${r.time}: ${r.ok ? 'udany, ' + r.sec + ' s' : r.err}"></i>`).join('')}</div>
        <p class="b-src-n">${fails.length ? `${fails.length} ${plural(fails.length, 'nieudany przebieg', 'nieudane przebiegi', 'nieudanych przebiegów')} (${fails.map((r) => r.time).join(', ')}), kolejne się udały.` : 'Wszystkie przebiegi z 6 godzin udane.'} Limit zapytań wykorzystany w ${s.used}%.</p>
      </li>`;
    }).join('') + `<li class="b-runs-lg"><span><i></i>udany przebieg</span><span><i class="bad"></i>nieudany przebieg</span><span>co 15 minut, ostatnie 6 godzin</span></li>`;
  }

  function mapPoints(mode) {
    return D.filter((x) => mode === 'all' || x.status !== 'ok')
      .sort((a, b) => S[b.status].rank - S[a.status].rank)
      .map((x) => ({
        id: x.id, lat: x.lat, lon: x.lon, color: S[x.status].hex,
        size: x.status === 'ok' ? 10 : 18, icon: x.status === 'ok' ? '' : icon(S[x.status].icon),
        title: x.name, sub: `${S[x.status].label}${x.pct != null ? `, ${x.pct}% oczekiwanej` : ''}`,
      }));
  }

  function initPulpit() {
    if (pulpitReady) return;
    pulpitReady = true;
    renderKpis(); renderChart('day'); renderStatus(); renderAlerts(); renderRank('low'); renderEnv('year'); renderCollector();
    map = window.GMAP($('#map'), { points: mapPoints('all'), fit: true, onPick: (p) => W.drawer(p.id) });
    $('#maplg').innerHTML = ORDER.map((s) => `<li>${badge(s)}<span class="dim">${PV.statusCounts[s]}</span></li>`).join('');

    const seg = (sel, attr, fn) => $(sel).addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$(sel + ' button').forEach((v) => v.setAttribute('aria-pressed', String(v === b)));
      fn(b.dataset[attr]);
    });
    seg('#range', 'r', renderChart);
    seg('#rankf', 'k', renderRank);
    seg('#envf', 'p', renderEnv);
    seg('#mapf', 'm', (m) => map.set(mapPoints(m), true));
    $('[data-view="pulpit"]').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) W.drawer(+b.dataset.open); });
  }

  /* ================= Instalacje ================= */
  const listEl = $('#list');
  function renderChips(active) {
    const c = PV.statusCounts;
    $('#chips').innerHTML = `<button type="button" data-s="" aria-pressed="${!active}"><b>${D.length}</b>Wszystkie</button>` +
      ORDER.map((s) => `<button type="button" data-s="${s}" aria-pressed="${active === s}" title="${S[s].hint}">${dot(s)}<b>${c[s]}</b>${S[s].label}</button>`).join('');
  }
  function initInstalacje(arg) {
    $('#inst-sub').textContent = `${D.length} instalacji z portali Huawei, Deye i Solplanet. Kliknij wiersz, żeby zobaczyć szczegóły. Dane z ${PV.NOW.time}.`;
    const state = { per: 25 };
    let status = '';
    if (S[arg]) { status = arg; state.status = arg; }
    if (arg === 'najslabsze') Object.assign(state, { sort: 'pct', dir: 1 });
    if (arg === 'najlepsze') Object.assign(state, { sort: 'pct', dir: -1 });
    listEl.innerHTML = '';
    const box = document.createElement('div'); listEl.append(box);
    const h = W.installList(box, { per: 25, state });
    renderChips(status);
    $('#chips').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      h.setStatus(b.dataset.s); renderChips(b.dataset.s);
    };
    box.addEventListener('change', (e) => { if (e.target.dataset.f === 'status') renderChips(e.target.value); });
    box.addEventListener('click', (e) => { if (e.target.closest('[data-reset]')) renderChips(''); });
  }

  /* ================= Do sprawdzenia ================= */
  const ast = { tab: 'open', q: '', editing: null };
  function alertItem(a) {
    const x = byId[a.inst], St = S[a.status], editing = ast.editing === a.id;
    return `<article class="alert" style="--c:${St.hex}" id="a${a.id}">
      <div>
        <h3><button type="button" class="b-lnk" data-open="${x.id}">${x.name}</button></h3>
        <p class="why">${a.reason}</p>
        <div class="am"><span>${x.producer}</span><span>${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak mocy kWp'}</span><span>Od: ${a.since}</span></div>
      </div>
      <div class="act">${a.checked || editing ? '' :
        (a.status === 'nokwp' ? '<button type="button" class="btn btn-ghost" data-admin>Wpisz moc w panelu admina</button>' : '') +
        `<button type="button" class="btn btn-ghost" data-edit="${a.id}">Oznacz jako sprawdzone</button>`}</div>
      ${editing ? `<form class="note-form" data-save="${a.id}">
          <label for="n${a.id}">Notatka</label>
          <textarea id="n${a.id}" placeholder="Co sprawdzono i co dalej, np. zdalny restart falownika, wyjazd serwisu 14.12"></textarea>
          <div class="row"><button class="btn btn-primary" type="submit">Zapisz jako sprawdzone</button><button class="btn btn-ghost" type="button" data-cancel>Anuluj</button></div>
        </form>` : ''}
      ${a.checked ? `<div class="note-done"><b>${a.checked.by}</b>, ${a.checked.at}: ${a.checked.note}</div>` : ''}
    </article>`;
  }
  function renderAlertView() {
    const q = ast.q.trim().toLowerCase();
    const open = openAlerts(), done = PV.alerts.filter((a) => a.checked);
    $('#c-open').textContent = open.length; $('#c-done').textContent = done.length;
    $('#t-open').setAttribute('aria-selected', String(ast.tab === 'open'));
    $('#t-done').setAttribute('aria-selected', String(ast.tab === 'done'));
    const src = (ast.tab === 'open' ? open : done).filter((a) => !q || byId[a.inst].name.toLowerCase().includes(q));
    const box = $('#alerts');
    if (!src.length) {
      box.innerHTML = `<div class="panel empty"><b>${q ? 'Brak alertów dla tej frazy' : ast.tab === 'open' ? 'Wszystko sprawdzone' : 'Nic jeszcze nie sprawdzono'}</b>${q ? 'Zmień wyszukiwaną frazę.' : ast.tab === 'open' ? 'Nowe alerty pojawią się po kolejnym przebiegu kolektora.' : 'Sprawdzone alerty z notatkami trafią tutaj.'}</div>`;
      return;
    }
    if (ast.tab === 'done') { box.innerHTML = `<section class="panel">${src.slice().reverse().map(alertItem).join('')}</section>`; return; }
    box.innerHTML = SEV.map((g) => {
      const items = src.filter((a) => a.status === g).sort(sevSort);
      if (!items.length) return '';
      return `<section class="group" id="g-${g}" aria-labelledby="h-${g}">
        <h2 class="group-h" id="h-${g}">${badge(g)}<span class="n">${items.length}</span><p>${S[g].hint}</p></h2>
        <div class="panel">${items.map(alertItem).join('')}</div></section>`;
    }).join('');
  }
  (function bindAlerts() {
    const box = $('#alerts');
    box.addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit]');
      if (ed) { ast.editing = +ed.dataset.edit; renderAlertView(); $('#n' + ast.editing)?.focus(); return; }
      if (e.target.closest('[data-cancel]')) { ast.editing = null; renderAlertView(); return; }
      if (e.target.closest('[data-admin]')) { W.toast('Panel admina Django nie jest częścią makiety'); return; }
      const o = e.target.closest('[data-open]'); if (o) W.drawer(+o.dataset.open);
    });
    box.addEventListener('submit', (e) => {
      e.preventDefault();
      const a = PV.alerts.find((v) => v.id === +e.target.dataset.save);
      a.checked = { note: e.target.querySelector('textarea').value.trim() || 'Sprawdzone, bez uwag.', by: 'M. Wiśniewski', at: '11.12, 11:20' };
      ast.editing = null;
      changed();
      W.toast('Alert oznaczony jako sprawdzony');
    });
    $('#t-open').onclick = () => { ast.tab = 'open'; renderAlertView(); };
    $('#t-done').onclick = () => { ast.tab = 'done'; renderAlertView(); };
    $('#aq').addEventListener('input', (e) => { ast.q = e.target.value; renderAlertView(); });
  })();
  function initAlerty(arg) {
    ast.tab = 'open'; renderAlertView();
    if (S[arg]) requestAnimationFrame(() => $('#g-' + arg)?.scrollIntoView({ block: 'start' }));
  }

  /* ================= Raporty i WhatsApp (wspólne widoki) ================= */
  let repReady = false, waReady = false;
  const initRaporty = () => { if (!repReady) { W.reports($('#reports')); repReady = true; } };
  const initWhatsapp = () => { if (!waReady) { W.whatsapp($('#wa')); waReady = true; } };

  /* ---------- Zmiany stanu alertów (np. z panelu szczegółów) ---------- */
  function changed() {
    badges();
    renderAlertView();
    if (pulpitReady) renderAlerts();
  }
  document.addEventListener('pv:changed', changed);

  /* ================= Trasy ================= */
  const INIT = { pulpit: initPulpit, instalacje: initInstalacje, alerty: initAlerty, raporty: initRaporty, whatsapp: initWhatsapp };
  let first = true;
  function route() {
    const [v, arg] = (location.hash.slice(1) || 'pulpit').split('/');
    const view = INIT[v] ? v : 'pulpit';
    $$('[data-view]').forEach((el) => (el.hidden = el.dataset.view !== view));
    $$('[data-nav]').forEach((a) => (a.dataset.nav === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    INIT[view](arg);
    if (!first) { window.scrollTo(0, 0); $(`[data-view="${view}"] h1`)?.focus({ preventScroll: true }); }
    first = false;
  }
  window.addEventListener('hashchange', route);
  route();
})();
