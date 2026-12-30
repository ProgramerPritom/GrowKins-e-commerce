import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ShowroomTextureLibrary } from './textures';
import {
  type ToyMaterialPalette,
  addContactShadow,
  createAbacusToy,
  createBlockClusterToy,
  createKidsEasel,
  createPottedPlant,
  createRainbowArchToy,
  createRealisticBallPit,
  createShapeSorterToy,
  createSoftFoamClimbingSet,
  createSoftPlayTunnel,
  createStackingRingsToy,
  createToddlerBalanceBike,
  createToddlerStool,
  createWoodenRockingHorse,
  createWoodenSlide,
  createWoodenTrainToy,
  createXylophoneToy,
} from './toyModels';
import { PLAYZONES, type PlayzoneProduct } from '../playzoneZones';

export const ROOM_HALF = 9.8;
export const ROOM_HEIGHT = 4.6;
export const ZONE_RADIUS = 5.65;

/** Exact balanced GrowKins showroom palette accents */
const SHOWROOM_ZONE_COLORS = [
  { hex: 0x5c9ab5, css: '#3e7f9c', rug: 0xf0ece3 }, // শেখার জোন - Sky Blue accent, neutral ivory rug
  { hex: 0x6f8b77, css: '#52735c', rug: 0xebf0ec }, // ধাঁধা জোন - Sage Green accent
  { hex: 0xd99e3b, css: '#b87d1e', rug: 0xf4efe4 }, // ছুটোছুটি জোন - Warm Yellow accent
  { hex: 0xd9735f, css: '#b85442', rug: 0xf4ece8 }, // গান ও আঁকা জোন - Soft Coral accent
];

export interface DisplayFrameHandle {
  hitMesh: THREE.Mesh;
  frameGroup: THREE.Group;
  brassTrim: THREE.MeshStandardMaterial;
  item: PlayzoneProduct;
  baseY: number;
}

export interface BuiltShowroom {
  zoneCenters: THREE.Vector3[];
  zoneLookTargets: THREE.Vector3[];
  frames: DisplayFrameHandle[];
  dispose: () => void;
}

