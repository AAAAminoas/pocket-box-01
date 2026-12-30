import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createContactShadowTexture } from "./materials.js";
import { sound } from "./sound.js";

// Helper: Asymmetric iconic retro handheld silhouette (Game Boy DMG-01 / Analogue Pocket style)
// Features a larger ergonomic palm curve on the bottom-right corner!
function createHandheldShape(w, h, r = 0.24, rBottomRight = 0.56) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - rBottomRight, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rBottomRight);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Helper: Rounded rectangle path/shape
function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Helper: Hollow recessed screen bezel frame (real inward cavity, NOT a flat box!)
function createHollowBezelGeometry(outerW, outerH, outerR, innerW, innerH, innerR, depth) {
  const shape = createRoundedRectShape(outerW, outerH, outerR);
  const hole = new THREE.Path();
  const hx = -innerW / 2 + 0.06; // slightly offset right to make room for left battery LED
  const hy = -innerH / 2 + 0.04;
  hole.moveTo(hx + innerR, hy);
  hole.lineTo(hx + innerW - innerR, hy);
  hole.quadraticCurveTo(hx + innerW, hy, hx + innerW, hy + innerR);
  hole.lineTo(hx + innerW, hy + innerH - innerR);
  hole.quadraticCurveTo(hx + innerW, hy + innerH, hx + innerW - innerR, hy + innerH);
  hole.lineTo(hx + innerR, hy + innerH);
  hole.quadraticCurveTo(hx, hy + innerH, hx, hy + innerH - innerR);
  hole.lineTo(hx, hy + innerR);
  hole.quadraticCurveTo(hx, hy, hx + innerR, hy);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 5,
  });
  geo.center();
  return geo;
}

// LatheGeometry: Ergonomic concave/filleted circular button cap (bottom-to-top for outward normals!)
function createSculptedButtonGeo() {
  const pts = [
    new THREE.Vector2(0.14, -0.065),
    new THREE.Vector2(0.158, -0.055), // tapered skirt
    new THREE.Vector2(0.152, 0.055),
    new THREE.Vector2(0.145, 0.084), // smooth top edge fillet
    new THREE.Vector2(0.125, 0.098), // outer rim crest
    new THREE.Vector2(0.075, 0.092),
    new THREE.Vector2(0.0, 0.088),   // slightly concave thumb dish center
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateX(Math.PI / 2);
  return geo;
}

// LatheGeometry: Stepped chamfered circular button collar well
function createButtonCollarGeo() {
  const pts = [
    new THREE.Vector2(0.162, -0.02),
    new THREE.Vector2(0.166, 0.028),
    new THREE.Vector2(0.184, 0.032),
    new THREE.Vector2(0.205, 0.012),
    new THREE.Vector2(0.212, -0.015),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateX(Math.PI / 2);
  return geo;
}

// LatheGeometry: Corrugated accordion rubber dust-boot for the mechanical joystick
function createDustBootGeo() {
  const pts = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = t * 0.21;
    const baseR = 0.26 * (1 - t) + 0.082 * t;
    const pleat = Math.sin(t * Math.PI * 6) * 0.022 * (1 - t * 0.4);
    pts.push(new THREE.Vector2(baseR + pleat, z));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateX(Math.PI / 2);
  return geo;
}

// LatheGeometry: Sculpted concave thumb-stick cap (bottom-to-top for outward normals!)
function createThumbCapGeo() {
  const pts = [
    new THREE.Vector2(0.18, -0.05),
    new THREE.Vector2(0.235, -0.035),
    new THREE.Vector2(0.26, 0.02),
    new THREE.Vector2(0.252, 0.058), // rounded edge
    new THREE.Vector2(0.215, 0.072), // raised tactile outer lip
    new THREE.Vector2(0.12, 0.056),
    new THREE.Vector2(0.0, 0.048),   // ergonomic concave center
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function drawFaceplateDecal(canvas) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 1024, 1600);

  const font = '"x12y12pxMaruMinya", "ZpixFallback", monospace';

  // Top-left industrial silkscreen above recessed screen bezel
  ctx.fillStyle = "#002fa7";
  ctx.font = `32px ${font}`;
  ctx.textAlign = "left";
  ctx.fillText("POCKET-BOX 01", 86, 76);

  // Braun-style color registration ticks
  ctx.fillStyle = "#d92626";
  ctx.fillRect(410, 60, 52, 12);
  ctx.fillStyle = "#16171b";
  ctx.fillRect(470, 60, 22, 12);

  // Right side technical stamp
  ctx.fillStyle = "#524c42";
  ctx.font = `22px ${font}`;
  ctx.textAlign = "right";
  ctx.fillText("STEREO · MECH-8", 936, 74);

  // Control cluster silkscreen labels
  ctx.fillStyle = "#16171b";
  ctx.font = `22px ${font}`;
  ctx.textAlign = "center";
  ctx.fillText("Q-ACTION", 268, 1340);

  ctx.fillStyle = "#002fa7";
  ctx.fillText("8-WAY STICK", 748, 1340);

  // Bottom center subtle serial
  ctx.fillStyle = "#6d6659";
  ctx.font = `20px ${font}`;
  ctx.fillText("NO. 0996 // EDM-ABS", 498, 1518);
}

function createFaceplateDecalTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1600;
  drawFaceplateDecal(canvas);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas, tex };
}

