import * as THREE from "three";
import { sound } from "./sound.js";

// Classic 7 Tetrominoes in our curated retro palette
const TETROMINOES = [
  { color: "#002fa7", shape: [[1, 1, 1, 1]] },                         // I - Klein Blue
  { color: "#f25c19", shape: [[1, 1], [1, 1]] },                       // O - Safety Orange
  { color: "#d92626", shape: [[0, 1, 0], [1, 1, 1]] },                 // T - Signal Red
  { color: "#189b5b", shape: [[0, 1, 1], [1, 1, 0]] },                 // S - Arcade Green
  { color: "#d92626", shape: [[1, 1, 0], [0, 1, 1]] },                 // Z - Signal Red
  { color: "#002fa7", shape: [[1, 0, 0], [1, 1, 1]] },                 // J - Klein Blue
  { color: "#f25c19", shape: [[0, 0, 1], [1, 1, 1]] },                 // L - Safety Orange
];

const T_COLS = 10;
const T_ROWS = 16;

const S_COLS = 16;
const S_ROWS = 14;

function rotateMatrixCW(m) {
  const rows = m.length;
  const cols = m[0].length;
  const out = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out[c][rows - 1 - r] = m[r][c];
    }
  }
  return out;
}

// Retro pixel LCD screen renderer using x12y12pxMaruMinya
// Supports: Cartridge ROM Loader, CART-01 Cascade-Gravity Tetris, and CART-02 Wrap-Around Snake!
export class ConsoleScreen {
  constructor() {
    this.width = 512;
    this.height = 440;
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext("2d");

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.NearestFilter;

    this.material = new THREE.MeshStandardMaterial({
      map: this.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.texture,
      emissiveIntensity: 0.08,
      roughness: 0.45,
      metalness: 0.05,
    });

    // States:
    // 'standby' | 'booting' | 'loaded'
    // 'tetris_title' | 'tetris_play' | 'tetris_settling' | 'tetris_pause' | 'tetris_over'
    // 'snake_title'  | 'snake_play'  | 'snake_pause'     | 'snake_over'
    this.state = "standby";
    this.bootProgress = 0;
    this.cartData = null;
    this.time = 0;
    this.loadedBannerTimer = 0;
    this.autoLaunchPending = false;
    this.linkOpenFlash = 0;

    // Live interactive feedback on generic cartridge LCD
    this.cursorX = 0;
    this.cursorY = 0;
    this.lastButton = "";
    this.buttonFlash = 0;
    this.joystickDir = "CENTER";

    // CART-01 Tetris state (with cascade pixel-stepped settling!)
    this.tetris = {
      board: [],
      piece: null,
      nextIdx: 0,
      score: 0,
      lines: 0,
      level: 1,
      dropTimer: 0,
      softDrop: false,
      settleTimer: 0,
      flashTimer: 0,
    };

    // CART-02 Snake state (with wall wrap-around!)
    this.snake = {
      body: [],
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: { x: 10, y: 7 },
      score: 0,
      best: 0,
      moveTimer: 0,
    };

    this.resetTetrisBoard();
    this.resetSnakeBoard();
    this.render();
  }

  get isTetrisActive() {
    return this.state.startsWith("tetris_");
  }

  get isSnakeActive() {
    return this.state.startsWith("snake_");
  }

  get isGameActive() {
    return this.isTetrisActive || this.isSnakeActive;
  }

  get activeGameType() {
    if (this.isTetrisActive) return "tetris";
    if (this.isSnakeActive) return "snake";
    return this.cartData?.builtinGame || null;
  }

  // =========================================================================
  // TETRIS (CART-01) — WITH CASCADE PIXEL-STEPPED FALLING AFTER LINE CLEAR!
  // =========================================================================
  resetTetrisBoard() {
    this.tetris.board = Array.from({ length: T_ROWS }, () => Array(T_COLS).fill(null));
    this.tetris.score = 0;
    this.tetris.lines = 0;
    this.tetris.level = 1;
    this.tetris.dropTimer = 0;
    this.tetris.settleTimer = 0;
    this.tetris.flashTimer = 0;
    this.tetris.nextIdx = Math.floor(Math.random() * TETROMINOES.length);
    this.tetris.piece = null;
  }

  startTetrisGame() {
    this.resetTetrisBoard();
    this.state = "tetris_play";
    this.material.emissiveIntensity = 0.88;
    this.spawnPiece();
    this.render();
  }

  spawnPiece() {
    const idx = this.tetris.nextIdx;
    this.tetris.nextIdx = Math.floor(Math.random() * TETROMINOES.length);
    const tpl = TETROMINOES[idx];
    const shape = tpl.shape.map((r) => [...r]);
    const x = Math.floor((T_COLS - shape[0].length) / 2);
    const y = 0;

    this.tetris.piece = { shape, color: tpl.color, x, y };
    if (this.collides(shape, x, y)) {
      this.state = "tetris_over";
      sound.playCartridgeEject();
    }
  }

