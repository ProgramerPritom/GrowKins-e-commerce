import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ShowroomTextureLibrary } from './textures';

export interface ToyMaterialPalette {
  beech: THREE.MeshStandardMaterial;
  walnut: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  coral: THREE.MeshStandardMaterial;
  sage: THREE.MeshStandardMaterial;
  mustard: THREE.MeshStandardMaterial;
  dustySky: THREE.MeshStandardMaterial;
  plum: THREE.MeshStandardMaterial;
  cream: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  leafGreen: THREE.MeshStandardMaterial;
  leafLight: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createToyMaterials(tex: ShowroomTextureLibrary): ToyMaterialPalette {
  const mkWood = (color: number, rough = 0.56) =>
    new THREE.MeshStandardMaterial({
      color,
      map: tex.beechWood.map,
      normalMap: tex.beechWood.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: tex.beechWood.roughnessMap,
      roughness: rough,
      metalness: 0.0,
    });

  const mkPainted = (color: number, rough = 0.42) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: 0.02,
      normalMap: tex.plasterWall.normalMap,
      normalScale: new THREE.Vector2(0.08, 0.08),
    });

  const palette = {
    beech: mkWood(0xd5b78c, 0.56), // Natural Oak #D5B78C
    walnut: mkWood(0x7c593e, 0.5),
    brass: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.brushedBrass.map,
      normalMap: tex.brushedBrass.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughnessMap: tex.brushedBrass.roughnessMap,
      roughness: 0.34,
      metalness: 0.86,
    }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x353230, roughness: 0.86, metalness: 0.0 }),
    coral: mkPainted(0xe98d79, 0.44),     // Soft Coral #E98D79
    sage: mkPainted(0x9cbba4, 0.5),       // Sage Green #9CBBA4
    mustard: mkPainted(0xe9bf61, 0.42),   // Warm Yellow #E9BF61
    dustySky: mkPainted(0x8fc9e0, 0.42),  // Sky Blue #8FC9E0
    plum: mkPainted(0x826ba8, 0.46),
    cream: mkPainted(0xf5f1e8, 0.58),     // Warm Ivory #F5F1E8
    terracotta: new THREE.MeshStandardMaterial({
      color: 0xc27756,
      normalMap: tex.plasterWall.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.82,
      metalness: 0.0,
    }),
    leafGreen: new THREE.MeshStandardMaterial({ color: 0x4b7049, roughness: 0.62, side: THREE.DoubleSide }),
    leafLight: new THREE.MeshStandardMaterial({ color: 0x628c5c, roughness: 0.58, side: THREE.DoubleSide }),
    soil: new THREE.MeshStandardMaterial({ color: 0x3d3026, roughness: 0.96 }),
  };

  return {
    ...palette,
    dispose: () => Object.values(palette).forEach((m) => m.dispose()),
  };
}

/** Add a soft grounded AO contact shadow disc just above a supporting surface */
export function addContactShadow(
  parent: THREE.Object3D,
  tex: THREE.CanvasTexture,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz = rx,
  opacity = 0.65
) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y + 0.003, z);
  parent.add(mesh);
  return mesh;
}

/** Realistic Montessori 6-arch wooden rainbow stacker */
export function createRainbowArchToy(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const colors = [mats.coral, mats.mustard, mats.sage, mats.dustySky, mats.plum, mats.beech];
  const depth = 0.14;
  for (let i = 0; i < 6; i++) {
    const outerR = 0.26 - i * 0.032;
    const innerR = outerR - 0.026;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, 0, Math.PI, false);
    shape.absarc(0, 0, innerR, Math.PI, 0, true);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 22,
    });
    geo.translate(0, 0, -depth / 2);
    const arch = new THREE.Mesh(geo, colors[i]);
    arch.castShadow = true;
    arch.receiveShadow = true;
    grp.add(arch);
  }
  return grp;
}