export function getZoneCenter(k: number): THREE.Vector3 {
  const angle = Math.PI / 4 + (k * Math.PI) / 2;
  return new THREE.Vector3(Math.sin(angle) * ZONE_RADIUS, 0, Math.cos(angle) * ZONE_RADIUS);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawDisplayPlate(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  name: string,
  price: number,
  accentCss: string,
  img?: HTMLImageElement | null
) {
  ctx.clearRect(0, 0, w, h);

  // Crisp neutral white gallery card surface for maximum product contrast
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  // Subtle dark-oak hairline framing border for crisp separation from ivory wall
  ctx.strokeStyle = 'rgba(43, 35, 80, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Photo inset area (preserved exact original product colors!)
  const pad = 18;
  const imgH = h - 122;
  ctx.save();
  roundRect(ctx, pad, pad, w - pad * 2, imgH, 12);
  ctx.clip();
  ctx.fillStyle = '#f6f5f2';
  ctx.fillRect(pad, pad, w - pad * 2, imgH);

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.max((w - pad * 2) / img.naturalWidth, imgH / img.naturalHeight);
    const iw = img.naturalWidth * scale;
    const ih = img.naturalHeight * scale;
    ctx.drawImage(img, pad + (w - pad * 2 - iw) / 2, pad + (imgH - ih) / 2, iw, ih);
  } else {
    ctx.fillStyle = 'rgba(43, 35, 80, 0.25)';
    ctx.textAlign = 'center';
    ctx.font = "700 24px 'Baloo Da 2', 'Hind Siliguri', sans-serif";
    ctx.fillText('GrowKins Collection', w / 2, pad + imgH / 2 + 8);
  }
  ctx.restore();

  // Thin crisp border around photo inset
  ctx.save();
  roundRect(ctx, pad, pad, w - pad * 2, imgH, 12);
  ctx.strokeStyle = 'rgba(36, 31, 61, 0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Subtle zone accent bar
  ctx.fillStyle = accentCss;
  ctx.fillRect(pad, pad + imgH + 14, 48, 5);

  // High-contrast Product Title
  ctx.fillStyle = '#1f1b33';
  ctx.textAlign = 'left';
  let fs = 29;
  ctx.font = `800 ${fs}px 'Baloo Da 2', 'Hind Siliguri', sans-serif`;
  const cleanTitle = name.length > 26 ? `${name.slice(0, 24)}…` : name;
  while (ctx.measureText(cleanTitle).width > w - 188 && fs > 17) {
    fs -= 1;
    ctx.font = `800 ${fs}px 'Baloo Da 2', 'Hind Siliguri', sans-serif`;
  }
  ctx.fillText(cleanTitle, pad, h - 29);

  // High-contrast price badge
  ctx.fillStyle = '#241f3d';
  roundRect(ctx, w - 148, h - 76, 130, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = "800 28px 'Baloo Da 2', 'Hind Siliguri', sans-serif";
  ctx.fillText(`৳${price}`, w - 83, h - 41);
}

/** Build a tall architectural mullioned showroom window with sill, frame & sunlit backdrop */
function createShowroomWindow(
  width: number,
  height: number,
  tex: ShowroomTextureLibrary,
  frameMat: THREE.Material,
  oakMat: THREE.Material,
  curtainMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();

  // Sunlit outdoor courtyard backdrop plane slightly recessed behind glass
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.14, height - 0.14),
    new THREE.MeshBasicMaterial({ map: tex.daylightBackdrop })
  );
  backdrop.position.z = -0.18;
  grp.add(backdrop);

  // Subtle reflective glass pane
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.14, height - 0.14),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.06,
      metalness: 0.0,
      reflectivity: 0.85,
      clearcoat: 1.0,
    })
  );
  glass.position.z = -0.02;
  grp.add(glass);

  // Outer perimeter bronze aluminum frame
  const t = 0.09;
  const d = 0.18;
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, t, d), frameMat);
  top.position.set(0, height / 2 - t / 2, -0.05);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(width, t, d), frameMat);
  bot.position.set(0, -height / 2 + t / 2, -0.05);
  const left = new THREE.Mesh(new THREE.BoxGeometry(t, height, d), frameMat);
  left.position.set(-width / 2 + t / 2, 0, -0.05);
  const right = new THREE.Mesh(new THREE.BoxGeometry(t, height, d), frameMat);
  right.position.set(width / 2 - t / 2, 0, -0.05);
  grp.add(top, bot, left, right);

  // Architectural mullions (vertical & horizontal grid)
  const vDiv = Math.max(1, Math.round(width / 1.35) - 1);
  for (let i = 1; i <= vDiv; i++) {
    const mx = -width / 2 + (width / (vDiv + 1)) * i;
    const mul = new THREE.Mesh(new THREE.BoxGeometry(0.055, height - t, 0.12), frameMat);
    mul.position.set(mx, 0, -0.05);
    grp.add(mul);
  }
  [-height * 0.16, height * 0.22].forEach((my) => {
    const hMul = new THREE.Mesh(new THREE.BoxGeometry(width - t, 0.05, 0.11), frameMat);
    hMul.position.set(0, my, -0.05);
    grp.add(hMul);
  });

  // Deep solid oak window sill
  const sill = new THREE.Mesh(new RoundedBoxGeometry(width + 0.28, 0.06, 0.34, 2, 0.01), oakMat);
  sill.position.set(0, -height / 2 - 0.01, 0.08);
  sill.receiveShadow = sill.castShadow = true;
  grp.add(sill);

  // Soft sheer linen curtain folds flanking the window
  [-width / 2 + 0.22, width / 2 - 0.22].forEach((cx) => {
    for (let f = 0; f < 3; f++) {
      const drape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.085, height + 0.12, 10),
        curtainMat
      );
      drape.position.set(cx + (f - 1) * 0.095, -0.02, 0.12);
      drape.scale.z = 0.45;
      grp.add(drape);
    }
  });

  return grp;
}

/** Built-in oak showroom shelving unit stocked with sculptural wooden toys & boxes */
function createWallShelvingUnit(
  width: number,
  height: number,
  depth: number,
  mats: ToyMaterialPalette,
  tex: ShowroomTextureLibrary
): THREE.Group {
  const grp = new THREE.Group();
  const oakMat = mats.beech;

  // Back backing panel (warm cream)
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.03), mats.cream);
  back.position.set(0, height / 2, -depth / 2 + 0.015);
  back.receiveShadow = true;
  grp.add(back);

  // Vertical side panels & center divider
  [-width / 2 + 0.03, 0, width / 2 - 0.03].forEach((sx) => {
    const panel = new THREE.Mesh(new RoundedBoxGeometry(0.055, height, depth, 2, 0.008), oakMat);
    panel.position.set(sx, height / 2, 0);
    panel.castShadow = panel.receiveShadow = true;
    grp.add(panel);
  });

  // 4 horizontal shelf tiers + recessed warm LED under-shelf strip
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e3,
    emissive: 0xffdfad,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const tiers = [0.42, 1.05, 1.68, 2.3, 2.92];
  tiers.forEach((ty, ti) => {
    const shelf = new THREE.Mesh(new RoundedBoxGeometry(width, 0.045, depth, 2, 0.006), oakMat);
    shelf.position.set(0, ty, 0);
    shelf.castShadow = shelf.receiveShadow = true;
    grp.add(shelf);

    if (ti < 4) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.012, 0.025), ledMat);
      strip.position.set(0, ty - 0.025, depth * 0.28);
      grp.add(strip);
    }

    // Place curated toys & linen storage boxes on shelves for rich background depth
    if (ti < 4) {
      const bayXs = [-width * 0.26, width * 0.26];
      bayXs.forEach((bx, bi) => {
        const seed = ti * 3 + bi;
        if (seed % 4 === 0) {
          const t = createRainbowArchToy(mats);
          t.scale.setScalar(0.85);
          t.position.set(bx, ty + 0.024, 0.02);
          grp.add(t);
        } else if (seed % 4 === 1) {
          const t = createStackingRingsToy(mats);
          t.scale.setScalar(1.05);
          t.position.set(bx - 0.24, ty + 0.024, 0.02);
          grp.add(t);
          const box = new THREE.Mesh(
            new RoundedBoxGeometry(0.42, 0.28, 0.32, 2, 0.016),
            seed % 2 === 0 ? mats.cream : mats.sage
          );
          box.position.set(bx + 0.25, ty + 0.165, 0.0);
          box.castShadow = box.receiveShadow = true;
          grp.add(box);
        } else if (seed % 4 === 2) {
          const t = createAbacusToy(mats);
          t.position.set(bx + 0.18, ty + 0.024, 0.04);
          grp.add(t);
          const b = createBlockClusterToy(mats);
          b.position.set(bx - 0.28, ty + 0.024, 0.02);
          grp.add(b);
        } else {
          const t = createWoodenTrainToy(mats);
          t.position.set(bx, ty + 0.024, 0.04);
          grp.add(t);
        }
        addContactShadow(grp, tex.contactShadow, bx, ty + 0.022, 0.02, 0.4, 0.16, 0.45);
      });
    }
  });

  return grp;
}

