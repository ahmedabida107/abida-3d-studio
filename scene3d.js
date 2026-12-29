import * as THREE from 'three';

(function initStudio3D() {
  const canvas = document.getElementById('studio-webgl');
  if (!canvas) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth < 768;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGL unavailable, falling back to static cinema backdrop:', err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060608, 0.048);

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 48 : 38,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 0.4, isMobile ? 11.5 : 9.4);

  // Build a procedural studio softbox environment map for realistic PBR reflections
  function createStudioEnvMap() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x07070a);

    const lightGeo = new THREE.PlaneGeometry(1, 1);

    // Warm tungsten key softbox
    const keyPanel = new THREE.Mesh(
      lightGeo,
      new THREE.MeshBasicMaterial({ color: 0xffe0b2, side: THREE.DoubleSide })
    );
    keyPanel.position.set(8, 6, 7);
    keyPanel.scale.set(10, 6, 1);
    keyPanel.lookAt(0, 0, 0);
    envScene.add(keyPanel);

    // Crisp warm-white overhead strip
    const topStrip = new THREE.Mesh(
      lightGeo,
      new THREE.MeshBasicMaterial({ color: 0xfff5e4, side: THREE.DoubleSide })
    );
    topStrip.position.set(0, 10, -2);
    topStrip.scale.set(14, 2.5, 1);
    topStrip.lookAt(0, 0, 0);
    envScene.add(topStrip);

    // Subtle steel-blue rim bounce
    const rimPanel = new THREE.Mesh(
      lightGeo,
      new THREE.MeshBasicMaterial({ color: 0x4b5c73, side: THREE.DoubleSide })
    );
    rimPanel.position.set(-9, -2, -6);
    rimPanel.scale.set(10, 8, 1);
    rimPanel.lookAt(0, 0, 0);
    envScene.add(rimPanel);

    // Low brass floor bounce
    const bouncePanel = new THREE.Mesh(
      lightGeo,
      new THREE.MeshBasicMaterial({ color: 0x8f6330, side: THREE.DoubleSide })
    );
    bouncePanel.position.set(0, -9, 4);
    bouncePanel.scale.set(12, 6, 1);
    bouncePanel.lookAt(0, 0, 0);
    envScene.add(bouncePanel);

    const envRT = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return envRT.texture;
  }

  scene.environment = createStudioEnvMap();

  // Studio Three-Point Lighting
  const ambientLight = new THREE.AmbientLight(0xf3efe6, 0.28);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.6);
  keyLight.position.set(6, 7, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88a4c7, 1.3);
  rimLight.position.set(-7, 2, -6);
  scene.add(rimLight);

  const warmPoint = new THREE.PointLight(0xd69f58, 5.5, 18, 1.8);
  warmPoint.position.set(0, 0.2, 2.2);
  scene.add(warmPoint);

  // Material Palettes for the 3 Blender Viewport Modes
  const cyclesMaterials = {
    obsidian: new THREE.MeshPhysicalMaterial({
      color: 0x121318,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.4,
    }),
    brass: new THREE.MeshPhysicalMaterial({
      color: 0xd69f58,
      metalness: 0.94,
      roughness: 0.2,
      clearcoat: 0.4,
      envMapIntensity: 1.6,
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0x252730,
      metalness: 0.86,
      roughness: 0.34,
      envMapIntensity: 1.2,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xf4eee2,
      metalness: 0.08,
      roughness: 0.08,
      transmission: 0.72,
      thickness: 0.6,
      ior: 1.48,
      transparent: true,
      opacity: 0.78,
    }),
    coreGlow: new THREE.MeshStandardMaterial({
      color: 0xe6b16a,
      emissive: 0xd69642,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    }),
  };

  const clayMaterial = new THREE.MeshStandardMaterial({
    color: 0xc8beb2,
    metalness: 0.04,
    roughness: 0.78,
    envMapIntensity: 0.35,
  });

  const clayAccentMaterial = new THREE.MeshStandardMaterial({
    color: 0x9f9385,
    metalness: 0.05,
    roughness: 0.82,
    envMapIntensity: 0.3,
  });

  const wireframeMaterial = new THREE.MeshBasicMaterial({
    color: 0xd69f58,
    wireframe: true,
    transparent: true,
    opacity: 0.58,
  });

  const wireframeBrightMaterial = new THREE.MeshBasicMaterial({
    color: 0xf3efe6,
    wireframe: true,
    transparent: true,
    opacity: 0.85,
  });

  // Track meshes so we can swap Blender shading modes instantaneously
  const shaderTargets = [];
  function registerMesh(mesh, role) {
    mesh.userData.role = role;
    shaderTargets.push(mesh);
    return mesh;
  }

  // Master Rig positioned slightly right on desktop so left typography stays razor-legible
  const masterRig = new THREE.Group();
  masterRig.position.set(isMobile ? 0 : 2.15, isMobile ? 0.55 : -0.05, 0);
  scene.add(masterRig);

  // 1. Sculptural Architectural Monolith Assembly (explodes cleanly on scroll)
  const monolithGroup = new THREE.Group();
  masterRig.add(monolithGroup);

  const slabConfigs = [
    { size: [1.25, 3.1, 1.25], pos: [0, 0, 0], role: 'obsidian', explode: [0, 0, 0] },
    { size: [0.55, 2.35, 0.55], pos: [-0.88, -0.25, 0.45], role: 'gunmetal', explode: [-0.75, -0.15, 0.45] },
    { size: [0.62, 1.95, 0.62], pos: [0.92, 0.38, -0.35], role: 'obsidian', explode: [0.85, 0.35, -0.4] },
    { size: [0.42, 1.55, 0.42], pos: [0.76, -0.62, 0.68], role: 'brass', explode: [0.65, -0.55, 0.7] },
    { size: [0.38, 1.3, 0.38], pos: [-0.62, 0.85, -0.62], role: 'brass', explode: [-0.55, 0.7, -0.6] },
    { size: [1.55, 0.14, 1.55], pos: [0, 1.72, 0], role: 'gunmetal', explode: [0, 0.9, 0] },
    { size: [1.55, 0.14, 1.55], pos: [0, -1.72, 0], role: 'gunmetal', explode: [0, -0.9, 0] },
  ];

  const slabs = slabConfigs.map((cfg) => {
    const geo = new THREE.BoxGeometry(cfg.size[0], cfg.size[1], cfg.size[2], 2, 3, 2);
    const mat = cyclesMaterials[cfg.role];
    const mesh = registerMesh(new THREE.Mesh(geo, mat), cfg.role);
    mesh.position.set(...cfg.pos);
    mesh.userData.basePos = new THREE.Vector3(...cfg.pos);
    mesh.userData.explodeOffset = new THREE.Vector3(...cfg.explode);

    // Subtle machined edge lines
    const edges = new THREE.EdgesGeometry(geo);
    const lineMat = new THREE.LineBasicMaterial({
      color: cfg.role === 'brass' ? 0xf6d5a3 : 0xd69f58,
      transparent: true,
      opacity: 0.22,
    });
    mesh.add(new THREE.LineSegments(edges, lineMat));
    monolithGroup.add(mesh);
    return mesh;
  });

  // Glowing Architectural Aperture Core (Center Slit)
  const coreMesh = registerMesh(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), cyclesMaterials.coreGlow),
    'coreGlow'
  );
  monolithGroup.add(coreMesh);

  // Refractive Glass Frame Shell
  const glassFrame = registerMesh(
    new THREE.Mesh(new THREE.OctahedronGeometry(1.92, 1), cyclesMaterials.glass),
    'glass'
  );
  glassFrame.scale.set(0.95, 1.15, 0.95);
  monolithGroup.add(glassFrame);

  // 2. Precision Cinema Lens Gimbal Rings
  const ringOuterGroup = new THREE.Group();
  masterRig.add(ringOuterGroup);

  const outerRing = registerMesh(
    new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.032, 16, 96), cyclesMaterials.brass),
    'brass'
  );
  outerRing.rotation.x = Math.PI * 0.38;
  outerRing.rotation.y = Math.PI * 0.14;
  ringOuterGroup.add(outerRing);

  const innerRing = registerMesh(
    new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.022, 14, 80), cyclesMaterials.gunmetal),
    'gunmetal'
  );
  innerRing.rotation.x = -Math.PI * 0.28;
  innerRing.rotation.z = Math.PI * 0.22;
  ringOuterGroup.add(innerRing);

  // Machined degree ticks around the cinema ring
  const tickCount = 24;
  const tickGeo = new THREE.BoxGeometry(0.025, 0.12, 0.025);
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const tick = registerMesh(new THREE.Mesh(tickGeo, cyclesMaterials.brass), 'brass');
    tick.position.set(Math.cos(angle) * 2.72, Math.sin(angle) * 2.72, 0);
    tick.rotation.z = angle + Math.PI / 2;
    outerRing.add(tick);
  }

  // 3. Iconic Blender Viewport Camera Frustum (Wireframe Pyramid orbiting the sculpture)
  const blenderCamGroup = new THREE.Group();
  masterRig.add(blenderCamGroup);

  const camFrustumVerts = new Float32Array([
    // Apex to 4 corners
    0, 0, 0,  -0.45,  0.28, -0.78,
    0, 0, 0,   0.45,  0.28, -0.78,
    0, 0, 0,   0.45, -0.28, -0.78,
    0, 0, 0,  -0.45, -0.28, -0.78,
    // Front rectangle
    -0.45,  0.28, -0.78,   0.45,  0.28, -0.78,
     0.45,  0.28, -0.78,   0.45, -0.28, -0.78,
     0.45, -0.28, -0.78,  -0.45, -0.28, -0.78,
    -0.45, -0.28, -0.78,  -0.45,  0.28, -0.78,
    // Top "up" triangle (classic Blender camera icon!)
    -0.24,  0.34, -0.78,   0.24,  0.34, -0.78,
    -0.24,  0.34, -0.78,   0.0,   0.56, -0.78,
     0.24,  0.34, -0.78,   0.0,   0.56, -0.78,
  ]);
  const camFrustumGeo = new THREE.BufferGeometry();
  camFrustumGeo.setAttribute('position', new THREE.BufferAttribute(camFrustumVerts, 3));
  const camFrustum = new THREE.LineSegments(
    camFrustumGeo,
    new THREE.LineBasicMaterial({ color: 0xe8b878, transparent: true, opacity: 0.78 })
  );
  camFrustum.position.set(-2.95, 1.35, 1.75);
  camFrustum.lookAt(0, 0, 0);
  blenderCamGroup.add(camFrustum);

  // Subtle floating studio dust motes (very restrained warm depth atmosphere)
  const dustCount = isMobile ? 75 : 150;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 20;
    dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 14;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xe5c391,
    size: 0.036,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Shader Mode Switcher API
  let currentShader = 'cycles';
  function applyShaderMode(mode) {
    currentShader = mode;
    shaderTargets.forEach((mesh) => {
      const role = mesh.userData.role;
      if (mode === 'cycles') {
        mesh.material = cyclesMaterials[role] || cyclesMaterials.obsidian;
      } else if (mode === 'clay') {
        mesh.material = role === 'brass' || role === 'coreGlow' ? clayAccentMaterial : clayMaterial;
      } else if (mode === 'wireframe') {
        mesh.material = role === 'brass' || role === 'glass' ? wireframeBrightMaterial : wireframeMaterial;
      }
    });
    glassFrame.visible = mode !== 'clay';
  }

  document.querySelectorAll('.shader-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-shader');
      if (!mode) return;
      document.querySelectorAll('.shader-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      applyShaderMode(mode);
    });
  });

  // Pointer parallax + subtle drag rotation
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let scrollProgress = 0;
  let targetScroll = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    },
    { passive: true }
  );

  const hudSceneName = document.getElementById('hud-scene-name');
  const timelineProgress = document.getElementById('timeline-progress');
  const timelineFrame = document.getElementById('timeline-frame');

  function updateScrollState() {
    const docHeight = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    targetScroll = Math.min(Math.max(window.scrollY / docHeight, 0), 1);

    if (timelineProgress) {
      timelineProgress.style.transform = `scaleX(${targetScroll})`;
    }
    if (timelineFrame) {
      const frame = Math.max(1, Math.round(targetScroll * 600));
      timelineFrame.textContent = `FRAME ${String(frame).padStart(4, '0')} / 0600`;
    }
    if (hudSceneName) {
      if (targetScroll < 0.18) hudSceneName.textContent = 'HERO MONOLITH';
      else if (targetScroll < 0.42) hudSceneName.textContent = 'SHOWREEL ORBIT';
      else if (targetScroll < 0.65) hudSceneName.textContent = 'EXPLODED LAYERS';
      else if (targetScroll < 0.85) hudSceneName.textContent = '4K CYCLES RIG';
      else hudSceneName.textContent = 'DIRECT BRIEF';
    }
  }

  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();

  window.addEventListener('resize', () => {
    const mobileNow = window.innerWidth < 768;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = mobileNow ? 48 : 38;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Render Loop
  const clock = new THREE.Clock();
  const hudFps = document.getElementById('hud-fps');
  let frameCount = 0;
  let fpsTimer = 0;

  function renderFrame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    // Smooth inertia
    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;
    scrollProgress += (targetScroll - scrollProgress) * 0.07;

    // Scroll-choreographed 3D rig trajectory
    const mobileNow = window.innerWidth < 768;
    const baseX = mobileNow ? 0 : 2.15 - Math.sin(scrollProgress * Math.PI * 1.4) * 3.1;
    const baseY = mobileNow ? 0.55 - scrollProgress * 0.7 : -0.05 + Math.cos(scrollProgress * Math.PI) * 0.25;
    const baseZ = -scrollProgress * 1.8;

    masterRig.position.x = baseX + pointer.x * 0.28;
    masterRig.position.y = baseY + pointer.y * 0.22;
    masterRig.position.z = baseZ;

    // Subtle monolith rotation driven by time + scroll + cursor
    monolithGroup.rotation.y = t * 0.16 + scrollProgress * Math.PI * 1.8 + pointer.x * 0.35;
    monolithGroup.rotation.x = Math.sin(t * 0.25) * 0.08 + pointer.y * 0.22;

    // Explode architectural slabs smoothly in the Capabilities section (~35% to 65% scroll)
    const explodeCurve = Math.max(0, Math.sin(((scrollProgress - 0.22) / 0.52) * Math.PI));
    const explodeStrength = scrollProgress > 0.22 && scrollProgress < 0.74 ? explodeCurve * 0.85 : 0;

    for (let i = 0; i < slabs.length; i++) {
      const slab = slabs[i];
      slab.position.copy(slab.userData.basePos).addScaledVector(slab.userData.explodeOffset, explodeStrength);
    }

    coreMesh.rotation.y = -t * 0.55;
    coreMesh.rotation.z = t * 0.35;
    glassFrame.rotation.y = -t * 0.12;
    glassFrame.rotation.x = t * 0.09;

    // Counter-rotating gimbal rings
    outerRing.rotation.z = t * 0.18 + scrollProgress * 2.2;
    innerRing.rotation.y = -t * 0.24 - scrollProgress * 1.6;

    // Orbiting Blender camera frustum tracking the center
    const camAngle = t * 0.22 + scrollProgress * 3.1;
    camFrustum.position.set(
      Math.cos(camAngle) * 3.35,
      1.15 + Math.sin(t * 0.4) * 0.32,
      Math.sin(camAngle) * 2.65
    );
    camFrustum.lookAt(0, 0, 0);

    // Gentle floating studio dust
    dustPoints.rotation.y = t * 0.018;
    dustPoints.position.y = scrollProgress * 1.4;

    // Warm key pulse
    warmPoint.intensity = currentShader === 'cycles' ? 5.2 + Math.sin(t * 1.2) * 0.6 : 2.5;

    renderer.render(scene, camera);

    // Lightweight FPS indicator
    frameCount++;
    fpsTimer += dt;
    if (fpsTimer >= 1.0 && hudFps) {
      const fps = Math.min(60, Math.round(frameCount / fpsTimer));
      hudFps.textContent = `${fps} FPS · WEBGL`;
      frameCount = 0;
      fpsTimer = 0;
    }

    if (!prefersReducedMotion) {
      requestAnimationFrame(renderFrame);
    }
  }

  renderFrame();
})();
