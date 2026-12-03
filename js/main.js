'use strict';

(function () {
  let state = null;            // { grid, score, gameOver }
  let best = 0;
  let won = false;
  let soundOn = true;
  let busy = false;
  let revivesUsed = 0;

  const $ = id => document.getElementById(id);
  const boardEl = $('board');
  const scoreEl = $('score');
  const bestEl = $('best');
  const overlay = $('overlay');
  const overlayTitle = $('overlay-title');
  const overlayScore = $('overlay-score');
  const bonusArea = $('bonus-area');
  const btnNew = $('btn-new');
  const btnMusic = $('btn-music');
  const btnAgain = $('btn-again');

  const SOUNDS = { move: 800, merge: 540, gameover: 220, win: 880 };

  /* ================= SOUND ================= */
  function beep(freq, dur) {
    if (!soundOn) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (dur || 0.1));
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (dur || 0.1));
      setTimeout(() => ctx.close(), 300);
    } catch (e) { /* no audio */ }
  }

  /* ================= BOARD (simple render) ================= */
  function createBoard(size) {
    boardEl.innerHTML = '';
    for (let i = 0; i < size * size; i++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      boardEl.appendChild(tile);
    }
  }

  /** Applies translations to static elements (data-i18n). */
  function applyStaticTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key && I18n.t(key) !== undefined) {
        el.textContent = I18n.t(key);
      }
    });

    btnMusic.textContent = soundOn ? I18n.t('soundOn') : I18n.t('soundOff');
  }

  /** Full board redraw from grid. */
  function render() {
    if (!state) return;
    const tiles = boardEl.children;
    const grid = state.grid.flat();
    for (let i = 0; i < grid.length; i++) {
      const v = grid[i];
      const tile = tiles[i];
      tile.dataset.v = String(v);
      tile.textContent = v || '';
    }
    scoreEl.textContent = state.score;
    bestEl.textContent = best;
  }

  /* ================= GAME ================= */
  function startNew() {
    state = Game2048.create();
    won = false;
    revivesUsed = 0;
    hideOverlay();
    render();
    busy = false;
  }

  function hideOverlay() { overlay.classList.add('hidden'); }

  function doMove(dir) {
    if (!state || state.gameOver || busy) return;
    const next = Game2048.move(state, dir);
    if (!next) return;

    const gained = next.score - state.score;
    state._reached2048 = !won && Game2048.reached2048(next.grid);

    state.grid = next.grid;
    state.score = next.score;
    state.gameOver = next.gameOver;

    if (gained > 0) beep(SOUNDS.merge, 0.12);

    if (state.score > best) {
      best = state.score;
      localStorage.setItem('won2048best', String(best));
    }

    render();

    if (!won && state._reached2048) {
      won = true;
      beep(SOUNDS.win, 0.4);
      showWin();
    }

    saveLocal();
    scheduleCloudSave();

    if (state.gameOver) onGameOver();
  }

  /* ================= GAME OVER / BONUS ================= */
  function onGameOver() {
    beep(SOUNDS.gameover, 0.3);

    if (GameSDK.isAuthed()) {
      scheduleCloudSave();
    }


    overlayTitle.textContent = I18n.t('gameOver');
    if (overlayScore) {
      overlayScore.textContent = String(state.score);
    }
    renderBonusArea(true);
    overlay.classList.remove('hidden');
  }

  /** Renders revive button over game-over screen. */
  function renderBonusArea(isGameOver) {
    bonusArea.innerHTML = '';
    if (!isGameOver) return;

    const btn = document.createElement('button');
    btn.className = 'bonus-btn';
    btn.textContent = I18n.t('watchRewarded');
    btn.addEventListener('click', async () => {
      const rewarded = await GameSDK.showRewarded();
      if (rewarded) {
        reviveGame();
      } else {
        bonusArea.innerHTML = '<div class="hint-block">' + I18n.t('rewardNotWatched') + '</div>';
      }
    });
    bonusArea.appendChild(btn);
  }

