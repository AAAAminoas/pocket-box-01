import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createMaterials, createStudioEnvironment } from "./materials.js";
import { ConsoleScreen } from "./screen.js";
import { RetroConsole } from "./console.js";
import { CartridgeCabinet, extractWebpageName } from "./cabinet.js";
import { VinylTurntable } from "./vinyl.js";
import { sound } from "./sound.js";
import { musicPlayer } from "./music.js";

if (document.fonts && document.fonts.ready) {
  Promise.all([
    document.fonts.ready,
    document.fonts.load('900 132px "SwissBoldSans"').catch(() => null),
  ]).then(() => {
    window.dispatchEvent(new Event("font-ready-redraw"));
  });
}

// Build 8x8 minimalist wireframe pixel Creeper grid (pixel-by-pixel stepped diagonal wave every 5s)
const creeperEl = document.getElementById("poster-creeper");
if (creeperEl) {
  const CREEPER_MAP = [
    "........",
    ".XX..XX.",
    ".XX..XX.",
    "...XX...",
    "..XXXX..",
    "..XXXX..",
    "..X..X..",
    "........",
  ];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = document.createElement("span");
      const isFeature = CREEPER_MAP[r][c] === "X";
      cell.className = `creeper-px ${isFeature ? "is-feature" : "is-face"}`;
      // Discrete diagonal pixel-step delay from top-left (0,0) to bottom-right (7,7)
      cell.style.setProperty("--d", `${((r + c) * 0.085).toFixed(3)}s`);
      creeperEl.appendChild(cell);
    }
  }
}

const wrap = document.getElementById("canvas-wrap");
const cartCard = document.getElementById("cart-card");
const cartSlotBadge = document.getElementById("cart-slot-badge");
const cartTitleInput = document.getElementById("cart-title-input");
const cartTagInput = document.getElementById("cart-tag-input");
const cartUrlInput = document.getElementById("cart-url-input");
const cartDescInput = document.getElementById("cart-desc-input");
const btnInsertCart = document.getElementById("btn-insert-cart");
const btnPutbackCart = document.getElementById("btn-putback-cart");
const btnReturnCart = document.getElementById("btn-return-cart");
const ejectBar = document.getElementById("eject-bar");
const ejectLabel = document.getElementById("eject-label");
const btnEjectCart = document.getElementById("btn-eject-cart");
const statusLed = document.getElementById("status-led");
const statusText = document.getElementById("status-text");
const btnSoundToggle = document.getElementById("btn-sound-toggle");
const teleJoy = document.getElementById("tele-joy");
const camBtns = Array.from(document.querySelectorAll(".cam-btn"));
const slotPills = Array.from(document.querySelectorAll(".slot-pill"));
const vinylSwitcher = document.getElementById("vinyl-switcher");
const vinylNameEl = document.getElementById("vinyl-name");
const btnVinylPrev = document.getElementById("btn-vinyl-prev");
const btnVinylNext = document.getElementById("btn-vinyl-next");
const btnVinylDrop = document.getElementById("btn-vinyl-drop");
const btnMobileDrawer = document.getElementById("btn-mobile-drawer");
const mobileDrawer = document.getElementById("mobile-drawer");
const mobileDrawerBackdrop = document.getElementById("mobile-drawer-backdrop");
const btnCloseMobileDrawer = document.getElementById("btn-close-mobile-drawer");
const mobileDrawerList = document.getElementById("mobile-drawer-list");
const mobileTetrisBar = document.getElementById("mobile-tetris-bar");
const hudDock = document.querySelector(".hud-dock");
const mtLeft = document.getElementById("mt-left");
const mtDown = document.getElementById("mt-down");
const mtRight = document.getElementById("mt-right");
const mtRotate = document.getElementById("mt-rotate");
const mtPause = document.getElementById("mt-pause");
const mtExit = document.getElementById("mt-exit");

const isMobileViewport = () => window.innerWidth <= 768;

// 1. Transparent WebGL Renderer — lets the bold retro editorial poster shine behind the 3D hardware!
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: isMobileViewport() ? "default" : "high-performance",
});
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileViewport() ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
wrap.appendChild(renderer.domElement);

// 2. Scene with Studio Softbox Environment
const scene = new THREE.Scene();
scene.environment = createStudioEnvironment(renderer);

// 3. Camera & Smooth Preset Transitions
// Console is dead-center on its Liquid Glass pedestal; 9-cartridge caddy sits in bottom-right corner of page!
const CAM_PRESETS = {
  studio: {
    pos: new THREE.Vector3(0.32, 3.05, 9.75),
    target: new THREE.Vector3(0.28, 1.9, 0.25),
  },
  console: {
    pos: new THREE.Vector3(-0.28, 2.55, 6.45),
    target: new THREE.Vector3(0.0, 2.02, 0.15),
  },
  rack: {
    pos: new THREE.Vector3(3.45, 2.05, 6.15),
    target: new THREE.Vector3(2.85, 0.55, 2.3),
  },
};

let activeCamGoal = null;
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.copy(CAM_PRESETS.studio.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(CAM_PRESETS.studio.target);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enableRotate = false; // Mouse drag now rotates ONLY the game console, keeping corner vinyl & rack locked!
controls.enablePan = false;
controls.minDistance = 4.6;
controls.maxDistance = 12.5;
controls.update();

function setCameraPreset(key) {
  const preset = CAM_PRESETS[key];
  if (!preset) return;
  activeCamGoal = {
    pos: preset.pos.clone(),
    target: preset.target.clone(),
  };
  if (key === "studio") {
    retroConsole.resetUserRotation();
  }
  camBtns.forEach((b) => b.classList.toggle("active", b.dataset.cam === key));
}

camBtns.forEach((btn) => {
  btn.addEventListener("click", () => setCameraPreset(btn.dataset.cam));
});

// 4. Clean Neutral-Daylight Editorial Studio Lighting + Interactive Raking Texture Light!
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xbab4a8, 0.82);
scene.add(hemiLight);

// Crisp neutral-white key light (eliminates aged yellow tint on cream/ivory console!)
const keyLight = new THREE.DirectionalLight(0xfffdf8, 2.25);
keyLight.position.set(-4.6, 9.0, 6.4);
keyLight.castShadow = true;
const shadowRes = isMobileViewport() ? 1024 : 2048;
keyLight.shadow.mapSize.set(shadowRes, shadowRes);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 24;
keyLight.shadow.camera.left = -7.5;
keyLight.shadow.camera.right = 7.5;
keyLight.shadow.camera.top = 7.5;
keyLight.shadow.camera.bottom = -5.5;
keyLight.shadow.bias = -0.0005;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);

// Interactive Raking Studio Texture Light — sweeps gently with pointer to catch ABS micro-grain & bevels!
const rakingLight = new THREE.PointLight(0xffffff, 18, 16, 1.8);
rakingLight.position.set(-1.2, 3.8, 4.2);
scene.add(rakingLight);
const rakingTargetPos = new THREE.Vector3(-1.2, 3.8, 4.2);

// Crisp Klein-tinted rim light catching right bevels & brushed aluminum
const rimLight = new THREE.DirectionalLight(0xb8d4ff, 1.18);
rimLight.position.set(7.2, 5.2, -4.5);
scene.add(rimLight);

// Soft clean front fill
const fillLight = new THREE.DirectionalLight(0xfaf8f4, 0.45);
fillLight.position.set(3.5, 2.2, 6.5);
scene.add(fillLight);

// 5. Materials & Generous View-Dependent Liquid Glass Pedestal (under centered console)
const materials = createMaterials();

const plinthGroup = new THREE.Group();
plinthGroup.position.set(0.0, 0, 0.15);

// Larger, sleek architectural Liquid Glass slab (wider & deeper footprint, still thin & glass-clear!)
const glassGeo = new RoundedBoxGeometry(5.1, 0.135, 3.05, 8, 0.06);
const glassSlab = new THREE.Mesh(glassGeo, materials.liquidGlassPlinth);
glassSlab.position.y = -0.07;
plinthGroup.add(glassSlab);

scene.add(plinthGroup);

// 6. Build Slender Centered Console, Bottom-Right 9-Cartridge Rack, and Bottom-Left Spinning Vinyl!
const screen = new ConsoleScreen();
const retroConsole = new RetroConsole(materials, screen);
retroConsole.root.position.set(0.0, 0, 0.15);
scene.add(retroConsole.root);

