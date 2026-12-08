/**
 * Ruins Mapping – Adventure G0640
 * Main Game Engine, Canvas Renderer, Input & Progression Controller
 */
(function () {
  "use strict";

  const LOGICAL_W = 960;
  const LOGICAL_H = 600;
  const STORAGE_KEY = "ruins_mapping_g0640_save_v1";

  const audio = window.RuinsAudio;
  const LEVELS = window.RuinsLevels;

  // ==================== DOM REFERENCES ====================
  const el = {
    screenMenu: document.getElementById("screen-menu"),
    screenGame: document.getElementById("screen-game"),
    levelsGrid: document.getElementById("levels-grid"),

    btnMenuAudio: document.getElementById("btn-menu-audio"),
    btnResetProgress: document.getElementById("btn-reset-progress"),
    btnBackMenu: document.getElementById("btn-back-menu"),
    btnGameAudio: document.getElementById("btn-game-audio"),
    btnToggleTouch: document.getElementById("btn-toggle-touch"),
    btnPause: document.getElementById("btn-pause"),
    btnRestart: document.getElementById("btn-restart"),

    btnModeSafe: document.getElementById("btn-mode-safe"),
    btnModeDanger: document.getElementById("btn-mode-danger"),
    btnModeErase: document.getElementById("btn-mode-erase"),

    hudLevelBadge: document.getElementById("hud-level-badge"),
    hudLevelName: document.getElementById("hud-level-name"),
    hudScore: document.getElementById("hud-score"),
    hudTimer: document.getElementById("hud-timer"),
    hudTimerPill: document.getElementById("hud-timer-pill"),
    hudLives: document.getElementById("hud-lives"),
    hudHealthFill: document.getElementById("hud-health-fill"),
    hudMarkers: document.getElementById("hud-markers"),
    hintText: document.getElementById("hint-text"),

    canvas: document.getElementById("game-canvas"),
    touchControls: document.getElementById("touch-controls"),

    modalBriefing: document.getElementById("modal-briefing"),
    briefingDifficulty: document.getElementById("briefing-difficulty"),
    briefingTitle: document.getElementById("briefing-title"),
    briefingDesc: document.getElementById("briefing-desc"),
    briefingTips: document.getElementById("briefing-tips"),
    briefingTime: document.getElementById("briefing-time"),
    briefingMarks: document.getElementById("briefing-marks"),
    btnBriefingBack: document.getElementById("btn-briefing-back"),
    btnStartLevel: document.getElementById("btn-start-level"),

    modalPause: document.getElementById("modal-pause"),
    btnResume: document.getElementById("btn-resume"),
    btnPauseRestart: document.getElementById("btn-pause-restart"),
    btnPauseMenu: document.getElementById("btn-pause-menu"),

    modalComplete: document.getElementById("modal-complete"),
    completeTitle: document.getElementById("complete-title"),
    completeSubtitle: document.getElementById("complete-subtitle"),
    completeScore: document.getElementById("complete-score"),
    completeTimeBonus: document.getElementById("complete-time-bonus"),
    completeMarked: document.getElementById("complete-marked"),
    completeLives: document.getElementById("complete-lives"),
    btnCompleteMenu: document.getElementById("btn-complete-menu"),
    btnCompleteReplay: document.getElementById("btn-complete-replay"),
    btnNextLevel: document.getElementById("btn-next-level"),

    modalGameover: document.getElementById("modal-gameover"),
    gameoverReason: document.getElementById("gameover-reason"),
    gameoverScore: document.getElementById("gameover-score"),
    gameoverLevel: document.getElementById("gameover-level"),
    btnGameoverMenu: document.getElementById("btn-gameover-menu"),
    btnGameoverRetry: document.getElementById("btn-gameover-retry"),

    modalVictory: document.getElementById("modal-victory"),
    victoryRank: document.getElementById("victory-rank"),
    victoryTotalScore: document.getElementById("victory-total-score"),
    victoryLevelScore: document.getElementById("victory-level-score"),
    victoryTime: document.getElementById("victory-time"),
    victoryLives: document.getElementById("victory-lives"),
    btnVictoryMenu: document.getElementById("btn-victory-menu"),
    btnVictoryReplay: document.getElementById("btn-victory-replay")
  };

  const ctx = el.canvas.getContext("2d");

  // ==================== PROGRESSION SAVE STATE ====================
  let saveData = loadSaveData();

  function loadSaveData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Math.min(3, Number(parsed.unlockedLevel) || 1)),
          bestScores: parsed.bestScores || {}
        };
      }
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
    return { unlockedLevel: 1, bestScores: {} };
  }

  function persistSaveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    } catch (_) {
      // Ignore
    }
  }

  // ==================== GAME RUNTIME STATE ====================
  const game = {
    screen: "menu", // 'menu' | 'game'
    state: "idle", // 'idle' | 'briefing' | 'playing' | 'paused' | 'complete' | 'gameover' | 'victory'
    levelIndex: 0,
    level: null,
    rows: 0,
    cols: 0,
    tileSize: 48,
    offsetX: 0,
    offsetY: 0,

    tiles: [], // 2D array of tile objects
    startPos: { col: 1, row: 1 },
    exitPos: { col: 1, row: 1 },

    player: {
      x: 1.5,
      y: 1.5,
      vx: 0,
      vy: 0,
      radius: 0.27,
      facingX: 1,
      facingY: 0,
      walkPhase: 0,
      stepTimer: 0,
      invulnTimer: 0,
      hurtFlash: 0,
      lastSafeX: 1.5,
      lastSafeY: 1.5
    },

    score: 0,
    campaignScores: {},
    timeLeft: 120,
    lives: 3,
    hp: 100,
    markersLeft: Infinity,
    safeTilesMarkedCount: 0,
    brushMode: "safe", // 'safe' | 'danger' | 'erase'

    rocks: [],
    movers: [],
    particles: [],
    floatingTexts: [],
    torches: [],

    shakeTimer: 0,
    shakeIntensity: 0,
    globalTime: 0,
    hoverTile: null,

    keys: Object.create(null),
    touchDir: { up: false, down: false, left: false, right: false }
  };

  let lastFrameTime = 0;
  let rafId = null;

  // ==================== LEVEL SELECTION MENU ====================
  function renderLevelMenu() {
    el.levelsGrid.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const unlocked = lvl.id <= saveData.unlockedLevel;
      const best = saveData.bestScores[lvl.id] || 0;
      const card = document.createElement("article");
      card.className = `level-card ${unlocked ? "unlocked" : "locked"}`;

      const markerText = lvl.maxMarkers === Infinity ? "∞ Marks" : `${lvl.maxMarkers} Marks`;
      const statusText = unlocked
        ? best > 0
          ? "★ Completed"
          : "🔓 Unlocked"
        : "🔒 Complete Level " + (lvl.id - 1);

      card.innerHTML = `
        <div class="level-card-top">
          <span class="diff-pill ${lvl.difficultyClass}">Level ${lvl.id} • ${lvl.difficulty}</span>
          <span class="level-status-badge">${statusText}</span>
        </div>
        <h2>${lvl.name}</h2>
        <p>${lvl.description}</p>
        <div class="level-specs">
          <span>⏱ ${lvl.timeLimit}s</span>
          <span>🗺 ${markerText}</span>
          <span>📐 ${lvl.grid[0].length}×${lvl.grid.length}</span>
        </div>
        <div class="level-card-footer">
          <span class="best-score">${best > 0 ? "Best: " + best + " pts" : "Not cleared yet"}</span>
          <button class="btn ${unlocked ? "btn-primary" : "btn-ghost"} btn-play-level" type="button" ${
            unlocked ? "" : "disabled"
          }>
            ${unlocked ? "Play Level " + lvl.id + " ▶" : "Locked"}
          </button>
        </div>
      `;

      const playBtn = card.querySelector(".btn-play-level");
      if (unlocked && playBtn) {
        playBtn.addEventListener("click", () => {
          audio.playClick();
          openLevel(idx, true);
        });
      }
      el.levelsGrid.appendChild(card);
    });
  }

  function showScreen(name) {
    game.screen = name;
    el.screenMenu.classList.toggle("active", name === "menu");
    el.screenGame.classList.toggle("active", name === "game");
    if (name === "menu") {
      audio.stopMusic();
      renderLevelMenu();
    }
  }

  // ==================== LEVEL LOADING & RESET ====================
  function openLevel(levelIndex, showBriefing = true) {
    game.levelIndex = levelIndex;
    const lvl = LEVELS[levelIndex];
    game.level = lvl;

    game.rows = lvl.grid.length;
    game.cols = lvl.grid[0].length;
    game.tileSize = lvl.tileSize;
    game.offsetX = Math.floor((LOGICAL_W - game.cols * game.tileSize) / 2);
    game.offsetY = Math.floor((LOGICAL_H - game.rows * game.tileSize) / 2);

    game.tiles = [];
    game.torches = [];

    for (let r = 0; r < game.rows; r++) {
      const rowArr = [];
      for (let c = 0; c < game.cols; c++) {
        const ch = lvl.grid[r][c];
        if (ch === "S") game.startPos = { col: c, row: r };
        if (ch === "E") game.exitPos = { col: c, row: r };

        const tile = {
          col: c,
          row: r,
          type: ch, // '#', '.', 'S', 'E', 'X', 'H', 'C', 'G', 'M'
          mark: ch === "X" ? "danger" : null, // null | 'safe' | 'danger'
          revealed: ch === "X",
          traversedBonus: false,
          collected: false,
          // Collapsing tile properties
          collapseState: "solid", // 'solid' | 'shaking' | 'collapsed'
          collapseTimer: 0,
          reinforced: false
        };
        rowArr.push(tile);

        // Decorative wall torches on selected walls
        if (ch === "#" && (r + c) % 7 === 0 && r > 0 && r < game.rows - 1) {
          game.torches.push({ col: c, row: r, phase: Math.random() * Math.PI * 2 });
        }
      }
      game.tiles.push(rowArr);
    }

    game.player = {
      x: game.startPos.col + 0.5,
      y: game.startPos.row + 0.5,
      vx: 0,
      vy: 0,
      radius: 0.27,
      facingX: 1,
      facingY: 0,
      walkPhase: 0,
      stepTimer: 0,
      invulnTimer: 0,
      hurtFlash: 0,
      lastSafeX: game.startPos.col + 0.5,
      lastSafeY: game.startPos.row + 0.5
    };

    game.score = 0;
    game.timeLeft = lvl.timeLimit;
    game.lives = 3;
    game.hp = 100;
    game.markersLeft = lvl.maxMarkers;
    game.safeTilesMarkedCount = 0;
    game.particles = [];
    game.floatingTexts = [];
    game.shakeTimer = 0;
    game.hoverTile = null;
    setBrushMode("safe");

    // Initialize falling rock spawners
    game.rocks = lvl.rockSpawners.map((sp) => ({
      col: sp.col,
      row: sp.row,
      interval: sp.interval,
      warningTime: sp.warningTime,
      timer: sp.phase,
      state: "cooldown", // 'cooldown' | 'warning' | 'impact'
      impactTimer: 0,
      warnedAudio: false
    }));

    // Initialize moving obstacles
    game.movers = lvl.movers.map((m) => ({
      ...m,
      t: m.phase,
      x: m.x1 + 0.5,
      y: m.y1 + 0.5,
      angle: 0
    }));

    hideAllModals();
    showScreen("game");
    updateHUD();
    el.hintText.textContent = lvl.hint;
    audio.setUrgent(false);

    if (showBriefing) {
      showBriefingModal(lvl);
    } else {
      startPlaying();
    }
  }

  function hideAllModals() {
    el.modalBriefing.classList.add("hidden");
    el.modalPause.classList.add("hidden");
    el.modalComplete.classList.add("hidden");
    el.modalGameover.classList.add("hidden");
    el.modalVictory.classList.add("hidden");
  }

  function showBriefingModal(lvl) {
    game.state = "briefing";
    el.briefingDifficulty.textContent = `${lvl.difficulty.toUpperCase()} • LEVEL ${lvl.id} OF ${LEVELS.length}`;
    el.briefingTitle.textContent = lvl.name;
    el.briefingDesc.textContent = lvl.description;
    el.briefingTime.textContent = `${lvl.timeLimit}s`;
    el.briefingMarks.textContent = lvl.maxMarkers === Infinity ? "Unlimited" : `${lvl.maxMarkers} Marks`;

    el.briefingTips.innerHTML = "";
    lvl.tips.forEach((tip) => {
      const li = document.createElement("li");
      li.textContent = tip;
      el.briefingTips.appendChild(li);
    });

    el.modalBriefing.classList.remove("hidden");
  }

  function startPlaying() {
    hideAllModals();
    game.state = "playing";
    audio.startMusic(game.level.id);
    updatePauseButtonUI();
  }

  function pauseGame() {
    if (game.state !== "playing") return;
    game.state = "paused";
    el.modalPause.classList.remove("hidden");
    updatePauseButtonUI();
  }

  function resumeGame() {
    if (game.state !== "paused") return;
    hideAllModals();
    game.state = "playing";
    updatePauseButtonUI();
  }

  function updatePauseButtonUI() {
    el.btnPause.textContent = game.state === "paused" ? "▶ Resume" : "⏸ Pause";
  }

  function setBrushMode(mode) {
    game.brushMode = mode;
    el.btnModeSafe.className = "mode-btn" + (mode === "safe" ? " active-safe" : "");
    el.btnModeDanger.className = "mode-btn" + (mode === "danger" ? " active-danger" : "");
    el.btnModeErase.className = "mode-btn" + (mode === "erase" ? " active-erase" : "");
  }

  // ==================== HUD SYNC ====================
  function updateHUD() {
    if (!game.level) return;
    el.hudLevelBadge.textContent = `LEVEL ${game.level.id}`;
    el.hudLevelName.textContent = game.level.name;
    el.hudScore.textContent = String(game.score);

    const secs = Math.max(0, Math.ceil(game.timeLeft));
    const mm = String(Math.floor(secs / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");
    el.hudTimer.textContent = `${mm}:${ss}`;
    const isUrgent = secs <= 15 && game.state === "playing";
    el.hudTimerPill.classList.toggle("urgent", isUrgent);
    audio.setUrgent(isUrgent);

    el.hudLives.textContent = "♥".repeat(Math.max(0, game.lives)) + "♡".repeat(Math.max(0, 3 - game.lives));
    const hpPct = Math.max(0, Math.min(100, game.hp));
    el.hudHealthFill.style.width = `${hpPct}%`;
    el.hudHealthFill.classList.toggle("low", hpPct <= 35);

    el.hudMarkers.textContent = game.markersLeft === Infinity ? "∞" : String(game.markersLeft);
  }

  // ==================== PARTICLE & FLOATING TEXT HELPERS ====================
  function spawnParticles(x, y, color, count = 12, speed = 2.4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      game.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 2 + Math.random() * 3.5,
        color
      });
    }
  }

  function addFloatingText(x, y, text, color = "#ffd37a") {
    game.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.1,
      maxLife: 1.1
    });
  }

  function triggerShake(intensity = 6, duration = 0.25) {
    game.shakeIntensity = Math.max(game.shakeIntensity, intensity);
    game.shakeTimer = Math.max(game.shakeTimer, duration);
  }

  // ==================== ROUTE MAPPING INTERACTION ====================
  function canvasPointToTile(clientX, clientY) {
    const rect = el.canvas.getBoundingClientRect();
    const scaleX = LOGICAL_W / rect.width;
    const scaleY = LOGICAL_H / rect.height;
    const cx = (clientX - rect.left) * scaleX;
    const cy = (clientY - rect.top) * scaleY;

    const col = Math.floor((cx - game.offsetX) / game.tileSize);
    const row = Math.floor((cy - game.offsetY) / game.tileSize);
    if (col < 0 || col >= game.cols || row < 0 || row >= game.rows) return null;
    return { col, row };
  }

  function handleTileClick(col, row, forcedMode = null) {
    if (game.state !== "playing") return;
    const tile = game.tiles[row][col];
    if (!tile || tile.type === "#" || tile.type === "S" || tile.type === "E") return;

    const mode = forcedMode || game.brushMode;
    const tx = col + 0.5;
    const ty = row + 0.5;

    if (mode === "erase") {
      if (tile.type === "X" || (tile.type === "H" && tile.revealed)) {
        addFloatingText(tx, ty - 0.3, "HAZARD LOCKED", "#fca5a5");
        return;
      }
      if (tile.mark) {
        tile.mark = null;
        tile.reinforced = false;
        audio.playErase();
        spawnParticles(tx, ty, "#eab349", 6, 1.4);
      }
      return;
    }

    if (mode === "danger") {
      if (tile.mark === "danger") return;
      if (game.markersLeft <= 0) {
        audio.playMarkDanger();
        addFloatingText(tx, ty - 0.3, "NO MARKERS LEFT!", "#f87171");
        return;
      }
      if (game.markersLeft !== Infinity) game.markersLeft -= 1;
      tile.mark = "danger";
      tile.reinforced = false;
      if (tile.type === "H") tile.revealed = true;
      audio.playMarkDanger();
      spawnParticles(tx, ty, "#ef4444", 10, 1.8);
      updateHUD();
      return;
    }

    // Default 'safe' survey & mark mode
    if (tile.type === "X" || tile.type === "H") {
      if (!tile.revealed) {
        tile.revealed = true;
        tile.mark = "danger";
        if (game.markersLeft !== Infinity && game.markersLeft > 0) {
          game.markersLeft -= 1;
        }
        game.score += 30;
        audio.playTrapReveal();
        spawnParticles(tx, ty, "#ef4444", 16, 2.5);
        addFloatingText(tx, ty - 0.3, "TRAP REVEALED! +30", "#fca5a5");
        updateHUD();
      } else {
        tile.mark = "danger";
        audio.playMarkDanger();
      }
      return;
    }

    if (tile.mark === "safe") {
      return; // Already safely marked
    }

    if (game.markersLeft <= 0) {
      audio.playMarkDanger();
      addFloatingText(tx, ty - 0.3, "NO MARKERS LEFT!", "#f87171");
      return;
    }

    if (game.markersLeft !== Infinity) game.markersLeft -= 1;
    tile.mark = "safe";
    game.safeTilesMarkedCount += 1;
    game.score += 10;

    if (tile.type === "C") {
      tile.reinforced = true;
      addFloatingText(tx, ty - 0.35, "REINFORCED! +10", "#86efac");
    } else {
      addFloatingText(tx, ty - 0.35, "+10", "#86efac");
    }

    audio.playMarkSafe();
    spawnParticles(tx, ty, "#22c55e", 12, 2.0);
    updateHUD();
  }

  // ==================== DAMAGE & COLLISION ====================
  function damagePlayer(amount, reasonText, respawnToSafe = false) {
    const p = game.player;
    if (p.invulnTimer > 0 || game.state !== "playing") return;

    game.hp -= amount;
    p.invulnTimer = 1.15;
    p.hurtFlash = 0.35;
    audio.playHurt();
    triggerShake(8, 0.28);
    spawnParticles(p.x, p.y, "#ef4444", 18, 3.0);

    if (game.hp <= 0) {
      game.lives -= 1;
      if (game.lives <= 0) {
        game.hp = 0;
        updateHUD();
        triggerGameOver(reasonText || "You lost all lives exploring the ruins.");
        return;
      }
      game.hp = 100;
      p.x = p.lastSafeX;
      p.y = p.lastSafeY;
      p.invulnTimer = 1.6;
      addFloatingText(p.x, p.y - 0.4, "LIFE LOST!", "#fca5a5");
    } else {
      addFloatingText(p.x, p.y - 0.4, `-${amount} HP`, "#fca5a5");
      if (respawnToSafe) {
        p.x = p.lastSafeX;
        p.y = p.lastSafeY;
      }
    }
    updateHUD();
  }

  function isWallAt(col, row) {
    if (col < 0 || col >= game.cols || row < 0 || row >= game.rows) return true;
    return game.tiles[row][col].type === "#";
  }

  function collidesWithWalls(nx, ny, radius) {
    const minC = Math.floor(nx - radius);
    const maxC = Math.floor(nx + radius);
    const minR = Math.floor(ny - radius);
    const maxR = Math.floor(ny + radius);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (isWallAt(c, r)) {
          const closestX = Math.max(c, Math.min(nx, c + 1));
          const closestY = Math.max(r, Math.min(ny, r + 1));
          const dx = nx - closestX;
          const dy = ny - closestY;
          if (dx * dx + dy * dy < radius * radius) {
            return true;
          }
        }
      }
    }
    return false;
  }

  // ==================== UPDATE LOOP ====================
  function update(dt) {
    game.globalTime += dt;

    // Update particles & floating texts even during transitions
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }

    for (let i = game.floatingTexts.length - 1; i >= 0; i--) {
      const ft = game.floatingTexts[i];
      ft.y -= 0.75 * dt;
      ft.life -= dt;
      if (ft.life <= 0) game.floatingTexts.splice(i, 1);
    }

    if (game.shakeTimer > 0) {
      game.shakeTimer = Math.max(0, game.shakeTimer - dt);
    }

    if (game.state !== "playing") return;

    // Countdown timer
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      updateHUD();
      triggerGameOver("Time expired! The ancient temple gates sealed shut.");
      return;
    }

    const p = game.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // Input direction
    let ix = 0;
    let iy = 0;
    if (game.keys["ArrowLeft"] || game.keys["KeyA"] || game.touchDir.left) ix -= 1;
    if (game.keys["ArrowRight"] || game.keys["KeyD"] || game.touchDir.right) ix += 1;
    if (game.keys["ArrowUp"] || game.keys["KeyW"] || game.touchDir.up) iy -= 1;
    if (game.keys["ArrowDown"] || game.keys["KeyS"] || game.touchDir.down) iy += 1;

    if (ix !== 0 && iy !== 0) {
      const inv = 1 / Math.SQRT2;
      ix *= inv;
      iy *= inv;
    }

    const currentTile = getTileAt(p.x, p.y);
    const onGreenRoute = currentTile && currentTile.mark === "safe";
    const speed = onGreenRoute ? 4.9 : 4.3;

    p.vx = ix * speed;
    p.vy = iy * speed;

    if (ix !== 0 || iy !== 0) {
      p.facingX = ix;
      p.facingY = iy;
      p.walkPhase += dt * 13;
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        audio.playStep();
        p.stepTimer = 0.24;
      }
    }

    // Resolve X then Y with corner-assist sliding
    if (p.vx !== 0) {
      const nextX = p.x + p.vx * dt;
      if (!collidesWithWalls(nextX, p.y, p.radius)) {
        p.x = nextX;
      } else if (iy === 0) {
        // Gentle vertical corner nudge into open corridor
        const centerRow = Math.floor(p.y) + 0.5;
        const delta = centerRow - p.y;
        if (Math.abs(delta) > 0.03 && !collidesWithWalls(nextX, p.y + Math.sign(delta) * 0.12, p.radius)) {
          p.y += Math.sign(delta) * Math.min(Math.abs(delta), 3.0 * dt);
        }
      }
    }

    if (p.vy !== 0) {
      const nextY = p.y + p.vy * dt;
      if (!collidesWithWalls(p.x, nextY, p.radius)) {
        p.y = nextY;
      } else if (ix === 0) {
        // Gentle horizontal corner nudge into open corridor
        const centerCol = Math.floor(p.x) + 0.5;
        const delta = centerCol - p.x;
        if (Math.abs(delta) > 0.03 && !collidesWithWalls(p.x + Math.sign(delta) * 0.12, nextY, p.radius)) {
          p.x += Math.sign(delta) * Math.min(Math.abs(delta), 3.0 * dt);
        }
      }
    }

    // Tile interactions under player
    const standingTile = getTileAt(p.x, p.y);
    if (standingTile) {
      // Save safe anchor
      if (standingTile.type === "." || standingTile.type === "S" || standingTile.type === "G" || standingTile.type === "M") {
        p.lastSafeX = standingTile.col + 0.5;
        p.lastSafeY = standingTile.row + 0.5;
      }

      // Bonus points for traversing safe green routes
      if (standingTile.mark === "safe" && !standingTile.traversedBonus) {
        standingTile.traversedBonus = true;
        game.score += 25;
        addFloatingText(p.x, p.y - 0.45, "+25 ROUTE", "#4ade80");
      }

      // Collectibles
      if (standingTile.type === "G" && !standingTile.collected) {
        standingTile.collected = true;
        game.score += 100;
        game.hp = Math.min(100, game.hp + 15);
        audio.playPickup();
        spawnParticles(standingTile.col + 0.5, standingTile.row + 0.5, "#ffd37a", 16, 2.5);
        addFloatingText(p.x, p.y - 0.45, "RELIC! +100", "#ffd37a");
      }

      if (standingTile.type === "M" && !standingTile.collected) {
        standingTile.collected = true;
        game.score += 75;
        if (game.markersLeft !== Infinity) {
          game.markersLeft += 4;
          addFloatingText(p.x, p.y - 0.45, "+4 MARKERS!", "#38bdf8");
        } else {
          addFloatingText(p.x, p.y - 0.45, "SCROLL! +75", "#38bdf8");
        }
        audio.playPickup();
        spawnParticles(standingTile.col + 0.5, standingTile.row + 0.5, "#38bdf8", 16, 2.5);
      }

      // Visible hazard (X)
      if (standingTile.type === "X") {
        damagePlayer(50, "You fell into a deadly spike pit!", true);
      }

      // Hidden trap (H)
      if (standingTile.type === "H") {
        if (!standingTile.revealed) {
          standingTile.revealed = true;
          standingTile.mark = "danger";
          addFloatingText(standingTile.col + 0.5, standingTile.row + 0.1, "HIDDEN TRAP!", "#f87171");
        }
        damagePlayer(40, "A hidden spike trap claimed your explorer!", true);
      }

      // Collapsing floor (C)
      if (standingTile.type === "C") {
        if (standingTile.collapseState === "solid") {
          standingTile.collapseState = "shaking";
          standingTile.collapseTimer = standingTile.reinforced ? 2.3 : 1.05;
        } else if (standingTile.collapseState === "collapsed") {
          damagePlayer(50, "You plunged through a collapsed floor!", true);
        }
      }

      // Exit Portal (E)
      const distExit = Math.hypot(p.x - (game.exitPos.col + 0.5), p.y - (game.exitPos.row + 0.5));
      if (distExit < 0.48) {
        triggerLevelComplete();
        return;
      }
    }

    // Update all collapsing tiles
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const t = game.tiles[r][c];
        if (t.type !== "C") continue;
        if (t.collapseState === "shaking") {
          t.collapseTimer -= dt;
          if (t.collapseTimer <= 0) {
            t.collapseState = "collapsed";
            t.collapseTimer = 3.6;
            audio.playTileCollapse();
            spawnParticles(c + 0.5, r + 0.5, "#9ca3af", 14, 2.2);
          }
        } else if (t.collapseState === "collapsed") {
          t.collapseTimer -= dt;
          if (t.collapseTimer <= 0) {
            t.collapseState = "solid";
            t.collapseTimer = 0;
            spawnParticles(c + 0.5, r + 0.5, "#eab349", 6, 1.2);
          }
        }
      }
    }

    // Update falling rocks
    for (const rock of game.rocks) {
      if (rock.state === "cooldown") {
        rock.timer -= dt;
        if (rock.timer <= 0) {
          rock.state = "warning";
          rock.timer = rock.warningTime;
          rock.warnedAudio = false;
        }
      } else if (rock.state === "warning") {
        if (!rock.warnedAudio) {
          audio.playRockWarning();
          rock.warnedAudio = true;
        }
        rock.timer -= dt;
        if (rock.timer <= 0) {
          rock.state = "impact";
          rock.impactTimer = 0.45;
          audio.playRockImpact();
          triggerShake(5, 0.18);
          const rx = rock.col + 0.5;
          const ry = rock.row + 0.5;
          spawnParticles(rx, ry, "#a89f91", 16, 2.8);

          if (Math.hypot(p.x - rx, p.y - ry) < 0.58) {
            damagePlayer(40, "Crushed by falling temple rubble!", false);
          }
        }
      } else if (rock.state === "impact") {
        rock.impactTimer -= dt;
        if (rock.impactTimer <= 0) {
          rock.state = "cooldown";
          rock.timer = rock.interval;
        }
      }
    }

    // Update moving obstacles
    for (const m of game.movers) {
      const dx = m.x2 - m.x1;
      const dy = m.y2 - m.y1;
      const dist = Math.hypot(dx, dy) || 1;
      const cycleSpeed = m.speed / (dist * 2);
      m.t = (m.t + cycleSpeed * dt) % 1;
      const pingPong = m.t < 0.5 ? m.t * 2 : (1 - m.t) * 2;
      m.x = m.x1 + 0.5 + dx * pingPong;
      m.y = m.y1 + 0.5 + dy * pingPong;
      m.angle += dt * 7;

      const playerDist = Math.hypot(p.x - m.x, p.y - m.y);
      if (playerDist < p.radius + m.radius * 0.85) {
        damagePlayer(40, "Struck by an ancient temple sentinel!", false);
      }
    }

    updateHUD();
  }

  function getTileAt(x, y) {
    const c = Math.floor(x);
    const r = Math.floor(y);
    if (c < 0 || c >= game.cols || r < 0 || r >= game.rows) return null;
    return game.tiles[r][c];
  }

  // ==================== LEVEL ENDINGS ====================
  function triggerLevelComplete() {
    const lvl = game.level;
    audio.stopMusic();
    audio.playLevelComplete();

    const timeBonus = Math.round(game.timeLeft * 12);
    const livesBonus = game.lives * 100;
    const finalLevelScore = game.score + timeBonus + livesBonus;
    game.campaignScores[lvl.id] = finalLevelScore;

    // Save best score and unlock next level
    const prevBest = saveData.bestScores[lvl.id] || 0;
    if (finalLevelScore > prevBest) {
      saveData.bestScores[lvl.id] = finalLevelScore;
    }
    if (lvl.id < LEVELS.length && saveData.unlockedLevel < lvl.id + 1) {
      saveData.unlockedLevel = lvl.id + 1;
    }
    persistSaveData();

    if (lvl.id === LEVELS.length) {
      game.state = "victory";
      const totalCampaign =
        (game.campaignScores[1] || saveData.bestScores[1] || 0) +
        (game.campaignScores[2] || saveData.bestScores[2] || 0) +
        finalLevelScore;

      let rank = "🧭 Skilled Explorer";
      if (totalCampaign >= 4500 && game.lives === 3) {
        rank = "👑 Grand Temple Cartographer";
      } else if (totalCampaign >= 3400) {
        rank = "🏆 Master Ruins Mapper";
      }

      el.victoryRank.textContent = rank;
      el.victoryTotalScore.textContent = String(totalCampaign);
      el.victoryLevelScore.textContent = String(finalLevelScore);
      el.victoryTime.textContent = `${Math.ceil(game.timeLeft)}s`;
      el.victoryLives.textContent = `${game.lives} / 3`;
      el.modalVictory.classList.remove("hidden");
    } else {
      game.state = "complete";
      el.completeTitle.textContent = `Level ${lvl.id} Complete!`;
      el.completeSubtitle.textContent = `Level ${lvl.id + 1}: "${LEVELS[lvl.id].name}" is now unlocked!`;
      el.completeScore.textContent = String(finalLevelScore);
      el.completeTimeBonus.textContent = `+${timeBonus + livesBonus}`;
      el.completeMarked.textContent = String(game.safeTilesMarkedCount);
      el.completeLives.textContent = `${game.lives} / 3`;
      el.modalComplete.classList.remove("hidden");
    }
  }

  function triggerGameOver(reason) {
    game.state = "gameover";
    audio.stopMusic();
    audio.playGameOver();

    el.gameoverReason.textContent = reason;
    el.gameoverScore.textContent = String(game.score);
    el.gameoverLevel.textContent = `Level ${game.level.id} – ${game.level.name}`;
    el.modalGameover.classList.remove("hidden");
  }

  // ==================== CANVAS RENDERER ====================
  function render() {
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Outer temple frame background
    const bgGrad = ctx.createRadialGradient(
      LOGICAL_W / 2,
      LOGICAL_H / 2,
      120,
      LOGICAL_W / 2,
      LOGICAL_H / 2,
      LOGICAL_W * 0.65
    );
    bgGrad.addColorStop(0, "#1c1712");
    bgGrad.addColorStop(1, "#0b0907");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    if (!game.level) return;

    ctx.save();
    if (game.shakeTimer > 0) {
      const sx = (Math.random() * 2 - 1) * game.shakeIntensity;
      const sy = (Math.random() * 2 - 1) * game.shakeIntensity;
      ctx.translate(sx, sy);
    }

    const ts = game.tileSize;
    const ox = game.offsetX;
    const oy = game.offsetY;
    const pal = game.level.palette;

    // 1. Draw floor & walls
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const tile = game.tiles[r][c];
        const x = ox + c * ts;
        const y = oy + r * ts;

        if (tile.type === "#") {
          drawWallTile(x, y, ts, pal, c, r);
        } else {
          drawFloorTile(x, y, ts, pal, tile);
        }
      }
    }

    // 2. Draw connecting lines between adjacent Green Safe Route tiles
    drawSafeRouteConnections(ox, oy, ts);

    // 3. Draw Collectibles, Start, Exit Portal
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const tile = game.tiles[r][c];
        const cx = ox + (c + 0.5) * ts;
        const cy = oy + (r + 0.5) * ts;

        if (tile.type === "S") {
          drawStartRune(cx, cy, ts);
        } else if (tile.type === "E") {
          drawExitPortal(cx, cy, ts, pal.accent);
        } else if (tile.type === "G" && !tile.collected) {
          drawRelic(cx, cy, ts);
        } else if (tile.type === "M" && !tile.collected) {
          drawScroll(cx, cy, ts);
        }
      }
    }

    // 4. Draw Falling Rocks (warnings & boulders)
    for (const rock of game.rocks) {
      const cx = ox + (rock.col + 0.5) * ts;
      const cy = oy + (rock.row + 0.5) * ts;
      if (rock.state === "warning") {
        const progress = 1 - rock.timer / rock.warningTime;
        const radius = ts * 0.42;
        ctx.save();
        ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + progress * 0.28})`;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * (0.4 + progress * 0.6), 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(248, 113, 113, ${0.65 + Math.sin(game.globalTime * 18) * 0.3})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Falling rock shadow shrinking inward
        const dropY = cy - (1 - progress) * ts * 1.8;
        ctx.globalAlpha = Math.min(1, progress * 1.4);
        ctx.fillStyle = "#574c41";
        ctx.beginPath();
        ctx.arc(cx, dropY, ts * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (rock.state === "impact") {
        ctx.save();
        ctx.fillStyle = "#6e6256";
        ctx.strokeStyle = "#2b231d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Draw Moving Obstacles (Sentinels / Blades)
    for (const m of game.movers) {
      const mx = ox + m.x * ts;
      const my = oy + m.y * ts;
      drawMover(mx, my, ts * m.radius, m);
    }

    // 6. Draw Hover Tile Preview
    if (game.hoverTile && game.state === "playing") {
      const ht = game.tiles[game.hoverTile.row]?.[game.hoverTile.col];
      if (ht && ht.type !== "#" && ht.type !== "S" && ht.type !== "E") {
        const hx = ox + ht.col * ts;
        const hy = oy + ht.row * ts;
        ctx.save();
        ctx.strokeStyle =
          game.brushMode === "danger"
            ? "rgba(239, 68, 68, 0.85)"
            : game.brushMode === "erase"
            ? "rgba(234, 179, 73, 0.85)"
            : "rgba(74, 222, 128, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(hx + 2, hy + 2, ts - 4, ts - 4);
        ctx.restore();
      }
    }

    // 7. Draw Torch Glows
    for (const torch of game.torches) {
      const tx = ox + (torch.col + 0.5) * ts;
      const ty = oy + (torch.row + 0.5) * ts;
      const flicker = 0.85 + Math.sin(game.globalTime * 8 + torch.phase) * 0.15;
      const glow = ctx.createRadialGradient(tx, ty, 2, tx, ty, ts * 1.45 * flicker);
      glow.addColorStop(0, "rgba(255, 178, 64, 0.25)");
      glow.addColorStop(1, "rgba(255, 178, 64, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, ty, ts * 1.45 * flicker, 0, Math.PI * 2);
      ctx.fill();

      // Small flame dot
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(tx, ty, ts * 0.09 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Draw Animated Explorer Character
    drawPlayer(ox, oy, ts);

    // 9. Draw Particles
    for (const pt of game.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(ox + pt.x * ts, oy + pt.y * ts, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Draw Floating Texts
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "bold 13px 'Segoe UI', sans-serif";
    for (const ft of game.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#000000";
      ctx.fillText(ft.text, ox + ft.x * ts + 1, oy + ft.y * ts + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ox + ft.x * ts, oy + ft.y * ts);
    }
    ctx.restore();

    ctx.restore();
  }

  function drawWallTile(x, y, ts, pal, c, r) {
    ctx.fillStyle = pal.wallSide;
    ctx.fillRect(x, y, ts, ts);

    const pad = Math.max(2, ts * 0.08);
    ctx.fillStyle = pal.wallTop;
    ctx.fillRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2);

    // Subtle carved masonry line
    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

    // Occasional moss/rune accent
    if ((c * 3 + r * 5) % 11 === 0) {
      ctx.fillStyle = "rgba(74, 222, 128, 0.14)";
      ctx.fillRect(x + pad, y + pad, ts * 0.35, ts * 0.18);
    }
  }

  function drawFloorTile(x, y, ts, pal, tile) {
    // Collapsed pit state for collapsing tiles
    if (tile.type === "C" && tile.collapseState === "collapsed") {
      ctx.fillStyle = "#070605";
      ctx.fillRect(x, y, ts, ts);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);
      return;
    }

    const checker = (tile.col + tile.row) % 2 === 0;
    ctx.fillStyle = checker ? pal.floorA : pal.floorB;

    let drawX = x;
    let drawY = y;
    if (tile.type === "C" && tile.collapseState === "shaking") {
      drawX += (Math.random() - 0.5) * 3;
      drawY += (Math.random() - 0.5) * 3;
    }
    ctx.fillRect(drawX, drawY, ts, ts);

    // Stone border seam
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    ctx.strokeRect(drawX + 0.5, drawY + 0.5, ts - 1, ts - 1);

    // Collapsing tile cracks
    if (tile.type === "C") {
      ctx.save();
      ctx.strokeStyle =
        tile.collapseState === "shaking"
          ? "#f97316"
          : tile.reinforced
          ? "rgba(74, 222, 128, 0.65)"
          : "rgba(212, 169, 85, 0.42)";
      ctx.lineWidth = tile.collapseState === "shaking" ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(drawX + ts * 0.2, drawY + ts * 0.22);
      ctx.lineTo(drawX + ts * 0.5, drawY + ts * 0.52);
      ctx.lineTo(drawX + ts * 0.8, drawY + ts * 0.3);
      ctx.moveTo(drawX + ts * 0.5, drawY + ts * 0.52);
      ctx.lineTo(drawX + ts * 0.35, drawY + ts * 0.82);
      ctx.stroke();
      ctx.restore();
    }

    // Safe Green Route Overlay
    if (tile.mark === "safe") {
      ctx.save();
      ctx.fillStyle = "rgba(34, 197, 94, 0.22)";
      ctx.fillRect(drawX + 2, drawY + 2, ts - 4, ts - 4);
      ctx.strokeStyle = "rgba(74, 222, 128, 0.85)";
      ctx.lineWidth = 2;
      ctx.strokeRect(drawX + 3, drawY + 3, ts - 6, ts - 6);

      // Center safe rune diamond
      ctx.fillStyle = "#4ade80";
      const cx = drawX + ts / 2;
      const cy = drawY + ts / 2;
      const d = ts * 0.12;
      ctx.beginPath();
      ctx.moveTo(cx, cy - d);
      ctx.lineTo(cx + d, cy);
      ctx.lineTo(cx, cy + d);
      ctx.lineTo(cx - d, cy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Dangerous Red Route Overlay (Visible X, Revealed H, or Player-Flagged Danger)
    if (tile.mark === "danger" || tile.type === "X" || (tile.type === "H" && tile.revealed)) {
      const pulse = 0.22 + Math.sin(game.globalTime * 5) * 0.06;
      ctx.save();
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.fillRect(drawX + 2, drawY + 2, ts - 4, ts - 4);
      ctx.strokeStyle = "rgba(248, 113, 113, 0.9)";
      ctx.lineWidth = 2;
      ctx.strokeRect(drawX + 3, drawY + 3, ts - 6, ts - 6);

      // Draw spikes if actual hazard (X or revealed H), or warning X if player-flagged
      const cx = drawX + ts / 2;
      const cy = drawY + ts / 2;
      if (tile.type === "X" || (tile.type === "H" && tile.revealed)) {
        ctx.fillStyle = "#fca5a5";
        const s = ts * 0.14;
        [
          [-s, -s],
          [s, -s],
          [-s, s],
          [s, s]
        ].forEach(([oxs, oys]) => {
          ctx.beginPath();
          ctx.moveTo(cx + oxs, cy + oys - s * 0.7);
          ctx.lineTo(cx + oxs + s * 0.55, cy + oys + s * 0.55);
          ctx.lineTo(cx + oxs - s * 0.55, cy + oys + s * 0.55);
          ctx.closePath();
          ctx.fill();
        });
      } else {
        ctx.strokeStyle = "#fca5a5";
        ctx.lineWidth = 2.2;
        const r = ts * 0.18;
        ctx.beginPath();
        ctx.moveTo(cx - r, cy - r);
        ctx.lineTo(cx + r, cy + r);
        ctx.moveTo(cx + r, cy - r);
        ctx.lineTo(cx - r, cy + r);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawSafeRouteConnections(ox, oy, ts) {
    ctx.save();
    ctx.strokeStyle = "rgba(74, 222, 128, 0.5)";
    ctx.lineWidth = Math.max(3, ts * 0.09);
    ctx.lineCap = "round";

    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const t = game.tiles[r][c];
        if (t.mark !== "safe") continue;
        const cx = ox + (c + 0.5) * ts;
        const cy = oy + (r + 0.5) * ts;

        if (c + 1 < game.cols && game.tiles[r][c + 1].mark === "safe") {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + ts, cy);
          ctx.stroke();
        }
        if (r + 1 < game.rows && game.tiles[r + 1][c].mark === "safe") {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx, cy + ts);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawStartRune(cx, cy, ts) {
    ctx.save();
    ctx.strokeStyle = "rgba(234, 179, 73, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, ts * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(234, 179, 73, 0.7)";
    ctx.font = `bold ${Math.max(10, Math.floor(ts * 0.22))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("START", cx, cy);
    ctx.restore();
  }

  function drawExitPortal(cx, cy, ts, accent) {
    const pulse = 1 + Math.sin(game.globalTime * 4) * 0.08;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, ts * 0.48 * pulse);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.4, "#ffd37a");
    grad.addColorStop(0.75, accent);
    grad.addColorStop(1, "rgba(234, 179, 73, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, ts * 0.48 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating outer rune ring
    ctx.translate(cx, cy);
    ctx.rotate(game.globalTime * 1.4);
    ctx.strokeStyle = "#fff3c4";
    ctx.lineWidth = 2;
    ctx.setLineDash([ts * 0.14, ts * 0.09]);
    ctx.beginPath();
    ctx.arc(0, 0, ts * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-game.globalTime * 1.4);
    ctx.setLineDash([]);
    ctx.fillStyle = "#2b1d07";
    ctx.font = `bold ${Math.max(10, Math.floor(ts * 0.22))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EXIT", 0, 0);
    ctx.restore();
  }

  function drawRelic(cx, cy, ts) {
    const bob = Math.sin(game.globalTime * 4 + cx) * ts * 0.06;
    const s = ts * 0.22;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.fillStyle = "rgba(255, 211, 122, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffd37a";
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.8, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawScroll(cx, cy, ts) {
    const bob = Math.sin(game.globalTime * 3.8 + cy) * ts * 0.06;
    const s = ts * 0.22;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-s * 0.75, -s * 0.55, s * 1.5, s * 1.1);
    ctx.strokeRect(-s * 0.75, -s * 0.55, s * 1.5, s * 1.1);
    ctx.restore();
  }

  function drawMover(mx, my, rad, mover) {
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(mover.angle);

    // Spikes / blades
    const spikes = mover.type === "blade" ? 8 : 6;
    ctx.fillStyle = mover.type === "blade" ? "#cbd5e1" : "#9ca3af";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < spikes; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / spikes);
      ctx.beginPath();
      ctx.moveTo(-rad * 0.24, -rad * 0.55);
      ctx.lineTo(0, -rad * 1.12);
      ctx.lineTo(rad * 0.24, -rad * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Core stone body
    ctx.fillStyle = "#3f3832";
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing red sentinel core
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPlayer(ox, oy, ts) {
    const p = game.player;
    if (p.invulnTimer > 0 && Math.floor(game.globalTime * 16) % 2 === 0) {
      // Blink slightly while invulnerable
      ctx.save();
      ctx.globalAlpha = 0.45;
    } else {
      ctx.save();
    }

    const px = ox + p.x * ts;
    const py = oy + p.y * ts;
    const r = p.radius * ts;
    const isMoving = Math.hypot(p.vx, p.vy) > 0.1;
    const bob = isMoving ? Math.sin(p.walkPhase * 2) * (r * 0.12) : 0;

    // Lantern warm aura
    const aura = ctx.createRadialGradient(px, py, 2, px, py, ts * 1.35);
    aura.addColorStop(0, "rgba(255, 214, 120, 0.24)");
    aura.addColorStop(1, "rgba(255, 214, 120, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(px, py, ts * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.85, r * 0.85, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated legs
    const legOffset = isMoving ? Math.sin(p.walkPhase) * r * 0.35 : 0;
    ctx.strokeStyle = "#3a2b1c";
    ctx.lineWidth = Math.max(3, r * 0.28);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px - r * 0.28, py + r * 0.3);
    ctx.lineTo(px - r * 0.28, py + r * 0.78 + legOffset);
    ctx.moveTo(px + r * 0.28, py + r * 0.3);
    ctx.lineTo(px + r * 0.28, py + r * 0.78 - legOffset);
    ctx.stroke();

    // Explorer cape / scarf
    ctx.fillStyle = p.hurtFlash > 0 ? "#ef4444" : "#0ea5e9";
    ctx.beginPath();
    ctx.ellipse(px - p.facingX * r * 0.22, py + bob, r * 0.68, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tunic / torso
    ctx.fillStyle = p.hurtFlash > 0 ? "#fca5a5" : "#d97706";
    ctx.beginPath();
    ctx.arc(px, py + bob, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Explorer hat & brim
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.ellipse(px, py - r * 0.25 + bob, r * 0.78, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.arc(px, py - r * 0.38 + bob, r * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // Glowing compass/lantern held ahead
    const lx = px + p.facingX * r * 0.72;
    const ly = py + p.facingY * r * 0.72 + bob;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(lx, ly, r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ==================== MAIN ANIMATION LOOP ====================
  function loop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const dt = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
    lastFrameTime = timestamp;

    update(dt);
    if (game.screen === "game") {
      render();
    }
    rafId = requestAnimationFrame(loop);
  }

  // ==================== INPUT & EVENT BINDINGS ====================
  function bindEvents() {
    // Keyboard movement & shortcuts
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        if (game.screen === "game") e.preventDefault();
      }
      game.keys[e.code] = true;

      if (e.code === "KeyP" || e.code === "Escape") {
        if (game.screen === "game") {
          if (game.state === "playing") pauseGame();
          else if (game.state === "paused") resumeGame();
        }
      } else if (e.code === "KeyR") {
        if (game.screen === "game" && (game.state === "playing" || game.state === "paused" || game.state === "gameover")) {
          openLevel(game.levelIndex, false);
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      game.keys[e.code] = false;
    });

    window.addEventListener("blur", () => {
      game.keys = Object.create(null);
      game.touchDir = { up: false, down: false, left: false, right: false };
    });

    // Canvas mouse/touch route mapping
    el.canvas.addEventListener("mousemove", (e) => {
      game.hoverTile = canvasPointToTile(e.clientX, e.clientY);
    });

    el.canvas.addEventListener("mouseleave", () => {
      game.hoverTile = null;
    });

    el.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const pos = canvasPointToTile(e.clientX, e.clientY);
      if (!pos) return;
      const tile = game.tiles[pos.row]?.[pos.col];
      if (!tile) return;
      // Right-click toggles danger flag or erases existing mark
      if (tile.mark) {
        handleTileClick(pos.col, pos.row, "erase");
      } else {
        handleTileClick(pos.col, pos.row, "danger");
      }
    });

    el.canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return; // Handled by contextmenu
      const pos = canvasPointToTile(e.clientX, e.clientY);
      if (pos) {
        handleTileClick(pos.col, pos.row);
      }
    });

    // Mode buttons
    el.btnModeSafe.addEventListener("click", () => {
      audio.playClick();
      setBrushMode("safe");
    });
    el.btnModeDanger.addEventListener("click", () => {
      audio.playClick();
      setBrushMode("danger");
    });
    el.btnModeErase.addEventListener("click", () => {
      audio.playClick();
      setBrushMode("erase");
    });

    // Audio toggles
    const handleAudioToggle = () => {
      const muted = audio.toggleMute();
      const icon = muted ? "🔇" : "🔊";
      el.btnGameAudio.textContent = icon;
      el.btnMenuAudio.querySelector(".audio-icon").textContent = icon;
      el.btnMenuAudio.querySelector(".audio-label").textContent = muted ? "Sound: OFF" : "Sound: ON";
    };
    el.btnMenuAudio.addEventListener("click", handleAudioToggle);
    el.btnGameAudio.addEventListener("click", handleAudioToggle);

    // Reset progress
    el.btnResetProgress.addEventListener("click", () => {
      audio.playClick();
      saveData = { unlockedLevel: 1, bestScores: {} };
      game.campaignScores = {};
      persistSaveData();
      renderLevelMenu();
    });

    // Navigation & HUD actions
    el.btnBackMenu.addEventListener("click", () => {
      audio.playClick();
      showScreen("menu");
    });

    el.btnPause.addEventListener("click", () => {
      audio.playClick();
      if (game.state === "playing") pauseGame();
      else if (game.state === "paused") resumeGame();
    });

    el.btnRestart.addEventListener("click", () => {
      audio.playClick();
      openLevel(game.levelIndex, false);
    });

    // Touch controls toggle & automatic display on coarse pointers
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
      el.touchControls.classList.remove("hidden");
    }
    el.btnToggleTouch.addEventListener("click", () => {
      audio.playClick();
      el.touchControls.classList.toggle("hidden");
    });

    document.querySelectorAll(".dpad-btn").forEach((btn) => {
      const dir = btn.dataset.dir;
      const press = (ev) => {
        ev.preventDefault();
        game.touchDir[dir] = true;
        btn.classList.add("pressed");
      };
      const release = (ev) => {
        ev.preventDefault();
        game.touchDir[dir] = false;
        btn.classList.remove("pressed");
      };
      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointerleave", release);
      btn.addEventListener("pointercancel", release);
    });

    // Modal Buttons
    el.btnBriefingBack.addEventListener("click", () => {
      audio.playClick();
      showScreen("menu");
    });
    el.btnStartLevel.addEventListener("click", () => {
      audio.playClick();
      startPlaying();
    });

    el.btnResume.addEventListener("click", () => {
      audio.playClick();
      resumeGame();
    });
    el.btnPauseRestart.addEventListener("click", () => {
      audio.playClick();
      openLevel(game.levelIndex, false);
    });
    el.btnPauseMenu.addEventListener("click", () => {
      audio.playClick();
      showScreen("menu");
    });

    el.btnCompleteMenu.addEventListener("click", () => {
      audio.playClick();
      showScreen("menu");
    });
    el.btnCompleteReplay.addEventListener("click", () => {
      audio.playClick();
      openLevel(game.levelIndex, false);
    });
    el.btnNextLevel.addEventListener("click", () => {
      audio.playClick();
      if (game.levelIndex + 1 < LEVELS.length) {
        openLevel(game.levelIndex + 1, true);
      }
    });

    el.btnGameoverMenu.addEventListener("click", () => {
      audio.playClick();
      showScreen("menu");
    });
    el.btnGameoverRetry.addEventListener("click", () => {
      audio.playClick();
      openLevel(game.levelIndex, false);
    });

    el.btnVictoryMenu.addEventListener("click", () => {
      audio.playClick();
      showScreen("menu");
    });
    el.btnVictoryReplay.addEventListener("click", () => {
      audio.playClick();
      game.campaignScores = {};
      openLevel(0, true);
    });
  }

  // ==================== BOOT ====================
  function init() {
    renderLevelMenu();
    bindEvents();
    rafId = requestAnimationFrame(loop);
  }

  init();
})();
