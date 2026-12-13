import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { dampValue } from '../portfolio/portfolioLogic';
import {
  computeScrollProgress,
  evaluateWorldCameraPose,
  getActiveActFromProgress,
  isPortraitViewport,
  isTapGesture,
} from '../portfolio/worldChoreography';
import type { PortfolioData } from '../portfolio/types';
import { createStudioEnvironment } from './pbrMaterials';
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
 * Subtle peripheral atmospheric motes orbiting outside x ∈ [-3.0, 3.0] near z = 0
 * so zero particles ever cross foreground 3D typography.
 */
function createAtmosphericMotes(): {
  points: THREE.Points;
  dispose: () => void;
} {
  const count = 150;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
    const s3 = Math.sin(i * 39.425 + 4.1) * 19582.1234;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);

    const side = i % 2 === 0 ? 1 : -1;
    const x = side * (3.3 + r1 * 3.8);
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
    size: 0.048,
    transparent: true,
    opacity: 0.28,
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
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? isPortraitViewport(window.innerWidth, window.innerHeight)
      : false,
  );

  const callbacksRef = useRef({
    onProgressChange,
    onOpenContact,
  });
  callbacksRef.current = {
    onProgressChange,
    onOpenContact,
  };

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
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2.5),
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
    scene.background = new THREE.Color(0x060910);
    scene.fog = new THREE.FogExp2(0x060910, 0.019);

    // Dark-studio softbox IBL gives metals, glass, carbon weave, and sandstone sculptural highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const studioEnv = createStudioEnvironment();
    const envTarget = pmremGenerator.fromScene(studioEnv.scene, 0.035);
    studioEnv.dispose();
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.82;
    pmremGenerator.dispose();

    const initialMobile = isPortrait || window.innerWidth < 900;
    const camera = new THREE.PerspectiveCamera(
      isPortrait ? 48 : initialMobile ? 50 : 40,
      window.innerWidth / window.innerHeight,
      0.1,
      115,
    );

    // Balanced Architectural Studio 3-Point Lighting (no harsh saturated front hotspots)
    const hemiLight = new THREE.HemisphereLight(0xdce6f2, 0x222c3c, 0.74);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.72);
    keyLight.position.set(6.5, 9.5, 8.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xdbe7f5, 0.92);
    rimLight.position.set(-7.5, 5, -6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xdbe7f5, 0.88);
    fillLight.position.set(-6.5, 3.2, 8.0);
    scene.add(fillLight);

    const practicalLight = new THREE.PointLight(0xf1f5f9, 0.6, 22, 1.15);
    practicalLight.position.set(0, 3.4, 5.2);
    scene.add(practicalLight);

    const world = buildDiegeticWorld(renderer, data, isPortrait);
    if (!isSoftwareGl) {
      world.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const skipShadow = mats.some(
            (m) =>
              m instanceof THREE.MeshBasicMaterial ||
              m instanceof THREE.ShaderMaterial ||
              m.transparent,
          );
          if (!skipShadow) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        }
      });
    }
    scene.add(world.root);

    const motes = createAtmosphericMotes();
    scene.add(motes.points);

    // Subtle Optical Bloom Pass + Hardware MSAA RenderTarget (sharp edges + crisp un-bloomed text)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let msaaTarget: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl && !prefersReducedMotion) {
      try {
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const samples = renderer.capabilities.maxSamples
          ? Math.min(4, renderer.capabilities.maxSamples)
          : 0;
        msaaTarget = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(window.innerWidth * dpr)),
          Math.max(1, Math.floor(window.innerHeight * dpr)),
          {
            type: THREE.HalfFloatType,
            samples,
          },
        );
        composer = new EffectComposer(renderer, msaaTarget);
        composer.setPixelRatio(dpr);
        composer.setSize(window.innerWidth, window.innerHeight);
        const renderPass = new RenderPass(scene, camera);
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(window.innerWidth, window.innerHeight),
          isPortrait ? 0.1 : 0.12,
          0.35,
          0.98,
        );
        const outputPass = new OutputPass();
        composer.addPass(renderPass);
        composer.addPass(bloomPass);
        composer.addPass(outputPass);
      } catch {
        msaaTarget?.dispose();
        msaaTarget = null;
        composer = null;
        bloomPass = null;
      }
    }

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
    let elapsed = 1.6;
    let lastHoverActionKey = '';
    let lastRaycastTime = 0;

    // Re-render retina Canvas2D textures cleanly once Google Fonts finish loading
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        world.rebuildTextures(data);
        if (isSoftwareGl || prefersReducedMotion) {
          requestRender();
        }
      });
    }

    function renderFrame() {
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    }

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
      const useMobileFraming = isPortrait || window.innerWidth < 900;
      const instant = isSoftwareGl || prefersReducedMotion;
      let stillMoving = false;

      if (instant) {
        smoothedProgress = targetProgress;
        smoothPointerX = 0;
        smoothPointerY = 0;
      } else {
        smoothedProgress = dampValue(smoothedProgress, targetProgress, 7.6, dt);
        smoothPointerX = dampValue(smoothPointerX, pointerX, 5.2, dt);
        smoothPointerY = dampValue(smoothPointerY, pointerY, 5.2, dt);
        if (Math.abs(smoothedProgress - targetProgress) > 0.0005) {
          stillMoving = true;
        }
      }

      const pose = evaluateWorldCameraPose(smoothedProgress, useMobileFraming);
      const parallaxScale = pose.cameraPosition.z < 5.6 ? 0.1 : 0.34;

      const desiredPosX = pose.cameraPosition.x + smoothPointerX * parallaxScale;
      const desiredPosY =
        pose.cameraPosition.y + smoothPointerY * (parallaxScale * 0.52);
      const desiredPosZ = pose.cameraPosition.z;

      if (instant) {
        camPos.set(desiredPosX, desiredPosY, desiredPosZ);
        camTarget.set(pose.cameraTarget.x, pose.cameraTarget.y, pose.cameraTarget.z);
      } else {
        camPos.x = dampValue(camPos.x, desiredPosX, 7.6, dt);
        camPos.y = dampValue(camPos.y, desiredPosY, 7.6, dt);
        camPos.z = dampValue(camPos.z, desiredPosZ, 7.6, dt);
        camTarget.x = dampValue(camTarget.x, pose.cameraTarget.x, 7.6, dt);
        camTarget.y = dampValue(camTarget.y, pose.cameraTarget.y, 7.6, dt);
        camTarget.z = dampValue(camTarget.z, pose.cameraTarget.z, 7.6, dt);
      }

      camera.position.copy(camPos);
      camera.lookAt(camTarget);

      world.applyScrollReveals(pose.actReveals);

      // Track lighting + directional shadow target + restrained neutral-blended gallery accents
      keyLight.position.set(6.5, camTarget.y + 9.2, 8.5);
      keyLight.target.position.set(0, camTarget.y, 0);
      keyLight.target.updateMatrixWorld();
      rimLight.position.set(-7.5, camTarget.y + 5.0, -6.0);
      rimLight.color.setHex(0xe2e8f0).lerp(new THREE.Color(pose.rimHueHex), 0.28);
      fillLight.position.set(-6.5, camTarget.y + 3.2, 8.0);
      practicalLight.position.set(camTarget.x * 0.4, camTarget.y + 3.4, 5.2);
      practicalLight.color
        .setHex(0xf1f5f9)
        .lerp(new THREE.Color(pose.accentLightHex), 0.3);

      world.backdropUniforms.uAccent.value.setHex(pose.accentLightHex);
      world.backdropUniforms.uTime.value = elapsed;

      if (!instant) {
        world.turbineRotor.rotation.z -= dt * 3.8;
        world.aiCorePrism.rotation.y = elapsed * 0.65;
        world.aiCorePrism.position.y = 1.04 + Math.sin(elapsed * 1.4) * 0.04;
        world.aiGyroOuter.rotation.z = elapsed * 0.55;
        world.aiGyroInner.rotation.x = -elapsed * 0.72;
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
        world.vialBubbles.forEach((b) => {
          const cycle = ((elapsed * b.speed + b.phase) % 1 + 1) % 1;
          b.mesh.position.y = b.baseY + cycle * 0.46;
          const fade = Math.sin(cycle * Math.PI);
          b.mesh.scale.setScalar(0.6 + fade * 0.6);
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
        renderFrame();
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
      renderFrame();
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
      pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      pointerY = -((e.clientY / window.innerHeight) * 2 - 1);

      const targetEl = e.target as HTMLElement | null;
      if (targetEl && targetEl.closest('header, button, a, [role="dialog"]')) {
        if (lastHoverActionKey !== '') {
          lastHoverActionKey = '';
          renderer.domElement.style.cursor = '';
        }
        return;
      }

      const now = performance.now();
      if (now - lastRaycastTime < 45) return;
      lastRaycastTime = now;

      _ndc.x = pointerX;
      _ndc.y = pointerY;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(world.interactiveMeshes, false);
      const action =
        hits.length > 0
          ? (hits[0].object.userData.interactiveAction as
              | InteractiveAction
              | undefined) ?? null
          : null;

      const key =
        action?.type === 'open-contact'
          ? 'open-contact'
          : action?.type === 'open-url'
            ? action.url
            : '';

      if (key !== lastHoverActionKey) {
        lastHoverActionKey = key;
        renderer.domElement.style.cursor = action ? 'pointer' : '';
      }
    };

    let downX = 0;
    let downY = 0;
    let downTime = 0;

    let lastDownX = 0;
    let lastDownY = 0;

    const getHitAction = (clientX: number, clientY: number): InteractiveAction | null => {
      camera.updateMatrixWorld();
      _ndc.x = (clientX / window.innerWidth) * 2 - 1;
      _ndc.y = -(clientY / window.innerHeight) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(world.interactiveMeshes, false);
      if (hits.length === 0) return null;
      return (
        (hits[0].object.userData.interactiveAction as InteractiveAction | undefined) ??
        null
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && targetEl.closest('header, button, a, [role="dialog"]')) {
        downTime = 0;
        return;
      }
      downX = e.clientX;
      downY = e.clientY;
      lastDownX = e.clientX;
      lastDownY = e.clientY;
      downTime = performance.now();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!downTime) return;
      const duration = performance.now() - downTime;
      downTime = 0;
      if (!isTapGesture(e.clientX - downX, e.clientY - downY, duration)) {
        return;
      }

      const action = getHitAction(e.clientX, e.clientY);
      if (action?.type === 'open-contact') {
        callbacksRef.current.onOpenContact();
      }
    };

    const onClick = (e: MouseEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && targetEl.closest('header, button, a, [role="dialog"]')) {
        return;
      }
      const dx = e.clientX - lastDownX;
      const dy = e.clientY - lastDownY;
      if (dx * dx + dy * dy > 18 * 18) return;

      const action = getHitAction(e.clientX, e.clientY);
      if (action?.type === 'open-url') {
        window.open(action.url, '_blank', 'noopener,noreferrer');
      }
    };

    const onResize = () => {
      if (disposed) return;
      const portraitNow = isPortraitViewport(window.innerWidth, window.innerHeight);
      if (portraitNow !== isPortrait) {
        setIsPortrait(portraitNow);
        return;
      }
      const mobileNow = portraitNow || window.innerWidth < 900;
      camera.fov = portraitNow ? 48 : mobileNow ? 50 : 40;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2.5);
      renderer.setPixelRatio(dpr);
      if (composer) {
        composer.setPixelRatio(dpr);
        composer.setSize(window.innerWidth, window.innerHeight);
        bloomPass?.resolution.set(window.innerWidth, window.innerHeight);
      }
      targetProgress = readProgress();
      reportProgress(targetProgress, true);
      if (isSoftwareGl || prefersReducedMotion) {
        applyScenePose(0);
        renderFrame();
        requestRender();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);

    applyScenePose(0);
    renderFrame();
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
      window.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored,
      );
      msaaTarget?.dispose();
      composer?.dispose();
      motes.dispose();
      world.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [data, isPortrait]);

  if (webglError) {
    return (
      <div
        className="fixed inset-0 z-0 bg-[#07090e] flex items-center justify-center p-6 text-center text-[#98a3b3]"
        data-testid="world-3d-fallback"
      >
        <p className="text-sm">
          3D WebGL context unavailable on this device. Use the top menu to browse the full engineering dossier and CV.
        </p>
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
