/* Mapa Google do makiet.
   Makieta korzysta z osadzenia Map Google, które nie wymaga klucza API. Znaczniki instalacji
   rysujemy na warstwie nad mapą, przeliczając współrzędne tak samo jak Google (rzut Mercatora,
   kafelki 256 px). Mapę przesuwa się i przybliża przyciskami albo klikając grupę instalacji.
   W docelowej aplikacji będzie Maps JavaScript API z kluczem ograniczonym do domeny panelu. */
(function () {
  const TILE = 256;
  const CROP = 96; // ucinamy górny pasek osadzenia (karta „Wyświetl większą mapę”)

  const wx = (lon, z) => (lon + 180) / 360 * TILE * 2 ** z;
  const wy = (lat, z) => {
    const s = Math.sin(lat * Math.PI / 180);
    return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z;
  };
  const unx = (x, z) => x / (TILE * 2 ** z) * 360 - 180;
  const uny = (y, z) => {
    const n = Math.PI - 2 * Math.PI * y / (TILE * 2 ** z);
    return 180 / Math.PI * Math.atan(Math.sinh(n));
  };
  const src = (c, z, type) =>
    `https://maps.google.com/maps?ll=${c[0].toFixed(5)},${c[1].toFixed(5)}&z=${z}&t=${type || 'm'}&hl=pl&output=embed`;

  const css = `
  .gm { position: relative; overflow: hidden; background: #E9E6DF; border-radius: inherit; isolation: isolate; }
  .gm-frame { position: absolute; left: 0; border: 0; width: 100%; pointer-events: none; }
  .gm-layer { position: absolute; inset: 0; }
  .gm-pin { position: absolute; transform: translate(-50%, -50%); border: 2px solid #fff; border-radius: 50%;
    padding: 0; cursor: pointer; box-shadow: 0 1px 4px rgba(27,24,46,.35); display: grid; place-items: center;
    color: #fff; font: 800 11px/1 Manrope, system-ui, sans-serif; }
  .gm-pin:hover, .gm-pin:focus-visible { z-index: 3; outline: 2px solid #1B182E; outline-offset: 1px; }
  .gm-pin[aria-pressed="true"] { outline: 3px solid #1B182E; outline-offset: 2px; z-index: 4; }
  .gm-pin svg { width: 11px; height: 11px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .gm-tip { position: absolute; z-index: 5; pointer-events: none; background: #1B182E; color: #fff; font: 600 12px/1.35 Manrope, system-ui, sans-serif;
    padding: 6px 9px; border-radius: 6px; white-space: nowrap; transform: translate(-50%, calc(-100% - 12px)); opacity: 0; transition: opacity .12s; }
  .gm-tip.on { opacity: 1; }
  .gm-tip small { display: block; font-weight: 500; color: rgba(255,255,255,.72); }
  .gm-ctl { position: absolute; right: 10px; top: 10px; z-index: 6; display: flex; flex-direction: column; gap: 6px; }
  .gm-ctl button, .gm-ctl a { width: 36px; height: 36px; border-radius: 8px; border: 0; background: #fff; color: #1B182E; cursor: pointer;
    box-shadow: 0 1px 4px rgba(27,24,46,.25); display: grid; place-items: center; font: 700 18px/1 Manrope, system-ui, sans-serif; text-decoration: none; }
  .gm-ctl button:hover, .gm-ctl a:hover { background: #F2F2F5; }
  .gm-ctl svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .gm-load { position: absolute; inset: 0; display: grid; place-items: center; color: #6E6C80; font: 600 13px Manrope, system-ui, sans-serif; z-index: -1; }
  @media (prefers-reduced-motion: no-preference) { .gm-layer { transition: opacity .15s; } }
  `;
  let styled = false;

  /**
   * GMAP(el, opts)
   *  opts.center  [lat, lon]       środek mapy
   *  opts.zoom    liczba 5–18     przybliżenie
   *  opts.points  [{ id, lat, lon, color, size, label, title, sub, icon }]
   *  opts.onPick  (point) => {}    kliknięcie znacznika
   *  opts.type    'm' mapa | 'k' satelita | 'h' hybryda
   *  opts.fit     true            dopasuj przybliżenie do wszystkich punktów
   * Zwraca { set(points), view(center, zoom), select(id), fit(points) }.
   */
  window.GMAP = function (el, opts) {
    if (!styled) { const s = document.createElement('style'); s.textContent = css; document.head.append(s); styled = true; }
    const o = Object.assign({ zoom: 9, type: 'm', points: [] }, opts);
    let center = o.center || [53.85, 17.6], zoom = o.zoom, points = o.points, picked = null, lastSrc = '';

    el.classList.add('gm');
    el.innerHTML = `<div class="gm-load">Wczytywanie Map Google…</div>
      <iframe class="gm-frame" title="Mapa Google" loading="lazy" referrerpolicy="no-referrer-when-downgrade" tabindex="-1"></iframe>
      <div class="gm-layer"></div><div class="gm-tip" role="tooltip"></div>
      <div class="gm-ctl">
        <button type="button" data-z="1" aria-label="Przybliż">+</button>
        <button type="button" data-z="-1" aria-label="Oddal">−</button>
        <button type="button" data-fit aria-label="Pokaż wszystkie"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
        <a target="_blank" rel="noopener" aria-label="Otwórz w Mapach Google" title="Otwórz w Mapach Google"><svg viewBox="0 0 24 24"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v6H4V6h6"/></svg></a>
      </div>`;
    const frame = el.querySelector('iframe'), layer = el.querySelector('.gm-layer'), tip = el.querySelector('.gm-tip');
    const ext = el.querySelector('.gm-ctl a');

    const geom = () => ({ W: el.clientWidth, H: el.clientHeight });
    // Osadzenie jest wyższe o CROP i przesunięte w górę, więc środek mapy leży na (H - CROP) / 2.
    function toPx(lat, lon) {
      const g = geom();
      return [g.W / 2 + wx(lon, zoom) - wx(center[1], zoom), (g.H - CROP) / 2 + wy(lat, zoom) - wy(center[0], zoom)];
    }
    function draw() {
      const g = geom();
      frame.style.top = -CROP + 'px';
      frame.style.height = g.H + CROP + 'px';
      const s = src(center, zoom, o.type);
      if (s !== lastSrc) { frame.src = s; lastSrc = s; }
      ext.href = `https://www.google.com/maps/@${center[0].toFixed(5)},${center[1].toFixed(5)},${zoom}z`;
      layer.innerHTML = points.map((p, i) => {
        const [x, y] = toPx(p.lat, p.lon);
        if (x < -20 || y < -20 || x > g.W + 20 || y > g.H + 20) return '';
        const sz = p.size || 14;
        return `<button type="button" class="gm-pin" data-i="${i}" aria-pressed="${p.id === picked}" aria-label="${(p.title || '').replace(/"/g, '')}${p.sub ? ', ' + p.sub.replace(/"/g, '') : ''}"
          style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${sz}px;height:${sz}px;background:${p.color || '#1F427F'}">${p.label != null ? p.label : (p.icon || '')}</button>`;
      }).join('');
    }
    function fit(pts) {
      pts = (pts || points).filter((p) => p.lat != null);
      if (!pts.length) return;
      const g = geom();
      const lats = pts.map((p) => p.lat), lons = pts.map((p) => p.lon);
      const c = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lons) + Math.max(...lons)) / 2];
      let z = 15;
      while (z > 5) {
        const w = wx(Math.max(...lons), z) - wx(Math.min(...lons), z), h = wy(Math.min(...lats), z) - wy(Math.max(...lats), z);
        if (w < g.W - 70 && h < g.H - 70) break;
        z--;
      }
      center = c; zoom = z; draw();
    }

    el.querySelector('.gm-ctl').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-fit')) return fit();
      zoom = Math.max(5, Math.min(18, zoom + +b.dataset.z)); draw();
    });
    layer.addEventListener('click', (e) => {
      const b = e.target.closest('.gm-pin'); if (!b) return;
      const p = points[+b.dataset.i]; picked = p.id;
      layer.querySelectorAll('.gm-pin').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      o.onPick && o.onPick(p);
    });
    layer.addEventListener('mouseover', (e) => {
      const b = e.target.closest('.gm-pin'); if (!b) return;
      const p = points[+b.dataset.i];
      tip.innerHTML = `${p.title || ''}${p.sub ? `<small>${p.sub}</small>` : ''}`;
      tip.style.left = b.style.left; tip.style.top = parseFloat(b.style.top) - (p.size || 14) / 2 + 'px';
      tip.classList.add('on');
    });
    layer.addEventListener('mouseout', (e) => { if (e.target.closest('.gm-pin')) tip.classList.remove('on'); });

    if (o.fit) fit(); else draw();
    new ResizeObserver(() => draw()).observe(el);

    return {
      set(pts, refit) { points = pts; refit ? fit() : draw(); },
      view(c, z) { center = c; if (z) zoom = z; draw(); },
      select(id) { picked = id; draw(); },
      fit,
      get zoom() { return zoom; },
      get center() { return center; },
    };
  };
  // Osadzenie jednego miejsca, np. w szczegółach instalacji (iframe z pinezką Google)
  window.GMAP.embedUrl = (lat, lon, z = 14, type = 'm') =>
    `https://maps.google.com/maps?q=${lat.toFixed(5)},${lon.toFixed(5)}&z=${z}&t=${type}&hl=pl&output=embed`;
  // Trasa w Mapach Google (oficjalny format adresu, bez klucza). Punkty: [{lat, lon}] albo nazwy miejscowości.
  window.GMAP.routeUrl = (origin, stops) => {
    const f = (p) => (typeof p === 'string' ? encodeURIComponent(p) : `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`);
    const dest = stops[stops.length - 1], mid = stops.slice(0, -1).slice(0, 9);
    return `https://www.google.com/maps/dir/?api=1&origin=${f(origin)}&destination=${f(dest)}` +
      (mid.length ? `&waypoints=${mid.map(f).join('%7C')}` : '') + '&travelmode=driving';
  };
})();
