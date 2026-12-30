import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sound } from "./sound.js";

// 6 Collectible Retro Vinyl Records across Beige / Klein Blue / Signal Red / Orange / Pink / Green!
const VINYL_RECORDS = [
  { id: 0, name: "01 · KLEIN GROOVE", discHex: 0x121317, ringHex: 0x002fa7, topColor: "#002fa7", midColor: "#d92626", botColor: "#f4f0e6", title: "PB-01", sub: "KLEIN GROOVE" },
  { id: 1, name: "02 · COSMIC BLUE", discHex: 0x0c1a45, ringHex: 0x1e56d9, topColor: "#f4f0e6", midColor: "#f25c19", botColor: "#16171b", title: "SIDE B", sub: "COSMIC 96" },
  { id: 2, name: "03 · TOKYO RED", discHex: 0x3b1014, ringHex: 0xd92626, topColor: "#16171b", midColor: "#eb5e95", botColor: "#f4f0e6", title: "TOKYO", sub: "33⅓ EDITION" },
  { id: 3, name: "04 · SOLAR ORANGE", discHex: 0x3d1c0c, ringHex: 0xf25c19, topColor: "#002fa7", midColor: "#f4f0e6", botColor: "#16171b", title: "SOLAR", sub: "BRAUN ORANGE" },
  { id: 4, name: "05 · SAKURA PINK", discHex: 0x3a1426, ringHex: 0xeb5e95, topColor: "#189b5b", midColor: "#f4f0e6", botColor: "#16171b", title: "SAKURA", sub: "RISO PINK" },
  { id: 5, name: "06 · EMERALD TAPE", discHex: 0x0d2b1d, ringHex: 0x189b5b, topColor: "#f25c19", midColor: "#f4f0e6", botColor: "#002fa7", title: "EMERALD", sub: "LO-FI ARCHIVE" },
];