const cabinet = new CartridgeCabinet(materials, retroConsole);
scene.add(cabinet.root);
cabinet.addCartridgesToScene(scene);

const vinyl = new VinylTurntable(materials);
scene.add(vinyl.root);

// Compute responsive mobile camera framing so the console is large (~88% width)
// AND shifted cleanly UPWARD above the bottom touch bar so ZERO 3D buttons are ever covered!
function getMobileCameraGoal(focusGameScreen = false) {
  const aspect = Math.max(0.38, window.innerWidth / Math.max(1, window.innerHeight));
  const fov = 36;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));

  // Keep full console cleanly visible (~88% width) with zero side clipping
  const targetVisibleW = focusGameScreen ? 2.84 : 2.78;
  const hVis = Math.max(5.0, targetVisibleW / aspect);
  const z = THREE.MathUtils.clamp((hVis / 2) / tanHalf + 0.25, 8.2, 9.8);

  if (focusGameScreen) {
    // Lower target.y so the entire 3D console shifts UPWARD cleanly above the bottom touch bar!
    return {
      pos: new THREE.Vector3(0.0, 1.82, z),
      target: new THREE.Vector3(0.0, 1.56, 0.15),
    };
  }

  return {
    pos: new THREE.Vector3(0.0, 2.08, z),
    target: new THREE.Vector3(0.0, 1.86, 0.15),
  };
}

let lastMobileGameFocus = false;
function syncMobileGameCamera() {
  if (!isMobileViewport()) return;
  const wantFocus = Boolean(screen.isGameActive);
  if (wantFocus === lastMobileGameFocus) return;
  lastMobileGameFocus = wantFocus;
  activeCamGoal = getMobileCameraGoal(wantFocus);
}

// Responsive Mobile Mode: Console is the SOLE centerpiece (hides vinyl & 3D rack; uses right drawer!)
// Desktop (> 768px) remains 100% untouched!
let lastMobileState = null;
function applyResponsiveSceneMode(force = false) {
  const mobile = isMobileViewport();
  if (!force && mobile === lastMobileState) return;
  lastMobileState = mobile;

  vinyl.root.visible = !mobile;
  cabinet.root.visible = !mobile;

  if (mobile) {
    if (cabinet.pulledCart) cabinet.returnToRack(cabinet.pulledCart, true);
    if (vinyl.isPopped) vinyl.togglePop();
    lastMobileGameFocus = Boolean(screen.isGameActive);
    const goal = getMobileCameraGoal(lastMobileGameFocus);
    camera.fov = 36;
    camera.position.copy(goal.pos);
    controls.target.copy(goal.target);
    camera.updateProjectionMatrix();
    controls.update();
  } else {
    closeMobileDrawer();
    lastMobileGameFocus = false;
    camera.fov = 34;
    camera.position.copy(CAM_PRESETS.studio.pos);
    controls.target.copy(CAM_PRESETS.studio.target);
    camera.updateProjectionMatrix();
    controls.update();
  }
}

// Redraw ALL dynamic 3D canvas textures once bundled pixel fonts finish loading
window.addEventListener("font-ready-redraw", () => {
  screen.render();
  retroConsole.refreshFaceplateDecal();
  cabinet.refreshIndexPlate();
  vinyl.refreshLabel();
  for (const c of cabinet.cartridges) {
    cabinet.refreshSticker(c);
  }
});

// 7. HUD & Editable Cartridge Card Sync (keeps camera completely steady on cartridge select!)
function syncHudState() {
  const pulled = cabinet.pulledCart;
  const inserted = cabinet.insertedCart;

  if (pulled) {
    cartCard.classList.remove("hidden");
    cartSlotBadge.textContent = pulled.data.slotCode;
    if (document.activeElement !== cartTitleInput) cartTitleInput.value = pulled.data.title;
    if (document.activeElement !== cartTagInput) cartTagInput.value = pulled.data.tag;
    if (cartUrlInput && document.activeElement !== cartUrlInput) cartUrlInput.value = pulled.data.url || "";
    if (document.activeElement !== cartDescInput) cartDescInput.value = pulled.data.desc;
  } else {
    cartCard.classList.add("hidden");
  }

  if (inserted) {
    const label = (inserted.data.title || "").trim() || "UNTITLED PROJECT";
    ejectBar.classList.remove("hidden");
    ejectLabel.textContent = `LOADED: ${label.toUpperCase()}`;
  } else {
    ejectBar.classList.add("hidden");
  }

  if (screen.isTetrisActive) {
    statusLed.classList.add("active");
    statusText.textContent = "CART-01 · TETRIS-01 ACTIVE";
    mobileTetrisBar?.classList.remove("hidden");
    if (mtRotate) mtRotate.textContent = "↻ 90°";
  } else if (screen.isSnakeActive) {
    statusLed.classList.add("active");
    statusText.textContent = "CART-02 · SNAKE-02 ACTIVE";
    mobileTetrisBar?.classList.remove("hidden");
    if (mtRotate) mtRotate.textContent = "▲ UP";
  } else if (inserted) {
    mobileTetrisBar?.classList.add("hidden");
    statusLed.classList.add("active");
    statusText.textContent = `ACTIVE · ${inserted.data.slotCode} LOADED`;
  } else {
    mobileTetrisBar?.classList.add("hidden");
    statusLed.classList.remove("active");
    statusText.textContent = pulled
      ? `INSPECTING · ${pulled.data.slotCode}`
      : "STANDBY · NO CARTRIDGE";
  }

  // Sync bottom quick rack slot pills
  slotPills.forEach((pill, idx) => {
    const cart = cabinet.cartridges[idx];
    pill.classList.toggle("pulled", cart && cart.state === "pulled_out");
    pill.classList.toggle("loaded", cart && (cart.state === "inserted" || cart.state === "inserting"));
  });

  // Smoothly zoom into a larger LCD screen on mobile when playing Tetris/Snake!
  syncMobileGameCamera();
}

function syncTelemetry() {
  // Update mini 4-key indicators
  for (const b of retroConsole.buttons) {
    const el = document.getElementById(`tele-${b.id}`);
    if (el) el.classList.toggle("active", b.pressed);
  }
  // Update 8-way mechanical joystick readout
  const dir = screen.joystickDir || "CENTER";
  if (teleJoy.textContent !== dir) {
    teleJoy.textContent = dir;
    teleJoy.classList.toggle("engaged", dir !== "CENTER");
  }
}

function handleCartInputEdit() {
  const pulled = cabinet.pulledCart;
  if (!pulled) return;
  pulled.data.title = cartTitleInput.value;
  pulled.data.tag = cartTagInput.value;
  if (cartUrlInput) {
    const newUrl = cartUrlInput.value.trim();
    const prevUrl = pulled.data.url || "";
    pulled.data.url = newUrl;
    // Smart auto-extract webpage name when pasting a link into a blank cartridge!
    if (newUrl && newUrl !== prevUrl && !pulled.data.title.trim()) {
      const guessed = extractWebpageName(newUrl);
      if (guessed) {
        pulled.data.title = guessed;
        cartTitleInput.value = guessed;
      }
    }
  }
  pulled.data.desc = cartDescInput.value;
  cabinet.refreshSticker(pulled);
  screen.updateCartData(pulled.data);
  syncHudState();
}

cartTitleInput.addEventListener("input", handleCartInputEdit);
cartTagInput.addEventListener("input", handleCartInputEdit);
cartUrlInput?.addEventListener("input", handleCartInputEdit);
cartDescInput.addEventListener("input", handleCartInputEdit);

btnInsertCart.addEventListener("click", () => {
  if (!cabinet.pulledCart) return;
  cabinet.insertCartridge(cabinet.pulledCart);
  syncHudState();
});

const returnCurrentCart = () => {
  if (!cabinet.pulledCart) return;
  cabinet.returnToRack(cabinet.pulledCart);
  syncHudState();
};
btnPutbackCart.addEventListener("click", returnCurrentCart);
btnReturnCart.addEventListener("click", returnCurrentCart);

btnEjectCart.addEventListener("click", () => {
  cabinet.ejectInserted();
  syncHudState();
});

btnSoundToggle.addEventListener("click", () => {
  const on = sound.toggle();
  btnSoundToggle.textContent = on ? "SFX: ON" : "SFX: OFF";
  btnSoundToggle.classList.toggle("muted", !on);
});

