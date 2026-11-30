/* Look AI — photos de progression : stockage local (IndexedDB), galerie, comparaison avant/après.
 * Les photos ne quittent jamais l'appareil et ne sont pas incluses dans la sauvegarde JSON. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, fmt, on } = LA.ui;
  const L = LA.logic;

  const POSES = [['face', 'Face'], ['profil', 'Profil'], ['dos', 'Dos']];
  const poseLabel = (p) => (POSES.find((x) => x[0] === p) || [p, p])[1];

  /* ---------- IndexedDB ---------- */
  const DB = 'lookai-photos', STORE = 'photos';
  let dbp = null;
  function db() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('Stockage des photos indisponible sur ce navigateur'));
    if (!dbp) {
      dbp = new Promise((res, rej) => {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('date', 'date'); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => { dbp = null; rej(r.error); };
      });
    }
    return dbp;
  }
  function tx(mode, fn) {
    return db().then((d) => new Promise((res, rej) => {
      const t = d.transaction(STORE, mode);
      let out;
      const req = fn(t.objectStore(STORE));
      if (req) req.onsuccess = () => { out = req.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    }));
  }
  const store = {
    all: () => tx('readonly', (s) => s.getAll()).then((a) => (a || []).sort((x, y) => x.date.localeCompare(y.date) || x.pose.localeCompare(y.pose))),
    put: (p) => tx('readwrite', (s) => s.put(p)),
    del: (id) => tx('readwrite', (s) => s.delete(id)),
    clear: () => tx('readwrite', (s) => s.clear()),
  };

  /* ---------- Compression (1280 px, JPEG) ---------- */
  function compress(file, max, q) {
    max = max || 1280; q = q || 0.82;
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * r), h = Math.round(img.naturalHeight * r);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? res({ blob: b, w, h }) : rej(new Error('Compression impossible'))), 'image/jpeg', q);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Image illisible')); };
      img.src = url;
    });
  }

  /* ---------- Cache en mémoire (+ URLs d'affichage) ---------- */
  let list = [];
  const urls = new Map();
  function urlOf(p) {
    if (!urls.has(p.id)) urls.set(p.id, URL.createObjectURL(p.blob));
    return urls.get(p.id);
  }
  function reload() {
    return store.all().then((a) => {
      const ids = new Set(a.map((p) => p.id));
      for (const [id, u] of urls) { if (!ids.has(id)) { URL.revokeObjectURL(u); urls.delete(id); } }
      // une photo remplacée garde le même id : on régénère son URL
      a.forEach((p) => { const old = list.find((x) => x.id === p.id); if (old && old.created !== p.created && urls.has(p.id)) { URL.revokeObjectURL(urls.get(p.id)); urls.delete(p.id); } });
      list = a;
      return list;
    });
  }
  const dates = () => [...new Set(list.map((p) => p.date))].sort();
  const find = (date, pose) => list.find((p) => p.date === date && p.pose === pose);

  /* ---------- Carte de l'écran Progrès ---------- */
  function fillCard(el) {
    if (!el) return;
    reload().then(() => {
      const ds = dates();
      let h = '<div class="card-head"><h2>📸 Photos de progression</h2>' + (ds.length ? '<span class="card-meta">' + fmt.plural(ds.length, 'séance photo', 'séances photo') + '</span>' : '') + '</div>';
      if (!ds.length) {
        h += '<p class="hint">Prends tes photos de départ (face, profil, dos) : même lumière, même heure, même tenue, toutes les 2 à 4 semaines. Elles restent uniquement sur ton téléphone.</p>' +
          '<button type="button" class="btn btn-primary btn-block" data-action="photo-add">📸 Ajouter mes photos</button>';
      } else {
        const last = ds[ds.length - 1];
        h += '<p class="chart-sub">Dernières photos : ' + esc(fmt.dateMed(last)) + (ds.length > 1 ? ' · premières : ' + esc(fmt.dateMed(ds[0])) : '') + '</p><div class="photo-row">' +
          POSES.map(([p, l]) => { const ph = find(last, p); return '<button type="button" class="photo-thumb" ' + (ph ? 'data-action="photo-view" data-id="' + esc(ph.id) + '"' : 'data-action="photo-add"') + '>' + (ph ? '<img src="' + urlOf(ph) + '" alt="' + l + ' du ' + esc(fmt.dateShort(last)) + '">' : '<span class="ph-empty">+</span>') + '<span class="ph-label">' + l + '</span></button>'; }).join('') +
          '</div><div class="btn-row">' +
          '<button type="button" class="btn btn-soft btn-sm" data-action="photo-add">📸 Ajouter</button>' +
          (ds.length > 1 ? '<button type="button" class="btn btn-soft btn-sm" data-action="photo-compare">↔️ Comparer</button>' : '') +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="photo-gallery">Tout voir</button></div>';
        const days = L.diffDays(last, L.dateKey());
        if (days >= 21) h += '<p class="hint">Dernières photos il y a ' + days + ' jours : c’est le moment d’en refaire.</p>';
      }
      el.innerHTML = h;
    }).catch((e) => { el.innerHTML = '<div class="card-head"><h2>📸 Photos de progression</h2></div><p class="hint">' + esc(e.message || 'Photos indisponibles') + '</p>'; });
  }
  function refreshCard() { fillCard(document.getElementById('photos-card')); }

  /* ---------- Ajout ---------- */
  let addDate = null, busy = null;
  function openAdd(date) {
    addDate = date || L.dateKey();
    reload().then(() => LA.ui.openSheet({ title: 'Photos de progression', render: renderAdd, onClose: refreshCard }));
  }
  function renderAdd() {
    return '<div class="form"><label class="field"><span>Date</span><input type="date" data-change="photo-date" max="' + L.dateKey() + '" value="' + addDate + '"></label>' +
      '<p class="hint">Conseils : lumière de face, téléphone à hauteur de poitrine, même distance et même pose à chaque fois. Les photos restent sur cet appareil.</p>' +
      '<div class="photo-slots">' + POSES.map(([p, l]) => {
        const ph = find(addDate, p);
        return '<div class="photo-slot"><div class="ph-frame">' + (busy === p ? '<span class="ph-empty">…</span>' : ph ? '<img src="' + urlOf(ph) + '" alt="' + l + '">' : '<span class="ph-empty">' + l + '</span>') + '</div>' +
          '<label class="btn btn-soft btn-sm file-like">' + (ph ? 'Remplacer' : 'Choisir') + '<input type="file" accept="image/*" data-change="photo-file" data-pose="' + p + '"></label>' +
          (ph ? '<button type="button" class="link-btn small" data-action="photo-del" data-id="' + esc(ph.id) + '">Supprimer</button>' : '') + '</div>';
      }).join('') + '</div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-primary" data-action="sheet-close">Terminé</button></div></div>';
  }
  on('change', 'photo-date', (el) => { if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) { addDate = el.value; LA.ui.refreshSheet(); } });
  on('change', 'photo-file', (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    const pose = el.dataset.pose;
    busy = pose; LA.ui.refreshSheet();
    compress(file)
      .then((c) => store.put({ id: addDate + '-' + pose, date: addDate, pose, blob: c.blob, w: c.w, h: c.h, created: Date.now() }))
      .then(reload)
      .then(() => { busy = null; LA.ui.refreshSheet(); LA.ui.toast('Photo enregistrée ✓'); })
      .catch((e) => { busy = null; LA.ui.refreshSheet(); LA.ui.toast('⚠️ ' + (e.message || 'Photo non enregistrée')); });
  });

  /* ---------- Galerie & visionneuse ---------- */
  function openGallery() {
    reload().then(() => LA.ui.openSheet({
      title: 'Toutes les photos',
      render: () => {
        const ds = dates().reverse();
        if (!ds.length) return '<p class="empty">Aucune photo.</p>';
        return ds.map((d) => '<div class="sub-label">' + esc(fmt.dateLong(d)) + '</div><div class="photo-row">' +
          POSES.map(([p, l]) => { const ph = find(d, p); return ph ? '<button type="button" class="photo-thumb" data-action="photo-view" data-id="' + esc(ph.id) + '"><img src="' + urlOf(ph) + '" alt="' + l + '"><span class="ph-label">' + l + '</span></button>' : '<div class="photo-thumb ghost"><span class="ph-label">' + l + '</span></div>'; }).join('') + '</div>').join('');
      },
      onClose: refreshCard,
    }));
  }
  function openViewer(id) {
    const ph = list.find((p) => p.id === id);
    if (!ph) return;
    const w = L.latestWeight(LA.store.state, ph.date);
    LA.ui.openSheet({
      title: poseLabel(ph.pose) + ' · ' + fmt.dateShort(ph.date),
      render: () => '<figure class="photo-full"><img src="' + urlOf(ph) + '" alt="' + esc(poseLabel(ph.pose)) + '"><figcaption>' + esc(fmt.dateLong(ph.date)) + (w ? ' · ' + fmt.num(w, 1) + ' kg' : '') + '</figcaption></figure>' +
        '<div class="sheet-actions"><button type="button" class="btn btn-danger" data-action="photo-del" data-id="' + esc(ph.id) + '">Supprimer</button><button type="button" class="btn btn-primary" data-action="photo-gallery">Galerie</button></div>',
      onClose: refreshCard,
    });
  }

  /* ---------- Comparaison avant / après ---------- */
  let cmp = { pose: 'face', a: null, b: null, mode: 'side' };
  function openCompare() {
    reload().then(() => {
      const withPose = (p) => dates().filter((d) => find(d, p));
      const pose = POSES.map((x) => x[0]).find((p) => withPose(p).length >= 2) || 'face';
      const ds = withPose(pose);
      cmp = { pose, a: ds[0] || null, b: ds[ds.length - 1] || null, mode: 'side' };
      LA.ui.openSheet({ title: 'Avant / après', render: renderCompare, onClose: refreshCard });
    });
  }
  function renderCompare() {
    const ds = dates().filter((d) => find(d, cmp.pose));
    if (!ds.includes(cmp.a)) cmp.a = ds[0] || null;
    if (!ds.includes(cmp.b)) cmp.b = ds[ds.length - 1] || null;
    const st = LA.store.state;
    const sel = (key) => '<select data-change="photo-cmp-date" data-key="' + key + '">' + ds.map((d) => '<option value="' + d + '"' + (cmp[key] === d ? ' selected' : '') + '>' + esc(fmt.dateMed(d)) + '</option>').join('') + '</select>';
    let h = '<div class="form"><div class="seg" role="group" aria-label="Pose">' + POSES.map(([p, l]) => '<button type="button" data-action="photo-cmp-pose" data-value="' + p + '" aria-pressed="' + (cmp.pose === p) + '">' + l + '</button>').join('') + '</div>';
    if (ds.length < 2) return h + '<p class="empty">Il faut au moins deux dates avec une photo « ' + esc(poseLabel(cmp.pose)) + ' ».</p></div>';
    const A = find(cmp.a, cmp.pose), B = find(cmp.b, cmp.pose);
    const wa = L.latestWeight(st, cmp.a), wb = L.latestWeight(st, cmp.b);
    h += '<div class="grid2"><label class="field"><span>Avant</span>' + sel('a') + '</label><label class="field"><span>Après</span>' + sel('b') + '</label></div>' +
      '<p class="chart-sub">' + Math.abs(L.diffDays(cmp.a, cmp.b)) + ' jours d’écart' + (wa && wb ? ' · ' + fmt.num(wa, 1) + ' → ' + fmt.num(wb, 1) + ' kg (' + (wb - wa >= 0 ? '+' : '−') + fmt.num(Math.abs(wb - wa), 1) + ')' : '') + '</p>' +
      '<div class="seg seg-sm" role="group" aria-label="Affichage">' + [['side', 'Côte à côte'], ['slider', 'Curseur']].map(([m, l]) => '<button type="button" data-action="photo-cmp-mode" data-value="' + m + '" aria-pressed="' + (cmp.mode === m) + '">' + l + '</button>').join('') + '</div>';
    if (cmp.mode === 'side') {
      h += '<div class="photo-compare">' + [[A, cmp.a, 'Avant'], [B, cmp.b, 'Après']].map(([ph, d, l]) => '<figure><img src="' + urlOf(ph) + '" alt="' + l + '"><figcaption><strong>' + l + '</strong> · ' + esc(fmt.dateShort(d)) + '</figcaption></figure>').join('') + '</div>';
    } else {
      h += '<div class="photo-slider" style="--pos:50%"><img src="' + urlOf(B) + '" alt="Après"><img class="ps-before" src="' + urlOf(A) + '" alt="Avant"><span class="ps-line"></span>' +
        '<span class="ps-tag ps-a">Avant · ' + esc(fmt.dateShort(cmp.a)) + '</span><span class="ps-tag ps-b">Après · ' + esc(fmt.dateShort(cmp.b)) + '</span></div>' +
        '<input type="range" min="0" max="100" value="50" class="ps-range" data-input="photo-slide" aria-label="Curseur avant / après">';
    }
    return h + '</div>';
  }
  on('click', 'photo-cmp-pose', (el) => { cmp.pose = el.dataset.value; cmp.a = cmp.b = null; LA.ui.refreshSheet(); });
  on('click', 'photo-cmp-mode', (el) => { cmp.mode = el.dataset.value; LA.ui.refreshSheet(); });
  on('change', 'photo-cmp-date', (el) => { cmp[el.dataset.key] = el.value; LA.ui.refreshSheet(); });
  on('input', 'photo-slide', (el) => { const box = document.querySelector('.photo-slider'); if (box) box.style.setProperty('--pos', el.value + '%'); });

  /* ---------- Actions ---------- */
  on('click', 'photo-add', (el) => openAdd(el.dataset.date));
  on('click', 'photo-gallery', openGallery);
  on('click', 'photo-compare', openCompare);
  on('click', 'photo-view', (el) => openViewer(el.dataset.id));
  on('click', 'photo-del', (el) => {
    if (!confirm('Supprimer cette photo ?')) return;
    store.del(el.dataset.id).then(reload).then(() => {
      LA.ui.toast('Photo supprimée');
      if (document.querySelector('.photo-full')) openGallery(); else LA.ui.refreshSheet();
    });
  });

  LA.photos = { fillCard, refreshCard, clear: () => store.clear().then(reload), count: () => reload().then((a) => a.length) };
})();
