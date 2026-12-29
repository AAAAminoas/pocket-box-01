import * as THREE from "three";

// Cohesive retro-industrial palette: Clean Warm Ivory Beige, Klein Blue, Signal Red, Charcoal Black, Crisp White
// + Curated Braun / Teenage Engineering / Japanese Risograph Orange, Pink & Green accents!
export const PALETTE = {
  beige: 0xf4f0e6,
  beigeDeep: 0xe7e1d3,
  kleinBlue: 0x002fa7,
  kleinBlueDark: 0x001f73,
  red: 0xd92626,
  orange: 0xf25c19,
  pink: 0xeb5e95,
  green: 0x189b5b,
  black: 0x16171b,
  charcoal: 0x24262c,
  white: 0xfbfaf6,
  brass: 0xcba94b,
  deskBg: 0xede8dc,
};

// Deterministic PRNG for repeatable, crisp procedural PBR maps
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tileable smooth 2D value noise for multi-octave surface heightfields
function createTileableNoiseGrid(gridSize, seed) {
  const rand = mulberry32(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  return { grid, gridSize };
}

function sampleTileableNoise(noiseObj, u, v) {
  const { grid, gridSize } = noiseObj;
  const x = ((u % 1) + 1) % 1 * gridSize;
  const y = ((v % 1) + 1) % 1 * gridSize;
  const x0 = Math.floor(x) % gridSize;
  const y0 = Math.floor(y) % gridSize;
  const x1 = (x0 + 1) % gridSize;
  const y1 = (y0 + 1) % gridSize;
  const fx = x - Math.floor(x);
  const fy = y - Math.floor(y);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = grid[y0 * gridSize + x0];
  const n10 = grid[y0 * gridSize + x1];
  const n01 = grid[y1 * gridSize + x0];
  const n11 = grid[y1 * gridSize + x1];

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

// Convert a float heightfield [0..1] into a real Tangent-Space Normal Map (Sobel 3x3)
function heightfieldToNormalTexture(height, size, strength = 2.2, repeat = 4) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 16;
  return tex;
}

// Convert a float heightfield into a correlated Roughness Map (peaks smoother, valleys rougher)
function heightfieldToRoughnessTexture(height, size, minR = 0.36, maxR = 0.64, repeat = 4) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let i = 0; i < size * size; i++) {
    // Invert height slightly so micro-valleys scatter more light than micro-peaks
    const rVal = minR + (1 - height[i]) * (maxR - minR);
    const byte = Math.max(0, Math.min(255, Math.round(rVal * 255)));
    const idx = i * 4;
    d[idx] = byte;
    d[idx + 1] = byte;
    d[idx + 2] = byte;
    d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 16;
  return tex;
}

// Convert a float heightfield into subtle tonal albedo variation (eliminates flat solid-color CG look)
function heightfieldToAlbedoTintTexture(height, size, baseHex, variance = 10, repeat = 4) {
  const c = new THREE.Color(baseHex);
  const br = Math.round(c.r * 255);
  const bg = Math.round(c.g * 255);
  const bb = Math.round(c.b * 255);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let i = 0; i < size * size; i++) {
    const delta = (height[i] - 0.5) * variance * 2;
    const idx = i * 4;
    d[idx] = Math.max(0, Math.min(255, Math.round(br + delta)));
    d[idx + 1] = Math.max(0, Math.min(255, Math.round(bg + delta * 0.95)));
    d[idx + 2] = Math.max(0, Math.min(255, Math.round(bb + delta * 0.85)));
    d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 16;
  return tex;
}

// 1. Injection-Molded EDM / MT-11010 Sandblasted ABS Plastic heightfield
function buildABSMicroGrainHeight(size = 256, seed = 101) {
  const nCoarse = createTileableNoiseGrid(12, seed);
  const nMid = createTileableNoiseGrid(48, seed + 17);
  const rand = mulberry32(seed + 99);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const coarse = sampleTileableNoise(nCoarse, u, v);
      const mid = sampleTileableNoise(nMid, u, v);
      const fine = rand();
      h[y * size + x] = coarse * 0.25 + mid * 0.35 + fine * 0.4;
    }
  }
  return h;
}