// Vinyl Q-bounce pop-up, QQ/NetEase Music Account & Real-Time Cover/Theme Sync
const vinylThemeDot = document.getElementById("vinyl-theme-dot");
const vinylPlatformTag = document.getElementById("vinyl-platform-tag");
const btnVinylAccount = document.getElementById("btn-vinyl-account");
const btnOpenMusic = document.getElementById("btn-open-music");
const musicLinkDot = document.getElementById("music-link-dot");
const musicLinkLabel = document.getElementById("music-link-label");

const musicModalBackdrop = document.getElementById("music-modal-backdrop");
const btnCloseMusicModal = document.getElementById("btn-close-music-modal");
const tabNetease = document.getElementById("tab-netease");
const tabQQ = document.getElementById("tab-qq");
const musicInputLabel = document.getElementById("music-input-label");
const musicPlaylistInput = document.getElementById("music-playlist-input");
const musicCoverThumb = document.getElementById("music-cover-thumb");
const musicNowTitle = document.getElementById("music-now-title");
const musicNowSub = document.getElementById("music-now-sub");
const musicColorSwatch = document.getElementById("music-color-swatch");
const musicColorHex = document.getElementById("music-color-hex");
const musicStatusMsg = document.getElementById("music-status-msg");
const btnMusicConnect = document.getElementById("btn-music-connect");
const btnMusicDemo = document.getElementById("btn-music-demo");
const btnMusicDisconnect = document.getElementById("btn-music-disconnect");
const btnMusicQr = document.getElementById("btn-music-qr");
const qrScanBackdrop = document.getElementById("qr-scan-backdrop");
const pixelQrCanvas = document.getElementById("pixel-qr-canvas");
const qrScanStatus = document.getElementById("qr-scan-status");
const btnCloseQrModal = document.getElementById("btn-close-qr-modal");
const btnCancelQr = document.getElementById("btn-cancel-qr");
const btnRefreshQr = document.getElementById("btn-refresh-qr");
const musicUserPlaylists = document.getElementById("music-user-playlists");
const musicVolumeSlider = document.getElementById("music-volume-slider");
const musicAudioMode = document.getElementById("music-audio-mode");
const btnMusicLocal = document.getElementById("btn-music-local");
const musicLocalFile = document.getElementById("music-local-file");

// Vinyl Playback Progress & DJ Scrubbing Bar elements
const vinylProgressHud = document.getElementById("vinyl-progress-hud");
const vpDot = document.getElementById("vp-dot");
const vpTrack = document.getElementById("vp-track");
const vpScrubTag = document.getElementById("vp-scrub-tag");
const vpCur = document.getElementById("vp-cur");
const vpDur = document.getElementById("vp-dur");
const vpTrackRail = document.getElementById("vp-track-rail");
const vpTrackFill = document.getElementById("vp-track-fill");
const vpTrackThumb = document.getElementById("vp-track-thumb");

// Vinyl Side Playlist & Track Selector Panel (floats right beside the upright turntable!)
const vinylPlaylistPanel = document.getElementById("vinyl-playlist-panel");
const vppBadge = document.getElementById("vpp-badge");
const vppCount = document.getElementById("vpp-count");
const btnVppAccount = document.getElementById("btn-vpp-account");
const vppPlaylistsEl = document.getElementById("vpp-playlists");
const vppTracksEl = document.getElementById("vpp-tracks");

function renderVinylSidePlaylist() {
  if (!vinylPlaylistPanel || !vppPlaylistsEl || !vppTracksEl) return;
  vinylPlaylistPanel.classList.toggle("hidden", !vinyl.isPopped);
  if (!vinyl.isPopped) return;

  // 1. Header badge & count
  if (musicPlayer.isConnected) {
    const isQQ = musicPlayer.platform === "qq";
    const isFile = musicPlayer.platform === "file";
    if (vppBadge) {
      vppBadge.textContent = isFile ? "本地音频" : isQQ ? "QQ音乐" : "网易云";
      vppBadge.className = `vpp-badge ${isQQ ? "qq" : isFile ? "" : "netease"}`;
    }
    if (vppCount) vppCount.textContent = `${musicPlayer.tracks.length} 首`;
  } else {
    if (vppBadge) {
      vppBadge.textContent = "黑胶收藏";
      vppBadge.className = "vpp-badge";
    }
    if (vppCount) vppCount.textContent = `${vinyl.records.length} 张`;
  }

  // 2. Playlist switcher chips (user's logged-in playlists OR quick-switch presets!)
  vppPlaylistsEl.innerHTML = "";
  const userPls = musicPlayer.userPlaylists || [];
  if (userPls.length > 0) {
    userPls.slice(0, 15).forEach((pl) => {
      const chip = document.createElement("button");
      chip.className = `vpp-pl-chip${pl.id === musicPlayer.playlistId ? " active" : ""}`;
      chip.textContent = `${pl.name.slice(0, 9)} (${pl.count})`;
      chip.addEventListener("click", async () => {
        chip.textContent = "载入中...";
        await musicPlayer.loadNeteasePlaylistById(musicPlayer.customApiBase, pl.id);
        vinyl.setPlaying(true);
        vinyl.triggerSwapBounce(1);
        syncVinylHud();
      });
      vppPlaylistsEl.appendChild(chip);
    });
  } else {
    const quickSources = [
      { key: "local", label: "默认黑胶", active: !musicPlayer.isConnected },
      { key: "netease", label: "网易云精选", active: musicPlayer.isConnected && musicPlayer.platform === "netease" },
      { key: "qq", label: "QQ音乐精选", active: musicPlayer.isConnected && musicPlayer.platform === "qq" },
    ];
    quickSources.forEach((src) => {
      const chip = document.createElement("button");
      chip.className = `vpp-pl-chip${src.active ? " active" : ""}`;
      chip.textContent = src.label;
      chip.addEventListener("click", async () => {
        if (src.key === "local") {
          musicPlayer.disconnect();
        } else {
          await musicPlayer.connectAccount({ platform: src.key, input: "", useDemo: true });
          vinyl.setPlaying(true);
        }
        vinyl.triggerSwapBounce(1);
        syncVinylHud();
      });
      vppPlaylistsEl.appendChild(chip);
    });
  }

  // 3. Scrollable Tracklist (click any song to play immediately!)
  vppTracksEl.innerHTML = "";
  if (musicPlayer.isConnected && musicPlayer.tracks.length > 0) {
    musicPlayer.tracks.forEach((track, idx) => {
      const isCur = idx === musicPlayer.trackIndex;
      const row = document.createElement("button");
      row.className = `vpp-track-row${isCur ? " active" : ""}`;
      row.innerHTML = `
        <span class="vpp-track-idx">${isCur ? "▶" : String(idx + 1).padStart(2, "0")}</span>
        <div class="vpp-track-info">
          <div class="vpp-track-title">${track.title}</div>
          <div class="vpp-track-artist">${track.artist || "ARTIST"}</div>
        </div>
      `;
      row.addEventListener("click", async () => {
        vinyl.setPlaying(true);
        vinyl.triggerSwapBounce(idx >= musicPlayer.trackIndex ? 1 : -1);
        await musicPlayer.playTrackAt(idx);
        syncVinylHud();
      });
      vppTracksEl.appendChild(row);
    });
  } else {
    vinyl.records.forEach((rec, idx) => {
      const isCur = idx === vinyl.recordIndex;
      const row = document.createElement("button");
      row.className = `vpp-track-row${isCur ? " active" : ""}`;
      row.innerHTML = `
        <span class="vpp-track-idx">${isCur ? "▶" : String(idx + 1).padStart(2, "0")}</span>
        <div class="vpp-track-info">
          <div class="vpp-track-title">${rec.name}</div>
          <div class="vpp-track-artist">${rec.sub} · 33⅓ RPM</div>
        </div>
      `;
      row.addEventListener("click", () => {
        vinyl.selectRecord(idx);
        vinyl.setPlaying(true);
        musicPlayer.setPlaying(true);
        syncVinylHud();
      });
      vppTracksEl.appendChild(row);
    });
  }
}

