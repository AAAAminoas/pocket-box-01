import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sound } from "./sound.js";

// 6 Collectible Retro Vinyl Records across Beige / Klein Blue / Signal Red / Orange / Pink / Green!
const VINYL_RECORDS = [
  { id: 0, name: "01 · KLEIN GROOVE", discHex: 0x121317, topColor: "#002fa7", midColor: "#d92626", botColor: "#f4f0e6", title: "PB-01", sub: "KLEIN GROOVE" },
  { id: 1, name: "02 · COSMIC BLUE", discHex: 0x00268a, topColor: "#f4f0e6", midColor: "#f25c19", botColor: "#16171b", title: "SIDE B", sub: "COSMIC 96" },
  { id: 2, name: "03 · TOKYO RED", discHex: 0xb81d1d, topColor: "#16171b", midColor: "#eb5e95", botColor: "#f4f0e6", title: "TOKYO", sub: "33⅓ EDITION" },
  { id: 3, name: "04 · SOLAR ORANGE", discHex: 0xe65314, topColor: "#002fa7", midColor: "#f4f0e6", botColor: "#16171b", title: "SOLAR", sub: "BRAUN ORANGE" },
  { id: 4, name: "05 · SAKURA PINK", discHex: 0xd94e84, topColor: "#189b5b", midColor: "#f4f0e6", botColor: "#16171b", title: "SAKURA", sub: "RISO PINK" },
  { id: 5, name: "06 · EMERALD TAPE", discHex: 0x14824b, topColor: "#f25c19", midColor: "#f4f0e6", botColor: "#002fa7", title: "EMERALD", sub: "LO-FI ARCHIVE" },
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
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = rec.topColor === "#f4f0e6" ? "#16171b" : "#faf8f2";
  ctx.font = `24px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(rec.title, size / 2, size * 0.27);

  ctx.fillStyle = rec.botColor === "#f4f0e6" ? "#16171b" : "#faf8f2";
  ctx.font = `16px ${font}`;
  ctx.fillText(rec.sub, size / 2, size * 0.72);
  ctx.font = `13px ${font}`;
  ctx.fillText("STEREO 33", size / 2, size * 0.85);
}

export class VinylTurntable {
  constructor(materials) {
    this.materials = materials;
    this.root = new THREE.Group();

    // Resting pose (bottom-left corner) vs Upright Showcase Pose (stands up facing screen!)
    this.restPos = new THREE.Vector3(-2.55, -0.22, 2.15);
    this.restRot = new THREE.Euler(0.32, 0.24, 0.0);

    this.uprightPos = new THREE.Vector3(-2.15, 1.38, 3.25);
    this.uprightRot = new THREE.Euler(Math.PI / 2 - 0.14, 0.16, 0.0);

    this.root.position.copy(this.restPos);
    this.root.rotation.copy(this.restRot);
    this.root.scale.setScalar(1.06);

    this.recordIndex = 0;
    this.isPopped = false; // When true, ENTIRE turntable box + vinyl stands upright facing the screen!
    this.spinSpeed = 1.65;
    this.currentSpeed = 1.65;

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

    this.discGroup = new THREE.Group();
    this.tonearmPivot = new THREE.Group();
    this.hitMeshes = [];
    this.vinylMat = null;

    this.buildTurntable();
  }

  get currentRecord() {
    return VINYL_RECORDS[this.recordIndex];
  }

  buildTurntable() {
    const { rackPowderWhite, blackBezel, brushedMetal, redPOM, kleinABS } = this.materials;
    const { normalMap, roughnessMap } = createVinylGrooveTextures(512);

    this.labelCanvas = document.createElement("canvas");
    this.labelCanvas.width = 256;
    this.labelCanvas.height = 256;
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

    const labelMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 40),
      new THREE.MeshStandardMaterial({
        map: this.labelTex,
        roughness: 0.55,
        metalness: 0.02,
      })
    );
    labelMesh.rotation.x = -Math.PI / 2;
    labelMesh.position.y = 0.014;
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

    const playBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.08, 0.05, 20),
      kleinABS
    );
    playBtn.position.set(0.84, 0.175, 0.84);
    playBtn.userData = { type: "vinyl" };
    this.root.add(playBtn);
    this.hitMeshes.push(playBtn);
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
    this.vinylMat.color.setHex(rec.discHex);
    drawVinylLabel(this.labelCanvas, rec);
    this.labelTex.needsUpdate = true;

    sound.playRubberButtonPress(delta > 0 ? 3 : 0);

    // Elastic horizontal whip + slight lift + squash-and-stretch Q-bounce!
    this.spring.x = delta * 0.44;
    this.spring.velX = -delta * 2.6;
    this.spring.velY += 1.9;
    this.spring.velSquash += 2.6;
    return rec;
  }

  refreshLabel() {
    drawVinylLabel(this.labelCanvas, this.currentRecord);
    this.labelTex.needsUpdate = true;
  }

  update(dt) {
    const step = Math.min(dt, 0.033);

    // Spin continuously (slightly slower when held upright for record browsing)
    const targetSpeed = this.isPopped ? 0.55 : this.spinSpeed;
    this.currentSpeed += (targetSpeed - this.currentSpeed) * Math.min(1, step * 4.5);
    this.discGroup.rotation.y -= this.currentSpeed * step;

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

    // Tonearm rotates COUNTER-CLOCKWISE (+Y rotation viewed from above) completely clear of the vinyl record
    // when popped up, and smoothly swings clockwise back down onto the groove when resuming play!
    const targetArmY = this.isPopped ? 0.48 : 0.0;
    const targetArmX = this.isPopped ? -0.16 : 0.0;
    this.tonearmPivot.rotation.y += (targetArmY - this.tonearmPivot.rotation.y) * Math.min(1, step * 8.5);
    this.tonearmPivot.rotation.x += (targetArmX - this.tonearmPivot.rotation.x) * Math.min(1, step * 8.5);
  }
}
