import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dampValue } from '../portfolio/portfolioLogic';
import {
  computeScrollProgress,
  evaluateWorldCameraPose,
  getActiveActFromProgress,
  isTapGesture,
} from '../portfolio/worldChoreography';
import type { PortfolioData } from '../portfolio/types';
import { buildDiegeticWorld, type InteractiveAction } from './worldBuilder';

interface WorldCanvas3DProps {
  data: PortfolioData;
  onProgressChange: (progress: number) => void;
  onOpenContact: () => void;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Generates subtle atmospheric dust/spark particles distributed around the outer
 * perimeter of the vertical 6-world shaft (kept outside x ∈ [-2.8, 2.8] near z = 0
 * so zero motes ever drift across readable 3D typography!).
 */
function createAtmosphericMotes(): {
  points: THREE.Points;
  dispose: () => void;
} {
  const count = 160;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // Deterministic seeded distribution for reproducible beauty
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
    const s3 = Math.sin(i * 39.425 + 4.1) * 19582.1234;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);

    const side = i % 2 === 0 ? 1 : -1;
    const x = side * (3.2 + r1 * 3.8);
    const y = 4.5 - r2 * 56;
    const z = -4.2 + r3 * 5.6;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xdbeafe,
    size: 0.055,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  return {
    points,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function WorldCanvas3D({
  data,
  onProgressChange,
  onOpenContact,
}: WorldCanvas3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const callbacksRef = useRef({ onProgressChange, onOpenContact });
  callbacksRef.current = { onProgressChange, onOpenContact };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isSoftwareGl,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(window.innerWidth, window.innerHeight);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored,
    );

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06080d);
    scene.fog = new THREE.FogExp2(0x06080d, 0.02);

    // Lower environmentIntensity (0.48) preserves rich deep obsidian shadows while keeping gleaming metallic highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;
    pmremGenerator.dispose();

    const initialMobile = window.innerWidth < 900;
    const camera = new THREE.PerspectiveCamera(
      initialMobile ? 52 : 40,
      window.innerWidth / window.innerHeight,
      0.1,
      115,
    );

    // Sculptural 3-Point Studio + Dynamic Practical Accent Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xcbd5f5, 0x090d16, 0.56);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.65);
    keyLight.position.set(5.5, 9, 7.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.45);
    rimLight.position.set(-7.5, 5, -6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.68);
    fillLight.position.set(-5.0, 2.0, 6.2);
    scene.add(fillLight);

    // Traveling per-world practical accent PointLight illuminating foreground sculptures with world hue
    const practicalLight = new THREE.PointLight(0x38bdf8, 4.4, 14, 1.5);
    practicalLight.position.set(0, 2.8, 3.1);
    scene.add(practicalLight);

    const world = buildDiegeticWorld(renderer, data);
    scene.add(world.root);

    const motes = createAtmosphericMotes();
    scene.add(motes.points);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const readProgress = () =>
      computeScrollProgress(
        window.scrollY || document.documentElement.scrollTop || 0,
        document.documentElement.scrollHeight,
        window.innerHeight,
      );

    let targetProgress = readProgress();
    let smoothedProgress = targetProgress;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPointerX = 0;
    let smoothPointerY = 0;

    const initPose = evaluateWorldCameraPose(targetProgress, initialMobile);
    const camPos = new THREE.Vector3(
      initPose.cameraPosition.x,
      initPose.cameraPosition.y,
      initPose.cameraPosition.z,
    );
    const camTarget = new THREE.Vector3(
      initPose.cameraTarget.x,
      initPose.cameraTarget.y,
      initPose.cameraTarget.z,
    );

