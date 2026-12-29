(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const startOverlay = document.getElementById('startOverlay');
  const endOverlay = document.getElementById('endOverlay');
  const startBtn = document.getElementById('startBtn');
  const retryBtn = document.getElementById('retryBtn');
  const nextLevelBtn = document.getElementById('nextLevelBtn');
  const quickRetryBtn = document.getElementById('quickRetryBtn');
  const coolBtn = document.getElementById('coolBtn');
  const heatBtn = document.getElementById('heatBtn');
  const muteBtn = document.getElementById('muteBtn');
  const endEyebrow = document.getElementById('endEyebrow');
  const endTitle = document.getElementById('endTitle');
  const endMessage = document.getElementById('endMessage');

  const hudStage = document.getElementById('hudStage');
  const hudLevelLabel = document.getElementById('hudLevelLabel');
  const levelSelect = document.getElementById('levelSelect');
  const levelButtons = Array.from(document.querySelectorAll('.lvl-pill'));
  const latchHint = document.getElementById('latchHint');
  const hudTemp = document.getElementById('hudTemp');
  const hudLatches = document.getElementById('hudLatches');
  const hudScore = document.getElementById('hudScore');
  const hudTime = document.getElementById('hudTime');
  const hudEcho = document.getElementById('hudEcho');
  const hudPointer = document.getElementById('hudPointer');

  const W = canvas.width;
  const H = canvas.height;
  const GRAVITY = 1380;
  const MOVE_SPEED = 245;
  const JUMP_VEL = -500;
  const ECHO_DELAY = 3.0; // seconds
  const TEMP_MIN = 0;
  const TEMP_MAX = 110;
  const TEMP_STEP = 5; // Exact step shared by keyboard Q/E and pointer Cool/Heat
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Unified thermal action dispatcher: 1 key press === 1 pointer action
  function dispatchThermalAction(action) {
    if (state !== 'playing') return;
    if (action === 'cool') {
      temp = Math.max(TEMP_MIN, temp - TEMP_STEP);
    } else if (action === 'heat') {
      temp = Math.min(TEMP_MAX, temp + TEMP_STEP);
    }
    updateHud();
  }

  // Input state
  const keys = new Set();
  function clearHeldInput() {
    keys.clear();
    pointer.down = false;
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === 'KeyQ') dispatchThermalAction('cool');
      if (e.code === 'KeyE') dispatchThermalAction('heat');
      if (e.code === 'KeyR' && state !== 'start') startGame();
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
  window.addEventListener('blur', clearHeldInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearHeldInput();
  });

  // Ambient snowflakes
  const snowflakes = Array.from({ length: 65 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 1 + Math.random() * 2.2,
    speed: 22 + Math.random() * 48,
    drift: -14 + Math.random() * 28,
  }));

  // Level configurations: Level 1 preserves exact original setup; Level 2 is the high-pressure finale.
  const LEVELS = [
    {
      id: 1,
      label: 'LVL 1',
      tutorialEnabled: true,
      constraints: { strictOrderedLatches: false, movingCornices: false, thermalSurge: false },
      startTemp: 40,
      spawn: { x: 42, y: 416 },
      beacon: { id: 'beacon-exit', x: 868, y: 175, w: 32, h: 40, state: 'idle' },
      staticPlatforms: [
        { x: 0, y: 452, w: 185, h: 120 },
        { x: 315, y: 452, w: 145, h: 120 },
        { x: 600, y: 452, w: 155, h: 120 },
        { x: 820, y: 452, w: 140, h: 120 },
        { x: 205, y: 315, w: 120, h: 20 },
        { x: 475, y: 268, w: 130, h: 20 },
        { x: 750, y: 215, w: 180, h: 22 },
      ],
      bridges: [
        { id: 'bridge-1', x1: 185, x2: 315, y: 452, thickness: 12, flatTemp: 30, tolerance: 18, sag: 0, state: 'idle', initialState: 'idle' },
        { id: 'bridge-2', x1: 460, x2: 600, y: 452, thickness: 12, flatTemp: 65, tolerance: 18, sag: 0, state: 'idle', initialState: 'idle' },
        { id: 'bridge-3', x1: 325, x2: 475, y: 295, thickness: 12, flatTemp: 90, tolerance: 20, sag: 0, state: 'idle', initialState: 'idle' },
      ],
      cornices: [
        { id: 'cornice-1', x: 105, y: 368, w: 86, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 368, vy: 0, respawn: 0, initialY: 368, vx: 0, minX: 105, maxX: 105 },
        { id: 'cornice-2', x: 625, y: 342, w: 98, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 342, vy: 0, respawn: 0, initialY: 342, vx: 0, minX: 625, maxX: 625 },
        { id: 'cornice-3', x: 620, y: 215, w: 92, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 215, vy: 0, respawn: 0, initialY: 215, vx: 0, minX: 620, maxX: 620 },
      ],
      latches: [
        { id: 'latch-1', x: 265, y: 295, radius: 11, targetTemp: 30, tolerance: 7, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
        { id: 'latch-2', x: 540, y: 248, radius: 11, targetTemp: 65, tolerance: 7, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
        { id: 'latch-3', x: 678, y: 432, radius: 11, targetTemp: 90, tolerance: 7, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
      ],
    },
    {
      id: 2,
      label: 'LVL 2',
      tutorialEnabled: false,
      constraints: { strictOrderedLatches: true, movingCornices: true, thermalSurge: true },
      surgeConfig: { idleDuration: 3.2, warningDuration: 1.6, activeDuration: 1.8, heatDriftRate: 14 },
      startTemp: 50,
      spawn: { x: 36, y: 416 },
      beacon: { id: 'beacon-exit', x: 874, y: 158, w: 32, h: 40, state: 'idle' },
      staticPlatforms: [
        { x: 0, y: 452, w: 145, h: 120 },
        { x: 300, y: 452, w: 130, h: 120 },
        { x: 590, y: 452, w: 135, h: 120 },
        { x: 830, y: 452, w: 130, h: 120 },
        { x: 180, y: 298, w: 115, h: 20 },
        { x: 455, y: 250, w: 125, h: 20 },
        { x: 755, y: 198, w: 185, h: 22 },
      ],
      bridges: [
        { id: 'l2-bridge-1', x1: 145, x2: 300, y: 452, thickness: 12, flatTemp: 25, tolerance: 14, sag: 0, state: 'idle', initialState: 'idle' },
        { id: 'l2-bridge-2', x1: 430, x2: 590, y: 452, thickness: 12, flatTemp: 60, tolerance: 14, sag: 0, state: 'idle', initialState: 'idle' },
        { id: 'l2-bridge-3', x1: 295, x2: 455, y: 274, thickness: 12, flatTemp: 95, tolerance: 15, sag: 0, state: 'idle', initialState: 'idle' },
      ],
      cornices: [
        { id: 'l2-cornice-1', x: 92, y: 365, w: 84, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 365, vy: 0, respawn: 0, initialY: 365, vx: 58, minX: 70, maxX: 165 },
        { id: 'l2-cornice-2', x: 615, y: 330, w: 90, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 330, vy: 0, respawn: 0, initialY: 330, vx: -68, minX: 545, maxX: 710 },
        { id: 'l2-cornice-3', x: 625, y: 198, w: 88, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 198, vy: 0, respawn: 0, initialY: 198, vx: 62, minX: 585, maxX: 668 },
      ],
      latches: [
        { id: 'l2-latch-1', x: 238, y: 278, radius: 11, targetTemp: 25, tolerance: 5, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
        { id: 'l2-latch-2', x: 518, y: 230, radius: 11, targetTemp: 60, tolerance: 5, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
        { id: 'l2-latch-3', x: 658, y: 432, radius: 11, targetTemp: 95, tolerance: 5, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
      ],
    },
    {
      id: 3,
      label: 'LVL 3',
      name: 'Blizzard',
      tutorialEnabled: false,
      constraints: { strictOrderedLatches: true, movingCornices: true, thermalSurge: true },
      surgeConfig: { idleDuration: 2.3, warningDuration: 1.2, activeDuration: 2.0, heatDriftRate: 20 },
      startTemp: 45,
      spawn: { x: 34, y: 416 },
      beacon: { id: 'beacon-exit', x: 878, y: 146, w: 32, h: 40, state: 'idle' },
      staticPlatforms: [
        { x: 0, y: 452, w: 132, h: 120 },
        { x: 295, y: 452, w: 120, h: 120 },
        { x: 585, y: 452, w: 125, h: 120 },
        { x: 830, y: 452, w: 130, h: 120 },
        { x: 175, y: 292, w: 108, h: 20 },
        { x: 455, y: 238, w: 118, h: 20 },
        { x: 760, y: 186, w: 180, h: 22 },
      ],
      bridges: [
        { id: 'l3-bridge-1', x1: 132, x2: 295, y: 452, thickness: 12, flatTemp: 20, tolerance: 12, sag: 0, state: 'idle', initialState: 'idle' },
        { id: 'l3-bridge-2', x1: 415, x2: 585, y: 452, thickness: 12, flatTemp: 55, tolerance: 12, sag: 0, state: 'idle', initialState: 'idle' },
        { id: 'l3-bridge-3', x1: 283, x2: 455, y: 266, thickness: 12, flatTemp: 100, tolerance: 13, sag: 0, state: 'idle', initialState: 'idle' },
      ],
      cornices: [
        { id: 'l3-cornice-1', x: 88, y: 360, w: 78, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 360, vy: 0, respawn: 0, initialY: 360, vx: 78, minX: 64, maxX: 168 },
        { id: 'l3-cornice-2', x: 615, y: 320, w: 82, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 320, vy: 0, respawn: 0, initialY: 320, vx: -86, minX: 530, maxX: 720 },
        { id: 'l3-cornice-3', x: 630, y: 186, w: 80, h: 16, state: 'intact', uiState: 'idle', timer: 0, fallY: 186, vy: 0, respawn: 0, initialY: 186, vx: 74, minX: 580, maxX: 678 },
      ],
      latches: [
        { id: 'l3-latch-1', x: 229, y: 272, radius: 11, targetTemp: 20, tolerance: 5, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
        { id: 'l3-latch-2', x: 514, y: 218, radius: 11, targetTemp: 55, tolerance: 5, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
        { id: 'l3-latch-3', x: 648, y: 432, radius: 11, targetTemp: 100, tolerance: 5, tripped: false, state: 'idle', pulse: 0, initialState: 'idle' },
      ],
    },
  ];

  // Persistent cleared-level badges
  const CLEARED_KEY = 'glacier_bimetallic_cleared';
  function loadClearedLevels() {
    try {
      const arr = JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function markLevelCleared(levelId) {
    try {
      const cleared = new Set(loadClearedLevels());
      cleared.add(levelId);
      localStorage.setItem(CLEARED_KEY, JSON.stringify([...cleared]));
    } catch {
      // ignore storage errors
    }
  }
  function syncLevelSelectorUI() {
    const cleared = new Set(loadClearedLevels());
    if (levelSelect) {
      levelSelect.value = String(currentLevelIdx);
      Array.from(levelSelect.options).forEach((opt, i) => {
        const lvl = LEVELS[i];
        if (!lvl) return;
        const names = ['Tutorial', 'Surge', 'Blizzard'];
        const mark = cleared.has(lvl.id) ? ' ✓' : '';
        opt.textContent = `${lvl.label} · ${names[i] || ''}${mark}`;
      });
    }
    levelButtons.forEach((btn) => {
      const idx = parseInt(btn.dataset.level, 10);
      btn.classList.toggle('active', idx === currentLevelIdx);
      btn.classList.toggle('cleared', LEVELS[idx] && cleared.has(LEVELS[idx].id));
    });
    if (hudLevelLabel) {
      hudLevelLabel.textContent = LEVELS[currentLevelIdx].label;
    }
    if (latchHint) {
      latchHint.textContent = LEVELS[currentLevelIdx].latches.map((l) => `${l.targetTemp}°C`).join(', ');
    }
  }

  let currentLevelIdx = 0;
  let staticPlatforms = LEVELS[0].staticPlatforms;
  let beacon = { ...LEVELS[0].beacon };

  function createBridges() {
    return LEVELS[currentLevelIdx].bridges.map((b) => ({ ...b }));
  }

  function createCornices() {
    return LEVELS[currentLevelIdx].cornices.map((c) => ({ ...c }));
  }

  function createLatches() {
    return LEVELS[currentLevelIdx].latches.map((l) => ({ ...l }));
  }

  let state = 'start'; // 'start' | 'playing' | 'won' | 'lost'
  let time = 0;
  let hazardTime = 0; // Starts counting after tutorial latch is tripped
  let tutorialComplete = false;
  let score = 0;
  let feedbackText = '';
  let feedbackTimer = 0;
  let lastFrame = 0;

  // Lightweight Web Audio cues (unlocked only after user input)
  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctor();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playCue(type) {
    if (muted) return;
    const ctxAudio = ensureAudio();
    if (!ctxAudio) return;
    const now = ctxAudio.currentTime;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.connect(gain);
    gain.connect(ctxAudio.destination);

    if (type === 'valid') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.11);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'warning') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(175, now + 0.16);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'complete') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.1);
      osc.frequency.setValueAtTime(784, now + 0.2);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.34);
    }
  }

  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      muted = !muted;
      muteBtn.textContent = muted ? 'Sound: MUTED' : 'Sound: ON';
      muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    });
  }

  // High-pressure thermal surge cycle (Level 2 only; limits stored in LEVELS[i].surgeConfig)
  const DEFAULT_SURGE = { idleDuration: 3.2, warningDuration: 1.6, activeDuration: 1.8, heatDriftRate: 14 };
  let surge = { phase: 'idle', timer: DEFAULT_SURGE.idleDuration, cycleCount: 0 };

  function getSurgeConfig() {
    return LEVELS[currentLevelIdx].surgeConfig || DEFAULT_SURGE;
  }
  let temp = 40;
  let bridges = createBridges();
  let cornices = createCornices();
  let latches = createLatches();
  let particles = [];
  let pathHistory = [];
  let echo = { active: false, x: 0, y: 0, w: 22, h: 32 };

  const player = {
    x: 42,
    y: 416,
    w: 22,
    h: 32,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
  };

  function resetGame(levelIdx = currentLevelIdx) {
    currentLevelIdx = levelIdx;
    const cfg = LEVELS[currentLevelIdx];
    staticPlatforms = cfg.staticPlatforms;
    beacon = { ...cfg.beacon };

    time = 0;
    hazardTime = 0;
    tutorialComplete = !cfg.tutorialEnabled;
    score = 0;
    feedbackText = '';
    feedbackTimer = 0;
    const sc = getSurgeConfig();
    surge = { phase: 'idle', timer: sc.idleDuration, cycleCount: 0 };
    temp = cfg.startTemp;
    bridges = createBridges();
    cornices = createCornices();
    latches = createLatches();
    beacon.state = 'idle';
    particles = [];
    pathHistory = [];
    echo = { active: false, x: -100, y: -100, w: 22, h: 32 };
    clearHeldInput();

    player.x = cfg.spawn.x;
    player.y = cfg.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;
    player.facing = 1;

    updateHud();
  }

  function startGame(levelIdx = currentLevelIdx) {
    ensureAudio();
    resetGame(levelIdx);
    syncLevelSelectorUI();
    state = 'playing';
    startOverlay.classList.remove('visible');
    endOverlay.classList.remove('visible');
    if (nextLevelBtn) nextLevelBtn.style.display = 'none';
  }

  function endGame(won, reason) {
    // Guard: ensure only one result can ever appear per run
    if (state !== 'playing') return;
    state = won ? 'won' : 'lost';
    const hasNext = won && currentLevelIdx < LEVELS.length - 1;
    if (won) markLevelCleared(LEVELS[currentLevelIdx].id);
    syncLevelSelectorUI();
    endEyebrow.textContent = won ? `LEVEL ${LEVELS[currentLevelIdx].id} COMPLETE` : 'SIGNAL LOST';
    endTitle.textContent = hasNext ? 'Tutorial Cleared!' : won ? 'Summit Reached!' : 'Claimed by the Glacier';
    endMessage.textContent = reason;
    if (nextLevelBtn) nextLevelBtn.style.display = hasNext ? 'inline-flex' : 'none';
    if (retryBtn) {
      retryBtn.textContent = won && !hasNext ? 'Play Again' : 'Retry Stage';
    }
    endOverlay.classList.add('visible');
  }

  startBtn.addEventListener('click', () => startGame(0));
  retryBtn.addEventListener('click', () => {
    const isFinalWin = state === 'won' && currentLevelIdx === LEVELS.length - 1;
    startGame(isFinalWin ? 0 : currentLevelIdx);
  });
  quickRetryBtn.addEventListener('click', () => startGame(currentLevelIdx));
  if (nextLevelBtn) {
    nextLevelBtn.addEventListener('click', () => startGame(currentLevelIdx + 1));
  }
  if (levelSelect) {
    levelSelect.addEventListener('change', (e) => {
      const idx = parseInt(e.target.value, 10);
      if (Number.isFinite(idx) && idx >= 0 && idx < LEVELS.length) {
        if (state === 'start') {
          resetGame(idx);
          syncLevelSelectorUI();
        } else {
          startGame(idx);
        }
      }
    });
  }
  levelButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.level, 10);
      if (Number.isFinite(idx) && idx >= 0 && idx < LEVELS.length) {
        resetGame(idx);
        syncLevelSelectorUI();
      }
    });
  });
  syncLevelSelectorUI();
  coolBtn.addEventListener('click', () => dispatchThermalAction('cool'));
  heatBtn.addEventListener('click', () => dispatchThermalAction('heat'));

  // Logical pointer state mapped through canvas.getBoundingClientRect()
  const pointer = { active: false, down: false, x: 0, y: 0 };
  const heatGauge = { x: 24, y: 18, w: 210, h: 16 };

  function mapPointerToCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? W / rect.width : 1;
    const scaleY = rect.height > 0 ? H / rect.height : 1;
    return {
      x: Math.max(0, Math.min(W, (e.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(H, (e.clientY - rect.top) * scaleY)),
    };
  }

  function applyHeatFromGauge(px) {
    const t = Math.max(0, Math.min(1, (px - heatGauge.x) / heatGauge.w));
    temp = TEMP_MIN + t * (TEMP_MAX - TEMP_MIN);
  }

  function isInHeatGauge(px, py) {
    return (
      px >= heatGauge.x - 10 &&
      px <= heatGauge.x + heatGauge.w + 10 &&
      py >= heatGauge.y - 12 &&
      py <= heatGauge.y + heatGauge.h + 14
    );
  }

  canvas.addEventListener('pointermove', (e) => {
    const p = mapPointerToCanvas(e);
    pointer.active = true;
    pointer.x = p.x;
    pointer.y = p.y;
    if (hudPointer) {
      hudPointer.textContent = `${Math.round(p.x)},${Math.round(p.y)}`;
    }
    if (pointer.down && state === 'playing') {
      applyHeatFromGauge(p.x);
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    const p = mapPointerToCanvas(e);
    pointer.active = true;
    pointer.down = true;
    pointer.x = p.x;
    pointer.y = p.y;
    if (state === 'playing' && isInHeatGauge(p.x, p.y)) {
      applyHeatFromGauge(p.x);
    } else if (state === 'playing') {
      // Clicking near a bridge snaps heat toward that bridge's flatTemp
      for (const b of bridges) {
        const midX = (b.x1 + b.x2) / 2;
        if (Math.hypot(p.x - midX, p.y - b.y) < 70) {
          temp = b.flatTemp;
          spawnParticles(midX, b.y, '#67dcff', 10);
          break;
        }
      }
    }
  });

  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  canvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    if (hudPointer) hudPointer.textContent = '---,---';
  });

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        color,
        r: 2 + Math.random() * 2.5,
      });
    }
  }

  function updateHud() {
    // Freeze readout once run completes (won or lost)
    if (state === 'won' || state === 'lost') {
      if (hudStage) {
        hudStage.textContent = state === 'won' ? 'COMPLETE' : 'FAILED';
        hudStage.style.color = state === 'won' ? '#5be49b' : '#ff5d73';
      }
      return;
    }

    if (hudStage) {
      const lvl = LEVELS[currentLevelIdx];
      hudStage.textContent = tutorialComplete ? `${lvl.label} · LIVE` : `${lvl.label} · TUTORIAL`;
      hudStage.style.color = tutorialComplete ? '#ffe066' : '#67dcff';
    }
    if (hudLevelLabel) hudLevelLabel.textContent = LEVELS[currentLevelIdx].label;

    const rounded = Math.round(temp);
    hudTemp.textContent = `${rounded}°C`;
    hudTemp.style.color = temp > 72 ? '#ff9c42' : temp < 35 ? '#67dcff' : '#eaf6ff';

    const done = latches.filter((l) => l.tripped).length;
    hudLatches.textContent = `${done} / ${latches.length}`;
    hudLatches.style.color = done === latches.length ? '#5be49b' : '#eaf6ff';

    if (hudScore) hudScore.textContent = `${score}`;
    if (hudTime) hudTime.textContent = `${time.toFixed(1)}s`;

    const remaining = Math.max(0, ECHO_DELAY - hazardTime);
    if (!tutorialComplete) {
      hudEcho.textContent = 'STANDBY';
      hudEcho.style.color = '#8fb3cf';
    } else if (echo.active) {
      hudEcho.textContent = 'ACTIVE';
      hudEcho.style.color = '#ff5d73';
    } else {
      hudEcho.textContent = `${remaining.toFixed(1)}s`;
      hudEcho.style.color = '#ffe066';
    }
  }

  function getActiveSolidRects() {
    const rects = staticPlatforms.slice();

    for (const c of cornices) {
      if (c.state === 'intact' || c.state === 'cracking') {
        rects.push({ x: c.x, y: c.y, w: c.w, h: c.h, isCornice: true, cornice: c });
      }
    }

    // Bimetallic bridges provide solid footing when bent close to flat
    for (const b of bridges) {
      const diff = Math.abs(temp - b.flatTemp);
      if (diff <= b.tolerance) {
        const yOff = b.sag * 0.35;
        rects.push({ x: b.x1, y: b.y + yOff - 6, w: b.x2 - b.x1, h: 12, isBridge: true });
      }
    }

    return rects;
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function update(dt) {
    // Update ambient snow regardless of state
    for (const s of snowflakes) {
      s.x += s.drift * dt;
      s.y += s.speed * dt;
      if (s.y > H + 6) {
        s.y = -6;
        s.x = Math.random() * W;
      }
      if (s.x < -10) s.x = W + 10;
      if (s.x > W + 10) s.x = -10;
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state !== 'playing') return;

    time += dt;

    // Level 2 high-pressure thermal surge cycle (warning -> active -> recovery)
    const activeConstraints = LEVELS[currentLevelIdx].constraints || {};
    if (activeConstraints.thermalSurge) {
      const sc = getSurgeConfig();
      surge.timer -= dt;
      if (surge.phase === 'active') {
        temp = Math.min(TEMP_MAX, temp + sc.heatDriftRate * dt);
      }
      if (surge.timer <= 0) {
        if (surge.phase === 'idle') {
          surge.phase = 'warning';
          surge.timer = sc.warningDuration;
          playCue('warning');
        } else if (surge.phase === 'warning') {
          surge.phase = 'active';
          surge.timer = sc.activeDuration;
          surge.cycleCount += 1;
        } else {
          surge.phase = 'idle';
          surge.timer = sc.idleDuration;
        }
      }
    }

    // Update bridge bend curvature, deflected tip position, and interactive visual state
    for (const b of bridges) {
      const targetSag = (temp - b.flatTemp) * 0.95;
      if (prefersReducedMotion) {
        b.sag = targetSag;
      } else {
        b.sag += (targetSag - b.sag) * Math.min(1, dt * 8);
      }
      const midX = (b.x1 + b.x2) / 2;
      b.tipX = b.x2;
      b.tipY = b.y + b.sag * 0.65;
      const aligned = Math.abs(temp - b.flatTemp) <= b.tolerance;
      const hovered = pointer.active && Math.hypot(pointer.x - midX, pointer.y - b.y) < 70;
      if (aligned) b.state = 'completed';
      else if (hovered) b.state = 'selected';
      else b.state = 'idle';
    }

    // Horizontal input
    let move = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) move -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) move += 1;
    player.vx = move * MOVE_SPEED;
    if (move !== 0) player.facing = move;

    // Jump
    if ((keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW')) && player.onGround) {
      player.vy = JUMP_VEL;
      player.onGround = false;
      spawnParticles(player.x + player.w / 2, player.y + player.h, '#d6f1ff', 6);
    }

    // Gravity
    player.vy = Math.min(820, player.vy + GRAVITY * dt);

    const solids = getActiveSolidRects();

    // Move X & resolve
    player.x += player.vx * dt;
    player.x = Math.max(0, Math.min(W - player.w, player.x));
    for (const r of solids) {
      if (overlap(player, r)) {
        if (player.vx > 0) player.x = r.x - player.w;
        else if (player.vx < 0) player.x = r.x + r.w;
      }
    }

    // Move Y & resolve
    player.y += player.vy * dt;
    player.onGround = false;
    for (const r of solids) {
      if (overlap(player, r)) {
        if (player.vy > 0) {
          player.y = r.y - player.h;
          player.vy = 0;
          player.onGround = true;
          if (tutorialComplete && r.isCornice && r.cornice.state === 'intact') {
            r.cornice.state = 'cracking';
            r.cornice.timer = 0.72;
          }
        } else if (player.vy < 0) {
          player.y = r.y + r.h;
          player.vy = 0;
        }
      }
    }

    // Update shearing snow cornices (including horizontal patrol in Level 2)
    for (const c of cornices) {
      if (c.vx && (c.state === 'intact' || c.state === 'cracking')) {
        c.x += c.vx * dt;
        if (c.x <= c.minX) {
          c.x = c.minX;
          c.vx = Math.abs(c.vx);
        } else if (c.x >= c.maxX) {
          c.x = c.maxX;
          c.vx = -Math.abs(c.vx);
        }
      }
      if (c.state === 'cracking') {
        c.uiState = 'selected';
        c.timer -= dt;
        if (c.timer <= 0) {
          c.state = 'falling';
          c.uiState = 'completed';
          c.fallY = c.y;
          c.vy = 40;
          c.respawn = 4.2;
          spawnParticles(c.x + c.w / 2, c.y + c.h / 2, '#eaf6ff', 10);
        }
      } else if (c.state === 'falling') {
        c.uiState = 'completed';
        c.vy += 900 * dt;
        c.fallY += c.vy * dt;
        c.respawn -= dt;
        if (c.respawn <= 0) {
          c.state = 'intact';
          c.uiState = 'idle';
          c.timer = 0;
          c.fallY = c.initialY;
          c.vy = 0;
        }
      } else {
        c.uiState = 'idle';
      }
    }

    // Check crevasse fall
    if (player.y > H + 40) {
      endGame(false, 'You slipped into the glacial crevasse. Adjust the bimetallic heat to bridge the gap.');
      return;
    }

    // Record player path for 3-second trailing echo hazard (only after tutorial latch)
    if (tutorialComplete) {
      hazardTime += dt;
      pathHistory.push({ t: hazardTime, x: player.x, y: player.y });
      const echoTime = hazardTime - ECHO_DELAY;
      if (echoTime >= 0) {
        echo.active = true;
        while (pathHistory.length > 1 && pathHistory[1].t <= echoTime) {
          pathHistory.shift();
        }
        echo.x = pathHistory[0].x;
        echo.y = pathHistory[0].y;

        // Shadow echo collision
        if (overlap(player, echo)) {
          spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#ff5d73', 18);
          endGame(false, 'Your 3-second shadow echo retraced your steps and caught you.');
          return;
        }
      }
    }

    // Circuit latches: trip ONLY on direct contact inside target heat interval
    // Level 2 enforces separate constraints.strictOrderedLatches (must trip 1 -> 2 -> 3 in order)
    const lvlConstraints = LEVELS[currentLevelIdx].constraints || {};
    const nextExpectedIdx = latches.findIndex((item) => !item.tripped);
    for (let i = 0; i < latches.length; i++) {
      const l = latches[i];
      l.pulse += dt * 4;
      if (l.tripped) {
        l.state = 'completed';
        continue;
      }
      const contactBox = { x: l.x - l.radius, y: l.y - l.radius, w: l.radius * 2, h: l.radius * 2 };
      const touching = overlap(player, contactBox);
      const inTemp = Math.abs(temp - l.targetTemp) <= l.tolerance;
      const outOfOrder = Boolean(lvlConstraints.strictOrderedLatches && i !== nextExpectedIdx);
      const hovered = pointer.active && Math.hypot(pointer.x - l.x, pointer.y - l.y) < 32;
      l.state = (!outOfOrder && (inTemp || hovered)) ? 'selected' : 'idle';
      if (l.invalidTimer > 0) l.invalidTimer -= dt;
      if (touching && outOfOrder) {
        if (l.invalidTimer <= 0) playCue('warning');
        l.invalidTimer = 0.35;
        feedbackText = `Sequence locked! Trip Latch ${nextExpectedIdx + 1} (${latches[nextExpectedIdx].targetTemp}°C) first.`;
        feedbackTimer = 1.1;
      } else if (touching && inTemp) {
        l.tripped = true;
        l.state = 'completed';
        l.invalidTimer = 0;
        score += 100;
        playCue('valid');
        spawnParticles(l.x, l.y, '#5be49b', 18);
        if (i === 0 && !tutorialComplete) {
          tutorialComplete = true;
          hazardTime = 0;
          pathHistory = [];
          feedbackText = `Latch 1 tripped at ${Math.round(temp)}°C! Hazards active.`;
          feedbackTimer = 2.6;
        } else {
          feedbackText = `Latch ${i + 1} tripped at ${Math.round(temp)}°C!`;
          feedbackTimer = 1.8;
        }
      } else if (touching && !inTemp) {
        l.invalidTimer = 0.35;
        feedbackText = `Heat ${Math.round(temp)}°C — need ${l.targetTemp}°C (±${l.tolerance}°C)`;
        feedbackTimer = 0.6;
      }
    }

    if (feedbackTimer > 0) feedbackTimer -= dt;

    // Final victory check: require every mandatory condition
    const allTripped = latches.every((l) => l.tripped && l.state === 'completed');
    beacon.state = allTripped ? 'selected' : 'idle';
    if (overlap(player, beacon)) {
      if (allTripped) {
        beacon.state = 'completed';
        score += 200;
        if (hudScore) hudScore.textContent = `${score}`;
        if (hudTime) hudTime.textContent = `${time.toFixed(1)}s`;
        spawnParticles(beacon.x + beacon.w / 2, beacon.y + beacon.h / 2, '#67dcff', 28);
        playCue('complete');
        endGame(true, `Level ${LEVELS[currentLevelIdx].id} cleared! All 3 circuit latches tripped in ${time.toFixed(1)}s. Score: ${score}.`);
        updateHud();
        return;
      } else {
        const remaining = latches.filter((l) => !l.tripped).length;
        feedbackText = `Beacon locked — ${remaining} latch${remaining > 1 ? 'es' : ''} remaining!`;
        feedbackTimer = 0.8;
      }
    }

    updateHud();
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#071426');
    sky.addColorStop(0.55, '#0e2947');
    sky.addColorStop(1, '#123654');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Subtle aurora band
    const aurora = ctx.createLinearGradient(0, 40, W, 160);
    aurora.addColorStop(0, 'rgba(77, 208, 255, 0)');
    aurora.addColorStop(0.35, 'rgba(77, 208, 255, 0.12)');
    aurora.addColorStop(0.65, 'rgba(91, 228, 155, 0.1)');
    aurora.addColorStop(1, 'rgba(77, 208, 255, 0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 30, W, 140);

    // Distant alpine peaks
    ctx.fillStyle = '#0a1f36';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 290);
    ctx.lineTo(130, 175);
    ctx.lineTo(270, 285);
    ctx.lineTo(420, 140);
    ctx.lineTo(590, 270);
    ctx.lineTo(740, 155);
    ctx.lineTo(900, 250);
    ctx.lineTo(W, 210);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Closer ice ridges
    ctx.fillStyle = '#0d2b49';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 350);
    ctx.lineTo(180, 255);
    ctx.lineTo(360, 340);
    ctx.lineTo(520, 240);
    ctx.lineTo(700, 330);
    ctx.lineTo(860, 255);
    ctx.lineTo(W, 315);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Subtle atmospheric mist to separate background from foreground playfield
    const mist = ctx.createLinearGradient(0, 260, 0, H);
    mist.addColorStop(0, 'rgba(12, 34, 58, 0)');
    mist.addColorStop(1, 'rgba(12, 34, 58, 0.42)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 260, W, H - 260);

    // Falling snow (subtle low-contrast background layer)
    ctx.fillStyle = 'rgba(200, 228, 245, 0.35)';
    for (const s of snowflakes) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlatforms() {
    for (const p of staticPlatforms) {
      const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      grad.addColorStop(0, '#a8e1ff');
      grad.addColorStop(0.16, '#468bb8');
      grad.addColorStop(1, '#103252');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Snow cap
      ctx.fillStyle = '#eef8ff';
      ctx.fillRect(p.x, p.y, p.w, 6);
    }
  }

  function drawCornices() {
    for (const c of cornices) {
      if (c.state === 'falling' && c.fallY > H + 40) continue;
      const shake = c.state === 'cracking' ? Math.sin(time * 55) * 2.5 : 0;
      const y = c.state === 'falling' ? c.fallY : c.y;
      const x = c.x + shake;

      ctx.save();
      ctx.fillStyle = c.state === 'cracking' ? '#ffd9c2' : '#d8f0ff';
      ctx.fillRect(x, y, c.w, c.h);

      // Icicle teeth
      ctx.fillStyle = '#9cd2f5';
      for (let ix = x + 6; ix < x + c.w - 6; ix += 14) {
        ctx.beginPath();
        ctx.moveTo(ix, y + c.h);
        ctx.lineTo(ix + 5, y + c.h + 8);
        ctx.lineTo(ix + 10, y + c.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBridges() {
    for (const b of bridges) {
      const diff = Math.abs(temp - b.flatTemp);
      const aligned = diff <= b.tolerance;
      const midX = (b.x1 + b.x2) / 2;
      const midY = b.y + b.sag;

      const tipY = typeof b.tipY === 'number' ? b.tipY : b.y;

      // Top metal (brass / thermal amber)
      ctx.lineWidth = 6;
      ctx.strokeStyle = aligned ? '#5be49b' : temp > b.flatTemp ? '#ff9c42' : '#52b8ff';
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y - 3);
      ctx.quadraticCurveTo(midX, midY - 3, b.x2, tipY - 3);
      ctx.stroke();

      // Bottom metal (steel)
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#9cb6cc';
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y + 3);
      ctx.quadraticCurveTo(midX, midY + 3, b.x2, tipY + 3);
      ctx.stroke();

      // Anchor rivet (fixed left) and deflected tip indicator (right)
      ctx.fillStyle = b.state === 'selected' ? '#ffe066' : '#e6f4ff';
      ctx.beginPath();
      ctx.arc(b.x1, b.y, 4.5, 0, Math.PI * 2);
      ctx.arc(b.x2, tipY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Distinct success outline when aligned or selection halo when hovered
      if (b.state === 'completed') {
        ctx.save();
        ctx.strokeStyle = 'rgba(91, 228, 155, 0.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x1 - 3, b.y + b.sag * 0.35 - 9, b.x2 - b.x1 + 6, 18);
        ctx.restore();
      } else if (b.state === 'selected') {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x1 - 4, b.y - 14, b.x2 - b.x1 + 8, 28);
        ctx.restore();
      }

      // Target temp label
      ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = b.state === 'completed' ? '#5be49b' : b.state === 'selected' ? '#ffe066' : '#b7d7ee';
      ctx.fillText(b.state === 'completed' ? `${b.flatTemp}°C READY` : `${b.flatTemp}°C`, midX, b.y + 26);
    }
  }

  function drawLatches() {
    for (const l of latches) {
      const inTemp = Math.abs(temp - l.targetTemp) <= l.tolerance;
      const isInvalid = l.invalidTimer > 0;
      const jitterX = isInvalid && !prefersReducedMotion ? Math.sin(time * 75) * 3 : 0;
      ctx.save();
      ctx.translate(l.x + jitterX, l.y);

      // Success outline (completed) / invalid flash / ready pulse
      if (l.tripped) {
        ctx.strokeStyle = '#5be49b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, l.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isInvalid) {
        ctx.strokeStyle = '#ff5d73';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, l.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
      } else if (inTemp) {
        const pulseR = prefersReducedMotion ? 19 : 18 + Math.sin(l.pulse) * 4;
        ctx.strokeStyle = 'rgba(91, 228, 155, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Latch body
      ctx.fillStyle = l.tripped ? '#5be49b' : isInvalid ? '#ff5d73' : inTemp ? '#ffe066' : '#2c4c6b';
      ctx.strokeStyle = '#eaf6ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, l.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Target temp tag
      ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = l.tripped ? '#5be49b' : '#eaf6ff';
      ctx.fillText(l.tripped ? 'TRIPPED' : `${l.targetTemp}°C`, 0, -19);
      ctx.restore();
    }
  }

  function drawBeacon() {
    const unlocked = latches.every((l) => l.tripped);
    ctx.save();
    ctx.fillStyle = unlocked ? '#5be49b' : '#3a5570';
    ctx.fillRect(beacon.x + 12, beacon.y + 8, 8, beacon.h - 8);
    ctx.beginPath();
    ctx.arc(beacon.x + 16, beacon.y + 8, 10, 0, Math.PI * 2);
    ctx.fill();

    if (unlocked) {
      ctx.strokeStyle = 'rgba(91, 228, 155, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(beacon.x + 16, beacon.y + 8, 18 + Math.sin(time * 5) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = unlocked ? '#5be49b' : '#8fb3cf';
    ctx.fillText(unlocked ? 'EXIT' : 'LOCKED', beacon.x + 16, beacon.y - 10);
    ctx.restore();
  }

  function drawEcho() {
    if (!echo.active) return;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 66, 98, 0.42)';
    ctx.strokeStyle = '#ff5d73';
    ctx.lineWidth = 2;
    ctx.fillRect(echo.x, echo.y, echo.w, echo.h);
    ctx.strokeRect(echo.x, echo.y, echo.w, echo.h);
    ctx.font = 'bold 9px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8fa0';
    ctx.fillText('ECHO', echo.x + echo.w / 2, echo.y - 6);
    ctx.restore();
  }

  function drawPlayer() {
    ctx.save();
    // Thermal backpack glow
    ctx.fillStyle = temp > 72 ? '#ff9c42' : temp < 35 ? '#4dd0ff' : '#dceeff';
    const packX = player.facing >= 0 ? player.x - 5 : player.x + player.w - 1;
    ctx.fillRect(packX, player.y + 8, 6, 16);

    // Body
    ctx.fillStyle = '#f2fbff';
    ctx.fillRect(player.x, player.y, player.w, player.h);

    // Visor
    ctx.fillStyle = '#0e2947';
    const visorX = player.facing >= 0 ? player.x + 10 : player.x + 2;
    ctx.fillRect(visorX, player.y + 6, 10, 7);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHeatGauge() {
    const { x, y, w, h } = heatGauge;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 20, 38, 0.72)';
    ctx.strokeStyle = 'rgba(154, 212, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.fillRect(x - 6, y - 6, w + 12, h + 24);
    ctx.strokeRect(x - 6, y - 6, w + 12, h + 24);

    // Thermal gradient bar
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#4dd0ff');
    grad.addColorStop(0.55, '#5be49b');
    grad.addColorStop(1, '#ff9c42');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Latch threshold ticks
    for (const target of [30, 65, 90]) {
      const tx = x + ((target - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * w;
      ctx.fillStyle = '#071426';
      ctx.fillRect(tx - 1, y, 2, h);
    }

    // Current temp marker
    const mx = x + ((temp - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * w;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - 2, y - 3, 4, h + 6);

    ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe8fb';
    ctx.fillText('THERMAL DIAL (CLICK/DRAG)', x, y + h + 13);
    ctx.restore();
  }

  function drawPointerReticle() {
    if (!pointer.active || state !== 'playing') return;
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 220, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 7, 0, Math.PI * 2);
    ctx.moveTo(pointer.x - 11, pointer.y);
    ctx.lineTo(pointer.x + 11, pointer.y);
    ctx.moveTo(pointer.x, pointer.y - 11);
    ctx.lineTo(pointer.x, pointer.y + 11);
    ctx.stroke();
    ctx.restore();
  }

  function drawTutorialHint() {
    if (tutorialComplete || state !== 'playing') return;
    const hintX = 265;
    const hintY = 236;
    ctx.save();
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    const text = 'Hold Q/E or click gauge → 30°C to trip latch';
    const padX = 10;
    const boxW = ctx.measureText(text).width + padX * 2;
    const boxH = 26;
    const bx = hintX - boxW / 2;
    const by = hintY - boxH / 2;

    ctx.fillStyle = 'rgba(7, 20, 38, 0.88)';
    ctx.strokeStyle = '#67dcff';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.fillStyle = '#eaf6ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, hintX, hintY + 0.5);
    ctx.restore();
  }

  function drawFeedbackToast() {
    if (feedbackTimer <= 0 || !feedbackText || state !== 'playing') return;
    ctx.save();
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    const padX = 12;
    const boxW = ctx.measureText(feedbackText).width + padX * 2;
    const bx = W / 2 - boxW / 2;
    const by = 20;
    ctx.fillStyle = 'rgba(7, 20, 38, 0.9)';
    ctx.strokeStyle = '#5be49b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, by, boxW, 28);
    ctx.strokeRect(bx, by, boxW, 28);
    ctx.fillStyle = '#eaf6ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(feedbackText, W / 2, by + 14);
    ctx.restore();
  }

  function drawSurgeOverlay() {
    const activeConstraints = LEVELS[currentLevelIdx].constraints || {};
    if (!activeConstraints.thermalSurge || state !== 'playing') return;

    ctx.save();
    if (surge.phase === 'warning') {
      ctx.strokeStyle = 'rgba(255, 196, 66, 0.75)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    } else if (surge.phase === 'active') {
      ctx.fillStyle = 'rgba(255, 93, 115, 0.08)';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255, 93, 115, 0.85)';
      ctx.lineWidth = 5;
      ctx.strokeRect(2.5, 2.5, W - 5, H - 5);
    }

    const sc = getSurgeConfig();
    const label =
      surge.phase === 'warning'
        ? `SURGE WARNING · ${surge.timer.toFixed(1)}s`
        : surge.phase === 'active'
          ? `SURGE ACTIVE (+${sc.heatDriftRate}°C/s) · ${surge.timer.toFixed(1)}s`
          : `RECOVERY · ${surge.timer.toFixed(1)}s`;
    const color =
      surge.phase === 'warning' ? '#ffe066' : surge.phase === 'active' ? '#ff5d73' : '#5be49b';

    ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
    const boxW = ctx.measureText(label).width + 20;
    const bx = W - boxW - 18;
    const by = 18;
    ctx.fillStyle = 'rgba(7, 20, 38, 0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, by, boxW, 24);
    ctx.strokeRect(bx, by, boxW, 24);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + boxW / 2, by + 12.5);
    ctx.restore();
  }

  function draw() {
    drawBackground();
    drawPlatforms();
    drawCornices();
    drawBridges();
    drawLatches();
    drawBeacon();
    drawEcho();
    drawPlayer();
    drawParticles();
    drawTutorialHint();
    drawFeedbackToast();
    drawHeatGauge();
    drawSurgeOverlay();
  }

  // Single requestAnimationFrame loop
  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  updateHud();
  requestAnimationFrame(frame);
})();