  collides(shape, px, py) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = px + c;
        const ny = py + r;
        if (nx < 0 || nx >= T_COLS || ny >= T_ROWS) return true;
        if (ny >= 0 && this.tetris.board[ny][nx]) return true;
      }
    }
    return false;
  }

  movePiece(dx, dy) {
    if (this.state !== "tetris_play" || !this.tetris.piece) return false;
    const p = this.tetris.piece;
    if (!this.collides(p.shape, p.x + dx, p.y + dy)) {
      p.x += dx;
      p.y += dy;
      return true;
    }
    if (dy > 0) {
      this.lockPiece();
    }
    return false;
  }

  rotatePiece() {
    if (this.state !== "tetris_play" || !this.tetris.piece) return;
    const p = this.tetris.piece;
    const rotated = rotateMatrixCW(p.shape);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!this.collides(rotated, p.x + kick, p.y)) {
        p.shape = rotated;
        p.x += kick;
        return;
      }
    }
  }

  lockPiece() {
    const p = this.tetris.piece;
    if (!p) return;
    for (let r = 0; r < p.shape.length; r++) {
      for (let c = 0; c < p.shape[r].length; c++) {
        if (!p.shape[r][c]) continue;
        const ny = p.y + r;
        const nx = p.x + c;
        if (ny >= 0 && ny < T_ROWS && nx >= 0 && nx < T_COLS) {
          this.tetris.board[ny][nx] = p.color;
        }
      }
    }
    this.tetris.piece = null;

    // Check for any completed full lines!
    const cleared = this.clearFullLinesInPlace();
    if (cleared > 0) {
      // Trigger pixel-stepped settling BEFORE spawning the next piece!
      this.state = "tetris_settling";
      this.tetris.settleTimer = 0.08;
      return;
    }

    // No line cleared -> spawn next piece normally (overhangs stay untouched!)
    this.spawnPiece();
  }

  // Clear full rows in-place (leaving empty null rows so pixel-stepped gravity visibly drops blocks!)
  clearFullLinesInPlace() {
    let cleared = 0;
    for (let r = T_ROWS - 1; r >= 0; r--) {
      if (this.tetris.board[r].every((cell) => cell !== null)) {
        this.tetris.board[r] = Array(T_COLS).fill(null);
        cleared++;
      }
    }
    if (cleared > 0) {
      const pts = [0, 100, 300, 500, 800][cleared] || 1000;
      this.tetris.score += pts * this.tetris.level;
      this.tetris.lines += cleared;
      this.tetris.level = 1 + Math.floor(this.tetris.lines / 6);
      this.tetris.flashTimer = 0.22;
      sound.playCartridgeInsert();
      window.dispatchEvent(new CustomEvent("tetris-line-cleared", { detail: { cleared } }));
    }
    return cleared;
  }

  // One pixel-step of settling after a line clear:
  // 1) Any completely empty cleared row pulls rows above it down by 1 pixel row
  // 2) Any isolated block with NO block directly above it AND NO block directly below it falls 1 pixel row
  // Returns true if anything moved this tick!
  stepTetrisSettle() {
    const b = this.tetris.board;
    let moved = false;

    // Step 1: Close empty cleared rows one pixel row at a time from bottom up
    for (let r = T_ROWS - 1; r > 0; r--) {
      const isEmptyRow = b[r].every((cell) => cell === null);
      if (isEmptyRow) {
        let hasBlocksAbove = false;
        for (let k = r - 1; k >= 0; k--) {
          if (b[k].some((cell) => cell !== null)) {
            hasBlocksAbove = true;
            break;
          }
        }
        if (hasBlocksAbove) {
          for (let k = r; k > 0; k--) {
            b[k] = [...b[k - 1]];
          }
          b[0] = Array(T_COLS).fill(null);
          moved = true;
          break; // 1 row per pixel tick so you visually see the crisp pixel-by-pixel drop!
        }
      }
    }

    // Step 2: Floating-block natural gravity (vertical runs of 1 OR 2 blocks with NO block above AND empty below!)
    // Snapshot runs column-by-column so each qualifying 1-block or 2-block stack drops 1 pixel row per tick
    const dropRuns = [];
    for (let c = 0; c < T_COLS; c++) {
      let r = T_ROWS - 2;
      while (r >= 0) {
        if (b[r][c] !== null && b[r + 1][c] === null) {
          const botR = r;
          let topR = r;
          while (topR > 0 && b[topR - 1][c] !== null) {
            topR--;
          }
          const runLen = botR - topR + 1;
          // Trigger pixel-by-pixel drop when floating stack height is 1 or 2 blocks (with empty above & below)
          if (runLen <= 2) {
            dropRuns.push({ c, topR, botR });
          }
          r = topR - 1;
        } else {
          r--;
        }
      }
    }
    for (const { c, topR, botR } of dropRuns) {
      for (let y = botR; y >= topR; y--) {
        b[y + 1][c] = b[y][c];
      }
      b[topR][c] = null;
      moved = true;
    }

    return moved;
  }

  getGhostY() {
    const p = this.tetris.piece;
    if (!p) return 0;
    let gy = p.y;
    while (!this.collides(p.shape, p.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  // =========================================================================
  // SNAKE (CART-02) — WRAP-AROUND WALLS (穿墙从另一端出现，不死亡!)
  // =========================================================================
  resetSnakeBoard() {
    const midY = Math.floor(S_ROWS / 2);
    this.snake.body = [
      { x: 6, y: midY },
      { x: 5, y: midY },
      { x: 4, y: midY },
      { x: 3, y: midY },
    ];
    this.snake.dir = { x: 1, y: 0 };
    this.snake.nextDir = { x: 1, y: 0 };
    this.snake.score = 0;
    this.snake.moveTimer = 0;
    this.spawnSnakeFood();
  }

  startSnakeGame() {
    this.resetSnakeBoard();
    this.state = "snake_play";
    this.material.emissiveIntensity = 0.88;
    this.render();
  }

  spawnSnakeFood() {
    const occupied = new Set(this.snake.body.map((seg) => `${seg.x},${seg.y}`));
    const free = [];
    for (let y = 0; y < S_ROWS; y++) {
      for (let x = 0; x < S_COLS; x++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (free.length === 0) {
      this.state = "snake_over";
      return;
    }
    this.snake.food = free[Math.floor(Math.random() * free.length)];
  }

  setSnakeDirection(dx, dy) {
    if (this.state !== "snake_play") return;
    // Prevent 180° instant self-reversal
    if (this.snake.dir.x + dx === 0 && this.snake.dir.y + dy === 0) return;
    this.snake.nextDir = { x: dx, y: dy };
  }

  stepSnake() {
    const s = this.snake;
    s.dir = { ...s.nextDir };
    const head = s.body[0];

    // Wrap-around wall rule: touching any wall exits cleanly on the opposite side!
    const nx = (head.x + s.dir.x + S_COLS) % S_COLS;
    const ny = (head.y + s.dir.y + S_ROWS) % S_ROWS;

    const willEat = nx === s.food.x && ny === s.food.y;
    const checkLen = willEat ? s.body.length : s.body.length - 1;
    for (let i = 0; i < checkLen; i++) {
      if (s.body[i].x === nx && s.body[i].y === ny) {
        this.state = "snake_over";
        sound.playCartridgeEject();
        return;
      }
    }

    s.body.unshift({ x: nx, y: ny });
    if (willEat) {
      s.score += 10;
      if (s.score > s.best) s.best = s.score;
      sound.playRubberButtonPress(3);
      this.spawnSnakeFood();
    } else {
      s.body.pop();
    }
  }

  // =========================================================================
  // STRICT 1-CARTRIDGE-1-PROGRAM BUTTON RULES:
  // - Side Orange Button: Restart current cartridge's game ONLY (never hijacks other cartridges!)
  // - Front Orange Capsule: Start / Pause / Resume game, OR open webpage on URL cartridges!
  // - Side Red Button: Close / End active game cleanly!
  // =========================================================================
  restartOrActivateGame() {
    const game = this.cartData?.builtinGame || null;
    if (game === "tetris") {
      this.autoLaunchPending = false;
      this.startTetrisGame();
      window.dispatchEvent(new Event("console-game-state-changed"));
      return true;
    }
    if (game === "snake") {
      this.autoLaunchPending = false;
      this.startSnakeGame();
      window.dispatchEvent(new Event("console-game-state-changed"));
      return true;
    }
    // Non-game cartridge or standby -> do NOT hijack into Tetris!
    return false;
  }

  exitGameMode() {
    if (!this.isGameActive) return false;
    this.autoLaunchPending = false;
    this.state = this.cartData ? "loaded" : "standby";
    this.material.emissiveIntensity = this.cartData ? 0.88 : 0.06;
    this.resetTetrisBoard();
    this.resetSnakeBoard();
    this.render();
    window.dispatchEvent(new Event("console-game-state-changed"));
    return true;
  }

  openLoadedCartridgeUrl() {
    if (!this.cartData || !(this.cartData.url || "").trim()) return false;
    const rawUrl = this.cartData.url.trim();
    const targetUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    this.linkOpenFlash = 1.6;
    sound.playCartridgeInsert();
    const win = window.open(targetUrl, "_blank", "noopener,noreferrer");
    if (!win) {
      // Fallback for strict popup blockers (iOS Safari / WeChat)
      const a = document.createElement("a");
      a.href = targetUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    this.render();
    return true;
  }

  pressStartButton() {
    // 1. Active Tetris cartridge: Start / Pause / Resume
    if (this.isTetrisActive) {
      if (this.state === "tetris_title" || this.state === "tetris_over") {
        this.startTetrisGame();
      } else if (this.state === "tetris_play") {
        this.state = "tetris_pause";
      } else if (this.state === "tetris_pause") {
        this.state = "tetris_play";
      }
      this.render();
      return true;
    }

    // 2. Active Snake cartridge: Start / Pause / Resume
    if (this.isSnakeActive) {
      if (this.state === "snake_title" || this.state === "snake_over") {
        this.startSnakeGame();
      } else if (this.state === "snake_play") {
        this.state = "snake_pause";
      } else if (this.state === "snake_pause") {
        this.state = "snake_play";
      }
      this.render();
      return true;
    }

    // 3. Webpage URL cartridge (works in both "loaded" and "booting" states!): open the linked webpage directly!
    if ((this.state === "loaded" || this.state === "booting") && this.cartData && (this.cartData.url || "").trim()) {
      return this.openLoadedCartridgeUrl();
    }

    // 4. Built-in game cartridge currently resting at loaded screen (after red-button exit): start its own game
    if (this.state === "loaded" && this.cartData?.builtinGame) {
      if (this.cartData.builtinGame === "tetris") this.startTetrisGame();
      else if (this.cartData.builtinGame === "snake") this.startSnakeGame();
      window.dispatchEvent(new Event("console-game-state-changed"));
      return true;
    }

    return false;
  }

  setStandby() {
    this.cartData = null;
    this.bootProgress = 0;
    this.autoLaunchPending = false;
    this.state = "standby";
    this.material.emissiveIntensity = 0.06;
    this.render();
  }

  startBoot(cartData) {
    this.state = "booting";
    this.cartData = cartData;
    this.bootProgress = 0;
    this.loadedBannerTimer = 0;
    this.autoLaunchPending = Boolean(cartData?.builtinGame);
    this.linkOpenFlash = 0;
    this.cursorX = 0;
    this.cursorY = 0;
    this.material.emissiveIntensity = 0.72;
    this.render();
  }

  updateCartData(cartData) {
    if (this.cartData && this.cartData.id === cartData.id) {
      this.cartData = cartData;
    }
  }

  setSoftDrop(active) {
    this.tetris.softDrop = Boolean(active);
  }

  triggerButton(label, dx = 0, dy = 0) {
    this.lastButton = label;
    this.buttonFlash = 1.0;

    if (this.state === "tetris_play") {
      if (dx < 0) this.movePiece(-1, 0);
      else if (dx > 0) this.movePiece(1, 0);
      else if (dy < 0) this.rotatePiece();
      else if (dy > 0) {
        this.tetris.softDrop = true;
        this.movePiece(0, 1);
      }
      return;
    }

    if (this.state === "snake_play") {
      if (dx !== 0 || dy !== 0) {
        this.setSnakeDirection(dx, dy);
      }
      return;
    }

    this.cursorX = Math.max(-4, Math.min(4, this.cursorX + dx));
    this.cursorY = Math.max(-2, Math.min(2, this.cursorY + dy));
  }

  setJoystickDir(dirName, nx = 0, ny = 0) {
    this.joystickDir = dirName;
    this.tetris.softDrop = dirName === "DOWN" || dirName === "SE" || dirName === "SW";
    if (this.state === "tetris_play") {
      if (dirName === "LEFT") this.movePiece(-1, 0);
      else if (dirName === "RIGHT") this.movePiece(1, 0);
      else if (dirName === "UP") this.rotatePiece();
      else if (dirName === "DOWN") this.movePiece(0, 1);
      return;
    }

    if (this.state === "snake_play") {
      if (dirName === "LEFT") this.setSnakeDirection(-1, 0);
      else if (dirName === "RIGHT") this.setSnakeDirection(1, 0);
      else if (dirName === "UP") this.setSnakeDirection(0, -1);
      else if (dirName === "DOWN") this.setSnakeDirection(0, 1);
      return;
    }

    if (dirName !== "CENTER") {
      this.cursorX = Math.max(-4, Math.min(4, Math.round(nx * 4)));
      this.cursorY = Math.max(-2, Math.min(2, Math.round(-ny * 2)));
    }
  }

  update(dt) {
    this.time += dt;
    if (this.buttonFlash > 0) {
      this.buttonFlash = Math.max(0, this.buttonFlash - dt * 3.5);
    }
    if (this.linkOpenFlash > 0) {
      this.linkOpenFlash = Math.max(0, this.linkOpenFlash - dt);
    }
    if (this.tetris.flashTimer > 0) {
      this.tetris.flashTimer = Math.max(0, this.tetris.flashTimer - dt);
    }

    if (this.state === "booting") {
      this.bootProgress += dt * 1.15;
      this.material.emissiveIntensity = 0.55 + Math.min(1, this.bootProgress) * 0.35;
      if (this.bootProgress >= 1.0) {
        this.bootProgress = 1.0;
        this.state = "loaded";
        this.loadedBannerTimer = 0;
        this.material.emissiveIntensity = 0.88;
      }
    } else if (this.state === "loaded" && this.autoLaunchPending && this.cartData?.builtinGame) {
      // Show "★ LOAD SUCCESSFUL ★" for 1.3s once on insert, then auto-open THIS cartridge's game!
      this.loadedBannerTimer += dt;
      if (this.loadedBannerTimer >= 1.3) {
        this.autoLaunchPending = false;
        if (this.cartData.builtinGame === "tetris") {
          this.resetTetrisBoard();
          this.state = "tetris_title";
        } else if (this.cartData.builtinGame === "snake") {
          this.resetSnakeBoard();
          this.state = "snake_title";
        }
        window.dispatchEvent(new Event("console-game-state-changed"));
      }
    } else if (this.state === "tetris_play") {
      const normalInterval = Math.max(0.16, 0.72 - (this.tetris.level - 1) * 0.08);
      const interval = this.tetris.softDrop ? 0.055 : normalInterval;
      this.tetris.dropTimer += dt;
      if (this.tetris.dropTimer >= interval) {
        this.tetris.dropTimer = 0;
        const moved = this.movePiece(0, 1);
        if (moved && this.tetris.softDrop) {
          this.tetris.score += 1;
        }
      }
    } else if (this.state === "tetris_settling") {
      // Crisp pixel-by-pixel settling animation before releasing the next piece!
      this.tetris.settleTimer -= dt;
      if (this.tetris.settleTimer <= 0) {
        const moved = this.stepTetrisSettle();
        if (moved) {
          this.tetris.settleTimer = 0.09; // discrete pixel-step interval
          sound.playMechanicalDetent(true);
        } else {
          // Settling finished! Check if falling blocks formed another full row (cascade combo!)
          const cascadeCleared = this.clearFullLinesInPlace();
          if (cascadeCleared > 0) {
            this.tetris.settleTimer = 0.14;
          } else {
            // All blocks have settled -> now spawn the next piece!
            this.state = "tetris_play";
            this.spawnPiece();
          }
        }
      }
    } else if (this.state === "snake_play") {
      const speed = Math.max(0.085, 0.185 - Math.floor(this.snake.score / 50) * 0.015);
      this.snake.moveTimer += dt;
      if (this.snake.moveTimer >= speed) {
        this.snake.moveTimer = 0;
        this.stepSnake();
      }
    }

    this.render();
  }

  render() {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const font = '"x12y12pxMaruMinya", "ZpixFallback", monospace';

    if (this.isTetrisActive) {
      this.renderTetris(ctx, W, H, font);
      this.drawPixelGrid(ctx, W, H, "rgba(0,0,0,0.05)");
      this.texture.needsUpdate = true;
      return;
    }

    if (this.isSnakeActive) {
      this.renderSnake(ctx, W, H, font);
      this.drawPixelGrid(ctx, W, H, "rgba(0,0,0,0.05)");
      this.texture.needsUpdate = true;
      return;
    }

    if (this.state === "standby") {
      ctx.fillStyle = "#c9c4b2";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#aba593";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      this.drawPixelGrid(ctx, W, H, "rgba(0,0,0,0.035)");

      ctx.fillStyle = "rgba(44, 46, 40, 0.42)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `26px ${font}`;
      ctx.fillText("POCKET-01 SYSTEM", W / 2, H / 2 - 52);
      ctx.font = `18px ${font}`;
      ctx.fillText("INSERT CART-01: TETRIS", W / 2, H / 2 - 2);
      ctx.fillText("INSERT CART-02: SNAKE", W / 2, H / 2 + 34);
      ctx.font = `15px ${font}`;
      ctx.fillText("OR SELECT ANY ROM PACK", W / 2, H / 2 + 76);

      this.texture.needsUpdate = true;
      return;
    }

    // Lit Cartridge ROM Loader LCD
    ctx.fillStyle = "#f5efe0";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#002fa7";
    ctx.fillRect(0, 0, W, 46);

    ctx.fillStyle = "#faf8f3";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `20px ${font}`;
    ctx.fillText("PB-01 // ROM LOADER", 18, 24);

    const slotText = this.cartData ? this.cartData.slotCode : "CART-01";
    ctx.textAlign = "right";
    ctx.fillText(slotText, W - 18, 24);

    const rawTitle = (this.cartData?.title || "").trim();
    const rawUrl = (this.cartData?.url || "").trim();
    let fallbackUrlName = "";
    if (rawUrl) {
      try {
        const u = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
        fallbackUrlName = u.hostname.replace(/^www\./i, "").toUpperCase();
      } catch {
        fallbackUrlName = rawUrl.slice(0, 22).toUpperCase();
      }
    }
    const projectName =
      rawTitle.length > 0
        ? rawTitle.toUpperCase()
        : fallbackUrlName || "UNTITLED PROJECT";
    const rawTag = (this.cartData?.tag || "").trim();

    if (this.state === "booting") {
      ctx.textAlign = "center";
      ctx.fillStyle = "#16171a";
      ctx.font = `24px ${font}`;
      ctx.fillText("READING CARTRIDGE...", W / 2, 142);

      ctx.fillStyle = "#002fa7";
      ctx.font = `28px ${font}`;
      ctx.fillText(projectName, W / 2, 194);

      const barW = 360;
      const barH = 28;
      const barX = (W - barW) / 2;
      const barY = 248;
      ctx.strokeStyle = "#16171a";
      ctx.lineWidth = 4;
      ctx.strokeRect(barX, barY, barW, barH);

      const blocks = 14;
      const filled = Math.floor(this.bootProgress * blocks);
      const blockW = (barW - 12) / blocks;
      for (let i = 0; i < filled; i++) {
        ctx.fillStyle = i % 4 === 3 ? "#d92626" : "#002fa7";
        ctx.fillRect(barX + 6 + i * blockW + 2, barY + 5, blockW - 5, barH - 10);
      }

      ctx.fillStyle = "#5c574b";
      ctx.font = `18px ${font}`;
      ctx.fillText(`MOUNTING ROM ${Math.round(this.bootProgress * 100)}%`, W / 2, 312);
    } else {
      const blink = Math.floor(this.time * 2.4) % 2 === 0;

      ctx.fillStyle = "#d92626";
      ctx.fillRect(108, 70, 296, 36);
      ctx.strokeStyle = "#16171a";
      ctx.lineWidth = 3;
      ctx.strokeRect(108, 70, 296, 36);

      ctx.fillStyle = "#faf8f3";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `20px ${font}`;
      ctx.fillText("★ LOAD SUCCESSFUL ★", W / 2, 88);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(28, 126, W - 56, 92);
      ctx.strokeStyle = "#16171a";
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 126, W - 56, 92);

      ctx.fillStyle = "#002fa7";
      ctx.font = `15px ${font}`;
      ctx.fillText(rawUrl ? "WEBPAGE LINK LOADED" : "PROJECT LOADED", W / 2, 148);

      ctx.fillStyle = "#16171a";
      const titleSize = projectName.length > 18 ? 22 : 28;
      ctx.font = `${titleSize}px ${font}`;
      ctx.fillText(projectName, W / 2, 184);

      ctx.fillStyle = "#5b5548";
      ctx.font = `15px ${font}`;
      ctx.fillText(
        this.cartData?.builtinGame
          ? "LAUNCHING GAME ROM..."
          : rawUrl
            ? rawUrl.replace(/^https?:\/\//i, "").slice(0, 34)
            : rawTag
              ? `[ ${rawTag.toUpperCase()} ]`
              : "CARTRIDGE READY · PRESS CONTROLS",
        W / 2,
        242
      );

      if (rawUrl && !this.cartData?.builtinGame) {
        // Dedicated Web Link Launch Callout Panel (press Orange Capsule Button / Enter to open!)
        const boxX = 48;
        const boxY = 272;
        const boxW = W - 96;
        const boxH = 114;
        ctx.fillStyle = "#e8e0cc";
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = "#16171a";
        ctx.lineWidth = 3;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        const activeBg =
          this.linkOpenFlash > 0 ? "#189b5b" : blink ? "#f25c19" : "#002fa7";
        ctx.fillStyle = activeBg;
        ctx.fillRect(boxX + 26, boxY + 26, boxW - 52, 46);
        ctx.strokeStyle = "#16171a";
        ctx.lineWidth = 3;
        ctx.strokeRect(boxX + 26, boxY + 26, boxW - 52, 46);

        ctx.fillStyle = "#faf8f3";
        ctx.font = `18px ${font}`;
        ctx.fillText(
          this.linkOpenFlash > 0 ? "↗ OPENING WEBPAGE..." : "PRESS CAPSULE TO OPEN ↗",
          W / 2,
          boxY + 49
        );

        ctx.fillStyle = "#16171a";
        ctx.font = `13px ${font}`;
        ctx.fillText("ORANGE CAPSULE KEY / ENTER", W / 2, boxY + 94);
      } else {
        const gridX = 48;
        const gridY = 272;
        const gridW = W - 96;
        const gridH = 114;
        ctx.fillStyle = "#e8e0cc";
        ctx.fillRect(gridX, gridY, gridW, gridH);
        ctx.strokeStyle = "#16171a";
        ctx.lineWidth = 3;
        ctx.strokeRect(gridX, gridY, gridW, gridH);

        ctx.fillStyle = "rgba(0, 47, 167, 0.22)";
        for (let gx = -4; gx <= 4; gx++) {
          for (let gy = -2; gy <= 2; gy++) {
            const px = W / 2 + gx * 38;
            const py = gridY + gridH / 2 + gy * 20;
            ctx.fillRect(px - 2, py - 2, 4, 4);
          }
        }

        const sx = W / 2 + this.cursorX * 38;
        const sy = gridY + gridH / 2 + this.cursorY * 20;
        const pulse = this.buttonFlash > 0 ? 5 : 0;
        ctx.fillStyle = this.buttonFlash > 0 ? "#d92626" : "#002fa7";
        ctx.fillRect(sx - 9 - pulse / 2, sy - 9 - pulse / 2, 18 + pulse, 18 + pulse);
        ctx.fillStyle = "#faf8f3";
        ctx.fillRect(sx - 3, sy - 3, 6, 6);
      }

      ctx.fillStyle = "#16171a";
      ctx.textAlign = "left";
      ctx.font = `15px ${font}`;
      ctx.fillText(`JOY: ${this.joystickDir}`, 28, H - 20);

      ctx.textAlign = "right";
      ctx.fillStyle = blink ? "#002fa7" : "#16171a";
      ctx.fillText(
        this.lastButton ? `BTN: ${this.lastButton}` : "STATUS: ONLINE",
        W - 28,
        H - 20
      );
    }

    this.drawPixelGrid(ctx, W, H, "rgba(0,0,0,0.055)");
    this.texture.needsUpdate = true;
  }

  renderTetris(ctx, W, H, font) {
    ctx.fillStyle = this.tetris.flashTimer > 0 ? "#fff6d8" : "#f4efe2";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#16171b";
    ctx.fillRect(0, 0, W, 42);
    ctx.fillStyle = "#002fa7";
    ctx.fillRect(0, 0, 14, 42);

    ctx.fillStyle = "#faf8f2";
    ctx.font = `20px ${font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("CART-01 // TETRIS-01", 24, 22);

    ctx.textAlign = "right";
    ctx.fillStyle = "#f25c19";
    ctx.fillText(`LV.${this.tetris.level}`, W - 18, 22);

    const cell = 23;
    const boardX = 28;
    const boardY = 56;
    const boardW = T_COLS * cell;
    const boardH = T_ROWS * cell;

    ctx.fillStyle = "#e8e1ce";
    ctx.fillRect(boardX, boardY, boardW, boardH);
    ctx.strokeStyle = "#16171b";
    ctx.lineWidth = 4;
    ctx.strokeRect(boardX - 2, boardY - 2, boardW + 4, boardH + 4);

    ctx.fillStyle = "rgba(22, 23, 27, 0.08)";
    for (let r = 0; r < T_ROWS; r++) {
      for (let c = 0; c < T_COLS; c++) {
        ctx.fillRect(boardX + c * cell + 10, boardY + r * cell + 10, 3, 3);
      }
    }

    for (let r = 0; r < T_ROWS; r++) {
      for (let c = 0; c < T_COLS; c++) {
        const col = this.tetris.board[r][c];
        if (col) {
          this.drawBlock(ctx, boardX + c * cell, boardY + r * cell, cell, col);
        }
      }
    }

    if (this.tetris.piece && (this.state === "tetris_play" || this.state === "tetris_pause")) {
      const p = this.tetris.piece;
      const gy = this.getGhostY();
      ctx.strokeStyle = "rgba(22, 23, 27, 0.28)";
      ctx.lineWidth = 2;
      for (let r = 0; r < p.shape.length; r++) {
        for (let c = 0; c < p.shape[r].length; c++) {
          if (p.shape[r][c]) {
            ctx.strokeRect(
              boardX + (p.x + c) * cell + 3,
              boardY + (gy + r) * cell + 3,
              cell - 6,
              cell - 6
            );
          }
        }
      }

      for (let r = 0; r < p.shape.length; r++) {
        for (let c = 0; c < p.shape[r].length; c++) {
          if (p.shape[r][c]) {
            this.drawBlock(
              ctx,
              boardX + (p.x + c) * cell,
              boardY + (p.y + r) * cell,
              cell,
              p.color
            );
          }
        }
      }
    }

    const sideX = boardX + boardW + 24;
    const sideW = W - sideX - 22;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sideX, boardY, sideW, 114);
    ctx.strokeStyle = "#16171b";
    ctx.lineWidth = 3;
    ctx.strokeRect(sideX, boardY, sideW, 114);

    ctx.fillStyle = "#002fa7";
    ctx.font = `16px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText("NEXT", sideX + sideW / 2, boardY + 20);

    const nextTpl = TETROMINOES[this.tetris.nextIdx];
    const nCell = 18;
    const nw = nextTpl.shape[0].length * nCell;
    const nh = nextTpl.shape.length * nCell;
    const nx0 = sideX + (sideW - nw) / 2;
    const ny0 = boardY + 38 + (62 - nh) / 2;
    for (let r = 0; r < nextTpl.shape.length; r++) {
      for (let c = 0; c < nextTpl.shape[r].length; c++) {
        if (nextTpl.shape[r][c]) {
          this.drawBlock(ctx, nx0 + c * nCell, ny0 + r * nCell, nCell, nextTpl.color);
        }
      }
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sideX, boardY + 132, sideW, 74);
    ctx.strokeStyle = "#16171b";
    ctx.strokeRect(sideX, boardY + 132, sideW, 74);
    ctx.fillStyle = "#f25c19";
    ctx.font = `15px ${font}`;
    ctx.fillText("SCORE", sideX + sideW / 2, boardY + 152);
    ctx.fillStyle = "#16171b";
    ctx.font = `24px ${font}`;
    ctx.fillText(String(this.tetris.score).padStart(5, "0"), sideX + sideW / 2, boardY + 184);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sideX, boardY + 222, sideW, 66);
    ctx.strokeStyle = "#16171b";
    ctx.strokeRect(sideX, boardY + 222, sideW, 66);
    ctx.fillStyle = "#189b5b";
    ctx.font = `15px ${font}`;
    ctx.fillText("LINES", sideX + sideW / 2, boardY + 242);
    ctx.fillStyle = "#16171b";
    ctx.font = `22px ${font}`;
    ctx.fillText(String(this.tetris.lines), sideX + sideW / 2, boardY + 269);

    ctx.fillStyle = "#5a5448";
    ctx.font = `13px ${font}`;
    ctx.fillText("R ROTATE 90°", sideX + sideW / 2, boardY + 318);
    ctx.fillText("◄ ► MOVE", sideX + sideW / 2, boardY + 338);
    ctx.fillText("▼ DROP", sideX + sideW / 2, boardY + 358);

    const blink = Math.floor(this.time * 2.5) % 2 === 0;
    if (this.state === "tetris_title") {
      ctx.fillStyle = "rgba(244, 239, 226, 0.94)";
      ctx.fillRect(boardX + 10, boardY + 96, boardW - 20, 168);
      ctx.strokeStyle = "#16171b";
      ctx.lineWidth = 3;
      ctx.strokeRect(boardX + 10, boardY + 96, boardW - 20, 168);

      ctx.fillStyle = "#002fa7";
      ctx.font = `28px ${font}`;
      ctx.fillText("TETRIS-01", boardX + boardW / 2, boardY + 138);
      ctx.fillStyle = "#189b5b";
      ctx.font = `15px ${font}`;
      ctx.fillText("CASCADE GRAVITY", boardX + boardW / 2, boardY + 172);

      if (blink) {
        ctx.fillStyle = "#d92626";
        ctx.font = `16px ${font}`;
        ctx.fillText("PRESS START", boardX + boardW / 2, boardY + 218);
        ctx.fillStyle = "#16171b";
        ctx.font = `13px ${font}`;
        ctx.fillText("CAPSULE KEY", boardX + boardW / 2, boardY + 242);
      }
    } else if (this.state === "tetris_pause") {
      ctx.fillStyle = "rgba(22, 23, 27, 0.85)";
      ctx.fillRect(boardX + 20, boardY + 140, boardW - 40, 82);
      ctx.fillStyle = "#faf8f2";
      ctx.font = `24px ${font}`;
      ctx.fillText("PAUSED", boardX + boardW / 2, boardY + 172);
      ctx.font = `14px ${font}`;
      ctx.fillStyle = "#f25c19";
      ctx.fillText("START TO RESUME", boardX + boardW / 2, boardY + 202);
    } else if (this.state === "tetris_over") {
      ctx.fillStyle = "rgba(22, 23, 27, 0.9)";
      ctx.fillRect(boardX + 14, boardY + 126, boardW - 28, 110);
      ctx.fillStyle = "#d92626";
      ctx.font = `24px ${font}`;
      ctx.fillText("GAME OVER", boardX + boardW / 2, boardY + 162);
      ctx.fillStyle = "#faf8f2";
      ctx.font = `15px ${font}`;
      ctx.fillText(`SCORE ${this.tetris.score}`, boardX + boardW / 2, boardY + 194);
      if (blink) {
        ctx.fillStyle = "#f25c19";
        ctx.font = `14px ${font}`;
        ctx.fillText("PRESS START", boardX + boardW / 2, boardY + 220);
      }
    }
  }

  renderSnake(ctx, W, H, font) {
    ctx.fillStyle = "#f4efe2";
    ctx.fillRect(0, 0, W, H);

    // Top bar with Arcade Green accent
    ctx.fillStyle = "#16171b";
    ctx.fillRect(0, 0, W, 42);
    ctx.fillStyle = "#189b5b";
    ctx.fillRect(0, 0, 14, 42);

    ctx.fillStyle = "#faf8f2";
    ctx.font = `20px ${font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("CART-02 // SNAKE-02", 24, 22);

    ctx.textAlign = "right";
    ctx.fillStyle = "#189b5b";
    ctx.fillText(`SCORE ${String(this.snake.score).padStart(4, "0")}`, W - 18, 22);

    // Playfield (16 x 14 cells, 24px each => 384 x 336, centered!)
    const cell = 24;
    const boardW = S_COLS * cell;
    const boardH = S_ROWS * cell;
    const boardX = Math.floor((W - boardW) / 2);
    const boardY = 58;

    ctx.fillStyle = "#e8e1ce";
    ctx.fillRect(boardX, boardY, boardW, boardH);

    // Dashed portal border to visually cue WRAP-AROUND WALLS!
    ctx.strokeStyle = "#002fa7";
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(boardX - 2, boardY - 2, boardW + 4, boardH + 4);
    ctx.setLineDash([]);

    // Subtle pixel dots
    ctx.fillStyle = "rgba(22, 23, 27, 0.08)";
    for (let r = 0; r < S_ROWS; r++) {
      for (let c = 0; c < S_COLS; c++) {
        ctx.fillRect(boardX + c * cell + 11, boardY + r * cell + 11, 2, 2);
      }
    }

    // Draw food (pulsing Signal Red apple block)
    const f = this.snake.food;
    const pulse = Math.floor(this.time * 4) % 2 === 0 ? 0 : 2;
    this.drawBlock(
      ctx,
      boardX + f.x * cell + pulse / 2,
      boardY + f.y * cell + pulse / 2,
      cell - pulse,
      "#d92626"
    );

    // Draw snake body
    this.snake.body.forEach((seg, idx) => {
      const col = idx === 0 ? "#002fa7" : idx % 2 === 0 ? "#189b5b" : "#1f8552";
      this.drawBlock(ctx, boardX + seg.x * cell, boardY + seg.y * cell, cell, col);
      // Cute pixel eyes on snake head
      if (idx === 0) {
        ctx.fillStyle = "#faf8f2";
        ctx.fillRect(boardX + seg.x * cell + 6, boardY + seg.y * cell + 6, 4, 4);
        ctx.fillRect(boardX + seg.x * cell + 14, boardY + seg.y * cell + 6, 4, 4);
      }
    });

    // Bottom status bar
    ctx.fillStyle = "#16171b";
    ctx.font = `14px ${font}`;
    ctx.textAlign = "left";
    ctx.fillText("WALLS: WRAP-AROUND", boardX, H - 18);
    ctx.textAlign = "right";
    ctx.fillStyle = "#f25c19";
    ctx.fillText(`BEST ${String(this.snake.best).padStart(4, "0")} · LEN ${this.snake.body.length}`, boardX + boardW, H - 18);

    // Overlays
    const blink = Math.floor(this.time * 2.5) % 2 === 0;
    ctx.textAlign = "center";
    if (this.state === "snake_title") {
      ctx.fillStyle = "rgba(244, 239, 226, 0.94)";
      ctx.fillRect(boardX + 46, boardY + 78, boardW - 92, 168);
      ctx.strokeStyle = "#16171b";
      ctx.lineWidth = 3;
      ctx.strokeRect(boardX + 46, boardY + 78, boardW - 92, 168);

      ctx.fillStyle = "#189b5b";
      ctx.font = `28px ${font}`;
      ctx.fillText("SNAKE-02", W / 2, boardY + 118);
      ctx.fillStyle = "#002fa7";
      ctx.font = `16px ${font}`;
      ctx.fillText("PORTAL WRAP WALLS", W / 2, boardY + 154);

      if (blink) {
        ctx.fillStyle = "#d92626";
        ctx.font = `18px ${font}`;
        ctx.fillText("PRESS START CAPSULE", W / 2, boardY + 206);
      }
    } else if (this.state === "snake_pause") {
      ctx.fillStyle = "rgba(22, 23, 27, 0.85)";
      ctx.fillRect(boardX + 76, boardY + 120, boardW - 152, 82);
      ctx.fillStyle = "#faf8f2";
      ctx.font = `24px ${font}`;
      ctx.fillText("PAUSED", W / 2, boardY + 152);
      ctx.font = `14px ${font}`;
      ctx.fillStyle = "#f25c19";
      ctx.fillText("START TO RESUME", W / 2, boardY + 182);
    } else if (this.state === "snake_over") {
      ctx.fillStyle = "rgba(22, 23, 27, 0.9)";
      ctx.fillRect(boardX + 64, boardY + 106, boardW - 128, 114);
      ctx.fillStyle = "#d92626";
      ctx.font = `24px ${font}`;
      ctx.fillText("GAME OVER", W / 2, boardY + 142);
      ctx.fillStyle = "#faf8f2";
      ctx.font = `15px ${font}`;
      ctx.fillText(`SCORE ${this.snake.score}`, W / 2, boardY + 174);
      if (blink) {
        ctx.fillStyle = "#f25c19";
        ctx.font = `14px ${font}`;
        ctx.fillText("PRESS START", W / 2, boardY + 202);
      }
    }
  }

  drawBlock(ctx, x, y, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    ctx.strokeStyle = "#16171b";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(x + 4, y + 4, Math.max(2, size - 10), 4);
  }

  drawPixelGrid(ctx, W, H, color) {
    ctx.fillStyle = color;
    for (let y = 0; y < H; y += 4) {
      ctx.fillRect(0, y, W, 1);
    }
  }
}
