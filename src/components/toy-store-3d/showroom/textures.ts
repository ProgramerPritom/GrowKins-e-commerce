import * as THREE from 'three';

/** Deterministic PRNG so textures look crisp & repeatable every load */
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2D(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, y * freq, seed + i * 31);
    freq *= 2;
    amp *= 0.5;
  }
  return value;
}

/** Generate a tangent-space normal map canvas from a scalar height field [0..1] */
function heightToNormalTexture(
  height: Float32Array,
  size: number,
  strength: number,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const d = imgData.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + nz * nz) || 1;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface ShowroomTextureLibrary {
  oakFloor: PBRMapSet;
  beechWood: PBRMapSet;
  plasterWall: PBRMapSet;
  fabricRug: PBRMapSet;
  playMat: PBRMapSet;
  travertine: PBRMapSet;
  brushedBrass: PBRMapSet;
  contactShadow: THREE.CanvasTexture;
  daylightBackdrop: THREE.CanvasTexture;
  dispose: () => void;
}

/** Staggered European white oak parquet planks */
function createOakFloorMaps(maxAniso: number): PBRMapSet {
  const size = 512;
  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const rng = createRng(1042);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  // Per-plank subtle tint & seed
  const plankTint: number[] = [];
  const plankSeed: number[] = [];
  const rowOffset: number[] = [];
  for (let r = 0; r < rows; r++) {
    rowOffset.push(Math.floor(((r % 2) * 0.5 + ((r * 3) % 4) * 0.125) * colW));
    for (let c = 0; c < cols + 1; c++) {
      plankTint.push(0.88 + rng() * 0.22);
      plankSeed.push(Math.floor(rng() * 10000));
    }
  }

  for (let y = 0; y < size; y++) {
    const r = Math.min(rows - 1, Math.floor(y / rowH));
    const ly = y - r * rowH;
    const seamY = ly < 1.5 || ly > rowH - 1.5 ? 1 : 0;

    for (let x = 0; x < size; x++) {
      const sx = (x + rowOffset[r]) % size;
      const c = Math.min(cols - 1, Math.floor(sx / colW));
      const lx = sx - c * colW;
      const seamX = lx < 1.5 || lx > colW - 1.5 ? 1 : 0;
      const seam = Math.max(seamX, seamY);

      const pIdx = r * (cols + 1) + c;
      const tint = plankTint[pIdx];
      const seed = plankSeed[pIdx];

      const warp = fbm(lx * 0.015, ly * 0.08, seed, 3) * 4.5;
      const grain = Math.sin((ly * 0.48 + warp) * 1.1) * 0.5 + 0.5;
      const fine = smoothNoise(lx * 0.14, ly * 0.9, seed + 77);
      const fiber = grain * 0.65 + fine * 0.35;

      // Natural Oak (#D5B78C) floor tone with rich plank contrast
      const baseR = (206 - fiber * 36) * tint;
      const baseG = (174 - fiber * 38) * tint;
      const baseB = (130 - fiber * 34) * tint;

      const idx = (y * size + x) * 4;
      const darken = seam ? 0.56 : 1.0;

      aImg.data[idx] = Math.max(0, Math.min(255, baseR * darken));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, baseG * darken));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, baseB * darken));
      aImg.data[idx + 3] = 255;

      // Realistic satin matte wood roughness (0.46..0.68, rougher in seams)
      const roughVal = seam ? 235 : Math.round((0.46 + fiber * 0.2) * 255);
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = seam ? 0.12 : 0.72 + fiber * 0.22;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightToNormalTexture(height, size, 1.35, maxAniso);

  return { map, normalMap, roughnessMap };
}