/** Classic turned wooden stacking ring tower */
export function createStackingRingsToy(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.03, 24), mats.beech);
  base.position.y = 0.015;
  base.castShadow = base.receiveShadow = true;
  grp.add(base);

  const dowel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.29, 16), mats.beech);
  dowel.position.y = 0.16;
  dowel.castShadow = true;
  grp.add(dowel);

  const ringMats = [mats.coral, mats.mustard, mats.sage, mats.dustySky, mats.plum];
  for (let i = 0; i < 5; i++) {
    const r = 0.095 - i * 0.014;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 12, 24), ringMats[i]);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.052 + i * 0.044;
    ring.castShadow = ring.receiveShadow = true;
    grp.add(ring);
  }

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), mats.beech);
  knob.position.y = 0.28;
  knob.castShadow = true;
  grp.add(knob);
  return grp;
}

/** Montessori wooden abacus with brass rods & painted wooden beads */
export function createAbacusToy(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const w = 0.36;
  const h = 0.28;

  // Base feet
  [-0.14, 0.14].forEach((fx) => {
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.025, 0.12, 2, 0.005), mats.beech);
    foot.position.set(fx, 0.0125, 0);
    foot.castShadow = foot.receiveShadow = true;
    grp.add(foot);
  });

  // Side uprights & top rail
  [-w / 2 + 0.02, w / 2 - 0.02].forEach((sx) => {
    const post = new THREE.Mesh(new RoundedBoxGeometry(0.028, h, 0.032, 2, 0.005), mats.beech);
    post.position.set(sx, h / 2 + 0.015, 0);
    post.castShadow = post.receiveShadow = true;
    grp.add(post);
  });
  const topBar = new THREE.Mesh(new RoundedBoxGeometry(w, 0.026, 0.032, 2, 0.005), mats.beech);
  topBar.position.set(0, h + 0.01, 0);
  topBar.castShadow = true;
  grp.add(topBar);

  const rowColors = [mats.coral, mats.mustard, mats.sage, mats.dustySky];
  for (let r = 0; r < 4; r++) {
    const ry = 0.075 + r * 0.055;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, w - 0.04, 8), mats.brass);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, ry, 0);
    grp.add(rod);

    for (let b = 0; b < 5; b++) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), rowColors[r]);
      bead.scale.set(0.85, 1, 1);
      const splitOffset = b < 3 ? -0.025 : 0.045;
      bead.position.set(-0.095 + b * 0.038 + splitOffset * 0.35, ry, 0);
      bead.castShadow = true;
      grp.add(bead);
    }
  }
  return grp;
}

/** Realistic wooden pull train with rubber-rimmed wheels */
export function createWoodenTrainToy(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();

  const buildCar = (x: number, isEngine: boolean, bodyMat: THREE.Material) => {
    const car = new THREE.Group();
    car.position.x = x;

    const base = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.035, 0.12, 2, 0.006), mats.beech);
    base.position.y = 0.055;
    base.castShadow = base.receiveShadow = true;
    car.add(base);

    if (isEngine) {
      const cab = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.13, 0.11, 2, 0.008), bodyMat);
      cab.position.set(-0.06, 0.13, 0);
      cab.castShadow = true;
      car.add(cab);

      const roof = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.018, 0.13, 2, 0.005), mats.walnut);
      roof.position.set(-0.06, 0.2, 0);
      roof.castShadow = true;
      car.add(roof);

      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.13, 18), mats.mustard);
      boiler.rotation.z = Math.PI / 2;
      boiler.position.set(0.05, 0.118, 0);
      boiler.castShadow = true;
      car.add(boiler);

      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.065, 14), mats.walnut);
      funnel.position.set(0.085, 0.18, 0);
      funnel.castShadow = true;
      car.add(funnel);
    } else {
      const cargo = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.09, 0.1, 2, 0.008), bodyMat);
      cargo.position.set(0, 0.115, 0);
      cargo.castShadow = true;
      car.add(cargo);
    }

    // 4 wheels
    [-0.07, 0.07].forEach((wx) => {
      [-0.066, 0.066].forEach((wz) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 16), mats.rubber);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.036, wz);
        wheel.castShadow = true;
        car.add(wheel);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.021, 12), mats.brass);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.036, wz);
        car.add(hub);
      });
    });

    return car;
  };

  grp.add(buildCar(0.14, true, mats.coral));
  grp.add(buildCar(-0.14, false, mats.sage));

  const link = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 8), mats.brass);
  link.rotation.z = Math.PI / 2;
  link.position.set(0, 0.055, 0);
  grp.add(link);

  return grp;
}

