import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  ACT_Y,
  applyProfilePatch,
  computeScrollProgress,
  dampValue,
  DEFAULT_PORTFOLIO_DATA,
  evaluateWorldCameraPose,
  getActiveActFromProgress,
  isPortraitViewport,
  isTapGesture,
  type CustomProfilePatch,
  type PortfolioData,
} from './portfolio';
import { ContactDrawer, CustomizeModal, TopBar } from './ui';
import { createStudioEnvironment, loadPhotoAssets, type PhotoAssetPack } from './scene/textures';
import { buildDiegeticWorld, type InteractiveAction } from './scene/world';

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
    renderer.toneMappingExposure = 0.88;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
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

    // Fallback softbox IBL renders frame 0 instantly; replaced by true Radiance .hdr maps once loaded
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const studioEnv = createStudioEnvironment();
    const envTarget = pmremGenerator.fromScene(studioEnv.scene, 0.02);
    studioEnv.dispose();
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.64;
    pmremGenerator.dispose();
    let photoPack: PhotoAssetPack | null = null;
    let activeEnvKind: 'fallback' | 'studio' | 'warm' = 'fallback';

    const initialMobile = isPortrait || window.innerWidth < 900;
    const camera = new THREE.PerspectiveCamera(
      isPortrait ? 48 : initialMobile ? 50 : 40,
      window.innerWidth / window.innerHeight,
      0.1,
      115,
    );

    // Balanced Architectural Studio 3-Point Lighting (moody dark-lab drama)
    const hemiLight = new THREE.HemisphereLight(0xdce6f2, 0x161b24, 0.14);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 0.92);
    keyLight.position.set(6.5, 9.5, 8.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.radius = 2.5;
    keyLight.shadow.blurSamples = 12;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -5.8;
    keyLight.shadow.camera.right = 5.8;
    keyLight.shadow.camera.top = 5.8;
    keyLight.shadow.camera.bottom = -5.8;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.018;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xdbe7f5, 0.34);
    rimLight.position.set(-7.5, 5, -6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xdce8f8, 0.12);
    fillLight.position.set(-6.5, 3.2, 8.0);
    scene.add(fillLight);

    const practicalLight = new THREE.PointLight(0xf1f5f9, 0.15, 24, 1.15);
    practicalLight.position.set(0, 3.4, 5.2);
    scene.add(practicalLight);

    // Two ceiling fixtures that travel with the camera from room to room.
    const actLamp: Array<[number, number]> = [[0xdbe8ff, 5], [0xe4ecf4, 5], [0xd8e6f8, 4.5], [0xffbc68, 22], [0xffcf96, 26], [0xffcf96, 20]];
    const actYs = [ACT_Y.atelier, ACT_Y.drone, ACT_Y.dna, ACT_Y.empires, ACT_Y.craft, ACT_Y.contact];
    const lampSpots = [-1, 1].map(() => {
      const l = new THREE.SpotLight(0xffffff, 0, 0, 0.95, 1, 2);
      scene.add(l, l.target);
      return l;
    });
    const lampColor = new THREE.Color();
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
            mesh.castShadow = !mesh.userData.noCast;
            mesh.receiveShadow = true;
          }
        }
      });
    }
    scene.add(world.root);

    // Only the storeys near the camera are drawn and shadowed. Boxes are measured with every
    // mechanism fully deployed so nothing pops out of view during a reveal.
    world.applyScrollReveals({ atelier: 1, drone: 1, dna: 1, empires: 1, craft: 1, contact: 1 });
    world.root.updateMatrixWorld(true);
    const storeys = world.root.children.map((c) => ({ c, box: new THREE.Box3().setFromObject(c) }));
    world.applyScrollReveals({ atelier: 0, drone: 0, dna: 0, empires: 0, craft: 0, contact: 0 });
    const cullStoreys = (camY: number) => {
      for (const { c, box } of storeys) c.visible = box.max.y > camY - 4.8 && box.min.y < camY + 4.8;
    };

    // Subtle Optical Bloom Pass + Hardware MSAA RenderTarget (sharp edges + crisp un-bloomed text)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let gtaoPass: GTAOPass | null = null;
    let msaaTarget: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl && !prefersReducedMotion) {
      try {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const samples = renderer.capabilities.maxSamples
          ? Math.min(2, renderer.capabilities.maxSamples)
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
          isPortrait ? 0.12 : 0.14,
          0.4,
          1.0,
        );
        const outputPass = new OutputPass();
        const filmPass = new ShaderPass({
          uniforms: {
            tDiffuse: { value: null },
            uVignette: { value: 0.18 },
            uGrain: { value: 0.011 },
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            uniform sampler2D tDiffuse;
            uniform float uVignette;
            uniform float uGrain;
            varying vec2 vUv;
            float hash12(vec2 p) {
              vec3 p3 = fract(vec3(p.xyx) * 0.1031);
              p3 += dot(p3, p3.yzx + 33.33);
              return fract((p3.x + p3.y) * p3.z);
            }
            void main() {
              vec4 c = texture2D(tDiffuse, vUv);
              vec2 d = vUv - 0.5;
              float vig = 1.0 - smoothstep(0.32, 0.92, dot(d, d) * 2.1) * uVignette;
              c.rgb *= vig;
              float g = (hash12(gl_FragCoord.xy) - 0.5) * uGrain;
              c.rgb = clamp(c.rgb + g, 0.0, 1.0);
              gl_FragColor = c;
            }
          `,
        });
        composer.addPass(renderPass);
        // Half-res screen-space ambient occlusion: ~6x faster while staying smooth & grounded
        if (!initialMobile) {
          try {
            const gtao = new GTAOPass(
              scene,
              camera,
              Math.max(1, Math.floor(window.innerWidth * 0.5)),
              Math.max(1, Math.floor(window.innerHeight * 0.5)),
            );
            gtao.updateGtaoMaterial({
              radius: 0.38,
              distanceExponent: 1.4,
              thickness: 1.25,
              scale: 1.1,
              samples: 8,
              distanceFallOff: 1,
              screenSpaceRadius: false,
            });
            gtao.updatePdMaterial({
              lumaPhi: 10,
              depthPhi: 2,
              normalPhi: 3,
              radius: 4,
              rings: 2,
              samples: 6,
            });
            gtao.blendIntensity = 0.88;
            gtaoPass = gtao;
            composer.addPass(gtao);
          } catch {
            /* AO is optional */
          }
        }
        composer.addPass(bloomPass);
        composer.addPass(outputPass);
        composer.addPass(filmPass);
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
    let lastTime = performance.now();
    let elapsed = 1.6;
    let lastHoverActionKey = '';
    let lastRaycastTime = 0;
    const animScale = prefersReducedMotion ? 0.45 : 1.0;

    // Load true Radiance (.hdr) equirectangular reflections + Nano Banana photographic PBR textures
    const photoLoader = loadPhotoAssets(renderer, (pack) => {
      if (disposed) {
        pack.dispose();
        return;
      }
      photoPack = pack;
      world.applyPhotoAssets(pack);
      activeEnvKind = 'fallback';
      applyScenePose(0);
    });

    // Re-render retina Canvas2D textures cleanly once Google Fonts finish loading
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        world.rebuildTextures(data);
      });
    }

    function renderFrame() {
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    }

    function applyScenePose(dt: number): void {
      const useMobileFraming = isPortrait || window.innerWidth < 900;
      const adt = dt * animScale;

      smoothedProgress = dampValue(smoothedProgress, targetProgress, 7.6, dt);
      smoothPointerX = dampValue(smoothPointerX, pointerX, 5.2, dt);
      smoothPointerY = dampValue(smoothPointerY, pointerY, 5.2, dt);

      const pose = evaluateWorldCameraPose(smoothedProgress, useMobileFraming);
      const parallaxScale = pose.cameraPosition.z < 5.6 ? 0.1 : 0.34;

      const desiredPosX = pose.cameraPosition.x + smoothPointerX * parallaxScale;
      const desiredPosY =
        pose.cameraPosition.y + smoothPointerY * (parallaxScale * 0.52);
      const desiredPosZ = pose.cameraPosition.z;

      camPos.x = dampValue(camPos.x, desiredPosX, 7.6, dt);
      camPos.y = dampValue(camPos.y, desiredPosY, 7.6, dt);
      camPos.z = dampValue(camPos.z, desiredPosZ, 7.6, dt);
      camTarget.x = dampValue(camTarget.x, pose.cameraTarget.x, 7.6, dt);
      camTarget.y = dampValue(camTarget.y, pose.cameraTarget.y, 7.6, dt);
      camTarget.z = dampValue(camTarget.z, pose.cameraTarget.z, 7.6, dt);

      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      cullStoreys(camPos.y);
      {
        let k = 0;
        for (let i = 1; i < actYs.length; i++) if (Math.abs(actYs[i] + 2 - camPos.y) < Math.abs(actYs[k] + 2 - camPos.y)) k = i;
        if (photoPack) {
          const wantWarm = k >= 3;
          const wantKind = wantWarm ? 'warm' : 'studio';
          if (activeEnvKind !== wantKind) {
            const nextEnv = wantWarm
              ? photoPack.envWarmTemple ?? photoPack.envStudioLab
              : photoPack.envStudioLab ?? photoPack.envWarmTemple;
            if (nextEnv) {
              scene.environment = nextEnv;
              scene.environmentIntensity = wantWarm ? 0.86 : 0.46;
              activeEnvKind = wantKind;
            }
          }
        }
        const lx = useMobileFraming ? 1.9 : 4.15;
        lampSpots.forEach((l, i) => {
          const sx = i === 0 ? -lx : lx;
          l.position.set(sx, actYs[k] + 4.5, -1.6);
          l.target.position.set(sx * 0.85, actYs[k] + 0.4, -2.1);
          l.target.updateMatrixWorld();
          lampColor.setHex(actLamp[k][0]);
          l.color.lerp(lampColor, 0.12);
          l.intensity += (actLamp[k][1] - l.intensity) * 0.12;
        });
      }

      world.applyScrollReveals(pose.actReveals);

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

      // Always animate all mechanical & kinetic assemblies smoothly (never frozen by GPU probe)
      world.turbineRotor.rotation.z -= adt * 4.2;
      world.aiCorePrism.rotation.y = elapsed * 14;
      world.aiGyroOuter.rotation.y = 0.6 + elapsed * 0.5;
      world.aiGyroInner.rotation.x = 0.35 + Math.sin(elapsed * 0.8) * 0.45;
      world.lidarTurret.rotation.y = elapsed * 1.45;

      world.droneGroup.position.y = 0.92 + Math.sin(elapsed * 2.2) * 0.012;
      world.dronePropellers.forEach((prop, idx) => {
        prop.rotation.y += adt * 14.0 * (idx % 2 === 0 ? 1 : -1);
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

      world.gears.forEach((g) => {
        g.mesh.rotation.z = g.phase + elapsed * g.speedRatio;
      });
      world.neuralCrystal.rotation.y = elapsed * 0.65;
      world.neuralCrystal.position.y = 0.95 + Math.sin(elapsed * 1.5) * 0.05;
      world.neuralCrystalRing.rotation.z = elapsed * 0.85;

      world.contactBeaconRing.rotation.z = elapsed * 0.68;
      world.contactDishTurret.rotation.y = Math.sin(elapsed * 0.75) * 0.48;
      world.transitionTorqueShaft.rotation.y = elapsed * 1.1;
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

    function loop() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt * animScale;
      applyScenePose(dt);
      renderFrame();
      frameId = requestAnimationFrame(loop);
    }

    const onScroll = () => {
      targetProgress = readProgress();
      reportProgress(targetProgress);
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
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      if (composer) {
        composer.setPixelRatio(dpr);
        composer.setSize(window.innerWidth, window.innerHeight);
        bloomPass?.resolution.set(window.innerWidth, window.innerHeight);
        gtaoPass?.setSize(
          Math.max(1, Math.floor(window.innerWidth * 0.5)),
          Math.max(1, Math.floor(window.innerHeight * 0.5)),
        );
      }
      targetProgress = readProgress();
      reportProgress(targetProgress, true);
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
    frameId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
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
      photoLoader.cancel();
      photoPack?.dispose();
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

const STORAGE_KEY = 'diegetic3d_ani_polymath_v5';

function loadInitialPortfolio(): PortfolioData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PORTFOLIO_DATA;
    const parsed = JSON.parse(raw) as PortfolioData;
    if (
      parsed &&
      parsed.profile &&
      parsed.degree &&
      Array.isArray(parsed.projects)
    ) {
      return parsed;
    }
    return DEFAULT_PORTFOLIO_DATA;
  } catch {
    return DEFAULT_PORTFOLIO_DATA;
  }
}

export default function App() {
  const [portfolioData, setPortfolioData] =
    useState<PortfolioData>(loadInitialPortfolio);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [contactOpen, setContactOpen] = useState<boolean>(false);
  const [customizeOpen, setCustomizeOpen] = useState<boolean>(false);

  const activeAct = getActiveActFromProgress(scrollProgress);

  const handleScrollTop = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'instant' : 'smooth',
    });
  }, []);

  const handleSaveProfile = useCallback((patch: CustomProfilePatch) => {
    setPortfolioData((prev) => {
      const next = applyProfilePatch(prev, patch);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  const handleResetProfile = useCallback(() => {
    setPortfolioData(DEFAULT_PORTFOLIO_DATA);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage issues
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (customizeOpen) setCustomizeOpen(false);
        else if (contactOpen) setContactOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customizeOpen, contactOpen]);

  return (
    <div
      className="relative bg-[#07090e] text-[#eef2f7]"
      data-act={activeAct}
      data-scroll-pct={Math.round(scrollProgress * 100)}
    >
      {/* Full-Viewport Pure-Scroll Diegetic 3D World (zero bottom buttons, zero floating text cards) */}
      <WorldCanvas3D
        data={portfolioData}
        onProgressChange={setScrollProgress}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* Minimal Architectural Header */}
      <TopBar
        brandName={portfolioData.profile.fullName}
        activeAct={activeAct}
        scrollProgress={scrollProgress}
        onScrollTop={handleScrollTop}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* Generous Continuous Vertical Scroll Rail (1050svh) driving Close-Up -> Zoom-Out Reveals */}
      <main
        className="relative z-10 pointer-events-none"
        aria-label="3D Scroll Portfolio"
      >
        <section id="atelier" aria-label="Engineering Monolith" className="h-[190svh]">
          <h1 className="sr-only">
            {portfolioData.profile.fullName} — {portfolioData.profile.roleHeadline}
          </h1>
        </section>
        <section
          id="drone"
          aria-label="Autonomous EMI Power-Harvesting Drone"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            INNO-V8 Funded Autonomous EMI Power-Harvesting Drone Substation
          </h2>
        </section>
        <section
          id="dna"
          aria-label="Human DNA and Machine Learning Venture"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            HelixTrace — Independent Human DNA &amp; Machine Learning Startup
          </h2>
        </section>
        <section
          id="empires"
          aria-label="Indian Empires, Royal Lineage and Classical Sanskrit"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            Indian Imperial History, Royal Lineages &amp; Classical Sanskrit Chronicles
          </h2>
        </section>
        <section
          id="craft"
          aria-label="Dual-Degree Academics and Mechanical AI Craft"
          className="h-[190svh]"
        >
          <h2 className="sr-only">
            IIT Madras 8.2 CGPA, UCEK 7.2 CGPA &amp; Mechanical Engineering Craft
          </h2>
        </section>
        <section
          id="contact"
          aria-label="Contact Prism and Resume"
          className="h-[110svh]"
        >
          <h2 className="sr-only">Direct Contact Prism &amp; Resume PDF</h2>
        </section>
      </main>

      {/* On-Demand Contact & Resume PDF Drawer */}
      {contactOpen && (
        <ContactDrawer
          data={portfolioData}
          onOpenCustomize={() => setCustomizeOpen(true)}
          onClose={() => setContactOpen(false)}
        />
      )}

      {/* Personalize 3D Portfolio Data Modal */}
      {customizeOpen && (
        <CustomizeModal
          data={portfolioData}
          lightingPreset="studio"
          onSave={handleSaveProfile}
          onReset={handleResetProfile}
          onClose={() => setCustomizeOpen(false)}
        />
      )}
    </div>
  );
}