// 8-way mechanical joystick detent directions
const DETENT_DIRS = [
  { name: "CENTER", x: 0, y: 0 },
  { name: "UP", x: 0, y: 1 },
  { name: "UP-RIGHT", x: 0.707, y: 0.707 },
  { name: "RIGHT", x: 1, y: 0 },
  { name: "DOWN-RIGHT", x: 0.707, y: -0.707 },
  { name: "DOWN", x: 0, y: -1 },
  { name: "DOWN-LEFT", x: -0.707, y: -0.707 },
  { name: "LEFT", x: -1, y: 0 },
  { name: "UP-LEFT", x: -0.707, y: 0.707 },
];

export class RetroConsole {
  constructor(materials, screen) {
    this.materials = materials;
    this.screen = screen;

    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.root.add(this.bodyGroup);

    // Noticeably slender, elongated vertical retro handheld proportions (ratio ~1 : 1.60!)
    this.W = 2.52;
    this.H = 4.04;
    this.D = 0.7;

    // Unified Q-bounce 2nd-order spring physics state (for the 4 left circular buttons!)
    this.spring = {
      posY: 0,
      velY: 0,
      rotX: 0,
      velRotX: 0,
      rotZ: 0,
      velRotZ: 0,
      rotY: 0,
      velRotY: 0,
      squash: 0,
      velSquash: 0,
    };

    this.buttons = [];
    this.buttonMeshes = [];

    this.joystick = {
      pivot: null,
      hitMesh: null,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0,
      velX: 0,
      velY: 0,
      activeDetent: 0,
      isDragging: false,
      maxTilt: 0.44,
    };

    this.powerLedMat = null;
    this.slotAnchor = new THREE.Object3D();

    // Articulated braided paracord lanyard pendulum physics state
    this.lanyard = {
      pivot: null,
      angleZ: 0,
      velZ: 0,
      angleX: 0,
      velX: 0,
      angleY: 0,
      velY: 0,
    };

    this.buildShell();
    this.buildScreenAssembly();
    this.buildLeftFourButtons();
    this.buildRightMechanicalJoystick();
    this.buildMicroDetails();
    this.buildContactShadow();

    this.baseY = this.H / 2 + 0.05;
    this.baseRotX = -0.14;
    this.userRotY = 0.05;
    this.userRotX = 0.0;
    this.targetUserRotY = 0.05;
    this.targetUserRotX = 0.0;
    this.bodyGroup.position.set(0, this.baseY, 0);
    this.bodyGroup.rotation.set(this.baseRotX, this.userRotY, 0);
  }

  buildShell() {
    const { beigeABS, kleinABS, redPOM, blackBezel, whitePOM, brassPins } = this.materials;
    const W = this.W;
    const H = this.H;

    // 1. Sculpted Asymmetric Front Beige ABS Faceplate (larger bottom-right ergonomic curve!)
    const frontShape = createHandheldShape(W, H, 0.25, 0.56);
    const frontGeo = new THREE.ExtrudeGeometry(frontShape, {
      depth: 0.25,
      bevelEnabled: true,
      bevelThickness: 0.075,
      bevelSize: 0.068,
      bevelSegments: 10,
    });
    frontGeo.center();
    const frontMesh = new THREE.Mesh(frontGeo, beigeABS);
    frontMesh.position.z = 0.16;
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = true;
    this.bodyGroup.add(frontMesh);

    // 2. Recessed charcoal wrap-around parting seam (industrial housing split line)
    const seamShape = createHandheldShape(W - 0.025, H - 0.025, 0.24, 0.54);
    const seamGeo = new THREE.ExtrudeGeometry(seamShape, {
      depth: 0.06,
      bevelEnabled: false,
    });
    seamGeo.center();
    const seamMesh = new THREE.Mesh(seamGeo, blackBezel);
    seamMesh.position.z = 0.0;
    this.bodyGroup.add(seamMesh);

    // 3. Sculpted Rear & Mid Klein Blue Shell
    const backShape = createHandheldShape(W, H, 0.25, 0.56);
    const backGeo = new THREE.ExtrudeGeometry(backShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.085,
      bevelSize: 0.068,
      bevelSegments: 10,
    });
    backGeo.center();
    const backMesh = new THREE.Mesh(backGeo, kleinABS);
    backMesh.position.z = -0.21;
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;
    this.bodyGroup.add(backMesh);

    // 4. Sculpted Top Shoulder L / R Trigger Bumpers (Klein Blue Left, Signal Red Right!)
    const lBumper = new THREE.Mesh(
      new RoundedBoxGeometry(0.48, 0.1, 0.28, 4, 0.04),
      kleinABS
    );
    lBumper.position.set(-0.86, H / 2 + 0.052, -0.14);
    lBumper.rotation.z = 0.06;
    lBumper.castShadow = true;
    this.bodyGroup.add(lBumper);

    const rBumper = new THREE.Mesh(
      new RoundedBoxGeometry(0.48, 0.1, 0.28, 4, 0.04),
      redPOM
    );
    rBumper.position.set(0.86, H / 2 + 0.052, -0.14);
    rBumper.rotation.z = -0.06;
    rBumper.castShadow = true;
    this.bodyGroup.add(rBumper);