/** Wooden xylophone with 8 graduated tone bars */
export function createXylophoneToy(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.032, 0.2, 2, 0.006), mats.beech);
  base.position.y = 0.016;
  base.castShadow = base.receiveShadow = true;
  grp.add(base);

  const barColors = [mats.coral, mats.terracotta, mats.mustard, mats.sage, mats.dustySky, mats.plum, mats.coral, mats.mustard];
  for (let i = 0; i < 8; i++) {
    const len = 0.19 - i * 0.011;
    const bar = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.014, len, 2, 0.003), barColors[i]);
    bar.position.set(-0.16 + i * 0.046, 0.04, 0);
    bar.castShadow = true;
    grp.add(bar);
  }
  return grp;
}

/** Cluster of beveled pastel wooden building blocks */
export function createBlockClusterToy(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const items: { geo: THREE.BufferGeometry; mat: THREE.Material; p: [number, number, number]; r?: number }[] = [
    { geo: new RoundedBoxGeometry(0.09, 0.09, 0.09, 2, 0.008), mat: mats.beech, p: [0, 0.045, 0], r: 0.2 },
    { geo: new RoundedBoxGeometry(0.09, 0.09, 0.09, 2, 0.008), mat: mats.dustySky, p: [0.11, 0.045, 0.02], r: -0.35 },
    { geo: new THREE.CylinderGeometry(0.045, 0.045, 0.09, 20), mat: mats.sage, p: [-0.1, 0.045, 0.04] },
    { geo: new RoundedBoxGeometry(0.18, 0.04, 0.08, 2, 0.006), mat: mats.mustard, p: [0.05, 0.11, 0.01], r: -0.1 },
    { geo: new THREE.ConeGeometry(0.048, 0.095, 4), mat: mats.coral, p: [0.05, 0.175, 0.01], r: Math.PI / 4 },
  ];
  items.forEach(({ geo, mat, p, r }) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(p[0], p[1], p[2]);
    if (r) m.rotation.y = r;
    m.castShadow = m.receiveShadow = true;
    grp.add(m);
  });
  return grp;
}

/** Realistic wooden Montessori shape sorter box */
export function createShapeSorterToy(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const box = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.17, 0.22, 3, 0.012), mats.beech);
  box.position.y = 0.085;
  box.castShadow = box.receiveShadow = true;
  grp.add(box);

  // Accent lid
  const lid = new THREE.Mesh(new RoundedBoxGeometry(0.225, 0.022, 0.225, 2, 0.006), mats.cream);
  lid.position.y = 0.178;
  lid.castShadow = true;
  grp.add(lid);

  const pieces = [
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.036, 16), mat: mats.coral, p: [-0.048, 0.205, -0.04] },
    { geo: new RoundedBoxGeometry(0.052, 0.036, 0.052, 2, 0.005), mat: mats.dustySky, p: [0.048, 0.205, -0.04] },
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.036, 3), mat: mats.mustard, p: [0, 0.205, 0.048] },
  ];
  pieces.forEach(({ geo, mat, p }) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(p[0], p[1], p[2]);
    m.castShadow = true;
    grp.add(m);
  });
  return grp;
}

/** Realistic indoor potted olive / fiddle-leaf fig plant in fluted terracotta planter */
export function createPottedPlant(mats: ToyMaterialPalette, scale = 1): THREE.Group {
  const grp = new THREE.Group();

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.44, 24), mats.terracotta);
  pot.position.y = 0.22;
  pot.castShadow = pot.receiveShadow = true;
  grp.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 10, 24), mats.terracotta);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.43;
  rim.castShadow = true;
  grp.add(rim);

  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), mats.soil);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.415;
  grp.add(soil);

  // Branching woody stems
  const stemData: { rot: [number, number]; h: number; x: number; z: number }[] = [
    { rot: [0.08, 0.06], h: 0.9, x: 0, z: 0 },
    { rot: [-0.25, 0.14], h: 0.62, x: 0.02, z: -0.02 },
    { rot: [0.22, -0.22], h: 0.56, x: -0.02, z: 0.03 },
  ];

  // Curved teardrop leaf shape
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.08, 0.04, 0.09, 0.18, 0, 0.26);
  leafShape.bezierCurveTo(-0.09, 0.18, -0.08, 0.04, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 8);

  stemData.forEach((st, si) => {
    const stemGrp = new THREE.Group();
    stemGrp.position.set(st.x, 0.38, st.z);
    stemGrp.rotation.set(st.rot[0], 0, st.rot[1]);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, st.h, 8), mats.walnut);
    stem.position.y = st.h / 2;
    stem.castShadow = true;
    stemGrp.add(stem);

    const leafCount = si === 0 ? 11 : 7;
    for (let li = 0; li < leafCount; li++) {
      const ang = li * 2.39996 + si;
      const ly = st.h * 0.42 + (li / leafCount) * st.h * 0.6;
      const leaf = new THREE.Mesh(leafGeo, li % 3 === 0 ? mats.leafLight : mats.leafGreen);
      leaf.position.set(Math.sin(ang) * 0.04, ly, Math.cos(ang) * 0.04);
      leaf.rotation.set(-0.75 - (li % 3) * 0.18, ang, 0);
      leaf.scale.setScalar(0.85 + (li % 3) * 0.2);
      leaf.castShadow = true;
      stemGrp.add(leaf);
    }

    grp.add(stemGrp);
  });

  grp.scale.setScalar(scale);
  return grp;
}