/** Realistic oak display table with splayed legs & lower shelf */
function createDisplayTable(
  width: number,
  depth: number,
  height: number,
  mats: ToyMaterialPalette
): THREE.Group {
  const grp = new THREE.Group();

  // Solid beveled white-oak tabletop
  const top = new THREE.Mesh(
    new RoundedBoxGeometry(width, 0.065, depth, 3, 0.016),
    mats.beech
  );
  top.position.y = height - 0.0325;
  top.castShadow = top.receiveShadow = true;
  grp.add(top);

  // Subtle brass edge apron trim under front/back
  const apron = new THREE.Mesh(
    new RoundedBoxGeometry(width - 0.14, 0.065, depth - 0.14, 2, 0.008),
    mats.walnut
  );
  apron.position.y = height - 0.095;
  apron.castShadow = true;
  grp.add(apron);

  // Lower display shelf
  const shelf = new THREE.Mesh(
    new RoundedBoxGeometry(width - 0.36, 0.038, depth - 0.28, 2, 0.01),
    mats.beech
  );
  shelf.position.y = 0.24;
  shelf.castShadow = shelf.receiveShadow = true;
  grp.add(shelf);

  // 4 tapered splayed oak legs with brushed-brass foot caps
  const lxOff = width / 2 - 0.18;
  const lzOff = depth / 2 - 0.15;
  [
    [-lxOff, -lzOff],
    [lxOff, -lzOff],
    [-lxOff, lzOff],
    [lxOff, lzOff],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.025, height - 0.06, 14), mats.beech);
    leg.position.set(lx, (height - 0.06) / 2, lz);
    leg.rotation.z = lx > 0 ? 0.05 : -0.05;
    leg.rotation.x = lz > 0 ? -0.05 : 0.05;
    leg.castShadow = leg.receiveShadow = true;
    grp.add(leg);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.024, 0.06, 12), mats.brass);
    foot.position.set(lx + (lx > 0 ? 0.014 : -0.014), 0.03, lz + (lz > 0 ? 0.014 : -0.014));
    grp.add(foot);
  });

  return grp;
}

