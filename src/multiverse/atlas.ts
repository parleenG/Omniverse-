import * as THREE from 'three';

export interface MultiverseAtlas {
  group: THREE.Group;
  update: (time: number) => void;
  destinations: Map<string, THREE.Group>;
}

const planetSpecs = [
  { name: 'MERCURY', radius: 1.15, distance: 12, color: 0x9b8d80, roughness: 0.96 },
  { name: 'VENUS', radius: 1.8, distance: 19, color: 0xd9ae72, roughness: 0.82 },
  { name: 'EARTH', radius: 2.05, distance: 28, color: 0x2879a8, roughness: 0.72 },
  { name: 'MARS', radius: 1.55, distance: 38, color: 0xb85d43, roughness: 0.9 },
  { name: 'JUPITER', radius: 5.1, distance: 57, color: 0xc69b75, roughness: 0.88 },
  { name: 'SATURN', radius: 4.25, distance: 80, color: 0xd7c18f, roughness: 0.86 },
  { name: 'URANUS', radius: 3.05, distance: 101, color: 0x82c8ce, roughness: 0.78 },
  { name: 'NEPTUNE', radius: 2.95, distance: 120, color: 0x4269c9, roughness: 0.78 },
  { name: 'LUNA', radius: 0.58, distance: 137, color: 0xaaa99f, roughness: 1 },
  { name: 'PHOBOS', radius: 0.24, distance: 145, color: 0x756e68, roughness: 1 },
  { name: 'EUROPA', radius: 0.82, distance: 153, color: 0xb8c6bd, roughness: 0.94 },
  { name: 'TITAN', radius: 1.05, distance: 162, color: 0xc68d4e, roughness: 0.96 },
  { name: 'ENCELADUS', radius: 0.48, distance: 171, color: 0xe1e8e9, roughness: 0.88 },
  { name: 'PLUTO', radius: 0.72, distance: 180, color: 0xc7b5a4, roughness: 0.98 },
  { name: 'TRAPPIST-1E', radius: 1.22, distance: 195, color: 0x8b9b75, roughness: 0.86 },
  { name: 'KEPLER-186F', radius: 1.36, distance: 211, color: 0x8d6f54, roughness: 0.9 },
  { name: 'PYROXIS', radius: 1.48, distance: 229, color: 0xb54d2e, roughness: 0.92 },
  { name: 'CRYON', radius: 1.31, distance: 248, color: 0x9ac9db, roughness: 0.84 },
  { name: 'VESPER', radius: 1.62, distance: 269, color: 0x8e6cb0, roughness: 0.9 },
  { name: 'RIGEL-4', radius: 1.55, distance: 352, color: 0x9e8b63, roughness: 0.88 },
  { name: 'NOVA PRIME', radius: 1.8, distance: 369, color: 0x6c9e8c, roughness: 0.82 },
  { name: 'AURELIA', radius: 1.7, distance: 463, color: 0xb18a6c, roughness: 0.9 },
  { name: 'THALASSA', radius: 1.9, distance: 481, color: 0x3f8ba9, roughness: 0.76 },
  { name: 'CINDER', radius: 1.35, distance: 557, color: 0xa94f32, roughness: 0.94 },
  { name: 'MIRAGE', radius: 1.65, distance: 575, color: 0x8d76b4, roughness: 0.86 }
];

function seededNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const smoothX = fx * fx * (3 - 2 * fx), smoothY = fy * fy * (3 - 2 * fy);
  const hash = (a: number, b: number) => {
    const value = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const a = hash(ix, iy), b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, smoothX), THREE.MathUtils.lerp(c, d, smoothX), smoothY);
}

