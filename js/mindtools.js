/* Look AI — outils mentaux : bloc de concentration et respiration guidée.
 * Les minutes réalisées sont ajoutées automatiquement à la journée. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, on } = LA.ui;
  const L = LA.logic;
  const KEY = 'lookai.focus';
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');

  function addMinutes(field, min) {
    if (!(min > 0)) return;
    LA.store.editDay(L.dateKey(), (d) => { d.mind[field] = (d.mind[field] || 0) + min; });
    if (LA.views.today && LA.app.current === 'today') LA.app.rerender({ keepScroll: true });
  }
  function signal() {
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const a = new AC();
      [0, 0.3].forEach((t) => {
        const o = a.createOscillator(), g = a.createGain();
        o.frequency.value = 660; g.gain.value = 0.2;
        o.connect(g); g.connect(a.destination);
        o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.25);
      });
    } catch (_) { /* son indisponible */ }
  }

  /* =================== Bloc de concentration =================== */
  // État persistant : { total (s), endAt (ms) | null, left (s, si en pause), started (clé du jour) }
  let F = null, tick = null;
  function loadF() { try { F = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { F = null; } }
  function saveF() { try { if (F) localStorage.setItem(KEY, JSON.stringify(F)); else localStorage.removeItem(KEY); } catch (_) { /* ignore */ } }
  const leftF = () => (!F ? 0 : F.endAt ? Math.max(0, Math.round((F.endAt - Date.now()) / 1000)) : F.left);

  function finishFocus(full) {
    if (!F) return;
    const done = full ? F.total : F.total - leftF();
    const min = Math.round(done / 60);
    F = null; saveF(); stopTick();
    addMinutes('deepWork', min);
    if (full) signal();
    LA.ui.toast(min > 0 ? '🧠 +' + min + ' min de concentration ajoutées' : 'Bloc arrêté');
    paint();
  }
  function startTick() {
    if (tick) return;
    tick = setInterval(() => {
      if (F && F.endAt && Date.now() >= F.endAt) finishFocus(true);
      paint();
    }, 500);
  }
  function stopTick() { clearInterval(tick); tick = null; }

  function paint() {
    // Pastille flottante quand un bloc tourne et que la feuille est fermée
    let pill = document.querySelector('.focus-pill');
    const sheetOpen = !!document.querySelector('.focus-ring');
    if (F && !sheetOpen) {
      if (!pill) {
        pill = document.createElement('button');
        pill.type = 'button'; pill.className = 'focus-pill'; pill.dataset.action = 'focus-open';
        document.body.appendChild(pill);
      }
      pill.textContent = (F.endAt ? '🧠 ' : '⏸ ') + mmss(leftF());
    } else if (pill) pill.remove();
    const t = document.querySelector('.focus-time');
    if (t) {
      t.textContent = mmss(leftF());
      const ring = document.querySelector('.focus-ring .fr-fill');
      if (ring && F) ring.style.strokeDashoffset = String(301.6 * (leftF() / F.total));
    }
  }

  let pick = 45;
  function renderFocus() {
    if (!F) {
      return '<div class="form"><p class="hint">Une seule tâche difficile, téléphone en « Ne pas déranger » et posé loin de toi. Les minutes s’ajoutent automatiquement à ta journée.</p>' +
        '<div class="seg" role="group" aria-label="Durée">' + [25, 45, 60, 90].map((m) => '<button type="button" data-action="focus-pick" data-value="' + m + '" aria-pressed="' + (pick === m) + '">' + m + ' min</button>').join('') + '</div>' +
        '<div class="sheet-actions"><button type="button" class="btn btn-primary" data-action="focus-start">Commencer le bloc</button></div></div>';
    }
    return '<div class="form focus-run"><div class="focus-ring"><svg viewBox="0 0 110 110" aria-hidden="true"><circle class="fr-track" cx="55" cy="55" r="48"/><circle class="fr-fill" cx="55" cy="55" r="48" stroke-dasharray="301.6" stroke-dashoffset="' + (301.6 * (leftF() / F.total)) + '" transform="rotate(-90 55 55)"/></svg>' +
      '<div class="fr-label"><strong class="focus-time">' + mmss(leftF()) + '</strong><span>' + (F.endAt ? 'concentration' : 'en pause') + '</span></div></div>' +
      '<p class="hint center">Bloc de ' + Math.round(F.total / 60) + ' min. Tu peux fermer cette fenêtre ou l’app : le minuteur continue.</p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="focus-stop">Terminer</button>' +
      '<button type="button" class="btn btn-primary" data-action="focus-pause">' + (F.endAt ? 'Pause' : 'Reprendre') + '</button></div></div>';
  }
  function openFocus() { LA.ui.openSheet({ title: 'Bloc de concentration', render: renderFocus, onClose: paint }); paint(); }

  on('click', 'focus-open', openFocus);
  on('click', 'focus-pick', (el) => { pick = Number(el.dataset.value); LA.ui.setPressedInGroup(el, el.dataset.value); });
  on('click', 'focus-start', () => {
    F = { total: pick * 60, endAt: Date.now() + pick * 60 * 1000, left: null };
    saveF(); startTick(); LA.ui.refreshSheet(); paint();
  });
  on('click', 'focus-pause', () => {
    if (!F) return;
    if (F.endAt) { F.left = leftF(); F.endAt = null; } else { F.endAt = Date.now() + F.left * 1000; F.left = null; }
    saveF(); LA.ui.refreshSheet(); paint();
  });
  on('click', 'focus-stop', () => {
    if (!F) return;
    finishFocus(false);
    LA.ui.closeSheet();
  });

  /* =================== Respiration guidée =================== */
  const PATTERNS = [
    { id: 'coherence', label: 'Cohérence cardiaque', desc: '5 s inspire · 5 s expire, 6 respirations / min', steps: [['in', 5], ['out', 5]] },
    { id: 'carre', label: 'Respiration carrée', desc: '4 s inspire · 4 s bloque · 4 s expire · 4 s bloque', steps: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]] },
    { id: '478', label: 'Relaxation 4-7-8', desc: '4 s inspire · 7 s bloque · 8 s expire (idéal avant de dormir)', steps: [['in', 4], ['hold', 7], ['out', 8]] },
  ];
  const WORDS = { in: 'Inspire', hold: 'Bloque', out: 'Expire' };
  let B = { pattern: 'coherence', minutes: 5, running: false, endAt: 0, startAt: 0, timer: null, lock: null };

  function renderBreath() {
    const p = PATTERNS.find((x) => x.id === B.pattern);
    if (!B.running) {
      return '<div class="form"><div class="breath-list">' + PATTERNS.map((x) => '<button type="button" class="breath-opt" data-action="breath-pattern" data-value="' + x.id + '" aria-pressed="' + (B.pattern === x.id) + '"><strong>' + esc(x.label) + '</strong><span>' + esc(x.desc) + '</span></button>').join('') + '</div>' +
        '<div class="seg" role="group" aria-label="Durée">' + [3, 5, 10].map((m) => '<button type="button" data-action="breath-min" data-value="' + m + '" aria-pressed="' + (B.minutes === m) + '">' + m + ' min</button>').join('') + '</div>' +
        '<div class="sheet-actions"><button type="button" class="btn btn-primary" data-action="breath-start">Commencer</button></div></div>';
    }
    return '<div class="form breath-run"><div class="breath-stage"><div class="breath-circle"></div><div class="breath-word">Prépare-toi</div></div>' +
      '<p class="hint center"><span class="breath-left">' + mmss(Math.round((B.endAt - Date.now()) / 1000)) + '</span> · ' + esc(p.label) + '</p>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-action="breath-stop">Arrêter</button></div></div>';
  }

  function runPhase(i) {
    if (!B.running) return;
    const p = PATTERNS.find((x) => x.id === B.pattern);
    if (Date.now() >= B.endAt && i % p.steps.length === 0) { endBreath(true); return; }
    const [kind, sec] = p.steps[i % p.steps.length];
    const c = document.querySelector('.breath-circle'), w = document.querySelector('.breath-word');
    if (c) {
      c.style.transitionDuration = sec + 's';
      if (kind === 'in') c.classList.add('big');
      if (kind === 'out') c.classList.remove('big');
    }
    if (w) w.textContent = WORDS[kind] + ' · ' + sec + ' s';
    if (navigator.vibrate && kind !== 'hold') navigator.vibrate(15);
    B.timer = setTimeout(() => runPhase(i + 1), sec * 1000);
  }
  let leftTick = null;
  function startBreath() {
    B.running = true;
    B.startAt = Date.now() + 1500;
    B.endAt = B.startAt + B.minutes * 60 * 1000;
    LA.ui.refreshSheet();
    if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then((l) => { B.lock = l; }).catch(() => {});
    B.timer = setTimeout(() => runPhase(0), 1500);
    leftTick = setInterval(() => { const el = document.querySelector('.breath-left'); if (el) el.textContent = mmss(Math.max(0, Math.round((B.endAt - Date.now()) / 1000))); }, 500);
  }
  function endBreath(full) {
    if (!B.running) return;
    const min = full ? B.minutes : Math.floor(Math.max(0, Date.now() - B.startAt) / 60000);
    B.running = false;
    clearTimeout(B.timer); clearInterval(leftTick);
    if (B.lock) { B.lock.release().catch(() => {}); B.lock = null; }
    addMinutes('meditation', min);
    if (full) signal();
    LA.ui.toast(min > 0 ? '🌬️ +' + min + ' min de respiration ajoutées' : 'Séance arrêtée');
    if (document.querySelector('.breath-run')) LA.ui.refreshSheet();
  }
  function openBreath() { LA.ui.openSheet({ title: 'Respiration guidée', render: renderBreath, onClose: () => endBreath(false) }); }

  on('click', 'breath-open', openBreath);
  on('click', 'breath-pattern', (el) => { B.pattern = el.dataset.value; LA.ui.refreshSheet(); });
  on('click', 'breath-min', (el) => { B.minutes = Number(el.dataset.value); LA.ui.setPressedInGroup(el, el.dataset.value); });
  on('click', 'breath-start', startBreath);
  on('click', 'breath-stop', () => endBreath(false));

  /* ---------- Reprise au lancement (bloc terminé pendant que l'app était fermée) ---------- */
  function resume() {
    loadF();
    if (!F) return;
    if (F.endAt && Date.now() >= F.endAt) finishFocus(true);
    else { startTick(); paint(); }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && F && F.endAt && Date.now() >= F.endAt) finishFocus(true); });

  LA.mindtools = { resume, openFocus, openBreath, get focusRunning() { return !!F; } };
})();
