/* Look AI — graphiques SVG sans dépendance : courbes, barres, calendrier (heatmap), anneau de score.
 * Chaque graphique a une infobulle (souris, toucher, clavier) et une vue tableau. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, fmt } = LA.ui;
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mounted = new Set();

  function niceTicks(lo, hi, count) {
    if (hi <= lo) hi = lo + 1;
    const raw = (hi - lo) / (count || 4);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / mag;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = a; v <= b + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
    return { lo: a, hi: b, ticks };
  }

  function tickFmt(v) {
    if (Math.abs(v) >= 10000) return fmt.num(v / 1000, 1) + 'k';
    return fmt.num(v, 1);
  }

  function pickXTicks(n, width) {
    const maxL = Math.max(2, Math.floor(width / 58));
    if (n <= maxL) return [...Array(n).keys()];
    const step = Math.ceil((n - 1) / (maxL - 1));
    const out = [];
    for (let i = 0; i < n; i += step) out.push(i);
    if (n - 1 - out[out.length - 1] < step * 0.6) out.pop();
    out.push(n - 1);
    return out;
  }

  function legend(c) {
    if (c.series.length < 2) return '';
    return '<div class="legend">' + c.series.map((s) =>
      '<span class="lg"><i class="key ' + (c.type === 'bar' ? 'key-rect' : 'key-line') + '" style="background:' + s.color + '"></i>' + esc(s.name) + '</span>'
    ).join('') + '</div>';
  }

  function dataTable(c, fmtV, labelFmt) {
    const idx = [];
    for (let i = c.labels.length - 1; i >= 0; i--) if (c.series.some((s) => isNum(s.values[i]))) idx.push(i);
    if (!idx.length) return '';
    let h = '<details class="chart-data"><summary>Voir les données</summary><div class="table-wrap" tabindex="0"><table><thead><tr><th>' + esc(c.labelHead || 'Date') + '</th>';
    c.series.forEach((s) => { h += '<th>' + esc(s.name) + '</th>'; });
    h += '</tr></thead><tbody>';
    idx.forEach((i) => {
      h += '<tr><td>' + esc(labelFmt(c.labels[i], i)) + '</td>';
      c.series.forEach((s) => { h += '<td>' + (isNum(s.values[i]) ? esc(fmtV(s.values[i], i, s)) : '–') + '</td>'; });
      h += '</tr>';
    });
    return h + '</tbody></table></div></details>';
  }

  /* ---------- Courbes & barres ---------- */
  function xy(el, c) {
    const n = c.labels.length;
    const W = Math.max(240, Math.floor(el._w || el.clientWidth || 320));
    el._w = 0;
    const H = c.height || 170;
    const m = { l: 40, r: 12, t: 14, b: 26 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const fmtV = c.fmt || ((v) => fmt.num(v, 1));
    const xFmt = c.xFmt || ((k) => fmt.dateShort(k));
    const tipFmt = c.tipFmt || ((k) => fmt.dateMed(k));
    const vals = c.series.flatMap((s) => s.values).filter(isNum);

    if (!vals.length) {
      el.innerHTML = legend(c) + '<div class="chart-empty">' + esc(c.empty || 'Pas encore de données sur cette période.') + '</div>';
      return;
    }

    let lo = c.yMin, hi = c.yMax, ticks;
    const withT = isNum(c.target) ? vals.concat([c.target]) : vals;
    const dMin = Math.min(...withT), dMax = Math.max(...withT);
    if (lo === undefined || lo === null) {
      if (c.type === 'bar') lo = 0;
      else {
        const span = dMax - dMin || Math.abs(dMax) * 0.1 || 1;
        lo = dMin - span * 0.25;
        if (isNum(c.floor)) lo = Math.max(c.floor, lo);
      }
    }
    if (hi === undefined || hi === null) hi = dMax + ((dMax - lo) || 1) * 0.1;
    if (isNum(c.yMin) && isNum(c.yMax)) {
      ticks = c.ticks || niceTicks(lo, hi, 4).ticks.filter((t) => t >= lo && t <= hi);
    } else {
      const nt = niceTicks(lo, hi, 4); lo = nt.lo; hi = nt.hi; ticks = nt.ticks;
    }

    const bar = c.type === 'bar';
    const step = bar ? iw / n : n > 1 ? iw / (n - 1) : 0;
    const X = (i) => (bar ? m.l + step * (i + 0.5) : n > 1 ? m.l + step * i : m.l + iw / 2);
    const Y = (v) => m.t + ih - ((v - lo) / (hi - lo)) * ih;

    let svg = '<svg class="chart-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(c.title || 'Graphique') + '">';
    ticks.forEach((t) => {
      const y = Y(t).toFixed(1);
      svg += '<line class="' + (t === 0 ? 'axis' : 'grid') + '" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y + '" y2="' + y + '"/>';
      svg += '<text class="tick" x="' + (m.l - 6) + '" y="' + y + '" dy="0.32em" text-anchor="end">' + esc((c.tickFmt || tickFmt)(t)) + '</text>';
    });
    pickXTicks(n, iw).forEach((i, j, arr) => {
      let anchor = 'middle';
      if (!bar && n > 1 && j === 0) anchor = 'start';
      if (!bar && n > 1 && j === arr.length - 1) anchor = 'end';
      svg += '<text class="tick" x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + anchor + '">' + esc(xFmt(c.labels[i], i)) + '</text>';
    });

    if (isNum(c.target) && c.target >= lo && c.target <= hi) {
      const y = Y(c.target).toFixed(1);
      svg += '<line class="target" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y + '" y2="' + y + '"/>';
      svg += '<text class="target-label" x="' + (W - m.r) + '" y="' + (Y(c.target) - 5).toFixed(1) + '" text-anchor="end">' + esc(c.targetLabel || 'Objectif') + '</text>';
    }

    if (bar) {
      const s = c.series[0];
      const bw = Math.max(2, Math.min(24, step * 0.62));
      const base = Y(Math.max(lo, 0));
      s.values.forEach((v, i) => {
        if (!isNum(v)) return;
        const y = Y(v), h = base - y;
        const x0 = X(i) - bw / 2, x1 = X(i) + bw / 2;
        if (h < 1) {
          svg += '<rect class="bar" data-i="' + i + '" x="' + x0.toFixed(1) + '" y="' + (base - 1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="1" fill="' + s.color + '"/>';
          return;
        }
        const r = Math.min(4, bw / 2, h);
        svg += '<path class="bar" data-i="' + i + '" fill="' + s.color + '" d="M' + x0.toFixed(1) + ',' + base.toFixed(1) + 'V' + (y + r).toFixed(1) +
          'Q' + x0.toFixed(1) + ',' + y.toFixed(1) + ' ' + (x0 + r).toFixed(1) + ',' + y.toFixed(1) + 'H' + (x1 - r).toFixed(1) +
          'Q' + x1.toFixed(1) + ',' + y.toFixed(1) + ' ' + x1.toFixed(1) + ',' + (y + r).toFixed(1) + 'V' + base.toFixed(1) + 'Z"/>';
      });
    } else {
      c.series.forEach((s) => {
        let segs = [];
        let cur = null;
        const pts = [];
        s.values.forEach((v, i) => {
          if (isNum(v)) { pts.push([i, v]); if (!cur) { cur = []; segs.push(cur); } cur.push([i, v]); } else cur = null;
        });
        // Mesures espacées (ex. poids) : on relie les points entre les jours sans mesure
        if (c.connect) segs = pts.length ? [pts] : [];
        if (c.area && c.series.length === 1) {
          segs.forEach((seg) => {
            if (seg.length < 2) return;
            const b = Y(lo).toFixed(1);
            svg += '<path class="area" fill="' + s.color + '" d="M' + X(seg[0][0]).toFixed(1) + ',' + b +
              seg.map(([i, v]) => 'L' + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join('') + 'L' + X(seg[seg.length - 1][0]).toFixed(1) + ',' + b + 'Z"/>';
          });
        }
        segs.forEach((seg) => {
          if (seg.length < 2) return;
          svg += '<path class="line" stroke="' + s.color + '" d="' + seg.map(([i, v], j) => (j ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join('') + '"/>';
        });
        let last = -1;
        s.values.forEach((v, i) => { if (isNum(v)) last = i; });
        s.values.forEach((v, i) => {
          if (!isNum(v)) return;
          const iso = !c.connect && !isNum(s.values[i - 1]) && !isNum(s.values[i + 1]);
          if (n <= 16 || iso || i === last || (c.connect && pts.length <= 40)) svg += '<circle class="dot" cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="4" fill="' + s.color + '"/>';
        });
      });
      svg += '<line class="xhair" x1="0" x2="0" y1="' + m.t + '" y2="' + (m.t + ih) + '" visibility="hidden"/><g class="hover-dots"></g>';
    }
    svg += '</svg>';

    el.innerHTML = legend(c) + '<div class="chart-plot" tabindex="0" aria-label="' + esc((c.title || 'Graphique') + ' : utilise les flèches pour parcourir les valeurs') + '">' + svg + '<div class="chart-tip" hidden></div></div>' +
      (c.noTable ? '' : '<details class="chart-data"><summary>Voir les données</summary></details>');
    // Le tableau n'est construit qu'à la première ouverture
    const det = el.querySelector('.chart-data');
    if (det) {
      det.addEventListener('toggle', () => {
        if (!det.open || det._filled) return;
        det._filled = true;
        const tmp = document.createElement('div');
        tmp.innerHTML = dataTable(c, fmtV, (k, i) => tipFmt(k, i));
        const inner = tmp.querySelector('.table-wrap');
        if (inner) det.appendChild(inner);
      });
    }

    // ----- Couche de survol -----
    const plot = el.querySelector('.chart-plot');
    const svgEl = plot.querySelector('svg');
    const tip = plot.querySelector('.chart-tip');
    let curI = null;

    function idxAt(clientX) {
      const r = svgEl.getBoundingClientRect();
      const x = (clientX - r.left) * (W / r.width);
      const i = bar ? Math.floor((x - m.l) / step) : Math.round((x - m.l) / (step || 1));
      return clamp(i, 0, n - 1);
    }
    function show(i) {
      curI = i;
      const x = X(i);
      if (bar) {
        svgEl.querySelectorAll('.bar').forEach((b) => b.classList.toggle('dim', Number(b.dataset.i) !== i));
      } else {
        const xh = svgEl.querySelector('.xhair');
        xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.setAttribute('visibility', 'visible');
        const g = svgEl.querySelector('.hover-dots');
        g.innerHTML = c.series.filter((s) => isNum(s.values[i])).map((s) =>
          '<circle class="dot dot-hover" cx="' + x.toFixed(1) + '" cy="' + Y(s.values[i]).toFixed(1) + '" r="5" fill="' + s.color + '"/>').join('');
      }
      tip.textContent = '';
      const head = document.createElement('div');
      head.className = 'tip-head';
      head.textContent = tipFmt(c.labels[i], i);
      tip.appendChild(head);
      c.series.forEach((s) => {
        const row = document.createElement('div'); row.className = 'tip-row';
        const key = document.createElement('i'); key.className = 'key key-line'; key.style.background = s.color;
        const val = document.createElement('strong'); val.textContent = isNum(s.values[i]) ? fmtV(s.values[i], i, s) : '–';
        const name = document.createElement('span'); name.textContent = s.name;
        row.append(key, val, name); tip.appendChild(row);
      });
      if (c.extraTip) {
        const ex = c.extraTip(i);
        if (ex) { const d = document.createElement('div'); d.className = 'tip-extra'; d.textContent = ex; tip.appendChild(d); }
      }
      tip.hidden = false;
      const rr = svgEl.getBoundingClientRect();
      const px = x * (rr.width / W);
      const tw = tip.offsetWidth;
      tip.style.left = clamp(px - tw / 2, 0, Math.max(0, rr.width - tw)) + 'px';
    }
    function hide() {
      curI = null;
      tip.hidden = true;
      if (bar) svgEl.querySelectorAll('.bar').forEach((b) => b.classList.remove('dim'));
      else { svgEl.querySelector('.xhair').setAttribute('visibility', 'hidden'); svgEl.querySelector('.hover-dots').innerHTML = ''; }
    }
    plot.addEventListener('pointermove', (e) => show(idxAt(e.clientX)));
    plot.addEventListener('pointerdown', (e) => show(idxAt(e.clientX)));
    plot.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide(); });
    plot.addEventListener('blur', hide);
    plot.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      let i = curI === null ? n - 1 : curI + (e.key === 'ArrowRight' ? 1 : -1);
      show(clamp(i, 0, n - 1));
    });
    plot._hide = hide;
  }

  /* ---------- Calendrier de régularité ---------- */
  function heatmap(el, c) {
    const L = LA.logic;
    const keys = c.keys, n = keys.length;
    const offset = L.weekday(keys[0]);
    const cols = Math.ceil((offset + n) / 7);
    const W = Math.max(240, Math.floor(el._w || el.clientWidth || 320));
    el._w = 0;
    const labelW = 28, gap = 3, topH = 16;
    const cs = clamp(Math.floor((W - labelW) / cols) - gap, 8, 22);
    const H = topH + 7 * (cs + gap);
    const level = (v) => (!isNum(v) ? 0 : v < 40 ? 1 : v < 60 ? 2 : v < 75 ? 3 : v < 90 ? 4 : 5);
    let svg = '<svg class="heat-svg" width="' + (labelW + cols * (cs + gap)) + '" height="' + H + '" role="img" aria-label="Calendrier des scores">';
    ['lun', '', 'mer', '', 'ven', '', 'dim'].forEach((d, r) => {
      if (d) svg += '<text class="tick" x="0" y="' + (topH + r * (cs + gap) + cs / 2) + '" dy="0.32em">' + d + '</text>';
    });
    // Étiquettes de mois : à chaque changement de mois ; si deux sont trop proches, on garde la plus récente
    const months = [];
    let prevMonth = null;
    for (let col = 0; col < cols; col++) {
      const i = Math.max(0, col * 7 - offset);
      if (i >= n) break;
      const mo = L.parseKey(keys[i]).getMonth();
      if (mo !== prevMonth) { months.push({ col, text: L.parseKey(keys[i]).toLocaleDateString('fr-FR', { month: 'short' }) }); prevMonth = mo; }
    }
    months.forEach((m, j) => {
      if (j < months.length - 1 && months[j + 1].col - m.col < 3) return;
      svg += '<text class="tick" x="' + (labelW + m.col * (cs + gap)) + '" y="10">' + esc(m.text) + '</text>';
    });
    keys.forEach((k, i) => {
      const col = Math.floor((offset + i) / 7), row = (offset + i) % 7;
      svg += '<rect class="cell lvl' + level(c.values[i]) + (k === c.today ? ' today' : '') + '" data-i="' + i + '" x="' + (labelW + col * (cs + gap)) + '" y="' + (topH + row * (cs + gap)) + '" width="' + cs + '" height="' + cs + '" rx="3"/>';
    });
    svg += '</svg>';
    let lg = '<div class="heat-legend"><span>Moins</span>';
    for (let l = 1; l <= 5; l++) lg += '<i class="sw lvl' + l + '"></i>';
    lg += '<span>Plus</span><span class="muted">· case vide = non renseigné</span></div>';
    el.innerHTML = '<div class="chart-plot heat-plot">' + svg + '<div class="chart-tip" hidden></div></div>' + lg;

    const plot = el.querySelector('.chart-plot');
    const tip = plot.querySelector('.chart-tip');
    function showCell(target) {
      const cell = target.closest && target.closest('.cell');
      if (!cell) { tip.hidden = true; return; }
      const i = Number(cell.dataset.i);
      tip.textContent = '';
      const head = document.createElement('div'); head.className = 'tip-head'; head.textContent = fmt.dateMed(keys[i]);
      const row = document.createElement('div'); row.className = 'tip-row';
      const val = document.createElement('strong'); val.textContent = isNum(c.values[i]) ? c.values[i] + '/100' : 'Non renseigné';
      row.appendChild(val);
      tip.append(head, row);
      tip.hidden = false;
      const pr = plot.getBoundingClientRect(), cr = cell.getBoundingClientRect();
      const tw = tip.offsetWidth;
      tip.style.left = clamp(cr.left - pr.left + cr.width / 2 - tw / 2, 0, Math.max(0, pr.width - tw)) + 'px';
      plot.querySelectorAll('.cell.hover').forEach((x) => x.classList.remove('hover'));
      cell.classList.add('hover');
    }
    plot.addEventListener('pointermove', (e) => showCell(e.target));
    plot.addEventListener('pointerdown', (e) => showCell(e.target));
    plot.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      tip.hidden = true;
      plot.querySelectorAll('.cell.hover').forEach((x) => x.classList.remove('hover'));
    });
    plot._hide = () => { tip.hidden = true; };
  }

  /* ---------- Anneau de score ---------- */
  function ring(score, level) {
    const r = 46, circ = 2 * Math.PI * r;
    const off = circ * (1 - clamp(score, 0, 100) / 100);
    return '<svg class="ring" viewBox="0 0 112 112" aria-hidden="true">' +
      '<circle class="ring-track" cx="56" cy="56" r="' + r + '"/>' +
      '<circle class="ring-fill lvl-' + level + '" cx="56" cy="56" r="' + r + '" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" transform="rotate(-90 56 56)"/></svg>';
  }

  /* ---------- Montage (dessin différé jusqu'à l'approche de l'écran) ---------- */
  function draw(el) {
    el._drawn = true;
    el.style.minHeight = '';
    if (el._cfg.type === 'heatmap') heatmap(el, el._cfg); else xy(el, el._cfg);
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    const show = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    show.forEach((el) => { io.unobserve(el); el._w = el.clientWidth; }); // lectures groupées, puis écritures
    show.forEach(draw);
  }, { rootMargin: '400px 0px' }) : null;
  function mount(el, cfg) {
    el._cfg = cfg; el._drawn = false;
    mounted.add(el);
    if (!io) { draw(el); return; }
    el.style.minHeight = ((cfg.height || 170) + (cfg.series && cfg.series.length > 1 ? 28 : 0)) + 'px';
    io.observe(el);
  }
  function remountAll() {
    for (const el of [...mounted]) {
      if (!document.body.contains(el)) { mounted.delete(el); if (io) io.unobserve(el); continue; }
      if (el._drawn) draw(el);
    }
  }
  let rt = null;
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastW) return; // ignore les variations de hauteur (clavier mobile)
    lastW = window.innerWidth;
    clearTimeout(rt); rt = setTimeout(remountAll, 150);
  });
  // Toucher en dehors d'un graphique : masque les infobulles
  document.addEventListener('pointerdown', (e) => {
    document.querySelectorAll('.chart-plot').forEach((p) => { if (!p.contains(e.target) && p._hide) p._hide(); });
  });

  LA.charts = { mount, remountAll, ring, niceTicks };
})();
