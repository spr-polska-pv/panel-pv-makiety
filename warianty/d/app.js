/* Wariant D: Nadzór i IT. Jedna strona, trasy w adresie:
   #instalacje[/id]  #zadania[/id]  #raporty  #whatsapp  #system
   Korzysta z: PV (wspolne/dane.js), W (wspolne/wspolne.js), UI (warianty/a/app.js), GMAP (wspolne/mapa.js). */
(function () {
  'use strict';
  const PV = window.PV, W = window.W, UI = window.UI;
  const { STATUS, fmt, fmtDate } = UI;
  const byId = W.byId;
  const ME = 'M. Wiśniewski', AT = '11.12, 11:20', ATT = '11:20';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? few : many;
  const narrow = () => matchMedia('(max-width: 960px)').matches;
  const toast = W.toast;
  const quietHash = (h) => { try { window.history.replaceState(null, '', h); } catch (e) { /* np. plik otwarty z dysku */ } };
  const dur = (s) => s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;

  const XP = {
    collapse: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15"/><path d="m15.5 10-2 2 2 2"/>',
    expand: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15"/><path d="m13.5 10 2 2-2 2"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v6H4V6h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    play: '<path d="M7 5v14l11-7z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M14 4.5v15"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
  };
  const ic = (n, c = 'i') => XP[n] ? `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${XP[n]}</svg>` : W.icon(n, c);
  const adminToast = () => toast('Panel admina Django otwiera się w nowej karcie. W makiecie przycisk jest nieaktywny.');

  /* ---------- Zadania: stan, osoba, historia (dopisywane w pamięci do PV.alerts) ---------- */
  const STATE = {
    new: { label: 'Nowe', icon: 'inbox' },
    progress: { label: 'W toku', icon: 'wrench' },
    done: { label: 'Sprawdzone', icon: 'check' },
  };
  const SORD = { new: 0, progress: 1, done: 2 };
  const ASSIGNABLE = PV.users.filter((u) => u.role !== 'Podgląd').map((u) => u.name);
  PV.alerts.forEach((a) => {
    a.log = [];
    const r = (a.id * 37 + 11) % 10;
    if (a.checked) { a.state = 'done'; a.assignee = a.checked.by; a._orig = a.checked; }
    else if (a.status === 'nokwp') { a.state = r < 4 ? 'progress' : 'new'; a.assignee = a.state === 'progress' ? 'Dział IT' : null; }
    else { a.state = r < 3 ? 'progress' : 'new'; a.assignee = a.state === 'progress' ? (r % 2 ? ME : 'K. Zielińska') : r === 5 ? ME : null; }
    a._a0 = a.state !== 'done' ? a.assignee : null;
    a._s0 = a.state;
    a._t0 = (a.since.startsWith('dzisiaj') ? 'dzisiaj, 10:' : 'wczoraj, 15:') + String(10 + (a.id % 40));
  });
  const openCount = () => PV.alerts.filter((a) => a.state !== 'done').length;
  const openAlert = (instId) => PV.alerts.find((a) => a.inst === instId && a.state !== 'done');
  const initials = (n) => n === 'Dział IT' ? 'IT' : n.replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g, '').slice(0, 2);
  const who = (n) => `<span class="who"><span class="who-av" aria-hidden="true">${initials(n)}</span>${n}</span>`;
  const statePill = (s) => `<span class="sp-pill sp-${s}">${ic(STATE[s].icon)}${STATE[s].label}</span>`;

  function timeline(a) {
    const ev = [{ kind: 'sys', who: 'Kolektor', at: a.since, text: `Alert utworzony. ${a.reason}` }];
    if (a.status === 'fault' || a.status === 'nodata') ev.push({ kind: 'wa', who: 'WhatsApp', at: a.since, text: 'Powiadomienie wysłane do grupy Serwis SPR' });
    if (a._a0) ev.push({ kind: 'assign', who: 'K. Zielińska', at: a._t0, text: `Przypisano do: ${a._a0}` });
    if (a._s0 === 'progress') ev.push({ kind: 'state', who: a._a0 || 'K. Zielińska', at: a._t0, text: 'Zmiana stanu: W toku' });
    if (a._orig) ev.push({ kind: 'done', who: a._orig.by, at: a._orig.at, text: `Sprawdzone. ${a._orig.note}` });
    return ev.concat(a.log).reverse();
  }
  function logA(a, kind, text) { a.log.push({ kind, who: ME, at: AT, text }); }
  function setState(a, s) {
    if (a.state === s) return;
    a.state = s;
    if (s !== 'done') a.checked = null;
    logA(a, 'state', `Zmiana stanu: ${STATE[s].label}`);
  }
  function assign(a, name) {
    if ((a.assignee || null) === (name || null)) return;
    a.assignee = name || null;
    logA(a, 'assign', name ? `Przypisano do: ${name}` : 'Usunięto osobę odpowiedzialną');
  }
  function markDone(ids, note) {
    ids.forEach((id) => {
      const a = PV.alerts.find((v) => v.id === id);
      if (!a || a.state === 'done') return;
      a.state = 'done';
      a.assignee = a.assignee || ME;
      a.checked = { note, by: ME, at: AT };
      logA(a, 'done', `Sprawdzone. ${note}`);
    });
  }

  /* ---------- Notatki do instalacji ---------- */
  const NOTES = {};
  const notesFor = (id) => PV.alerts.filter((a) => a.inst === id && a.checked).map((a) => ({ text: a.checked.note, by: a.checked.by, at: a.checked.at }))
    .concat(NOTES[id] || []).reverse();

  /* ---------- Dane szczegółów instalacji (jak w wariancie A) ---------- */
  function instData(x) {
    const k = x.kWpTrue, r = PV.rng(x.id * 97 + 3), between = (a, b) => a + (b - a) * r();
    const wr = PV.rng(777), days = [], labels = [], tips = [];
    for (let d = 30; d >= 1; d--) {
      const dt = new Date(2026, 11, 11 - d), perKwp = dt.getMonth() === 10 ? 0.95 : 0.55, w = 0.4 + wr() * 1.05;
      days.push({ exp: k * perKwp, raw: k * perKwp * w * between(0.9, 1.05) });
      labels.push(`${dt.getDate()}.${String(dt.getMonth() + 1).padStart(2, '0')}`);
      tips.push(dt.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }));
    }
    const target = (x.pct ?? 95) / 100, last7 = days.slice(-7);
    const f = target * last7.reduce((a, v) => a + v.exp, 0) / last7.reduce((a, v) => a + v.raw, 0);
    days.forEach((v, i) => { v.act = i >= days.length - 7 ? v.raw * f : v.raw * (x.status === 'check' ? 0.97 : 1); });
    if (x.status === 'fault') days[days.length - 1].act = 0;
    const avg7 = days.map((_, i) => i < 6 ? null : days.slice(i - 6, i + 1).reduce((a, v) => a + v.act, 0) / 7);
    const sumExp7 = last7.reduce((a, v) => a + v.exp, 0), sumAct7 = last7.reduce((a, v) => a + v.act, 0);

    const pvgis = [22, 40, 80, 118, 145, 146, 147, 126, 90, 55, 26, 17];
    const months = pvgis.map((p, m) => { const exp = k * p * (m === 11 ? 10 / 31 : 1); return { exp, act: exp * between(0.9, 1.08) * (m === 11 ? target : 1) }; });

    const sunrise = 7 * 60 + 40, sunset = 15 * 60 + 25;
    const endM = x.status === 'nodata' && !x.last.startsWith('wczoraj') ? +x.last.slice(0, 2) * 60 + +x.last.slice(3) : 11 * 60 + 15;
    const points = [];
    for (let m = 7 * 60 + 45; m <= endM; m += 15) {
      let v = k * 0.26 * Math.sin(Math.PI * (m - sunrise) / (sunset - sunrise)) * between(0.75, 1) * target;
      if (x.status === 'fault' && m >= 9 * 60) v = 0;
      points.push({ m, v: Math.max(0, v) });
    }
    if (points.length && x.power != null && points[points.length - 1].v > 0) { const sc = x.power / points[points.length - 1].v; points.forEach((p) => (p.v *= sc)); }
    const showPower = !(x.status === 'nodata' && x.last.startsWith('wczoraj')) && points.length > 1;

    const models = { Huawei: k <= 12 ? 'SUN2000-10KTL-M1' : k <= 35 ? 'SUN2000-30KTL-M3' : 'SUN2000-50KTL-M3',
      Deye: k <= 12 ? 'SUN-10K-SG04LP3-EU' : 'SUN-50K-SG01HP3-EU', Solplanet: k <= 12 ? 'ASW10K-LT-G2' : 'ASW50K-LT' };
    const inv = Array.from({ length: x.inverters }, (_, i) => {
      const share = x.status === 'check' && x.inverters >= 2 && i === 1 ? 0.38 : 1;
      const alive = !(x.status === 'fault' || x.status === 'nodata');
      return { n: i + 1, model: models[x.producer], alive, share,
        power: alive ? (x.power || 0) / x.inverters * share : 0, today: alive ? (x.today || 0) / x.inverters * share : null };
    });
    const lowInv = inv.find((v) => v.share < 1);
    const al = openAlert(x.id);
    const call = {
      ok: ['Produkcja zgodna z oczekiwaną', `Ostatnie 7 dni: ${x.pct}% oczekiwanej produkcji.`],
      check: ['Do sprawdzenia', `Ostatnie 7 dni: ${x.pct}% oczekiwanej produkcji. Próg to 70% przez 3 dni.${lowInv ? ` Falownik ${lowInv.n} produkuje o ${Math.round((1 - lowInv.share) * 100)}% mniej niż pozostałe.` : ''}`],
      fault: ['Awaria', al ? al.reason + '.' : 'Zero produkcji w ciągu dnia.'],
      nodata: ['Brak danych', `Ostatni odczyt: ${x.last}. Sprawdź, czy falownik ma połączenie z internetem.`],
      nokwp: ['Brak mocy kWp', 'Portal zwraca moc 0 kWp, więc nie liczymy produkcji względem oczekiwanej. Wpisz moc instalacji w panelu admina.'],
    }[x.status];
    return { days, labels, tips, avg7, sumExp7, sumAct7, months, points, showPower, inv, al, call };
  }

  function prodChart(el, legend, sub, x, D, mode, height) {
    el.innerHTML = '';
    const hasExp = x.kWp > 0;
    if (mode === 'd') {
      legend.innerHTML = `<span><i class="sw-bar" style="background:#1F427F"></i>Produkcja</span>${hasExp ? '<span><i class="sw-dash" style="border-color:#1B182E"></i>Oczekiwana (PVGIS)</span>' : ''}<span><i class="sw-line" style="border-color:#EF7421"></i>Średnia z 7 dni</span>`;
      if (sub) sub.textContent = 'Dzienna produkcja w kWh. Oczekiwana według PVGIS dla tej lokalizacji i dachu.';
      UI.combo(el, {
        aria: 'Produkcja dzienna z ostatnich 30 dni na tle oczekiwanej', height,
        labels: D.labels, tipLabels: D.tips,
        bars: { values: D.days.map((v) => v.act), color: '#1F427F' },
        lines: [...(hasExp ? [{ values: D.days.map((v) => v.exp), color: '#1B182E', dash: true, step: true }] : []), { values: D.avg7, color: '#EF7421' }],
        tipRows: (i) => [['#1F427F', 'Produkcja', fmt(D.days[i].act, 1) + ' kWh'],
          ...(hasExp ? [['#1B182E', 'Oczekiwana', fmt(D.days[i].exp, 1) + ' kWh'], ['transparent', 'Względem oczekiwanej', Math.round(D.days[i].act / D.days[i].exp * 100) + '%']] : []),
          ...(D.avg7[i] != null ? [['#EF7421', 'Średnia z 7 dni', fmt(D.avg7[i], 1) + ' kWh']] : [])],
      });
    } else {
      const mNames = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
      const mFull = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień (do 10.12)'];
      legend.innerHTML = `<span><i class="sw-bar" style="background:#1F427F"></i>Produkcja</span>${hasExp ? '<span><i class="sw-dash" style="border-color:#1B182E"></i>Oczekiwana (PVGIS)</span>' : ''}`;
      if (sub) sub.textContent = 'Miesięczna produkcja w kWh. Grudzień do 10.12, oczekiwana liczona za te same dni.';
      UI.combo(el, {
        aria: 'Produkcja miesięczna w 2026 roku na tle oczekiwanej', height,
        labels: mNames, tipLabels: mFull,
        bars: { values: D.months.map((v) => v.act), color: '#1F427F' },
        lines: hasExp ? [{ values: D.months.map((v) => v.exp), color: '#1B182E', dash: true, step: true }] : [],
        tipRows: (i) => [['#1F427F', 'Produkcja', fmt(D.months[i].act, 0) + ' kWh'],
          ...(hasExp ? [['#1B182E', 'Oczekiwana', fmt(D.months[i].exp, 0) + ' kWh'], ['transparent', 'Względem oczekiwanej', Math.round(D.months[i].act / D.months[i].exp * 100) + '%']] : [])],
      });
    }
  }

  /* ---------- WhatsApp: treść wiadomości ---------- */
  const LINK = '<mark>link do panelu</mark>';
  function waFor(x, a) {
    const s = a ? a.status : x.status;
    const why = a ? a.reason : '';
    if (s === 'fault') return { tpl: 'awaria_instalacji', group: 'serwis', text: `Awaria: ${x.name}. ${why || 'Zero produkcji w ciągu dnia'}. Szczegóły: ${LINK}` };
    if (s === 'check') return { tpl: 'do_sprawdzenia', group: 'nadzor', text: `Do sprawdzenia: ${x.name}. ${why || x.pct + '% oczekiwanej produkcji (średnia z 7 dni)'}. Szczegóły: ${LINK}` };
    if (s === 'nodata') return { tpl: 'brak_danych', group: 'serwis', text: `Brak danych: ${x.name}. Ostatni odczyt: ${x.last}. Szczegóły: ${LINK}` };
    if (s === 'nokwp') return { tpl: 'brak_mocy_kwp', group: 'it', text: `Brak mocy kWp: ${x.name}. Portal zwraca 0 kWp, trzeba wpisać moc w panelu admina. Szczegóły: ${LINK}` };
    return { tpl: 'informacja', group: 'serwis', text: `Informacja: ${x.name}, ${x.pct}% oczekiwanej produkcji z ostatnich 7 dni. Szczegóły: ${LINK}` };
  }

  /* ---------- Okna dialogowe ---------- */
  let waCb = null, doneCb = null;
  function dialogs() {
    const box = document.createElement('div');
    box.innerHTML = `
    <dialog class="dlg" id="dlg-wa" aria-labelledby="dlg-wa-h"><form method="dialog">
      <h2 id="dlg-wa-h">Wyślij na WhatsApp</h2><p class="dim dlg-sub" data-sub></p>
      <fieldset class="wa-opts"><legend>Do kogo</legend>${PV.waGroups.map((g) => `<label class="wa-opt"><input type="radio" name="wag" value="${g.id}"><span><b>${g.name}</b><small>${g.people} ${plural(g.people, 'osoba', 'osoby', 'osób')}. Dostaje: ${g.rules.join(', ').toLowerCase()}</small></span></label>`).join('')}</fieldset>
      <div class="wa-prev"><span>Podgląd wiadomości, szablon <code data-tpl></code></span><p class="wa-bubble" data-text></p></div>
      <div class="dlg-act"><button class="btn btn-ghost" value="cancel">Anuluj</button><button class="btn btn-primary" value="send">${ic('send')}Wyślij</button></div>
    </form></dialog>
    <dialog class="dlg" id="dlg-done" aria-labelledby="dlg-done-h"><form method="dialog">
      <h2 id="dlg-done-h">Oznacz jako sprawdzone</h2><p class="dim dlg-sub" data-sub></p>
      <label class="fld" for="done-note">Notatka</label>
      <textarea id="done-note" rows="4" placeholder="Co sprawdzono i co dalej, np. zdalny restart falownika, wyjazd serwisu 14.12"></textarea>
      <p class="dim dlg-hint">Bez notatki zapisze się: „Sprawdzone, bez uwag.”</p>
      <div class="dlg-act"><button class="btn btn-ghost" value="cancel">Anuluj</button><button class="btn btn-primary" value="ok">${ic('check')}Zapisz jako sprawdzone</button></div>
    </form></dialog>
    <dialog class="dlg" id="dlg-keys" aria-labelledby="dlg-keys-h"><form method="dialog">
      <h2 id="dlg-keys-h">Skróty klawiszowe</h2>
      <dl class="keys">
        <div><dt><kbd>↑</kbd> <kbd>↓</kbd> albo <kbd>K</kbd> <kbd>J</kbd></dt><dd>Poprzedni i następny wiersz na liście</dd></div>
        <div><dt><kbd>Enter</kbd></dt><dd>Przejdź do szczegółów wybranego wiersza</dd></div>
        <div><dt><kbd>/</kbd></dt><dd>Szukaj na liście</dd></div>
        <div><dt><kbd>X</kbd></dt><dd>Zaznacz zadanie (Do sprawdzenia)</dd></div>
        <div><dt><kbd>S</kbd></dt><dd>Oznacz zaznaczone albo wybrane zadanie jako sprawdzone</dd></div>
        <div><dt><kbd>?</kbd></dt><dd>Ta lista</dd></div>
        <div><dt><kbd>Esc</kbd></dt><dd>Zamknij okno</dd></div>
      </dl>
      <div class="dlg-act"><button class="btn btn-ghost" value="cancel">Zamknij</button></div>
    </form></dialog>`;
    document.body.append(...box.children);

    $('#dlg-wa').addEventListener('close', function () {
      if (this.returnValue !== 'send') return;
      const g = PV.waGroups.find((v) => v.id === ($('input[name="wag"]:checked', this) || {}).value) || PV.waGroups[0];
      PV.waLog.unshift({ time: ATT, group: g.name, text: $('[data-text]', this).textContent, state: 'Wysłano' });
      if (waCb) waCb(g);
      toast(`Wysłano do grupy ${g.name} na WhatsApp`);
    });
    $('#dlg-done').addEventListener('close', function () {
      if (this.returnValue !== 'ok') return;
      const note = $('#done-note').value.trim() || 'Sprawdzone, bez uwag.';
      if (doneCb) doneCb(note);
    });
  }
  function openWa({ sub, text, tpl, group, onSend }) {
    const d = $('#dlg-wa');
    $('[data-sub]', d).textContent = sub;
    $('[data-text]', d).innerHTML = text;
    $('[data-tpl]', d).textContent = tpl;
    $$('input[name="wag"]', d).forEach((r) => (r.checked = r.value === (group || 'serwis')));
    waCb = onSend || null; d.returnValue = ''; d.showModal();
  }
  function openDone(ids, onDone) {
    const d = $('#dlg-done'), list = ids.map((id) => PV.alerts.find((a) => a.id === id)).filter((a) => a && a.state !== 'done');
    if (!list.length) { toast('Zaznaczone zadania są już sprawdzone'); return; }
    $('[data-sub]', d).textContent = list.length === 1 ? byId[list[0].inst].name : `${list.length} ${plural(list.length, 'zadanie', 'zadania', 'zadań')}. Ta sama notatka trafi do każdego.`;
    $('#done-note').value = '';
    doneCb = (note) => { markDone(list.map((a) => a.id), note); onDone && onDone(list.length); counts(); };
    d.returnValue = ''; d.showModal();
  }

  /* ---------- Szkielet: menu boczne, pasek na telefonie, dolne zakładki ---------- */
  const SYS = { deyeTok: 'ważny do 18.12.2026, 09:40 (za 7 dni)', deyeWarn: true };
  const sysIssues = () => (SYS.deyeWarn ? 1 : 0);
  const NAV = [
    { id: 'instalacje', label: 'Instalacje', icon: 'list', kind: 'cnt' },
    { id: 'zadania', label: 'Do sprawdzenia', icon: 'bell', kind: 'badge' },
    { id: 'raporty', label: 'Raporty', icon: 'file' },
    { id: 'whatsapp', label: 'WhatsApp', icon: 'chat' },
    { id: 'system', label: 'System', icon: 'server', kind: 'warn' },
  ];
  function shell() {
    const sb = $('.sb');
    sb.innerHTML = `
      <a class="sb-brand" href="#instalacje">${UI.logo}<span class="lbl">SPR Polska<small>Panel PV</small></span></a>
      <nav class="sb-nav" aria-label="Główna">${NAV.map((n) => `<a href="#${n.id}" data-route="${n.id}" title="${n.label}">${ic(n.icon)}<span class="lbl">${n.label}</span>${n.kind ? `<span class="${n.kind === 'cnt' ? 'cnt' : n.kind === 'warn' ? 'badge badge-warn' : 'badge'}" data-count="${n.id}"></span>` : ''}</a>`).join('')}</nav>
      <div class="sb-foot">
        <div class="sb-sync" title="Kolektor pobiera dane co 15 minut"><span class="pulse" aria-hidden="true"></span><span class="lbl">Dane z ${PV.NOW.time}<small>Następny przebieg 11:30</small></span></div>
        <button type="button" class="sb-link" data-act="admin" title="Panel admina">${ic('settings')}<span class="lbl">Panel admina</span></button>
        <button type="button" class="sb-link" data-act="keys" title="Skróty klawiszowe">${ic('keyboard')}<span class="lbl">Skróty klawiszowe</span></button>
        <div class="sb-user" title="M. Wiśniewski, rola: serwis"><span class="avatar">MW</span><span class="lbl">M. Wiśniewski<small>Rola: serwis</small></span></div>
        <div class="sb-row">
          <a class="sb-link sb-var" href="../../index.html" title="Wszystkie warianty">${ic('grid')}<span class="lbl">Wszystkie warianty</span></a>
          <button type="button" class="sb-link sb-col" data-act="collapse" aria-expanded="true" aria-label="Zwiń menu" title="Zwiń menu">${ic('collapse')}</button>
        </div>
      </div>`;
    $('.mtop').innerHTML = `<a class="mtop-brand" href="#instalacje">${UI.logo}<span>Panel PV</span></a>
      <span class="sync" title="Kolektor pobiera dane co 15 minut">Dane z ${PV.NOW.time}</span>
      <a class="mtop-var" href="../../index.html">Wszystkie warianty</a>`;
    $('.tabbar').innerHTML = NAV.map((n) => `<a href="#${n.id}" data-route="${n.id}">${ic(n.icon)}${n.id === 'zadania' ? '<span class="badge" data-count="zadania"></span>' : ''}<span class="tb-l">${n.label}</span></a>`).join('');

    sb.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'admin') adminToast();
      if (b.dataset.act === 'keys') $('#dlg-keys').showModal();
      if (b.dataset.act === 'collapse') setMini(!document.body.classList.contains('mini'), true);
    });
    let mini = null;
    try { mini = localStorage.getItem('pvD.mini'); } catch (e) { /* bez pamięci przeglądarki */ }
    setMini(mini == null ? innerWidth < 1180 : mini === '1', false);
  }
  function setMini(on, save) {
    document.body.classList.toggle('mini', on);
    const b = $('.sb-col');
    if (b) { b.setAttribute('aria-expanded', String(!on)); b.setAttribute('aria-label', on ? 'Rozwiń menu' : 'Zwiń menu'); b.title = on ? 'Rozwiń menu' : 'Zwiń menu'; b.innerHTML = ic(on ? 'expand' : 'collapse'); }
    if (save) { try { localStorage.setItem('pvD.mini', on ? '1' : '0'); } catch (e) { /* bez pamięci przeglądarki */ } }
  }
  function counts() {
    $$('[data-count="instalacje"]').forEach((e) => (e.textContent = PV.installations.length));
    $$('[data-count="zadania"]').forEach((e) => { e.textContent = openCount(); e.title = `${openCount()} otwartych zadań`; });
    const si = sysIssues();
    $$('[data-count="system"]').forEach((e) => { e.textContent = si; e.hidden = !si; e.title = 'Token Deye wygasa za 7 dni'; });
  }

  /* =====================================================================
     Instalacje: lista po lewej, szczegóły po prawej
     ===================================================================== */
  const Inst = (() => {
    const st = { q: '', producer: '', status: '', view: 'all', sort: 'status', dir: 1, page: 1, per: 25, sel: null, wide: false };
    let root = null, rows = [], timer = null, listY = 0, userViews = 0;
    const VIEWS = [
      { id: 'all', name: 'Wszystkie', f: () => true },
      { id: 'mine', name: 'Moje: Awarie Huawei', mine: true, f: (x) => x.producer === 'Huawei' && x.status === 'fault' },
      { id: 'nodata', name: 'Brak danych > 2 h', f: (x) => x.status === 'nodata' },
      { id: 'low', name: 'Poniżej 70%', f: (x) => x.status === 'check' || x.status === 'fault' },
      { id: 'nokwp', name: 'Brak mocy kWp', f: (x) => x.status === 'nokwp' },
      { id: 'big', name: 'Powyżej 100 kWp', f: (x) => x.kWpTrue >= 100 },
    ];
    const COLS = [
      { k: 'status', l: 'Status', td: (x) => UI.statusBadge(x.status) },
      { k: 'name', l: 'Nazwa instalacji', cls: 'nm', td: (x) => `<b>${x.name}</b><small>${x.status === 'nodata' ? 'Ostatni odczyt: ' + x.last : x.producer + ', ' + x.place}</small>` },
      { k: 'producer', l: 'Producent', h: 'c3', td: (x) => x.producer },
      { k: 'connected', l: 'Podłączona', h: 'c3', td: (x) => fmtDate(x.connected) },
      { k: 'kWp', l: 'Moc (kWp)', n: 1, h: 'c2', td: (x) => x.kWp ? fmt(x.kWp) : '<span class="dim">brak</span>' },
      { k: 'battery', l: 'Akumu&shy;lator', h: 'c3', td: (x) => x.battery ? `<span class="batt" title="Akumulator">${ic('battery')}</span><span class="sr">tak</span>` : '<span class="dim">–</span>' },
      { k: 'power', l: 'Moc bieżąca (kW)', n: 1, h: 'c1', td: (x) => fmt(x.power) },
      { k: 'specific', l: 'Energia właściwa (kWh/kWp)', n: 1, h: 'c4', td: (x) => fmt(x.specific) },
      { k: 'today', l: 'Dzisiaj (kWh)', n: 1, h: 'c2', td: (x) => fmt(x.today) },
      { k: 'cumulative', l: 'Uzysk skumulowany (kWh)', n: 1, h: 'c4', td: (x) => fmt(x.cumulative, 1) },
      { k: 'pct', l: 'Względem oczekiwanej', n: 1, td: (x) => UI.prodBar(x.pct, x.status) },
    ];
    const val = (x, k) => k === 'status' ? STATUS[x.status].rank * 1000 + (x.pct ?? 999) : k === 'battery' ? +x.battery
      : ['name', 'producer', 'connected'].includes(k) ? x[k] : x[k] ?? -1;

    function filtered() {
      const v = VIEWS.find((w) => w.id === st.view) || VIEWS[0], q = st.q.trim().toLowerCase();
      return PV.installations.filter((x) => v.f(x) && (!st.producer || x.producer === st.producer) && (!st.status || x.status === st.status) && (!q || x.name.toLowerCase().includes(q)))
        .sort((a, b) => { const va = val(a, st.sort), vb = val(b, st.sort); return (va > vb ? 1 : va < vb ? -1 : 0) * st.dir || a.id - b.id; });
    }

    function mount(el, param) {
      el.innerHTML = `<div class="ws${st.wide ? ' wide' : ''}" data-mode="list">
        <section class="ws-list" aria-labelledby="inst-h">
          <div class="lh">
            <div class="lh-top">
              <div><h1 id="inst-h">Instalacje</h1><p class="dim">${PV.installations.length} instalacji, dane z ${PV.NOW.time}. Kolektor co 15 minut.</p></div>
              <div class="lh-act">
                <button type="button" class="btn btn-ghost btn-s" data-act="export">${ic('download')}Eksport</button>
                <button type="button" class="btn btn-ghost btn-s only-wide" data-act="wide"></button>
              </div>
            </div>
            <div class="views" role="group" aria-label="Zapisane widoki" data-views></div>
            <div class="fl">
              <label class="search"><span class="sr">Szukaj instalacji</span>${ic('search')}<input class="input" type="search" placeholder="Szukaj po nazwie lub miejscowości" data-f="q" value="${esc(st.q)}"></label>
              <div class="seg" role="group" aria-label="Producent">${['', 'Huawei', 'Deye', 'Solplanet'].map((p) => `<button type="button" data-p="${p}">${p || 'Wszyscy'}</button>`).join('')}</div>
              <label class="sr" for="f-st">Status</label>
              <select class="select" id="f-st" data-f="status"><option value="">Wszystkie statusy</option>${UI.ORDER.map((s) => `<option value="${s}">${STATUS[s].label}</option>`).join('')}</select>
              <button type="button" class="link-btn" data-act="reset">Wyczyść</button>
            </div>
          </div>
          <div class="dt-wrap"><table class="dt"><caption class="sr">Lista instalacji. Strzałki w górę i w dół zmieniają wybraną instalację, szczegóły są obok listy.</caption><thead><tr></tr></thead><tbody></tbody></table></div>
          <ul class="dcards" aria-label="Instalacje"></ul>
          <div class="empty" hidden><b>Żadna instalacja nie pasuje do filtrów</b>Zmień wyszukiwaną frazę albo wyczyść filtry.</div>
          <div class="lfoot"><span data-total></span><div class="pager" data-pager></div>
            <label class="perpage">Wierszy na stronę <select class="select select-s" data-f="per"><option>10</option><option>25</option><option>50</option></select></label>
            <span class="kbd-hint"><kbd>↑</kbd><kbd>↓</kbd> wybór</span></div>
        </section>
        <section class="ws-detail" aria-label="Szczegóły instalacji" data-detail></section>
      </div>`;
      root = $('.ws', el);
      const list = $('.ws-list', root), det = $('[data-detail]', root);

      list.addEventListener('click', (e) => {
        const t = e.target;
        const k = t.closest('[data-k]');
        if (k) { const v = k.dataset.k; if (st.sort === v) st.dir *= -1; else { st.sort = v; st.dir = ['name', 'producer', 'status'].includes(v) ? 1 : -1; } render(); return; }
        const p = t.closest('[data-p]');
        if (p) { st.producer = p.dataset.p; st.page = 1; render(); return; }
        const v = t.closest('[data-v]');
        if (v) { st.view = v.dataset.v; Object.assign(st, { producer: '', status: '', q: '', page: 1 }); $('[data-f="q"]', root).value = ''; render(); return; }
        const pg = t.closest('[data-pg]');
        if (pg) { st.page = +pg.dataset.pg; render(); list.scrollTop = 0; return; }
        const a = t.closest('[data-act]');
        if (a) {
          const act = a.dataset.act;
          if (act === 'export') toast('Eksport gotowy: instalacje.xlsx');
          if (act === 'reset') { Object.assign(st, { q: '', producer: '', status: '', view: 'all', page: 1 }); $('[data-f="q"]', root).value = ''; render(); }
          if (act === 'wide') { setWide(!st.wide); if (!st.wide) renderDetail(); }
          if (act === 'save') saveView();
          return;
        }
        const row = t.closest('[data-id]');
        if (row) pick(+row.dataset.id, 'click');
      });
      list.addEventListener('input', (e) => { if (e.target.dataset.f === 'q') { st.q = e.target.value; st.page = 1; render(); } });
      list.addEventListener('change', (e) => {
        const f = e.target.dataset.f;
        if (f === 'status') { st.status = e.target.value; st.page = 1; render(); }
        if (f === 'per') { st.per = +e.target.value; st.page = 1; render(); }
      });

      det.addEventListener('click', (e) => {
        const a = e.target.closest('[data-act]'); if (!a) return;
        const x = byId[st.sel], act = a.dataset.act;
        if (act === 'back') location.hash = '#instalacje';
        if (act === 'prev') move(-1, false);
        if (act === 'next') move(1, false);
        if (act === 'pdf') toast(`Raport dla klienta „${x.name}” generuje się. Gotowy PDF będzie w Raportach.`);
        if (act === 'admin') adminToast();
        if (act === 'wa') {
          const al = openAlert(x.id), m = waFor(x, al);
          openWa({ sub: `Instalacja: ${x.name}`, text: m.text, tpl: m.tpl, group: m.group, onSend: (g) => { if (al) logA(al, 'wa', `Wysłano na WhatsApp do grupy ${g.name}`); } });
        }
      });
      det.addEventListener('submit', (e) => {
        e.preventDefault();
        const ta = $('textarea', e.target), v = ta.value.trim();
        if (!v) { ta.focus(); return; }
        (NOTES[st.sel] = NOTES[st.sel] || []).push({ text: v, by: ME, at: AT });
        renderDetail(); toast('Notatka dodana');
      });

      rows = filtered();
      if (!st.sel || !byId[st.sel]) st.sel = rows.length ? rows[0].id : null;
      update(param);
    }

    function setWide(on) {
      st.wide = on;
      root.classList.toggle('wide', on);
      const b = $('[data-act="wide"]', root);
      b.innerHTML = `${ic('panel')}${on ? 'Pokaż szczegóły' : 'Pełna tabela'}`;
      b.setAttribute('aria-pressed', String(on));
    }

    function saveView() {
      userViews += 1;
      const base = VIEWS.find((w) => w.id === st.view) || VIEWS[0], snap = { ...st }, q = snap.q.trim().toLowerCase();
      const v = { id: 'u' + userViews, name: `Mój widok ${userViews}`, mine: true,
        f: (x) => base.f(x) && (!snap.producer || x.producer === snap.producer) && (!snap.status || x.status === snap.status) && (!q || x.name.toLowerCase().includes(q)) };
      VIEWS.push(v);
      Object.assign(st, { view: v.id, producer: '', status: '', q: '', page: 1 });
      $('[data-f="q"]', root).value = '';
      render();
      toast(`Zapisano widok „${v.name}”. Widzisz go tylko Ty.`);
    }

    function update(param) {
      if (!root || !root.isConnected) return;
      const id = +param;
      if (id && byId[id]) {
        st.sel = id;
        rows = filtered();
        const i = rows.findIndex((r) => r.id === id);
        if (i >= 0) st.page = Math.floor(i / st.per) + 1;
        if (st.wide && !narrow()) setWide(false);
      }
      const detail = !!(id && narrow());
      root.dataset.mode = detail ? 'detail' : 'list';
      setWide(st.wide);
      render();
      if (!narrow() || detail) renderDetail();
      if (narrow()) window.scrollTo(0, detail ? 0 : listY);
    }

    function render() {
      if (!root || !root.isConnected) return;
      rows = filtered();
      const pages = Math.max(1, Math.ceil(rows.length / st.per));
      st.page = Math.min(st.page, pages);
      const sl = rows.slice((st.page - 1) * st.per, st.page * st.per);

      $('[data-views]', root).innerHTML = VIEWS.map((v) => `<button type="button" data-v="${v.id}" aria-pressed="${st.view === v.id}">${v.mine ? ic('star') : ''}${v.name}<span class="cnt">${PV.installations.filter(v.f).length}</span></button>`).join('')
        + `<button type="button" class="add" data-act="save">${ic('plus')}Zapisz widok</button>`;
      $$('[data-p]', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === st.producer)));
      $('[data-f="status"]', root).value = st.status;
      $('[data-f="per"]', root).value = String(st.per);

      $('.dt thead tr', root).innerHTML = COLS.map((c) => `<th scope="col" class="${c.n ? 'num ' : ''}${c.h || ''}" ${st.sort === c.k ? `aria-sort="${st.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-k="${c.k}">${c.l}${st.sort === c.k ? `<span class="arr" aria-hidden="true">${st.dir > 0 ? '▲' : '▼'}</span>` : ''}</button></th>`).join('');
      $('.dt tbody', root).innerHTML = sl.map((x) => `<tr data-id="${x.id}" tabindex="-1">${COLS.map((c) => `<td class="${c.n ? 'num ' : ''}${c.h || ''} ${c.cls || ''}">${c.td(x)}</td>`).join('')}</tr>`).join('');
      $('.dcards', root).innerHTML = sl.map((x) => `<li><button type="button" class="dcard" data-id="${x.id}" style="--c:${STATUS[x.status].hex}">
          <span class="dc-n">${x.name}</span><span class="dc-p">${x.power == null ? '–' : fmt(x.power, 1) + ' kW'}</span>
          <span class="dc-s">${x.producer}, ${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak mocy kWp'}${x.status === 'nodata' ? `, odczyt: ${x.last}` : ''}</span>
          <span class="dc-b">${UI.statusBadge(x.status)}${UI.prodBar(x.pct, x.status)}</span></button></li>`).join('');
      $('.empty', root).hidden = rows.length > 0;
      $('[data-total]', root).textContent = `${rows.length} z ${PV.installations.length}`;

      const p = st.page, nums = [];
      for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - p) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
      $('[data-pager]', root).innerHTML = `<button type="button" data-pg="${p - 1}" ${p === 1 ? 'disabled' : ''} aria-label="Poprzednia strona">‹</button>`
        + nums.map((n) => n === '…' ? '<span class="gap">…</span>' : `<button type="button" data-pg="${n}" ${n === p ? 'aria-current="page"' : ''} aria-label="Strona ${n}">${n}</button>`).join('')
        + `<button type="button" data-pg="${p + 1}" ${p === pages ? 'disabled' : ''} aria-label="Następna strona">›</button>`;
      markSel();
    }

    function markSel() {
      const trs = $$('.dt tbody tr', root);
      let any = false;
      trs.forEach((tr) => { const on = +tr.dataset.id === st.sel; if (on) { tr.setAttribute('aria-current', 'true'); any = true; } else tr.removeAttribute('aria-current'); tr.tabIndex = on ? 0 : -1; });
      if (!any && trs[0]) trs[0].tabIndex = 0;
      $$('.dcard', root).forEach((c) => c.toggleAttribute('data-on', +c.dataset.id === st.sel));
    }

    function pick(id, how) {
      if (narrow()) { listY = window.scrollY; location.hash = '#instalacje/' + id; return; }
      st.sel = id;
      if (st.wide) setWide(false);
      markSel();
      quietHash('#instalacje/' + id);
      clearTimeout(timer);
      if (how === 'key') timer = setTimeout(renderDetail, 110); else renderDetail();
    }

    function move(d, focusRow = true) {
      if (!rows.length) return;
      let i = rows.findIndex((r) => r.id === st.sel);
      i = i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + d));
      const id = rows[i].id;
      if (narrow()) { location.replace('#instalacje/' + id); return; }
      st.sel = id;
      const pg = Math.floor(i / st.per) + 1;
      if (pg !== st.page) { st.page = pg; render(); } else markSel();
      const tr = $(`.dt tbody tr[data-id="${id}"]`, root);
      if (tr) { if (focusRow) tr.focus({ preventScroll: true }); tr.scrollIntoView({ block: 'nearest' }); }
      pick(id, 'key');
    }

    function renderDetail() {
      if (!root || !root.isConnected) return;
      const box = $('[data-detail]', root), x = byId[st.sel];
      if (!x) { box.innerHTML = '<div class="empty"><b>Wybierz instalację</b>Kliknij wiersz na liście albo użyj strzałek.</div>'; return; }
      const D = instData(x), i = rows.findIndex((r) => r.id === x.id);
      box.innerHTML = detailHtml(x, D, i + 1, rows.length);
      box.scrollTop = 0;
      const c1 = $('[data-c1]', box), lg = $('[data-lg1]', box), sub = $('[data-c1sub]', box);
      prodChart(c1, lg, sub, x, D, 'd', 220);
      $('[data-range]', box).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        $$('[data-range] button', box).forEach((v) => v.setAttribute('aria-pressed', String(v === b)));
        prodChart(c1, lg, sub, x, D, b.dataset.r, 220);
      });
      if (D.showPower) UI.area($('[data-c2]', box), { aria: 'Moc w ciągu dzisiejszego dnia', points: D.points, height: 170, max: Math.max(x.kWpTrue * 0.12, ...D.points.map((p) => p.v)) });
    }

    function detailHtml(x, D, pos, total) {
      const S = STATUS[x.status], al = D.al, notes = notesFor(x.id);
      const invWord = x.inverters === 1 ? 'falownik' : x.inverters < 5 ? 'falowniki' : 'falowników';
      return `<article class="dp" aria-labelledby="dp-h">
        <header class="dp-head">
          <div class="dp-bar">
            <button type="button" class="back-btn" data-act="back">${ic('back')}Instalacje</button>
            <span class="dp-pos">${pos ? `Instalacja ${pos} z ${total}` : 'Poza bieżącym filtrem'}</span><span class="sp"></span>
            <button type="button" class="icon-btn" data-act="prev" aria-label="Poprzednia instalacja" title="Poprzednia (↑)" ${pos <= 1 ? 'disabled' : ''}>${ic('up')}</button>
            <button type="button" class="icon-btn" data-act="next" aria-label="Następna instalacja" title="Następna (↓)" ${!pos || pos >= total ? 'disabled' : ''}>${ic('down')}</button>
          </div>
          <h2 id="dp-h" tabindex="-1">${x.name}</h2>
          <div class="dp-meta"><span class="pill">${UI.statusBadge(x.status, false)}${S.label}</span><span>${x.producer}</span><span>${x.kWp ? fmt(x.kWp) + ' kWp' : 'brak mocy kWp'}</span><span>podłączona ${fmtDate(x.connected)}</span>${x.battery ? '<span>z akumulatorem</span>' : ''}</div>
          <div class="dp-actions">
            <button type="button" class="btn btn-ghost btn-s" data-act="wa">${ic('chat')}Wyślij na WhatsApp</button>
            <button type="button" class="btn btn-ghost btn-s" data-act="pdf">${ic('file')}Raport dla klienta</button>
            ${al ? `<a class="btn btn-ghost btn-s" href="#zadania/${al.id}">${ic('bell')}Zadanie: ${STATE[al.state].label.toLowerCase()}${al.assignee ? ', ' + al.assignee : ''}</a>` : ''}
          </div>
        </header>
        <div class="dp-body">
          <div class="callout" style="--c:${S.color}">${UI.statusBadge(x.status, false)}<p><b>${D.call[0]}</b><span>${D.call[1]}</span></p>${x.status === 'nokwp' ? '<button type="button" class="btn btn-primary btn-s" data-act="admin">Wpisz moc w panelu admina</button>' : ''}</div>
          <section class="panel stats stats4" aria-label="Najważniejsze liczby">
            <div class="stat"><div class="stat-l">Moc bieżąca</div><div class="stat-v">${fmt(x.power)}<span>kW</span></div><div class="stat-s">${x.kWp ? fmt(x.kWp, 1) + ' kWp zainstalowane' : 'moc kWp nieznana'}</div></div>
            <div class="stat"><div class="stat-l">Produkcja dzisiaj</div><div class="stat-v">${fmt(x.today)}<span>kWh</span></div><div class="stat-s">do ${x.status === 'nodata' ? x.last : PV.NOW.time}</div></div>
            <div class="stat"><div class="stat-l">Względem oczekiwanej, 7 dni</div><div class="stat-v">${x.pct == null ? '–' : x.pct + '%'}</div><div class="stat-s">${x.kWp ? `${fmt(D.sumAct7, 0)} z ${fmt(D.sumExp7, 0)} kWh` : 'wymaga mocy kWp'}</div></div>
            <div class="stat"><div class="stat-l">Ostatni odczyt</div><div class="stat-v">${x.last}</div><div class="stat-s">uzysk ${fmt(x.cumulative / 1000, 1)} MWh od ${fmtDate(x.connected)}</div></div>
          </section>
          <section class="panel" aria-labelledby="dp-c1h">
            <div class="panel-h"><div><h2 id="dp-c1h">Produkcja na tle oczekiwanej</h2><p data-c1sub></p></div>
              <div class="seg" data-range role="group" aria-label="Zakres wykresu"><button type="button" data-r="d" aria-pressed="true">30 dni</button><button type="button" data-r="m" aria-pressed="false">2026</button></div></div>
            <div class="chart-legend" data-lg1></div><div class="chart" data-c1></div>
          </section>
          <section class="panel" aria-labelledby="dp-c2h">
            <div class="panel-h"><div><h2 id="dp-c2h">Moc dzisiaj</h2><p>Odczyty co 15 minut, w kW</p></div></div>
            ${D.showPower ? '<div class="chart" data-c2></div>' : '<div class="empty"><b>Brak odczytów z dzisiaj</b>Ostatnie dane pochodzą z wczoraj.</div>'}
          </section>
          <section class="panel" aria-labelledby="dp-inv">
            <div class="panel-h"><div><h2 id="dp-inv">Falowniki</h2><p>${x.inverters} ${invWord}</p></div></div>
            <table class="mini-tbl"><thead><tr><th>Falownik</th><th>Stan</th><th class="num">Moc (kW)</th><th class="num">Dzisiaj (kWh)</th></tr></thead>
            <tbody>${D.inv.map((v) => `<tr><td><b>Falownik ${v.n}</b><br><small class="dim">${v.model}</small>${v.share < 1 ? `<br><span class="flag">o ${Math.round((1 - v.share) * 100)}% mniej niż pozostałe</span>` : ''}</td>
              <td>${v.alive ? 'Praca' : x.status === 'nodata' ? 'Brak połączenia' : 'Zatrzymany'}</td><td class="num">${fmt(v.power)}</td><td class="num">${fmt(v.today)}</td></tr>`).join('')}</tbody></table>
          </section>
          <section class="panel" aria-labelledby="dp-alm">
            <div class="panel-h"><div><h2 id="dp-alm">Alarmy z portalu</h2><p>Aktywne i z ostatnich 30 dni</p></div></div>
            <ul class="alarm-list">
              ${x.status === 'fault' ? `<li><span class="st"><span class="dot" style="background:var(--fault)">${ic('bolt')}</span></span><p><b>${(al ? al.reason : 'Zero produkcji').replace('Alarm z portalu: ', '')}</b><span class="sev" style="background:#FCEBE9;color:#8E2118">Poważny</span><br><small>Aktywny od: ${al ? al.since : 'dzisiaj'}</small></p></li>` : ''}
              <li><span class="st"><span class="dot" style="background:var(--nodata)">${ic('clock')}</span></span><p><b>Odłączenie od sieci</b><span class="sev" style="background:var(--line-2);color:var(--ink-2)">Ostrzeżenie</span><br><small>28.11.2026, 13:02 do 13:41, zakończony</small></p></li>
              <li><span class="st"><span class="dot" style="background:var(--nodata)">${ic('clock')}</span></span><p><b>Przekroczenie napięcia sieci</b><span class="sev" style="background:var(--line-2);color:var(--ink-2)">Mniejszy</span><br><small>19.11.2026, 12:15 do 12:30, zakończony</small></p></li>
            </ul>
          </section>
          <section class="panel" aria-labelledby="dp-notes">
            <div class="panel-h"><div><h2 id="dp-notes">Notatki serwisu</h2><p>Widzą je serwis i nadzór</p></div></div>
            <ul class="notes">${notes.length ? notes.map((n) => `<li><p>${esc(n.text)}</p><small>${n.by}, ${n.at}</small></li>`).join('') : '<li class="dim">Brak notatek do tej instalacji.</li>'}</ul>
            <form class="note-add"><label class="sr" for="note-in">Nowa notatka</label><textarea id="note-in" rows="2" placeholder="Dodaj notatkę, np. wyjazd serwisu 14.12"></textarea><div><button type="submit" class="btn btn-ghost btn-s">${ic('plus')}Dodaj notatkę</button></div></form>
          </section>
          <section class="panel" aria-labelledby="dp-map">
            <div class="panel-h"><div><h2 id="dp-map">Położenie</h2><p>${x.place}, położenie przybliżone</p></div>
              <a class="link-btn" href="https://www.google.com/maps/search/?api=1&amp;query=${x.lat.toFixed(5)},${x.lon.toFixed(5)}" target="_blank" rel="noopener">Otwórz w Mapach Google</a></div>
            <div class="dp-map"><iframe src="${window.GMAP.embedUrl(x.lat, x.lon, 12)}" title="Mapa Google: ${esc(x.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
          </section>
        </div>
      </article>`;
    }

    function key(e) {
      if (narrow()) return;
      if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter' && e.target.closest('tr[data-id]')) { e.preventDefault(); pick(+e.target.closest('tr').dataset.id); const h = $('#dp-h'); if (h) h.focus(); }
    }
    function focusSearch() { const s = root && $('[data-f="q"]', root); if (s) s.focus(); }

    return { mount, update, key, focusSearch, setStatusView(view) { st.view = view; Object.assign(st, { producer: '', status: '', q: '', page: 1 }); } };
  })();

  /* =====================================================================
     Do sprawdzenia: zadania Nowe → W toku → Sprawdzone
     ===================================================================== */
  const Zad = (() => {
    const st = { tab: 'open', who: '', type: '', q: '', sel: null, picked: new Set() };
    let root = null, rows = [], timer = null, listY = 0, lastIdx = 0;
    const TABS = [['open', 'Otwarte'], ['new', 'Nowe'], ['progress', 'W toku'], ['done', 'Sprawdzone']];
    const inTab = (a, t) => t === 'open' ? a.state !== 'done' : a.state === t;

    function filtered() {
      const q = st.q.trim().toLowerCase();
      return PV.alerts.filter((a) => inTab(a, st.tab) && (!st.type || a.status === st.type)
        && (!st.who || (st.who === 'me' ? a.assignee === ME : st.who === 'none' ? !a.assignee : a.assignee === st.who))
        && (!q || byId[a.inst].name.toLowerCase().includes(q)))
        .sort((a, b) => STATUS[a.status].rank - STATUS[b.status].rank || SORD[a.state] - SORD[b.state] || a.id - b.id);
    }

    function mount(el, param) {
      el.innerHTML = `<div class="ws ws-z" data-mode="list">
        <section class="ws-list" aria-labelledby="z-h">
          <div class="lh">
            <div class="lh-top"><div><h1 id="z-h">Do sprawdzenia</h1><p class="dim" data-sum></p></div></div>
            <div class="views" role="group" aria-label="Stan zadania" data-tabs></div>
            <div class="fl">
              <label class="search"><span class="sr">Szukaj zadania po instalacji</span>${ic('search')}<input class="input" type="search" placeholder="Szukaj po nazwie instalacji" data-f="q" value="${esc(st.q)}"></label>
              <label class="sr" for="z-type">Rodzaj</label>
              <select id="z-type" class="select" data-f="type"><option value="">Wszystkie rodzaje</option>${W.SEVERITY.map((s) => `<option value="${s}">${STATUS[s].label}</option>`).join('')}</select>
              <label class="sr" for="z-who">Osoba</label>
              <select id="z-who" class="select" data-f="who"><option value="">Wszystkie osoby</option><option value="me">Moje</option><option value="none">Bez osoby</option>${ASSIGNABLE.filter((n) => n !== ME).map((n) => `<option>${n}</option>`).join('')}</select>
            </div>
          </div>
          <div class="dt-wrap"><table class="dt dt-z"><caption class="sr">Zadania do sprawdzenia, najpierw awarie. Strzałki zmieniają wybrane zadanie, X zaznacza.</caption>
            <thead><tr><th scope="col" class="cb"><label class="cbl"><input type="checkbox" data-all aria-label="Zaznacz wszystkie widoczne"></label></th>
            <th scope="col">Status</th><th scope="col">Instalacja i powód</th><th scope="col" class="c1">Osoba</th><th scope="col">Stan</th></tr></thead><tbody></tbody></table></div>
          <ul class="dcards zcards" aria-label="Zadania"></ul>
          <div class="empty" hidden></div>
          <div class="bulk" role="region" aria-label="Działania na zaznaczonych" hidden>
            <b data-bn></b>
            <label class="sr" for="bulk-who">Przypisz zaznaczone do</label>
            <select id="bulk-who" class="select select-s" data-f="bulk-who"><option value="">Przypisz do…</option>${ASSIGNABLE.map((n) => `<option>${n}</option>`).join('')}</select>
            <button type="button" class="btn btn-ghost btn-s" data-act="bulk-wa">${ic('chat')}Wyślij na WhatsApp</button>
            <button type="button" class="btn btn-primary btn-s" data-act="bulk-done">${ic('check')}Oznacz jako sprawdzone</button>
            <button type="button" class="link-btn" data-act="bulk-clear">Odznacz</button>
          </div>
          <div class="lfoot"><span data-total></span><span class="kbd-hint"><kbd>↑</kbd><kbd>↓</kbd> wybór <kbd>X</kbd> zaznacz <kbd>S</kbd> sprawdzone</span></div>
        </section>
        <section class="ws-detail" aria-label="Szczegóły zadania" data-detail></section>
      </div>`;
      root = $('.ws', el);
      const list = $('.ws-list', root), det = $('[data-detail]', root);
      $('[data-f="type"]', root).value = st.type;
      $('[data-f="who"]', root).value = st.who;

      list.addEventListener('click', (e) => {
        const t = e.target;
        if (t.matches('[data-pick]')) { togglePick(+t.dataset.pick, t.checked); return; }
        if (t.matches('[data-all]')) { rows.forEach((a) => (t.checked ? st.picked.add(a.id) : st.picked.delete(a.id))); render(); return; }
        if (t.closest('.cb, .zc-cb')) return;
        const tb = t.closest('[data-t]');
        if (tb) { st.tab = tb.dataset.t; render(); list.scrollTop = 0; return; }
        const a = t.closest('[data-act]');
        if (a) {
          const act = a.dataset.act, ids = [...st.picked];
          if (act === 'bulk-clear') { st.picked.clear(); render(); }
          if (act === 'bulk-done') openDone(ids, (n) => { st.picked.clear(); afterChange(true); toast(`Sprawdzono ${n} ${plural(n, 'zadanie', 'zadania', 'zadań')}`); });
          if (act === 'bulk-wa') {
            const names = ids.map((id) => byId[PV.alerts.find((v) => v.id === id).inst].name);
            const n = names.length;
            openWa({ sub: `${n} ${plural(n, 'zaznaczone zadanie', 'zaznaczone zadania', 'zaznaczonych zadań')}`, tpl: 'lista_zadan', group: 'serwis',
              text: `Do sprawdzenia: ${n} ${plural(n, 'instalacja', 'instalacje', 'instalacji')}. ${names.slice(0, 3).join(', ')}${n > 3 ? ` i ${n - 3} ${plural(n - 3, 'inna', 'inne', 'innych')}` : ''}. Lista: ${LINK}`,
              onSend: (g) => { ids.forEach((id) => logA(PV.alerts.find((v) => v.id === id), 'wa', `Wysłano na WhatsApp do grupy ${g.name}`)); renderDetail(); } });
          }
          return;
        }
        const row = t.closest('[data-id]');
        if (row) pick(+row.dataset.id, 'click');
      });
      list.addEventListener('input', (e) => { if (e.target.dataset.f === 'q') { st.q = e.target.value; render(); } });
      list.addEventListener('change', (e) => {
        const f = e.target.dataset.f;
        if (f === 'type' || f === 'who') { st[f] = e.target.value; render(); }
        if (f === 'bulk-who' && e.target.value) {
          const name = e.target.value, n = st.picked.size;
          st.picked.forEach((id) => assign(PV.alerts.find((v) => v.id === id), name));
          e.target.value = '';
          afterChange();
          toast(`Przypisano ${n} ${plural(n, 'zadanie', 'zadania', 'zadań')} do: ${name}`);
        }
      });

      det.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const a = PV.alerts.find((v) => v.id === st.sel), act = b.dataset.act;
        if (!a) return;
        if (act === 'back') location.hash = '#zadania';
        if (act === 'prev') move(-1, false);
        if (act === 'next') move(1, false);
        if (act === 'admin') adminToast();
        if (act === 'take') { assign(a, ME); setState(a, 'progress'); afterChange(); toast('Zadanie jest Twoje, stan: W toku'); }
        if (act === 'reset') { setState(a, 'new'); afterChange(); }
        if (act === 'reopen') { setState(a, 'progress'); afterChange(); toast('Zadanie otwarte ponownie'); }
        if (act === 'done') openDone([a.id], () => { afterChange(true); toast('Zadanie sprawdzone'); });
        if (act === 'wa') {
          const m = waFor(byId[a.inst], a);
          openWa({ sub: `Zadanie: ${byId[a.inst].name}`, text: m.text, tpl: m.tpl, group: m.group, onSend: (g) => { logA(a, 'wa', `Wysłano na WhatsApp do grupy ${g.name}`); renderDetail(); } });
        }
      });
      det.addEventListener('change', (e) => {
        if (e.target.dataset.f !== 'assignee') return;
        const a = PV.alerts.find((v) => v.id === st.sel);
        assign(a, e.target.value); afterChange();
        toast(e.target.value ? `Przypisano do: ${e.target.value}` : 'Zadanie bez osoby odpowiedzialnej');
      });
      det.addEventListener('submit', (e) => {
        e.preventDefault();
        const a = PV.alerts.find((v) => v.id === st.sel), ta = $('textarea', e.target), v = ta.value.trim();
        if (!v) { ta.focus(); return; }
        logA(a, 'note', v); renderDetail(); toast('Notatka dodana do historii');
      });

      rows = filtered();
      if (!st.sel || !PV.alerts.some((a) => a.id === st.sel)) st.sel = rows.length ? rows[0].id : null;
      update(param);
    }

    function afterChange(advance) {
      const wasIdx = lastIdx;
      render();
      if (advance && !narrow() && !rows.some((r) => r.id === st.sel) && rows.length) {
        st.sel = rows[Math.min(wasIdx, rows.length - 1)].id;
        quietHash('#zadania/' + st.sel);
        markSel();
      }
      renderDetail();
      counts();
    }

    function update(param) {
      if (!root || !root.isConnected) return;
      const id = +param;
      if (id && PV.alerts.some((a) => a.id === id)) st.sel = id;
      const detail = !!(id && narrow());
      root.dataset.mode = detail ? 'detail' : 'list';
      render();
      if (!narrow() || detail) renderDetail();
      if (narrow()) window.scrollTo(0, detail ? 0 : listY);
    }

    function render() {
      if (!root || !root.isConnected) return;
      rows = filtered();
      const all = PV.alerts, nNew = all.filter((a) => a.state === 'new').length, nProg = all.filter((a) => a.state === 'progress').length;
      $('[data-sum]', root).textContent = `${nNew + nProg} otwartych: ${nNew} nowych, ${nProg} w toku. Najpierw awarie, potem spadki produkcji.`;
      $('[data-tabs]', root).innerHTML = TABS.map(([k, l]) => `<button type="button" data-t="${k}" aria-pressed="${st.tab === k}">${l}<span class="cnt">${all.filter((a) => inTab(a, k)).length}</span></button>`).join('');

      $('.dt tbody', root).innerHTML = rows.map((a) => {
        const x = byId[a.inst];
        return `<tr data-id="${a.id}" tabindex="-1">
          <td class="cb"><label class="cbl"><input type="checkbox" data-pick="${a.id}" ${st.picked.has(a.id) ? 'checked' : ''} aria-label="Zaznacz: ${esc(x.name)}"></label></td>
          <td>${UI.statusBadge(a.status)}</td>
          <td class="nm"><b>${x.name}</b><small>${a.reason}</small><small class="m2">Od: ${a.since} · ${x.producer}</small></td>
          <td class="c1">${a.assignee ? who(a.assignee) : '<span class="dim">nikt</span>'}</td>
          <td>${statePill(a.state)}</td></tr>`;
      }).join('');
      $('.zcards', root).innerHTML = rows.map((a) => {
        const x = byId[a.inst];
        return `<li class="zc" style="--c:${STATUS[a.status].hex}">
          <label class="zc-cb"><input type="checkbox" data-pick="${a.id}" ${st.picked.has(a.id) ? 'checked' : ''} aria-label="Zaznacz: ${esc(x.name)}"></label>
          <button type="button" class="dcard" data-id="${a.id}">
            <span class="dc-n">${x.name}</span><span class="dc-p">${statePill(a.state)}</span>
            <span class="dc-s dc-full">${a.reason}</span>
            <span class="dc-b">${UI.statusBadge(a.status)}<span class="dc-who">${a.assignee ? who(a.assignee) : '<span class="dim">nikt</span>'}</span></span>
          </button></li>`;
      }).join('');
      const empty = $('.empty', root);
      empty.hidden = rows.length > 0;
      empty.innerHTML = st.tab === 'open' && !st.q && !st.type && !st.who ? '<b>Wszystko sprawdzone</b>Nowe zadania pojawią się po kolejnym przebiegu kolektora.' : '<b>Brak zadań dla tych filtrów</b>Zmień zakładkę, rodzaj albo osobę.';
      $('[data-total]', root).textContent = `${rows.length} ${plural(rows.length, 'zadanie', 'zadania', 'zadań')}`;
      bulk();
      markSel();
    }

    function bulk() {
      const n = st.picked.size;
      $('.bulk', root).hidden = !n;
      $('.lfoot', root).hidden = !!n;
      $('[data-bn]', root).textContent = `Zaznaczone: ${n}`;
      const all = $('[data-all]', root), vis = rows.filter((a) => st.picked.has(a.id)).length;
      all.checked = vis > 0 && vis === rows.length;
      all.indeterminate = vis > 0 && vis < rows.length;
    }
    function togglePick(id, on) {
      if (on) st.picked.add(id); else st.picked.delete(id);
      $$(`[data-pick="${id}"]`, root).forEach((c) => (c.checked = on));
      bulk();
    }

    function markSel() {
      const trs = $$('.dt tbody tr', root);
      let any = false;
      trs.forEach((tr, i) => { const on = +tr.dataset.id === st.sel; if (on) { tr.setAttribute('aria-current', 'true'); any = true; lastIdx = i; } else tr.removeAttribute('aria-current'); tr.tabIndex = on ? 0 : -1; });
      if (!any && trs[0]) trs[0].tabIndex = 0;
      $$('.zcards .dcard', root).forEach((c) => c.toggleAttribute('data-on', +c.dataset.id === st.sel));
    }

    function pick(id, how) {
      if (narrow()) { listY = window.scrollY; location.hash = '#zadania/' + id; return; }
      st.sel = id;
      markSel();
      quietHash('#zadania/' + id);
      clearTimeout(timer);
      if (how === 'key') timer = setTimeout(renderDetail, 110); else renderDetail();
    }

    function move(d, focusRow = true) {
      if (!rows.length) return;
      let i = rows.findIndex((r) => r.id === st.sel);
      if (i < 0) i = Math.max(0, Math.min(rows.length - 1, d > 0 ? lastIdx : lastIdx - 1));
      else i = Math.max(0, Math.min(rows.length - 1, i + d));
      const id = rows[i].id;
      if (narrow()) { location.replace('#zadania/' + id); return; }
      st.sel = id;
      markSel();
      const tr = $(`.dt tbody tr[data-id="${id}"]`, root);
      if (tr) { if (focusRow) tr.focus({ preventScroll: true }); tr.scrollIntoView({ block: 'nearest' }); }
      pick(id, 'key');
    }

    function renderDetail() {
      if (!root || !root.isConnected) return;
      const box = $('[data-detail]', root), a = PV.alerts.find((v) => v.id === st.sel);
      if (!a) { box.innerHTML = '<div class="empty"><b>Wybierz zadanie</b>Kliknij wiersz na liście albo użyj strzałek.</div>'; return; }
      const x = byId[a.inst], D = instData(x), i = rows.findIndex((r) => r.id === a.id);
      box.innerHTML = detailHtml(a, x, i + 1, rows.length);
      box.scrollTop = 0;
      prodChart($('[data-c1]', box), $('[data-lg1]', box), null, x, D, 'd', 170);
    }

    function detailHtml(a, x, pos, total) {
      const S = STATUS[a.status], order = ['new', 'progress', 'done'], ci = order.indexOf(a.state);
      const btns = a.state === 'new'
        ? `<button type="button" class="btn btn-ghost btn-s" data-act="take">${ic('wrench')}Biorę to</button><button type="button" class="btn btn-primary btn-s" data-act="done">${ic('check')}Oznacz jako sprawdzone</button>`
        : a.state === 'progress'
          ? `<button type="button" class="btn btn-primary btn-s" data-act="done">${ic('check')}Oznacz jako sprawdzone</button><button type="button" class="btn btn-ghost btn-s" data-act="reset">Cofnij do nowych</button>`
          : `<button type="button" class="btn btn-ghost btn-s" data-act="reopen">Otwórz ponownie</button>`;
      return `<article class="dp" aria-labelledby="dp-h">
        <header class="dp-head">
          <div class="dp-bar">
            <button type="button" class="back-btn" data-act="back">${ic('back')}Do sprawdzenia</button>
            <span class="dp-pos">${pos ? `Zadanie ${pos} z ${total}` : 'Poza bieżącym filtrem'}</span><span class="sp"></span>
            <button type="button" class="icon-btn" data-act="prev" aria-label="Poprzednie zadanie" title="Poprzednie (↑)" ${pos === 1 ? 'disabled' : ''}>${ic('up')}</button>
            <button type="button" class="icon-btn" data-act="next" aria-label="Następne zadanie" title="Następne (↓)" ${pos && pos >= total ? 'disabled' : ''}>${ic('down')}</button>
          </div>
          <h2 id="dp-h" tabindex="-1">${x.name}</h2>
          <div class="dp-meta"><span class="pill">${UI.statusBadge(a.status, false)}${S.label}</span><span>${x.producer}</span><span>${x.kWp ? fmt(x.kWp, 1) + ' kWp' : 'brak mocy kWp'}</span><span>od ${a.since}</span></div>
          <div class="dp-actions">
            <a class="btn btn-ghost btn-s" href="#instalacje/${x.id}">${ic('list')}Otwórz instalację</a>
            <button type="button" class="btn btn-ghost btn-s" data-act="wa">${ic('chat')}Wyślij na WhatsApp</button>
            ${a.status === 'nokwp' ? `<button type="button" class="btn btn-ghost btn-s" data-act="admin">${ic('settings')}Wpisz moc w panelu admina</button>` : ''}
          </div>
        </header>
        <div class="dp-body">
          <div class="callout" style="--c:${S.color}">${UI.statusBadge(a.status, false)}<p><b>Powód</b><span>${a.reason}</span></p></div>
          <section class="panel" aria-labelledby="z-flow-h">
            <div class="panel-h"><div><h2 id="z-flow-h">Stan zadania</h2><p>${a.state === 'done' && a.checked ? `Sprawdził(a) ${a.checked.by}, ${a.checked.at}` : a.assignee ? `Odpowiada: ${a.assignee}` : 'Nikt jeszcze nie wziął tego zadania'}</p></div></div>
            <ol class="steps" aria-label="Etapy zadania">${order.map((s, i) => `<li class="${i < ci ? 'past' : i === ci ? 'cur' : ''}" ${i === ci ? 'aria-current="step"' : ''}><span class="n" aria-hidden="true">${i < ci ? ic('check') : i + 1}</span>${STATE[s].label}${i < ci ? '<span class="sr"> (zakończony)</span>' : ''}</li>`).join('')}</ol>
            <div class="z-ctl">
              <label class="field-inline"><span>Osoba odpowiedzialna</span><select class="select select-s" data-f="assignee"><option value="">nikt</option>${ASSIGNABLE.map((n) => `<option ${n === a.assignee ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
              <div class="z-btns">${btns}</div>
            </div>
          </section>
          <section class="panel" aria-labelledby="z-ch-h">
            <div class="panel-h"><div><h2 id="z-ch-h">Produkcja z 30 dni</h2><p>${x.pct == null ? 'Bez mocy kWp nie liczymy oczekiwanej produkcji.' : `Ostatnie 7 dni: ${x.pct}% oczekiwanej. Ostatni odczyt: ${x.last}.`}</p></div></div>
            <div class="chart-legend" data-lg1></div><div class="chart" data-c1></div>
          </section>
          <section class="panel" aria-labelledby="z-hist-h">
            <div class="panel-h"><div><h2 id="z-hist-h">Historia i notatki</h2><p>Od najnowszych</p></div></div>
            <form class="note-add"><label class="sr" for="z-note">Notatka do zadania</label><textarea id="z-note" rows="2" placeholder="Co ustalono, np. klient potwierdził wyłączenie na czas remontu"></textarea><div><button type="submit" class="btn btn-ghost btn-s">${ic('plus')}Dodaj notatkę</button></div></form>
            <ol class="tl">${timeline(a).map((h) => `<li class="k-${h.kind}"><span class="tl-dot" aria-hidden="true"></span><p>${esc(h.text)}</p><small>${h.who}, ${h.at}</small></li>`).join('')}</ol>
          </section>
        </div>
      </article>`;
    }

    function key(e) {
      if (narrow()) return;
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowDown' || k === 'j') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp' || k === 'k') { e.preventDefault(); move(-1); }
      else if (k === 'x' && st.sel) { e.preventDefault(); togglePick(st.sel, !st.picked.has(st.sel)); }
      else if (k === 's') {
        e.preventDefault();
        const ids = st.picked.size ? [...st.picked] : st.sel ? [st.sel] : [];
        if (ids.length) openDone(ids, (n) => { st.picked.clear(); afterChange(true); toast(`Sprawdzono ${n} ${plural(n, 'zadanie', 'zadania', 'zadań')}`); });
      } else if (e.key === 'Enter' && e.target.closest('tr[data-id]')) { e.preventDefault(); pick(+e.target.closest('tr').dataset.id); const h = $('#dp-h'); if (h) h.focus(); }
    }
    function focusSearch() { const s = root && $('[data-f="q"]', root); if (s) s.focus(); }

    return { mount, update, key, focusSearch };
  })();

  /* =====================================================================
     Raporty i WhatsApp: wspólne widoki W
     ===================================================================== */
  const Rap = {
    mount(el) {
      el.innerHTML = `<div class="pg"><div class="page-head"><div><h1>Raporty</h1><p>Raporty dla nadzoru, właściciela i klientów. Raport można pobrać od razu albo ustawić wysyłkę co tydzień lub co miesiąc.</p></div></div>
        <section class="panel pv-w" data-w aria-label="Generowanie raportu"></section></div>`;
      W.reports($('[data-w]', el));
    },
  };
  const Wa = {
    mount(el) {
      el.innerHTML = `<div class="pg"><div class="page-head"><div><h1>Powiadomienia WhatsApp</h1><p>Kto dostaje jakie wiadomości, zatwierdzone szablony i dziennik wysłanych. Wiadomości wysłane z list też trafiają do dziennika.</p></div></div>
        <section class="panel pv-w" data-w aria-label="Ustawienia powiadomień"></section></div>`;
      W.whatsapp($('[data-w]', el));
    },
  };

  /* =====================================================================
     System: kolektor, portale, dziennik przebiegów, użytkownicy (dział IT)
     ===================================================================== */
  const Sys = (() => {
    const API = { Huawei: 'Northbound API', Deye: 'Deye Cloud API', Solplanet: 'Solplanet Open API' };
    const ACC = {
      Huawei: () => [['Konto', 'tylko do odczytu, używa go wyłącznie kolektor'], ['Sesja', 'jedna na konto, aktywna od 05:02'], ['Dane dostępowe', 'zaszyfrowane w bazie, zmienione 02.10.2026']],
      Deye: () => [['Konto', 'tylko do odczytu'], ['Token', SYS.deyeTok, SYS.deyeWarn], ['Serwer', 'europejski']],
      Solplanet: () => [['Konto', 'firmowe, tylko do odczytu'], ['Podpis zapytań', 'HMAC-SHA256, klucz aplikacji ustawiony 14.09.2026'], ['Token konta', 'ważny do 03.03.2027']],
    };
    const NOTE = {
      Huawei: 'Nie loguj się tym kontem w innym miejscu. Drugie logowanie zrywa sesję kolektora. Do pracy lokalnej służy osobne konto testowe.',
      Deye: 'Token trzeba odnawiać ręcznie. Dział IT dostanie przypomnienie na WhatsApp 3 dni przed wygaśnięciem.',
    };
    const JOBS = [
      ['Dane bieżące', 'co 15 minut', '11.12, 11:15, udany', '11:30'],
      ['Podsumowanie dnia', 'codziennie o 23:30', '10.12, 23:30, udany', '11.12, 23:30'],
      ['Usuwanie odczytów starszych niż 90 dni', 'codziennie o 3:00', '11.12, 3:00, usunięto 48 612', '12.12, 3:00'],
      ['Historia nowej instalacji', 'po dodaniu instalacji', '09.12, 14:05, udany', 'po dodaniu'],
      ['E-mail z alertami', 'codziennie o 7:00', '11.12, 7:00, wysłany', '12.12, 7:00'],
    ];
    const ROLES = [
      ['Administrator', 'Wszystko, także panel admina: progi, moc kWp, konta portali, użytkownicy.'],
      ['Serwis', 'Lista instalacji, zadania, notatki, raporty i WhatsApp.'],
      ['Podgląd', 'Tylko odczyt list, szczegółów i raportów.'],
    ];
    const newest = PV.installations.filter((x) => x.producer === 'Huawei').sort((a, b) => (a.connected < b.connected ? 1 : -1))[0];
    const LOG = (() => {
      const out = [];
      PV.sources.forEach((s) => s.runs.forEach((r) => {
        const [h, m] = r.time.split(':').map(Number);
        out.push({ key: 20000 + h * 60 + m, when: r.time, src: s.key, kind: 'Dane bieżące', n: r.ok ? s.plants : Math.round(s.plants * 0.35), sec: r.sec, ok: r.ok, note: r.err || '' });
      }));
      out.push({ key: 20000 + 180, when: '3:00', src: 'Baza', kind: 'Usuwanie starych odczytów', n: null, sec: 41, ok: true, note: 'Usunięto 48 612 odczytów starszych niż 90 dni' });
      PV.sources.forEach((s, i) => out.push({ key: 10000 + 23 * 60 + 30 - i, when: 'wczoraj 23:30', src: s.key, kind: 'Podsumowanie dnia', n: s.plants, sec: [372, 58, 24][i], ok: true, note: '' }));
      out.push({ key: 14 * 60 + 5, when: '09.12, 14:05', src: 'Huawei', kind: 'Historia nowej instalacji', n: 1, sec: 1840, ok: true, note: `${newest.name}, dane od ${fmtDate(newest.connected)}` });
      return out.sort((a, b) => b.key - a.key);
    })();
    const lg = { err: false, src: '', n: 20 };

    function runsChart(el, s) {
      const max = s.key === 'Huawei' ? 600 : 100, Wd = 320, H = 72, M = { l: 34, r: 2, t: 6, b: 16 };
      const iw = Wd - M.l - M.r, ih = H - M.t - M.b, band = iw / s.runs.length, bw = band * 0.56;
      const y = (v) => M.t + ih - Math.min(v, max) / max * ih;
      const fails = s.runs.filter((r) => !r.ok).length;
      let g = `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${s.name}: czas trwania ostatnich ${s.runs.length} przebiegów, nieudane: ${fails}">`;
      g += `<line class="gl" x1="${M.l}" x2="${Wd - M.r}" y1="${y(max)}" y2="${y(max)}"/><line class="gl0" x1="${M.l}" x2="${Wd - M.r}" y1="${y(0)}" y2="${y(0)}"/>`;
      g += `<text x="${M.l - 5}" y="${y(max) + 3.5}" text-anchor="end">${max} s</text><text x="${M.l - 5}" y="${y(0) + 3.5}" text-anchor="end">0</text>`;
      s.runs.forEach((r, i) => {
        const x = M.l + band * i + (band - bw) / 2, h = Math.max(2, y(0) - y(r.sec));
        g += `<rect class="${r.ok ? 'ok' : 'bad'}" x="${x.toFixed(1)}" y="${(y(0) - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5"/>`;
      });
      g += `<text x="${M.l}" y="${H - 3}">${s.runs[0].time}</text><text x="${Wd - M.r}" y="${H - 3}" text-anchor="end">${s.runs[s.runs.length - 1].time}</text>`;
      g += `<rect class="hit" x="${M.l}" y="0" width="${iw}" height="${H}" fill="transparent"/></svg>`;
      el.innerHTML = g + '<div class="tip"></div>';
      const svg = $('svg', el), tip = $('.tip', el), bars = $$('rect.ok, rect.bad', el);
      svg.addEventListener('mousemove', (e) => {
        const rc = svg.getBoundingClientRect(), px = (e.clientX - rc.left) * (Wd / rc.width);
        const i = Math.max(0, Math.min(s.runs.length - 1, Math.floor((px - M.l) / band))), r = s.runs[i];
        bars.forEach((b, j) => b.classList.toggle('on', j === i));
        tip.innerHTML = `<b>Przebieg ${r.time}</b><div><span>Wynik</span><span>${r.ok ? 'udany' : 'nieudany'}</span></div><div><span>Czas trwania</span><span>${dur(r.sec)}</span></div>${r.err ? `<p class="tip-err">${r.err}</p>` : ''}`;
        tip.classList.add('on');
        const cx = (M.l + band * i + band / 2) / Wd * rc.width;
        tip.style.left = Math.max(0, Math.min(cx - tip.offsetWidth / 2, el.clientWidth - tip.offsetWidth)) + 'px';
        tip.style.top = (-tip.offsetHeight - 8) + 'px';
      });
      svg.addEventListener('mouseleave', () => { tip.classList.remove('on'); bars.forEach((b) => b.classList.remove('on')); });
    }

    function srcCard(s, i) {
      const fails = s.runs.filter((r) => !r.ok), lastFail = fails[fails.length - 1];
      const okAll = !fails.length;
      return `<article class="panel src" aria-labelledby="src-${i}">
        <header class="src-h"><div><h3 id="src-${i}">${s.name}</h3><p>${s.plants} instalacji, ${API[s.key]}</p></div>
          <span class="st"><span class="dot" style="background:${okAll ? 'var(--ok)' : 'var(--check)'}">${ic(okAll ? 'check' : 'warn')}</span>${okAll ? 'Działa' : `${fails.length} ${plural(fails.length, 'błąd', 'błędy', 'błędów')} w 6 godz.`}</span></header>
        <div class="src-sec">
          <div class="src-lbl"><span>Ostatnie 24 przebiegi, czas trwania</span><span class="lg"><span><i class="sw-ok"></i>udany</span><span><i class="sw-bad"></i>nieudany</span></span></div>
          <div class="runs" data-runs="${i}"></div>
          <p class="src-last">Ostatni przebieg ${s.last.time}: ${s.last.ok ? 'udany' : 'nieudany'}, ${dur(s.last.sec)}. Następny o 11:30.</p>
          ${lastFail ? `<p class="src-err">${ic('warn')}<span><b>${lastFail.time}</b> ${lastFail.err}. Kolektor ponowił zapytanie, następny przebieg się udał.</span></p>` : ''}
        </div>
        <div class="src-sec">
          <div class="src-lbl"><span>Limit zapytań, ostatnia godzina</span><b>${s.used}%</b></div>
          <div class="meter" role="img" aria-label="Wykorzystanie limitu: ${s.used}%"><span style="width:${s.used}%;background:${s.used >= 80 ? 'var(--check)' : 'var(--blue)'}"></span></div>
          <p class="src-last">Limit: ${s.limit}</p>
        </div>
        <dl class="src-dl">${ACC[s.key]().map(([k, v, warn]) => `<div${warn ? ' class="warn"' : ''}><dt>${k}</dt><dd>${warn ? ic('warn') : ''}<span>${v}</span></dd></div>`).join('')}</dl>
        ${NOTE[s.key] ? `<p class="src-note">${NOTE[s.key]}</p>` : ''}
        <div class="src-act"><button type="button" class="btn btn-ghost btn-s" data-run="${s.key}">${ic('play')}Uruchom przebieg teraz</button>${s.key === 'Deye' && SYS.deyeWarn ? `<button type="button" class="btn btn-primary btn-s" data-renew>${ic('key')}Odnów token</button>` : ''}</div>
      </article>`;
    }

    function mount(el) {
      const runsAll = PV.sources.flatMap((s) => s.runs), okRuns = runsAll.filter((r) => r.ok).length;
      el.innerHTML = `<div class="pg sys">
        <div class="page-head"><div><h1>System</h1><p>Kolektor, portale producentów, dziennik przebiegów i użytkownicy. Ustawienia zmienia się w panelu admina.</p></div>
          <button type="button" class="btn btn-ghost" data-act="admin">${ic('settings')}Panel admina${ic('external')}</button></div>
        <section class="panel stats stats4" aria-label="Stan systemu">
          <div class="stat"><div class="stat-l">Kolektor</div><div class="stat-v sv-ok"><span class="pulse" aria-hidden="true"></span>Działa</div><div class="stat-s">Ostatni przebieg 11:15, następny 11:30</div></div>
          <div class="stat"><div class="stat-l">Udane przebiegi, 6 godz.</div><div class="stat-v">${okRuns}<span>z ${runsAll.length}</span></div><div class="stat-s">Nieudane są ponawiane automatycznie</div></div>
          <div class="stat"><div class="stat-l">Instalacje bez odczytu &gt; 2 h</div><div class="stat-v">${PV.statusCounts.nodata}</div><div class="stat-s"><a class="link-btn" href="#instalacje" data-view="nodata">Pokaż listę</a></div></div>
          <div class="stat"><div class="stat-l">Odczyty co 15 minut</div><div class="stat-v">4,2<span>mln wierszy</span></div><div class="stat-s">Przechowywane 90 dni, podsumowania dzienne bez limitu</div></div>
        </section>
        <h2 class="h2">Portale producentów</h2>
        <div class="src-grid">${PV.sources.map(srcCard).join('')}</div>
        <div class="sys-2">
          <section class="panel" aria-labelledby="jobs-h">
            <div class="panel-h"><div><h2 id="jobs-h">Zadania kolektora</h2><p>Harmonogram uruchamiany przez run_collector</p></div></div>
            <div class="tblx"><table class="mini-tbl"><thead><tr><th>Zadanie</th><th>Kiedy</th><th class="hide-m">Ostatnio</th><th>Następnie</th></tr></thead>
            <tbody>${JOBS.map((j) => `<tr><td><b>${j[0]}</b></td><td>${j[1]}</td><td class="hide-m">${j[2]}</td><td>${j[3]}</td></tr>`).join('')}</tbody></table></div>
          </section>
          <section class="panel" aria-labelledby="thr-h">
            <div class="panel-h"><div><h2 id="thr-h">Progi oceny produkcji</h2><p>Tylko do odczytu. Zmienia je administrator w panelu admina.</p></div></div>
            <dl class="kv">
              <div><dt>Do sprawdzenia</dt><dd>poniżej 70% oczekiwanej przez 3 dni</dd></div>
              <div><dt>Porównanie</dt><dd>średnia z ostatnich 7 dni</dd></div>
              <div><dt>Brak danych</dt><dd>brak odczytu ponad 2 godziny w dzień</dd></div>
              <div><dt>Awaria</dt><dd>alarm z portalu albo zero produkcji w dzień</dd></div>
              <div><dt>Oczekiwana produkcja</dt><dd>PVGIS, miesięcznie, dzielona na dni</dd></div>
            </dl>
            <div class="panel-f"><button type="button" class="btn btn-ghost btn-s" data-act="admin">${ic('settings')}Zmień w panelu admina${ic('external')}</button></div>
          </section>
        </div>
        <section class="panel sys-log" aria-labelledby="log-h">
          <div class="panel-h"><div><h2 id="log-h">Dziennik przebiegów</h2><p>Każdy przebieg kolektora (SyncRun) z wynikiem i czasem trwania</p></div>
            <div class="log-f">
              <div class="seg" role="group" aria-label="Wynik"><button type="button" data-e="0" aria-pressed="true">Wszystkie</button><button type="button" data-e="1" aria-pressed="false">Tylko nieudane</button></div>
              <label class="sr" for="log-src">Źródło</label>
              <select class="select select-s" id="log-src" data-f="logsrc"><option value="">Wszystkie źródła</option>${PV.sources.map((s) => `<option value="${s.key}">${s.key}</option>`).join('')}<option value="Baza">Baza</option></select>
            </div></div>
          <div class="tblx"><table class="mini-tbl log"><thead><tr><th>Kiedy</th><th>Źródło</th><th class="hide-m">Zadanie</th><th class="num hide-m">Instalacje</th><th class="num">Czas trwania</th><th>Wynik</th><th>Uwagi</th></tr></thead><tbody data-log></tbody></table></div>
          <div class="panel-f"><span class="dim" data-logn></span><button type="button" class="link-btn" data-more>Pokaż kolejne 20</button></div>
        </section>
        <section class="panel sys-users-p" aria-labelledby="usr-h">
          <div class="panel-h"><div><h2 id="usr-h">Użytkownicy i role</h2><p>Role to grupy w panelu admina Django</p></div>
            <button type="button" class="btn btn-ghost btn-s" data-act="admin">${ic('users')}Dodaj w panelu admina</button></div>
          <div class="sys-users">
            <div class="tblx"><table class="mini-tbl"><thead><tr><th>Użytkownik</th><th>Rola</th><th>Ostatnio aktywny</th></tr></thead>
            <tbody>${PV.users.map((u) => `<tr><td>${who(u.name)}</td><td><span class="tag tag-${u.role.toLowerCase()}">${u.role}</span></td><td>${u.last}</td></tr>`).join('')}</tbody></table></div>
            <ul class="roles">${ROLES.map(([r, d]) => `<li><span class="tag tag-${r.toLowerCase()}">${r}</span><span>${d}</span></li>`).join('')}</ul>
          </div>
        </section>
      </div>`;
      const root = $('.sys', el);
      PV.sources.forEach((s, i) => runsChart($(`[data-runs="${i}"]`, root), s));
      renderLog(root);
      root.addEventListener('click', (e) => {
        const t = e.target;
        if (t.closest('[data-act="admin"]')) { adminToast(); return; }
        const v = t.closest('[data-view]');
        if (v) { Inst.setStatusView(v.dataset.view); return; }
        const run = t.closest('[data-run]');
        if (run) { toast(run.dataset.run === 'Huawei' ? 'Przebieg Huawei w kolejce. Przez limit zapytań ruszy po bieżącym, ok. 11:30.' : `Przebieg ${run.dataset.run} uruchomiony. Wynik pojawi się w dzienniku.`); return; }
        if (t.closest('[data-renew]')) {
          SYS.deyeTok = 'ważny do 11.01.2027, 11:20'; SYS.deyeWarn = false;
          const card = t.closest('.src'), i = PV.sources.findIndex((s) => s.key === 'Deye');
          card.outerHTML = srcCard(PV.sources[i], i);
          runsChart($(`[data-runs="${i}"]`, root), PV.sources[i]);
          counts(); toast('Token Deye odnowiony, ważny do 11.01.2027'); return;
        }
        const eb = t.closest('[data-e]');
        if (eb) { lg.err = eb.dataset.e === '1'; lg.n = 20; $$('[data-e]', root).forEach((b) => b.setAttribute('aria-pressed', String(b === eb))); renderLog(root); return; }
        if (t.closest('[data-more]')) { lg.n += 20; renderLog(root); }
      });
      root.addEventListener('change', (e) => { if (e.target.dataset.f === 'logsrc') { lg.src = e.target.value; lg.n = 20; renderLog(root); } });
    }

    function renderLog(root) {
      const rows = LOG.filter((r) => (!lg.err || !r.ok) && (!lg.src || r.src === lg.src));
      $('[data-log]', root).innerHTML = rows.slice(0, lg.n).map((r) => `<tr>
        <td>${r.when}</td><td>${r.src}</td><td class="hide-m">${r.kind}</td><td class="num hide-m">${r.n == null ? '–' : r.n}</td><td class="num">${dur(r.sec)}</td>
        <td>${r.ok ? `<span class="res res-ok">${ic('check')}Udany</span>` : `<span class="res res-bad">${ic('x')}Nieudany</span>`}</td>
        <td class="${r.ok ? 'dim' : 'err-t'}">${r.note || '–'}</td></tr>`).join('') || '<tr><td colspan="7" class="dim">Brak przebiegów dla tych filtrów.</td></tr>';
      $('[data-logn]', root).textContent = `Pokazano ${Math.min(lg.n, rows.length)} z ${rows.length}`;
      $('[data-more]', root).hidden = rows.length <= lg.n;
    }

    return { mount };
  })();

  /* ---------- Trasy ---------- */
  const screens = { instalacje: Inst, zadania: Zad, raporty: Rap, whatsapp: Wa, system: Sys };
  let cur = null;
  const view = () => $('#view');
  function parse() {
    const [name, param] = location.hash.replace(/^#\/?/, '').split('/');
    return { key: screens[name] ? name : 'instalacje', param };
  }
  function route() {
    const { key, param } = parse();
    $$('[data-route]').forEach((a) => { if (a.dataset.route === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (cur !== key) {
      cur = key;
      screens[key].mount(view(), param);
      if (!param || !narrow()) window.scrollTo(0, 0);
    } else if (screens[key].update) screens[key].update(param);
  }

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ($('dialog[open]')) return;
    const t = e.target;
    if (t.closest('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]')) return;
    if (e.key === '?') { e.preventDefault(); $('#dlg-keys').showModal(); return; }
    const S = screens[cur];
    if (e.key === '/' && S.focusSearch) { e.preventDefault(); S.focusSearch(); return; }
    if (t.closest('.ws-detail, .sb, .tabbar, .mtop')) return;
    if (S.key) S.key(e);
  });

  shell();
  dialogs();
  counts();
  if (!location.hash) quietHash('#instalacje');
  window.addEventListener('hashchange', route);
  let wasNarrow = narrow();
  matchMedia('(max-width: 960px)').addEventListener('change', () => {
    const n = narrow(); if (n === wasNarrow) return; wasNarrow = n;
    const S = screens[cur]; if (S && S.update) S.update(parse().param);
  });
  route();
})();