function formatTimeMMSS(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function updateVinylProgressBar() {
  if (!vpTrackFill || !vpTrackThumb) return;
  const { currentTime, duration, ratio } = musicPlayer.getProgress();
  const pct = `${(Math.max(0, Math.min(1, ratio)) * 100).toFixed(2)}%`;
  vpTrackFill.style.width = pct;
  vpTrackThumb.style.left = pct;
  if (vpCur) vpCur.textContent = formatTimeMMSS(currentTime);
  if (vpDur) vpDur.textContent = formatTimeMMSS(duration);
}

// Direct click/drag scrubbing on the progress bar (also spins the 3D vinyl disc in sync!)
let isDraggingProgressBar = false;
function scrubProgressBarFromEvent(e) {
  if (!vpTrackRail) return;
  const rect = vpTrackRail.getBoundingClientRect();
  const ratio = THREE.MathUtils.clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
  const prev = musicPlayer.getProgress();
  const targetSec = ratio * prev.duration;
  const deltaSec = targetSec - prev.currentTime;
  musicPlayer.seekTo(targetSec);
  // Spin the 3D vinyl proportionally to the progress bar seek!
  vinyl.applyScrubRotation(-(deltaSec / 24) * Math.PI * 2);
  updateVinylProgressBar();
}

vpTrackRail?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  isDraggingProgressBar = true;
  vinyl.isScrubbing = true;
  vinylProgressHud?.classList.add("scrubbing");
  vpScrubTag?.classList.remove("hidden");
  scrubProgressBarFromEvent(e);
  sound.playMechanicalDetent(true);
});

// Render any QR data URL into a crisp 100%-scannable retro pixel-art canvas (ivory + charcoal + Klein/Red corners!)
function drawPixelLoadingPattern(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  ctx.fillStyle = "#faf8f2";
  ctx.fillRect(0, 0, W, W);
  const cell = 12;
  for (let y = 2; y < 16; y++) {
    for (let x = 2; x < 16; x++) {
      if ((x + y) % 3 === 0) {
        ctx.fillStyle = (x * y) % 5 === 0 ? "#002fa7" : "#d8d0be";
        ctx.fillRect(x * cell, y * cell, cell - 2, cell - 2);
      }
    }
  }
}

function renderPixelStyledQr(canvas, qrDataUrl) {
  return new Promise((resolve) => {
    if (!canvas || !qrDataUrl) return resolve();
    const img = new Image();
    img.onload = () => {
      // 1:1 native pixel QR on pure high-contrast white/black so EVERY phone camera scans in <0.2s!
      const nw = img.naturalWidth || 180;
      const nh = img.naturalHeight || 180;
      canvas.width = nw;
      canvas.height = nh;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, nw, nh);
      ctx.drawImage(img, 0, 0, nw, nh);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = qrDataUrl;
  });
}

let qrPollTimer = null;
function stopQrPoll() {
  if (qrPollTimer) {
    clearInterval(qrPollTimer);
    qrPollTimer = null;
  }
}

function renderUserPlaylists() {
  if (!musicUserPlaylists) return;
  const list = musicPlayer.userPlaylists || [];
  if (list.length === 0) {
    musicUserPlaylists.classList.add("hidden");
    musicUserPlaylists.innerHTML = "";
    return;
  }
  musicUserPlaylists.classList.remove("hidden");
  musicUserPlaylists.innerHTML = "";
  list.slice(0, 12).forEach((pl) => {
    const btn = document.createElement("button");
    btn.className = `pl-chip${pl.id === musicPlayer.playlistId ? " active" : ""}`;
    btn.textContent = `${pl.name.slice(0, 10)} (${pl.count})`;
    btn.addEventListener("click", async () => {
      if (musicStatusMsg) musicStatusMsg.textContent = `正在载入歌单「${pl.name}」...`;
      const res = await musicPlayer.loadNeteasePlaylistById(musicPlayer.customApiBase, pl.id);
      if (res.ok && musicStatusMsg) {
        vinyl.setPlaying(true);
        musicStatusMsg.textContent = `已切换至「${pl.name}」(${res.count} 首)`;
      }
      renderUserPlaylists();
      syncVinylHud();
    });
    musicUserPlaylists.appendChild(btn);
  });
}

let selectedMusicPlatform = musicPlayer.platform === "qq" ? "qq" : "netease";

function updatePlatformTabsUI() {
  tabNetease?.classList.toggle("active", selectedMusicPlatform === "netease");
  tabQQ?.classList.toggle("active", selectedMusicPlatform === "qq");
  if (musicInputLabel) {
    musicInputLabel.textContent =
      selectedMusicPlatform === "netease"
        ? "01 / 网易云歌单链接、歌单 ID 或歌曲名"
        : "01 / QQ音乐歌单链接、歌单 ID 或歌曲名";
  }
}

