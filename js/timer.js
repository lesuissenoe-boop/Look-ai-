/* Look AI — minuteur de repos entre les séries (vibration + bip à la fin). */
(function () {
  'use strict';
  const LA = window.LA;
  let endAt = 0, total = 0, tick = null, audio = null;

  function left() { return Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); }
  function fmt(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  function beep() {
    try {
      if (!audio) return;
      [0, 0.25, 0.5].forEach((t) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.3, audio.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18);
        o.connect(g); g.connect(audio.destination);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2);
      });
    } catch (_) { /* son indisponible */ }
  }

  function paint() {
    const running = endAt > Date.now();
    document.querySelectorAll('.rest-left').forEach((el) => { el.textContent = running ? fmt(left()) : ''; });
    document.querySelectorAll('.rest-bar').forEach((el) => el.classList.toggle('running', running));
    document.querySelectorAll('[data-action="rest-start"]').forEach((b) => b.setAttribute('aria-pressed', String(running && Number(b.dataset.sec) === total)));
  }

  function finish() {
    clearInterval(tick); tick = null; endAt = 0;
    paint();
    if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
    beep();
    LA.ui.toast('⏱ Repos terminé : série suivante !');
  }

  function start(sec) {
    // L'AudioContext doit être créé pendant un geste de l'utilisateur (iOS)
    try { if (!audio) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audio = new AC(); } if (audio && audio.state === 'suspended') audio.resume(); } catch (_) { /* ignore */ }
    total = sec;
    endAt = Date.now() + sec * 1000;
    clearInterval(tick);
    tick = setInterval(() => { if (Date.now() >= endAt) finish(); else paint(); }, 250);
    paint();
  }

  function stop() { clearInterval(tick); tick = null; endAt = 0; paint(); }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && tick && Date.now() >= endAt) finish();
  });

  LA.ui.on('click', 'rest-start', (el) => {
    const sec = Number(el.dataset.sec);
    if (endAt > Date.now() && total === sec) stop(); else start(sec);
  });
  LA.ui.on('click', 'rest-stop', stop);

  LA.timer = {
    start, stop, paint,
    get running() { return endAt > Date.now(); },
    get total() { return total; },
    label() { return endAt > Date.now() ? fmt(left()) : ''; },
  };
})();