// 2. Heavy Powder-Coated Matte Steel / Cabinet Chassis heightfield (orange-peel hammered texture)
function buildPowderCoatHeight(size = 256, seed = 202) {
  const nPeel = createTileableNoiseGrid(28, seed);
  const nGrain = createTileableNoiseGrid(72, seed + 31);
  const rand = mulberry32(seed + 77);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const peel = sampleTileableNoise(nPeel, u, v);
      const grain = sampleTileableNoise(nGrain, u, v);
      const micro = rand();
      h[y * size + x] = peel * 0.52 + grain * 0.33 + micro * 0.15;
    }
  }
  return h;
}

// 3. Directional Brushed Anodized Aluminum heightfield (for cabinet shelves, handle, screws, shaft)
function buildBrushedMetalHeight(size = 256, seed = 303) {
  const rand = mulberry32(seed);
  const h = new Float32Array(size * size);
  const rowBias = new Float32Array(size);
  for (let y = 0; y < size; y++) rowBias[y] = rand();

  const nStreak = createTileableNoiseGrid(8, seed + 55);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const streak = sampleTileableNoise(nStreak, u * 0.25, v * 8);
      h[y * size + x] = rowBias[y] * 0.62 + streak * 0.26 + rand() * 0.12;
    }
  }
  return h;
}

// 4. Concentric Micro-Knurled Soft-Touch Elastomer heightfield (joystick thumb cap)
function buildRubberGripHeight(size = 256, seed = 404) {
  const rand = mulberry32(seed);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x / size - 0.5) * 2;
      const dy = (y / size - 0.5) * 2;
      const dist = Math.hypot(dx, dy);
      const rings = 0.5 + 0.5 * Math.sin(dist * 76.0);
      h[y * size + x] = rings * 0.62 + rand() * 0.38;
    }
  }
  return h;
}

// 5. Coated Matte Paper Label heightfield (for cartridge stickers!)
function buildPaperFiberHeight(size = 256, seed = 505) {
  const nFiber = createTileableNoiseGrid(36, seed);
  const rand = mulberry32(seed + 11);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const fiber = sampleTileableNoise(nFiber, u * 1.6, v * 0.8);
      h[y * size + x] = fiber * 0.55 + rand() * 0.45;
    }
  }
  return h;
}

// 6. Braided Woven Paracord Lanyard Texture (herringbone diagonal weave + color flecks!)
function createBraidedCordTextures(size = 256) {
  const h = new Float32Array(size * size);
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 16;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 8;
      // Crisscross woven paracord diamond strands
      const strandA = Math.sin(u + v);
      const strandB = Math.sin(u - v);
      const weave = 0.5 + 0.32 * Math.max(strandA, strandB) + 0.18 * (strandA * strandB);
      h[y * size + x] = Math.max(0, Math.min(1, weave));

      // Signal red base with crisp woven Klein Blue & ivory fleck accents
      const isFleck = strandA > 0.72 && strandB > 0.45;
      const isShadow = weave < 0.36;
      let r = 216, g = 38, b = 38;
      if (isFleck) {
        r = 248; g = 244; b = 234; // woven white/cream tracer thread
      } else if (strandB > 0.82 && strandA < 0.1) {
        r = 12; g = 52; b = 168; // Klein blue tracer thread
      } else if (isShadow) {
        r = 148; g = 22; b = 24;
      }
      const shade = 0.78 + weave * 0.3;
      const idx = (y * size + x) * 4;
      d[idx] = Math.min(255, Math.round(r * shade));
      d[idx + 1] = Math.min(255, Math.round(g * shade));
      d[idx + 2] = Math.min(255, Math.round(b * shade));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 1.5);
  map.anisotropy = 16;

  const normalMap = heightfieldToNormalTexture(h, size, 3.8, 5);
  normalMap.repeat.set(5, 1.5);

  const roughnessMap = heightfieldToRoughnessTexture(h, size, 0.72, 0.96, 5);
  roughnessMap.repeat.set(5, 1.5);

  return { map, normalMap, roughnessMap };
}

