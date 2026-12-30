import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { PlayzoneProduct } from './playzoneZones';
import { createShowroomTextures } from './showroom/textures';
import { createToyMaterials } from './showroom/toyModels';
import {
  buildShowroomScene,
  getZoneCenter,
  ROOM_HALF,
  type DisplayFrameHandle,
} from './showroom/architecture';

interface Store3DCanvasProps {
  items: PlayzoneProduct[];
  focusedZone: number; // -1 = full showroom overview, 0..3 = specific zone table
  selectedIndex: number; // -1 = none
  onSelectItem: (item: PlayzoneProduct) => void;
  onDeselect: () => void;
  onHoverItemChange?: (item: PlayzoneProduct | null) => void;
}

const PI = Math.PI;

/** Keep camera comfortably inside showroom walls & below ceiling */
function clampInsideRoom(pos: THREE.Vector3) {
  const margin = 0.72;
  pos.x = Math.max(-ROOM_HALF + margin, Math.min(ROOM_HALF - margin, pos.x));
  pos.z = Math.max(-ROOM_HALF + margin, Math.min(ROOM_HALF - margin, pos.z));
  pos.y = Math.max(0.85, Math.min(3.85, pos.y));
}

export const Store3DCanvas: React.FC<Store3DCanvasProps> = ({
  items,
  focusedZone,
  selectedIndex,
  onSelectItem,
  onDeselect,
  onHoverItemChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [noWebGL, setNoWebGL] = useState(false);

  const callbacksRef = useRef({ onSelectItem, onDeselect, onHoverItemChange });
  useEffect(() => {
    callbacksRef.current = { onSelectItem, onDeselect, onHoverItemChange };
  }, [onSelectItem, onDeselect, onHoverItemChange]);

  const cameraTargetRef = useRef({
    focusedZone: -1,
    selectedIndex: -1,
    taz: 0.42,
    tel: 0.36,
    trad: 9.2,
    tt: new THREE.Vector3(0, 1.05, -0.2),
    idle: 0,
  });

  // Smooth human-eye camera glide when switching zones
  useEffect(() => {
    const st = cameraTargetRef.current;
    st.selectedIndex = selectedIndex;

    if (st.focusedZone !== focusedZone) {
      st.focusedZone = focusedZone;
      st.idle = 0;

      if (focusedZone < 0) {
        st.tt.set(0, 1.05, -0.2);
        st.tel = 0.36;
        st.trad = 9.2;
      } else {
        const c = getZoneCenter(focusedZone);
        // Aim from inside the showroom looking cleanly at the table's front frames & toys
        const inwardAngle = Math.atan2(-c.x, -c.z);
        st.tt.set(c.x, 1.0, c.z);
        st.taz = inwardAngle + 2 * PI * Math.round((st.taz - inwardAngle) / (2 * PI));
        st.tel = 0.27;
        st.trad = 3.2;
      }
    }
  }, [focusedZone, selectedIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      container.removeChild(canvas);
      queueMicrotask(() => setNoWebGL(true));
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Balanced color management & exposure (prevents washed-out whites while staying bright!)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Initialize RectAreaLights for soft realistic indoor showroom diffusers
    RectAreaLightUniformsLib.init();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf0ebe1);
    scene.fog = new THREE.FogExp2(0xf2ede4, 0.011);

    // Human-eye architectural focal length (~38mm equivalent)
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);

    // Controlled HDRI-style indoor reflections (rich contrast, no flat ambient washout)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;

    // Gentle indoor bounce from oak floor + Warm Ivory ceiling
    const hemiLight = new THREE.HemisphereLight(0xfcf7ee, 0xc8a982, 0.34);
    scene.add(hemiLight);

    // Natural daylight key from tall back-left showroom windows (sculpted shadows!)
    const sunKey = new THREE.DirectionalLight(0xfff1dc, 1.9);
    sunKey.position.set(-8.2, 7.8, -7.4);
    sunKey.castShadow = true;
    sunKey.shadow.mapSize.set(2048, 2048);
    sunKey.shadow.camera.left = -12;
    sunKey.shadow.camera.right = 12;
    sunKey.shadow.camera.top = 12;
    sunKey.shadow.camera.bottom = -12;
    sunKey.shadow.camera.near = 1;
    sunKey.shadow.camera.far = 30;
    sunKey.shadow.bias = -0.0004;
    sunKey.shadow.normalBias = 0.025;
    sunKey.shadow.radius = 2.4;
    scene.add(sunKey);

    // Restrained cool-neutral fill from opposite side to keep shadow depth readable
    const fillLight = new THREE.DirectionalLight(0xe4eff9, 0.28);
    fillLight.position.set(8.6, 4.6, 7.2);
    scene.add(fillLight);

    // Soft overhead rectangular LED ceiling area lights (subtle specular sheen)
    [
      [-3.8, -3.8],
      [3.8, -3.8],
      [-3.8, 3.8],
      [3.8, 3.8],
    ].forEach(([lx, lz]) => {
      const panelLight = new THREE.RectAreaLight(0xfff2dc, 1.15, 2.1, 0.48);
      panelLight.position.set(lx, 4.35, lz);
      panelLight.lookAt(lx, 0, lz);
      scene.add(panelLight);
    });

    // Aimed warm boutique track spotlights highlighting each product display table
    [0, 1, 2, 3].forEach((zi) => {
      const zc = getZoneCenter(zi);
      const spot = new THREE.SpotLight(0xfff1d6, 9.0, 10, Math.PI / 5, 0.55, 1.6);
      spot.position.set(zc.x * 0.72, 4.15, zc.z * 0.72);
      spot.target.position.set(zc.x, 0.9, zc.z);
      scene.add(spot);
      scene.add(spot.target);
    });

    // Window daylight bounce RectAreaLights along back wall windows
    [-5.6, 5.6].forEach((wx) => {
      const winLight = new THREE.RectAreaLight(0xd8ecff, 0.85, 3.8, 2.9);
      winLight.position.set(wx, 2.25, -9.2);
      winLight.lookAt(wx, 1.1, 0);
      scene.add(winLight);
    });

    // Build Procedural PBR Textures (Stage 2) + Shared Toy Materials + Indoor Showroom (Stage 1 & 4)
    const isDisposedRef = { current: false };
    const texLib = createShowroomTextures(renderer);
    const matPalette = createToyMaterials(texLib);
    const showroom = buildShowroomScene(scene, items, texLib, matPalette, isDisposedRef);

    const hitMeshes = showroom.frames.map((f) => f.hitMesh);
    const frameByHit = new Map<THREE.Mesh, DisplayFrameHandle>();
    showroom.frames.forEach((f) => frameByHit.set(f.hitMesh, f));

    // Orbit state & smooth damping
    let az = 0.42;
    let el = 0.34;
    let rad = 9.0;
    const ct = new THREE.Vector3(0, 1.15, -0.35);

    const resize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Slightly wider FOV on portrait mobile for comfortable framing without distortion
      camera.fov = camera.aspect < 0.85 ? 58 : camera.aspect < 1.1 ? 50 : 42;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    // Raycasting & natural showroom orbit controls
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const activePointers: Record<number, [number, number]> = {};
    let dragDist = 0;
    let pinchDist = 0;
    let hoveredFrame: DisplayFrameHandle | null = null;

    const pickFrame = (e: PointerEvent | MouseEvent): DisplayFrameHandle | null => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      const hit = raycaster.intersectObjects(hitMeshes, false)[0];
      return hit ? frameByHit.get(hit.object as THREE.Mesh) || null : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers[e.pointerId] = [e.clientX, e.clientY];
      dragDist = 0;
      cameraTargetRef.current.idle = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      const st = cameraTargetRef.current;
      const prev = activePointers[e.pointerId];
      if (prev) {
        const ids = Object.keys(activePointers).map(Number);
        if (ids.length > 1) {
          const otherId = ids[0] === e.pointerId ? ids[1] : ids[0];
          const other = activePointers[otherId];
          if (other) {
            const d = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
            const maxR = st.focusedZone < 0 ? 9.4 : 6.2;
            if (pinchDist) st.trad = Math.max(2.1, Math.min(maxR, (st.trad * pinchDist) / d));
            pinchDist = d;
            dragDist += 9;
          }
        } else {
          st.taz -= (e.clientX - prev[0]) * 0.0055;
          st.tel = Math.max(0.08, Math.min(0.82, st.tel + (e.clientY - prev[1]) * 0.0035));
          dragDist += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]);
        }
        activePointers[e.pointerId] = [e.clientX, e.clientY];
        st.idle = 0;
      } else if (e.pointerType === 'mouse') {
        const nextHover = pickFrame(e);
        if (nextHover !== hoveredFrame) {
          hoveredFrame = nextHover;
          canvas.style.cursor = nextHover ? 'pointer' : 'grab';
          callbacksRef.current.onHoverItemChange?.(nextHover ? nextHover.item : null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      delete activePointers[e.pointerId];
      pinchDist = 0;
    };

    const onClick = (e: MouseEvent) => {
      if (dragDist > 6) return;
      const hit = pickFrame(e);
      if (hit) {
        callbacksRef.current.onSelectItem(hit.item);
      } else {
        callbacksRef.current.onDeselect();
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = cameraTargetRef.current;
      const maxR = st.focusedZone < 0 ? 9.4 : 6.2;
      st.trad = Math.max(2.1, Math.min(maxR, st.trad * (1 + e.deltaY * 0.0009)));
      st.idle = 0;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const st = cameraTargetRef.current;
      if (e.key === 'ArrowLeft') {
        st.taz += 0.16;
        st.idle = 0;
      } else if (e.key === 'ArrowRight') {
        st.taz -= 0.16;
        st.idle = 0;
      } else if (e.key === 'Escape') {
        callbacksRef.current.onDeselect();
      }
    };

    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    // Main render loop
    let rafId = 0;
    let lastTime = performance.now();
    const desiredCamPos = new THREE.Vector3();

    const animate = (now: number) => {
      if (isDisposedRef.current) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const st = cameraTargetRef.current;
      st.idle += dt;

      // Very gentle slow architectural turntable sweep when idle on full showroom view
      if (st.focusedZone < 0 && st.selectedIndex < 0 && st.idle > 5 && !reducedMotion) {
        st.taz += dt * 0.045;
      }

      const k = Math.min(1, dt * (reducedMotion ? 14 : 4.2));
      az += (st.taz - az) * k;
      el += (st.tel - el) * k;
      rad += (st.trad - rad) * k;
      ct.lerp(st.tt, k);

      desiredCamPos.set(
        ct.x + rad * Math.cos(el) * Math.sin(az),
        ct.y + rad * Math.sin(el),
        ct.z + rad * Math.cos(el) * Math.cos(az)
      );
      clampInsideRoom(desiredCamPos);
      camera.position.copy(desiredCamPos);
      camera.lookAt(ct);

      // Subtle tactile brass glow & lift on hovered/selected mounted frame (no cartoon ballooning)
      for (let i = 0; i < showroom.frames.length; i++) {
        const f = showroom.frames[i];
        const isHot = f === hoveredFrame || f.item.index === st.selectedIndex;
        const targetY = f.baseY + (isHot ? 0.014 : 0);
        f.frameGroup.position.y += (targetY - f.frameGroup.position.y) * 0.18;
        const targetEmissive = isHot ? 0.32 : 0.0;
        f.brassTrim.emissive.setHex(0xd4a455);
        f.brassTrim.emissiveIntensity += (targetEmissive - f.brassTrim.emissiveIntensity) * 0.18;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      isDisposedRef.current = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('wheel', onWheel);

      // Clean GPU memory disposal
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const m = mesh.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m?.dispose();
        }
      });
      showroom.dispose();
      matPalette.dispose();
      texLib.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
    };
  }, [items]);

  if (noWebGL) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#f2ece2] p-6 text-center text-[#241f3d] font-bold text-lg">
        আপনার ডিভাইসে 3D চালু করা যায়নি।
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full relative" />;
};
