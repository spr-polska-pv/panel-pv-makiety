/* Fikcyjne dane do makiet. Nazwy, liczby i alarmy są wymyślone. */
(function () {
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r = rng(20261211);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const between = (a, b) => a + (b - a) * r();
  const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

  const NOW = { date: '2026-12-11', time: '11:15', label: '11.12.2026, 11:15' };

  const places = ['Chojnice', 'Kościerzyna', 'Bytów', 'Człuchów', 'Tuchola', 'Sępólno', 'Kartuzy', 'Lipnica',
    'Studzienice', 'Konarzyny', 'Debrzno', 'Przechlewo', 'Rytel', 'Charzykowy', 'Karsin', 'Dziemiany',
    'Stężyca', 'Sierakowice', 'Miastko', 'Lipusz', 'Kęsowo', 'Gostycyn', 'Cekcyn', 'Śliwice'];
  // [typ, waga, min kWp, max kWp]
  const types = [
    ['Dom', 50, 4, 15], ['Gospodarstwo', 13, 10, 50], ['Hala produkcyjna', 6, 50, 500], ['Magazyn', 5, 30, 200],
    ['Szkoła', 4, 20, 80], ['Ferma', 5, 30, 150], ['Tartak', 3, 50, 300], ['Urząd Gminy', 3, 10, 50],
    ['Oczyszczalnia', 2, 30, 100], ['Market', 4, 40, 150], ['Warsztat', 5, 10, 40]];
  const typeBag = types.flatMap((t) => Array(t[1]).fill(t));

  const statusCounts = { ok: 431, check: 38, fault: 9, nodata: 27, nokwp: 7 };
  const statusBag = Object.entries(statusCounts).flatMap(([k, n]) => Array(n).fill(k));
  for (let i = statusBag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [statusBag[i], statusBag[j]] = [statusBag[j], statusBag[i]]; }

  const used = {};
  const installations = statusBag.map((status, i) => {
    const t = pick(typeBag);
    const place = pick(places);
    let name;
    if (t[0] === 'Dom') name = `${place} – Dom ${Math.floor(between(2, 98))}`;
    else {
      const key = place + t[0]; used[key] = (used[key] || 0) + 1;
      name = `${place} – ${t[0]}${used[key] > 1 ? ' ' + used[key] : ''}`;
    }
    const p = r();
    const producer = p < 0.68 ? 'Huawei' : p < 0.94 ? 'Deye' : 'Solplanet';
    const kWpReal = round(between(t[2], t[3]), t[3] > 60 ? 1 : 2);
    const kWp = status === 'nokwp' ? 0 : kWpReal;
    const y = Math.floor(between(2016, 2027));
    const m = y === 2026 ? Math.floor(between(1, 12)) : Math.floor(between(1, 13));
    const connected = `${y}-${String(m).padStart(2, '0')}-${String(Math.floor(between(1, 29))).padStart(2, '0')}`;
    const years = Math.max(0.1, 2026.95 - (y + (m - 1) / 12));
    const battery = r() < 0.18;

    let pct = null, power = null, today = null, last = NOW.time;
    const k = status === 'nokwp' ? kWpReal : kWp;
    if (status === 'ok') pct = Math.round(between(74, 116));
    if (status === 'check') pct = Math.round(between(38, 69));
    if (status === 'fault') pct = Math.round(between(0, 42));
    if (status === 'nodata') pct = Math.round(between(60, 110));

    if (status === 'fault') { power = 0; today = round(k * between(0, 0.02), 2); }
    else if (status === 'nodata') {
      power = null; today = null;
      last = r() < 0.6 ? pick(['08:00', '08:15', '08:30', '08:45', '09:00']) : `wczoraj ${pick(['13:45', '14:30', '15:00'])}`;
    } else {
      const f = (pct || 90) / 100;
      power = round(k * 0.16 * f * between(0.8, 1.2), 2);
      today = round(k * 0.21 * f * between(0.85, 1.15), 2);
    }
    const cumulative = round(k * years * between(880, 1010), 1);

    return {
      id: i + 1, name, place, type: t[0], producer, kWp, kWpTrue: kWpReal, connected, battery, status,
      power, today, specific: kWp && today != null ? round(today / kWp, 2) : null,
      cumulative, pct: status === 'nokwp' ? null : pct, last,
      inverters: Math.max(1, Math.min(6, Math.ceil(k / 50))),
    };
  });

  // Alerty: z instalacji, które nie mają statusu OK
  const faultReasons = [
    'Alarm z portalu: niska rezystancja izolacji',
    'Zero produkcji w ciągu dnia mimo dobrych warunków',
    'Alarm z portalu: brak napięcia sieci',
    'Falownik nie odpowiada (offline)'];
  const daysAgo = (d) => { const dt = new Date(2026, 11, 11 - d); return `${dt.getDate()}.${String(dt.getMonth() + 1).padStart(2, '0')}`; };
  let aid = 1;
  const alerts = installations.filter((x) => x.status !== 'ok').map((x) => {
    let reason, since;
    if (x.status === 'fault') { reason = pick(faultReasons); const d = Math.floor(between(0, 3)); since = d === 0 ? `dzisiaj, ${pick(['07:45', '08:30', '09:00', '09:15'])}` : `${daysAgo(d)} (${d === 1 ? '1 dzień' : d + ' dni'})`; }
    if (x.status === 'check') { const d = Math.floor(between(3, 10)); reason = `${x.pct}% oczekiwanej produkcji (średnia z 7 dni), poniżej progu 70% od ${d} dni`; since = `${daysAgo(d)} (${d === 1 ? '1 dzień' : d + ' dni'})`; }
    if (x.status === 'nodata') { reason = `Brak odczytu od ${x.last.startsWith('wczoraj') ? 'wczoraj' : 'godz. ' + x.last}`; since = x.last.startsWith('wczoraj') ? x.last : `dzisiaj, ${x.last}`; }
    if (x.status === 'nokwp') { reason = 'Portal zwraca moc 0 kWp. Wpisz moc instalacji w panelu admina.'; const d = Math.floor(between(1, 20)); since = `${daysAgo(d)} (${d === 1 ? '1 dzień' : d + ' dni'})`; }
    return { id: aid++, inst: x.id, status: x.status, reason, since, checked: null };
  });

  const notes = [
    ['Zabrudzone panele po sezonie. Mycie umówione z klientem na 14.12.', 'M. Wiśniewski', '10.12, 14:22'],
    ['Zdalny restart falownika przez portal, produkcja wróciła.', 'M. Wiśniewski', '10.12, 09:05'],
    ['Zacienienie od nowej hali sąsiada. Klient poinformowany, bez działań serwisowych.', 'K. Zielińska', '09.12, 16:40'],
    ['Klient wyłączył instalację na czas remontu dachu do 20.12.', 'K. Zielińska', '09.12, 11:12'],
    ['Wymieniony bezpiecznik DC na stringu 2, pomiary w normie.', 'M. Wiśniewski', '08.12, 13:30'],
    ['Router klienta był wyłączony. Po włączeniu dane spływają.', 'K. Zielińska', '08.12, 10:02']];
  const okOnes = installations.filter((x) => x.status === 'ok').slice(0, notes.length);
  okOnes.forEach((x, i) => {
    alerts.push({
      id: aid++, inst: x.id, status: i % 3 === 1 ? 'fault' : i % 3 === 2 ? 'nodata' : 'check',
      reason: i % 3 === 1 ? 'Zero produkcji w ciągu dnia' : i % 3 === 2 ? 'Brak odczytu ponad 2 godziny' : `${Math.round(between(48, 66))}% oczekiwanej produkcji (średnia z 7 dni)`,
      since: notes[i][2].split(',')[0], checked: { note: notes[i][0], by: notes[i][1], at: notes[i][2] },
    });
  });

  /* ---------- Dodatki do wariantów B–E (osobny generator, żeby nie zmienić danych wariantu A) ---------- */
  const r2 = rng(4242);
  const b2 = (a, b) => a + (b - a) * r2();

  // Przybliżone położenie miejscowości (szer., dł. geogr.)
  const coords = {
    Chojnice: [53.70, 17.56], 'Kościerzyna': [54.12, 17.98], 'Bytów': [54.17, 17.49], 'Człuchów': [53.66, 17.36],
    Tuchola: [53.59, 17.86], 'Sępólno': [53.45, 17.53], Kartuzy: [54.33, 18.20], Lipnica: [53.99, 17.40],
    Studzienice: [54.10, 17.55], Konarzyny: [53.87, 17.33], Debrzno: [53.54, 17.24], Przechlewo: [53.79, 17.25],
    Rytel: [53.75, 17.81], Charzykowy: [53.77, 17.50], Karsin: [53.99, 17.95], Dziemiany: [54.00, 17.80],
    'Stężyca': [54.20, 17.95], Sierakowice: [54.34, 17.89], Miastko: [54.00, 16.98], Lipusz: [54.06, 17.78],
    'Kęsowo': [53.55, 17.71], Gostycyn: [53.50, 17.71], Cekcyn: [53.57, 18.02], 'Śliwice': [53.71, 18.17]};
  installations.forEach((x) => { const c = coords[x.place]; x.lat = c[0] + b2(-0.035, 0.035); x.lon = c[1] + b2(-0.06, 0.06); });

  const PRICE = 0.62; // zł za kWh, uśredniona wartość energii do szacunków
  const totalKwp = installations.reduce((a, x) => a + x.kWpTrue, 0);

  // Produkcja całej floty: 30 dni do wczoraj (kWh)
  const wr = rng(777);
  const fleetDaily = [];
  for (let d = 30; d >= 1; d--) {
    const dt = new Date(2026, 11, 11 - d);
    const perKwp = dt.getMonth() === 10 ? 0.95 : 0.55;
    const w = 0.4 + wr() * 1.05;
    const exp = totalKwp * perKwp;
    fleetDaily.push({ date: `${dt.getDate()}.${String(dt.getMonth() + 1).padStart(2, '0')}`, exp, act: exp * (0.55 + w * 0.42) });
  }
  // Produkcja floty: miesiące 2026 (MWh)
  const pvgis = [22, 40, 80, 118, 145, 146, 147, 126, 90, 55, 26, 17];
  const fleetMonthly = pvgis.map((p, m) => {
    const part = m === 11 ? 10 / 31 : 1;
    const exp = totalKwp * p * part / 1000;
    return { m: ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'][m], exp, act: exp * b2(0.9, 1.06) };
  });

  // Przebiegi kolektora: ostatnie 24 przebiegi na źródło (co 15 min)
  const sources = [
    { name: 'Huawei FusionSolar', key: 'Huawei', plants: installations.filter((x) => x.producer === 'Huawei').length, limit: 'ok. 1 zapytanie na minutę na zasób', used: 71 },
    { name: 'Deye Cloud', key: 'Deye', plants: installations.filter((x) => x.producer === 'Deye').length, limit: 'limit zapytań na minutę', used: 18 },
    { name: 'Solplanet', key: 'Solplanet', plants: installations.filter((x) => x.producer === 'Solplanet').length, limit: 'dane co 10 minut', used: 9 }];
  sources.forEach((s, si) => {
    s.runs = Array.from({ length: 24 }, (_, i) => {
      const t = 11 * 60 + 15 - (23 - i) * 15;
      const fail = (si === 0 && (i === 15 || i === 16)) || (si === 2 && i === 5);
      return { time: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, ok: !fail,
               sec: Math.round(si === 0 ? b2(380, 520) : b2(20, 70)),
               err: fail ? (si === 0 ? 'Przekroczony limit zapytań, ponowienie za 60 s' : 'Przekroczony czas odpowiedzi portalu') : null };
    });
    s.last = s.runs[23];
  });

  // Powiadomienia WhatsApp: grupy odbiorców i dziennik wysłanych wiadomości
  const waGroups = [
    { id: 'serwis', name: 'Serwis SPR', people: 4, rules: ['Awaria', 'Brak danych ponad 4 godz.'], mode: 'Od razu' },
    { id: 'nadzor', name: 'Nadzór prac', people: 2, rules: ['Awaria', 'Do sprawdzenia', 'Podsumowanie dnia'], mode: 'Od razu i o 16:00' },
    { id: 'zarzad', name: 'Właściciel', people: 1, rules: ['Raport tygodniowy', 'Awaria instalacji powyżej 100 kWp'], mode: 'Poniedziałek 7:00' },
    { id: 'it', name: 'Dział IT', people: 2, rules: ['Błąd kolektora', 'Wygasające dane dostępowe do portalu'], mode: 'Od razu' }];
  const faults = alerts.filter((a) => a.status === 'fault' && !a.checked);
  const byId = Object.fromEntries(installations.map((x) => [x.id, x]));
  const waLog = [
    { time: '11:02', group: 'Serwis SPR', text: `Awaria: ${byId[faults[0].inst].name}. ${faults[0].reason}.`, state: 'Przeczytano' },
    { time: '09:47', group: 'Dział IT', text: 'Kolektor Huawei: 2 nieudane przebiegi z rzędu (9:15 i 9:30, limit zapytań). Przebieg o 9:45 się udał.', state: 'Przeczytano' },
    { time: '09:15', group: 'Nadzór prac', text: 'Nowe do sprawdzenia: 3 instalacje poniżej 70% oczekiwanej produkcji.', state: 'Dostarczono' },
    { time: '08:31', group: 'Serwis SPR', text: `Awaria: ${byId[faults[1].inst].name}. ${faults[1].reason}.`, state: 'Przeczytano' },
    { time: 'wczoraj 16:00', group: 'Nadzór prac', text: 'Podsumowanie dnia: 431 OK, 38 do sprawdzenia, 9 awarii, 27 bez danych. Sprawdzono 6 alertów.', state: 'Przeczytano' },
    { time: 'pon. 07:00', group: 'Właściciel', text: 'Raport tygodniowy 49/2026 jest gotowy. Wszystkie instalacje: 94% oczekiwanej produkcji. PDF w panelu.', state: 'Przeczytano' }];

  const reports = [
    { name: 'Raport tygodniowy 49/2026', type: 'Tygodniowy dla nadzoru', range: '30.11–06.12.2026', fmt: 'PDF', by: 'automatycznie', when: '07.12, 07:00', size: '412 KB' },
    { name: 'Raport miesięczny, listopad 2026', type: 'Miesięczny dla właściciela', range: '01–30.11.2026', fmt: 'PDF', by: 'automatycznie', when: '01.12, 07:00', size: '1,2 MB' },
    { name: 'Alerty i reakcje serwisu, listopad', type: 'Alerty i czas reakcji', range: '01–30.11.2026', fmt: 'XLSX', by: 'K. Zielińska', when: '02.12, 10:14', size: '86 KB' },
    { name: 'Produkcja wszystkich instalacji, 2026', type: 'Eksport danych', range: '01.01–30.11.2026', fmt: 'CSV', by: 'M. Wiśniewski', when: '28.11, 15:40', size: '2,8 MB' },
    { name: 'Raport tygodniowy 48/2026', type: 'Tygodniowy dla nadzoru', range: '23–29.11.2026', fmt: 'PDF', by: 'automatycznie', when: '30.11, 07:00', size: '398 KB' }];

  const users = [
    { name: 'M. Wiśniewski', role: 'Serwis', last: 'teraz' },
    { name: 'K. Zielińska', role: 'Serwis', last: '10:52' },
    { name: 'Właściciel firmy', role: 'Podgląd', last: 'wczoraj' },
    { name: 'Dział IT', role: 'Administrator', last: '09:50' }];

  window.PV = { NOW, installations, alerts, statusCounts, rng, coords, PRICE, totalKwp, fleetDaily, fleetMonthly, sources, waGroups, waLog, reports, users };
})();