// High-Contrast Product Photography Studio Environment (Softboxes + Negative Fill Panels!)
// Negative fill panels are the key to rich specular edge contrast on plastics & anodized metals.
export function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x9a9385);

  // Bright overhead warm-white main softbox diffuser
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshBasicMaterial({ color: 0xfffbf2, side: THREE.DoubleSide })
  );
  topBox.position.set(-1, 9.5, 2.5);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // Crisp left studio strip light (catches console & cartridge chamfers!)
  const leftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 11),
    new THREE.MeshBasicMaterial({ color: 0xfff5e4, side: THREE.DoubleSide })
  );
  leftStrip.position.set(-10.5, 4.5, 4.5);
  leftStrip.rotation.y = Math.PI / 2.4;
  envScene.add(leftStrip);

  // Subtle cool-blue rim strip on right back (echoes Klein Blue)
  const rightRim = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 9),
    new THREE.MeshBasicMaterial({ color: 0xd0e2ff, side: THREE.DoubleSide })
  );
  rightRim.position.set(11, 4, -2);
  rightRim.rotation.y = -Math.PI / 1.9;
  envScene.add(rightRim);

  // Dark negative-fill flags on lower sides for real studio depth & fresnel contrast
  const negFillMat = new THREE.MeshBasicMaterial({ color: 0x262420, side: THREE.DoubleSide });
  const negLeft = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), negFillMat);
  negLeft.position.set(-9, -1.5, -5);
  negLeft.rotation.y = Math.PI / 3;
  envScene.add(negLeft);

  const negRight = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), negFillMat);
  negRight.position.set(10, -1.5, 6);
  negRight.rotation.y = -Math.PI / 2.8;
  envScene.add(negRight);

  // Warm grounded floor bounce
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshBasicMaterial({ color: 0x7e7668, side: THREE.DoubleSide })
  );
  floor.position.set(0, -6.5, 0);
  floor.rotation.x = -Math.PI / 2;
  envScene.add(floor);

  const envRT = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();
  return envRT.texture;
}