/** Realistic low Montessori wooden toddler stool */
export function createToddlerStool(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.195, 0.035, 24), mats.beech);
  seat.position.y = 0.34;
  seat.castShadow = seat.receiveShadow = true;
  grp.add(seat);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.35, 10), mats.beech);
    leg.position.set(Math.sin(a) * 0.13, 0.17, Math.cos(a) * 0.13);
    leg.rotation.set(-Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
    leg.castShadow = true;
    grp.add(leg);
  }
  return grp;
}

/** Realistic mini A-frame birch kids drawing easel */
export function createKidsEasel(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  // Front & back legs
  [-0.22, 0.22].forEach((lx) => {
    const fLeg = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.92, 0.035, 2, 0.004), mats.beech);
    fLeg.position.set(lx, 0.45, 0.11);
    fLeg.rotation.x = -0.18;
    fLeg.castShadow = true;
    grp.add(fLeg);

    const bLeg = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.92, 0.035, 2, 0.004), mats.beech);
    bLeg.position.set(lx, 0.45, -0.11);
    bLeg.rotation.x = 0.18;
    bLeg.castShadow = true;
    grp.add(bLeg);
  });

  // Chalkboard slate
  const board = new THREE.Mesh(
    new RoundedBoxGeometry(0.52, 0.44, 0.024, 2, 0.005),
    new THREE.MeshStandardMaterial({ color: 0x353b3e, roughness: 0.9 })
  );
  board.position.set(0, 0.64, 0.09);
  board.rotation.x = -0.18;
  board.castShadow = board.receiveShadow = true;
  grp.add(board);

  // Wooden frame tray
  const tray = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.025, 0.08, 2, 0.004), mats.beech);
  tray.position.set(0, 0.42, 0.155);
  tray.castShadow = true;
  grp.add(tray);

  return grp;
}

