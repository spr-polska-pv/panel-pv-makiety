/* Wariant C: lista instalacji obok mapy Google, wyjazd serwisu, alerty, raporty, WhatsApp.
   Korzysta ze wspólnych danych (PV), widoków (W) i mapy Google (GMAP). */
(function () {
  const { PV, W, GMAP } = window;
  const { STATUS, SEVERITY, icon, fmt, fmtDate, badge, prodBar, byId } = W;
  const D = PV.installations;
  const BASE = { lat: 53.6955, lon: 17.559, name: 'Baza serwisu SPR, Chojnice' };
  const PAGE = 50;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const isPhone = () => matchMedia('(max-width: 760px)').matches;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const plural = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? few : many;

  // Ikony spoza wspólnego zestawu
  const EXTRA = {
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    nav: '<path d="M3.5 11 20.5 3.5 13 20.5l-2-7.5z"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
    ext: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const ic = (n, cls = 'i') => EXTRA[n] ? `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${EXTRA[n]}</svg>` : icon(n, cls);

  /* ---------- Odległości (w linii prostej) ---------- */
  function km(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  D.forEach((x) => (x.km = km(BASE, x)));
  const kmTxt = (v) => (v < 10 ? fmt(v, 1) : fmt(v, 0)) + ' km';

  const alertOf = (id) => PV.alerts.find((a) => a.inst === id && !a.checked);
  const inkOn = (s) => s === 'check' || s === 'nodata'; // jasne tło statusu: ciemny tekst
  function why(x) {
    const a = alertOf(x.id);
    if (x.status === 'ok') return 'Produkcja zgodna z oczekiwaną';
    if (x.status === 'check') return `${x.pct}% oczekiwanej produkcji przez ostatnie 7 dni`;
    if (x.status === 'nodata') return `Brak odczytu od ${x.last.startsWith('wczoraj') ? x.last : 'godz. ' + x.last}`;
    if (x.status === 'nokwp') return 'Portal zwraca moc 0 kWp';
    return a ? a.reason : 'Zero produkcji w ciągu dnia';
  }

  /* ---------- Stan ---------- */
  const openFaults = PV.alerts.filter((a) => a.status === 'fault' && !a.checked).map((a) => a.inst);
  const S = {
    f: 'problem', prod: '', sort: 'sev', q: '', limit: PAGE, rows: [], sel: null, tab: 'list',
    grouped: false, needFit: false, mapType: 'k',
    trip: new Set(openFaults), back: true, day: 0, who: 'M. Wiśniewski', tripFitted: false,
  };
  const DAYS = [['Dzisiaj, piątek 11.12', 'piątek 11.12'], ['Poniedziałek 14.12', 'poniedziałek 14.12'], ['Wtorek 15.12', 'wtorek 15.12']];

  function updateCounts() {
    const open = W.openAlerts().length, n = S.trip.size;
    $$('[data-cnt="alerts"]').forEach((b) => (b.textContent = open));
    $$('[data-cnt="trip"]').forEach((b) => { b.textContent = n; b.hidden = n === 0; });
  }

  /* =====================================================================
     Instalacje: lista + mapa
     ===================================================================== */
  const CHIPS = [['problem', 'Wymagają uwagi'], ['all', 'Wszystkie'], ...SEVERITY.map((s) => [s, STATUS[s].label]), ['ok', 'OK']];
  const sevRank = (x) => STATUS[x.status].rank * 1000 + (x.pct ?? 999);
  const CMP = {
    sev: (a, b) => sevRank(a) - sevRank(b),
    km: (a, b) => a.km - b.km,
    name: (a, b) => a.name.localeCompare(b.name, 'pl'),
    kwp: (a, b) => b.kWpTrue - a.kWpTrue,
  };
  const matchF = (x, f) => f === 'all' || (f === 'problem' ? x.status !== 'ok' : x.status === f);

  function filtered() {
    const q = S.q.trim().toLowerCase();
    return D.filter((x) => matchF(x, S.f) && (!S.prod || x.producer === S.prod) && (!q || x.name.toLowerCase().includes(q))).sort(CMP[S.sort]);
  }

  function rowHtml(x) {
    const sel = S.sel === x.id, inTrip = S.trip.has(x.id);
    return `<li class="row${sel ? ' is-sel' : ''}" data-id="${x.id}" style="--c:${STATUS[x.status].hex}">
      <label class="row-cb" title="Dodaj do wyjazdu serwisu"><input type="checkbox" data-trip="${x.id}" ${inTrip ? 'checked' : ''}><span class="sr">Dodaj do wyjazdu: ${esc(x.name)}</span></label>
      <button type="button" class="row-main" data-open="${x.id}" ${sel ? 'aria-current="true"' : ''}>
        <span class="row-n">${esc(x.name)}</span>
        <span class="row-p">${x.power == null ? '<span class="dim">–</span>' : fmt(x.power, 1) + ' kW'}</span>
        <span class="row-s">${x.producer} · ${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak mocy kWp'} · ${kmTxt(x.km)} od bazy</span>
        <span class="row-b">${badge(x.status)}${x.status === 'nodata' ? `<span class="row-last">Ostatni odczyt: ${x.last}</span>` : prodBar(x.pct, x.status)}</span>
      </button></li>`;
  }

  function renderList() {
    S.rows = filtered();
    const base = D.filter((x) => !S.prod || x.producer === S.prod);
    $('#chips').innerHTML = CHIPS.map(([k, l]) => {
      const n = base.filter((x) => matchF(x, k)).length, st = STATUS[k];
      return `<button type="button" class="chip${st ? '' : ' nodot'}" data-f="${k}" aria-pressed="${S.f === k}">${st ? `<span class="w-dot" style="background:${st.hex}">${icon(st.icon)}</span>` : ''}${l} <b>${n}</b></button>`;
    }).join('');
    const sl = S.rows.slice(0, S.limit);
    $('#rows').innerHTML = sl.map(rowHtml).join('');
    $('#empty').hidden = S.rows.length > 0;
    $('#total').textContent = S.rows.length > sl.length ? `Pokazano ${sl.length} z ${S.rows.length}` : `${S.rows.length} z ${D.length}`;
    const rest = S.rows.length - sl.length;
    $('#more').hidden = rest <= 0;
    $('#more').textContent = `Pokaż kolejne ${Math.min(PAGE, rest)}`;
    $('#lsCount').textContent = `${D.length} razem, dane z ${PV.NOW.time}`;
    renderTripbar();
  }

  function renderTripbar() {
    const n = S.trip.size, tb = $('#tripbar');
    tb.hidden = n === 0;
    tb.innerHTML = `<span><b>${n}</b> ${plural(n, 'instalacja', 'instalacje', 'instalacji')} w wyjeździe serwisu</span>
      <a class="btn btn-primary btn-s" href="#wyjazd">${ic('route')}Zaplanuj trasę</a>`;
  }

  /* ---------- Mapa ---------- */
  let map = null, pts = [];
  const basePoint = (extra) => Object.assign({ id: 'base', lat: BASE.lat, lon: BASE.lon, color: '#1B182E', size: 24, icon: icon('home'),
    title: 'Baza serwisu SPR', sub: 'Chojnice. Od niej liczymy odległości' }, extra);

  function townSummary(cnt) {
    const parts = [];
    if (cnt.fault) parts.push(`${cnt.fault} ${plural(cnt.fault, 'awaria', 'awarie', 'awarii')}`);
    if (cnt.check) parts.push(`${cnt.check} do sprawdzenia`);
    if (cnt.nodata) parts.push(`${cnt.nodata} bez danych`);
    if (cnt.nokwp) parts.push(`${cnt.nokwp} bez mocy kWp`);
    if (cnt.ok) parts.push(`${cnt.ok} OK`);
    return parts.join(', ');
  }

  function mapPts() {
    const rows = S.rows;
    S.grouped = map.zoom <= 10 && rows.length > 30;
    let out;
    if (S.grouped) {
      const by = {};
      rows.forEach((x) => (by[x.place] = by[x.place] || []).push(x));
      out = Object.entries(by).map(([place, xs]) => {
        const c = PV.coords[place], n = xs.length, cnt = {};
        xs.forEach((x) => (cnt[x.status] = (cnt[x.status] || 0) + 1));
        let acc = 0;
        const ring = ['fault', 'check', 'nodata', 'nokwp', 'ok'].filter((s) => cnt[s]).map((s) => {
          const a = acc; acc += cnt[s] / n * 100;
          return `${STATUS[s].hex} ${a.toFixed(1)}% ${acc.toFixed(1)}%`;
        }).join(', ');
        return { id: 't:' + place, town: place, lat: c[0], lon: c[1], color: '#FFFFFF', size: Math.round(30 + Math.min(14, Math.sqrt(n) * 2)),
          label: `<span class="tb" style="background:conic-gradient(${ring})"><b>${n}</b></span>`,
          title: `${place}: ${n} ${plural(n, 'instalacja', 'instalacje', 'instalacji')}`, sub: townSummary(cnt) };
      });
      return [basePoint(), ...out];
    }
    const order = ['ok', 'nokwp', 'nodata', 'check', 'fault'];
    out = rows.slice().sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status)).map((x) => ({
      id: x.id, lat: x.lat, lon: x.lon, color: STATUS[x.status].hex, size: x.status === 'ok' ? 13 : 20,
      icon: x.status === 'ok' ? '' : icon(STATUS[x.status].icon), title: x.name,
      sub: `${STATUS[x.status].label}${x.pct != null ? ', ' + x.pct + '% oczekiwanej' : ''}`,
    }));
    return [basePoint(), ...out];
  }

  function updateMap(refit) {
    if (!map) return;
    if (refit) {
      if ($('#map').clientWidth > 0) { if (S.rows.length) map.fit(S.rows); S.needFit = false; }
      else S.needFit = true;
    }
    pts = mapPts();
    map.set(pts, false);
    map.select(S.sel);
    $('#mlN').textContent = `· ${S.rows.length} na mapie`;
    $('#mlegend').classList.toggle('is-grouped', S.grouped);
  }

  function ensureMap() {
    if (map || !$('#map').clientWidth) return;
    map = GMAP($('#map'), { center: [53.85, 17.6], zoom: 9, points: [], onPick: onMapPick });
    const el = $('#map');
    // Przyciski +/−/dopasuj zmieniają przybliżenie: przeliczamy grupy po miejscowościach.
    el.addEventListener('click', (e) => { if (e.target.closest('.gm-ctl button')) { pts = mapPts(); map.set(pts, false); $('#mlegend').classList.toggle('is-grouped', S.grouped); } });
    el.addEventListener('mouseover', (e) => {
      const b = e.target.closest('.gm-pin'); if (!b) return;
      const p = pts[+b.dataset.i];
      if (p && typeof p.id === 'number') $(`#rows [data-id="${p.id}"]`)?.classList.add('hot');
    });
    el.addEventListener('mouseout', (e) => { if (e.target.closest('.gm-pin')) $$('#rows .hot').forEach((r) => r.classList.remove('hot')); });
    if (S.sel) { updateMap(false); focusOnMap(byId[S.sel]); } else updateMap(true);
  }

  function onMapPick(p) {
    if (p.id === 'base') { W.toast('Baza serwisu SPR w Chojnicach. Od niej liczymy odległości i trasy.'); map.select(S.sel); return; }
    if (p.town) { map.view([p.lat, p.lon], 12); pts = mapPts(); map.set(pts, false); map.select(S.sel); $('#mlegend').classList.toggle('is-grouped', S.grouped); return; }
    pick(p.id, 'map');
  }

  function hotPin(id, on) {
    if (!map) return;
    $$('#map .gm-pin.hot').forEach((b) => b.classList.remove('hot'));
    if (!on) return;
    const x = byId[id];
    const i = pts.findIndex((p) => p.id === id || p.town === x.place);
    if (i >= 0) $(`#map .gm-pin[data-i="${i}"]`)?.classList.add('hot');
  }

  function focusOnMap(x) {
    if (!map) return;
    const z = Math.max(map.zoom, 13);
    let lon = x.lon;
    const det = $('#detail');
    if (!isPhone() && !det.hidden) lon = x.lon - ((det.offsetWidth + 12) / 2) / (256 * 2 ** z) * 360; // punkt obok panelu szczegółów
    map.view([x.lat, lon], z);
    pts = mapPts();
    map.set(pts, false);
    map.select(x.id);
    $('#mlegend').classList.toggle('is-grouped', S.grouped);
  }

  function pick(id, from) {
    const x = byId[id]; if (!x) return;
    S.sel = id;
    if (!S.rows.includes(x)) { // instalacja ukryta przez filtry: pokaż wszystkie
      Object.assign(S, { f: 'all', q: '', prod: '' }); $('#q').value = ''; $('#prod').value = '';
      S.rows = filtered();
    }
    const idx = S.rows.indexOf(x);
    if (idx >= S.limit) S.limit = Math.ceil((idx + 1) / PAGE) * PAGE;
    renderList();
    if (from !== 'list') $(`#rows [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
    openDetail(id, from);
    focusOnMap(x);
    if (location.hash !== '#mapa/' + id) { try { history.replaceState(null, '', '#mapa/' + id); } catch (e) { /* plik otwarty z dysku */ } }
  }

  /* ---------- Szczegóły instalacji ---------- */
  const navUrl = (x) => `https://www.google.com/maps/dir/?api=1&destination=${x.lat.toFixed(5)},${x.lon.toFixed(5)}&travelmode=driving`;
  const frameUrl = (x, t) => GMAP.embedUrl(x.lat, x.lon, t === 'k' ? 18 : 14, t);

  function tripBtn(x, cls = 'btn btn-ghost') {
    const on = S.trip.has(x.id);
    return `<button type="button" class="${cls}" data-trip-t="${x.id}" aria-pressed="${on}">${on ? ic('check') + 'W wyjeździe serwisu' : ic('plus') + 'Dodaj do wyjazdu'}</button>`;
  }

  function detailHtml(x) {
    const St = STATUS[x.status], a = alertOf(x.id);
    const s = W.series(x), last7 = s.slice(-7);
    const sum7 = last7.reduce((p, v) => p + v.act, 0), exp7 = last7.reduce((p, v) => p + v.exp, 0);
    return `
      <div class="dt-head">
        <button type="button" class="dt-back" data-close>${icon('back')}Wróć</button>
        <div class="dt-title"><p class="dim">${x.producer} · ${lc(x.type)} · podłączona ${fmtDate(x.connected)}</p><h2 id="dt-h" tabindex="-1">${esc(x.name)}</h2></div>
        <button type="button" class="w-iconbtn dt-x" data-close aria-label="Zamknij szczegóły">${icon('x')}</button>
      </div>
      <div class="dt-status" style="--c:${St.hex}">${badge(x.status)}<p>${a ? a.reason : St.hint}</p></div>

      <section class="dt-loc" aria-labelledby="dt-loc-h">
        <div class="dt-loc-h"><h3 id="dt-loc-h">Położenie</h3>
          <div class="seg" role="group" aria-label="Rodzaj mapy">
            <button type="button" data-mt="k" aria-pressed="${S.mapType === 'k'}">Satelita</button>
            <button type="button" data-mt="m" aria-pressed="${S.mapType === 'm'}">Mapa</button>
          </div></div>
        <iframe class="dt-frame" title="Mapa Google: ${esc(x.name)}" src="${frameUrl(x, S.mapType)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
        <p class="dt-km">${ic('pin')}${x.place}, ${kmTxt(x.km)} od bazy w Chojnicach (w linii prostej)</p>
        <div class="dt-loc-a">
          <a class="btn btn-ghost" href="${navUrl(x)}" target="_blank" rel="noopener">${ic('nav')}Nawiguj</a>
          ${tripBtn(x)}
          <button type="button" class="btn btn-ghost m-only" data-act="showmap">${icon('map')}Pokaż na mapie</button>
        </div>
      </section>

      <dl class="dt-grid">
        <div><dt>Moc bieżąca</dt><dd>${fmt(x.power)} <span>kW</span></dd></div>
        <div><dt>Produkcja dzisiaj</dt><dd>${fmt(x.today)} <span>kWh</span></dd></div>
        <div><dt>Względem oczekiwanej, 7 dni</dt><dd>${x.pct == null ? '–' : x.pct + '%'}</dd></div>
        <div><dt>Moc instalacji</dt><dd>${x.kWp ? fmt(x.kWp, 1) + ' <span>kWp</span>' : '<span class="dd-warn">brak, wpisz w panelu admina</span>'}</dd></div>
        <div><dt>Energia właściwa</dt><dd>${fmt(x.specific)} <span>kWh/kWp</span></dd></div>
        <div><dt>Ostatni odczyt</dt><dd>${x.last}</dd></div>
        <div><dt>Uzysk skumulowany</dt><dd>${fmt(x.cumulative / 1000, 1)} <span>MWh</span></dd></div>
        <div><dt>Falowniki</dt><dd>${x.inverters} <span>${x.battery ? 'z akumulatorem' : 'bez akumulatora'}</span></dd></div>
      </dl>

      <h3 class="dt-h3">Ostatnie 30 dni</h3>
      <p class="dim w-small">Słupki: produkcja w kWh. Linia przerywana: oczekiwana według PVGIS. Ostatnie 7 dni: ${fmt(sum7, 0)} z ${fmt(exp7, 0)} kWh oczekiwanych.</p>
      ${W.barsSvg(s, { w: 360, h: 120, label: 'Produkcja dzienna z 30 dni na tle oczekiwanej' })}

      <div class="dt-actions">
        <button type="button" class="btn btn-primary" data-act="wa">${icon('chat')}Wyślij do serwisu na WhatsApp</button>
        ${a ? `<button type="button" class="btn btn-ghost" data-act="done">${icon('check')}Oznacz jako sprawdzone</button>` : ''}
        <button type="button" class="btn btn-ghost" data-act="pdf">${icon('file')}Raport dla klienta (PDF)</button>
      </div>
      ${a ? `<form class="note-form dt-note" data-note="${a.id}" hidden>
        <label for="dtn">Notatka</label>
        <textarea id="dtn" placeholder="Co sprawdzono i co dalej, np. zdalny restart falownika, wyjazd serwisu 14.12"></textarea>
        <div class="row-btns"><button class="btn btn-primary" type="submit">Zapisz jako sprawdzone</button><button class="btn btn-ghost" type="button" data-act="cancel">Anuluj</button></div>
      </form>` : ''}`;
  }

  function openDetail(id, from) {
    const det = $('#detail'), x = byId[id];
    det.innerHTML = detailHtml(x);
    det.hidden = false;
    det.scrollTop = 0;
    $('.v-mapa').classList.add('has-detail');
    document.body.classList.toggle('sheet-open', isPhone());
    if (from === 'list' || from === 'hash' || isPhone()) $('#dt-h').focus({ preventScroll: true });
  }

  function closeDetail(silent) {
    const id = S.sel;
    S.sel = null;
    $('#detail').hidden = true;
    $('.v-mapa').classList.remove('has-detail');
    document.body.classList.remove('sheet-open');
    $$('#rows .is-sel').forEach((r) => { r.classList.remove('is-sel'); r.querySelector('.row-main').removeAttribute('aria-current'); });
    if (map) map.select(null);
    if (location.hash !== '#mapa') { try { history.replaceState(null, '', '#mapa'); } catch (e) { /* plik otwarty z dysku */ } }
    if (!silent && id) $(`#rows [data-open="${id}"]`)?.focus({ preventScroll: true });
  }

  function markChecked(alertId, note) {
    const a = PV.alerts.find((v) => v.id === alertId);
    a.checked = { note: note || 'Sprawdzone, bez uwag.', by: 'M. Wiśniewski', at: '11.12, 11:20' };
    updateCounts();
  }

  function sendWa(group, text) {
    PV.waLog.unshift({ time: '11:20', group, text, state: 'Wysłano' });
  }

  function bindMapView() {
    $('#chips').addEventListener('click', (e) => {
      const c = e.target.closest('[data-f]'); if (!c) return;
      S.f = c.dataset.f; S.limit = PAGE; renderList(); updateMap(true);
    });
    $('#prod').addEventListener('change', (e) => { S.prod = e.target.value; S.limit = PAGE; renderList(); updateMap(true); });
    $('#sort').addEventListener('change', (e) => { S.sort = e.target.value; S.limit = PAGE; renderList(); $('#rows').scrollTop = 0; });
    let qt;
    $('#q').addEventListener('input', (e) => {
      S.q = e.target.value; S.limit = PAGE; renderList();
      clearTimeout(qt); qt = setTimeout(() => updateMap(true), 350); // nie przeładowuj mapy przy każdej literze
    });
    $('#more').addEventListener('click', () => { S.limit += PAGE; renderList(); });
    $('#export').addEventListener('click', () => W.toast(`Eksport gotowy: instalacje.xlsx (${S.rows.length} wierszy)`));

    const rows = $('#rows');
    rows.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) pick(+b.dataset.open, 'list'); });
    rows.addEventListener('change', (e) => { const cb = e.target.closest('[data-trip]'); if (cb) setTrip(+cb.dataset.trip, cb.checked); });
    rows.addEventListener('mouseover', (e) => { const li = e.target.closest('.row'); if (li) hotPin(+li.dataset.id, true); });
    rows.addEventListener('mouseleave', () => hotPin(null, false));
    rows.addEventListener('focusin', (e) => { const li = e.target.closest('.row'); if (li) hotPin(+li.dataset.id, true); });

    const det = $('#detail');
    det.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { closeDetail(); return; }
      const mt = e.target.closest('[data-mt]');
      if (mt) {
        S.mapType = mt.dataset.mt;
        $$('[data-mt]', det).forEach((b) => b.setAttribute('aria-pressed', String(b === mt)));
        $('.dt-frame', det).src = frameUrl(byId[S.sel], S.mapType);
        return;
      }
      const tt = e.target.closest('[data-trip-t]');
      if (tt) { const id = +tt.dataset.tripT; setTrip(id, !S.trip.has(id)); tt.outerHTML = tripBtn(byId[id]); det.querySelector(`[data-trip-t="${id}"]`).focus(); return; }
      const act = e.target.closest('[data-act]'); if (!act) return;
      const x = byId[S.sel];
      if (act.dataset.act === 'wa') { sendWa('Serwis SPR', `${STATUS[x.status].label}: ${x.name}. ${why(x)}. Nawigacja: ${navUrl(x)}`); W.toast('Wysłano do grupy Serwis SPR na WhatsApp, z linkiem do nawigacji'); }
      if (act.dataset.act === 'pdf') W.toast('Raport dla klienta generuje się, pojawi się w Raportach');
      if (act.dataset.act === 'done') { const f = $('.dt-note', det); f.hidden = false; act.hidden = true; $('#dtn').focus(); }
      if (act.dataset.act === 'cancel') { $('.dt-note', det).hidden = true; $('[data-act="done"]', det).hidden = false; }
      if (act.dataset.act === 'showmap') { const id = S.sel; closeDetail(true); setTab('map'); S.sel = id; focusOnMap(x); }
    });
    det.addEventListener('submit', (e) => {
      e.preventDefault();
      markChecked(+e.target.dataset.note, $('#dtn').value.trim());
      W.toast('Alert oznaczony jako sprawdzony');
      openDetail(S.sel);
    });

    $$('[data-tab-btn]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tabBtn)));
  }

  function setTab(t) {
    S.tab = t;
    $('.v-mapa').dataset.tab = t;
    $$('[data-tab-btn]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tabBtn === t)));
    if (t === 'map') { ensureMap(); if (map && S.needFit) updateMap(true); }
  }

  function legend() {
    $('#mlList').innerHTML = [...SEVERITY, 'ok'].map((s) => `<li>${badge(s)}</li>`).join('') +
      `<li class="lg-town"><span class="tb-demo" aria-hidden="true"><b>12</b></span><span>Miejscowość: liczba instalacji, pierścień w kolorach statusów. Kliknij, żeby przybliżyć.</span></li>
       <li class="lg-pin"><span>Kliknij punkt, żeby otworzyć szczegóły instalacji.</span></li>
       <li><span class="w-st"><span class="w-dot" style="background:#1B182E">${icon('home')}</span>Baza serwisu</span></li>`;
    $('#tlList').innerHTML = `<li><span class="w-st"><span class="w-dot lg-num" style="background:#D63B2F">1</span>Przystanek trasy, kolor statusu</span></li>
       <li><span class="w-st"><span class="w-dot lg-small" style="background:#E3A008"></span>Do dodania, kliknij punkt</span></li>
       <li><span class="w-st"><span class="w-dot" style="background:#1B182E">${icon('home')}</span>Baza serwisu</span></li>`;
    if (!isPhone()) { $('#mlegend').open = true; $('#tlegend').open = true; }
  }

  /* =====================================================================
     Wyjazd serwisu
     ===================================================================== */
  let tmap = null;

  function setTrip(id, on) {
    on ? S.trip.add(id) : S.trip.delete(id);
    updateCounts();
    $$(`[data-trip="${id}"]`).forEach((cb) => (cb.checked = on));
    renderTripbar();
    if (document.body.dataset.route === 'wyjazd') renderTrip();
  }

  function order(ids) {
    let cur = BASE;
    const left = ids.map((id) => byId[id]), out = [];
    while (left.length) {
      let bi = 0, bd = Infinity;
      left.forEach((x, i) => { const d = km(cur, x); if (d < bd) { bd = d; bi = i; } });
      const x = left.splice(bi, 1)[0];
      out.push({ x, leg: bd });
      cur = x;
    }
    return out;
  }

  function tripCalc() {
    const ord = order([...S.trip]), lim = S.back ? 9 : 10;
    const backLeg = S.back && ord.length ? km(ord[ord.length - 1].x, BASE) : 0;
    const total = ord.reduce((a, s) => a + s.leg, 0) + backLeg;
    const inRoute = ord.slice(0, lim).map((s) => s.x);
    const url = inRoute.length ? GMAP.routeUrl(BASE, S.back ? [...inRoute, BASE] : inRoute) : '';
    return { ord, lim, backLeg, total, url };
  }

  const candidates = () => {
    const ids = new Set(W.openAlerts().filter((a) => ['fault', 'check', 'nodata'].includes(a.status)).map((a) => a.inst));
    return D.filter((x) => ids.has(x.id));
  };

  function renderTrip() {
    const T = tripCalc(), n = T.ord.length;
    $('#trN').textContent = n ? `· ${n} ${plural(n, 'przystanek', 'przystanki', 'przystanków')}, ok. ${fmt(T.total, 0)} km` : '';
    const stop = (s, i) => {
      const x = s.x, st = x.status, out = i >= T.lim;
      return `<li class="stop${out ? ' is-out' : ''}" style="--c:${STATUS[st].hex}">
        <span class="num${inkOn(st) ? ' ink' : ''}" aria-hidden="true">${i + 1}</span>
        <div class="stop-b"><a href="#mapa/${x.id}" class="stop-n">${esc(x.name)}</a>
          <span class="stop-s">${badge(st)}<span>${esc(why(x))}</span></span>
          <small>${kmTxt(s.leg)} od ${i ? 'poprzedniej' : 'bazy'}${out ? ' · nie zmieści się w trasie Map Google' : ''}</small></div>
        <button type="button" class="w-iconbtn stop-rm" data-rm="${x.id}" aria-label="Usuń z trasy: ${esc(x.name)}">${icon('x')}</button></li>`;
    };
    $('#stops').innerHTML = `<li class="stop stop-base"><span class="num base" aria-hidden="true">${icon('home')}</span><div class="stop-b"><b>Start: ${BASE.name}</b></div></li>` +
      (n ? T.ord.map(stop).join('') : `<li class="stop-empty">Trasa jest pusta. Zaznacz instalacje poniżej albo kliknij punkty na mapie.</li>`) +
      (n && S.back ? `<li class="stop stop-base"><span class="num base" aria-hidden="true">${icon('home')}</span><div class="stop-b"><b>Powrót do bazy</b><small>${kmTxt(T.backLeg)} od ostatniej instalacji</small></div></li>` : '');

    $('#trSum').innerHTML = n ? `<p><b>Razem ok. ${fmt(T.total, 0)} km w linii prostej.</b> Drogami wyjdzie więcej, dokładny czas przejazdu pokażą Mapy Google.</p>
      ${n > T.lim ? `<p class="trip-warn">${icon('warn')}Mapy Google przyjmą najwyżej ${T.lim} instalacji w jednej trasie. Otworzymy pierwsze ${T.lim}, pozostałe (${n - T.lim}) zaplanuj na kolejny wyjazd.</p>` : ''}` : '';

    $('#trAct').innerHTML = n
      ? `<a class="btn btn-primary" href="${T.url}" target="_blank" rel="noopener">${ic('ext')}Otwórz trasę w Mapach Google</a>
         <button type="button" class="btn btn-ghost" data-wa-trip>${icon('chat')}Wyślij trasę na WhatsApp</button>`
      : `<button type="button" class="btn btn-primary" disabled>${ic('ext')}Otwórz trasę w Mapach Google</button>
         <button type="button" class="btn btn-ghost" disabled>${icon('chat')}Wyślij trasę na WhatsApp</button>`;

    const cand = candidates().filter((x) => !S.trip.has(x.id)).sort((a, b) => (STATUS[a.status].rank - STATUS[b.status].rank) || (a.km - b.km));
    $('#cdN').textContent = `· ${cand.length} do dodania`;
    $('#cands').innerHTML = cand.length ? cand.map((x) => `<li class="cand" style="--c:${STATUS[x.status].hex}">
        <label><input type="checkbox" data-add="${x.id}"><span class="cand-b"><b>${esc(x.name)}</b>
          <span class="cand-s">${badge(x.status)}<span>${kmTxt(x.km)} od bazy</span></span>
          <small>${esc(why(x))}</small></span></label></li>`).join('')
      : '<li class="stop-empty">Wszystkie instalacje z problemami są już w trasie.</li>';

    if (tmap) { tmap.set(tripPts(T), false); tmap.select(null); }
  }

  function tripPts(T) {
    const inTrip = new Set(T.ord.map((s) => s.x.id));
    const c = candidates().filter((x) => !inTrip.has(x.id)).map((x) => ({
      id: x.id, lat: x.lat, lon: x.lon, color: STATUS[x.status].hex, size: 12,
      title: x.name, sub: `${STATUS[x.status].label}. Kliknij, żeby dodać do trasy`,
    }));
    const t = T.ord.map((s, i) => ({
      id: s.x.id, lat: s.x.lat, lon: s.x.lon, color: STATUS[s.x.status].hex, size: 24,
      label: `<span style="color:${inkOn(s.x.status) ? '#1B182E' : '#fff'}">${i + 1}</span>`,
      title: `${i + 1}. ${s.x.name}`, sub: `${STATUS[s.x.status].label}, ${kmTxt(s.leg)} od ${i ? 'poprzedniej' : 'bazy'}. Kliknij, żeby usunąć`,
    }));
    return [...c, basePoint({ size: 26 }), ...t.reverse()];
  }

  function showTrip() {
    $('#trDay').value = String(S.day);
    renderTrip();
    if (!tmap && $('#tmap').clientWidth) {
      tmap = GMAP($('#tmap'), { center: [53.85, 17.6], zoom: 9, points: [], onPick: (p) => {
        if (p.id === 'base') { W.toast('Baza serwisu SPR w Chojnicach: start i koniec trasy'); tmap.select(null); return; }
        setTrip(p.id, !S.trip.has(p.id));
      } });
      renderTrip();
    }
    if (tmap && !S.tripFitted && $('#tmap').clientWidth) {
      const T = tripCalc();
      tmap.fit(T.ord.length ? [BASE, ...T.ord.map((s) => s.x)] : [BASE, ...candidates()]);
      S.tripFitted = true;
    }
  }

  function tripMessage() {
    const T = tripCalc();
    const lines = T.ord.slice(0, T.lim).map((s, i) => `${i + 1}. ${esc(s.x.name)}: ${lc(STATUS[s.x.status].label)}, ${esc(lc(why(s.x)))} (${kmTxt(s.leg)})`);
    return `<p><b>Wyjazd serwisu: ${DAYS[S.day][1]}, ${S.who}</b><br>Start: baza w Chojnicach<br>${lines.join('<br>')}<br>Razem ok. ${fmt(T.total, 0)} km w linii prostej${S.back ? ', z powrotem do bazy' : ''}.</p>
      <a href="${T.url}" target="_blank" rel="noopener">Otwórz trasę w Mapach Google</a><time>11:20</time>`;
  }

  function bindTrip() {
    $('#trDay').innerHTML = DAYS.map((d, i) => `<option value="${i}">${d[0]}</option>`).join('');
    $('#trDay').addEventListener('change', (e) => (S.day = +e.target.value));
    $('#trWho').addEventListener('change', (e) => (S.who = e.target.value));
    $('#trBack').addEventListener('change', (e) => { S.back = e.target.checked; renderTrip(); });
    const side = $('.trip-side');
    side.addEventListener('change', (e) => { const cb = e.target.closest('[data-add]'); if (cb) setTrip(+cb.dataset.add, true); });
    side.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-rm]'); if (rm) { setTrip(+rm.dataset.rm, false); return; }
      const q = e.target.closest('[data-q]');
      if (q) {
        const c = candidates();
        if (q.dataset.q === 'fault') c.filter((x) => x.status === 'fault').forEach((x) => S.trip.add(x.id));
        if (q.dataset.q === 'near') {
          const free = (S.back ? 9 : 10) - S.trip.size;
          if (free <= 0) { W.toast('Trasa ma już komplet przystanków dla Map Google'); return; }
          c.filter((x) => !S.trip.has(x.id)).sort((a, b) => a.km - b.km).slice(0, free).forEach((x) => S.trip.add(x.id));
        }
        if (q.dataset.q === 'clear') S.trip.clear();
        updateCounts(); renderTripbar(); renderTrip();
        if (tmap && S.trip.size) { const T = tripCalc(); tmap.fit([BASE, ...T.ord.map((s) => s.x)]); }
        return;
      }
      if (e.target.closest('[data-wa-trip]')) {
        $('#waMsg').innerHTML = tripMessage();
        $('#waDlg').returnValue = '';
        $('#waDlg').showModal();
      }
    });
    $('#waDlg').addEventListener('close', () => {
      if ($('#waDlg').returnValue !== 'send') return;
      const to = $('#waTo').value === 'serwisant' ? S.who : $('#waTo').value;
      const T = tripCalc();
      sendWa(to, `Wyjazd serwisu ${DAYS[S.day][1]}, ${S.who}: ${Math.min(T.ord.length, T.lim)} instalacji, ok. ${fmt(T.total, 0)} km. Trasa w Mapach Google: ${T.url}`);
      W.toast(`Trasa wysłana na WhatsApp: ${to}`);
    });
  }

  /* =====================================================================
     Do sprawdzenia
     ===================================================================== */
  const AL = { tab: 'open', q: '', sort: 'sev', editing: null };

  function alertItem(a) {
    const x = byId[a.inst], St = STATUS[a.status], editing = AL.editing === a.id, inTrip = S.trip.has(x.id);
    const showBadge = AL.sort === 'km' || AL.tab === 'done';
    return `<article class="alert" style="--c:${St.hex}">
      <div>
        <h3><a href="#mapa/${x.id}">${esc(x.name)}</a></h3>
        ${showBadge ? `<div class="al-badge">${badge(a.status)}</div>` : ''}
        <p class="why">${a.reason}</p>
        <div class="am"><span>${x.producer}</span><span>${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak mocy kWp'}</span><span>Od: ${a.since}</span><span class="am-km">${ic('pin')}${kmTxt(x.km)} od bazy</span></div>
      </div>
      <div class="act">${a.checked || editing ? '' : `
        <a class="btn btn-ghost btn-s" href="#mapa/${x.id}">${icon('map')}Na mapie</a>
        ${a.status === 'nokwp'
          ? '<a class="btn btn-ghost btn-s" href="#" onclick="return false">Wpisz moc w panelu admina</a>'
          : `<button type="button" class="btn btn-ghost btn-s" data-al-trip="${x.id}" aria-pressed="${inTrip}">${inTrip ? ic('check') + 'W wyjeździe' : ic('plus') + 'Do wyjazdu'}</button>`}
        <button type="button" class="btn btn-ghost btn-s" data-al-edit="${a.id}">Oznacz jako sprawdzone</button>`}</div>
      ${editing ? `<form class="note-form" data-al-save="${a.id}">
          <label for="aln${a.id}">Notatka</label>
          <textarea id="aln${a.id}" placeholder="Co sprawdzono i co dalej, np. zdalny restart falownika, wyjazd serwisu 14.12"></textarea>
          <div class="row-btns"><button class="btn btn-primary" type="submit">Zapisz jako sprawdzone</button><button class="btn btn-ghost" type="button" data-al-cancel>Anuluj</button></div>
        </form>` : ''}
      ${a.checked ? `<div class="note-done"><b>${a.checked.by}</b>, ${a.checked.at}: ${a.checked.note}</div>` : ''}
    </article>`;
  }

  function renderAlerts() {
    const el = $('[data-view="alerty"]');
    if (!el.dataset.ready) {
      el.dataset.ready = '1';
      el.innerHTML = `<div class="page-head">
          <div><h1>Do sprawdzenia</h1><p>Alerty od najpoważniejszych. Przy każdym widać odległość od bazy, więc od razu możesz dodać instalację do wyjazdu serwisu.</p></div>
          <div class="al-tools">
            <div class="seg" role="group" aria-label="Kolejność"><button type="button" data-al-sort="sev">Od najpoważniejszych</button><button type="button" data-al-sort="km">Najbliżej bazy</button></div>
            <label class="search"><span class="sr">Szukaj instalacji</span>${icon('search')}<input class="input" id="alq" type="search" placeholder="Szukaj instalacji"></label>
          </div></div>
        <div class="tabs" role="tablist" aria-label="Alerty">
          <button type="button" role="tab" data-al-tab="open">Otwarte <span class="cnt" data-c="open"></span></button>
          <button type="button" role="tab" data-al-tab="done">Sprawdzone <span class="cnt" data-c="done"></span></button>
        </div>
        <div id="alList"></div>`;
      el.addEventListener('click', (e) => {
        const t = e.target;
        const so = t.closest('[data-al-sort]'); if (so) { AL.sort = so.dataset.alSort; drawAlerts(); return; }
        const tb = t.closest('[data-al-tab]'); if (tb) { AL.tab = tb.dataset.alTab; drawAlerts(); return; }
        const tr = t.closest('[data-al-trip]'); if (tr) { const id = +tr.dataset.alTrip; setTrip(id, !S.trip.has(id)); drawAlerts(); W.toast(S.trip.has(id) ? 'Dodano do wyjazdu serwisu' : 'Usunięto z wyjazdu serwisu'); return; }
        const ed = t.closest('[data-al-edit]'); if (ed) { AL.editing = +ed.dataset.alEdit; drawAlerts(); $('#aln' + AL.editing)?.focus(); return; }
        if (t.closest('[data-al-cancel]')) { AL.editing = null; drawAlerts(); }
      });
      el.addEventListener('submit', (e) => {
        e.preventDefault();
        markChecked(+e.target.dataset.alSave, e.target.querySelector('textarea').value.trim());
        AL.editing = null; drawAlerts(); renderList();
        W.toast('Alert oznaczony jako sprawdzony');
      });
      $('#alq').addEventListener('input', (e) => { AL.q = e.target.value; drawAlerts(); });
    }
    drawAlerts();
  }

  function drawAlerts() {
    const el = $('[data-view="alerty"]');
    const q = AL.q.trim().toLowerCase();
    const open = PV.alerts.filter((a) => !a.checked), done = PV.alerts.filter((a) => a.checked);
    $('[data-c="open"]', el).textContent = open.length;
    $('[data-c="done"]', el).textContent = done.length;
    $$('[data-al-tab]', el).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.alTab === AL.tab)));
    $$('[data-al-sort]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.alSort === AL.sort)));
    const src = (AL.tab === 'open' ? open : done).filter((a) => !q || byId[a.inst].name.toLowerCase().includes(q));
    const list = $('#alList');
    if (!src.length) {
      list.innerHTML = `<div class="panel empty"><b>${q ? 'Brak alertów dla tej frazy' : AL.tab === 'open' ? 'Wszystko sprawdzone' : 'Nic jeszcze nie sprawdzono'}</b>${q ? 'Zmień wyszukiwaną frazę.' : AL.tab === 'open' ? 'Nowe alerty pojawią się po kolejnym przebiegu kolektora.' : 'Sprawdzone alerty z notatkami trafią tutaj.'}</div>`;
      return;
    }
    if (AL.tab === 'done') { list.innerHTML = `<section class="panel">${src.slice().reverse().map(alertItem).join('')}</section>`; return; }
    if (AL.sort === 'km') {
      list.innerHTML = `<section class="panel">${src.slice().sort((a, b) => byId[a.inst].km - byId[b.inst].km).map(alertItem).join('')}</section>`;
      return;
    }
    list.innerHTML = SEVERITY.map((g) => {
      const items = src.filter((a) => a.status === g).sort((a, b) => (byId[a.inst].pct ?? 0) - (byId[b.inst].pct ?? 0));
      if (!items.length) return '';
      return `<section class="group" aria-labelledby="h-${g}">
        <h2 class="group-h" id="h-${g}">${badge(g)}<span class="n">${items.length}</span><p>${STATUS[g].hint}</p></h2>
        <div class="panel">${items.map(alertItem).join('')}</div></section>`;
    }).join('');
  }

  /* =====================================================================
     Raporty i WhatsApp (wspólne widoki)
     ===================================================================== */
  function renderShared(view) {
    const el = $(`[data-view="${view}"]`);
    const head = view === 'raporty'
      ? ['Raporty', 'Gotowe raporty dla nadzoru, właściciela i klientów. Raport można pobrać od razu albo ustawić wysyłkę co tydzień lub co miesiąc.']
      : ['Powiadomienia WhatsApp', 'Kto dostaje wiadomości o awariach, alertach, trasach serwisu i raportach. Wiadomości wychodzą z firmowego numeru SPR Polska.'];
    el.innerHTML = `<div class="page-head"><div><h1>${head[0]}</h1><p>${head[1]}</p></div></div><section class="panel view-p"></section>`;
    (view === 'raporty' ? W.reports : W.whatsapp)($('.view-p', el));
  }

  /* =====================================================================
     Nawigacja (hash)
     ===================================================================== */
  const VIEWS = ['mapa', 'wyjazd', 'alerty', 'raporty', 'whatsapp'];
  function route() {
    const [v, id] = (location.hash.slice(1) || 'mapa').split('/');
    const view = VIEWS.includes(v) ? v : 'mapa';
    const prev = document.body.dataset.route;
    document.body.dataset.route = view;
    $$('[data-view]').forEach((s) => (s.hidden = s.dataset.view !== view));
    $$('[data-nav]').forEach((a) => (a.dataset.nav === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (view !== 'mapa') document.body.classList.remove('sheet-open');
    if (view === 'mapa') {
      ensureMap();
      if (id && byId[+id]) pick(+id, 'hash');
      else if (S.sel) closeDetail(true);
      if (S.sel) document.body.classList.toggle('sheet-open', isPhone());
    }
    if (view === 'wyjazd') showTrip();
    if (view === 'alerty') renderAlerts();
    if (view === 'raporty' || view === 'whatsapp') renderShared(view);
    if (view !== 'mapa' && prev !== view) window.scrollTo(0, 0);
  }

  /* ---------- Start ---------- */
  $('.brand').insertAdjacentHTML('afterbegin', W.logo('brand-mark'));
  $$('[data-ic]').forEach((s) => (s.outerHTML = icon(s.dataset.ic)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.dataset.route === 'mapa' && S.sel && !$('#waDlg').open) closeDetail();
  });
  bindMapView();
  bindTrip();
  legend();
  renderList();
  updateCounts();
  window.addEventListener('hashchange', route);
  route();
})();