function createPlanetAlbedo(spec: typeof planetSpecs[number]): THREE.DataTexture {
  const width = 256, height = 128;
  const pixels = new Uint8Array(width * height * 4);
  const base = new THREE.Color(spec.color);
  const gasGiant = ['JUPITER', 'SATURN', 'URANUS', 'NEPTUNE'].includes(spec.name);
  const earth = spec.name === 'EARTH';
  const seed = planetSpecs.findIndex(item => item.name === spec.name) + 11;
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const broad = seededNoise(u * 9, v * 5, seed);
      const detail = seededNoise(u * 31, v * 17, seed + 5);
      const fine = seededNoise(u * 73, v * 41, seed + 13);
      let shade = 0.68 + broad * 0.24 + detail * 0.12 + fine * 0.045;
      let color = base.clone();
      if (gasGiant) {
        const bands = Math.sin(v * (spec.name === 'JUPITER' ? 76 : 54) + broad * 5 + detail * 2);
        const storms = Math.pow(Math.max(0, seededNoise(u * 15, v * 11, seed + 29) - 0.64), 2) * 3.5;
        shade = 0.72 + bands * 0.12 + broad * 0.16 + storms;
        if (spec.name === 'JUPITER' && storms > 0.08) color.lerp(new THREE.Color(0x9f5034), Math.min(0.45, storms));
      } else if (earth) {
        const land = broad * 0.58 + detail * 0.3 + fine * 0.12 > 0.52;
        color = land
          ? new THREE.Color(0x527d4b).lerp(new THREE.Color(0xb2a078), detail * 0.55)
          : new THREE.Color(0x123f78).lerp(new THREE.Color(0x268db2), detail * 0.48);
        const polar = Math.max(0, (Math.abs(v - 0.5) - 0.39) * 7);
        color.lerp(new THREE.Color(0xdce9e8), Math.min(0.82, polar));
        shade = 0.82 + fine * 0.2 + broad * 0.1;
      } else if (spec.name === 'MARS' || spec.name === 'PYROXIS' || spec.name === 'CINDER') {
        color.lerp(new THREE.Color(0x6d3327), broad * 0.24);
        shade += detail * 0.1;
      } else if (spec.name === 'VENUS' || spec.name === 'TITAN') {
        color.lerp(new THREE.Color(0xf1d39a), broad * 0.25);
      }
      color.multiplyScalar(THREE.MathUtils.clamp(shade, 0.38, 1.25));
      const index = (y * width + x) * 4;
      pixels[index] = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
      pixels[index + 1] = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
      pixels[index + 2] = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
      pixels[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function makePlanet(spec: typeof planetSpecs[number]) {
  const group = new THREE.Group();
  const albedo = createPlanetAlbedo(spec);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, map: albedo, roughness: spec.roughness, metalness: 0.02 });
  // Distance-based geometry LOD: preserve silhouette nearby, reduce vertex work at interplanetary zoom.
  const lod = new THREE.LOD();
  const high = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 48, 32), material);
  const medium = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 24, 16), material);
  const low = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 12, 8), material);
  high.name = spec.name;
  for (const level of [high, medium, low]) {
    level.castShadow = true;
    level.receiveShadow = true;
    level.frustumCulled = true;
  }
  lod.addLevel(high, 0);
  lod.addLevel(medium, 110);
  lod.addLevel(low, 300);
  lod.name = spec.name + ' · DISTANCE LOD';
  group.userData.radius = spec.radius;
  group.add(lod);
  if (spec.name === 'SATURN') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(spec.radius * 1.35, spec.radius * 2.25, 96),
      new THREE.ShaderMaterial({
        uniforms: {
          ringColorA: { value: new THREE.Color(0x9d8664) },
          ringColorB: { value: new THREE.Color(0xe0d0ae) }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
          uniform vec3 ringColorA;
          uniform vec3 ringColorB;
          varying vec2 vUv;
          void main() {
            float radial = length(vUv - vec2(0.5));
            float bands = sin(radial * 620.0 + sin(atan(vUv.y - 0.5, vUv.x - 0.5) * 8.0) * 2.0);
            float gaps = smoothstep(0.12, 0.42, abs(bands));
            float alpha = smoothstep(0.08, 0.16, radial) * (1.0 - smoothstep(0.43, 0.5, radial)) * (0.42 + gaps * 0.42);
            vec3 color = mix(ringColorA, ringColorB, gaps);
            gl_FragColor = vec4(color, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    ring.rotation.x = -Math.PI / 2.35;
    group.add(ring);
  }
  if (spec.name === 'EARTH') {
    const cloudMaterial = new THREE.ShaderMaterial({
      uniforms: {
        cloudTime: { value: 0 },
        cloudTint: { value: new THREE.Color(0xf2f8ff) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        void main() {
          vUv = uv;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float cloudTime;
        uniform vec3 cloudTint;
        varying vec2 vUv;
        varying vec3 vNormalView;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec2 p = vec2(vUv.x * 13.0 + cloudTime * 0.004, vUv.y * 7.0);
          float broad = noise(p * 1.7);
          float detail = noise(p * 4.2 + vec2(-cloudTime * 0.002, cloudTime * 0.001));
          float wisps = noise(p * 9.0);
          float coverage = broad * 0.5 + detail * 0.34 + wisps * 0.16;
          float cloud = smoothstep(0.53, 0.69, coverage);
          float lighting = 0.58 + max(0.0, vNormalView.z) * 0.42;
          gl_FragColor = vec4(cloudTint * lighting, cloud * 0.46);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide
    });
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(spec.radius * 1.018, 48, 32), cloudMaterial);
    cloud.name = 'EARTH · ANIMATED CLOUD DECK';
    group.add(cloud);
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(spec.radius * 1.07, 40, 28),
      new THREE.MeshBasicMaterial({ color: 0x4ca8ff, transparent: true, opacity: 0.09, side: THREE.BackSide })
    );
    group.add(atmosphere);
  }
  group.position.x = spec.distance;
  return group;
}

export function createMultiverseAtlas(): MultiverseAtlas {
  const group = new THREE.Group();
  group.name = 'OMNIVERSE CELESTIAL ATLAS';
  const starGeometry = new THREE.BufferGeometry();
  const starPositions = new Float32Array(9000 * 3);
  const starColors = new Float32Array(9000 * 3);
  for (let i = 0; i < 9000; i++) {
    const radius = 170 + Math.random() * 260;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = radius * Math.cos(phi);
    starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    const tint = Math.random();
    starColors[i * 3] = 0.62 + tint * 0.38;
    starColors[i * 3 + 1] = 0.72 + tint * 0.25;
    starColors[i * 3 + 2] = 0.85 + tint * 0.15;
  }
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ size: 0.72, vertexColors: true, sizeAttenuation: true, transparent: true, opacity: 0.94 }));
  stars.name = 'STARFIELD · MID DISTANCE';
  group.add(stars);

  const createStarDepthLayer = (name: string, count: number, minRadius: number, maxRadius: number, size: number, opacity: number) => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const radius = minRadius + Math.random() * (maxRadius - minRadius);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      const temperature = Math.random();
      const brightness = 0.48 + Math.random() * 0.52;
      colors[i * 3] = (0.62 + temperature * 0.38) * brightness;
      colors[i * 3 + 1] = (0.7 + temperature * 0.26) * brightness;
      colors[i * 3 + 2] = (0.84 + temperature * 0.16) * brightness;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const layer = new THREE.Points(geometry, new THREE.PointsMaterial({
      size, vertexColors: true, sizeAttenuation: true, transparent: true, opacity, depthWrite: false
    }));
    layer.name = name;
    group.add(layer);
    return layer;
  };
  const distantStars = createStarDepthLayer('STARFIELD · DISTANT', 5200, 440, 760, 0.48, 0.72);
  const nearStars = createStarDepthLayer('STARFIELD · NEAR', 1250, 95, 210, 0.9, 0.5);

  const sun = new THREE.Mesh(new THREE.SphereGeometry(7, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  sun.position.set(0, 0, 0);
  group.add(sun);
  const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(9.2, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffa63d, transparent: true, opacity: 0.12, side: THREE.BackSide }));
  group.add(sunGlow);
  const sunlight = new THREE.PointLight(0xffd49a, 2200, 260, 1.5);
  group.add(sunlight);

  const planets: THREE.Group[] = [];
  const destinations = new Map<string, THREE.Group>();
  for (const spec of planetSpecs) {
    const orbit = new THREE.Mesh(new THREE.RingGeometry(spec.distance - 0.035, spec.distance + 0.035, 128), new THREE.MeshBasicMaterial({ color: 0x91b4c4, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    orbit.rotation.x = -Math.PI / 2;
    group.add(orbit);
    const planet = makePlanet(spec);
    planets.push(planet);
    destinations.set(spec.name, planet);
    group.add(planet);
  }

  const deepSpaceDestinations: { name: string; x: number; color: number; radius: number; kind: 'SYSTEM' | 'GALAXY' }[] = [
    { name: 'SYSTEM: ALPHA CENTAURI', x: 340, color: 0xffd49a, radius: 6, kind: 'SYSTEM' },
    { name: 'SYSTEM: TRAPPIST', x: 450, color: 0xffa56e, radius: 5, kind: 'SYSTEM' },
    { name: 'SYSTEM: KEPLER', x: 545, color: 0xffdf9b, radius: 5.5, kind: 'SYSTEM' },
    { name: 'GALAXY: ANDROMEDA', x: 760, color: 0x8e79dc, radius: 13, kind: 'GALAXY' },
    { name: 'GALAXY: TRIANGULUM', x: 1010, color: 0x58a9c7, radius: 10, kind: 'GALAXY' },
    { name: 'GALAXY: SOMBRERO', x: 1280, color: 0xd58b65, radius: 12, kind: 'GALAXY' }
  ];
  const deepSpaceObjects: THREE.Group[] = [];
  for (const item of deepSpaceDestinations) {
    const node = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(item.radius, 32, 24), new THREE.MeshBasicMaterial({ color: item.color }));
    node.add(core);
    if (item.kind === 'SYSTEM') {
      const glow = new THREE.Mesh(new THREE.SphereGeometry(item.radius * 1.55, 24, 18), new THREE.MeshBasicMaterial({ color: item.color, transparent: true, opacity: 0.12, side: THREE.BackSide }));
      node.add(glow);
      for (let p = 0; p < 3; p++) {
        const orbit = new THREE.Mesh(new THREE.RingGeometry(12 + p * 8, 12.035 + p * 8, 48), new THREE.MeshBasicMaterial({ color: 0x9cb7cf, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
        orbit.rotation.x = -Math.PI / 2; node.add(orbit);
      }
    } else {
      const starPositions = new Float32Array(1600 * 3);
      for (let s = 0; s < 1600; s++) {
        const arm = s % 3, t = s / 1600, angle = t * Math.PI * 8 + arm * Math.PI * 2 / 3;
        const spread = (Math.random() - 0.5) * 5;
        starPositions[s * 3] = Math.cos(angle) * (2 + t * item.radius * 2.2) + spread;
        starPositions[s * 3 + 1] = (Math.random() - 0.5) * 3;
        starPositions[s * 3 + 2] = Math.sin(angle) * (2 + t * item.radius * 2.2) + spread;
      }
      const galaxyGeometry = new THREE.BufferGeometry();
      galaxyGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      node.add(new THREE.Points(galaxyGeometry, new THREE.PointsMaterial({ color: item.color, size: 0.55, transparent: true, opacity: 0.9 })));
    }
    node.position.set(item.x, 0, item.kind === 'GALAXY' ? -110 : 0);
    group.add(node); destinations.set(item.name, node); deepSpaceObjects.push(node);
  }

  const systemWorlds = [
    { name: 'ALPHA CENTAURI B1', system: 340, orbit: 15, angle: 0.5, radius: 0.82, color: 0x9b8b70 },
    { name: 'ALPHA CENTAURI B2', system: 340, orbit: 25, angle: 2.3, radius: 1.12, color: 0x477c9b },
    { name: 'ALPHA CENTAURI B3', system: 340, orbit: 36, angle: 4.5, radius: 1.38, color: 0xa75c42 },
    { name: 'TRAPPIST-1B', system: 450, orbit: 14, angle: 1.1, radius: 0.72, color: 0x9b5542 },
    { name: 'TRAPPIST-1C', system: 450, orbit: 23, angle: 3.1, radius: 0.96, color: 0x6e9279 },
    { name: 'TRAPPIST-1D', system: 450, orbit: 34, angle: 5.2, radius: 1.18, color: 0x4e779e },
    { name: 'KEPLER FRONTIER A', system: 545, orbit: 16, angle: 0.8, radius: 1.06, color: 0x9a7654 },
    { name: 'KEPLER FRONTIER B', system: 545, orbit: 27, angle: 2.9, radius: 1.28, color: 0x638e77 },
    { name: 'KEPLER FRONTIER C', system: 545, orbit: 39, angle: 4.8, radius: 0.9, color: 0x879bc4 }
  ];
  const systemOrbiters: { planet: THREE.Group; system: number; orbit: number; angle: number; speed: number }[] = [];
  for (const world of systemWorlds) {
    const orbit = new THREE.Mesh(new THREE.RingGeometry(world.orbit - 0.035, world.orbit + 0.035, 72), new THREE.MeshBasicMaterial({ color: 0x91b4c4, transparent: true, opacity: 0.18, side: THREE.DoubleSide }));
    orbit.rotation.x = -Math.PI / 2;
    orbit.position.set(world.system, 0, 0);
    group.add(orbit);
    const planet = new THREE.Group();
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(world.radius, 32, 24), new THREE.MeshStandardMaterial({ color: world.color, roughness: 0.88, metalness: 0.02 }));
    sphere.name = world.name; sphere.castShadow = true; planet.add(sphere);
    planet.position.set(world.system + Math.cos(world.angle) * world.orbit, 0, Math.sin(world.angle) * world.orbit);
    group.add(planet);
    destinations.set(world.name, planet);
    systemOrbiters.push({ planet, system: world.system, orbit: world.orbit, angle: world.angle, speed: 0.018 + (world.orbit % 7) * 0.001 });
  }

  const blackHole = new THREE.Group();
  blackHole.position.set(-48, 5, -32);
  const voidSphere = new THREE.Mesh(new THREE.SphereGeometry(6.8, 48, 32), new THREE.MeshBasicMaterial({ color: 0x010207 }));
  blackHole.add(voidSphere);
  const diskMaterial = new THREE.ShaderMaterial({
    uniforms: { diskTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float diskTime;
      varying vec2 vUv;
      void main() {
        float turbulence = sin(vUv.x * 74.0 + diskTime * 1.4 + sin(vUv.y * 31.0)) * 0.5 + 0.5;
        float filaments = sin(vUv.x * 190.0 - diskTime * 2.1 + turbulence * 3.0) * 0.5 + 0.5;
        float innerHeat = smoothstep(0.0, 1.0, 1.0 - abs(vUv.y - 0.5) * 1.7);
        vec3 outer = vec3(0.52, 0.075, 0.018);
        vec3 middle = vec3(1.0, 0.27, 0.045);
        vec3 hot = vec3(1.0, 0.83, 0.48);
        vec3 color = mix(outer, middle, turbulence);
        color = mix(color, hot, innerHeat * filaments * 0.68);
        float alpha = (0.32 + turbulence * 0.48) * smoothstep(0.0, 0.13, innerHeat);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const disk = new THREE.Mesh(new THREE.TorusGeometry(10.5, 1.35, 16, 160), diskMaterial);
  disk.rotation.x = Math.PI * 0.38;
  blackHole.add(disk);
  const diskInner = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.42, 8, 128), new THREE.MeshBasicMaterial({ color: 0xffd69a, transparent: true, opacity: 0.9 }));
  diskInner.rotation.copy(disk.rotation);
  blackHole.add(diskInner);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(8.2, 32, 24), new THREE.MeshBasicMaterial({ color: 0x6c80ff, transparent: true, opacity: 0.06, side: THREE.BackSide }));
  blackHole.add(lens);
  group.add(blackHole);

  const portal = new THREE.Group();
  portal.position.set(-72, 1, 30);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 0.55, 16, 96), new THREE.MeshBasicMaterial({ color: 0x5be6ff, transparent: true, opacity: 0.92 }));
  const portalMaterial = new THREE.ShaderMaterial({
    uniforms: {
      portalTime: { value: 0 },
      portalDeep: { value: new THREE.Color(0x101b68) },
      portalGlow: { value: new THREE.Color(0x54dfff) },
      portalCore: { value: new THREE.Color(0xd4faff) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float portalTime;
      uniform vec3 portalDeep;
      uniform vec3 portalGlow;
      uniform vec3 portalCore;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float radius = length(p);
        float angle = atan(p.y, p.x);
        float swirl = sin(angle * 5.0 + radius * 19.0 - portalTime * 1.8);
        float current = sin(radius * 34.0 - portalTime * 2.6 + swirl * 1.7);
        float filaments = smoothstep(0.18, 0.92, current * 0.5 + 0.5);
        float edge = 1.0 - smoothstep(0.82, 1.0, radius);
        float core = 1.0 - smoothstep(0.0, 0.42, radius);
        vec3 color = mix(portalDeep, portalGlow, filaments * edge);
        color = mix(color, portalCore, core * (0.28 + filaments * 0.5));
        float alpha = edge * (0.5 + filaments * 0.38);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const inner = new THREE.Mesh(new THREE.CircleGeometry(7.35, 96), portalMaterial);
  inner.name = 'WORMHOLE · ANIMATED EVENT HORIZON';
  portal.add(ring, inner);
  for (let i = 0; i < 3; i++) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(9.1 + i * 1.4, 0.055, 6, 96), new THREE.MeshBasicMaterial({ color: 0x4c9cff, transparent: true, opacity: 0.48 - i * 0.1 }));
    portal.add(halo);
  }
  group.add(portal);

  // Layered, animated nebula billboards add volumetric-looking color structure without
  // the fill-rate cost of true volumetric ray marching on mobile WebGL.
  const nebulaTimeUniforms: THREE.IUniform[] = [];
  const nebulaLayers = [
    { colorA: 0x45206f, colorB: 0x9d5be8, opacity: 0.42, scale: 1, offset: 0 },
    { colorA: 0x123c69, colorB: 0x4eadd0, opacity: 0.24, scale: 0.78, offset: 2.4 },
    { colorA: 0x6a2e58, colorB: 0xd28ac0, opacity: 0.18, scale: 1.24, offset: 5.1 }
  ];
  for (const layer of nebulaLayers) {
    const uniforms = {
      nebulaTime: { value: 0 },
      nebulaColorA: { value: new THREE.Color(layer.colorA) },
      nebulaColorB: { value: new THREE.Color(layer.colorB) },
      nebulaOpacity: { value: layer.opacity },
      nebulaScale: { value: layer.scale },
      nebulaOffset: { value: layer.offset }
    };
    nebulaTimeUniforms.push(uniforms.nebulaTime);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float nebulaTime;
        uniform vec3 nebulaColorA;
        uniform vec3 nebulaColorB;
        uniform float nebulaOpacity;
        uniform float nebulaScale;
        uniform float nebulaOffset;
        varying vec2 vUv;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7)) + nebulaOffset) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec2 p = (vUv - 0.5) * vec2(3.1, 2.0) * nebulaScale;
          float n1 = noise(p * 3.0 + vec2(nebulaTime * 0.018, -nebulaTime * 0.012));
          float n2 = noise(p * 6.5 - vec2(nebulaTime * 0.011, nebulaTime * 0.016));
          float n3 = noise(p * 13.0 + nebulaOffset);
          float cloud = n1 * 0.55 + n2 * 0.3 + n3 * 0.15;
          float radial = 1.0 - smoothstep(0.18, 0.78, length((vUv - 0.5) * vec2(1.0, 1.35)));
          float density = smoothstep(0.34, 0.78, cloud) * radial;
          float filaments = smoothstep(0.48, 0.86, n2 * 0.62 + n3 * 0.38);
          vec3 color = mix(nebulaColorA, nebulaColorB, clamp(cloud * 0.82 + filaments * 0.28, 0.0, 1.0));
          gl_FragColor = vec4(color, density * nebulaOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
    const cloudLayer = new THREE.Mesh(new THREE.PlaneGeometry(116 * layer.scale, 76 * layer.scale), material);
    cloudLayer.position.set(95 + layer.offset * 0.35, layer.offset * 0.18, -65 - layer.offset * 0.4);
    cloudLayer.rotation.y = 0.55 + layer.offset * 0.025;
    cloudLayer.rotation.z = layer.offset * 0.012;
    cloudLayer.renderOrder = -2;
    group.add(cloudLayer);
  }

  const nebulaGeometry = new THREE.BufferGeometry();
  const nebulaPositions = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 18 + Math.random() * 45;
    nebulaPositions[i * 3] = 95 + Math.cos(a) * r;
    nebulaPositions[i * 3 + 1] = (Math.random() - 0.5) * 25;
    nebulaPositions[i * 3 + 2] = -65 + Math.sin(a) * r;
  }
  nebulaGeometry.setAttribute('position', new THREE.BufferAttribute(nebulaPositions, 3));
  const nebula = new THREE.Points(nebulaGeometry, new THREE.PointsMaterial({ color: 0x8b5bda, size: 2.2, transparent: true, opacity: 0.22, sizeAttenuation: true }));
  group.add(nebula);

  return {
    group,
    destinations,
    update: (time: number) => {
      planets.forEach((planet, index) => {
        planet.rotation.y += 0.0008 + index * 0.00015;
        if (planetSpecs[index].name === 'EARTH') {
          planet.traverse(object => {
            if (object instanceof THREE.Mesh && object.name === 'EARTH · ANIMATED CLOUD DECK' && object.material instanceof THREE.ShaderMaterial) {
              object.material.uniforms.cloudTime.value = time;
              object.rotation.y = time * 0.0011;
            }
          });
        }
        planet.position.z = Math.sin(time * (0.08 / (index + 1)) + index) * (planetSpecs[index].distance * 0.025);
      });
      deepSpaceObjects.forEach((object, index) => { object.rotation.y = time * (0.006 + index * 0.001); });
      systemOrbiters.forEach((orbiter, index) => {
        const angle = orbiter.angle + time * orbiter.speed;
        orbiter.planet.position.set(orbiter.system + Math.cos(angle) * orbiter.orbit, Math.sin(time * 0.22 + index) * 0.35, Math.sin(angle) * orbiter.orbit);
        orbiter.planet.rotation.y = time * (0.12 + index * 0.006);
      });
      blackHole.rotation.y = time * 0.045;
      disk.rotation.z = time * 0.12;
      diskMaterial.uniforms.diskTime.value = time;
      nebulaTimeUniforms.forEach(uniform => { uniform.value = time; });
      portal.rotation.z = Math.sin(time * 0.7) * 0.08;
      portalMaterial.uniforms.portalTime.value = time;
      portal.children.forEach((child, index) => { if (index > 1) child.rotation.z = time * (0.12 + index * 0.04); });
      stars.rotation.y = time * 0.0015;
      distantStars.rotation.y = -time * 0.00042;
      distantStars.rotation.x = Math.sin(time * 0.025) * 0.008;
      nearStars.rotation.y = time * 0.0028;
      nearStars.rotation.x = Math.sin(time * 0.04) * 0.012;
    }
  };
}
