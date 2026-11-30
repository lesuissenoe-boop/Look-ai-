/* Look AI — feuilles de saisie : repas et séances d'entraînement. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, fmt, on, uid } = LA.ui;
  const L = LA.logic, D = LA.defaults;

  let S = null; // { kind, key, draft, isNew }
  const val = (v) => (v === null || v === undefined ? '' : esc(v));
  const opt = (v, label, sel) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>';

  // Saisie générique dans le brouillon courant (pas de re-rendu → pas de perte de focus)
  on('input', 'd', (el) => {
    if (!S) return;
    let v = LA.ui.parseInput(el);
    if (typeof v === 'number' && v < 0) v = 0;
    LA.ui.setPath(S.draft, el.dataset.path, v);
    if (S.kind === 'workout') {
      const out = document.querySelector('.live-pace');
      if (out) out.textContent = paceText(S.draft);
    }
  });

  function paceText(d) {
    const p = L.pace(d.duration, d.distanceKm);
    if (!p) return 'Indique la durée et la distance pour calculer ton allure.';
    return 'Allure : ' + p + ' /km · ' + fmt.num((d.distanceKm / d.duration) * 60, 1) + ' km/h';
  }

  function afterSave(msg) {
    LA.ui.closeSheet();
    if (LA.views.today) LA.views.today.refresh();
    if (msg) LA.ui.toast(msg);
  }

  /* =================== Repas =================== */
  function guessMealType() {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h < 10.5 ? 'Petit-déjeuner' : h < 14.5 ? 'Déjeuner' : h < 18.5 ? 'Collation' : 'Dîner';
  }

  function suggestQuality(tags) {
    if (!tags || !tags.length) return null;
    const good = tags.filter((t) => (D.mealTags.find((x) => x.id === t) || {}).good).length;
    const bad = tags.length - good;
    let q = 3 + (good >= 3 ? 1 : 0) + (good >= 5 ? 1 : 0) - bad;
    return Math.max(1, Math.min(5, q));
  }

  const SUGGESTED = ['oeuf', 'poulet-cuit', 'riz-blanc', 'pates', 'steak-5', 'skyr', 'flocons-avoine', 'banane', 'brocoli', 'pomme-de-terre', 'huile-olive', 'whey'];
  const r1 = (x) => fmt.num(x, 1);
  const macrosText = (n) => n.k + ' kcal · P ' + r1(n.p) + ' · G ' + r1(n.g) + ' · L ' + r1(n.l);

  function meal(key, id) {
    const day = LA.store.getDay(key);
    const existing = id ? (day.meals || []).find((m) => m.id === id) : null;
    const isToday = key === L.dateKey();
    S = {
      kind: 'meal', key, isNew: !existing, q: '', off: null, offState: null, creating: null, focusLast: false,
      draft: existing ? L.clone(existing) : { id: uid(), type: isToday ? guessMealType() : 'Déjeuner', time: isToday ? fmt.nowTime() : '', desc: '', quality: null, protein: null, kcal: null, tags: [], items: [] },
    };
    if (!Array.isArray(S.draft.tags)) S.draft.tags = [];
    if (!Array.isArray(S.draft.items)) S.draft.items = [];
    LA.ui.openSheet({ title: existing ? 'Modifier le repas' : 'Ajouter un repas', render: renderMeal, onClose: () => { S = null; } });
  }

  function foodButton(f, src, i) {
    const unit = f.u ? ' · 1 ' + esc(f.u[0]) + ' = ' + f.u[1] + ' g' : '';
    return '<button type="button" class="food-res" data-action="food-pick" data-src="' + src + '" data-i="' + i + '"><span class="fr-name">' + esc(f.n) + '</span>' +
      '<span class="fr-meta">' + f.k + ' kcal · P ' + r1(f.p) + ' g / 100 g' + unit + '</span></button>';
  }

  function resultsHtml() {
    const st = LA.store.state;
    if (S.creating) return createFormHtml();
    if (!S.q.trim()) return '';
    S.results = L.searchFoods(st, S.q, 8);
    let h = S.results.map((f, i) => foodButton(f, 'res', i)).join('');
    if (!S.results.length) h += '<p class="hint">Aucun aliment trouvé dans la base.</p>';
    if (S.off && S.off.length) h += '<div class="sub-label">Open Food Facts</div>' + S.off.map((f, i) => foodButton(f, 'off', i)).join('');
    h += '<div class="res-actions"><button type="button" class="link-btn" data-action="food-new">➕ Créer « ' + esc(S.q.trim()) + ' »</button>' +
      (S.q.trim().length >= 3 ? '<button type="button" class="link-btn" data-action="food-off"' + (S.offState === 'loading' ? ' disabled' : '') + '>' + (S.offState === 'loading' ? 'Recherche…' : '🌐 Chercher en ligne') + '</button>' : '') + '</div>';
    if (S.offState === 'error') h += '<p class="hint">Recherche en ligne indisponible (pas de connexion ?). Tu peux créer l’aliment avec les valeurs de l’étiquette.</p>';
    if (S.offState === 'empty') h += '<p class="hint">Rien trouvé en ligne pour cette recherche.</p>';
    return h;
  }

  function createFormHtml() {
    const c = S.creating;
    const num = (k, label) => '<label class="field"><span>' + label + '</span><input type="number" inputmode="decimal" min="0" step="0.1" data-input="cf" data-key="' + k + '" value="' + val(c[k]) + '"></label>';
    return '<div class="create-food"><div class="sub-label">Nouvel aliment · valeurs pour 100 g (voir l’étiquette)</div>' +
      '<label class="field"><span>Nom</span><input type="text" maxlength="60" data-input="cf" data-key="n" value="' + val(c.n) + '"></label>' +
      '<div class="grid2">' + num('k', 'Calories (kcal)') + num('p', 'Protéines (g)') + '</div>' +
      '<div class="grid2">' + num('g', 'Glucides (g)') + num('l', 'Lipides (g)') + '</div>' +
      '<div class="grid2"><label class="field"><span>Portion <small class="muted">(optionnel)</small></span><input type="text" maxlength="20" placeholder="ex. pot, barre" data-input="cf" data-key="uLabel" value="' + val(c.uLabel) + '"></label>' + num('uG', 'Poids portion (g)') + '</div>' +
      '<div class="btn-row"><button type="button" class="btn btn-ghost btn-sm" data-action="food-new-cancel">Annuler</button><button type="button" class="btn btn-primary btn-sm" data-action="food-new-save">Enregistrer l’aliment</button></div></div>';
  }

  function itemRow(it, i) {
    const n = L.itemNutrients(it);
    const unitSel = it.u
      ? '<select class="fi-unit" data-change="item-unit" data-i="' + i + '" aria-label="Unité"><option value="u"' + (it.unit === 'u' ? ' selected' : '') + '>' + esc(it.u[0]) + ' (' + it.u[1] + ' g)</option><option value="g"' + (it.unit === 'g' ? ' selected' : '') + '>g</option></select>'
      : '<span class="fi-g">g</span>';
    return '<div class="food-item"><div class="fi-name"><strong>' + esc(it.n) + '</strong><small data-fi="' + i + '">' + (it.unit === 'u' ? n.grams + ' g · ' : '') + macrosText(n) + '</small></div>' +
      '<div class="fi-qty"><input type="number" inputmode="decimal" min="0" step="' + (it.unit === 'u' ? '0.5' : '5') + '" aria-label="Quantité" data-input="item-qty" data-i="' + i + '" value="' + val(it.qty) + '">' + unitSel + '</div>' +
      '<button type="button" class="icon-btn sm" data-action="item-del" data-i="' + i + '" aria-label="Retirer ' + esc(it.n) + '">✕</button></div>';
  }

  function totalsHtml() {
    const n = L.mealNutrients(S.draft);
    if (!n.detailed) return '';
    return '<div class="mt-grid"><div><span>Calories</span><strong>' + n.k + '</strong></div><div><span>Protéines</span><strong>' + r1(n.p) + ' g</strong></div>' +
      '<div><span>Glucides</span><strong>' + r1(n.g) + ' g</strong></div><div><span>Lipides</span><strong>' + r1(n.l) + ' g</strong></div></div>' +
      (n.f ? '<p class="hint">Fibres : ' + r1(n.f) + ' g · valeurs moyennes, à ± 10 %</p>' : '<p class="hint">Valeurs moyennes, à ± 10 %</p>');
  }

  function renderMeal() {
    const st = LA.store.state;
    const d = S.draft;
    const sugg = suggestQuality(d.tags);
    const q = d.quality || sugg;
    const types = D.mealTypes.includes(d.type) ? D.mealTypes : D.mealTypes.concat([d.type]);
    S.recent = L.recentFoods(st, 12);
    const quick = S.recent.length ? S.recent : SUGGESTED.map((id) => L.findFood(st, id)).filter(Boolean);
    const recentMeals = L.recentMeals(st, 8).filter((r) => r.meal.id !== d.id);
    S.recentMeals = recentMeals;
    let h = '<div class="form">' +
      '<div class="grid2">' +
      '<label class="field"><span>Repas</span><select data-input="d" data-path="type">' + types.map((t) => opt(t, t, t === d.type)).join('') + '</select></label>' +
      '<label class="field"><span>Heure</span><input type="time" data-input="d" data-path="time" value="' + val(d.time) + '"></label>' +
      '</div>' +
      '<div class="field"><span>Aliments <small class="muted">· les apports sont calculés automatiquement</small></span>' +
      '<input type="search" class="food-search" aria-label="Rechercher un aliment" enterkeyhint="search" autocomplete="off" data-input="food-q" placeholder="Rechercher : poulet, riz, skyr, banane…" value="' + val(S.q) + '">' +
      '<div class="food-results">' + resultsHtml() + '</div>' +
      (!S.q && !S.creating ? '<div class="chips scroll-x">' + quick.map((f, i) => '<button type="button" class="chip chip-sm" data-action="food-pick" data-src="' + (S.recent.length ? 'recent' : 'quick') + '" data-i="' + i + '">+ ' + esc(f.n.replace(/\s*\(.*\)$/, '')) + '</button>').join('') + '</div>' : '') +
      (recentMeals.length && !d.items.length ? '<select class="meal-copy" data-change="meal-copy" aria-label="Reprendre un repas déjà mangé"><option value="">↺ Reprendre un repas déjà mangé…</option>' + recentMeals.map((r, i) => opt(i, r.meal.type + ' du ' + fmt.dateShort(r.key) + ' : ' + L.itemsLabel(r.meal.items).slice(0, 60), false)).join('') + '</select>' : '') +
      '</div>';
    if (d.items.length) h += '<div class="food-items">' + d.items.map(itemRow).join('') + '</div><div class="meal-totals">' + totalsHtml() + '</div>';
    h += '<label class="field"><span>Description <small class="muted">(optionnel)</small></span><textarea rows="2" data-input="d" data-path="desc" placeholder="' + esc(d.items.length ? L.itemsLabel(d.items) : 'Ex. : resto avec des amis') + '">' + esc(d.desc) + '</textarea></label>' +
      '<div class="field"><span>Qualité du repas' + (!d.quality && sugg ? ' <small class="muted">· suggestion selon les étiquettes</small>' : '') + '</span>' +
      '<div class="rating rating-q" role="group" aria-label="Qualité du repas">' +
      [1, 2, 3, 4, 5].map((i) => '<button type="button" class="rate" data-action="meal-q" data-value="' + i + '" aria-pressed="' + (q === i) + '"><b>' + i + '</b><small>' + D.qualityLabels[i] + '</small></button>').join('') +
      '</div></div>' +
      '<div class="field"><span>Étiquettes</span><div class="chips">' +
      D.mealTags.map((t) => '<button type="button" class="chip ' + (t.good ? 'chip-good' : 'chip-bad') + '" data-action="meal-tag" data-id="' + t.id + '" aria-pressed="' + d.tags.includes(t.id) + '">' + (t.good ? '' : '⚠ ') + esc(t.label) + '</button>').join('') +
      '</div></div>';
    if (!d.items.length) {
      h += '<details class="manual"' + (d.protein || d.kcal ? ' open' : '') + '><summary>Saisie manuelle des apports (sans aliments)</summary><div class="grid2">' +
        '<label class="field"><span>Protéines (g)</span><input type="number" inputmode="decimal" min="0" data-input="d" data-type="num" data-path="protein" value="' + val(d.protein) + '" placeholder="0"></label>' +
        '<label class="field"><span>Calories</span><input type="number" inputmode="numeric" min="0" data-input="d" data-type="num" data-path="kcal" value="' + val(d.kcal) + '"></label>' +
        '</div></details>';
    }
    h += '<div class="sheet-actions">' + (!S.isNew ? '<button type="button" class="btn btn-danger" data-action="meal-del">Supprimer</button>' : '') +
      '<button type="button" class="btn btn-primary" data-action="meal-save">Enregistrer</button></div></div>';
    return h;
  }

  function refreshMeal() {
    LA.ui.refreshSheet();
    if (S && S.focusLast) {
      S.focusLast = false;
      const inputs = document.querySelectorAll('[data-input="item-qty"]');
      const last = inputs[inputs.length - 1];
      if (last) { last.focus(); try { last.select(); } catch (_) { /* ignore */ } last.scrollIntoView({ block: 'center' }); }
    }
  }

  function addFood(food) {
    const d = S.draft;
    d.items.push(L.makeItem(food));
    L.itemTags(d.items).forEach((t) => { if (!d.tags.includes(t)) d.tags.push(t); });
    S.q = ''; S.off = null; S.offState = null; S.creating = null; S.focusLast = true;
    refreshMeal();
  }

  // Recherche : seule la liste de résultats est redessinée (le champ garde le focus)
  on('input', 'food-q', (el) => {
    if (!S) return;
    const had = !!S.q.trim();
    S.q = el.value; S.off = null; S.offState = null;
    if (had !== !!S.q.trim()) { const pos = el.selectionStart; LA.ui.refreshSheet(); const f = document.querySelector('.food-search'); if (f) { f.focus(); try { f.setSelectionRange(pos, pos); } catch (_) { /* ignore */ } } return; }
    const box = document.querySelector('.food-results');
    if (box) box.innerHTML = resultsHtml();
  });
  on('click', 'food-pick', (el) => {
    if (!S) return;
    const i = Number(el.dataset.i), src = el.dataset.src;
    let food = null;
    if (src === 'res') food = S.results[i];
    else if (src === 'off') food = S.off && S.off[i];
    else if (src === 'recent') { const it = S.recent[i]; if (it) food = Object.assign({ id: it.id, n: it.n, u: it.u, t: it.t }, it.per); }
    else if (src === 'quick') food = L.findFood(LA.store.state, SUGGESTED.filter((id) => L.findFood(LA.store.state, id))[i]);
    if (food) addFood(food);
  });
  on('input', 'item-qty', (el) => {
    if (!S) return;
    const it = S.draft.items[Number(el.dataset.i)];
    if (!it) return;
    const v = parseFloat(String(el.value).replace(',', '.'));
    it.qty = isFinite(v) && v > 0 ? v : 0;
    // Plus de 20 « œufs » ou « pots » : c'est forcément des grammes
    if (it.unit === 'u' && it.qty > 20) {
      it.unit = 'g';
      const sel = document.querySelector('[data-change="item-unit"][data-i="' + el.dataset.i + '"]');
      if (sel) sel.value = 'g';
      el.step = '5';
    }
    const n = L.itemNutrients(it);
    const small = document.querySelector('[data-fi="' + el.dataset.i + '"]');
    if (small) small.textContent = (it.unit === 'u' ? n.grams + ' g · ' : '') + macrosText(n);
    const tot = document.querySelector('.meal-totals');
    if (tot) tot.innerHTML = totalsHtml();
  });
  on('change', 'item-unit', (el) => {
    if (!S) return;
    const it = S.draft.items[Number(el.dataset.i)];
    if (!it || !it.u || el.value === it.unit) return;
    if (el.value === 'g') it.qty = Math.round(L.itemGrams(it));
    else it.qty = Math.max(0.5, Math.round((it.qty / it.u[1]) * 2) / 2);
    it.unit = el.value;
    LA.ui.refreshSheet();
  });
  on('click', 'item-del', (el) => { if (!S) return; S.draft.items.splice(Number(el.dataset.i), 1); LA.ui.refreshSheet(); });
  on('change', 'meal-copy', (el) => {
    if (!S || el.value === '') return;
    const r = S.recentMeals[Number(el.value)];
    if (!r) return;
    S.draft.items = L.clone(r.meal.items);
    (r.meal.tags || []).forEach((t) => { if (!S.draft.tags.includes(t)) S.draft.tags.push(t); });
    if (!S.draft.quality && r.meal.quality) S.draft.quality = r.meal.quality;
    LA.ui.refreshSheet();
  });

  // Création d'un aliment perso (valeurs de l'étiquette)
  on('click', 'food-new', () => { if (!S) return; S.creating = { n: S.q.trim(), k: null, p: null, g: null, l: null, uLabel: '', uG: null }; LA.ui.refreshSheet(); });
  on('click', 'food-new-cancel', () => { if (!S) return; S.creating = null; LA.ui.refreshSheet(); });
  on('input', 'cf', (el) => { if (!S || !S.creating) return; const k = el.dataset.key; S.creating[k] = k === 'n' || k === 'uLabel' ? el.value : (el.value === '' ? null : parseFloat(String(el.value).replace(',', '.'))); });
  on('click', 'food-new-save', () => {
    if (!S || !S.creating) return;
    const c = S.creating;
    const name = String(c.n || '').trim();
    if (!name || !L.isNum(c.k) || !L.isNum(c.p)) { LA.ui.toast('Indique au moins le nom, les calories et les protéines'); return; }
    const food = {
      id: 'perso-' + uid(), n: name, k: Math.round(c.k), p: c.p, g: L.isNum(c.g) ? c.g : 0, l: L.isNum(c.l) ? c.l : 0, f: 0,
      u: c.uLabel && c.uLabel.trim() && c.uG > 0 ? [c.uLabel.trim(), Math.round(c.uG)] : null, t: c.p >= 10 ? 'proteines' : null, a: '',
    };
    LA.store.update((s) => { s.customFoods.push(food); });
    LA.ui.toast('Aliment « ' + name + ' » ajouté à ta base');
    addFood(food);
  });

  // Recherche en ligne (Open Food Facts) : produits du commerce
  on('click', 'food-off', () => {
    if (!S || S.q.trim().length < 3) return;
    const q = S.q.trim();
    S.offState = 'loading';
    const box = document.querySelector('.food-results');
    if (box) box.innerHTML = resultsHtml();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 10000);
    fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms=' + encodeURIComponent(q) +
      '&search_simple=1&action=process&json=1&page_size=15&lc=fr&cc=fr&fields=code,product_name,product_name_fr,brands,nutriments,serving_quantity', ctrl ? { signal: ctrl.signal } : {})
      .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then((j) => {
        if (!S || S.q.trim() !== q) return;
        const list = (j.products || []).map(L.foodFromOFF).filter(Boolean).slice(0, 8);
        S.off = list; S.offState = list.length ? null : 'empty';
      })
      .catch(() => { if (S) { S.off = null; S.offState = 'error'; } })
      .finally(() => { clearTimeout(timer); const b = document.querySelector('.food-results'); if (S && b) b.innerHTML = resultsHtml(); });
  });

  on('click', 'meal-q', (el) => { if (!S) return; S.draft.quality = Number(el.dataset.value); LA.ui.refreshSheet(); });
  on('click', 'meal-tag', (el) => {
    if (!S) return;
    const t = S.draft.tags, id = el.dataset.id;
    const i = t.indexOf(id);
    if (i >= 0) t.splice(i, 1); else t.push(id);
    LA.ui.refreshSheet();
  });
  on('click', 'meal-save', () => {
    if (!S) return;
    const d = L.clone(S.draft);
    d.items = (d.items || []).filter((it) => it.qty > 0);
    if (d.items.length) {
      const n = L.mealNutrients(d);
      d.protein = Math.round(n.p); d.kcal = n.k;
    } else delete d.items;
    d.quality = d.quality || suggestQuality(d.tags) || 3;
    d.desc = (d.desc || '').trim();
    if (!d.desc && d.items) d.desc = L.itemsLabel(d.items);
    LA.store.editDay(S.key, (day) => {
      const i = day.meals.findIndex((m) => m.id === d.id);
      if (i >= 0) day.meals[i] = d; else day.meals.push(d);
      day.meals.sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
    });
    afterSave(S && S.isNew ? 'Repas ajouté' + (d.items ? ' · ' + d.kcal + ' kcal, ' + d.protein + ' g de protéines' : '') : 'Repas modifié');
  });
  on('click', 'meal-del', () => {
    if (!S || !confirm('Supprimer ce repas ?')) return;
    const id = S.draft.id;
    LA.store.editDay(S.key, (day) => { day.meals = day.meals.filter((m) => m.id !== id); });
    afterSave('Repas supprimé');
  });

  /* =================== Séance =================== */
  const KINDS = [['muscu', '🏋️ Muscu'], ['cardio', '🏃 Cardio'], ['mobilite', '🧘 Mobilité'], ['sport', '⚽ Sport']];

  function emptySets(n) { return Array.from({ length: n }, () => ({ reps: null, kg: null })); }

  function exercisesFor(label, key, excludeId) {
    const st = LA.store.state;
    const last = L.lastWorkoutByName(st, label, key);
    if (last && last.workout.id !== excludeId) {
      return last.workout.exercises.filter((e) => (e.sets || []).some((s) => s.reps > 0))
        .map((e) => ({ name: e.name, sets: emptySets(e.sets.filter((s) => s.reps > 0).length) }));
    }
    const tpl = L.findTemplate(st, label);
    return tpl ? tpl.exercises.map((n) => ({ name: n, sets: emptySets(3) })) : [];
  }

  function workout(key, id, opts) {
    const st = LA.store.state;
    const day = LA.store.getDay(key);
    const existing = id ? (day.workouts || []).find((w) => w.id === id) : null;
    const isToday = key === L.dateKey();
    let draft;
    if (existing) {
      draft = L.clone(existing);
      draft.exercises = (draft.exercises || []).map((e) => ({ name: e.name, sets: (e.sets || []).length ? e.sets : emptySets(1) }));
    } else {
      const plan = st.weekPlan[L.weekday(key)];
      const usePlan = opts && opts.plan && plan;
      const kind = usePlan ? (plan.type === 'repos' ? 'mobilite' : plan.type) : 'muscu';
      draft = {
        id: uid(), kind, name: usePlan ? plan.label : '', time: isToday ? fmt.nowTime() : '', duration: null, rpe: null,
        exercises: [], cardioType: 'Course', distanceKm: null, intensity: 'z2', hr: null, notes: '',
      };
      if (usePlan && kind === 'muscu') draft.exercises = exercisesFor(plan.label, key, null);
      if (usePlan && kind === 'cardio') draft.intensity = /fraction|hiit/i.test(plan.label) ? 'hiit' : 'z2';
    }
    S = { kind: 'workout', key, isNew: !existing, draft };
    LA.ui.openSheet({ title: existing ? 'Modifier la séance' : 'Nouvelle séance', render: renderWorkout, onClose: () => { S = null; } });
  }

  function setsSummary(sets) {
    // « 3 × 8 @ 80 kg » si identiques, sinon liste courte
    const valid = sets.filter((s) => s.reps > 0);
    if (!valid.length) return '';
    const same = valid.every((s) => s.reps === valid[0].reps && (s.kg || 0) === (valid[0].kg || 0));
    const one = (s) => s.reps + (s.kg ? ' × ' + fmt.num(s.kg, 1) + ' kg' : ' reps');
    if (same) return valid.length + ' × ' + valid[0].reps + (valid[0].kg ? ' @ ' + fmt.num(valid[0].kg, 1) + ' kg' : ' reps');
    return valid.map(one).join(', ');
  }

  function recentNames() {
    const st = LA.store.state;
    const seen = new Map();
    Object.keys(st.days).sort().reverse().forEach((k) => {
      (st.days[k].workouts || []).forEach((w) => {
        if (w.kind === 'muscu' && w.name && !seen.has(w.name.toLowerCase())) seen.set(w.name.toLowerCase(), { name: w.name, key: k });
      });
    });
    return [...seen.values()].slice(0, 6);
  }

  function exBlock(ex, ei) {
    const st = LA.store.state;
    const last = L.lastPerformance(st, ex.name, S.key, S.draft.id);
    const lastTxt = last
      ? 'Dernière fois (' + fmt.dateShort(last.key) + ') : ' + setsSummary(last.sets) + (last.e1rm ? ' · 1RM est. ' + fmt.num(last.e1rm, 1) + ' kg' : '')
      : 'Première fois : note ta référence.';
    let h = '<div class="ex">' +
      '<div class="ex-head"><strong>' + esc(ex.name) + '</strong><div class="ex-actions">' +
      (ei > 0 ? '<button type="button" class="icon-btn sm" data-action="w-exup" data-ei="' + ei + '" aria-label="Monter l’exercice">↑</button>' : '') +
      '<button type="button" class="icon-btn sm" data-action="w-exdel" data-ei="' + ei + '" aria-label="Retirer l’exercice">✕</button></div></div>' +
      '<div class="ex-last">' + esc(lastTxt) + (last ? ' <button type="button" class="link-btn" data-action="w-copylast" data-ei="' + ei + '">Reprendre</button>' : '') + '</div>' +
      '<div class="sets"><div class="set set-head"><span>Série</span><span>Reps</span><span>Kg</span><span></span></div>';
    ex.sets.forEach((s, si) => {
      const ph = last ? last.sets[si] || last.sets[last.sets.length - 1] : null;
      h += '<div class="set"><span class="set-n">' + (si + 1) + '</span>' +
        '<input type="number" inputmode="numeric" min="0" aria-label="Répétitions série ' + (si + 1) + '" data-input="d" data-type="int" data-path="exercises.' + ei + '.sets.' + si + '.reps" value="' + val(s.reps) + '" placeholder="' + (ph ? ph.reps : '') + '">' +
        '<input type="number" inputmode="decimal" min="0" step="0.5" aria-label="Charge série ' + (si + 1) + '" data-input="d" data-type="num" data-path="exercises.' + ei + '.sets.' + si + '.kg" value="' + val(s.kg) + '" placeholder="' + (ph && ph.kg ? ph.kg : '') + '">' +
        '<button type="button" class="icon-btn sm" data-action="w-setdel" data-ei="' + ei + '" data-si="' + si + '" aria-label="Supprimer la série">−</button></div>';
    });
    h += '</div><button type="button" class="btn btn-ghost btn-sm" data-action="w-setadd" data-ei="' + ei + '">+ Série</button></div>';
    return h;
  }

  function renderWorkout() {
    const st = LA.store.state;
    const d = S.draft;
    const names = [...new Set(st.templates.map((t) => t.name).concat(st.weekPlan.filter((p) => p.type === 'muscu').map((p) => p.label)))];
    let h = '<div class="form">' +
      '<div class="seg seg-kinds" role="group" aria-label="Type de séance">' + KINDS.map(([k, l]) => {
        const [icon, ...words] = l.split(' ');
        return '<button type="button" data-action="w-kind" data-value="' + k + '" aria-pressed="' + (d.kind === k) + '"><span aria-hidden="true">' + icon + '</span><small>' + words.join(' ') + '</small></button>';
      }).join('') + '</div>' +
      '<div class="grid2">' +
      '<label class="field"><span>Nom</span><input type="text" data-input="d" data-path="name" value="' + val(d.name) + '" placeholder="Push, Course…" list="w-names"><datalist id="w-names">' + names.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist></label>' +
      '<label class="field"><span>Heure</span><input type="time" data-input="d" data-path="time" value="' + val(d.time) + '"></label>' +
      '</div>' +
      '<div class="grid2">' +
      '<label class="field"><span>Durée (min)</span><input type="number" inputmode="numeric" min="0" data-input="d" data-type="int" data-path="duration" value="' + val(d.duration) + '" placeholder="60"></label>' +
      '<label class="field"><span>Effort ressenti</span><select data-input="d" data-type="int" data-path="rpe">' + opt('', '–', !d.rpe) +
      [5, 6, 7, 8, 9, 10].map((r) => opt(r, 'RPE ' + r + (r <= 6 ? ' · facile' : r <= 8 ? ' · dur' : ' · maximal'), d.rpe === r)).join('') + '</select></label>' +
      '</div>';

    if (d.kind === 'muscu') {
      const recent = recentNames();
      h += '<div class="rest-bar' + (LA.timer.running ? ' running' : '') + '"><span class="rest-title">⏱ Repos</span>' +
        '<div class="seg seg-sm" role="group" aria-label="Minuteur de repos">' + [[60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00']].map(([sec, l]) =>
          '<button type="button" data-action="rest-start" data-sec="' + sec + '" aria-pressed="' + (LA.timer.running && LA.timer.total === sec) + '">' + l + '</button>').join('') +
        '</div><span class="rest-left" aria-live="polite">' + LA.timer.label() + '</span></div>';
      h += '<div class="field"><span>Charger une séance</span><select data-change="w-load"><option value="">Choisir un modèle ou une séance passée…</option>' +
        st.templates.map((t, i) => opt('tpl:' + i, 'Modèle : ' + t.name, false)).join('') +
        recent.map((r) => opt('last:' + r.name, 'Dernière « ' + r.name + ' » (' + fmt.dateShort(r.key) + ')', false)).join('') +
        '</select></div>';
      h += d.exercises.map(exBlock).join('');
      const lib = [...new Set(st.exercises.concat(L.trainedExercises(st)))].sort((a, b) => a.localeCompare(b, 'fr'));
      h += '<label class="field"><span class="sr-only">Ajouter un exercice</span><select class="add-ex" data-change="w-addex"><option value="">+ Ajouter un exercice</option>' +
        lib.map((n) => opt(n, n, false)).join('') + opt('__custom', 'Autre (saisir un nom)…', false) + '</select></label>';
    } else if (d.kind === 'cardio') {
      h += '<div class="grid2">' +
        '<label class="field"><span>Activité</span><select data-input="d" data-path="cardioType">' + D.cardioTypes.map((t) => opt(t, t, t === d.cardioType)).join('') + '</select></label>' +
        '<label class="field"><span>Distance (km)</span><input type="number" inputmode="decimal" step="0.1" min="0" data-input="d" data-type="num" data-path="distanceKm" value="' + val(d.distanceKm) + '"></label>' +
        '</div>' +
        '<div class="field"><span>Intensité</span><div class="seg" role="group">' + D.cardioIntensities.map((x) => '<button type="button" data-action="w-int" data-value="' + x.id + '" aria-pressed="' + (d.intensity === x.id) + '">' + esc(x.label.replace(/ \(.*\)| \/ HIIT/g, '')) + '</button>').join('') + '</div></div>' +
        '<label class="field"><span>Fréquence cardiaque moyenne <small class="muted">(optionnel)</small></span><input type="number" inputmode="numeric" min="0" data-input="d" data-type="int" data-path="hr" value="' + val(d.hr) + '"></label>' +
        '<p class="hint live-pace">' + esc(paceText(d)) + '</p>';
      const hz = L.hrZones(st.profile.age);
      if (hz) {
        h += '<p class="hint">Pour toi : zone 2 = <strong>' + hz.zones[1].lo + '–' + hz.zones[1].hi + ' bpm</strong> (tu peux parler en phrases complètes) · fractionné = ' + hz.zones[3].lo + '+ bpm · FC max estimée ' + hz.max + '.</p>';
      }
    }
    h += '<label class="field"><span>Notes</span><textarea rows="2" data-input="d" data-path="notes" placeholder="Sensations, douleurs, technique…">' + esc(d.notes) + '</textarea></label>' +
      '<div class="sheet-actions">' + (!S.isNew ? '<button type="button" class="btn btn-danger" data-action="w-del">Supprimer</button>' : '') +
      '<button type="button" class="btn btn-primary" data-action="w-save">Enregistrer</button></div></div>';
    return h;
  }

  on('click', 'w-kind', (el) => {
    if (!S) return;
    const st = LA.store.state, d = S.draft;
    d.kind = el.dataset.value;
    // Un nom de séance de muscu (« Push »…) n'a pas de sens pour un cardio : on le vide
    const muscuNames = st.templates.map((t) => t.name.toLowerCase()).concat(st.weekPlan.filter((p) => p.type === 'muscu').map((p) => (p.label || '').toLowerCase()));
    if (d.kind !== 'muscu' && muscuNames.includes(String(d.name || '').toLowerCase())) d.name = '';
    LA.ui.refreshSheet();
  });
  on('click', 'w-int', (el) => { if (!S) return; S.draft.intensity = el.dataset.value; LA.ui.setPressedInGroup(el, el.dataset.value); });

  on('change', 'w-load', (el) => {
    if (!S) return;
    const v = el.value;
    if (!v) return;
    const st = LA.store.state;
    const hasData = S.draft.exercises.some((e) => e.sets.some((s) => s.reps > 0));
    if (hasData && !confirm('Remplacer les exercices déjà saisis ?')) { el.value = ''; return; }
    if (v.startsWith('tpl:')) {
      const t = st.templates[Number(v.slice(4))];
      if (t) {
        S.draft.exercises = t.exercises.map((n) => {
          const last = L.lastPerformance(st, n, S.key, S.draft.id);
          return { name: n, sets: emptySets(last ? last.sets.length : 3) };
        });
        if (!S.draft.name) S.draft.name = t.name;
      }
    } else if (v.startsWith('last:')) {
      const name = v.slice(5);
      S.draft.exercises = exercisesFor(name, S.key, S.draft.id);
      if (!S.draft.name) S.draft.name = name;
    }
    LA.ui.refreshSheet();
  });

  on('change', 'w-addex', (el) => {
    if (!S) return;
    let name = el.value;
    if (!name) return;
    if (name === '__custom') {
      name = (prompt('Nom de l’exercice') || '').trim();
      if (!name) { el.value = ''; return; }
      const st = LA.store.state;
      if (!st.exercises.some((e) => e.toLowerCase() === name.toLowerCase())) LA.store.update((s) => s.exercises.push(name));
    }
    const last = L.lastPerformance(LA.store.state, name, S.key, S.draft.id);
    S.draft.exercises.push({ name, sets: emptySets(last ? last.sets.length : 3) });
    LA.ui.refreshSheet();
  });

  on('click', 'w-exdel', (el) => { if (!S) return; S.draft.exercises.splice(Number(el.dataset.ei), 1); LA.ui.refreshSheet(); });
  on('click', 'w-exup', (el) => {
    if (!S) return;
    const i = Number(el.dataset.ei), ex = S.draft.exercises;
    if (i > 0) { const t = ex[i - 1]; ex[i - 1] = ex[i]; ex[i] = t; }
    LA.ui.refreshSheet();
  });
  on('click', 'w-setadd', (el) => {
    if (!S) return;
    const ex = S.draft.exercises[Number(el.dataset.ei)];
    const prev = ex.sets[ex.sets.length - 1];
    ex.sets.push(prev && prev.reps ? { reps: prev.reps, kg: prev.kg } : { reps: null, kg: null });
    LA.ui.refreshSheet();
  });
  on('click', 'w-setdel', (el) => {
    if (!S) return;
    const ex = S.draft.exercises[Number(el.dataset.ei)];
    ex.sets.splice(Number(el.dataset.si), 1);
    if (!ex.sets.length) ex.sets.push({ reps: null, kg: null });
    LA.ui.refreshSheet();
  });
  on('click', 'w-copylast', (el) => {
    if (!S) return;
    const ex = S.draft.exercises[Number(el.dataset.ei)];
    const last = L.lastPerformance(LA.store.state, ex.name, S.key, S.draft.id);
    if (last) ex.sets = last.sets.map((s) => ({ reps: s.reps, kg: s.kg || null }));
    LA.ui.refreshSheet();
  });

  on('click', 'w-save', () => {
    if (!S) return;
    const st = LA.store.state;
    const d = L.clone(S.draft);
    const kindLabel = (KINDS.find((k) => k[0] === d.kind) || ['', 'Séance'])[1].replace(/^\S+\s/, '');
    d.name = (d.name || '').trim() || (d.kind === 'cardio' ? d.cardioType || 'Cardio' : kindLabel);
    if (d.kind === 'muscu') {
      d.exercises = d.exercises
        .map((e) => ({ name: e.name, sets: e.sets.filter((s) => s.reps > 0).map((s) => ({ reps: s.reps, kg: s.kg > 0 ? s.kg : 0 })) }))
        .filter((e) => e.sets.length);
      if (!d.exercises.length && !d.duration) { LA.ui.toast('Ajoute au moins une série (reps) ou une durée.'); return; }
      delete d.cardioType; delete d.distanceKm; delete d.intensity; delete d.hr;
    } else {
      if (!d.duration && !d.distanceKm) { LA.ui.toast('Indique au moins une durée.'); return; }
      d.exercises = [];
    }
    // Records personnels (1RM estimé) battus ?
    const prs = [];
    if (d.kind === 'muscu') {
      d.exercises.forEach((e) => {
        const hist = L.exerciseHistory(st, e.name).filter((h) => h.workoutId !== d.id);
        const prev = hist.reduce((m, h) => Math.max(m, h.e1rm), 0);
        const now = e.sets.reduce((m, s) => Math.max(m, L.e1rm(s.kg, s.reps)), 0);
        if (hist.length && now > prev) prs.push(e.name + ' (' + fmt.num(now, 1) + ' kg)');
      });
    }
    LA.store.editDay(S.key, (day) => {
      const i = day.workouts.findIndex((w) => w.id === d.id);
      if (i >= 0) day.workouts[i] = d; else day.workouts.push(d);
      day.workouts.sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
    });
    afterSave(prs.length ? '🏆 Nouveau record : ' + prs.join(', ') : S.isNew ? 'Séance enregistrée 💪' : 'Séance modifiée');
  });

  on('click', 'w-del', () => {
    if (!S || !confirm('Supprimer cette séance ?')) return;
    const id = S.draft.id;
    LA.store.editDay(S.key, (day) => { day.workouts = day.workouts.filter((w) => w.id !== id); });
    afterSave('Séance supprimée');
  });

  LA.sheets = { meal, workout, setsSummary };
})();