function drawCoverThumb(source) {
  if (!musicCoverThumb) return;
  const ctx = musicCoverThumb.getContext("2d");
  const w = musicCoverThumb.width;
  const h = musicCoverThumb.height;
  ctx.clearRect(0, 0, w, h);
  if (source) {
    const sw = source.naturalWidth || source.width || w;
    const sh = source.naturalHeight || source.height || h;
    const side = Math.min(sw, sh);
    ctx.drawImage(source, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, w, h);
  } else {
    ctx.fillStyle = "#16171b";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#002fa7";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function syncVinylHud() {
  vinylSwitcher.classList.toggle("hidden", !vinyl.isPopped);
  const track = musicPlayer.currentTrack;

  if (musicPlayer.isConnected && track) {
    const isQQ = musicPlayer.platform === "qq";
    vinylNameEl.textContent = `${track.title}`;
    if (vinylPlatformTag) {
      vinylPlatformTag.textContent = isQQ ? "QQ音乐" : "网易云";
      vinylPlatformTag.className = `vinyl-platform-tag ${isQQ ? "qq" : "netease"}`;
    }
    if (vinylThemeDot) {
      vinylThemeDot.style.background = musicPlayer.currentTheme.css;
    }
    if (btnOpenMusic) btnOpenMusic.classList.add("connected");
    if (musicLinkDot) musicLinkDot.style.background = musicPlayer.currentTheme.css;
    if (musicLinkLabel) {
      const short = track.title.length > 6 ? `${track.title.slice(0, 6)}…` : track.title;
      musicLinkLabel.textContent = `${isQQ ? "QQ" : "网易云"}·${short}`;
    }
    if (musicNowTitle) musicNowTitle.textContent = `${track.title}`;
    if (musicNowSub) {
      musicNowSub.textContent = `${track.artist} (${musicPlayer.trackIndex + 1}/${musicPlayer.tracks.length}) · ${vinyl.isPlaying ? "播放中" : "已暂停"}`;
    }
    if (musicColorSwatch) musicColorSwatch.style.background = musicPlayer.currentTheme.css;
    if (musicColorHex) musicColorHex.textContent = musicPlayer.currentTheme.css.toUpperCase();
    if (vpDot) vpDot.style.background = musicPlayer.currentTheme.css;
    if (vpTrack) vpTrack.textContent = track.title;
    if (vpTrackFill) vpTrackFill.style.background = musicPlayer.currentTheme.css;
    drawCoverThumb(musicPlayer.currentCoverSource);
    btnMusicDisconnect?.classList.remove("hidden");
  } else {
    vinylNameEl.textContent = vinyl.currentRecord.name;
    if (vinylPlatformTag) {
      vinylPlatformTag.textContent = "VINYL";
      vinylPlatformTag.className = "vinyl-platform-tag";
    }
    const localHex = `#${vinyl.currentRecord.ringHex.toString(16).padStart(6, "0")}`;
    if (vinylThemeDot) vinylThemeDot.style.background = localHex;
    if (btnOpenMusic) btnOpenMusic.classList.remove("connected");
    if (musicLinkDot) musicLinkDot.style.background = "#9e9684";
    if (musicLinkLabel) musicLinkLabel.textContent = "♪ QQ / 网易云";
    if (musicNowTitle) musicNowTitle.textContent = "未连接账号 · 默认黑胶模式";
    if (musicNowSub) musicNowSub.textContent = "连接后将实时同步专辑封面并提取外圈主题色";
    if (musicColorSwatch) musicColorSwatch.style.background = localHex;
    if (musicColorHex) musicColorHex.textContent = localHex.toUpperCase();
    if (vpDot) vpDot.style.background = localHex;
    if (vpTrack) vpTrack.textContent = vinyl.currentRecord.name;
    if (vpTrackFill) vpTrackFill.style.background = localHex;
    drawCoverThumb(null);
    btnMusicDisconnect?.classList.add("hidden");
  }

  if (btnVinylDrop) {
    btnVinylDrop.textContent = vinyl.isPlaying ? "▼ PLAY" : "❚❚ PAUSED";
  }
  if (musicAudioMode) {
    if (!vinyl.isPlaying) {
      musicAudioMode.textContent = "已暂停";
    } else if (musicPlayer.audioMode === "stream") {
      musicAudioMode.textContent = "原曲发声中";
    } else if (musicPlayer.audioMode === "waiting_gesture") {
      musicAudioMode.textContent = "点红键播原曲";
    } else if (musicPlayer.audioMode === "unavailable") {
      musicAudioMode.textContent = "版权受限/请切歌";
    } else if (musicPlayer.audioMode === "synth") {
      musicAudioMode.textContent = "黑胶律动中";
    } else {
      musicAudioMode.textContent = "待播放";
    }
  }

  renderVinylSidePlaylist();
}

musicPlayer.onChange((state) => {
  if (state.reason === "disconnect") {
    vinyl.clearLiveAlbumCover();
  } else if (state.reason === "track_loaded" && state.coverSource) {
    vinyl.applyLiveAlbumCover(state.coverSource, state.theme.hex, state.theme.css, true);
  }
  syncVinylHud();
});

// Restore previously connected music account cover & theme color on load
// (stays silent until user explicitly clicks Play/Next/Track so browsing never triggers unwanted sound!)
if (musicPlayer.isConnected) {
  musicPlayer.loadCurrentTrack(false);
}

function openMusicModal() {
  updatePlatformTabsUI();
  if (musicStatusMsg) musicStatusMsg.textContent = "";
  musicModalBackdrop?.classList.remove("hidden");
  syncVinylHud();
}

function closeQrModal() {
  stopQrPoll();
  qrScanBackdrop?.classList.add("hidden");
}

function closeMusicModal() {
  closeQrModal();
  musicModalBackdrop?.classList.add("hidden");
}

let qrPollBusy = false;
async function launchPixelQrScan() {
  stopQrPoll();
  qrPollBusy = false;
  qrScanBackdrop?.classList.remove("hidden");
  drawPixelLoadingPattern(pixelQrCanvas);
  if (qrScanStatus) qrScanStatus.textContent = "正在连接节点并生成像素二维码...";

  const res = await musicPlayer.createNeteaseQrLogin("");
  if (!res.ok) {
    if (qrScanStatus) qrScanStatus.textContent = res.error;
    return;
  }

  await renderPixelStyledQr(pixelQrCanvas, res.qrimg);
  let pollCount = 0;
  if (qrScanStatus) qrScanStatus.textContent = "[801] 等待手机网易云音乐扫码...";

  qrPollTimer = setInterval(async () => {
    if (qrPollBusy) return;
    qrPollBusy = true;
    pollCount++;
    try {
      const st = await musicPlayer.checkNeteaseQrStatus(res.apiBase, res.key);
      if (st.code === 800) {
        stopQrPoll();
        if (qrScanStatus) qrScanStatus.textContent = "[800] 二维码已过期，请点击「刷新二维码」";
      } else if (st.code === 801) {
        if (qrScanStatus) qrScanStatus.textContent = `[801] 等待扫码中 (#${pollCount})...`;
      } else if (st.code === 802) {
        if (qrScanStatus) qrScanStatus.textContent = "[802] ✓ 已扫码！请在手机上点击「确认登录」";
      } else if (st.code === 803) {
        stopQrPoll();
        if (qrScanStatus) qrScanStatus.textContent = "[803] ✓ 授权成功！正在读取你的账号与歌单...";
        const done = await musicPlayer.completeNeteaseQrLogin(res.apiBase, st.cookie);
        closeQrModal();
        vinyl.setPlaying(true);
        if (musicStatusMsg) {
          musicStatusMsg.textContent = done.ok
            ? `欢迎 ${done.accountName || "网易云用户"} · 已自动识别 ${(done.playlists || []).length} 个歌单！`
            : `已确认登录(${musicPlayer.lastAuthDebug || "no-uid"})，请粘贴你的主页链接/歌单ID同步`;
        }
        renderUserPlaylists();
        syncVinylHud();
      } else {
        if (qrScanStatus) qrScanStatus.textContent = `[${st.code}] ${st.message || "检测中..."}`;
      }
    } finally {
      qrPollBusy = false;
    }
  }, 1500);
}

btnMusicQr?.addEventListener("click", launchPixelQrScan);
btnRefreshQr?.addEventListener("click", launchPixelQrScan);
btnCloseQrModal?.addEventListener("click", closeQrModal);
btnCancelQr?.addEventListener("click", closeQrModal);
qrScanBackdrop?.addEventListener("click", (e) => {
  if (e.target === qrScanBackdrop) closeQrModal();
});

musicVolumeSlider?.addEventListener("input", () => {
  musicPlayer.setVolume(Number(musicVolumeSlider.value) / 100);
});

btnMusicLocal?.addEventListener("click", () => {
  musicLocalFile?.click();
});

musicLocalFile?.addEventListener("change", async () => {
  const files = musicLocalFile.files;
  if (!files || files.length === 0) return;
  const res = await musicPlayer.loadLocalAudioFiles(files);
  if (res.ok) {
    vinyl.setPlaying(true);
    if (musicStatusMsg) musicStatusMsg.textContent = `已导入 ${res.count} 首本地音频并开始播放！`;
    syncVinylHud();
  }
  musicLocalFile.value = "";
});

btnOpenMusic?.addEventListener("click", openMusicModal);
btnVinylAccount?.addEventListener("click", openMusicModal);
btnVppAccount?.addEventListener("click", openMusicModal);
btnCloseMusicModal?.addEventListener("click", closeMusicModal);
musicModalBackdrop?.addEventListener("click", (e) => {
  if (e.target === musicModalBackdrop) closeMusicModal();
});

tabNetease?.addEventListener("click", () => {
  selectedMusicPlatform = "netease";
  updatePlatformTabsUI();
});
tabQQ?.addEventListener("click", () => {
  selectedMusicPlatform = "qq";
  updatePlatformTabsUI();
});

btnMusicConnect?.addEventListener("click", async () => {
  const input = musicPlaylistInput?.value || "";
  if (musicStatusMsg) musicStatusMsg.textContent = "正在连接并同步歌单封面与曲目...";
  btnMusicConnect.disabled = true;
  const res = await musicPlayer.connectAccount({
    platform: selectedMusicPlatform,
    input,
    useDemo: false,
  });
  btnMusicConnect.disabled = false;
  if (res.ok) {
    vinyl.setPlaying(true);
    if (musicStatusMsg) {
      musicStatusMsg.textContent =
        res.message ||
        `已连接${selectedMusicPlatform === "qq" ? "QQ音乐" : "网易云音乐"} · 同步 ${res.count} 首曲目`;
    }
    renderUserPlaylists();
    syncVinylHud();
  } else if (musicStatusMsg) {
    musicStatusMsg.textContent = res.error || "连接失败，请检查歌单 ID";
  }
});

btnMusicDemo?.addEventListener("click", async () => {
  if (musicStatusMsg) musicStatusMsg.textContent = "正在载入精选歌单...";
  const res = await musicPlayer.connectAccount({
    platform: selectedMusicPlatform,
    input: "",
    useDemo: true,
  });
  if (res.ok) {
    vinyl.setPlaying(true);
    if (musicStatusMsg) {
      musicStatusMsg.textContent = `已载入 ${selectedMusicPlatform === "qq" ? "QQ音乐" : "网易云音乐"} 精选歌单 (${res.count} 首) · 封面与主题色已同步`;
    }
    syncVinylHud();
  }
});

btnMusicDisconnect?.addEventListener("click", () => {
  musicPlayer.disconnect();
  if (musicStatusMsg) musicStatusMsg.textContent = "已断开连接，恢复默认黑胶唱片";
  syncVinylHud();
});

btnVinylPrev.addEventListener("click", async () => {
  if (musicPlayer.isConnected) {
    vinyl.triggerSwapBounce(-1);
    await musicPlayer.prev();
  } else {
    vinyl.switchRecord(-1);
  }
  syncVinylHud();
});
btnVinylNext.addEventListener("click", async () => {
  if (musicPlayer.isConnected) {
    vinyl.triggerSwapBounce(1);
    await musicPlayer.next();
  } else {
    vinyl.switchRecord(1);
  }
  syncVinylHud();
});
btnVinylDrop.addEventListener("click", () => {
  if (vinyl.isPopped) {
    vinyl.togglePop();
    syncVinylHud();
  }
});

// Quick rack slot buttons on bottom dock
slotPills.forEach((pill, idx) => {
  pill.addEventListener("click", () => {
    const cart = cabinet.cartridges[idx];
    if (!cart) return;
    if (cart.state === "pulled_out") {
      cabinet.returnToRack(cart);
    } else {
      cabinet.pullOut(cart);
    }
    syncHudState();
  });
});

// Mobile Right-Side Slide-Over Cartridge Drawer (one-tap auto-load + optional inline edit!)
let expandedMobileEditId = null;

function openMobileDrawer() {
  mobileDrawer.classList.add("open");
  mobileDrawerBackdrop.classList.remove("hidden");
  renderMobileDrawerList();
}

function closeMobileDrawer() {
  mobileDrawer.classList.remove("open");
  mobileDrawerBackdrop.classList.add("hidden");
}

function renderMobileDrawerList() {
  if (!mobileDrawerList) return;
  mobileDrawerList.innerHTML = "";

  cabinet.cartridges.forEach((cart) => {
    const isLoaded = cabinet.insertedCart === cart;
    const isEditing = expandedMobileEditId === cart.data.id;
    const titleText = (cart.data.title || "").trim();

    const item = document.createElement("div");
    item.className = `m-cart-item${isLoaded ? " loaded" : ""}`;

    const row = document.createElement("div");
    row.className = "m-cart-row";

    const stripe = document.createElement("div");
    stripe.className = "m-cart-stripe";
    stripe.style.background = cart.data.accent;

    const main = document.createElement("div");
    main.className = "m-cart-main";
    main.innerHTML = `
      <div class="m-cart-top">
        <span class="m-cart-code">${cart.data.slotCode}</span>
        ${isLoaded ? '<span class="m-cart-status">LOADED</span>' : ""}
      </div>
      <div class="m-cart-title${titleText ? "" : " empty"}">
        ${titleText || "点击立即装载 / TAP TO LOAD"}
      </div>
    `;

    // One-tap auto-load cartridge directly into the 3D console!
    main.addEventListener("click", () => {
      if (isLoaded) {
        cabinet.returnToRack(cart);
      } else {
        cabinet.insertCartridge(cart);
      }
      syncHudState();
      renderMobileDrawerList();
      closeMobileDrawer();
    });

    const editBtn = document.createElement("button");
    editBtn.className = "m-cart-edit-btn";
    editBtn.textContent = isEditing ? "OK" : "EDIT";
    editBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      expandedMobileEditId = isEditing ? null : cart.data.id;
      renderMobileDrawerList();
    });

    row.appendChild(stripe);
    row.appendChild(main);
    row.appendChild(editBtn);
    item.appendChild(row);

    // Optional collapsible inline editor
    const editor = document.createElement("div");
    editor.className = `m-cart-editor${isEditing ? "" : " hidden"}`;
    if (isEditing) {
      const inp = document.createElement("input");
      inp.className = "field-input";
      inp.maxLength = 28;
      inp.placeholder = "留空可编辑项目名...";
      inp.value = cart.data.title;
      inp.addEventListener("input", () => {
        cart.data.title = inp.value;
        cabinet.refreshSticker(cart);
        screen.updateCartData(cart.data);
        const tEl = main.querySelector(".m-cart-title");
        const val = inp.value.trim();
        tEl.textContent = val || "点击立即装载 / TAP TO LOAD";
        tEl.classList.toggle("empty", !val);
        syncHudState();
      });

      const tagInp = document.createElement("input");
      tagInp.className = "field-input field-input-sm";
      tagInp.maxLength = 24;
      tagInp.placeholder = "标签 / TAG...";
      tagInp.value = cart.data.tag;
      tagInp.addEventListener("input", () => {
        cart.data.tag = tagInp.value;
        cabinet.refreshSticker(cart);
        screen.updateCartData(cart.data);
      });

      const urlInp = document.createElement("input");
      urlInp.className = "field-input field-input-sm";
      urlInp.type = "url";
      urlInp.maxLength = 240;
      urlInp.placeholder = "粘贴网页链接（插入后点屏幕跳转）...";
      urlInp.value = cart.data.url || "";
      urlInp.addEventListener("input", () => {
        const newUrl = urlInp.value.trim();
        const prevUrl = cart.data.url || "";
        cart.data.url = newUrl;
        if (newUrl && newUrl !== prevUrl && !cart.data.title.trim()) {
          const guessed = extractWebpageName(newUrl);
          if (guessed) {
            cart.data.title = guessed;
            inp.value = guessed;
            const tEl = main.querySelector(".m-cart-title");
            tEl.textContent = guessed;
            tEl.classList.remove("empty");
          }
        }
        cabinet.refreshSticker(cart);
        screen.updateCartData(cart.data);
        syncHudState();
      });

      editor.appendChild(inp);
      editor.appendChild(tagInp);
      editor.appendChild(urlInp);
    }

    item.appendChild(editor);
    mobileDrawerList.appendChild(item);
  });
}

