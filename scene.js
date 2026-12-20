import * as THREE from 'three';
import { normalizeFrameDelta, normalizePixelRatio, normalizeViewportSize, shouldRenderFrame, shouldAnimateMenu, runFrameUpdate, watchReducedMotionPreference } from './renderer-runtime.js';

// One reusable renderer serves the cinematic menu and playable range.
export function createMenuScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(normalizePixelRatio(globalThis.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label', 'Operation Zero 3D viewport');
  container.appendChild(renderer.domElement);

  const menuScene = new THREE.Scene();
  menuScene.fog = new THREE.Fog(0x0d1114, 10, 60);
  const menuCamera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  menuCamera.position.set(0, 4, 18);

  const grid = new THREE.GridHelper(200, 100, 0xff7a1a, 0x2a3530);
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  menuScene.add(grid);

  const emberCount = 400;
  const positions = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 60;
    positions[i * 3 + 1] = Math.random() * 20;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
  }
  const emberGeometry = new THREE.BufferGeometry();
  emberGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const embers = new THREE.Points(emberGeometry, new THREE.PointsMaterial({ color: 0xffa050, size: 0.12, transparent: true, opacity: 0.8 }));
  menuScene.add(embers);

  let activeScene = menuScene;
  let activeCamera = menuCamera;
  let activeUpdate = null;
  let updateErrorLogged = false;
  const metricCapacity = 180;
  const frameSamples = [];
  const updateSamples = [];
  const renderSamples = [];
  let metricCursor = 0;
  let metricCount = 0;
  const metrics = { calls: 0, triangles: 0, geometries: 0, textures: 0 };
  function recordSample(target, value) {
    target[metricCursor] = Number.isFinite(value) ? value : 0;
  }
  function getPerformanceSnapshot() {
    const summarize = values => {
      const samples = values.slice(0, metricCount).sort((a, b) => a - b);
      if (!samples.length) return { average: 0, p95: 0, maximum: 0 };
      const total = samples.reduce((sum, value) => sum + value, 0);
      return {
        average: total / samples.length,
        p95: samples[Math.min(samples.length - 1, Math.ceil(samples.length * 0.95) - 1)],
        maximum: samples[samples.length - 1],
      };
    };
    return {
      sampleCount: metricCount,
      frameMs: summarize(frameSamples),
      updateMs: summarize(updateSamples),
      renderSubmissionMs: summarize(renderSamples),
      drawCalls: metrics.calls,
      triangles: metrics.triangles,
      geometries: metrics.geometries,
      textures: metrics.textures,
      gpuTimerQueries: false,
    };
  }
  function viewportSize() {
    return normalizeViewportSize(container?.clientWidth, container?.clientHeight, globalThis.innerWidth, globalThis.innerHeight);
  }
  function resize() {
    if (disposed) return;
    const { width, height } = viewportSize();
    renderer.setSize(width, height, false);
    menuCamera.aspect = width / height;
    menuCamera.updateProjectionMatrix();
    if (activeCamera !== menuCamera) {
      activeCamera.aspect = width / height;
      activeCamera.updateProjectionMatrix();
    }
  }
  addEventListener('resize', resize);
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(container);
  let contextLost = false;
  const onContextLost = event => {
    if (disposed) return;
    event.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    if (disposed) return;
    contextLost = false;
    resize();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);
  let disposed = false;
  const reducedMotionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || null;
  let reducedMotion = Boolean(reducedMotionQuery?.matches);
  const stopWatchingReducedMotion = watchReducedMotionPreference(reducedMotionQuery, matches => {
    if (!disposed) reducedMotion = matches;
  });
  resize();

  const timer = new THREE.Timer();
  renderer.setAnimationLoop(time => {
    if (disposed) return;
    timer.update(time);
    if (!shouldRenderFrame({ visible: globalThis.document?.visibilityState !== 'hidden', contextLost })) return;
    const dt = normalizeFrameDelta(timer.getDelta(), 0.1);
    const frameStart = performance.now();
    let updateDuration = 0;
    if (activeUpdate) {
      const updateStart = performance.now();
      const updated = runFrameUpdate(activeUpdate, dt, error => {
        if (!updateErrorLogged) {
          updateErrorLogged = true;
          console.error('Operation Zero frame update failed:', error);
        }
      });
      if (updated) updateErrorLogged = false;
      updateDuration = performance.now() - updateStart;
    } else if (shouldAnimateMenu(reducedMotion)) {
      const elapsed = timer.getElapsed();
      const array = emberGeometry.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        array[i * 3 + 1] += 0.01;
        if (array[i * 3 + 1] > 20) array[i * 3 + 1] = 0;
      }
      emberGeometry.attributes.position.needsUpdate = true;
      menuCamera.position.x = Math.sin(elapsed * 0.1) * 6;
      menuCamera.lookAt(0, 2, 0);
      grid.position.z = (elapsed * 2) % 2;
    }
    const renderStart = performance.now();
    renderer.render(activeScene, activeCamera);
    const renderDuration = performance.now() - renderStart;
    recordSample(frameSamples, performance.now() - frameStart);
    recordSample(updateSamples, updateDuration);
    recordSample(renderSamples, renderDuration);
    metrics.calls = renderer.info.render.calls;
    metrics.triangles = renderer.info.render.triangles;
    metrics.geometries = renderer.info.memory.geometries;
    metrics.textures = renderer.info.memory.textures;
    metricCursor = (metricCursor + 1) % metricCapacity;
    metricCount = Math.min(metricCapacity, metricCount + 1);
  });

  return {
    renderer,
    getPerformanceSnapshot,
    getRuntimeStatus() {
      return { contextLost, reducedMotion: Boolean(reducedMotion), visible: globalThis.document?.visibilityState !== 'hidden' };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopWatchingReducedMotion();
      renderer.setAnimationLoop(null);
      removeEventListener('resize', resize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);
      const ownedMaterials = [grid.material, embers.material].flat();
      for (const material of ownedMaterials) material?.dispose?.();
      grid.geometry?.dispose?.();
      emberGeometry.dispose();
      menuScene.clear();
      renderer.dispose();
      renderer.domElement.parentNode?.removeChild(renderer.domElement);
    },
    setGraphicsQuality(quality) {
      if (disposed) return false;
      const presets = { low: { pixelRatio: 1, shadows: false }, balanced: { pixelRatio: 1.35, shadows: true }, high: { pixelRatio: 1.75, shadows: true } };
      const preset = presets[quality] || presets.high;
      renderer.setPixelRatio(normalizePixelRatio(globalThis.devicePixelRatio, preset.pixelRatio));
      renderer.shadowMap.enabled = preset.shadows;
      resize();
      return true;
    },
    setGameView(scene, camera, update) {
      if (disposed || !scene || !camera) return false;
      activeScene = scene;
      activeCamera = camera;
      activeUpdate = typeof update === 'function' ? update : null;
      resize();
      return true;
    },
    showMenu() {
      if (disposed) return false;
      activeScene = menuScene;
      activeCamera = menuCamera;
      activeUpdate = null;
      resize();
      return true;
    },
  };
}
