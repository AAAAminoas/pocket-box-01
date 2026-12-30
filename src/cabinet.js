import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sound } from "./sound.js";

const STORAGE_KEY = "pocket01_cartridges_v6";

export function normalizeWebUrl(rawUrl) {
  const s = (rawUrl || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

export function extractWebpageName(rawUrl) {
  const normalized = normalizeWebUrl(rawUrl);
  if (!normalized) return "";
  try {
    const u = new URL(normalized);
    const host = u.hostname.replace(/^www\./i, "");
    const segs = u.pathname
      .split("/")
      .map((p) => p.trim())
      .filter(Boolean);
    if (segs.length > 0 && segs[0].length <= 18) {
      return `${host} / ${segs[0]}`.toUpperCase().slice(0, 26);
    }
    return host.toUpperCase().slice(0, 26);
  } catch {
    return (rawUrl || "").trim().slice(0, 26).toUpperCase();
  }
}

// Curated 15-cartridge distribution focused on 3 signature combos:
// 1. 米白+克莱茵蓝 (Beige+Blue)  2. 白+橙 (White+Orange)  3. 白+绿 (White+Green)
// CART-01 = Built-In TETRIS-01 (Cascade Gravity) | CART-02 = Built-In SNAKE-02 (Portal Wrap Walls)
// CART-03..15 = Blank & Editable (also supports pasting a web URL to display & launch via Capsule button!)
const DEFAULT_CARTRIDGES = [
  { id: "cart-1", slotCode: "CART-01", accent: "#002fa7", accentHex: 0x002fa7, shell: "beige", builtinGame: "tetris", title: "TETRIS-01", tag: "CASCADE BLOCK", desc: "消除后孤立块自然像素下落", url: "" },
  { id: "cart-2", slotCode: "CART-02", accent: "#189b5b", accentHex: 0x189b5b, shell: "white", builtinGame: "snake", title: "SNAKE-02", tag: "WRAP ARCADE", desc: "撞墙从另一端穿出，仅咬到自身结束", url: "" },
  { id: "cart-3", slotCode: "CART-03", accent: "#f25c19", accentHex: 0xf25c19, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-4", slotCode: "CART-04", accent: "#002fa7", accentHex: 0x002fa7, shell: "beige", title: "", tag: "", desc: "", url: "" },
  { id: "cart-5", slotCode: "CART-05", accent: "#f25c19", accentHex: 0xf25c19, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-6", slotCode: "CART-06", accent: "#002fa7", accentHex: 0x002fa7, shell: "beige", title: "", tag: "", desc: "", url: "" },
  { id: "cart-7", slotCode: "CART-07", accent: "#189b5b", accentHex: 0x189b5b, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-8", slotCode: "CART-08", accent: "#f25c19", accentHex: 0xf25c19, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-9", slotCode: "CART-09", accent: "#002fa7", accentHex: 0x002fa7, shell: "beige", title: "", tag: "", desc: "", url: "" },
  { id: "cart-10", slotCode: "CART-10", accent: "#189b5b", accentHex: 0x189b5b, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-11", slotCode: "CART-11", accent: "#f25c19", accentHex: 0xf25c19, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-12", slotCode: "CART-12", accent: "#002fa7", accentHex: 0x002fa7, shell: "beige", title: "", tag: "", desc: "", url: "" },
  { id: "cart-13", slotCode: "CART-13", accent: "#189b5b", accentHex: 0x189b5b, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-14", slotCode: "CART-14", accent: "#f25c19", accentHex: 0xf25c19, shell: "white", title: "", tag: "", desc: "", url: "" },
  { id: "cart-15", slotCode: "CART-15", accent: "#d92626", accentHex: 0xd92626, shell: "beige", title: "", tag: "", desc: "", url: "" },
];

function loadSavedCartridges() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("pocket01_cartridges_v5");
    if (!raw) return DEFAULT_CARTRIDGES.map((c) => ({ ...c }));
    const parsed = JSON.parse(raw);
    return DEFAULT_CARTRIDGES.map((def) => {
      const match = parsed.find((p) => p.id === def.id);
      return match
        ? {
            ...def,
            title: match.title || def.title || "",
            tag: match.tag || def.tag || "",
            desc: match.desc || def.desc || "",
            url: match.url || "",
          }
        : { ...def };
    });
  } catch {
    return DEFAULT_CARTRIDGES.map((c) => ({ ...c }));
  }
}

function saveCartridges(list) {
  try {
    const minimal = list.map(({ id, title, tag, desc, url }) => ({ id, title, tag, desc, url: url || "" }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(minimal));
  } catch {
    // Ignore storage errors
  }
}

// Render continuous Swiss-style staggered knock-out numeral band across the 15-cartridge front lip:
// - Long horizontal segmented color band
// - Heavy geometric sans-serif ("SwissBoldSans" / Archivo Black)
// - Odd numbers sit HIGH (straddling top edge), Even numbers sit LOW (straddling bottom edge)
// - Inside the color band: crisp WHITE; outside the band: exact band COLOR!
// - Generous horizontal spacing so same-row neighbors (e.g. 1 & 3, 13 & 15) NEVER touch!
// Sleek Braun / Teenage Engineering industrial front-lip graphic for the 15-cartridge archive box:
// - Crisp top micro-spec header ("ROM ARCHIVE // 15-BAY" & "SERIES 0996") + fine architectural ruler ticks
// - Clean, ultra-legible heavy geometric Charcoal-Black numerals ("1"-"15") aligned on a razor-sharp baseline
// - Restrained precision 3-tone industrial stripe along the lower lip matching the 3 cartridge palettes!
function renderFrontLipColorBand(canvas, cartList) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const count = cartList.length; // 15
  const padX = 44;
  const usableW = W - padX * 2;
  const slotStep = usableW / count;

  // 1. Subtle architectural top micro-spec header & hairline rule
  ctx.fillStyle = "#524c42";
  ctx.font = '700 24px "SwissBoldSans", "Arial Black", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("ROM ARCHIVE // 15-BAY", padX, 34);

  ctx.textAlign = "right";
  ctx.fillStyle = "#002fa7";
  ctx.fillText("PB-01 MODULE", W - padX, 34);

  ctx.fillStyle = "rgba(22, 23, 27, 0.25)";
  ctx.fillRect(padX, 60, usableW, 4);

  // 2. Crisp precision slot alignment ticks + clean Charcoal-Black Archivo Black numerals (1-15)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < count; i++) {
    const cx = padX + (i + 0.5) * slotStep;
    const label = String(i + 1);

    // Fine vertical tick mark directly under each cartridge
    ctx.fillStyle = cartList[i].accent;
    ctx.fillRect(Math.round(cx - 4), 60, 8, 22);

    // Bold, refined Charcoal-Black numeral
    ctx.fillStyle = "#16171b";
    ctx.font =
      label.length > 1
        ? '900 72px "SwissBoldSans", "Arial Black", sans-serif'
        : '900 84px "SwissBoldSans", "Arial Black", sans-serif';
    ctx.fillText(label, cx, 152);
  }

  // 3. Sleek lower industrial color-code stripe (harmonized Klein Blue / Orange / Green segments!)
  const stripeY = 232;
  const stripeH = 26;
  for (let i = 0; i < count; i++) {
    const x0 = padX + i * slotStep + 6;
    const w = slotStep - 12;
    ctx.fillStyle = cartList[i].accent;
    ctx.fillRect(x0, stripeY, w, stripeH);
  }
}

// Sculpted horizontal divider-free caddy trough for 9 tightly-packed cartridges
function createHorizontalCaddyShellGeo(totalW, trayH, trayD, wallT = 0.11, r = 0.14) {
  const hd = trayD / 2;
  const s = new THREE.Shape();
  s.moveTo(-hd + r, 0);
  s.lineTo(hd - r, 0);
  s.quadraticCurveTo(hd, 0, hd, r);
  s.lineTo(hd, trayH * 0.68);
  s.lineTo(hd - wallT, trayH * 0.68);
  s.lineTo(hd - wallT, wallT);
  s.lineTo(-hd + wallT, wallT);
  s.lineTo(-hd + wallT, trayH);
  s.lineTo(-hd, trayH);
  s.lineTo(-hd, r);
  s.quadraticCurveTo(-hd, 0, -hd + r, 0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: totalW,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 5,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-totalW / 2, 0, 0);
  return geo;
}

// Authentic Game Boy / Analogue-style asymmetric notched cartridge body
function createNotchedCartridgeBodyGeo(w, h, thickness) {
  const hw = w / 2;
  const hh = h / 2;
  const r = 0.07;
  const notch = 0.15;

  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - notch);
  s.lineTo(hw - notch, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 5,
  });
  geo.center();
  return geo;
}

// Dynamic retro cartridge front sticker texture
function renderCartridgeSticker(canvas, cartData) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const font = '"x12y12pxMaruMinya", "ZpixFallback", monospace';

  ctx.fillStyle = "#f7f3e8";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(22, 23, 27, 0.045)";
  for (let y = 76; y < H - 14; y += 10) {
    for (let x = 14; x < W - 14; x += 10) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  ctx.fillStyle = cartData.accent;
  ctx.fillRect(0, 0, W, 60);

  ctx.strokeStyle = "#16171b";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = "#faf8f2";
  ctx.font = `24px ${font}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(cartData.slotCode, 20, 31);

  ctx.fillStyle = "#faf8f2";
  ctx.fillRect(W - 44, 23, 14, 14);
  ctx.fillRect(W - 64, 26, 8, 8);

  const title = (cartData.title || "").trim();
  ctx.textAlign = "center";
  if (title) {
    ctx.fillStyle = "#16171b";
    ctx.font = `${title.length > 14 ? 22 : 28}px ${font}`;
    ctx.fillText(title.slice(0, 22), W / 2, 134);
  } else {
    ctx.fillStyle = "#968e7e";
    ctx.font = `20px ${font}`;
    ctx.fillText("[ BLANK LABEL ]", W / 2, 128);
    ctx.strokeStyle = "#c4bba8";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(34, 166);
    ctx.lineTo(W - 34, 166);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const tag = (cartData.tag || "").trim();
  ctx.fillStyle = cartData.accent;
  ctx.font = `17px ${font}`;
  ctx.fillText(tag ? tag.toUpperCase() : "EDITABLE ROM PACK", W / 2, 202);

  ctx.fillStyle = "#16171b";
  ctx.font = `14px ${font}`;
  ctx.fillText("▼ INSERT THIS SIDE", W / 2, H - 24);
}

export class CartridgeCabinet {
  constructor(materials, consoleRef) {
    this.materials = materials;
    this.consoleRef = consoleRef;

    // Longer 15-cartridge horizontal caddy tucked neatly in the page's bottom-right corner!
    this.root = new THREE.Group();
    this.root.position.set(2.34, -0.18, 2.25);
    this.root.rotation.y = -0.24;
    this.root.scale.setScalar(0.7);

    this.cartDataList = loadSavedCartridges();
    this.cartridges = [];
    this.hitMeshes = [];
    this.slotLedMats = [];

    this.hoveredCart = null;
    this.pulledCart = null;
    this.insertedCart = null;

    this.buildHorizontalRack();
    this.buildCartridges();
  }

  buildHorizontalRack() {
    const {
      rackPowderBeige,
      rackPowderWhite,
      rackAnodizedKlein,
      rackAnodizedRed,
      blackBezel,
      brushedMetal,
    } = this.materials;

    // Tightly-packed 15 slim cartridges with ZERO dividers!
    const count = this.cartDataList.length; // 15
    const spacing = 0.148;
    const rackW = count * spacing + 0.22; // ~2.44 (15-cartridge horizontal library!)
    const rackH = 0.82;
    const rackD = 1.48;

    // 1. Sleek Charcoal Base Trim
    const basePlate = new THREE.Mesh(
      new RoundedBoxGeometry(rackW + 0.12, 0.1, rackD + 0.08, 4, 0.022),
      blackBezel
    );
    basePlate.position.set(0, 0.05, 0);
    basePlate.castShadow = true;
    basePlate.receiveShadow = true;
    this.root.add(basePlate);

    // 2. Sculpted Horizontal Powder-Coated U-Trough (ZERO internal dividers!)
    const troughGeo = createHorizontalCaddyShellGeo(rackW, rackH, rackD, 0.11, 0.14);
    const troughMesh = new THREE.Mesh(troughGeo, rackPowderBeige);
    troughMesh.position.set(0, 0.09, 0);
    troughMesh.castShadow = true;
    troughMesh.receiveShadow = true;
    this.root.add(troughMesh);

    // 3. Sculpted Left & Right End-Cheek Caps + Brushed Rivets
    const cheekGeo = new RoundedBoxGeometry(0.11, rackH + 0.02, rackD + 0.03, 4, 0.028);
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, rackPowderWhite);
      cheek.position.set(side * (rackW / 2 + 0.03), 0.09 + rackH / 2, 0);
      cheek.castShadow = true;
      cheek.receiveShadow = true;
      this.root.add(cheek);

      for (const rz of [-0.42, 0.42]) {
        const rivet = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 0.022, 6),
          brushedMetal
        );
        rivet.rotation.z = Math.PI / 2;
        rivet.position.set(side * (rackW / 2 + 0.09), 0.44, rz);
        this.root.add(rivet);
      }
    }

    // 4. Anodized Red Side Pull-Handle Bar on outer right cheek
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rackW / 2 + 0.09, 0.58, -0.3),
      new THREE.Vector3(rackW / 2 + 0.24, 0.58, -0.28),
      new THREE.Vector3(rackW / 2 + 0.24, 0.58, 0.28),
      new THREE.Vector3(rackW / 2 + 0.09, 0.58, 0.3),
    ]);
    const sideHandle = new THREE.Mesh(
      new THREE.TubeGeometry(handleCurve, 24, 0.03, 12, false),
      rackAnodizedRed
    );
    sideHandle.castShadow = true;
    this.root.add(sideHandle);

    // 5. Brushed Anodized Klein-Blue Interior Bed (open, divider-free!)
    const innerFloor = new THREE.Mesh(
      new RoundedBoxGeometry(rackW - 0.06, 0.05, rackD - 0.24, 2, 0.01),
      rackAnodizedKlein
    );
    innerFloor.position.set(0, 0.21, 0);
    innerFloor.receiveShadow = true;
    this.root.add(innerFloor);

    // 6. Continuous Swiss Staggered Knock-Out Color Band + Heavy Sans Numerals ("1"-"15") + Status LEDs!
    this.lipCanvas = document.createElement("canvas");
    this.lipCanvas.width = 2048;
    this.lipCanvas.height = 320;
    renderFrontLipColorBand(this.lipCanvas, this.cartDataList);

    this.lipTex = new THREE.CanvasTexture(this.lipCanvas);
    this.lipTex.colorSpace = THREE.SRGBColorSpace;
    this.lipTex.anisotropy = 16;

    const lipPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(rackW + 0.02, 0.44),
      new THREE.MeshBasicMaterial({
        map: this.lipTex,
        transparent: true,
        depthWrite: false,
      })
    );
    lipPlate.position.set(0, 0.43, rackD / 2 + 0.028);
    this.root.add(lipPlate);

    const startX = -((count - 1) * spacing) / 2;
    for (let i = 0; i < count; i++) {
      const slotX = startX + i * spacing;
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x33353a,
        emissive: new THREE.Color(0x002fa7),
        emissiveIntensity: 0.0,
        roughness: 0.25,
      });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 10), ledMat);
      led.position.set(slotX, 0.175, rackD / 2 + 0.025);
      this.root.add(led);
      this.slotLedMats.push(ledMat);
    }
  }

  refreshIndexPlate() {
    if (!this.lipCanvas || !this.lipTex) return;
    renderFrontLipColorBand(this.lipCanvas, this.cartDataList);
    this.lipTex.needsUpdate = true;
  }

  buildCartridges() {
    const {
      cartBeige,
      cartKlein,
      cartWhite,
      cartOrange,
      cartPink,
      cartGreen,
      blackBezel,
      redPOM,
      orangePOM,
      pinkPOM,
      greenPOM,
      kleinABS,
      brassPins,
      paperNormal,
      paperRough,
    } = this.materials;

    const shellMap = {
      beige: cartBeige,
      white: cartWhite,
      klein: cartKlein,
      orange: cartOrange,
      pink: cartPink,
      green: cartGreen,
    };

    // Sleek, slim cartridge proportions (no longer chunky!)
    const cW = 1.28;
    const cH = 1.2;
    const cT = 0.084;
    const notchedBodyGeo = createNotchedCartridgeBodyGeo(cW, cH, cT);

    const count = this.cartDataList.length;
    const spacing = 0.148; // tightly packed shoulder-to-shoulder with ZERO dividers!
    const startX = -((count - 1) * spacing) / 2;

    this.cartDataList.forEach((data, idx) => {
      const group = new THREE.Group();

      const shellMat = shellMap[data.shell] || cartBeige;

      // 1. Asymmetric Notched Cartridge Shell
      const body = new THREE.Mesh(notchedBodyGeo, shellMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Molded perimeter parting seam + metallic rear fastener screw
      const seamBand = new THREE.Mesh(
        new RoundedBoxGeometry(cW + 0.01, cH - 0.16, 0.022, 2, 0.005),
        blackBezel
      );
      seamBand.position.set(0, -0.05, 0);
      group.add(seamBand);

      const cartScrew = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.034, 0.02, 12),
        this.materials.brushedMetal
      );
      cartScrew.rotation.x = Math.PI / 2;
      cartScrew.position.set(0, -0.1, -cT / 2 - 0.016);
      group.add(cartScrew);

      // 2. Sculpted Top Header Pill + 4 Horizontal Tactile Grip Grooves
      const headerPill = new THREE.Mesh(
        new RoundedBoxGeometry(0.7, 0.12, 0.024, 3, 0.01),
        blackBezel
      );
      headerPill.position.set(-0.04, cH / 2 - 0.13, cT / 2 + 0.016);
      group.add(headerPill);

      for (let r = 0; r < 4; r++) {
        const gy = cH / 2 - 0.075 - r * 0.04;
        const leftGroove = new THREE.Mesh(
          new RoundedBoxGeometry(0.22, 0.015, cT + 0.032, 2, 0.004),
          shellMat
        );
        leftGroove.position.set(-cW / 2 + 0.15, gy, 0);
        group.add(leftGroove);

        const rightGroove = new THREE.Mesh(
          new RoundedBoxGeometry(0.16, 0.015, cT + 0.032, 2, 0.004),
          shellMat
        );
        rightGroove.position.set(cW / 2 - 0.2, gy, 0);
        group.add(rightGroove);
      }

      // 3. Color-coded glossy pull-tab strip on top edge
      const tabMat =
        data.accentHex === 0xd92626
          ? redPOM
          : data.accentHex === 0x002fa7
            ? kleinABS
            : data.accentHex === 0xf25c19
              ? orangePOM
              : data.accentHex === 0xeb5e95
                ? pinkPOM
                : data.accentHex === 0x189b5b
                  ? greenPOM
                  : blackBezel;
      const pullTab = new THREE.Mesh(
        new RoundedBoxGeometry(0.62, 0.048, cT + 0.032, 3, 0.012),
        tabMat
      );
      pullTab.position.set(-0.05, cH / 2 + 0.018, 0);
      group.add(pullTab);

      // 4. Recessed Dark Label Bay Frame on Front Face
      const labelFrame = new THREE.Mesh(
        new RoundedBoxGeometry(1.14, 0.92, 0.02, 2, 0.006),
        blackBezel
      );
      labelFrame.position.set(0, -0.08, cT / 2 + 0.016);
      group.add(labelFrame);

      // 5. Bottom PCB Connector Bay + 11 Gold Contact Fingers
      const pcbBay = new THREE.Mesh(
        new RoundedBoxGeometry(cW - 0.22, 0.085, cT - 0.04, 2, 0.012),
        blackBezel
      );
      pcbBay.position.set(0, -cH / 2 - 0.016, 0);
      group.add(pcbBay);

      for (let p = -5; p <= 5; p++) {
        const finger = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.04), brassPins);
        finger.position.set(p * 0.09, -cH / 2 - 0.032, 0);
        group.add(finger);
      }

      // 6. Printed Paper Front Sticker
      const stickerCanvas = document.createElement("canvas");
      stickerCanvas.width = 320;
      stickerCanvas.height = 280;
      renderCartridgeSticker(stickerCanvas, data);

      const stickerTex = new THREE.CanvasTexture(stickerCanvas);
      stickerTex.colorSpace = THREE.SRGBColorSpace;
      stickerTex.anisotropy = 16;

      const stickerMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.08, 0.86),
        new THREE.MeshPhysicalMaterial({
          map: stickerTex,
          normalMap: paperNormal,
          normalScale: new THREE.Vector2(0.15, 0.15),
          roughnessMap: paperRough,
          roughness: 0.9,
          metalness: 0.0,
          clearcoat: 0.12,
          clearcoatRoughness: 0.45,
        })
      );
      stickerMesh.position.set(0, -0.08, cT / 2 + 0.028);
      group.add(stickerMesh);

      // Tightly-packed upright pose in the compact bottom-right corner caddy
      const slotX = startX + idx * spacing;
      const rackLocalPos = new THREE.Vector3(slotX, 0.78, 0.0);
      const rackLocalQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, Math.PI / 2, 0)
      );

      // ZERO-CONTACT HIGHER HOVERING SHOWCASE POSE:
      // Floats cleanly higher above the 15-cartridge box with room for the enlarged edit card above!
      const pullLocalPos = new THREE.Vector3(0.0, 2.52, 0.24);
      const pullLocalQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.14, 0.22, -0.1)
      );

      this.root.updateMatrixWorld(true);
      const rackWorldPos = rackLocalPos.clone().applyMatrix4(this.root.matrixWorld);
      const rackWorldQuat = new THREE.Quaternion()
        .copy(this.root.quaternion)
        .multiply(rackLocalQuat);

      const pullWorldPos = pullLocalPos.clone().applyMatrix4(this.root.matrixWorld);
      const pullWorldQuat = new THREE.Quaternion()
        .copy(this.root.quaternion)
        .multiply(pullLocalQuat);

      // Match the compact rack scale when seated/pulled, and scale to 1.0 when inserted into console!
      group.scale.copy(this.root.scale);
      group.position.copy(rackWorldPos);
      group.quaternion.copy(rackWorldQuat);

      const cartObj = {
        data,
        index: idx,
        group,
        stickerCanvas,
        stickerTex,
        state: "in_rack",
        rackWorldPos,
        rackWorldQuat,
        pullWorldPos,
        pullWorldQuat,
        rackScale: this.root.scale.clone(),
        hoverOffset: 0,
        animPhase: 0,
      };

      body.userData = { type: "cartridge", cart: cartObj };
      stickerMesh.userData = { type: "cartridge", cart: cartObj };
      pullTab.userData = { type: "cartridge", cart: cartObj };

      this.cartridges.push(cartObj);
      this.hitMeshes.push(body, stickerMesh, pullTab);
    });
  }

  addCartridgesToScene(scene) {
    for (const c of this.cartridges) {
      scene.add(c.group);
    }
  }

  refreshSticker(cartObj) {
    renderCartridgeSticker(cartObj.stickerCanvas, cartObj.data);
    cartObj.stickerTex.needsUpdate = true;
    saveCartridges(this.cartDataList);
  }

  updateSlotLeds() {
    this.cartridges.forEach((c, idx) => {
      const mat = this.slotLedMats[idx];
      if (!mat) return;
      if (c.state === "inserted" || c.state === "inserting") {
        mat.emissive.setHex(0xd92626);
        mat.emissiveIntensity = 2.5;
      } else if (c.state === "pulled_out") {
        mat.emissive.setHex(0x0055ff);
        mat.emissiveIntensity = 2.3;
      } else {
        mat.emissiveIntensity = 0.0;
      }
    });
  }

  pullOut(cartObj) {
    if (cartObj.state === "pulled_out") return;

    if (this.pulledCart && this.pulledCart !== cartObj) {
      this.returnToRack(this.pulledCart, true);
    }

    if (cartObj.state === "inserted") {
      this.insertedCart = null;
      this.consoleRef.setPowerLed(false);
      this.consoleRef.screen.setStandby();
      sound.playCartridgeEject();
    } else {
      sound.playCartridgeSlide(true);
    }

    cartObj.state = "pulled_out";
    this.pulledCart = cartObj;
    this.updateSlotLeds();
  }

  returnToRack(cartObj, silent = false) {
    if (!cartObj) return;
    if (this.pulledCart === cartObj) this.pulledCart = null;
    if (this.insertedCart === cartObj) {
      this.insertedCart = null;
      this.consoleRef.setPowerLed(false);
      this.consoleRef.screen.setStandby();
    }
    cartObj.state = "in_rack";
    if (!silent) sound.playCartridgeSlide(false);
    this.updateSlotLeds();
  }

  insertCartridge(cartObj) {
    if (!cartObj) return;

    if (this.insertedCart && this.insertedCart !== cartObj) {
      this.insertedCart.state = "in_rack";
    }

    if (this.pulledCart === cartObj) {
      this.pulledCart = null;
    }

    cartObj.state = "inserting";
    cartObj.animPhase = 0;
    this.insertedCart = cartObj;
    sound.playCartridgeSlide(false);
    this.updateSlotLeds();
  }

  ejectInserted() {
    if (!this.insertedCart) return null;
    const cart = this.insertedCart;
    sound.playCartridgeEject();
    this.returnToRack(cart, true);
    return cart;
  }

  update(dt, elapsed) {
    const step = Math.min(dt, 0.033);
    const lerpAlpha = 1 - Math.exp(-9.5 * step);

    const slotPos = new THREE.Vector3();
    const slotQuat = new THREE.Quaternion();
    this.consoleRef.getSlotWorldPosition(slotPos);
    this.consoleRef.getSlotWorldQuaternion(slotQuat);

    const aboveSlotPos = slotPos
      .clone()
      .add(new THREE.Vector3(0, 1.15, 0).applyQuaternion(slotQuat));

    const consoleCartScale = new THREE.Vector3(1.06, 1.06, 1.35);
    const rackRightAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion);

    for (const c of this.cartridges) {
      const isInConsole = c.state === "inserted" || c.state === "inserting";
      // On mobile, hide 3D cartridges sitting in the hidden rack; show ONLY the one inserting/inserted into the console!
      if (!this.root.visible) {
        c.group.visible = isInConsole;
      } else {
        c.group.visible = true;
      }

      const isHovered = this.hoveredCart === c && c.state === "in_rack";
      const targetHover = isHovered ? 0.16 : 0;
      c.hoverOffset += (targetHover - c.hoverOffset) * Math.min(1, step * 14);

      if (c.state === "in_rack") {
        const targetPos = c.rackWorldPos.clone();
        targetPos.y += c.hoverOffset;

        // Neighbor parting: gently part left/right neighbors when a cartridge is pulled out -> ZERO clipping!
        if (this.pulledCart && this.pulledCart !== c) {
          const dir = c.index < this.pulledCart.index ? -1 : 1;
          const dist = Math.abs(c.index - this.pulledCart.index);
          const partAmount = dist === 1 ? 0.065 : dist === 2 ? 0.03 : 0.01;
          targetPos.addScaledVector(rackRightAxis, dir * partAmount);
        }

        c.group.position.lerp(targetPos, lerpAlpha);
        c.group.quaternion.slerp(c.rackWorldQuat, lerpAlpha);
        c.group.scale.lerp(c.rackScale, lerpAlpha);
      } else if (c.state === "pulled_out") {
        // Gentle floating showcase hover completely above the cartridge rack
        const targetPos = c.pullWorldPos.clone();
        targetPos.y += Math.sin(elapsed * 2.1) * 0.032;
        c.group.position.lerp(targetPos, lerpAlpha);
        c.group.quaternion.slerp(c.pullWorldQuat, lerpAlpha);
        c.group.scale.lerp(c.rackScale.clone().multiplyScalar(1.12), lerpAlpha);
      } else if (c.state === "inserting") {
        c.animPhase += step * 1.9;
        c.group.scale.lerp(consoleCartScale, 1 - Math.exp(-10 * step));
        if (c.animPhase < 0.55) {
          c.group.position.lerp(aboveSlotPos, 1 - Math.exp(-12 * step));
          c.group.quaternion.slerp(slotQuat, 1 - Math.exp(-12 * step));
        } else if (c.animPhase < 1.0) {
          c.group.position.lerp(slotPos, 1 - Math.exp(-18 * step));
          c.group.quaternion.slerp(slotQuat, 1 - Math.exp(-18 * step));
        } else {
          c.state = "inserted";
          c.group.position.copy(slotPos);
          c.group.quaternion.copy(slotQuat);
          c.group.scale.copy(consoleCartScale);
          sound.playCartridgeInsert();
          this.consoleRef.triggerCartridgeLatchImpact();
          this.consoleRef.setPowerLed(true);
          this.consoleRef.screen.startBoot(c.data);
          this.updateSlotLeds();
        }
      } else if (c.state === "inserted") {
        c.group.position.copy(slotPos);
        c.group.quaternion.copy(slotQuat);
        c.group.scale.copy(consoleCartScale);
      }
    }
  }
}