btnMobileDrawer?.addEventListener("click", openMobileDrawer);
btnCloseMobileDrawer?.addEventListener("click", closeMobileDrawer);
mobileDrawerBackdrop?.addEventListener("click", closeMobileDrawer);

// Sync HUD automatically when a game cartridge finishes its "LOAD SUCCESSFUL" banner and launches!
window.addEventListener("console-game-state-changed", () => {
  syncHudState();
});

// Trigger lively celebratory Q-bounce hop on the 3D console whenever Tetris clears line(s)!
window.addEventListener("tetris-line-cleared", (e) => {
  const cleared = e.detail?.cleared || 1;
  retroConsole.triggerLineClearBounce(cleared);
});

// Mobile-Only Game Touch Controls (adapts seamlessly between Tetris Rotate & Snake UP!)
const bindMobileTouch = (el, fn) => {
  el?.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  });
};
bindMobileTouch(mtLeft, () => {
  if (screen.isSnakeActive) screen.setSnakeDirection(-1, 0);
  else screen.movePiece(-1, 0);
  sound.playRubberButtonPress(0);
});
bindMobileTouch(mtRight, () => {
  if (screen.isSnakeActive) screen.setSnakeDirection(1, 0);
  else screen.movePiece(1, 0);
  sound.playRubberButtonPress(1);
});
bindMobileTouch(mtDown, () => {
  if (screen.isSnakeActive) {
    screen.setSnakeDirection(0, 1);
  } else {
    screen.setSoftDrop(true);
    screen.movePiece(0, 1);
  }
  sound.playRubberButtonPress(-1);
});
const releaseMobileSoftDrop = () => screen.setSoftDrop(false);
mtDown?.addEventListener("pointerup", releaseMobileSoftDrop);
mtDown?.addEventListener("pointercancel", releaseMobileSoftDrop);
mtDown?.addEventListener("pointerleave", releaseMobileSoftDrop);
window.addEventListener("blur", releaseMobileSoftDrop);
bindMobileTouch(mtRotate, () => {
  if (screen.isSnakeActive) {
    screen.setSnakeDirection(0, -1);
    sound.playRubberButtonPress(2);
  } else if (screen.state === "tetris_play") {
    screen.rotatePiece();
    sound.playMechanicalDetent(false);
    retroConsole.spring.velRotZ -= 0.35;
  }
});
bindMobileTouch(mtPause, () => {
  retroConsole.pressStartCapsule();
  setTimeout(() => retroConsole.releaseStartCapsule(), 120);
  syncHudState();
});
bindMobileTouch(mtExit, () => {
  retroConsole.pressTetrisExit();
  syncHudState();
});

// 8. Raycasting & Tactile Pointer Interactions
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let activePressedButton = null;
let joystickDragOrigin = { x: 0, y: 0 };
let isDraggingConsole = false;
let consoleDragStart = { x: 0, y: 0 };
let consoleDragLast = { x: 0, y: 0 };
let consoleDragMoved = false;
let clickedConsoleBody = false;
let clickedConsoleScreen = false;

// 3D Vinyl DJ Grab-and-Spin Scrubbing state
let isHoldingVinyl = false;
let vinylDragStart = { x: 0, y: 0 };
let vinylDragMoved = false;
let vinylCenterScreen = { x: 0, y: 0 };
let vinylLastAngle = 0;
let vinylTickAccum = 0;
const vinylCenterWorld = new THREE.Vector3();

