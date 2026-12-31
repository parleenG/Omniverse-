import * as THREE from 'three';

export function createSystemPreview(canvas, system, anomalies = []) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
  renderer.setSize(Math.max(280, canvas.clientWidth), Math.max(150, canvas.clientHeight), false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07131d);
  scene.fog = new THREE.Fog(0x07131d, 65, 150);
  const camera = new THREE.PerspectiveCamera(42, Math.max(280, canvas.clientWidth) / Math.max(150, canvas.clientHeight), 0.1, 220);
  camera.position.set(0, 25, 48);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0x7893a8, 0.7));

  const starColors = { 'G-type': 0xffe2a3, 'K-type': 0xffbd78, 'M-type': 0xff856d, 'F-type': 0xfff0d1, 'A-type': 0xd9e6ff, 'Binary': 0xc8d9ff };
  const star = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 24, 18),
    new THREE.MeshStandardMaterial({ color: starColors[system.starClass] || 0xffe2a3, emissive: starColors[system.starClass] || 0xffe2a3, emissiveIntensity: 2.2, roughness: 0.35 })
  );
  scene.add(star);
  const glow = new THREE.PointLight(starColors[system.starClass] || 0xffe2a3, 125, 110, 1.7);
  scene.add(glow);

  const palette = { Terrestrial: 0x6c9b70, Ocean: 0x397fbd, Desert: 0xc69b63, Ice: 0xc7e3ee, Forest: 0x367a51, Volcanic: 0xa9573c, 'Gas Giant': 0xc69b83, 'Super-Earth': 0x8c8dbb };
  const bodies = [];
  system.planets.forEach((planet, index) => {
    const orbitRadius = 7 + index * 2.9;
    const orbit = new THREE.Mesh(
      new THREE.RingGeometry(orbitRadius - 0.025, orbitRadius + 0.025, 96),
      new THREE.MeshBasicMaterial({ color: 0x9eb8c8, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
    );
    orbit.rotation.x = -Math.PI / 2;
    scene.add(orbit);
    const radius = Math.max(0.55, Math.min(2.0, Math.log2(planet.radius + 1) * 0.55));
    const material = new THREE.MeshStandardMaterial({ color: palette[planet.kind] || 0x8b9aa4, roughness: planet.kind === 'Ocean' ? 0.28 : 0.88, metalness: 0.02 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 14), material);
    mesh.position.set(orbitRadius, 0, 0);
    scene.add(mesh);
    bodies.push({ mesh, orbitRadius, phase: index * 1.73, speed: 0.12 / Math.sqrt(index + 1) });
  });

  const anomalyObjects = [];
  anomalies.forEach((anomaly, index) => {
    const angle = index * 2.35 + 0.8;
    const distance = 37 + index * 8;
    const group = new THREE.Group();
    group.position.set(Math.cos(angle) * distance, index % 2 ? 5 : -4, Math.sin(angle) * distance);
    if (anomaly.type === 'Wormhole') {
      const outer = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.24, 10, 56), new THREE.MeshBasicMaterial({ color: 0x69d9f2, transparent: true, opacity: 0.9 }));
      const inner = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: 0xc1f7ff, transparent: true, opacity: 0.72 }));
      const core = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 12), new THREE.MeshBasicMaterial({ color: 0x07131d }));
      outer.rotation.x = Math.PI / 2; inner.rotation.x = Math.PI / 2; inner.rotation.z = 0.7;
      group.add(outer, inner, core);
      anomalyObjects.push({ group, spin: 0.32, rings: [outer, inner], pulse: 0.5 + (anomaly.stability || 0.5) });
      group.add(new THREE.PointLight(0x54c9ed, 18, 22, 2));
    } else if (anomaly.type === 'Black hole') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(3.0, 20, 16), new THREE.MeshBasicMaterial({ color: 0x010207 }));
      const disk = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.72, 10, 56), new THREE.MeshStandardMaterial({ color: 0xe78a4a, emissive: 0x7c2f12, emissiveIntensity: 1.5, roughness: 0.38, metalness: 0.2, side: THREE.DoubleSide }));
      const outer = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.12, 8, 56), new THREE.MeshBasicMaterial({ color: 0xf4c18b, transparent: true, opacity: 0.55 }));
      disk.rotation.x = Math.PI / 2; outer.rotation.x = Math.PI / 2;
      group.add(core, disk, outer);
      anomalyObjects.push({ group, spin: 0.18, rings: [disk, outer], pulse: 1 });
      group.add(new THREE.PointLight(0xf08b55, 12, 24, 2));
    }
    scene.add(group);
  });

  const starPositions = new Float32Array(480 * 3);
  let seed = 2166136261;
  for (const character of system.id) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const nebulaPositions = new Float32Array(900 * 3);
  const nebulaColors = new Float32Array(900 * 3);
  const nebulaPalette = [new THREE.Color(0x365baf), new THREE.Color(0x7850a5), new THREE.Color(0x327f94)];
  for (let i = 0; i < 900; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 55 + random() * 48;
    nebulaPositions[i * 3] = Math.cos(angle) * radius + (random() - 0.5) * 24;
    nebulaPositions[i * 3 + 1] = (random() - 0.5) * 34;
    nebulaPositions[i * 3 + 2] = Math.sin(angle) * radius + (random() - 0.5) * 24;
    const color = nebulaPalette[Math.floor(random() * nebulaPalette.length)];
    nebulaColors[i * 3] = color.r; nebulaColors[i * 3 + 1] = color.g; nebulaColors[i * 3 + 2] = color.b;
  }
  const nebulaGeometry = new THREE.BufferGeometry();
  nebulaGeometry.setAttribute('position', new THREE.BufferAttribute(nebulaPositions, 3));
  nebulaGeometry.setAttribute('color', new THREE.BufferAttribute(nebulaColors, 3));
  const nebula = new THREE.Points(nebulaGeometry, new THREE.PointsMaterial({ size: 2.4, vertexColors: true, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  scene.add(nebula);
  for (let i = 0; i < 480; i++) {
    const radius = 70 + random() * 65;
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = radius * Math.cos(phi);
    starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starField = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xdce9f0, size: 0.48, transparent: true, opacity: 0.8 }));
  scene.add(starField);

  let frame = 0;
  let disposed = false;
  const resize = () => {
    if (disposed) return;
    const width = Math.max(280, canvas.clientWidth);
    const height = Math.max(150, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  const animate = () => {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    const time = performance.now() * 0.00015;
    star.rotation.y = time;
    for (const body of bodies) {
      const angle = time * body.speed * 10 + body.phase;
      body.mesh.position.set(Math.cos(angle) * body.orbitRadius, 0, Math.sin(angle) * body.orbitRadius);
      body.mesh.rotation.y += 0.002;
    }
    starField.rotation.y = time * 0.08;
    nebula.rotation.y = time * 0.018;
    for (const anomaly of anomalyObjects) {
      anomaly.group.rotation.y = time * anomaly.spin;
      anomaly.rings[0].rotation.z = time * anomaly.spin * 1.8;
      if (anomaly.rings[1]) anomaly.rings[1].rotation.z = -time * anomaly.spin * 1.25;
      anomaly.group.scale.setScalar(0.94 + Math.sin(time * 2.4) * 0.035 * anomaly.pulse);
    }
    renderer.render(scene, camera);
  };
  resize();
  animate();

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    scene.traverse(object => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
      else object.material?.dispose();
    });
    renderer.dispose();
  };
}