    let lastReportedProgress = -1;
    let lastReportTime = 0;
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function applyScenePose(dt: number): boolean {
      const isMobile = window.innerWidth < 900;
      const instant = isSoftwareGl || prefersReducedMotion;
      let stillMoving = false;

      if (instant) {
        smoothedProgress = targetProgress;
        smoothPointerX = 0;
        smoothPointerY = 0;
      } else {
        smoothedProgress = dampValue(smoothedProgress, targetProgress, 7.2, dt);
        smoothPointerX = dampValue(smoothPointerX, pointerX, 5.0, dt);
        smoothPointerY = dampValue(smoothPointerY, pointerY, 5.0, dt);
        if (Math.abs(smoothedProgress - targetProgress) > 0.0005) {
          stillMoving = true;
        }
      }

      const pose = evaluateWorldCameraPose(smoothedProgress, isMobile);
      // Dampen parallax when zoomed up close so reading surfaces stay rock-steady
      const parallaxScale = pose.cameraPosition.z < 5.6 ? 0.12 : 0.38;

      const desiredPosX = pose.cameraPosition.x + smoothPointerX * parallaxScale;
      const desiredPosY =
        pose.cameraPosition.y + smoothPointerY * (parallaxScale * 0.55);
      const desiredPosZ = pose.cameraPosition.z;

      if (instant) {
        camPos.set(desiredPosX, desiredPosY, desiredPosZ);
        camTarget.set(pose.cameraTarget.x, pose.cameraTarget.y, pose.cameraTarget.z);
      } else {
        camPos.x = dampValue(camPos.x, desiredPosX, 7.2, dt);
        camPos.y = dampValue(camPos.y, desiredPosY, 7.2, dt);
        camPos.z = dampValue(camPos.z, desiredPosZ, 7.2, dt);
        camTarget.x = dampValue(camTarget.x, pose.cameraTarget.x, 7.2, dt);
        camTarget.y = dampValue(camTarget.y, pose.cameraTarget.y, 7.2, dt);
        camTarget.z = dampValue(camTarget.z, pose.cameraTarget.z, 7.2, dt);
      }

      camera.position.copy(camPos);
      camera.lookAt(camTarget);

      // Drive all 6 bespoke 3D opening/unfurling mechanisms deterministically from scroll!
      world.applyScrollReveals(pose.actReveals);

      // Track sculptural 3-point + practical accent lighting along the active world
      keyLight.position.set(5.5, camTarget.y + 8.5, 7.5);
      rimLight.position.set(-7.5, camTarget.y + 5.0, -6.0);
      rimLight.color.setHex(pose.rimHueHex);
      fillLight.position.set(-5.0, camTarget.y + 1.5, 6.2);
      practicalLight.position.set(camTarget.x * 0.5, camTarget.y + 1.55, 3.1);
      practicalLight.color.setHex(pose.accentLightHex);

      // Living sculptural kinetics on hardware GPU
      if (!instant) {
        world.turbineRotor.rotation.z -= dt * 3.8;
        world.aiCorePrism.rotation.y = elapsed * 0.65;
        world.aiCorePrism.position.y = 1.04 + Math.sin(elapsed * 1.4) * 0.045;
        world.lidarTurret.rotation.y = elapsed * 1.45;

        world.droneGroup.position.y = 0.92 + Math.sin(elapsed * 2.2) * 0.012;
        world.dronePropellers.forEach((prop, idx) => {
          prop.rotation.y += dt * 13.5 * (idx % 2 === 0 ? 1 : -1);
        });
        world.emiFieldRings.forEach((ring, idx) => {
          const s = 1 + Math.sin(elapsed * 3.1 + idx * 1.1) * 0.09;
          ring.scale.set(s, s, s);
        });

        world.dnaHelixGroup.rotation.y = elapsed * 0.46;
        world.neuralNodes.forEach((node, idx) => {
          node.rotation.y = elapsed * (0.7 + idx * 0.12);
          node.rotation.x = elapsed * 0.4;
        });

        world.royalChakraWheel.rotation.z = -elapsed * 0.36;
        world.diyaFlames.forEach((flame, idx) => {
          const pulse = 1 + Math.sin(elapsed * 7.5 + idx * 2.1) * 0.09;
          flame.scale.set(1, pulse, 1);
        });

        world.gears.forEach((g) => {
          g.mesh.rotation.z = elapsed * g.speedRatio;
        });
        world.neuralCrystal.rotation.y = elapsed * 0.65;
        world.neuralCrystal.position.y = 0.95 + Math.sin(elapsed * 1.5) * 0.05;
        world.neuralCrystalRing.rotation.z = elapsed * 0.85;

        world.contactBeaconRing.rotation.z = elapsed * 0.68;
        world.contactDishTurret.rotation.y = Math.sin(elapsed * 0.75) * 0.48;
        world.transitionTorqueShaft.rotation.y = elapsed * 1.1;

        motes.points.position.y = Math.sin(elapsed * 0.25) * 0.22;
      }

      return stillMoving;
    }

    function reportProgress(p: number, force = false) {
      const now = performance.now();
      const delta = Math.abs(p - lastReportedProgress);
      if (force || delta > 0.03 || (delta > 0.005 && now - lastReportTime > 60)) {
        lastReportedProgress = p;
        lastReportTime = now;
        container?.setAttribute('data-active-act', getActiveActFromProgress(p));
        callbacksRef.current.onProgressChange(p);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (!isSoftwareGl && !prefersReducedMotion) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        const needsMore = applyScenePose(dt);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || needsMore)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function gpuLoop() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      applyScenePose(dt);
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(gpuLoop);
    }

    const onScroll = () => {
      targetProgress = readProgress();
      reportProgress(targetProgress);
      if (isSoftwareGl || prefersReducedMotion) {
        requestRender();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isSoftwareGl || prefersReducedMotion) return;
      pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      pointerY = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    let downX = 0;
    let downY = 0;
    let downTime = 0;

    const onPointerDown = (e: PointerEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && targetEl.closest('header, button, a, [role="dialog"]')) {
        downTime = 0;
        return;
      }
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!downTime) return;
      const duration = performance.now() - downTime;
      downTime = 0;
      if (!isTapGesture(e.clientX - downX, e.clientY - downY, duration)) {
        return;
      }

      _ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
      _ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(world.interactiveMeshes, false);

      if (hits.length > 0) {
        const action = hits[0].object.userData.interactiveAction as
          | InteractiveAction
          | undefined;
        if (action?.type === 'open-contact') {
          callbacksRef.current.onOpenContact();
        }
      }
    };

    const onResize = () => {
      if (disposed) return;
      const mobileNow = window.innerWidth < 900;
      camera.fov = mobileNow ? 52 : 40;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      targetProgress = readProgress();
      reportProgress(targetProgress, true);
      if (isSoftwareGl || prefersReducedMotion) {
        applyScenePose(0);
        renderer.render(scene, camera);
        requestRender();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('resize', onResize);

    applyScenePose(0);
    renderer.render(scene, camera);
    reportProgress(targetProgress, true);

    if (isSoftwareGl || prefersReducedMotion) {
      requestRender();
    } else {
      frameId = requestAnimationFrame(gpuLoop);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored,
      );
      motes.dispose();
      world.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [data]);

  if (webglError) {
    return (
      <div
        className="fixed inset-0 z-0 bg-[#06080D] flex items-center justify-center p-6 text-center text-slate-300"
        data-testid="world-3d-fallback"
      >
        <p className="text-sm">3D WebGL context unavailable on this device.</p>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 select-none"
      data-testid="world-3d-stage"
      aria-hidden="true"
    />
  );
}