/** Physical mounted oak & brushed-brass easel display frame with acrylic glazing */
function createProductDisplayFrame(
  item: PlayzoneProduct,
  accentCss: string,
  mats: ToyMaterialPalette,
  texturesOut: THREE.Texture[],
  isDisposedRef: { current: boolean }
): { group: THREE.Group; hitMesh: THREE.Mesh; brassTrim: THREE.MeshStandardMaterial } {
  const grp = new THREE.Group();
  const frameW = 0.64;
  const frameH = 0.49;

  // Individual brass trim material so hover can softly warm it without affecting other frames
  const brassTrim = mats.brass.clone();

  // Base wooden plinth block resting on the table/stand
  const standBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.46, 0.036, 0.16, 2, 0.008),
    mats.beech
  );
  standBase.position.set(0, 0.018, 0);
  standBase.castShadow = standBase.receiveShadow = true;
  grp.add(standBase);

  // Brass slot cradle
  const slot = new THREE.Mesh(
    new RoundedBoxGeometry(0.42, 0.022, 0.05, 2, 0.004),
    brassTrim
  );
  slot.position.set(0, 0.04, 0.01);
  grp.add(slot);

  // Slightly tilted frame assembly (real museum/boutique easel angle)
  const tilted = new THREE.Group();
  tilted.position.set(0, frameH / 2 + 0.038, -0.02);
  tilted.rotation.x = -0.14;

  // Outer beveled oak frame backing
  const outer = new THREE.Mesh(
    new RoundedBoxGeometry(frameW + 0.05, frameH + 0.05, 0.036, 2, 0.01),
    mats.beech
  );
  outer.castShadow = outer.receiveShadow = true;
  tilted.add(outer);

  // Inner subtle brass bezel border
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(frameW + 0.014, frameH + 0.014, 0.04),
    brassTrim
  );
  tilted.add(bezel);

  // Printed product plate canvas texture (instant render -> async real photo swap)
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 392;
  const ctx = canvas.getContext('2d');
  if (ctx) drawDisplayPlate(ctx, 512, 392, item.name, item.price, accentCss, null);

  const plateTex = new THREE.CanvasTexture(canvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  plateTex.anisotropy = 4;
  texturesOut.push(plateTex);

  if (item.image && ctx) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (isDisposedRef.current) return;
      drawDisplayPlate(ctx, 512, 392, item.name, item.price, accentCss, img);
      plateTex.needsUpdate = true;
    };
    img.src = item.image;
  }

  // Use MeshBasicMaterial with toneMapped: false so original product photo colors NEVER wash out or shift!
  const plateMat = new THREE.MeshBasicMaterial({
    map: plateTex,
    toneMapped: false,
  });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(frameW, frameH), plateMat);
  plateMesh.position.z = 0.022;
  tilted.add(plateMesh);

  // Ultra-subtle specular glass sheen (very low opacity so photos stay razor sharp & true-color!)
  const glazing = new THREE.Mesh(
    new THREE.PlaneGeometry(frameW, frameH),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.055,
      roughness: 0.08,
      metalness: 0.0,
      reflectivity: 0.7,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  glazing.position.z = 0.026;
  tilted.add(glazing);

  // Invisible larger front hit plane for effortless mouse/touch raycasting
  const hitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(frameW + 0.1, frameH + 0.1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.z = 0.04;
  tilted.add(hitMesh);

  grp.add(tilted);
  return { group: grp, hitMesh, brassTrim };
}

/** Grounded architectural oak totem sign for each zone */
function createZoneTotemSign(
  label: string,
  accentHex: number,
  accentCss: string,
  mats: ToyMaterialPalette,
  texturesOut: THREE.Texture[]
): THREE.Group {
  const grp = new THREE.Group();

  // Heavy circular terrazzo/oak base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.08, 24), mats.walnut);
  base.position.y = 0.04;
  base.castShadow = base.receiveShadow = true;
  grp.add(base);

  // Slim brushed-brass pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.55, 14), mats.brass);
  pole.position.y = 0.85;
  pole.castShadow = true;
  grp.add(pole);

  // Rounded oak signboard backing
  const board = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.42, 0.05, 2, 0.015), mats.beech);
  board.position.y = 1.66;
  board.castShadow = true;
  grp.add(board);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;
  roundRect(ctx, 8, 8, 496, 160, 26);
  ctx.fillStyle = accentCss;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = "800 62px 'Baloo Da 2', 'Hind Siliguri', sans-serif";
  ctx.fillText(label, 256, 110);

  const signTex = new THREE.CanvasTexture(canvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 4;
  texturesOut.push(signTex);

  const faceMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.36), faceMat);
  front.position.set(0, 1.66, 0.027);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.36), faceMat);
  back.position.set(0, 1.66, -0.027);
  back.rotation.y = Math.PI;
  grp.add(front, back);

  // Subtle brass finial knob
  const accentKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 14, 12),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4 })
  );
  accentKnob.position.y = 1.91;
  grp.add(accentKnob);

  return grp;
}

/** Boutique GrowKins feature sign mounted on the back wall */
function createBrandFeatureWall(
  tex: ShowroomTextureLibrary,
  mats: ToyMaterialPalette,
  texturesOut: THREE.Texture[]
): THREE.Group {
  const grp = new THREE.Group();

  // Warm fluted oak backing panel
  const backing = new THREE.Mesh(new RoundedBoxGeometry(4.4, 2.5, 0.08, 2, 0.02), mats.beech);
  backing.position.set(0, 2.55, 0);
  backing.receiveShadow = backing.castShadow = true;
  grp.add(backing);

  // Subtle vertical oak slats for architectural texture
  const slatGeo = new THREE.BoxGeometry(0.055, 2.38, 0.045);
  const slats = new THREE.InstancedMesh(slatGeo, mats.walnut, 28);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    dummy.position.set(-2.02 + i * 0.15, 2.55, 0.045);
    dummy.updateMatrix();
    slats.setMatrixAt(i, dummy.matrix);
  }
  grp.add(slats);

  // Mounted cream & brass GrowKins logo plaque
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  roundRect(ctx, 10, 10, 748, 236, 36);
  ctx.fillStyle = '#fbf7ef';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#c9a36a';
  ctx.stroke();

  // Brand emblem square
  roundRect(ctx, 56, 68, 120, 120, 28);
  ctx.fillStyle = '#d45a33';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = "800 84px 'Baloo Da 2', sans-serif";
  ctx.fillText('G', 116, 156);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#241f3d';
  ctx.font = "800 88px 'Baloo Da 2', sans-serif";
  ctx.fillText('GrowKins', 208, 134);
  ctx.fillStyle = '#7c6b53';
  ctx.font = "600 30px 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif";
  ctx.fillText('MONTESSORI TOY SHOWROOM', 212, 182);

  const logoTex = new THREE.CanvasTexture(canvas);
  logoTex.colorSpace = THREE.SRGBColorSpace;
  logoTex.anisotropy = 4;
  texturesOut.push(logoTex);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 1.03),
    new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.42, metalness: 0.05 })
  );
  plaque.position.set(0, 2.55, 0.08);
  grp.add(plaque);

  // Soft wall contact shadow
  const softShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 2.7),
    new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, opacity: 0.28, depthWrite: false })
  );
  softShadow.position.set(0, 2.52, -0.02);
  grp.add(softShadow);

  return grp;
}

