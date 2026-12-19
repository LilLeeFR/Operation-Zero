import * as THREE from 'three';

// One reusable renderer serves the cinematic menu and playable range.
export function createMenuScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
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
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    menuCamera.aspect = innerWidth / innerHeight;
    menuCamera.updateProjectionMatrix();
    if (activeCamera !== menuCamera) {
      activeCamera.aspect = innerWidth / innerHeight;
      activeCamera.updateProjectionMatrix();
    }
  }
  addEventListener('resize', resize);
  resize();

  const timer = new THREE.Timer();
  renderer.setAnimationLoop(time => {
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.1);
    if (activeUpdate) {
      activeUpdate(dt);
    } else {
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
    renderer.render(activeScene, activeCamera);
  });

  return {
    renderer,
    setGraphicsQuality(quality) {
      const presets = { low: { pixelRatio: 1, shadows: false }, balanced: { pixelRatio: 1.35, shadows: true }, high: { pixelRatio: 1.75, shadows: true } };
      const preset = presets[quality] || presets.high;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, preset.pixelRatio));
      renderer.shadowMap.enabled = preset.shadows;
      resize();
    },
    setGameView(scene, camera, update) {
      activeScene = scene;
      activeCamera = camera;
      activeUpdate = update;
      resize();
    },
    showMenu() {
      activeScene = menuScene;
      activeCamera = menuCamera;
      activeUpdate = null;
      resize();
    },
  };
}