/** Fine-grained natural beechwood for Montessori furniture and wooden toys */
function createBeechWoodMaps(maxAniso: number): PBRMapSet {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = fbm(x * 0.02, y * 0.05, 501, 3) * 3.2;
      const rings = Math.sin((y * 0.38 + warp) * 1.15) * 0.5 + 0.5;
      const pores = smoothNoise(x * 0.5, y * 0.08, 901) * 0.25;
      const g = rings * 0.65 + pores;
      const idx = (y * size + x) * 4;

      aImg.data[idx] = Math.round(224 - g * 26);
      aImg.data[idx + 1] = Math.round(196 - g * 28);
      aImg.data[idx + 2] = Math.round(156 - g * 28);
      aImg.data[idx + 3] = 255;

      const rv = Math.round((0.5 + g * 0.16) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = 0.5 + g * 0.35;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightToNormalTexture(height, size, 0.8, maxAniso);
  return { map, normalMap, roughnessMap };
}

/** Warm matte architectural limewash plaster wall */
function createPlasterWallMaps(maxAniso: number): PBRMapSet {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const mottle = fbm(x * 0.025, y * 0.025, 222, 4);
      const grit = smoothNoise(x * 0.25, y * 0.25, 333);
      const v = mottle * 0.72 + grit * 0.28;
      const idx = (y * size + x) * 4;

      // Warm Ivory (#F5F1E8) matte architectural limewash plaster
      aImg.data[idx] = Math.round(240 + (v - 0.5) * 16);
      aImg.data[idx + 1] = Math.round(234 + (v - 0.5) * 15);
      aImg.data[idx + 2] = Math.round(223 + (v - 0.5) * 14);
      aImg.data[idx + 3] = 255;

      const rv = Math.round((0.86 + v * 0.1) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = v;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightToNormalTexture(height, size, 0.55, maxAniso);
  return { map, normalMap, roughnessMap };
}

/** Tactile woven bouclé fabric rug texture */
function createFabricRugMaps(maxAniso: number): PBRMapSet {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = Math.sin(x * 0.65) * 0.5 + 0.5;
      const weft = Math.sin(y * 0.65) * 0.5 + 0.5;
      const checker = ((x >> 2) + (y >> 2)) & 1;
      const weave = checker ? warp * 0.7 + weft * 0.3 : weft * 0.7 + warp * 0.3;
      const fuzz = smoothNoise(x * 0.35, y * 0.35, 707) * 0.25;
      const v = weave * 0.75 + fuzz;
      const idx = (y * size + x) * 4;

      const base = Math.round(226 + (v - 0.5) * 28);
      aImg.data[idx] = Math.min(255, base + 4);
      aImg.data[idx + 1] = Math.min(255, base + 1);
      aImg.data[idx + 2] = Math.max(0, base - 6);
      aImg.data[idx + 3] = 255;

      const rv = Math.round((0.88 + (1 - v) * 0.1) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = v;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 6);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightToNormalTexture(height, size, 1.1, maxAniso);
  normalMap.repeat.set(6, 6);
  return { map, normalMap, roughnessMap };
}

/** Soft stitched Sage Green (#9CBBA4) padded play-mat surface */
function createPlayMatMaps(maxAniso: number): PBRMapSet {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tileX = x % 128;
      const tileY = y % 128;
      const seam = tileX < 2 || tileX > 126 || tileY < 2 || tileY > 126 ? 1 : 0;
      const pebble = smoothNoise(x * 0.42, y * 0.42, 612);
      const subtleAlt = ((x >> 7) + (y >> 7)) & 1 ? 0.96 : 1.03;
      const darken = seam ? 0.8 : subtleAlt;

      const idx = (y * size + x) * 4;
      // Sage Green #9CBBA4 (156, 187, 164)
      aImg.data[idx] = Math.min(255, Math.round((152 + pebble * 14) * darken));
      aImg.data[idx + 1] = Math.min(255, Math.round((183 + pebble * 14) * darken));
      aImg.data[idx + 2] = Math.min(255, Math.round((160 + pebble * 14) * darken));
      aImg.data[idx + 3] = 255;

      // Soft matte foam/PU leather roughness (0.72..0.88)
      const rv = seam ? 235 : Math.round((0.72 + pebble * 0.14) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = seam ? 0.25 : 0.78 + pebble * 0.18;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightToNormalTexture(height, size, 0.9, maxAniso);
  normalMap.repeat.set(3, 3);
  return { map, normalMap, roughnessMap };
}

/** Honed warm travertine stone for boutique checkout counter top */
function createTravertineMaps(maxAniso: number): PBRMapSet {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const band = fbm(x * 0.015, y * 0.09, 888, 4);
      const pore = smoothNoise(x * 0.16, y * 0.22, 999);
      const pit = pore < 0.18 ? 0.12 : 0;
      const idx = (y * size + x) * 4;

      aImg.data[idx] = Math.round((234 - band * 24 - pit * 40));
      aImg.data[idx + 1] = Math.round((226 - band * 26 - pit * 40));
      aImg.data[idx + 2] = Math.round((212 - band * 28 - pit * 36));
      aImg.data[idx + 3] = 255;

      const rv = Math.round((0.36 + band * 0.18 + pit * 0.35) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = 0.7 - band * 0.2 - pit * 0.4;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightToNormalTexture(height, size, 0.7, maxAniso);
  return { map, normalMap, roughnessMap };
}

/** Linear brushed warm brass metal maps */
function createBrushedBrassMaps(maxAniso: number): PBRMapSet {
  const size = 128;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const brush = smoothNoise(x * 0.04, y * 1.4, 412);
      const idx = (y * size + x) * 4;

      aImg.data[idx] = Math.round(206 + (brush - 0.5) * 18);
      aImg.data[idx + 1] = Math.round(170 + (brush - 0.5) * 16);
      aImg.data[idx + 2] = Math.round(108 + (brush - 0.5) * 14);
      aImg.data[idx + 3] = 255;

      const rv = Math.round((0.28 + brush * 0.14) * 255);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = 0.5 + brush * 0.25;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightToNormalTexture(height, size, 0.35, maxAniso);
  return { map, normalMap, roughnessMap };
}

/** Soft radial ambient occlusion contact shadow decal */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(38, 28, 18, 0.42)');
  grad.addColorStop(0.55, 'rgba(38, 28, 18, 0.18)');
  grad.addColorStop(1, 'rgba(38, 28, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft bright blurred outdoor courtyard foliage visible through tall showroom windows */
function createDaylightBackdropTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#c7e3f7');
  sky.addColorStop(0.5, '#eaf4fa');
  sky.addColorStop(0.75, '#f6f2e9');
  sky.addColorStop(1, '#d7e3cb');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit bokeh foliage silhouettes outside
  const rng = createRng(777);
  for (let i = 0; i < 28; i++) {
    const cx = rng() * w;
    const cy = h * 0.42 + rng() * h * 0.52;
    const r = 35 + rng() * 65;
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    const tone = i % 2 === 0 ? 'rgba(138, 174, 128, 0.36)' : 'rgba(170, 198, 152, 0.3)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(170, 198, 152, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShowroomTextures(renderer: THREE.WebGLRenderer): ShowroomTextureLibrary {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy() || 4, 8);

  const oakFloor = createOakFloorMaps(maxAniso);
  oakFloor.map.repeat.set(5, 5);
  oakFloor.normalMap.repeat.set(5, 5);
  oakFloor.roughnessMap.repeat.set(5, 5);

  const beechWood = createBeechWoodMaps(maxAniso);
  const plasterWall = createPlasterWallMaps(maxAniso);
  plasterWall.map.repeat.set(4, 2);
  plasterWall.normalMap.repeat.set(4, 2);
  plasterWall.roughnessMap.repeat.set(4, 2);

  const fabricRug = createFabricRugMaps(maxAniso);
  const playMat = createPlayMatMaps(maxAniso);
  const travertine = createTravertineMaps(maxAniso);
  const brushedBrass = createBrushedBrassMaps(maxAniso);
  const contactShadow = createContactShadowTexture();
  const daylightBackdrop = createDaylightBackdropTexture();

  const all: THREE.Texture[] = [
    oakFloor.map, oakFloor.normalMap, oakFloor.roughnessMap,
    beechWood.map, beechWood.normalMap, beechWood.roughnessMap,
    plasterWall.map, plasterWall.normalMap, plasterWall.roughnessMap,
    fabricRug.map, fabricRug.normalMap, fabricRug.roughnessMap,
    playMat.map, playMat.normalMap, playMat.roughnessMap,
    travertine.map, travertine.normalMap, travertine.roughnessMap,
    brushedBrass.map, brushedBrass.normalMap, brushedBrass.roughnessMap,
    contactShadow,
    daylightBackdrop,
  ];

  return {
    oakFloor,
    beechWood,
    plasterWall,
    fabricRug,
    playMat,
    travertine,
    brushedBrass,
    contactShadow,
    daylightBackdrop,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