/** Boutique oak & travertine checkout counter for store realism */
function createCheckoutCounter(mats: ToyMaterialPalette, tex: ShowroomTextureLibrary): THREE.Group {
  const grp = new THREE.Group();

  const body = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.92, 0.72, 2, 0.02), mats.beech);
  body.position.y = 0.46;
  body.castShadow = body.receiveShadow = true;
  grp.add(body);

  // Fluted vertical slats along counter front
  const slat = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.84, 0.03), mats.walnut, 19);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 19; i++) {
    dummy.position.set(-0.99 + i * 0.11, 0.46, 0.365);
    dummy.updateMatrix();
    slat.setMatrixAt(i, dummy.matrix);
  }
  grp.add(slat);

  // Honed travertine marble countertop
  const topMat = new THREE.MeshStandardMaterial({
    map: tex.travertine.map,
    normalMap: tex.travertine.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: tex.travertine.roughnessMap,
    roughness: 0.42,
    metalness: 0.0,
  });
  const top = new THREE.Mesh(new RoundedBoxGeometry(2.44, 0.06, 0.84, 2, 0.015), topMat);
  top.position.y = 0.95;
  top.castShadow = top.receiveShadow = true;
  grp.add(top);

  // Small brass service bell
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.brass);
  bell.position.set(0.75, 0.98, 0.16);
  bell.castShadow = true;
  grp.add(bell);

  // Two kraft GrowKins shopping bags on counter
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xcfa97e, roughness: 0.88 });
  [
    [-0.65, 0.14, 0.22],
    [-0.42, 0.12, -0.15],
  ].forEach(([bx, bw, rot]) => {
    const bag = new THREE.Mesh(new RoundedBoxGeometry(bw * 1.4, 0.28, bw * 0.85, 2, 0.01), bagMat);
    bag.position.set(bx, 1.12, 0.02);
    bag.rotation.y = rot;
    bag.castShadow = true;
    grp.add(bag);
  });

  return grp;
}

