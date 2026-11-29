/* Look AI — écran « Motivation » : mon pourquoi, mes notes, signaux de relâchement, bibliothèque. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, on, uid } = LA.ui;
  const L = LA.logic, D = LA.defaults;

  let salt = 0;
  const CATS = [['discipline', 'Discipline'], ['relance', 'Après un relâchement'], ['sommeil', 'Sommeil'], ['nutrition', 'Nutrition'], ['eau', 'Hydratation'], ['entrainement', 'Entraînement'], ['mental', 'Mental'], ['hygiene', 'Soins']];

  function badgesCard(st, today) {
    const list = L.badges(st, today);
    const earned = list.filter((b) => b.earned);
    const locked = list.filter((b) => !b.earned).sort((a, b) => b.progress - a.progress);
    const tile = (b) => '<li class="badge' + (b.earned ? ' on' : '') + '" title="' + esc(b.desc) + '">' +
      '<span class="b-icon" aria-hidden="true">' + b.icon + '</span><strong>' + esc(b.title) + '</strong><span class="b-desc">' + esc(b.desc) + '</span>' +
      (b.earned ? '<span class="b-date">' + (b.date ? 'le ' + esc(LA.ui.fmt.dateShort(b.date)) : '✓') + '</span>'
        : LA.ui.meter(b.progress * 100) + '<span class="b-date">' + LA.ui.fmt.num(Math.min(b.value, b.goal)) + ' / ' + LA.ui.fmt.num(b.goal) + '</span>') + '</li>';
    return '<section class="card"><div class="card-head"><h2>🏅 Succès</h2><span class="card-meta">' + earned.length + ' / ' + list.length + '</span></div>' +
      (earned.length ? '<ul class="badges">' + earned.map(tile).join('') + '</ul>' : '<p class="hint">Ton premier succès arrive dès ta première journée renseignée.</p>') +
      (locked.length ? '<details' + (earned.length ? '' : ' open') + '><summary>À débloquer (' + locked.length + ')</summary><ul class="badges">' + locked.map(tile).join('') + '</ul></details>' : '') +
      '</section>';
  }

  function render(root) {
    const st = LA.store.state;
    const today = L.dateKey();
    const sig = L.detectSlack(st, today, new Date().getHours());
    const note = L.pickNote(st, today, sig.length ? D.signalCategory[sig[0].id] : 'discipline', salt);
    const notes = st.notes.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.created || 0) - (a.created || 0));

    root.innerHTML = '<header class="top top-simple"><div class="top-title"><span class="eyebrow">Mental</span><span class="h1">Motivation</span></div></header>' +

      '<section class="card note-card big"><figure class="quote"><blockquote>' + esc(note.text) + '</blockquote><figcaption>' + (note.mine ? '— ta note' : 'Note du jour') + '</figcaption></figure>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="mot-next">↻ Une autre</button></section>' +

      '<section class="card"><div class="card-head"><h2>🎯 Mon pourquoi</h2></div>' +
      '<p class="hint">Pourquoi tu fais tout ça ? Il s’affiche quand l’app détecte un relâchement.</p>' +
      '<textarea rows="3" data-input="why" placeholder="Ex. : être plus fort, plus concentré et fier de moi dans 90 jours.">' + esc(st.profile.why) + '</textarea></section>' +

      '<section class="card"><div class="card-head"><h2>⚡ Signaux de relâchement</h2></div>' +
      (sig.length
        ? '<ul class="signals">' + sig.map((s) => '<li><strong>' + esc(s.title) + '</strong><span>' + esc(s.text) + '</span></li>').join('') + '</ul>'
        : '<p class="ok-line"><span aria-hidden="true">✓</span> Aucun relâchement détecté. Continue comme ça.</p>') +
      '<details><summary>Ce que l’app surveille</summary><ul class="checklist small">' +
      '<li>2 jours sans rien noter</li><li>Score des 3 derniers jours nettement sous ta moyenne</li><li>3 nuits trop courtes</li><li>Eau sous 60 % de l’objectif 3 jours de suite</li><li>5 jours sans séance</li><li>3 repas « mauvais » ou « bof » en 3 jours</li><li>Énergie ou humeur basses 3 jours</li><li>Score sous 40 après 20 h</li>' +
      '</ul></details></section>' +

      '<section class="card"><div class="card-head"><h2>✍️ Mes notes</h2><span class="card-meta">' + notes.length + '</span></div>' +
      '<p class="hint">Écris-toi des messages pour les jours difficiles. Ils passent en priorité avant ceux de l’app. Épingle ceux qui comptent le plus.</p>' +
      '<form class="note-form" data-submit="note-add"><textarea name="text" rows="2" maxlength="400" placeholder="Ex. : Tu as promis à toi-même. Une séance, même courte." required></textarea><button type="submit" class="btn btn-primary">Ajouter la note</button></form>' +
      (notes.length ? '<ul class="my-notes">' + notes.map((n) =>
        '<li class="' + (n.pinned ? 'pinned' : '') + '"><p>' + esc(n.text) + '</p><div class="note-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="note-pin" data-id="' + esc(n.id) + '" aria-pressed="' + !!n.pinned + '">' + (n.pinned ? '📌 Épinglée' : 'Épingler') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="note-del" data-id="' + esc(n.id) + '">Supprimer</button></div></li>').join('') + '</ul>'
        : '<p class="empty">Aucune note pour l’instant.</p>') +
      '</section>' +

      badgesCard(st, today) +
      '<section class="card"><div class="card-head"><h2>📚 Notes de l’app</h2></div>' +
      CATS.map(([id, label]) => {
        const list = D.notes.filter((n) => n.cat === id);
        return '<details><summary>' + label + ' <span class="muted small">(' + list.length + ')</span></summary><ul class="lib-notes">' +
          list.map((n) => '<li><span>' + esc(n.text) + '</span><button type="button" class="link-btn" data-action="note-adopt" data-text="' + esc(n.text) + '">Garder</button></li>').join('') + '</ul></details>';
      }).join('') + '</section>';
  }

  on('click', 'mot-next', () => { salt++; LA.app.rerender({ keepScroll: true }); });
  on('input', 'why', (el) => { LA.store.state.profile.why = el.value; LA.store.saveSoon(); });
  on('submit', 'note-add', (form) => {
    const text = form.elements.text.value.trim();
    if (!text) return;
    LA.store.update((s) => { s.notes.push({ id: uid(), text, created: Date.now(), pinned: false }); });
    LA.ui.toast('Note ajoutée ✍️');
    LA.app.rerender({ keepScroll: true });
  });
  on('click', 'note-pin', (el) => {
    LA.store.update((s) => { const n = s.notes.find((x) => x.id === el.dataset.id); if (n) n.pinned = !n.pinned; });
    LA.app.rerender({ keepScroll: true });
  });
  on('click', 'note-del', (el) => {
    if (!confirm('Supprimer cette note ?')) return;
    LA.store.update((s) => { s.notes = s.notes.filter((x) => x.id !== el.dataset.id); });
    LA.app.rerender({ keepScroll: true });
  });
  on('click', 'note-adopt', (el) => {
    const text = el.dataset.text;
    if (LA.store.state.notes.some((n) => n.text === text)) { LA.ui.toast('Déjà dans tes notes'); return; }
    LA.store.update((s) => { s.notes.push({ id: uid(), text, created: Date.now(), pinned: false }); });
    LA.ui.toast('Ajoutée à tes notes');
    LA.app.rerender({ keepScroll: true });
  });

  LA.views.motivation = { title: 'Motivation', render };
})();