    // 5. Horizontal Molded Side Grip Ribs (tactile ergonomic detail on both sides)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const rib = new THREE.Mesh(
          new RoundedBoxGeometry(0.03, 0.032, 0.38, 2, 0.01),
          blackBezel
        );
        rib.position.set(side * (W / 2 + 0.058), -0.35 - i * 0.11, -0.08);
        this.bodyGroup.add(rib);
      }
    }

    // 6. Silkscreened faceplate typography overlay
    const decalBundle = createFaceplateDecalTexture();
    this.decalCanvas = decalBundle.canvas;
    this.decalTex = decalBundle.tex;
    const decalMat = new THREE.MeshBasicMaterial({
      map: this.decalTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const decalPlane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.14, H - 0.14), decalMat);
    decalPlane.position.set(0, 0, 0.366);
    this.bodyGroup.add(decalPlane);

    // 7. Sculpted Top Cartridge Bay with Chamfered White Collar & Gold Contact Pins
    const slotW = 1.54;
    const slotD = 0.3;
    const collar = new THREE.Mesh(
      new RoundedBoxGeometry(slotW + 0.14, 0.09, slotD + 0.1, 4, 0.025),
      whitePOM
    );
    collar.position.set(0, H / 2 + 0.045, -0.14);
    collar.castShadow = true;
    this.bodyGroup.add(collar);

    const innerCut = new THREE.Mesh(
      new THREE.BoxGeometry(slotW - 0.06, 0.095, slotD - 0.05),
      blackBezel
    );
    innerCut.position.set(0, H / 2 + 0.052, -0.14);
    this.bodyGroup.add(innerCut);

    for (let i = -7; i <= 7; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.05, 0.075), brassPins);
      pin.position.set(i * 0.092, H / 2 + 0.04, -0.14);
      this.bodyGroup.add(pin);
    }

    this.slotAnchor.position.set(0, H / 2 + 0.43, -0.14);
    this.bodyGroup.add(this.slotAnchor);
  }

  buildScreenAssembly() {
    const { blackBezel, kleinABS, redPOM, screenGlass, brushedMetal } = this.materials;

    const bezelW = 2.16;
    const bezelH = 1.78;
    const lcdW = 1.66;
    const lcdH = 1.44;
    const screenY = 0.92;

    // 1. REAL Hollow Recessed Screen Frame (inward depth cavity!)
    const hollowBezelGeo = createHollowBezelGeometry(
      bezelW,
      bezelH,
      0.13,
      lcdW + 0.04,
      lcdH + 0.04,
      0.04,
      0.055
    );
    const bezelMesh = new THREE.Mesh(hollowBezelGeo, blackBezel);
    bezelMesh.position.set(0, screenY, 0.376);
    bezelMesh.castShadow = true;
    bezelMesh.receiveShadow = true;
    this.bodyGroup.add(bezelMesh);

    // 2. Dark backing plate behind the recessed LCD cavity
    const backPlate = new THREE.Mesh(new THREE.PlaneGeometry(bezelW - 0.08, bezelH - 0.08), blackBezel);
    backPlate.position.set(0, screenY, 0.368);
    this.bodyGroup.add(backPlate);

    // 3. Recessed Dynamic LCD Screen Plane (sits INSIDE the hollow bezel cavity!)
    const lcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(lcdW, lcdH), this.screen.material);
    lcdMesh.position.set(0.06, screenY + 0.04, 0.388);
    this.bodyGroup.add(lcdMesh);

    // 4. Flush Protective Glass Cover seated cleanly over the recessed LCD
    const glassMesh = new THREE.Mesh(new THREE.PlaneGeometry(lcdW + 0.04, lcdH + 0.04), screenGlass);
    glassMesh.position.set(0.06, screenY + 0.04, 0.412);
    this.bodyGroup.add(glassMesh);
    this.screenMeshes = [glassMesh, lcdMesh];

    // 5. Restored 5-color Braun/Risograph precision accent strips along bottom bezel lip!
    const { orangePOM, greenPOM, pinkPOM } = this.materials;
    const accentBars = [
      { w: 0.62, x: -0.52, mat: kleinABS },
      { w: 0.34, x: 0.0, mat: redPOM },
      { w: 0.26, x: 0.34, mat: orangePOM },
      { w: 0.22, x: 0.62, mat: greenPOM },
      { w: 0.16, x: 0.85, mat: pinkPOM },
    ];
    for (const bar of accentBars) {
      const m = new THREE.Mesh(
        new RoundedBoxGeometry(bar.w, 0.03, 0.016, 2, 0.006),
        bar.mat
      );
      m.position.set(bar.x, screenY - 0.79, 0.422);
      this.bodyGroup.add(m);
    }

    // 6. Recessed Metallic LED Bezel Ring + Glowing Battery/Cartridge LED
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.05, 0.013, 12, 24),
      brushedMetal
    );
    ledRing.position.set(-0.91, screenY + 0.05, 0.422);
    this.bodyGroup.add(ledRing);

    this.powerLedMat = new THREE.MeshStandardMaterial({
      color: 0x552222,
      emissive: new THREE.Color(0xd62828),
      emissiveIntensity: 0.14,
      roughness: 0.18,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 16), this.powerLedMat);
    led.position.set(-0.91, screenY + 0.05, 0.42);
    this.bodyGroup.add(led);
  }

  // Left side: 4 sculpted circular buttons arranged in a cross/diamond (LatheGeometry wells + caps)
  buildLeftFourButtons() {
    const { beigeRecess, kleinABS, redPOM, whitePOM, blackBezel } = this.materials;

    const clusterX = -0.58;
    const clusterY = -0.78;
    const offset = 0.31;

    // Sculpted circular recessed control dish with subtle chamfered rim
    const dishPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.52, 0.0),
      new THREE.Vector2(0.56, 0.024),
      new THREE.Vector2(0.6, 0.024),
      new THREE.Vector2(0.62, 0.0),
    ];
    const dishGeo = new THREE.LatheGeometry(dishPts, 48);
    dishGeo.rotateX(Math.PI / 2);
    const dish = new THREE.Mesh(dishGeo, beigeRecess);
    dish.position.set(clusterX, clusterY, 0.354);
    dish.receiveShadow = true;
    this.bodyGroup.add(dish);

    const collarGeo = createButtonCollarGeo();
    const capGeo = createSculptedButtonGeo();

    // Restored classic cross button palette: Klein Blue ▲▼, Crisp White ◄, Signal Red ►
    const specs = [
      { id: "UP", key: "KeyW", label: "▲ UP", x: 0, y: offset, mat: kleinABS, dx: 0, dy: -1, pitch: 2 },
      { id: "DOWN", key: "KeyS", label: "▼ DOWN", x: 0, y: -offset, mat: kleinABS, dx: 0, dy: 1, pitch: -1 },
      { id: "LEFT", key: "KeyA", label: "◀ LEFT", x: -offset, y: 0, mat: whitePOM, dx: -1, dy: 0, pitch: 0 },
      { id: "RIGHT", key: "KeyD", label: "▶ RIGHT", x: offset, y: 0, mat: redPOM, dx: 1, dy: 0, pitch: 1 },
    ];

    for (const sp of specs) {
      const bx = clusterX + sp.x;
      const by = clusterY + sp.y;

      // Stepped chamfered collar well around each button
      const collar = new THREE.Mesh(collarGeo, blackBezel);
      collar.position.set(bx, by, 0.365);
      collar.receiveShadow = true;
      this.bodyGroup.add(collar);

      // Sculpted ergonomic button cap
      const btnGroup = new THREE.Group();
      const restZ = 0.425;
      btnGroup.position.set(bx, by, restZ);

      const capMesh = new THREE.Mesh(capGeo, sp.mat);
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      btnGroup.add(capMesh);

      // Raised sculpted directional chevron inside thumb dish
      const arrowShape = new THREE.Shape();
      arrowShape.moveTo(0, 0.046);
      arrowShape.lineTo(-0.038, -0.026);
      arrowShape.lineTo(0.038, -0.026);
      arrowShape.closePath();
      const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 2,
      });
      const arrow = new THREE.Mesh(
        arrowGeo,
        sp.mat === whitePOM ? blackBezel : whitePOM
      );
      arrow.position.z = 0.092;
      if (sp.id === "DOWN") arrow.rotation.z = Math.PI;
      if (sp.id === "LEFT") arrow.rotation.z = Math.PI / 2;
      if (sp.id === "RIGHT") arrow.rotation.z = -Math.PI / 2;
      btnGroup.add(arrow);

      this.bodyGroup.add(btnGroup);

      const btnObj = {
        ...sp,
        group: btnGroup,
        restZ,
        pressed: false,
        pressAmount: 0,
      };

      capMesh.userData = { type: "button", button: btnObj };
      arrow.userData = { type: "button", button: btnObj };
      this.buttons.push(btnObj);
      this.buttonMeshes.push(capMesh, arrow);
    }
  }

  // Right side: CNC-machined mechanical joystick with corrugated dust-boot & hex mounting bolts
  buildRightMechanicalJoystick() {
    const { blackBezel, blackRubber, brushedMetal, redPOM, whitePOM } = this.materials;

    const jx = 0.56;
    const jy = -0.76;

    // 1. Stepped CNC-machined octagonal restrictor gate collar
    const outerGate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.48, 0.085, 8),
      blackBezel
    );
    outerGate.rotation.x = Math.PI / 2;
    outerGate.rotation.y = Math.PI / 8;
    outerGate.position.set(jx, jy, 0.378);
    outerGate.castShadow = true;
    outerGate.receiveShadow = true;
    this.bodyGroup.add(outerGate);

    // 4 tiny brushed-metal hex socket mounting bolts at the diagonal gate corners
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.02, 6),
        brushedMetal
      );
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(
        jx + Math.cos(ang) * 0.39,
        jy + Math.sin(ang) * 0.39,
        0.424
      );
      this.bodyGroup.add(bolt);
    }

    // 4 cardinal red direction index notches
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const tick = new THREE.Mesh(
        new RoundedBoxGeometry(0.026, 0.075, 0.018, 2, 0.005),
        redPOM
      );
      tick.position.set(
        jx + Math.sin(ang) * 0.4,
        jy + Math.cos(ang) * 0.4,
        0.424
      );
      tick.rotation.z = -ang;
      this.bodyGroup.add(tick);
    }

    // Deep dark gate socket well
    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.31, 0.1, 28),
      blackRubber
    );
    socket.rotation.x = Math.PI / 2;
    socket.position.set(jx, jy, 0.375);
    this.bodyGroup.add(socket);

    // 2. Articulated Mechanical Joystick Pivot
    const pivot = new THREE.Group();
    pivot.position.set(jx, jy, 0.36);
    this.bodyGroup.add(pivot);
    this.joystick.pivot = pivot;

    // Corrugated accordion rubber dust-boot bellows!
    const dustBoot = new THREE.Mesh(createDustBootGeo(), blackRubber);
    dustBoot.position.z = 0.04;
    dustBoot.castShadow = true;
    pivot.add(dustBoot);

    // Tapered brushed steel shaft
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.074, 0.22, 24),
      brushedMetal
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.26;
    shaft.castShadow = true;
    pivot.add(shaft);

    // Anodized Signal Red under-collar ring
    const redRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.19, 0.045, 32),
      redPOM
    );
    redRing.rotation.x = Math.PI / 2;
    redRing.position.z = 0.355;
    redRing.castShadow = true;
    pivot.add(redRing);

    // Sculpted concave micro-knurled elastomer thumb cap (LatheGeometry!)
    const thumbCap = new THREE.Mesh(createThumbCapGeo(), blackRubber);
    thumbCap.position.z = 0.395;
    thumbCap.castShadow = true;
    thumbCap.receiveShadow = true;
    pivot.add(thumbCap);

    // Crisp recessed white index ring inside thumb dish
    const centerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.012, 10, 24),
      whitePOM
    );
    centerRing.position.z = 0.448;
    pivot.add(centerRing);

    // Invisible generous hit sphere for smooth dragging
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 16, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.position.z = 0.38;
    hitSphere.userData = { type: "joystick" };
    pivot.add(hitSphere);
    this.joystick.hitMesh = hitSphere;
  }

  buildMicroDetails() {
    const { blackBezel, redPOM, orangePOM, brushedMetal, whitePOM } = this.materials;

    // 0. NEW Horizontal Capsule START Button (starts/pauses Built-In Tetris!)
    const startX = -0.02;
    const startY = -1.28;
    const startWell = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.088, 0.34, 8, 20),
      blackBezel
    );
    startWell.rotation.z = Math.PI / 2;
    startWell.position.set(startX, startY, 0.358);
    this.bodyGroup.add(startWell);

    this.startBtn = {
      mesh: null,
      restZ: 0.402,
      pressed: false,
      pressAmount: 0,
    };
    const startCap = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.32, 10, 20),
      orangePOM
    );
    startCap.rotation.z = Math.PI / 2;
    startCap.position.set(startX, startY, this.startBtn.restZ);
    startCap.castShadow = true;
    startCap.receiveShadow = true;
    startCap.userData = { type: "startButton" };
    this.bodyGroup.add(startCap);
    this.startBtn.mesh = startCap;
    this.buttonMeshes.push(startCap);

    // 1. Dieter Rams / Braun T3 Precision Circular Perforated Speaker Grille (19 acoustic holes!)
    const spkX = -0.02;
    const spkY = -1.64;
    const holeGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12);
    holeGeo.rotateX(Math.PI / 2);

    const holeCoords = [[0, 0]];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      holeCoords.push([Math.cos(a) * 0.068, Math.sin(a) * 0.068]);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      holeCoords.push([Math.cos(a) * 0.135, Math.sin(a) * 0.135]);
    }
    for (const [hx, hy] of holeCoords) {
      const hole = new THREE.Mesh(holeGeo, blackBezel);
      hole.position.set(spkX + hx, spkY + hy, 0.362);
      this.bodyGroup.add(hole);
    }

    // 2. Left-side Dual Tactile Controls:
    //    Top (Safety Orange): Activate / Restart Tetris Game
    //    Bottom (Longer Signal Red): Exit / End Tetris Game completely!
    const switchTrack = new THREE.Mesh(
      new RoundedBoxGeometry(0.04, 0.88, 0.2, 2, 0.01),
      blackBezel
    );
    switchTrack.position.set(-this.W / 2 - 0.055, 0.46, -0.05);
    this.bodyGroup.add(switchTrack);

    this.tetrisSwitch = {
      mesh: null,
      restX: -this.W / 2 - 0.082,
      active: false,
      pressPulse: 0,
    };
    const pwrSwitch = new THREE.Mesh(
      new RoundedBoxGeometry(0.095, 0.22, 0.15, 3, 0.02),
      orangePOM
    );
    pwrSwitch.position.set(this.tetrisSwitch.restX, 0.72, -0.05);
    pwrSwitch.castShadow = true;
    pwrSwitch.userData = { type: "tetrisSwitch" };
    this.bodyGroup.add(pwrSwitch);
    this.tetrisSwitch.mesh = pwrSwitch;
    this.buttonMeshes.push(pwrSwitch);

    this.tetrisExitBtn = {
      mesh: null,
      restX: -this.W / 2 - 0.082,
      pressPulse: 0,
    };
    const exitSwitch = new THREE.Mesh(
      new RoundedBoxGeometry(0.095, 0.36, 0.15, 3, 0.02),
      redPOM
    );
    exitSwitch.position.set(this.tetrisExitBtn.restX, 0.31, -0.05);
    exitSwitch.castShadow = true;
    exitSwitch.userData = { type: "tetrisExitSwitch" };
    this.bodyGroup.add(exitSwitch);
    this.tetrisExitBtn.mesh = exitSwitch;
    this.buttonMeshes.push(exitSwitch);

    // 3. Right-side knurled rotary volume thumbwheel
    const volWheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.075, 24),
      blackBezel
    );
    volWheel.rotation.z = Math.PI / 2;
    volWheel.position.set(this.W / 2 + 0.045, 0.34, -0.08);
    this.bodyGroup.add(volWheel);

    // 4. Side brushed metal hex screws
    const screwCoords = [
      [-this.W / 2 - 0.06, 1.24, -0.16],
      [-this.W / 2 - 0.06, -1.16, -0.16],
      [this.W / 2 + 0.06, 1.24, -0.16],
      [this.W / 2 + 0.06, -1.12, -0.16],
    ];
    for (const [sx, sy, sz] of screwCoords) {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.025, 6),
        brushedMetal
      );
      screw.rotation.z = Math.PI / 2;
      screw.position.set(sx, sy, sz);
      this.bodyGroup.add(screw);
    }

    // 5. Top-right machined lanyard lug + ARTICULATED BRAIDED PARACORD WRIST LANYARD with physics pivot!
    const lugX = this.W / 2 + 0.055;
    const lugY = this.H / 2 - 0.36;
    const lugZ = -0.14;

    const lug = new THREE.Mesh(
      new THREE.TorusGeometry(0.092, 0.026, 12, 24),
      brushedMetal
    );
    lug.position.set(lugX, lugY, lugZ);
    lug.rotation.y = Math.PI / 6;
    this.bodyGroup.add(lug);

    // Lanyard pivot attached directly to the metal lug — swings freely with gravity & inertia!
    const lanyardPivot = new THREE.Group();
    lanyardPivot.position.set(lugX + 0.055, lugY, lugZ);
    this.bodyGroup.add(lanyardPivot);
    this.lanyard.pivot = lanyardPivot;

    // Thin matte-black attachment thread loop passing through the metal lug
    const tetherCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.0, 0),
      new THREE.Vector3(0.05, -0.05, 0.01),
      new THREE.Vector3(0.11, -0.16, 0.0),
    ]);
    const tether = new THREE.Mesh(
      new THREE.TubeGeometry(tetherCurve, 14, 0.016, 8, false),
      blackBezel
    );
    lanyardPivot.add(tether);

    // Machined brushed-steel lanyard barrel clasp + matte black crimp collar
    const clasp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.052, 0.14, 20),
      brushedMetal
    );
    clasp.position.set(0.125, -0.21, 0.0);
    clasp.rotation.z = 0.28;
    clasp.castShadow = true;
    lanyardPivot.add(clasp);

    const crimp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.056, 0.045, 20),
      blackBezel
    );
    crimp.position.set(0.15, -0.29, 0.0);
    crimp.rotation.z = 0.28;
    lanyardPivot.add(crimp);

    // Generously long braided woven paracord dual-strand wrist loop hanging gracefully along the right side!
    const cordCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.155, -0.3, 0.015),
        new THREE.Vector3(0.36, -0.88, 0.09),
        new THREE.Vector3(0.4, -1.68, 0.07),
        new THREE.Vector3(0.28, -2.35, 0.0),
        new THREE.Vector3(0.14, -2.12, -0.06),
        new THREE.Vector3(0.12, -1.25, -0.07),
        new THREE.Vector3(0.145, -0.3, -0.015),
      ],
      true
    );
    const cordGeo = new THREE.TubeGeometry(cordCurve, 84, 0.04, 12, true);
    const cordMesh = new THREE.Mesh(cordGeo, this.materials.braidedCord);
    cordMesh.castShadow = true;
    cordMesh.receiveShadow = true;
    lanyardPivot.add(cordMesh);

    // Knurled anodized Klein-Blue cord-lock slider bead along the longer loop
    const bead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.064, 0.095, 16),
      this.materials.kleinABS
    );
    bead.position.set(0.21, -0.78, 0.01);
    bead.rotation.z = 0.1;
    bead.castShadow = true;
    lanyardPivot.add(bead);

    // 6. Bottom recessed rubberized feet
    for (const fx of [-1.02, 0.78]) {
      const foot = new THREE.Mesh(
        new RoundedBoxGeometry(0.42, 0.055, 0.36, 3, 0.018),
        whitePOM
      );
      foot.position.set(fx, -this.H / 2 - 0.072, -0.04);
      this.bodyGroup.add(foot);
    }
  }

  buildContactShadow() {
    const tex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.4),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.76,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.005, 0);
    this.root.add(shadowPlane);
  }

  refreshFaceplateDecal() {
    if (!this.decalCanvas || !this.decalTex) return;
    drawFaceplateDecal(this.decalCanvas);
    this.decalTex.needsUpdate = true;
  }

  // Top Left-Side Orange Button: restarts ONLY the currently inserted game cartridge!
  pressTetrisSwitch() {
    const restarted = this.screen.restartOrActivateGame();
    this.tetrisSwitch.active = restarted;
    this.tetrisSwitch.pressPulse = 1.0;
    this.setPowerLed(Boolean(this.screen.cartData));
    sound.playCartridgeInsert();
    this.spring.velRotZ -= 0.65;
    this.addLanyardImpulse(1.5, 0.6, 0.8);
    return restarted;
  }

  // Bottom Left-Side Signal Red Button: completely closes/ends the active game!
  pressTetrisExit() {
    const exited = this.screen.exitGameMode();
    this.tetrisSwitch.active = false;
    this.tetrisExitBtn.pressPulse = 1.0;
    this.setPowerLed(Boolean(this.screen.cartData));
    sound.playCartridgeEject();
    this.spring.velRotZ -= 0.55;
    this.addLanyardImpulse(1.2, 0.4, 0.6);
    return exited;
  }

  // Horizontal Capsule Button: Pause/Resume game, OR open webpage on URL cartridges!
  pressStartCapsule() {
    this.startBtn.pressed = true;
    sound.playRubberButtonPress(3);
    this.spring.velY -= 1.3;
    this.spring.velSquash += 1.1;
    this.screen.pressStartButton();
    this.setPowerLed(Boolean(this.screen.cartData));
  }

  releaseStartCapsule() {
    this.startBtn.pressed = false;
  }

  pressButton(btnObj) {
    if (btnObj.pressed) return;
    btnObj.pressed = true;
    sound.playRubberButtonPress(btnObj.pitch);

    // Unified Q-bounce impulse
    this.spring.velY -= 1.85;
    this.spring.velSquash += 1.65;
    this.spring.velRotX += 0.95 + btnObj.dy * 0.55;
    this.spring.velRotZ += 0.78 - btnObj.dx * 0.55;
    this.spring.velRotY -= 0.42;

    // Physical whip impulse transferred into the hanging braided lanyard!
    this.addLanyardImpulse(1.65 - btnObj.dx * 0.6, 0.75 + btnObj.dy * 0.4, 0.9);

    this.screen.triggerButton(btnObj.label, btnObj.dx, btnObj.dy);
  }

  releaseButton(btnObj) {
    if (!btnObj.pressed) return;
    btnObj.pressed = false;
    sound.playRubberButtonRelease();

    if (btnObj.dy > 0) {
      this.screen.setSoftDrop(false);
    }

    this.spring.velY += 0.75;
    this.spring.velSquash -= 0.65;
  }

  triggerCartridgeLatchImpact() {
    this.spring.velY -= 2.4;
    this.spring.velSquash += 1.2;
    this.spring.velRotX += 0.6;
    this.addLanyardImpulse(2.4, 1.1, 0.5);
  }

  // Drag-rotate ONLY the game console itself (with inertial lanyard whip!)
  rotateByDrag(deltaX, deltaY) {
    this.targetUserRotY += deltaX * 0.0085;
    this.targetUserRotX = THREE.MathUtils.clamp(
      this.targetUserRotX + deltaY * 0.006,
      -0.55,
      0.55
    );
    this.addLanyardImpulse(
      THREE.MathUtils.clamp(-deltaX * 0.085, -2.6, 2.6),
      THREE.MathUtils.clamp(deltaY * 0.055, -1.8, 1.8),
      THREE.MathUtils.clamp(-deltaX * 0.11, -3.2, 3.2)
    );
  }

  resetUserRotation() {
    this.targetUserRotY = 0.05;
    this.targetUserRotX = 0.0;
  }

  // Apply inertial swing impulse to the hanging braided paracord lanyard (velocity-capped to prevent tunneling!)
  addLanyardImpulse(vz = 0, vx = 0, vy = 0) {
    this.lanyard.velZ = THREE.MathUtils.clamp(this.lanyard.velZ + vz, -6.5, 6.5);
    this.lanyard.velX = THREE.MathUtils.clamp(this.lanyard.velX + vx, -5.0, 5.0);
    this.lanyard.velY = THREE.MathUtils.clamp(this.lanyard.velY + vy * 0.45, -3.5, 3.5);
  }

  setPowerLed(active) {
    if (!this.powerLedMat) return;
    this.powerLedMat.emissiveIntensity = active ? 2.5 : 0.14;
    this.powerLedMat.color.setHex(active ? 0xff4444 : 0x552222);
  }

  setJoystickRawInput(rawX, rawY) {
    const mag = Math.hypot(rawX, rawY);
    let bestIdx = 0;

    if (mag >= 0.34) {
      let angle = Math.atan2(rawX, rawY);
      if (angle < 0) angle += Math.PI * 2;
      const sector = Math.round(angle / (Math.PI / 4)) % 8;
      bestIdx = sector + 1;
    }

    const dir = DETENT_DIRS[bestIdx];
    this.joystick.targetX = dir.x;
    this.joystick.targetY = dir.y;

    if (bestIdx !== this.joystick.activeDetent) {
      const returningCenter = bestIdx === 0;
      this.joystick.activeDetent = bestIdx;
      sound.playMechanicalDetent(returningCenter);

      this.joystick.velX += (dir.x - this.joystick.curX) * 14;
      this.joystick.velY += (dir.y - this.joystick.curY) * 14;

      this.spring.velRotZ -= dir.x * 0.24;
      this.spring.velRotX -= dir.y * 0.22;

      this.screen.setJoystickDir(dir.name, dir.x, dir.y);
    }
  }

  releaseJoystick() {
    this.joystick.isDragging = false;
    this.setJoystickRawInput(0, 0);
  }

  // Celebratory Q-bounce hop on the entire 3D handheld console when clearing Tetris line(s)!
  triggerLineClearBounce(linesCleared = 1) {
    const boost = Math.min(1.6, 1 + (linesCleared - 1) * 0.22);
    this.spring.velY += 12.0 * boost;
    this.spring.velSquash -= 7.2 * boost;
    this.spring.velRotX -= 1.4 * boost;
    this.spring.velRotZ += (Math.random() > 0.5 ? 1 : -1) * 1.0 * boost;
    if (this.lanyard) {
      this.lanyard.velZ += (Math.random() > 0.5 ? 1 : -1) * 1.5 * boost;
    }
  }

  getSlotWorldPosition(targetVec) {
    this.bodyGroup.updateMatrixWorld(true);
    return this.slotAnchor.getWorldPosition(targetVec);
  }

  getSlotWorldQuaternion(targetQuat) {
    this.bodyGroup.updateMatrixWorld(true);
    return this.slotAnchor.getWorldQuaternion(targetQuat);
  }

  update(dt) {
    const step = Math.min(dt, 0.033);

    for (const b of this.buttons) {
      const target = b.pressed ? 1 : 0;
      b.pressAmount += (target - b.pressAmount) * Math.min(1, step * 26);
      b.group.position.z = b.restZ - b.pressAmount * 0.072;
    }

    // Animate horizontal capsule START button & orange side switch
    if (this.startBtn?.mesh) {
      const t = this.startBtn.pressed ? 1 : 0;
      this.startBtn.pressAmount += (t - this.startBtn.pressAmount) * Math.min(1, step * 24);
      this.startBtn.mesh.position.z = this.startBtn.restZ - this.startBtn.pressAmount * 0.045;
    }
    if (this.tetrisSwitch?.mesh) {
      this.tetrisSwitch.pressPulse = Math.max(0, this.tetrisSwitch.pressPulse - step * 5);
      this.tetrisSwitch.mesh.position.x =
        this.tetrisSwitch.restX + this.tetrisSwitch.pressPulse * 0.04;
    }
    if (this.tetrisExitBtn?.mesh) {
      this.tetrisExitBtn.pressPulse = Math.max(0, this.tetrisExitBtn.pressPulse - step * 5);
      this.tetrisExitBtn.mesh.position.x =
        this.tetrisExitBtn.restX + this.tetrisExitBtn.pressPulse * 0.04;
    }

    const k = 210;
    const c = 11.5;
    const s = this.spring;
    s.velY += (-k * s.posY - c * s.velY) * step;
    s.posY += s.velY * step;

    s.velRotX += (-k * s.rotX - c * s.velRotX) * step;
    s.rotX += s.velRotX * step;

    s.velRotZ += (-k * s.rotZ - c * s.velRotZ) * step;
    s.rotZ += s.velRotZ * step;

    s.velRotY += (-k * s.rotY - c * s.velRotY) * step;
    s.rotY += s.velRotY * step;

    const kSq = 260;
    const cSq = 12.2;
    s.velSquash += (-kSq * s.squash - cSq * s.velSquash) * step;
    s.squash += s.velSquash * step;

    // Smoothly damp user drag rotation on the console itself
    const rotAlpha = 1 - Math.exp(-10 * step);
    this.userRotY += (this.targetUserRotY - this.userRotY) * rotAlpha;
    this.userRotX += (this.targetUserRotX - this.userRotX) * rotAlpha;

    const sq = THREE.MathUtils.clamp(s.squash * 0.055, -0.08, 0.09);
    this.bodyGroup.position.y = this.baseY + s.posY * 0.075;
    this.bodyGroup.rotation.set(
      this.baseRotX + this.userRotX + s.rotX * 0.09,
      this.userRotY + s.rotY * 0.08,
      s.rotZ * 0.09
    );
    this.bodyGroup.scale.set(1 + sq * 0.65, 1 - sq, 1 + sq * 0.55);

    const j = this.joystick;
    const jk = 520;
    const jc = 34;
    j.velX += (jk * (j.targetX - j.curX) - jc * j.velX) * step;
    j.velY += (jk * (j.targetY - j.curY) - jc * j.velY) * step;
    j.curX += j.velX * step;
    j.curY += j.velY * step;

    if (j.pivot) {
      j.pivot.rotation.x = -j.curY * j.maxTilt;
      j.pivot.rotation.y = j.curX * j.maxTilt;
    }

    // Damped physical pendulum solver + STRICT 3D COLLISION & ELASTIC BOUNCE against console body!
    // Sub-stepped (4x) so even extreme hard whips NEVER tunnel or clip into the console shell!
    if (this.lanyard.pivot) {
      const L = this.lanyard;
      const gK = 19.0; // graceful heavy pendulum for the longer wrist lanyard
      const damp = 2.1;
      const subSteps = 4;
      const subDt = step / subSteps;

      for (let sIdx = 0; sIdx < subSteps; sIdx++) {
        // Couple console Q-bounce angular velocity into lanyard inertia
        L.velZ += -this.spring.velRotZ * 0.45 * subDt;
        L.velX += -this.spring.velRotX * 0.42 * subDt;

        // Pendulum restoring forces
        L.velZ += (-gK * L.angleZ - damp * L.velZ) * subDt;
        L.angleZ += L.velZ * subDt;

        L.velX += (-gK * L.angleX - damp * L.velX) * subDt;
        L.angleX += L.velX * subDt;

        // Tight torsional Y-twist spring (prevents the loop from twisting around Y into the console!)
        L.velY += (-44.0 * L.angleY - 5.2 * L.velY) * subDt;
        L.angleY += L.velY * subDt;
        if (Math.abs(L.angleY) > 0.42) {
          L.angleY = Math.sign(L.angleY) * 0.42;
          L.velY *= -0.35;
        }

        // Strict dynamic minimum outward clearance angle Z:
        // Accounts for cord thickness + Y-twist protrusion + X-swing so NO strand can ever touch x < consoleRightWall!
        const twistClearance = Math.abs(Math.sin(L.angleY)) * 0.14;
        const minSafeAngleZ = 0.045 + twistClearance;

        if (L.angleZ < minSafeAngleZ) {
          const impactSpeed = Math.abs(L.velZ);
          L.angleZ = minSafeAngleZ;
          // Crisp elastic bounce outward off the console's right ABS wall
          L.velZ = impactSpeed * 0.52;
          // Damp inward twist & add subtle tangential deflection
          L.velY *= 0.4;
          L.velX += (L.angleX >= 0 ? 1 : -1) * impactSpeed * 0.12;

          if (impactSpeed > 0.45) {
            this.spring.velRotZ += Math.min(impactSpeed * 0.05, 0.22);
          }
        }

        // Outer & front/back hard limits
        if (L.angleZ > 1.12) {
          L.angleZ = 1.12;
          L.velZ *= -0.35;
        }
        if (Math.abs(L.angleX) > 0.68) {
          L.angleX = Math.sign(L.angleX) * 0.68;
          L.velX *= -0.4;
        }
      }

      this.lanyard.pivot.rotation.set(L.angleX, L.angleY, L.angleZ);
    }
  }
}