/**
   * Revive after game-over: if no empty cell,
   * remove one minimal tile to free a cell.
   */
  function reviveGame() {
    const cells = [];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        if (state.grid[r][c] === 0) cells.push({ r, c });

    if (cells.length > 0) {

    } else {

      let minV = Infinity, mr = -1, mc = -1;
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
          if (state.grid[r][c] < minV) { minV = state.grid[r][c]; mr = r; mc = c; }
      state.grid[mr][mc] = 0;
      revivesUsed++;
      scheduleCloudSave();
    }

    state.gameOver = false;
    overlay.classList.add('hidden');
    render();
  }

  /* ================= WIN ================= */
  function showWin() {
    overlayTitle.textContent = I18n.t('winTitle');
    overlayScore.textContent = String(state.score);
    renderBonusArea(false);
    overlay.classList.remove('hidden');
    beep(SOUNDS.win, 0.4);
  }

  /* ================= SAVES ================= */
  function loadLocal() {
    try {
      const saved = JSON.parse(localStorage.getItem('save2048local'));
      if (saved && Array.isArray(saved.grid)) {
        state = { grid: saved.grid, score: saved.score || 0, gameOver: false };
        won = !!saved.won;
        revivesUsed = saved.revivesUsed || 0;
        best = parseInt(localStorage.getItem('won2048best') || '0', 10) || 0;
        render();
        return true;
      }
    } catch (e) { /* no saved */ }
    return false;
  }

  function saveLocal() {
    if (!state) return;
    try {
      localStorage.setItem('save2048local', JSON.stringify({
        grid: state.grid,
        score: state.score,
        won: won,
        revivesUsed: revivesUsed,
      }));
    } catch (e) {}
    bestEl.textContent = best;
  }

  /* ================= CLOUD ================= */
  let cloudSaveTimer = null;
  let cloudSaveSeq = 0;

  function scheduleCloudSave() {
    if (!state) return;
    if (!GameSDK.isAuthed()) return;

    if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
    const seq = ++cloudSaveSeq;
    cloudSaveTimer = setTimeout(() => {
      const snapshot = {
        grid: state.grid,
        score: state.score,
        won: won,
        best: best,
        revivesUsed: revivesUsed,
        savedAt: Date.now(),
        v: 2,
      };
      GameSDK.cloudSave(snapshot)
        .then(ok => { if (!ok) cloudSaveSeq = seq; })
        .catch(() => {});
    }, 500);
  }

  /* ================= ACTIONS ================= */
  function onBtnNew() {
    startNew();
    GameSDK.showInterstitial().catch(() => {});
  }

  function onBtnMusic() {
    soundOn = !soundOn;
    btnMusic.textContent = soundOn ? I18n.t('soundOn') : I18n.t('soundOff');
  }

  /* ================= CONTROLS ================= */
  const KEYMAP = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', W: 'up', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right',
  };

  document.addEventListener('keydown', e => {
    const dir = KEYMAP[e.key];
    if (dir) {
      e.preventDefault();
      doMove(dir);
    }
  });

  let touchStartX = 0, touchStartY = 0, touchStartT = 0;
  boardEl.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchStartT = Date.now();
  }, { passive: true });

  boardEl.addEventListener('touchend', e => {
    if (busy || !overlay.classList.contains('hidden')) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    const dt = Date.now() - touchStartT;
    if (dt > 600) return;
    const ad = Math.abs(dx), bd = Math.abs(dy);
    if (Math.max(ad, bd) < 24) return;
    if (ad > bd) doMove(dx > 0 ? 'right' : 'left');
    else doMove(dy > 0 ? 'down' : 'up');
  }, { passive: true });


  let mouseStartX = 0, mouseStartY = 0, mouseDown = false;
  boardEl.addEventListener('mousedown', e => {
    if (busy || !overlay.classList.contains('hidden')) return;
    mouseDown = true;
    mouseStartX = e.clientX;
    mouseStartY = e.clientY;
  });

  document.addEventListener('mouseup', e => {
    if (!mouseDown) return;
    mouseDown = false;
    if (busy || !overlay.classList.contains('hidden')) return;
    const dx = e.clientX - mouseStartX;
    const dy = e.clientY - mouseStartY;
    const ad = Math.abs(dx), bd = Math.abs(dy);
    if (Math.max(ad, bd) < 24) return;
    if (ad > bd) doMove(dx > 0 ? 'right' : 'left');
    else doMove(dy > 0 ? 'down' : 'up');
  });

  document.addEventListener('dblclick', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 150);
  });
  window.addEventListener('orientationchange', () => setTimeout(render, 300));

  btnNew.addEventListener('click', onBtnNew);
  btnMusic.addEventListener('click', onBtnMusic);
  btnAgain.addEventListener('click', () => {
    startNew();
    GameSDK.showInterstitial().catch(() => {});
  });

  function isValidGrid(g) {
    if (!Array.isArray(g) || g.length !== 4) return false;
    for (const row of g) {
      if (!Array.isArray(row) || row.length !== 4) return false;
      for (const v of row) {
        if (typeof v !== 'number' || isNaN(v) || v < 0) return false;
      }
    }
    return true;
  }

/* ================= BOOT ================= */
  (async function boot() {
    createBoard(Game2048.SIZE);
    best = parseInt(localStorage.getItem('won2048best') || '0', 10) || 0;
    bestEl.textContent = best;



    loadLocal() || startNew();
    render();


    try { await GameSDK.init(); } catch (e) { /* not critical */ }
    if (GameSDK.isAuthed()) {
      setTimeout(() => {
        try { GameSDK.fullscreen(); } catch (e) {}
      }, 50);
    }


    I18n.setLanguage(GameSDK.getLang() || null);
    applyStaticTranslations();
    if (document.documentElement) {
      document.documentElement.lang = I18n.lang();
    }


    if (GameSDK.isAuthed()) {
      const cloud = await GameSDK.cloudLoad();
      if (cloud && Array.isArray(cloud.grid) && isValidGrid(cloud.grid)) {
        try {
          state = { grid: cloud.grid, score: cloud.score || 0, gameOver: false };
          won = !!cloud.won;
          revivesUsed = cloud.revivesUsed || 0;
          best = Math.max(best, parseInt(cloud.best, 10) || 0);
          bestEl.textContent = best;
          render();
          saveLocal();
        } catch (e) { /* corrupt */ }
      }
    }
  })();
})();