export function buildShowroomScene(
  scene: THREE.Scene,
  items: PlayzoneProduct[],
  tex: ShowroomTextureLibrary,
  mats: ToyMaterialPalette,
  isDisposedRef: { current: boolean }
): BuiltShowroom {
  const extraTextures: THREE.Texture[] = [];
  const frames: DisplayFrameHandle[] = [];
  const zoneCenters: THREE.Vector3[] = [];
  const zoneLookTargets: THREE.Vector3[] = [];

  // ============ 1. FLOOR, BASEBOARDS, WALLS & CEILING ============
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.oakFloor.map,
    normalMap: tex.oakFloor.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: tex.oakFloor.roughnessMap,
    roughness: 0.62,
    metalness: 0.0,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.plasterWall.map,
    normalMap: tex.plasterWall.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: tex.plasterWall.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
  });

  const frameMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2f2b28,
    roughness: 0.36,
    metalness: 0.72,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee4,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });

  const wallDefs: { pos: [number, number, number]; rotY: number }[] = [
    { pos: [0, ROOM_HEIGHT / 2, -ROOM_HALF], rotY: 0 },
    { pos: [0, ROOM_HEIGHT / 2, ROOM_HALF], rotY: Math.PI },
    { pos: [-ROOM_HALF, ROOM_HEIGHT / 2, 0], rotY: Math.PI / 2 },
    { pos: [ROOM_HALF, ROOM_HEIGHT / 2, 0], rotY: -Math.PI / 2 },
  ];
  wallDefs.forEach(({ pos, rotY }) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HEIGHT), wallMat);
    wall.position.set(pos[0], pos[1], pos[2]);
    wall.rotation.y = rotY;
    wall.receiveShadow = true;
    scene.add(wall);

    // Timber baseboard
    const base = new THREE.Mesh(new THREE.BoxGeometry(ROOM_HALF * 2, 0.14, 0.06), mats.cream);
    base.position.set(pos[0], 0.07, pos[2]);
    base.rotation.y = rotY;
    base.receiveShadow = true;
    scene.add(base);
  });

  // Back wall: GrowKins feature logo + 2 tall sunlit windows
  const brandWall = createBrandFeatureWall(tex, mats, extraTextures);
  brandWall.position.set(0, 0, -ROOM_HALF + 0.05);
  scene.add(brandWall);

  [-5.6, 5.6].forEach((wx) => {
    const win = createShowroomWindow(4.0, 3.3, tex, frameMetalMat, mats.beech, curtainMat);
    win.position.set(wx, 2.25, -ROOM_HALF + 0.22);
    scene.add(win);
  });

  // Left wall: large daylight window + recessed oak shelving
  const sideWin = createShowroomWindow(4.4, 3.3, tex, frameMetalMat, mats.beech, curtainMat);
  sideWin.position.set(-ROOM_HALF + 0.22, 2.25, -1.6);
  sideWin.rotation.y = Math.PI / 2;
  scene.add(sideWin);

  const leftShelf = createWallShelvingUnit(3.2, 3.15, 0.46, mats, tex);
  leftShelf.position.set(-ROOM_HALF + 0.26, 0, 4.2);
  leftShelf.rotation.y = Math.PI / 2;
  scene.add(leftShelf);

  // Right wall: built-in architectural oak shelving bays
  const rightShelfA = createWallShelvingUnit(3.8, 3.15, 0.48, mats, tex);
  rightShelfA.position.set(ROOM_HALF - 0.27, 0, -3.2);
  rightShelfA.rotation.y = -Math.PI / 2;
  scene.add(rightShelfA);

  const rightShelfB = createWallShelvingUnit(3.2, 3.15, 0.48, mats, tex);
  rightShelfB.position.set(ROOM_HALF - 0.27, 0, 1.4);
  rightShelfB.rotation.y = -Math.PI / 2;
  scene.add(rightShelfB);

  // Front entry wall: wide boutique glass entrance door + flank shelves
  const entryGlass = createShowroomWindow(4.8, 3.0, tex, frameMetalMat, mats.beech, curtainMat);
  entryGlass.position.set(0, 1.55, ROOM_HALF - 0.22);
  entryGlass.rotation.y = Math.PI;
  scene.add(entryGlass);

  // Ceiling slab + acoustic slatted birch beams + track spotlights + linear LED panels
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2),
    new THREE.MeshStandardMaterial({ color: 0xf6f3ed, roughness: 0.94 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ROOM_HEIGHT;
  scene.add(ceiling);

  const beamGeo = new THREE.BoxGeometry(ROOM_HALF * 2 - 0.4, 0.14, 0.1);
  const beams = new THREE.InstancedMesh(beamGeo, mats.beech, 14);
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    bDummy.position.set(0, ROOM_HEIGHT - 0.09, -7.8 + i * 1.2);
    bDummy.updateMatrix();
    beams.setMatrixAt(i, bDummy.matrix);
  }
  scene.add(beams);

  // Ceiling linear soft LED diffuser panels
  const diffuserMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff4e0,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });
  [
    [-3.6, -3.6],
    [3.6, -3.6],
    [-3.6, 3.6],
    [3.6, 3.6],
  ].forEach(([lx, lz]) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 0.56), frameMetalMat);
    housing.position.set(lx, ROOM_HEIGHT - 0.19, lz);
    scene.add(housing);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.44), diffuserMat);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(lx, ROOM_HEIGHT - 0.228, lz);
    scene.add(panel);
  });

  // 4 corner potted olive / fiddle-leaf plants for organic warmth
  [
    [-7.8, -7.6, 1.25],
    [7.8, -7.5, 1.18],
    [-7.7, 7.3, 1.1],
    [7.6, 7.1, 1.15],
  ].forEach(([px, pz, ps]) => {
    const plant = createPottedPlant(mats, ps);
    plant.position.set(px, 0, pz);
    scene.add(plant);
    addContactShadow(scene, tex.contactShadow, px, 0, pz, 0.48 * ps, 0.48 * ps, 0.6);
  });

  // Checkout counter near right entry corner
  const counter = createCheckoutCounter(mats, tex);
  counter.position.set(7.1, 0, 4.9);
  counter.rotation.y = -Math.PI * 0.68;
  scene.add(counter);
  addContactShadow(scene, tex.contactShadow, 7.1, 0, 4.9, 1.35, 0.65, 0.55);

  // ============ 2. ZONE B: DEDICATED INDOOR KIDS PLAY AREA (SAGE GREEN MAT) ============
  const playMatSurface = new THREE.Mesh(
    new THREE.CylinderGeometry(3.62, 3.66, 0.028, 64),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.playMat.map,
      normalMap: tex.playMat.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: tex.playMat.roughnessMap,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  playMatSurface.position.y = 0.014;
  playMatSurface.receiveShadow = true;
  scene.add(playMatSurface);

  // Clean Warm Ivory soft-foam edge border ring around play mat
  const matBorder = new THREE.Mesh(
    new THREE.TorusGeometry(3.64, 0.028, 10, 72),
    mats.cream
  );
  matBorder.rotation.x = Math.PI / 2;
  matBorder.position.y = 0.028;
  scene.add(matBorder);
  addContactShadow(scene, tex.contactShadow, 0, 0, 0, 3.85, 3.85, 0.38);

  // 2.1 Upgraded Sage Green quilted Ball Pit (center-right)
  const ballPit = createRealisticBallPit(tex, mats);
  ballPit.position.set(0.55, 0.026, 0.35);
  scene.add(ballPit);
  addContactShadow(scene, tex.contactShadow, 0.55, 0.028, 0.35, 2.1, 2.1, 0.55);

  // 2.2 Colorful Toddler Slide (oak sides + sky blue chute + warm yellow steps)
  const slide = createWoodenSlide(mats);
  slide.position.set(-0.75, 0.028, -2.05);
  slide.rotation.y = -0.32;
  scene.add(slide);
  addContactShadow(scene, tex.contactShadow, -0.55, 0.028, -2.05, 1.15, 0.55, 0.5);

  // 2.3 Soft PU-leather Foam Climbing Blocks & Wedge Ramp
  const climbingSet = createSoftFoamClimbingSet(tex);
  climbingSet.position.set(-2.1, 0.028, 0.72);
  climbingSet.rotation.y = 0.42;
  scene.add(climbingSet);
  addContactShadow(scene, tex.contactShadow, -2.05, 0.028, 0.72, 1.0, 0.55, 0.5);

  // 2.4 Soft Quilted Fabric Play Tunnel
  const playTunnel = createSoftPlayTunnel(tex);
  playTunnel.position.set(-0.45, 0.028, 2.52);
  playTunnel.rotation.y = -0.18;
  scene.add(playTunnel);
  addContactShadow(scene, tex.contactShadow, -0.45, 0.028, 2.52, 0.85, 0.42, 0.5);

  // 2.5 Wooden Rocking Horse / Animal Rocker
  const rocker = createWoodenRockingHorse(mats);
  rocker.position.set(1.92, 0.028, -1.75);
  rocker.rotation.y = -0.68;
  scene.add(rocker);
  addContactShadow(scene, tex.contactShadow, 1.92, 0.028, -1.75, 0.52, 0.25, 0.5);

  // 2.6 Two Toddler Balance Bikes / Tricycles (Sky Blue & Soft Coral)
  const trikeSky = createToddlerBalanceBike(mats, mats.dustySky);
  trikeSky.position.set(2.55, 0.028, 1.38);
  trikeSky.rotation.y = -2.1;
  scene.add(trikeSky);
  addContactShadow(scene, tex.contactShadow, 2.55, 0.028, 1.38, 0.42, 0.28, 0.48);

  const trikeCoral = createToddlerBalanceBike(mats, mats.coral);
  trikeCoral.position.set(-2.22, 0.028, -0.95);
  trikeCoral.rotation.y = 0.72;
  scene.add(trikeCoral);
  addContactShadow(scene, tex.contactShadow, -2.22, 0.028, -0.95, 0.42, 0.28, 0.48);

  // Low Toddler Wooden Stool
  const stool = createToddlerStool(mats);
  stool.position.set(1.75, 0.028, 2.38);
  scene.add(stool);
  addContactShadow(scene, tex.contactShadow, 1.75, 0.028, 2.38, 0.26, 0.26, 0.5);

  // ============ 3. FOUR ARCHITECTURAL ZONE DISPLAY TABLES & REAL MOUNTED FRAMES ============
  const buckets: PlayzoneProduct[][] = [[], [], [], []];
  items.forEach((it) => {
    buckets[Math.max(0, Math.min(3, it.zoneId))].push(it);
  });

  const isDisposedRefOut = isDisposedRef;

  PLAYZONES.forEach((zone, zi) => {
    const zStyle = SHOWROOM_ZONE_COLORS[zi];
    const center = getZoneCenter(zi);
    zoneCenters.push(center.clone());
    zoneLookTargets.push(new THREE.Vector3(center.x, 1.05, center.z));

    // Rotate table group to face toward the center of the showroom
    const angleToCenter = Math.atan2(-center.x, -center.z);

    // Woven pastel-tinted zone rug grounding the furniture
    const zoneRug = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.18, 0.016, 48),
      new THREE.MeshStandardMaterial({
        color: zStyle.rug,
        map: tex.fabricRug.map,
        normalMap: tex.fabricRug.normalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughnessMap: tex.fabricRug.roughnessMap,
        roughness: 0.94,
      })
    );
    zoneRug.position.set(center.x, 0.008, center.z);
    zoneRug.receiveShadow = true;
    scene.add(zoneRug);

    const zoneGroup = new THREE.Group();
    zoneGroup.position.copy(center);
    zoneGroup.rotation.y = angleToCenter;
    scene.add(zoneGroup);

    // Main solid oak display table
    const tableW = 2.7;
    const tableD = 1.1;
    const tableH = 0.74;
    const table = createDisplayTable(tableW, tableD, tableH, mats);
    table.position.set(0, 0.016, 0);
    zoneGroup.add(table);
    addContactShadow(zoneGroup, tex.contactShadow, 0, 0.016, 0, tableW * 0.56, tableD * 0.65, 0.52);

    // Grounded architectural zone totem sign slightly behind-left of table
    const totem = createZoneTotemSign(zone.name, zStyle.hex, zStyle.css, mats, extraTextures);
    totem.position.set(-tableW / 2 - 0.25, 0.016, -0.58);
    totem.rotation.y = 0.25;
    zoneGroup.add(totem);
    addContactShadow(zoneGroup, tex.contactShadow, -tableW / 2 - 0.25, 0.016, -0.58, 0.34, 0.34, 0.48);

    // Real 3D Montessori toys decorating the table's lower shelf & front corners
    const shelfDecor = [createRainbowArchToy, createAbacusToy, createWoodenTrainToy, createXylophoneToy][zi];
    const sToy = shelfDecor(mats);
    sToy.position.set(-0.62, 0.26, 0);
    sToy.rotation.y = 0.22;
    zoneGroup.add(sToy);

    const sBox = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.22, 0.32, 2, 0.014), mats.cream);
    sBox.position.set(0.65, 0.37, 0);
    sBox.castShadow = sBox.receiveShadow = true;
    zoneGroup.add(sBox);

    // Extra side easel in Art & Music zone
    if (zi === 3) {
      const easel = createKidsEasel(mats);
      easel.position.set(tableW / 2 + 0.48, 0.016, -0.15);
      easel.rotation.y = -0.35;
      zoneGroup.add(easel);
      addContactShadow(zoneGroup, tex.contactShadow, tableW / 2 + 0.48, 0.016, -0.15, 0.38, 0.38, 0.45);
    }

    // Quiet neutral side toy accent kept clear of product display frames
    const tableToy = [createShapeSorterToy, createBlockClusterToy, createStackingRingsToy, createXylophoneToy][zi](mats);
    tableToy.position.set(tableW / 2 - 0.18, tableH + 0.016, 0.34);
    tableToy.scale.setScalar(0.68);
    zoneGroup.add(tableToy);

    // Mount physical oak-and-brass product display frames for ALL active items in this zone!
    const zoneItems = buckets[zi];
    const frontRow = zoneItems.slice(0, 3);
    const extraItems = zoneItems.slice(3);

    frontRow.forEach((item, fi) => {
      const spacing = frontRow.length === 1 ? 0 : frontRow.length === 2 ? 1.05 : 0.78;
      const fx = (fi - (frontRow.length - 1) / 2) * spacing;
      const fz = -0.12;
      const { group, hitMesh, brassTrim } = createProductDisplayFrame(
        item,
        zStyle.css,
        mats,
        extraTextures,
        isDisposedRefOut
      );
      group.position.set(fx, tableH + 0.016, fz);
      zoneGroup.add(group);
      addContactShadow(zoneGroup, tex.contactShadow, fx, tableH + 0.016, fz, 0.3, 0.14, 0.45);
      frames.push({ hitMesh, frameGroup: group, brassTrim, item, baseY: tableH + 0.016 });
    });

    // If a zone has more than 3 active products, add a clean elevated rear tier shelf right on the table
    if (extraItems.length > 0) {
      const riserW = Math.min(2.55, Math.max(1.2, extraItems.slice(0, 4).length * 0.66));
      const riser = new THREE.Mesh(
        new RoundedBoxGeometry(riserW, 0.04, 0.36, 2, 0.008),
        mats.walnut
      );
      riser.position.set(0, tableH + 0.36, -0.44);
      riser.castShadow = riser.receiveShadow = true;
      zoneGroup.add(riser);

      // Grounded brushed-brass riser support posts connecting directly to tabletop
      [-riserW / 2 + 0.14, riserW / 2 - 0.14].forEach((rx) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.02, 0.34, 12),
          mats.brass
        );
        post.position.set(rx, tableH + 0.19, -0.44);
        post.castShadow = true;
        zoneGroup.add(post);
      });

      extraItems.slice(0, 4).forEach((item, ei) => {
        const count = Math.min(extraItems.length, 4);
        const fx = (ei - (count - 1) / 2) * 0.64;
        const { group, hitMesh, brassTrim } = createProductDisplayFrame(
          item,
          zStyle.css,
          mats,
          extraTextures,
          isDisposedRefOut
        );
        group.scale.setScalar(0.84);
        group.position.set(fx, tableH + 0.38, -0.44);
        zoneGroup.add(group);
        frames.push({ hitMesh, frameGroup: group, brassTrim, item, baseY: tableH + 0.38 });
      });

      // Remaining items (if >7 in a single zone) sit neatly on the front edge angled gently
      extraItems.slice(4, 8).forEach((item, ri) => {
        const count = Math.min(extraItems.length - 4, 4);
        const fx = (ri - (count - 1) / 2) * 0.62;
        const { group, hitMesh, brassTrim } = createProductDisplayFrame(
          item,
          zStyle.css,
          mats,
          extraTextures,
          isDisposedRefOut
        );
        group.scale.setScalar(0.76);
        group.position.set(fx, tableH + 0.016, 0.32);
        zoneGroup.add(group);
        frames.push({ hitMesh, frameGroup: group, brassTrim, item, baseY: tableH + 0.016 });
      });
    }
  });

  return {
    zoneCenters,
    zoneLookTargets,
    frames,
    dispose: () => {
      extraTextures.forEach((t) => t.dispose());
      frames.forEach((f) => f.brassTrim.dispose());
    },
  };
}