function updatePointer(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

const interactiveTargets = [
  ...retroConsole.buttonMeshes,
  retroConsole.joystick.hitMesh,
  ...cabinet.hitMeshes,
  ...vinyl.hitMeshes,
];

renderer.domElement.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  updatePointer(e);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveTargets, false);

  if (hits.length === 0) {
    // Check if the user clicked on the 3D game console body or specifically on its LCD screen!
    const consoleHits = raycaster.intersectObject(retroConsole.bodyGroup, true);
    clickedConsoleBody = consoleHits.length > 0;
    clickedConsoleScreen =
      retroConsole.screenMeshes
        ? raycaster.intersectObjects(retroConsole.screenMeshes, false).length > 0
        : false;
    isDraggingConsole = true;
    consoleDragStart = { x: e.clientX, y: e.clientY };
    consoleDragLast = { x: e.clientX, y: e.clientY };
    consoleDragMoved = false;
    wrap.classList.add("dragging");
    return;
  }
  const hit = hits[0].object;
  const meta = hit.userData;

  if (meta.type === "button") {
    activePressedButton = meta.button;
    retroConsole.pressButton(activePressedButton);
  } else if (meta.type === "tetrisSwitch") {
    retroConsole.pressTetrisSwitch();
    syncHudState();
  } else if (meta.type === "tetrisExitSwitch") {
    retroConsole.pressTetrisExit();
    syncHudState();
  } else if (meta.type === "startButton") {
    retroConsole.pressStartCapsule();
    syncHudState();
  } else if (meta.type === "joystick") {
    retroConsole.joystick.isDragging = true;
    joystickDragOrigin = { x: e.clientX, y: e.clientY };
    wrap.classList.add("dragging");
  } else if (meta.type === "vinylPlayPause") {
    // If audio hasn't started yet due to browser autoplay policy, first click starts sound cleanly!
    if (vinyl.isPlaying && (musicPlayer.audioMode === "idle" || musicPlayer.audioMode === "waiting_gesture")) {
      vinyl.triggerPlayButtonBounce();
      musicPlayer.setPlaying(true);
    } else {
      const nowPlaying = vinyl.togglePlayPause();
      musicPlayer.setPlaying(nowPlaying);
    }
    syncVinylHud();
  } else if (meta.type === "vinyl") {
    // Prepare DJ grab-and-spin scrubbing; if released without dragging, behaves as click-to-pop!
    isHoldingVinyl = true;
    vinylDragMoved = false;
    vinylDragStart = { x: e.clientX, y: e.clientY };
    vinylTickAccum = 0;

    vinyl.getDiscCenterWorldPos(vinylCenterWorld);
    vinylCenterWorld.project(camera);
    vinylCenterScreen.x = (vinylCenterWorld.x * 0.5 + 0.5) * window.innerWidth;
    vinylCenterScreen.y = (-vinylCenterWorld.y * 0.5 + 0.5) * window.innerHeight;
    vinylLastAngle = Math.atan2(
      e.clientY - vinylCenterScreen.y,
      e.clientX - vinylCenterScreen.x
    );
    wrap.classList.add("dragging");
  } else if (meta.type === "cartridge") {
    const cart = meta.cart;
    if (cart.state === "in_rack") {
      cabinet.pullOut(cart);
      syncHudState();
    } else if (cart.state === "pulled_out") {
      // Clicking the pulled-out cartridge again smoothly returns it back into the rack!
      cabinet.returnToRack(cart);
      syncHudState();
    } else if (cart.state === "inserted") {
      cabinet.ejectInserted();
      syncHudState();
    }
  }
});

// Double-click canvas to smoothly reset console rotation to front view
renderer.domElement.addEventListener("dblclick", () => {
  retroConsole.resetUserRotation();
});

window.addEventListener("pointermove", (e) => {
  // Update interactive external studio raking light — physically illuminates screen glass & ABS grain!
  const nx = (e.clientX / window.innerWidth) * 2 - 1;
  const ny = -(e.clientY / window.innerHeight) * 2 + 1;
  rakingTargetPos.set(nx * 4.8 + 0.4, ny * 2.8 + 3.2, 4.6);

  if (isDraggingProgressBar) {
    scrubProgressBarFromEvent(e);
    return;
  }

  if (isHoldingVinyl) {
    if (!vinylDragMoved && Math.hypot(e.clientX - vinylDragStart.x, e.clientY - vinylDragStart.y) > 5) {
      vinylDragMoved = true;
      vinyl.isScrubbing = true;
      vinylProgressHud?.classList.add("scrubbing");
      vpScrubTag?.classList.remove("hidden");
    }
    if (vinylDragMoved) {
      const curAngle = Math.atan2(
        e.clientY - vinylCenterScreen.y,
        e.clientX - vinylCenterScreen.x
      );
      let dAngle = curAngle - vinylLastAngle;
      if (dAngle > Math.PI) dAngle -= Math.PI * 2;
      if (dAngle < -Math.PI) dAngle += Math.PI * 2;
      vinylLastAngle = curAngle;

      // Clockwise screen drag (dAngle > 0) spins vinyl clockwise & seeks song forward; counter-clockwise rewinds!
      vinyl.applyScrubRotation(-dAngle);
      const secPerFullSpin = 24;
      musicPlayer.seekBy((dAngle / (Math.PI * 2)) * secPerFullSpin);
      updateVinylProgressBar();

      vinylTickAccum += Math.abs(dAngle);
      if (vinylTickAccum >= 0.42) {
        vinylTickAccum = 0;
        sound.playMechanicalDetent(true);
      }
    }
    return;
  }

  if (isDraggingConsole) {
    const dx = e.clientX - consoleDragLast.x;
    const dy = e.clientY - consoleDragLast.y;
    consoleDragLast = { x: e.clientX, y: e.clientY };
    if (Math.hypot(e.clientX - consoleDragStart.x, e.clientY - consoleDragStart.y) > 5) {
      consoleDragMoved = true;
    }
    retroConsole.rotateByDrag(dx, dy);
    return;
  }

  if (retroConsole.joystick.isDragging) {
    const dx = (e.clientX - joystickDragOrigin.x) / 48;
    const dy = -(e.clientY - joystickDragOrigin.y) / 48;
    retroConsole.setJoystickRawInput(
      THREE.MathUtils.clamp(dx, -1, 1),
      THREE.MathUtils.clamp(dy, -1, 1)
    );
    return;
  }

  updatePointer(e);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveTargets, false);

  let hoveredCart = null;
  if (hits.length > 0) {
    wrap.classList.add("pointer");
    const meta = hits[0].object.userData;
    if (meta.type === "cartridge") hoveredCart = meta.cart;
  } else if (cabinet.pulledCart && raycaster.intersectObject(retroConsole.bodyGroup, true).length > 0) {
    // Show pointer cursor over the console when a cartridge is ready to be inserted!
    wrap.classList.add("pointer");
  } else {
    wrap.classList.remove("pointer");
  }
  cabinet.hoveredCart = hoveredCart;
});

window.addEventListener("pointerup", () => {
  if (isDraggingProgressBar) {
    isDraggingProgressBar = false;
    vinyl.isScrubbing = false;
    vinylProgressHud?.classList.remove("scrubbing");
    vpScrubTag?.classList.add("hidden");
  }

  if (isHoldingVinyl) {
    isHoldingVinyl = false;
    vinyl.isScrubbing = false;
    vinylProgressHud?.classList.remove("scrubbing");
    vpScrubTag?.classList.add("hidden");
    wrap.classList.remove("dragging");
    if (!vinylDragMoved) {
      // Clean click on the vinyl without dragging -> toggle upright pop-up showcase!
      vinyl.togglePop();
      syncVinylHud();
    }
    vinylDragMoved = false;
  }

  if (isDraggingConsole) {
    if (!consoleDragMoved) {
      if (clickedConsoleBody && cabinet.pulledCart) {
        // Clean click on the 3D console while a cartridge is pulled out -> insert it!
        cabinet.insertCartridge(cabinet.pulledCart);
        syncHudState();
      } else if (
        clickedConsoleScreen &&
        (screen.state === "loaded" || screen.state === "booting") &&
        screen.cartData &&
        (screen.cartData.url || "").trim()
      ) {
        // ONLY clicking the LCD screen opens the webpage URL cartridge!
        screen.openLoadedCartridgeUrl();
      } else if (!isMobileViewport() && clickedConsoleBody && screen.state === "tetris_play") {
        // Desktop-only convenience tap; disabled on mobile to prevent accidental block rotations!
        screen.rotatePiece();
        sound.playMechanicalDetent(false);
      } else if (!clickedConsoleBody) {
        // Clean click on empty webpage whitespace -> smoothly reset pulled cartridge & upright vinyl!
        if (cabinet.pulledCart) {
          cabinet.returnToRack(cabinet.pulledCart);
          syncHudState();
        }
        if (vinyl.isPopped) {
          vinyl.togglePop();
          syncVinylHud();
        }
      }
    }
    isDraggingConsole = false;
    clickedConsoleBody = false;
    clickedConsoleScreen = false;
    consoleDragMoved = false;
    wrap.classList.remove("dragging");
  }
  if (activePressedButton) {
    retroConsole.releaseButton(activePressedButton);
    activePressedButton = null;
  }
  retroConsole.releaseStartCapsule();
  if (retroConsole.joystick.isDragging) {
    retroConsole.releaseJoystick();
    wrap.classList.remove("dragging");
  }
});