/** Realistic quilted fabric foam ball pit + instanced satin pastel balls */
export function createRealisticBallPit(
  tex: ShowroomTextureLibrary,
  mats: ToyMaterialPalette
): THREE.Group {
  const grp = new THREE.Group();
  const outerR = 1.92;
  const innerR = 1.66;
  const wallH = 0.56;

  // Soft quilted cream bouclé foam ring wall (Lathe profile for plush rounded top!)
  const pts = [
    new THREE.Vector2(innerR, 0.04),
    new THREE.Vector2(outerR, 0.04),
    new THREE.Vector2(outerR + 0.02, wallH * 0.5),
    new THREE.Vector2(outerR - 0.01, wallH - 0.05),
    new THREE.Vector2(outerR - 0.07, wallH + 0.02),
    new THREE.Vector2(innerR + 0.07, wallH + 0.02),
    new THREE.Vector2(innerR + 0.01, wallH - 0.05),
    new THREE.Vector2(innerR, wallH * 0.5),
    new THREE.Vector2(innerR, 0.04),
  ];

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x9cbba4, // Sage Green #9CBBA4 soft quilted outer wall
    map: tex.fabricRug.map,
    normalMap: tex.fabricRug.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: tex.fabricRug.roughnessMap,
    roughness: 0.9,
    metalness: 0.0,
  });

  const wall = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), wallMat);
  wall.castShadow = true;
  wall.receiveShadow = true;
  grp.add(wall);

  // Subtle ivory piping seam around top rim
  const piping = new THREE.Mesh(new THREE.TorusGeometry((outerR + innerR) / 2, 0.018, 8, 64), mats.cream);
  piping.rotation.x = Math.PI / 2;
  piping.position.y = wallH + 0.02;
  grp.add(piping);

  // Inner padded sky-tinted floor
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xcfe3ea,
    roughness: 0.88,
  });
  const pitFloor = new THREE.Mesh(new THREE.CircleGeometry(innerR + 0.02, 48), floorMat);
  pitFloor.rotation.x = -Math.PI / 2;
  pitFloor.position.y = 0.06;
  pitFloor.receiveShadow = true;
  grp.add(pitFloor);

  // Balanced playful satin balls matching the exact GrowKins palette
  const ballColors = [0xf5f1e8, 0x8fc9e0, 0xe98d79, 0xe9bf61, 0x9cbba4, 0xf2d9c6];
  const ballCount = 260;
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.02,
  });
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 16, 12), ballMat, ballCount);
  balls.castShadow = true;
  balls.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  for (let i = 0; i < ballCount; i++) {
    const rad = Math.sqrt((i * 0.6180339887) % 1) * (innerR - 0.14);
    const ang = i * 2.39996;
    const layer = i % 3;
    const mound = (1 - (rad * rad) / (innerR * innerR)) * 0.11;
    dummy.position.set(
      Math.sin(ang) * rad,
      0.16 + layer * 0.095 + mound,
      Math.cos(ang) * rad
    );
    dummy.updateMatrix();
    balls.setMatrixAt(i, dummy.matrix);
    balls.setColorAt(i, tmpColor.setHex(ballColors[i % ballColors.length]));
  }
  grp.add(balls);

  return grp;
}

/** Realistic laminated birch Montessori indoor slide */
export function createWoodenSlide(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();
  const sideShape = new THREE.Shape();
  sideShape.moveTo(0, 0);
  sideShape.lineTo(0.85, 0);
  sideShape.lineTo(2.05, 0);
  sideShape.bezierCurveTo(1.75, 0.25, 1.35, 0.68, 0.85, 0.92);
  sideShape.lineTo(0.32, 0.92);
  sideShape.quadraticCurveTo(0.12, 0.92, 0.08, 0.72);
  sideShape.lineTo(0, 0);

  const sideGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 20,
  });

  [-0.31, 0.265].forEach((sz) => {
    const panel = new THREE.Mesh(sideGeo, mats.beech);
    panel.position.set(-0.9, 0, sz);
    panel.castShadow = panel.receiveShadow = true;
    grp.add(panel);
  });

  // Colorful Sky Blue smooth rounded slide chute
  const chute = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.042, 0.54, 3, 0.012), mats.dustySky);
  chute.position.set(0.36, 0.44, 0);
  chute.rotation.z = -0.58;
  chute.castShadow = chute.receiveShadow = true;
  grp.add(chute);

  // Soft Coral landing bumper curve at slide base
  const exitPad = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.048, 0.54, 2, 0.014), mats.coral);
  exitPad.position.set(1.04, 0.055, 0);
  exitPad.castShadow = exitPad.receiveShadow = true;
  grp.add(exitPad);

  // Warm Yellow non-slip wooden climbing steps
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.038, 0.54, 2, 0.008), mats.mustard);
    step.position.set(-0.74 + i * 0.2, 0.24 + i * 0.25, 0);
    step.castShadow = step.receiveShadow = true;
    grp.add(step);
  }

  // Painted Soft Coral child-safe handrail
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.58, 12), mats.coral);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(-0.56, 0.89, 0);
  rail.castShadow = true;
  grp.add(rail);

  return grp;
}