// Procedural concentric vinyl micro-groove normal + roughness maps
function createVinylGrooveTextures(size = 512) {
  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext("2d");
  const nImg = nCtx.createImageData(size, size);
  const nd = nImg.data;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d");
  const rImg = rCtx.createImageData(size, size);
  const rd = rImg.data;

  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const idx = (y * size + x) * 4;

      const groove = Math.sin(dist * 460.0);
      const trackBand = Math.sin(dist * 26.0) > 0.88 ? 0.25 : 1.0;
      const slope = groove * 0.44 * trackBand;

      const nx = Math.cos(angle) * slope;
      const ny = Math.sin(angle) * slope;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      nd[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      nd[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      nd[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      nd[idx + 3] = 255;

      const rVal = 0.16 + (0.5 + 0.5 * groove) * 0.16 * trackBand;
      const rb = Math.round(rVal * 255);
      rd[idx] = rb;
      rd[idx + 1] = rb;
      rd[idx + 2] = rb;
      rd[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 16;

  return { normalMap, roughnessMap };
}

function drawVinylLabel(canvas, rec) {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  const font = '"x12y12pxMaruMinya", "ZpixFallback", monospace';

  ctx.fillStyle = rec.botColor;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = rec.topColor;
  ctx.fillRect(0, 0, size, size * 0.5);

  ctx.fillStyle = rec.midColor;
  ctx.fillRect(0, size * 0.46, size, size * 0.08);

  ctx.strokeStyle = "#16171b";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = rec.topColor === "#f4f0e6" ? "#16171b" : "#faf8f2";
  ctx.font = `44px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(rec.title, size / 2, size * 0.27);

  ctx.fillStyle = rec.botColor === "#f4f0e6" ? "#16171b" : "#faf8f2";
  ctx.font = `28px ${font}`;
  ctx.fillText(rec.sub, size / 2, size * 0.72);
  ctx.font = `22px ${font}`;
  ctx.fillText("STEREO 33", size / 2, size * 0.85);

  // Center spindle hole ring
  ctx.fillStyle = "#16171b";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

// Render live album cover art onto the spinning circular center label!
function drawAlbumCoverLabel(canvas, coverSource, themeCss = "#002fa7") {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
  ctx.clip();

  // Cover-fit draw so rectangular images never stretch
  const sw = coverSource.naturalWidth || coverSource.width || size;
  const sh = coverSource.naturalHeight || coverSource.height || size;
  const side = Math.min(sw, sh);
  const sx = (sw - side) / 2;
  const sy = (sh - side) / 2;
  ctx.drawImage(coverSource, sx, sy, side, side, 0, 0, size, size);

  // Subtle circular gloss vignette
  const rad = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.5);
  rad.addColorStop(0, "rgba(0,0,0,0.06)");
  rad.addColorStop(0.85, "rgba(0,0,0,0.0)");
  rad.addColorStop(1, "rgba(0,0,0,0.32)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Crisp outer theme-colored hairline ring around the center cover art
  ctx.strokeStyle = themeCss;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 7, 0, Math.PI * 2);
  ctx.stroke();

  // Center spindle hole + chrome rim
  ctx.fillStyle = "#141518";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.062, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 4;
  ctx.stroke();
}

export class VinylTurntable {
  constructor(materials) {
    this.materials = materials;
    this.root = new THREE.Group();

    // Resting pose (bottom-left corner) vs Upright Showcase Pose (stands up facing screen!)
    this.restPos = new THREE.Vector3(-2.55, 0.04, 2.02);
    this.restRot = new THREE.Euler(0.32, 0.24, 0.0);

    this.uprightPos = new THREE.Vector3(-2.15, 1.38, 3.25);
    this.uprightRot = new THREE.Euler(Math.PI / 2 - 0.14, 0.16, 0.0);

    this.root.position.copy(this.restPos);
    this.root.rotation.copy(this.restRot);
    this.root.scale.setScalar(1.06);

    this.recordIndex = 0;
    this.isPopped = false; // When true, ENTIRE turntable box + vinyl stands upright facing the screen!
    this.isPlaying = true; // Play / Pause state controlled by the Red Q-Bounce Triangle Button!
    this.isScrubbing = false; // True while user grabs & rotates the 3D vinyl disc to scrub song progress!
    this.spinSpeed = 1.65;
    this.currentSpeed = 1.65;

    // Live album cover state (when connected to QQ Music / NetEase Cloud Music)
    this.liveCoverSource = null;
    this.liveThemeCss = "#002fa7";
    this.targetDiscColor = new THREE.Color(VINYL_RECORDS[0].discHex);
    this.targetOuterRingColor = new THREE.Color(VINYL_RECORDS[0].ringHex);

    // Q-bounce spring for upright stand-up transition + left/right record swap!
    this.standProgress = 0;
    this.standVel = 0;
    this.spring = {
      y: 0,
      velY: 0,
      x: 0,
      velX: 0,
      squash: 0,
      velSquash: 0,
    };

    // Dedicated Q-bounce spring for the Red Play/Pause Triangle Button!
    this.playBtnGroup = new THREE.Group();
    this.playBtnBaseY = 0.185;
    this.playBtnSpring = {
      y: 0,
      velY: 0,
      squash: 0,
      velSquash: 0,
    };

    this.discGroup = new THREE.Group();
    this.tonearmPivot = new THREE.Group();
    this.hitMeshes = [];
    this.vinylMat = null;
    this.outerRingMat = null;

    this.buildTurntable();
  }

  get currentRecord() {
    return VINYL_RECORDS[this.recordIndex];
  }

  get records() {
    return VINYL_RECORDS;
  }

  selectRecord(idx) {
    const prev = this.recordIndex;
    const next = ((idx % VINYL_RECORDS.length) + VINYL_RECORDS.length) % VINYL_RECORDS.length;
    const delta = next >= prev ? 1 : -1;
    this.recordIndex = next;
    const rec = this.currentRecord;
    if (!this.liveCoverSource) {
      this.targetDiscColor.setHex(rec.discHex);
      this.targetOuterRingColor.setHex(rec.ringHex);
      drawVinylLabel(this.labelCanvas, rec);
      this.labelTex.needsUpdate = true;
    }
    this.triggerSwapBounce(delta);
    return rec;
  }

  buildTurntable() {
    const { rackPowderWhite, blackBezel, brushedMetal, redPOM } = this.materials;
    const { normalMap, roughnessMap } = createVinylGrooveTextures(512);

    this.labelCanvas = document.createElement("canvas");
    this.labelCanvas.width = 512;
    this.labelCanvas.height = 512;
    drawVinylLabel(this.labelCanvas, this.currentRecord);

    this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = THREE.SRGBColorSpace;
    this.labelTex.anisotropy = 16;

    // 1. Sleek Minimalist Turntable Deck Plinth
    const deck = new THREE.Mesh(
      new RoundedBoxGeometry(2.15, 0.16, 2.15, 4, 0.04),
      rackPowderWhite
    );
    deck.position.y = 0.08;
    deck.castShadow = true;
    deck.receiveShadow = true;
    deck.userData = { type: "vinyl" };
    this.root.add(deck);
    this.hitMeshes.push(deck);

    const platterWell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.96, 0.04, 48),
      blackBezel
    );
    platterWell.position.set(-0.08, 0.165, 0.02);
    this.root.add(platterWell);

    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.91, 0.93, 0.055, 48),
      brushedMetal
    );
    platter.position.set(-0.08, 0.195, 0.02);
    platter.castShadow = true;
    this.root.add(platter);

    // Fixed center spindle on platter
    const spindle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.028, 0.12, 16),
      brushedMetal
    );
    spindle.position.set(-0.08, 0.255, 0.02);
    this.root.add(spindle);

    // 2. Pop-up Spinning 3D Vinyl Record Disc
    this.baseDiscY = 0.232;
    this.discGroup.position.set(-0.08, this.baseDiscY, 0.02);
    this.root.add(this.discGroup);

    this.vinylMat = new THREE.MeshPhysicalMaterial({
      color: this.currentRecord.discHex,
      normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap,
      roughness: 0.85,
      metalness: 0.12,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      iridescence: 0.22,
      iridescenceThicknessRange: [180, 380],
    });

    const recordDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.89, 0.89, 0.024, 64),
      this.vinylMat
    );
    recordDisc.castShadow = true;
    recordDisc.receiveShadow = true;
    recordDisc.userData = { type: "vinyl" };
    this.discGroup.add(recordDisc);
    this.hitMeshes.push(recordDisc);

    // Outer Colored Vinyl Ring (real-time album cover dominant theme color!)
    this.outerRingMat = new THREE.MeshPhysicalMaterial({
      color: this.currentRecord.ringHex,
      normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap,
      roughness: 0.55,
      metalness: 0.08,
      clearcoat: 0.96,
      clearcoatRoughness: 0.1,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffffff),
    });

    // Top face colored outer vinyl ring band (r: 0.72 -> 0.892)
    const outerRingTop = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.892, 64),
      this.outerRingMat
    );
    outerRingTop.rotation.x = -Math.PI / 2;
    outerRingTop.position.y = 0.0132;
    outerRingTop.userData = { type: "vinyl" };
    this.discGroup.add(outerRingTop);
    this.hitMeshes.push(outerRingTop);

    // Outer perimeter vertical rim collar so the theme color is visible from side angles too!
    const outerRimEdge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.894, 0.894, 0.026, 64, 1, true),
      this.outerRingMat
    );
    outerRimEdge.userData = { type: "vinyl" };
    this.discGroup.add(outerRimEdge);

    // Enlarged spinning center album cover label (r = 0.365 for super legible cover art!)
    const labelMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.365, 48),
      new THREE.MeshStandardMaterial({
        map: this.labelTex,
        roughness: 0.42,
        metalness: 0.02,
      })
    );
    labelMesh.rotation.x = -Math.PI / 2;
    labelMesh.position.y = 0.0145;
    labelMesh.userData = { type: "vinyl" };
    this.discGroup.add(labelMesh);
    this.hitMeshes.push(labelMesh);

    // 3. Curved Brushed-Aluminum S-Tonearm + Signal Red Headshell
    const basePost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.14, 24),
      blackBezel
    );
    basePost.position.set(0.82, 0.22, -0.72);
    basePost.castShadow = true;
    this.root.add(basePost);

    this.tonearmPivot.position.set(0.84, 0.34, -0.74);
    this.root.add(this.tonearmPivot);

    const gimbal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.1, 20),
      brushedMetal
    );
    this.tonearmPivot.add(gimbal);

    const weight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.16, 20),
      blackBezel
    );
    weight.rotation.x = Math.PI / 2;
    weight.position.set(0, 0.01, -0.18);
    this.tonearmPivot.add(weight);

    // Curved S-tonearm tube resting cleanly ABOVE the vinyl surface (zero clipping!)
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.01, -0.1),
      new THREE.Vector3(-0.02, 0.01, 0.44),
      new THREE.Vector3(-0.14, -0.01, 0.88),
      new THREE.Vector3(-0.32, -0.03, 1.12),
    ]);
    const armTube = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, 28, 0.018, 10, false),
      brushedMetal
    );
    armTube.castShadow = true;
    this.tonearmPivot.add(armTube);

    // Signal Red phono cartridge headshell sitting cleanly ON TOP of the vinyl groove
    const headshell = new THREE.Mesh(
      new RoundedBoxGeometry(0.08, 0.044, 0.15, 2, 0.01),
      redPOM
    );
    headshell.position.set(-0.36, -0.042, 1.18);
    headshell.rotation.y = 0.52;
    headshell.castShadow = true;
    this.tonearmPivot.add(headshell);

    // 4. Signal Red Q-Bounce Play/Pause Button with Crisp White Play Triangle (▶)
    const btnCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.165, 0.032, 28),
      blackBezel
    );
    btnCollar.position.set(0.80, 0.168, 0.56);
    btnCollar.receiveShadow = true;
    btnCollar.userData = { type: "vinylPlayPause" };
    this.root.add(btnCollar);

    this.playBtnGroup.position.set(0.80, this.playBtnBaseY, 0.56);
    this.root.add(this.playBtnGroup);

    const redBtnMat = redPOM.clone();
    redBtnMat.color.setHex(0xd92626);
    redBtnMat.clearcoat = 0.55;
    redBtnMat.clearcoatRoughness = 0.22;

    const redCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.138, 0.068, 32),
      redBtnMat
    );
    redCap.castShadow = true;
    redCap.receiveShadow = true;
    redCap.userData = { type: "vinylPlayPause" };
    this.playBtnGroup.add(redCap);

    // Crisp White Play Triangle (▶) sitting flush on top of the red Q-bounce button
    const triShape = new THREE.Shape();
    triShape.moveTo(-0.045, -0.056);
    triShape.lineTo(0.064, 0.0);
    triShape.lineTo(-0.045, 0.056);
    triShape.closePath();

    const triGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.004,
      bevelThickness: 0.004,
    });
    triGeo.rotateX(-Math.PI / 2);

    const whiteTriMat = new THREE.MeshStandardMaterial({
      color: 0xfaf8f2,
      roughness: 0.3,
      metalness: 0.05,
      emissive: 0xffffff,
      emissiveIntensity: 0.14,
    });
    const triMesh = new THREE.Mesh(triGeo, whiteTriMat);
    triMesh.position.set(0.004, 0.036, 0.0);
    triMesh.userData = { type: "vinylPlayPause" };
    this.playBtnGroup.add(triMesh);

    // Invisible slightly larger hit cylinder so clicking the red button always feels effortless!
    const playHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    playHit.position.set(0, 0.02, 0);
    playHit.userData = { type: "vinylPlayPause" };
    this.playBtnGroup.add(playHit);

    // Put playHit FIRST in hitMeshes so it always wins priority over the deck beneath it!
    this.hitMeshes.unshift(playHit, triMesh, redCap, btnCollar);
  }

  // Trigger the juicy Q-bounce press on the Red Play/Pause Triangle Button!
  triggerPlayButtonBounce() {
    this.playBtnSpring.y = -0.034;
    this.playBtnSpring.velY = -0.55;
    this.playBtnSpring.squash = 1.65;
    this.playBtnSpring.velSquash = 4.2;
    sound.playRubberButtonPress(1);
  }

  setPlaying(shouldPlay) {
    this.isPlaying = Boolean(shouldPlay);
    return this.isPlaying;
  }

  // Click Red Q-Bounce Play/Pause Button:
  // Pauses/Resumes music + swings tonearm counter-clockwise clear + stops/resumes vinyl spin!
  togglePlayPause() {
    this.triggerPlayButtonBounce();
    this.isPlaying = !this.isPlaying;
    return this.isPlaying;
  }

  // Apply real-time album cover art to the spinning vinyl center + extracted theme color to outer ring!
  applyLiveAlbumCover(coverSource, themeHex, themeCss, withBounce = true) {
    this.liveCoverSource = coverSource;
    this.liveThemeCss = themeCss || "#002fa7";

    if (coverSource) {
      drawAlbumCoverLabel(this.labelCanvas, coverSource, this.liveThemeCss);
      this.labelTex.needsUpdate = true;
    }

    // Outer vinyl ring takes the vivid extracted album theme color!
    this.targetOuterRingColor.setHex(themeHex ?? 0x002fa7);

    // Main grooved inner vinyl disc takes a rich deep tinted dark vinyl tone matching the theme!
    const darkTint = new THREE.Color(themeHex ?? 0x002fa7).multiplyScalar(0.18);
    darkTint.add(new THREE.Color(0x101116));
    this.targetDiscColor.copy(darkTint);

    if (withBounce) {
      this.spring.velY += 1.5;
      this.spring.velSquash += 2.1;
    }
  }

  // Restore built-in local vinyl record appearance when disconnected from music account
  clearLiveAlbumCover() {
    this.liveCoverSource = null;
    const rec = this.currentRecord;
    this.targetDiscColor.setHex(rec.discHex);
    this.targetOuterRingColor.setHex(rec.ringHex);
    drawVinylLabel(this.labelCanvas, rec);
    this.labelTex.needsUpdate = true;
  }

  // Click turntable: ENTIRE turntable box + vinyl stands upright facing the screen with Q-bounce!
  togglePop() {
    this.isPopped = !this.isPopped;
    if (this.isPopped) {
      sound.playRubberButtonPress(2);
      this.standVel += 2.2;
      this.spring.velY += 1.6;
      this.spring.velSquash -= 1.8;
    } else {
      sound.playCartridgeSlide(false);
      this.standVel -= 1.8;
      this.spring.velSquash += 2.0;
    }
    return this.isPopped;
  }

  // Left/Right record swap with lively horizontal Q-bounce pop!
  switchRecord(delta) {
    this.recordIndex = (this.recordIndex + delta + VINYL_RECORDS.length) % VINYL_RECORDS.length;
    const rec = this.currentRecord;

    if (!this.liveCoverSource) {
      this.targetDiscColor.setHex(rec.discHex);
      this.targetOuterRingColor.setHex(rec.ringHex);
      drawVinylLabel(this.labelCanvas, rec);
      this.labelTex.needsUpdate = true;
    }

    sound.playRubberButtonPress(delta > 0 ? 3 : 0);

    // Elastic horizontal whip + slight lift + squash-and-stretch Q-bounce!
    this.spring.x = delta * 0.44;
    this.spring.velX = -delta * 2.6;
    this.spring.velY += 1.9;
    this.spring.velSquash += 2.6;
    return rec;
  }

  triggerSwapBounce(delta = 1) {
    sound.playRubberButtonPress(delta > 0 ? 3 : 0);
    this.spring.x = delta * 0.42;
    this.spring.velX = -delta * 2.5;
    this.spring.velY += 1.8;
    this.spring.velSquash += 2.4;
  }

  refreshLabel() {
    if (this.liveCoverSource) {
      drawAlbumCoverLabel(this.labelCanvas, this.liveCoverSource, this.liveThemeCss);
    } else {
      drawVinylLabel(this.labelCanvas, this.currentRecord);
    }
    this.labelTex.needsUpdate = true;
  }

  getDiscCenterWorldPos(target = new THREE.Vector3()) {
    this.discGroup.updateMatrixWorld(true);
    return this.discGroup.getWorldPosition(target);
  }

  // Direct DJ vinyl grab-and-spin rotation!
  applyScrubRotation(dAngle) {
    this.discGroup.rotation.y += dAngle;
  }

  update(dt) {
    const step = Math.min(dt, 0.033);

    // Smooth real-time outer vinyl ring & disc theme color transition!
    const colorAlpha = Math.min(1, step * 5.2);
    this.outerRingMat.color.lerp(this.targetOuterRingColor, colorAlpha);
    this.vinylMat.color.lerp(this.targetDiscColor, colorAlpha);

    // Spin continuously when playing (pause auto-spin while user is grabbing & scrubbing the vinyl!)
    if (!this.isScrubbing) {
      const targetSpeed = !this.isPlaying ? 0.0 : this.isPopped ? 0.55 : this.spinSpeed;
      this.currentSpeed += (targetSpeed - this.currentSpeed) * Math.min(1, step * 5.5);
      if (Math.abs(this.currentSpeed) > 0.001) {
        this.discGroup.rotation.y -= this.currentSpeed * step;
      }
    }

    // 1. Underdamped Q-bounce spring for standing the ENTIRE turntable box upright facing the screen!
    const targetStand = this.isPopped ? 1.0 : 0.0;
    this.standVel += (120 * (targetStand - this.standProgress) - 11.5 * this.standVel) * step;
    this.standProgress += this.standVel * step;

    const p = this.standProgress;
    this.root.position.lerpVectors(this.restPos, this.uprightPos, p);
    this.root.rotation.set(
      THREE.MathUtils.lerp(this.restRot.x, this.uprightRot.x, p),
      THREE.MathUtils.lerp(this.restRot.y, this.uprightRot.y, p),
      THREE.MathUtils.lerp(this.restRot.z, this.uprightRot.z, p)
    );

    // 2. Disc-level Q-bounce spring for subtle lift & left/right record swap!
    const s = this.spring;
    const targetDiscY = this.isPopped ? 0.14 : 0.0;
    s.velY += (175 * (targetDiscY - s.y) - 12 * s.velY) * step;
    s.y += s.velY * step;

    s.velX += (-180 * s.x - 13 * s.velX) * step;
    s.x += s.velX * step;

    s.velSquash += (-210 * s.squash - 12 * s.velSquash) * step;
    s.squash += s.velSquash * step;

    const sq = THREE.MathUtils.clamp(s.squash * 0.055, -0.1, 0.12);
    this.discGroup.position.set(-0.08 + s.x, this.baseDiscY + Math.max(0, s.y), 0.02);
    this.discGroup.scale.set(1 + sq * 0.65, 1 - sq, 1 + sq * 0.65);

    // 3. Dedicated Red Play/Pause Triangle Button Q-Bounce Spring!
    const pb = this.playBtnSpring;
    pb.velY += (-260 * pb.y - 14 * pb.velY) * step;
    pb.y += pb.velY * step;

    pb.velSquash += (-280 * pb.squash - 13 * pb.velSquash) * step;
    pb.squash += pb.velSquash * step;

    const pbSq = THREE.MathUtils.clamp(pb.squash * 0.08, -0.14, 0.18);
    this.playBtnGroup.position.y = this.playBtnBaseY + pb.y;
    this.playBtnGroup.scale.set(1 + pbSq * 0.65, 1 - pbSq, 1 + pbSq * 0.65);

    // 4. Tonearm rotates COUNTER-CLOCKWISE (+Y rotation viewed from above) completely clear of the vinyl
    // BOTH when paused via the Red Play/Pause button AND when popped upright!
    const armOffRecord = !this.isPlaying || this.isPopped;
    const targetArmY = armOffRecord ? 0.48 : 0.0;
    const targetArmX = armOffRecord ? -0.16 : 0.0;
    this.tonearmPivot.rotation.y += (targetArmY - this.tonearmPivot.rotation.y) * Math.min(1, step * 8.5);
    this.tonearmPivot.rotation.x += (targetArmX - this.tonearmPivot.rotation.x) * Math.min(1, step * 8.5);
  }
}