// Soft contact AO shadow decal for resting objects on the plinth
export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, "rgba(24, 21, 16, 0.42)");
  grad.addColorStop(0.55, "rgba(24, 21, 16, 0.16)");
  grad.addColorStop(1, "rgba(24, 21, 16, 0.0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

export function createMaterials() {
  // Generate real tangent-space normal maps & correlated roughness/albedo maps
  const absH = buildABSMicroGrainHeight(256, 101);
  const absNormal = heightfieldToNormalTexture(absH, 256, 2.8, 5.0);
  const absRough = heightfieldToRoughnessTexture(absH, 256, 0.34, 0.58, 5.0);
  const beigeAlbedo = heightfieldToAlbedoTintTexture(absH, 256, PALETTE.beige, 4, 5.0);
  const kleinAlbedo = heightfieldToAlbedoTintTexture(absH, 256, PALETTE.kleinBlue, 7, 5.0);

  const powderH = buildPowderCoatHeight(256, 202);
  const powderNormal = heightfieldToNormalTexture(powderH, 256, 3.0, 3.5);
  const powderRough = heightfieldToRoughnessTexture(powderH, 256, 0.44, 0.7, 3.5);
  const rackBeigeAlbedo = heightfieldToAlbedoTintTexture(powderH, 256, 0xf2eee4, 6, 3.5);
  const rackWhiteAlbedo = heightfieldToAlbedoTintTexture(powderH, 256, PALETTE.white, 5, 3.5);

  const brushedH = buildBrushedMetalHeight(256, 303);
  const brushedNormal = heightfieldToNormalTexture(brushedH, 256, 1.8, 2.5);
  const brushedRough = heightfieldToRoughnessTexture(brushedH, 256, 0.22, 0.44, 2.5);

  const rubberH = buildRubberGripHeight(256, 404);
  const rubberNormal = heightfieldToNormalTexture(rubberH, 256, 2.6, 1.0);
  const rubberRough = heightfieldToRoughnessTexture(rubberH, 256, 0.68, 0.92, 1.0);

  const cartH = buildPowderCoatHeight(256, 606);
  const cartNormal = heightfieldToNormalTexture(cartH, 256, 3.4, 6.0);
  const cartRough = heightfieldToRoughnessTexture(cartH, 256, 0.26, 0.56, 6.0);
  const cartBeigeAlbedo = heightfieldToAlbedoTintTexture(cartH, 256, 0xf0ece1, 7, 6.0);
  const cartWhiteAlbedo = heightfieldToAlbedoTintTexture(cartH, 256, 0xfaf8f2, 5, 6.0);
  const cartKleinAlbedo = heightfieldToAlbedoTintTexture(cartH, 256, PALETTE.kleinBlue, 9, 6.0);
  const cartOrangeAlbedo = heightfieldToAlbedoTintTexture(cartH, 256, PALETTE.orange, 9, 6.0);
  const cartPinkAlbedo = heightfieldToAlbedoTintTexture(cartH, 256, PALETTE.pink, 8, 6.0);
  const cartGreenAlbedo = heightfieldToAlbedoTintTexture(cartH, 256, PALETTE.green, 9, 6.0);

  const paperH = buildPaperFiberHeight(256, 505);
  const paperNormal = heightfieldToNormalTexture(paperH, 256, 1.2, 2.0);
  const paperRough = heightfieldToRoughnessTexture(paperH, 256, 0.52, 0.78, 2.0);

  const cordMaps = createBraidedCordTextures(256);

  return {
    // Shared paper maps for cartridge front stickers
    paperNormal,
    paperRough,

    // --- CONSOLE MATERIALS ---
    // Injection-molded EDM sandblasted warm beige ABS plastic
    beigeABS: new THREE.MeshPhysicalMaterial({
      map: beigeAlbedo,
      normalMap: absNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: absRough,
      roughness: 1.0,
      metalness: 0.0,
      ior: 1.52,
      clearcoat: 0.08,
      clearcoatRoughness: 0.32,
    }),

    // Recessed matte beige dish
    beigeRecess: new THREE.MeshPhysicalMaterial({
      color: PALETTE.beigeDeep,
      normalMap: absNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: absRough,
      roughness: 1.0,
      metalness: 0.0,
      ior: 1.5,
    }),

    // Satin bead-blasted Klein Blue rear/mid console shell
    kleinABS: new THREE.MeshPhysicalMaterial({
      map: kleinAlbedo,
      normalMap: absNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: absRough,
      roughness: 0.88,
      metalness: 0.0,
      ior: 1.56,
      clearcoat: 0.24,
      clearcoatRoughness: 0.28,
    }),

    // Glossy/satin double-shot Signal Red POM keycap & accent
    redPOM: new THREE.MeshPhysicalMaterial({
      color: PALETTE.red,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughness: 0.22,
      metalness: 0.0,
      ior: 1.54,
      clearcoat: 0.58,
      clearcoatRoughness: 0.14,
    }),

    // Braun / OP-1 Safety Orange POM keycap & pull-tab
    orangePOM: new THREE.MeshPhysicalMaterial({
      color: PALETTE.orange,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughness: 0.22,
      metalness: 0.0,
      ior: 1.54,
      clearcoat: 0.56,
      clearcoatRoughness: 0.14,
    }),

    // Retro Risograph Pink POM accent & pull-tab
    pinkPOM: new THREE.MeshPhysicalMaterial({
      color: PALETTE.pink,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughness: 0.24,
      metalness: 0.0,
      ior: 1.54,
      clearcoat: 0.52,
      clearcoatRoughness: 0.16,
    }),

    // Arcade Kelly Green POM keycap & pull-tab
    greenPOM: new THREE.MeshPhysicalMaterial({
      color: PALETTE.green,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughness: 0.24,
      metalness: 0.0,
      ior: 1.54,
      clearcoat: 0.52,
      clearcoatRoughness: 0.16,
    }),

    // Crisp satin double-shot White POM keycap & trim
    whitePOM: new THREE.MeshPhysicalMaterial({
      color: PALETTE.white,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.1, 0.1),
      roughness: 0.28,
      metalness: 0.0,
      ior: 1.52,
      clearcoat: 0.38,
      clearcoatRoughness: 0.22,
    }),

    // Satin anodized matte charcoal bezel & octagonal joystick gate
    blackBezel: new THREE.MeshPhysicalMaterial({
      color: PALETTE.black,
      normalMap: brushedNormal,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: brushedRough,
      roughness: 0.85,
      metalness: 0.18,
      clearcoat: 0.28,
      clearcoatRoughness: 0.26,
    }),

    // Micro-knurled soft-touch rubber (joystick thumb cap)
    blackRubber: new THREE.MeshPhysicalMaterial({
      color: 0x1d1f24,
      normalMap: rubberNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: rubberRough,
      roughness: 1.0,
      metalness: 0.0,
      sheen: 0.25,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0x3a3e48),
    }),

    // Brushed steel for joystick shaft, strap lug, and hex screws
    brushedMetal: new THREE.MeshStandardMaterial({
      color: 0xd0d4da,
      normalMap: brushedNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: brushedRough,
      roughness: 1.0,
      metalness: 0.9,
    }),

    // Gold/brass cartridge connector pins
    brassPins: new THREE.MeshStandardMaterial({
      color: PALETTE.brass,
      normalMap: brushedNormal,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.24,
      metalness: 0.92,
    }),

    // Real Physically-Lit Glass Lens over LCD — reacts genuinely to external rakingLight, keyLight & studio HDRI!
    screenGlass: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.035,
      metalness: 0.0,
      ior: 1.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      envMapIntensity: 2.35,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),

    // --- 3D CARTRIDGE CABINET / RACK MATERIALS ---
    // Heavy hammered powder-coated beige steel side walls
    rackPowderBeige: new THREE.MeshPhysicalMaterial({
      map: rackBeigeAlbedo,
      normalMap: powderNormal,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: powderRough,
      roughness: 1.0,
      metalness: 0.08,
      clearcoat: 0.1,
      clearcoatRoughness: 0.45,
    }),

    // Powder-coated crisp white top cap
    rackPowderWhite: new THREE.MeshPhysicalMaterial({
      map: rackWhiteAlbedo,
      normalMap: powderNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: powderRough,
      roughness: 1.0,
      metalness: 0.06,
      clearcoat: 0.12,
      clearcoatRoughness: 0.42,
    }),

    // Brushed anodized Klein-Blue aluminum shelves & backplate
    rackAnodizedKlein: new THREE.MeshPhysicalMaterial({
      color: PALETTE.kleinBlue,
      normalMap: brushedNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: brushedRough,
      roughness: 0.92,
      metalness: 0.52,
      clearcoat: 0.25,
      clearcoatRoughness: 0.28,
    }),

    // Satin anodized Signal Red top handle bar
    rackAnodizedRed: new THREE.MeshPhysicalMaterial({
      color: PALETTE.red,
      normalMap: brushedNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: brushedRough,
      roughness: 0.85,
      metalness: 0.44,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    }),

    // --- 3D CARTRIDGE SHELL MATERIALS (rich frosted micro-matte + crisp satin specular!) ---
    cartBeige: new THREE.MeshPhysicalMaterial({
      map: cartBeigeAlbedo,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: cartRough,
      roughness: 0.92,
      metalness: 0.02,
      ior: 1.56,
      clearcoat: 0.34,
      clearcoatRoughness: 0.22,
    }),

    cartWhite: new THREE.MeshPhysicalMaterial({
      map: cartWhiteAlbedo,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: cartRough,
      roughness: 0.9,
      metalness: 0.02,
      ior: 1.56,
      clearcoat: 0.36,
      clearcoatRoughness: 0.2,
    }),

    cartKlein: new THREE.MeshPhysicalMaterial({
      map: cartKleinAlbedo,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: cartRough,
      roughness: 0.88,
      metalness: 0.04,
      ior: 1.58,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
    }),

    cartOrange: new THREE.MeshPhysicalMaterial({
      map: cartOrangeAlbedo,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: cartRough,
      roughness: 0.88,
      metalness: 0.02,
      ior: 1.56,
      clearcoat: 0.38,
      clearcoatRoughness: 0.2,
    }),

    cartPink: new THREE.MeshPhysicalMaterial({
      map: cartPinkAlbedo,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: cartRough,
      roughness: 0.88,
      metalness: 0.02,
      ior: 1.56,
      clearcoat: 0.38,
      clearcoatRoughness: 0.2,
    }),

    cartGreen: new THREE.MeshPhysicalMaterial({
      map: cartGreenAlbedo,
      normalMap: cartNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: cartRough,
      roughness: 0.88,
      metalness: 0.03,
      ior: 1.56,
      clearcoat: 0.4,
      clearcoatRoughness: 0.2,
    }),

    // Braided woven paracord lanyard material (Signal Red + Cream & Klein Blue weave!)
    braidedCord: new THREE.MeshPhysicalMaterial({
      map: cordMaps.map,
      normalMap: cordMaps.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: cordMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      sheen: 0.6,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color(0xffb8b0),
    }),

    // View-Dependent Apple Liquid Glass Shader:
    // Translucency, optical caustics, specular bands, and subtle chromatic rim shift dynamically as you orbit!
    liquidGlassPlinth: new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vPosW;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vPosW = worldPos.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vPosW;

        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vPosW);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

          // 1. View-dependent optical transmission:
          // Straight-on (ndotv -> 1): ultra-clear glass (~0.09 alpha)
          // Grazing angle (ndotv -> 0): denser milky-luminous glass reflection (~0.62 alpha)
          float fresnel = pow(1.0 - ndotv, 2.4);
          float rimSharp = pow(1.0 - ndotv, 4.2);
          float rimUltra = pow(1.0 - ndotv, 6.8);

          // 2. View-dependent internal optical refraction / liquid caustic bands
          // Shifts smoothly across the glass slab as camera orbits!
          float viewSweep = dot(vPosW.xz, normalize(V.xz + vec2(0.001))) * 1.45;
          float caustic = 0.5 + 0.5 * sin(viewSweep * 2.2 - ndotv * 4.5 + uTime * 0.35);
          float causticBand = smoothstep(0.68, 0.98, caustic) * (0.14 + fresnel * 0.22);

          // 3. Crisp dual studio specular reflections across the glass top & beveled edge
          vec3 L1 = normalize(vec3(-0.48, 0.86, 0.52));
          vec3 H1 = normalize(L1 + V);
          float spec1 = pow(max(dot(N, H1), 0.0), 84.0);

          vec3 L2 = normalize(vec3(0.68, 0.52, -0.35));
          vec3 H2 = normalize(L2 + V);
          float spec2 = pow(max(dot(N, H2), 0.0), 56.0);

          // 4. Subtle view-angle chromatic edge dispersion (only at grazing bevels!)
          float phase = viewSweep * 0.32 + ndotv * 2.1 + uTime * 0.08;
          vec3 dispersion = vec3(
            0.80 + 0.20 * cos(6.28318 * (phase + 0.00)),
            0.85 + 0.15 * cos(6.28318 * (phase + 0.33)),
            0.92 + 0.08 * cos(6.28318 * (phase + 0.67))
          );

          vec3 baseGlass = mix(vec3(0.94, 0.97, 1.0), vec3(0.98, 0.99, 1.0), fresnel);
          vec3 finalCol = baseGlass * 0.88
            + vec3(1.0) * causticBand
            + mix(vec3(1.0), dispersion, 0.45) * rimSharp * 0.58
            + dispersion * rimUltra * 0.45
            + vec3(1.0) * (spec1 * 0.82 + spec2 * 0.44);

          float finalAlpha = clamp(0.08 + fresnel * 0.46 + causticBand * 0.55 + rimSharp * 0.38 + spec1 * 0.5 + spec2 * 0.24, 0.08, 0.82);
          gl_FragColor = vec4(finalCol, finalAlpha);
        }
      `,
    }),
  };
}