/** Realistic toddler wooden balance bike / tricycle (ages 2-4) */
export function createToddlerBalanceBike(
  mats: ToyMaterialPalette,
  accentMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();

  const makeWheel = (x: number, z: number, r = 0.14) => {
    const wg = new THREE.Group();
    wg.position.set(x, r, z);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r - 0.02, 0.024, 12, 24), mats.rubber);
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.032, r - 0.032, 0.022, 20), mats.beech);
    rim.rotation.x = Math.PI / 2;
    wg.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 12), mats.brass);
    hub.rotation.x = Math.PI / 2;
    wg.add(hub);
    return wg;
  };

  // Front wheel + twin rear trike wheels for authentic stability
  grp.add(makeWheel(0.28, 0, 0.145));
  grp.add(makeWheel(-0.24, 0.13, 0.135));
  grp.add(makeWheel(-0.24, -0.13, 0.135));

  // Rear axle connecting wheels
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 10), mats.brass);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(-0.24, 0.135, 0);
  grp.add(axle);

  // Curved bent-oak main frame beam
  const beam = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.068, 0.06, 3, 0.018), mats.beech);
  beam.position.set(0.0, 0.28, 0);
  beam.rotation.z = 0.22;
  beam.castShadow = beam.receiveShadow = true;
  grp.add(beam);

  // Rear angled forks to axle
  [-0.08, 0.08].forEach((fz) => {
    const fork = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.035, 0.026, 2, 0.008), mats.beech);
    fork.position.set(-0.18, 0.19, fz);
    fork.rotation.z = -0.62;
    fork.castShadow = true;
    grp.add(fork);
  });

  // Colored soft PU padded saddle seat
  const saddle = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.048, 0.13, 3, 0.02), accentMat);
  saddle.position.set(-0.12, 0.345, 0);
  saddle.castShadow = true;
  grp.add(saddle);

  // Front steering fork + stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 12), mats.beech);
  stem.position.set(0.25, 0.33, 0);
  stem.rotation.z = 0.18;
  stem.castShadow = true;
  grp.add(stem);

  // Handlebar + colored rubber grips
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 12), mats.beech);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0.22, 0.5, 0);
  bar.castShadow = true;
  grp.add(bar);

  [-0.16, 0.16].forEach((gz) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 12), accentMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0.22, 0.5, gz);
    grip.castShadow = true;
    grp.add(grip);
  });

  return grp;
}