// 9. Keyboard Controls (WASD -> 4 Left Q-Bounce Buttons, Arrow Keys -> Right Mechanical Joystick)
const heldArrows = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };

function isTypingInInput() {
  const tag = document.activeElement?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA";
}

function updateKeyboardJoystick() {
  const x = (heldArrows.ArrowRight ? 1 : 0) - (heldArrows.ArrowLeft ? 1 : 0);
  const y = (heldArrows.ArrowUp ? 1 : 0) - (heldArrows.ArrowDown ? 1 : 0);
  retroConsole.setJoystickRawInput(x, y);
}

window.addEventListener("keydown", (e) => {
  if (isTypingInInput()) return;

  if ((e.code === "Enter" || e.code === "Space") && !e.repeat) {
    e.preventDefault();
    retroConsole.pressStartCapsule();
    syncHudState();
    return;
  }

  // Classic R key: Rotate Tetris piece 90° clockwise!
  if (e.code === "KeyR" && !e.repeat) {
    if (screen.state === "tetris_play") {
      e.preventDefault();
      screen.rotatePiece();
      sound.playMechanicalDetent(false);
    }
    return;
  }

  const btn = retroConsole.buttons.find((b) => b.key === e.code);
  if (btn && !e.repeat) {
    retroConsole.pressButton(btn);
    return;
  }

  if (e.code in heldArrows) {
    e.preventDefault();
    if (!heldArrows[e.code]) {
      heldArrows[e.code] = true;
      updateKeyboardJoystick();
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Enter" || e.code === "Space") {
    retroConsole.releaseStartCapsule();
    return;
  }
  const btn = retroConsole.buttons.find((b) => b.key === e.code);
  if (btn) {
    retroConsole.releaseButton(btn);
    return;
  }
  if (e.code in heldArrows) {
    heldArrows[e.code] = false;
    updateKeyboardJoystick();
  }
});

// 10. Project the TOP EDGE of the half-pulled-out 3D cartridge to 2D so the editable card sits
// cleanly DIRECTLY ABOVE the cartridge with ZERO overlap!
const projVec = new THREE.Vector3();
function updateCartCardPosition() {
  const pulled = cabinet.pulledCart;
  if (!pulled) return;

  // Cartridge hovers higher above the rack; anchor enlarged card cleanly right above its top edge!
  projVec.copy(pulled.group.position);
  projVec.y += 0.62;
  projVec.project(camera);

  const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;

  // Keep enlarged card cleanly below top header and directly above the higher floating cartridge
  const clampedX = THREE.MathUtils.clamp(sx, 165, window.innerWidth - 165);
  const clampedY = THREE.MathUtils.clamp(sy, 368, window.innerHeight - 140);

  cartCard.style.left = `${clampedX}px`;
  cartCard.style.top = `${clampedY}px`;
}

// Project the 3D top edge of the upright vinyl turntable to 2D so #vinyl-switcher ALWAYS floats right above it!
const vinylProjVec = new THREE.Vector3();
function updateVinylSwitcherPosition() {
  if (!vinyl.isPopped) return;
  vinylProjVec.copy(vinyl.root.position);
  vinylProjVec.y += 1.26; // right above the top edge of the upright turntable box
  vinylProjVec.project(camera);

  const sx = (vinylProjVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-vinylProjVec.y * 0.5 + 0.5) * window.innerHeight;

  const halfW = Math.max(185, (vinylSwitcher.offsetWidth || 370) / 2 + 14);
  const clampedX = THREE.MathUtils.clamp(sx, halfW, window.innerWidth - halfW);
  const clampedY = THREE.MathUtils.clamp(sy, 128, window.innerHeight - 120);

  vinylSwitcher.style.left = `${clampedX}px`;
  vinylSwitcher.style.top = `${clampedY}px`;

  // Also anchor the side playlist panel cleanly right beside the upright turntable!
  if (vinylPlaylistPanel && !vinylPlaylistPanel.classList.contains("hidden")) {
    vinylProjVec.copy(vinyl.root.position);
    vinylProjVec.x += 1.24;
    vinylProjVec.y += 0.02;
    vinylProjVec.project(camera);
    const px = (vinylProjVec.x * 0.5 + 0.5) * window.innerWidth;
    const py = (-vinylProjVec.y * 0.5 + 0.5) * window.innerHeight;
    const panelW = vinylPlaylistPanel.offsetWidth || 256;
    const clampedPx = THREE.MathUtils.clamp(px, 16, window.innerWidth - panelW - 16);
    const clampedPy = THREE.MathUtils.clamp(py, 210, window.innerHeight - 195);
    vinylPlaylistPanel.style.left = `${clampedPx}px`;
    vinylPlaylistPanel.style.top = `${clampedPy}px`;
  }
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyResponsiveSceneMode();
});

// 11. Main Animation Loop
const clock = new THREE.Clock();
let prevCamAzimuth = controls.getAzimuthalAngle();
let prevCamPolar = controls.getPolarAngle();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const elapsed = clock.elapsedTime;

  // Smooth camera preset glide
  if (activeCamGoal) {
    const a = 1 - Math.exp(-6.5 * Math.min(dt, 0.033));
    camera.position.lerp(activeCamGoal.pos, a);
    controls.target.lerp(activeCamGoal.target, a);
    if (camera.position.distanceTo(activeCamGoal.pos) < 0.015) {
      activeCamGoal = null;
    }
  }

  controls.update();

  // Auto-hide bottom bar smoothly downward when camera zooms in close, and slide back up when zooming out!
  const camDist = camera.position.distanceTo(controls.target);
  const closeThreshold = isMobileViewport() ? 8.1 : 7.1;
  const shouldHideDock = camDist < closeThreshold;
  hudDock?.classList.toggle("dock-auto-hidden", shouldHideDock);
  mobileTetrisBar?.classList.toggle("dock-auto-hidden", shouldHideDock);

  // Keep live vinyl progress bar smoothly advancing every frame!
  musicPlayer.tickProgress(dt);
  if (!isDraggingProgressBar && !vinyl.isScrubbing) {
    updateVinylProgressBar();
  }

  // Feed camera orbit angular velocity into the braided lanyard pendulum so turning gently whips it!
  const curAz = controls.getAzimuthalAngle();
  const curPol = controls.getPolarAngle();
  const dAz = curAz - prevCamAzimuth;
  const dPol = curPol - prevCamPolar;
  prevCamAzimuth = curAz;
  prevCamPolar = curPol;
  if (Math.abs(dAz) > 0.0001 || Math.abs(dPol) > 0.0001) {
    retroConsole.addLanyardImpulse(
      THREE.MathUtils.clamp(-dAz * 14, -2.5, 2.5),
      THREE.MathUtils.clamp(dPol * 10, -2.0, 2.0),
      THREE.MathUtils.clamp(-dAz * 18, -3.0, 3.0)
    );
  }

  // Smoothly glide the interactive studio raking light across the console & cartridge shells
  rakingLight.position.lerp(rakingTargetPos, 1 - Math.exp(-5.5 * Math.min(dt, 0.033)));

  // Animate subtle liquid-glass chromatic rim shimmer
  if (materials.liquidGlassPlinth?.uniforms?.uTime) {
    materials.liquidGlassPlinth.uniforms.uTime.value = elapsed;
  }

  retroConsole.update(dt);
  cabinet.update(dt, elapsed);
  vinyl.update(dt);
  screen.update(dt);
  syncTelemetry();
  updateCartCardPosition();
  updateVinylSwitcherPosition();

  renderer.render(scene, camera);
}

applyResponsiveSceneMode(true);
syncHudState();
animate();