/** Soft PU-leather foam climbing block set (steps + ramp + arch cushion) */
export function createSoftFoamClimbingSet(tex: ShowroomTextureLibrary): THREE.Group {
  const grp = new THREE.Group();

  const mkVinyl = (color: number) =>
    new THREE.MeshStandardMaterial({
      color,
      normalMap: tex.playMat.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.62,
      metalness: 0.0,
    });

  const skyMat = mkVinyl(0x8fc9e0);
  const yellowMat = mkVinyl(0xe9bf61);
  const coralMat = mkVinyl(0xe98d79);
  const sageMat = mkVinyl(0x84aa8f);

  // Center raised cube platform (Sky Blue)
  const center = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.42, 0.58, 4, 0.045), skyMat);
  center.position.set(0, 0.21, 0);
  center.castShadow = center.receiveShadow = true;
  grp.add(center);

  // Two soft climbing steps on the left (Warm Yellow)
  const step1 = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.21, 0.58, 4, 0.04), yellowMat);
  step1.position.set(-0.5, 0.105, 0);
  step1.castShadow = step1.receiveShadow = true;
  grp.add(step1);

  const step2 = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.34, 0.58, 4, 0.04), sageMat);
  step2.position.set(-0.34, 0.17, 0);
  step2.castShadow = step2.receiveShadow = true;
  grp.add(step2);

  // Beveled foam wedge climbing ramp on the right (Soft Coral)
  const wedge = new THREE.Shape();
  wedge.moveTo(0, 0);
  wedge.lineTo(0.76, 0);
  wedge.lineTo(0, 0.42);
  wedge.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(wedge, {
    depth: 0.54,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  wedgeGeo.translate(0, 0, -0.27);
  const rampMesh = new THREE.Mesh(wedgeGeo, coralMat);
  rampMesh.position.set(0.29, 0.025, 0);
  rampMesh.castShadow = rampMesh.receiveShadow = true;
  grp.add(rampMesh);

  return grp;
}

/** Realistic wooden Montessori rocking horse / animal rocker */
export function createWoodenRockingHorse(mats: ToyMaterialPalette): THREE.Group {
  const grp = new THREE.Group();

  // Curved natural oak rocker runners (left & right)
  const runnerShape = new THREE.Shape();
  runnerShape.moveTo(-0.46, 0.06);
  runnerShape.quadraticCurveTo(0, -0.02, 0.46, 0.06);
  runnerShape.lineTo(0.45, 0.11);
  runnerShape.quadraticCurveTo(0, 0.03, -0.45, 0.11);
  runnerShape.closePath();

  const runnerGeo = new THREE.ExtrudeGeometry(runnerShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 20,
  });

  [-0.145, 0.113].forEach((rz) => {
    const r = new THREE.Mesh(runnerGeo, mats.beech);
    r.position.set(0, 0, rz);
    r.castShadow = r.receiveShadow = true;
    grp.add(r);
  });

  // Crossbar struts
  [-0.22, 0.22].forEach((cx) => {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 12), mats.beech);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(cx, 0.095, 0);
    bar.castShadow = true;
    grp.add(bar);
  });

  // Four angled wooden legs
  [
    [-0.18, -0.1, -0.16],
    [-0.18, 0.1, -0.16],
    [0.18, -0.1, 0.16],
    [0.18, 0.1, 0.16],
  ].forEach(([lx, lz, rot]) => {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.34, 0.04, 2, 0.012), mats.beech);
    leg.position.set(lx, 0.24, lz);
    leg.rotation.z = rot;
    leg.castShadow = true;
    grp.add(leg);
  });

  // Rounded oak body + Soft Coral saddle blanket
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.19, 0.2, 4, 0.065), mats.beech);
  body.position.set(0, 0.39, 0);
  body.castShadow = body.receiveShadow = true;
  grp.add(body);

  const saddle = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.045, 0.22, 3, 0.018), mats.coral);
  saddle.position.set(-0.04, 0.495, 0);
  saddle.castShadow = true;
  grp.add(saddle);

  // Sculpted neck & friendly head
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.28, 0.14, 3, 0.04), mats.beech);
  neck.position.set(0.24, 0.56, 0);
  neck.rotation.z = -0.34;
  neck.castShadow = true;
  grp.add(neck);

  const head = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.13, 0.14, 3, 0.045), mats.beech);
  head.position.set(0.32, 0.67, 0);
  head.rotation.z = -0.2;
  head.castShadow = true;
  grp.add(head);

  // Cute ears
  [-0.045, 0.045].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.075, 10), mats.beech);
    ear.position.set(0.26, 0.755, ez);
    ear.rotation.z = 0.2;
    grp.add(ear);
  });

  // Wooden grip handles
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 12), mats.mustard);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.22, 0.64, 0);
  handle.castShadow = true;
  grp.add(handle);

  // Warm Yellow soft mane accent strip
  const mane = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.24, 0.05, 2, 0.02), mats.mustard);
  mane.position.set(0.17, 0.58, 0);
  mane.rotation.z = -0.34;
  grp.add(mane);

  // Tail tuft
  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.16, 0.06, 2, 0.024), mats.mustard);
  tail.position.set(-0.31, 0.34, 0);
  tail.rotation.z = 0.35;
  grp.add(tail);

  return grp;
}

/** Soft quilted ribbed fabric play tunnel resting naturally on play mat */
export function createSoftPlayTunnel(tex: ShowroomTextureLibrary): THREE.Group {
  const grp = new THREE.Group();
  const radius = 0.34;
  const length = 1.28;

  const fabricColors = [0x8fc9e0, 0xf5f1e8, 0xe9bf61];
  const segLen = length / 3;

  // 3 soft fabric tunnel segments alternating Sky Blue, Warm Ivory & Warm Yellow
  for (let i = 0; i < 3; i++) {
    const segMat = new THREE.MeshStandardMaterial({
      color: fabricColors[i],
      map: tex.fabricRug.map,
      normalMap: tex.fabricRug.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, segLen, 28, 1, true),
      segMat
    );
    seg.rotation.z = Math.PI / 2;
    seg.position.set(-length / 2 + segLen * (i + 0.5), radius, 0);
    seg.castShadow = seg.receiveShadow = true;
    grp.add(seg);
  }

  // Soft Coral padded stitched rings at seams & openings
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe98d79, roughness: 0.78 });
  [-length / 2, -length / 6, length / 6, length / 2].forEach((rx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.022, 10, 32), ringMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(rx, radius, 0);
    ring.castShadow = true;
    grp.add(ring);
  });

  return grp;
}
