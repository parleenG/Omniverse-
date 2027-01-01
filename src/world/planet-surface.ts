import * as THREE from 'three';

export type PlanetBiome = 'LUNAR HIGHLANDS' | 'FROZEN OCEAN' | 'METHANE TUNDRA' | 'VOLCANIC BADLANDS' | 'ALIEN FOREST' | 'TWILIGHT PLAINS' | 'RED DESERT' | 'ICE SHELF';

const biomePalette: Record<PlanetBiome, [number, number, number][]> = {
  'LUNAR HIGHLANDS': [[0x514e4b,0x8b8984,0xc7c5bd]],
  'FROZEN OCEAN': [[0x173e55,0x70b8ca,0xd9f4ef]],
  'METHANE TUNDRA': [[0x473b30,0x9d7848,0xd4b779]],
  'VOLCANIC BADLANDS': [[0x301c20,0x9b3d2a,0xf18b43]],
  'ALIEN FOREST': [[0x173d36,0x397b61,0x9bbd75]],
  'TWILIGHT PLAINS': [[0x302b55,0x71639a,0xc7a2b8]],
  'RED DESERT': [[0x603327,0xb96542,0xdba36b]],
  'ICE SHELF': [[0x557f9c,0xa8d5e5,0xf0fbff]]
};

function hash(x: number, y: number, z: number, seed: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return n - Math.floor(n);
}

const biomeDetailMaps = new Map<PlanetBiome, { normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture }>();

function createBiomeDetailMaps(biome: PlanetBiome, seed: number) {
  const cached = biomeDetailMaps.get(biome);
  if (cached) return cached;
  const size = 256;
  const normalPixels = new Uint8Array(size * size * 4);
  const roughnessPixels = new Uint8Array(size * size * 4);
  const heightAt = (u: number, v: number) => {
    const broad = hash(Math.floor(u * 18), Math.floor(v * 18), 0, seed + 301);
    const medium = hash(Math.floor(u * 47), Math.floor(v * 47), 0, seed + 509);
    const fine = hash(Math.floor(u * 113), Math.floor(v * 113), 0, seed + 701);
    const ridge = biome === 'VOLCANIC BADLANDS' ? Math.abs(Math.sin(u * 41 + Math.sin(v * 17) * 2)) : 0;
    const fissure = biome === 'ICE SHELF' || biome === 'FROZEN OCEAN' ? Math.pow(Math.max(0, Math.sin(u * 23 + v * 31)), 9) : 0;
    return broad * 0.48 + medium * 0.32 + fine * 0.2 + ridge * 0.18 + fissure * 0.14;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const left = heightAt(u - 1 / size, v), right = heightAt(u + 1 / size, v);
      const down = heightAt(u, v - 1 / size), up = heightAt(u, v + 1 / size);
      const nx = (left - right) * 2.4;
      const ny = (down - up) * 2.4;
      const length = Math.sqrt(nx * nx + ny * ny + 1);
      const index = (y * size + x) * 4;
      normalPixels[index] = Math.round((nx / length * 0.5 + 0.5) * 255);
      normalPixels[index + 1] = Math.round((ny / length * 0.5 + 0.5) * 255);
      normalPixels[index + 2] = Math.round((1 / length * 0.5 + 0.5) * 255);
      normalPixels[index + 3] = 255;
      const roughness = biome === 'FROZEN OCEAN' || biome === 'ICE SHELF'
        ? 0.2 + heightAt(u, v) * 0.28
        : biome === 'VOLCANIC BADLANDS' ? 0.72 + heightAt(u, v) * 0.25 : 0.76 + heightAt(u, v) * 0.2;
      roughnessPixels[index] = roughnessPixels[index + 1] = roughnessPixels[index + 2] = Math.round(THREE.MathUtils.clamp(roughness, 0, 1) * 255);
      roughnessPixels[index + 3] = 255;
    }
  }
  const normalMap = new THREE.DataTexture(normalPixels, size, size, THREE.RGBAFormat);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.needsUpdate = true;
  const roughnessMap = new THREE.DataTexture(roughnessPixels, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.needsUpdate = true;
  const maps = { normalMap, roughnessMap };
  biomeDetailMaps.set(biome, maps);
  return maps;
}

type ElevationSampler = (direction: THREE.Vector3) => number;
const elevationSamplers = new Map<string, ElevationSampler>();

function createElevationSampler(biome: PlanetBiome, seed: number): ElevationSampler {
  const craterSeeds = Array.from({ length: 9 }, (_, i) => {
    const lat = -1.2 + hash(i, 3, 7, seed) * 2.4;
    const lon = hash(i, 11, 5, seed) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
  });
  return (direction: THREE.Vector3) => {
    const broad = hash(Math.round(direction.x * 18), Math.round(direction.y * 18), Math.round(direction.z * 18), seed);
    const detail = hash(Math.round(direction.x * 57), Math.round(direction.y * 57), Math.round(direction.z * 57), seed + 13);
    const ridgeWave = Math.sin(direction.x * 19 + direction.z * 13) * Math.cos(direction.y * 21 - direction.z * 9);
    let elevation = (broad - 0.5) * 1.55 + (detail - 0.5) * 0.28 + Math.abs(ridgeWave) * 0.38;
    if (biome === 'LUNAR HIGHLANDS') {
      for (const crater of craterSeeds) {
        const angularDistance = Math.acos(THREE.MathUtils.clamp(direction.dot(crater), -1, 1));
        elevation += -Math.exp(-Math.pow(angularDistance / 0.12, 2)) * 0.9;
        elevation += Math.exp(-Math.pow((angularDistance - 0.145) / 0.025, 2)) * 0.24;
      }
    }
    if (biome === 'VOLCANIC BADLANDS') elevation += Math.pow(Math.max(0, Math.sin(direction.x * 31 + direction.z * 27)), 5) * 0.48;
    if (biome === 'FROZEN OCEAN' || biome === 'ICE SHELF') elevation += Math.sin(direction.x * 44 + direction.y * 17) * Math.cos(direction.z * 39) * 0.09;
    return elevation;
  };
}

export function samplePlanetSurfaceRadius(name: string, biome: PlanetBiome, direction: THREE.Vector3, radius = 14) {
  const seed = name.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const key = name + ':' + biome;
  let sampler = elevationSamplers.get(key);
  if (!sampler) { sampler = createElevationSampler(biome, seed); elevationSamplers.set(key, sampler); }
  return radius + sampler(direction.clone().normalize());
}

export function createPlanetSurface(name: string, biome: PlanetBiome, radius = 14) {
  const root = new THREE.Group();
  root.name = name + ' SURFACE';
  const palette = biomePalette[biome][0].map(c => new THREE.Color(c));
  const color = new THREE.Color();
  const seed = name.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const sampleElevation = createElevationSampler(biome, seed);
  const detailMaps = createBiomeDetailMaps(biome, seed);
  const icy = biome === 'FROZEN OCEAN' || biome === 'ICE SHELF';
  const terrainMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: icy ? 0.42 : biome === 'VOLCANIC BADLANDS' ? 0.9 : 0.82,
    metalness: icy ? 0.06 : 0.02,
    normalMap: detailMaps.normalMap,
    normalScale: new THREE.Vector2(icy ? 0.34 : 0.52, icy ? 0.34 : 0.52),
    roughnessMap: detailMaps.roughnessMap,
    clearcoat: icy ? 0.48 : biome === 'VOLCANIC BADLANDS' ? 0.04 : 0.12,
    clearcoatRoughness: icy ? 0.2 : 0.78
  });
  // Eight spherical terrain cells receive independent bounds. Three.js can skip cells
  // outside the camera frustum while the complete planet and its gameplay state remain active.
  const longitudeChunks = 4;
  const latitudeChunks = 2;
  for (let row = 0; row < latitudeChunks; row++) {
    for (let column = 0; column < longitudeChunks; column++) {
      const geometry = new THREE.SphereGeometry(
        radius, 48, 68,
        column * Math.PI * 2 / longitudeChunks, Math.PI * 2 / longitudeChunks,
        row * Math.PI / latitudeChunks, Math.PI / latitudeChunks
      );
      const positions = geometry.attributes.position;
      const colors: number[] = [];
      for (let i = 0; i < positions.count; i++) {
        const direction = new THREE.Vector3(positions.getX(i), positions.getY(i), positions.getZ(i)).normalize();
        const elevation = sampleElevation(direction);
        const detail = hash(Math.round(direction.x * 57), Math.round(direction.y * 57), Math.round(direction.z * 57), seed + 13);
        const ridgeWave = Math.sin(direction.x * 19 + direction.z * 13) * Math.cos(direction.y * 21 - direction.z * 9);
        direction.multiplyScalar(radius + elevation);
        positions.setXYZ(i, direction.x, direction.y, direction.z);
        const altitude = THREE.MathUtils.clamp(0.34 + elevation * 0.42 + detail * 0.2, 0, 1);
        color.copy(palette[0]).lerp(palette[1], Math.min(1, altitude * 1.7));
        color.lerp(palette[2], Math.max(0, altitude - 0.62) * 1.25);
        if (biome === 'FROZEN OCEAN' && elevation < -0.22) color.lerp(new THREE.Color(0x123b58), 0.52);
        if (biome === 'VOLCANIC BADLANDS' && Math.abs(ridgeWave) > 0.84) color.lerp(new THREE.Color(0xff6b35), 0.34);
        if (biome === 'ALIEN FOREST' && detail > 0.76) color.lerp(new THREE.Color(0x163d31), 0.42);
        colors.push(color.r, color.g, color.b);
      }
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      const surfaceChunk = new THREE.Mesh(geometry, terrainMaterial);
      surfaceChunk.name = 'PROCEDURAL BIOME TERRAIN';
      surfaceChunk.receiveShadow = true;
      surfaceChunk.frustumCulled = true;
      root.add(surfaceChunk);
    }
  }

  if (biome === 'FROZEN OCEAN') {
    const ocean = new THREE.Mesh(
      new THREE.SphereGeometry(radius - 0.28, 96, 64),
      new THREE.MeshPhysicalMaterial({ color: 0x1a6686, roughness: 0.2, metalness: 0.08, clearcoat: 0.82, clearcoatRoughness: 0.16, transparent: true, opacity: 0.62, depthWrite: false })
    );
    ocean.name = 'SUBSURFACE FROZEN OCEAN';
    root.add(ocean);
  }

  const cloudShell = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.018, 64, 48),
    new THREE.MeshBasicMaterial({ color: biome === 'VOLCANIC BADLANDS' ? 0xc77a62 : biome === 'ALIEN FOREST' ? 0x9ad7bb : 0xd8e8ef, transparent: true, opacity: biome === 'METHANE TUNDRA' ? 0.035 : 0.055, side: THREE.BackSide, depthWrite: false })
  );
  cloudShell.name = 'HIGH ATMOSPHERE HAZE';
  root.add(cloudShell);

  const atmosphereColor = biome === 'VOLCANIC BADLANDS' ? 0xd66a43 : biome === 'ALIEN FOREST' ? 0x63c59b : biome === 'FROZEN OCEAN' || biome === 'ICE SHELF' ? 0x8bdcf3 : palette[2];
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.035, 64, 48), new THREE.MeshBasicMaterial({ color: atmosphereColor, transparent: true, opacity: 0.085, side: THREE.BackSide, depthWrite: false }));
  root.add(atmosphere);

  const featureCount = biome === 'ALIEN FOREST' ? 74 : biome === 'VOLCANIC BADLANDS' ? 42 : 54;
  const rockGeometry = new THREE.DodecahedronGeometry(0.28, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({ color: biome === 'FROZEN OCEAN' || biome === 'ICE SHELF' ? 0x9ed8e8 : biome === 'VOLCANIC BADLANDS' ? 0x59352e : 0x777b78, roughness: 0.96 });
  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, featureCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < featureCount; i++) {
    const lat = -1.25 + hash(i, 2, 1, seed + 31) * 2.5;
    const lon = hash(i, 7, 3, seed + 31) * Math.PI * 2;
    const normal = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    dummy.position.copy(normal).multiplyScalar(radius + sampleElevation(normal) + 0.1 + hash(i, 4, 2, seed) * 0.45);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    dummy.rotateY(hash(i, 8, 9, seed) * Math.PI * 2);
    const scale = 0.45 + hash(i, 5, 6, seed) * 1.5;
    dummy.scale.set(scale, scale * (0.55 + hash(i, 9, 4, seed) * 0.8), scale);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  root.add(rocks);

  if (biome === 'ALIEN FOREST') {
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.12, 1.5, 5), new THREE.MeshStandardMaterial({ color: 0x344d3d, roughness: 1 }), 48);
    const canopy = new THREE.InstancedMesh(new THREE.ConeGeometry(0.62, 1.9, 6), new THREE.MeshStandardMaterial({ color: 0x4a9b70, emissive: 0x153d2c, emissiveIntensity: 0.28, roughness: 0.88 }), 48);
    for (let i = 0; i < 48; i++) {
      const lat = -1.18 + hash(i, 12, 4, seed + 71) * 2.36;
      const lon = hash(i, 13, 5, seed + 71) * Math.PI * 2;
      const normal = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      dummy.position.copy(normal).multiplyScalar(radius + sampleElevation(normal) + 0.55);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      dummy.scale.setScalar(0.7 + hash(i, 4, 6, seed) * 0.75);
      dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
      dummy.position.copy(normal).multiplyScalar(radius + sampleElevation(normal) + 1.7);
      dummy.scale.setScalar(0.7 + hash(i, 4, 6, seed) * 0.75);
      dummy.updateMatrix(); canopy.setMatrixAt(i, dummy.matrix);
    }
    trunk.instanceMatrix.needsUpdate = true; canopy.instanceMatrix.needsUpdate = true;
    root.add(trunk, canopy);
  }

  if (biome === 'VOLCANIC BADLANDS') {
    const ventMaterial = new THREE.MeshBasicMaterial({ color: 0xff743d, transparent: true, opacity: 0.82 });
    for (let i = 0; i < 9; i++) {
      const lat = -0.95 + hash(i, 3, 5, seed + 99) * 1.9;
      const lon = hash(i, 6, 8, seed + 99) * Math.PI * 2;
      const normal = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 0.12, 8), ventMaterial);
      vent.position.copy(normal).multiplyScalar(radius + sampleElevation(normal) + 0.13);
      vent.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      root.add(vent);
    }
  }

  const resourceColors = [0x9deaff, 0xe4b66b, 0x9bdf9b];
  for (let i = 0; i < 22; i++) {
    // Resource families occupy broad latitude bands, never a single pinpoint.
    const resourceType = i % 3;
    const latitudeNoise = (hash(i, 2, 1, seed) - 0.5) * 0.52;
    const lat = resourceType === 0
      ? 0.58 + hash(i, 2, 1, seed) * 0.52 + latitudeNoise * 0.35
      : resourceType === 1
        ? -1.22 + hash(i, 2, 1, seed) * 0.34 + latitudeNoise * 0.2
        : -0.34 + hash(i, 2, 1, seed) * 0.68;
    const lon = hash(i, 7, 3, seed) * Math.PI * 2;
    const normal = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    const node = new THREE.Group();
    node.position.copy(normal).multiplyScalar(radius + sampleElevation(normal) + 0.9);
    node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.34 + (i % 3) * 0.1, 1), new THREE.MeshStandardMaterial({ color: resourceColors[i % 3], emissive: resourceColors[i % 3], emissiveIntensity: 0.55, metalness: 0.3, roughness: 0.28 }));
    node.add(crystal);
    node.userData.resource = ['xenocrystal', 'isotope', 'biofibre'][i % 3];
    node.userData.collected = false;
    root.add(node);
  }
  return { group: root, radius, biome };
}

export function createCivilizationStructure(tier: number) {
  const root = new THREE.Group();
  root.name = 'CIVILIZATION INFRASTRUCTURE · TYPE ' + tier;
  const metal = new THREE.MeshStandardMaterial({ color: 0x7897a6, metalness: 0.82, roughness: 0.28 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x64e8dc, emissive: 0x36cfc0, emissiveIntensity: 1.2, metalness: 0.35, roughness: 0.2 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x46545b, metalness: 0.3, roughness: 0.82 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.8, 0.45, 12), stone);
  base.position.y = 0.22; root.add(base);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, 2.4 + tier * 0.28, 10), metal);
  core.position.y = 1.5 + tier * 0.14; root.add(core);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.9 + tier * 0.045, 16, 12), glow);
  dome.position.y = 2.9 + tier * 0.2; root.add(dome);
  const count = Math.min(4 + tier * 2, 22);
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    const radius = 2.2 + (i % 3) * 0.55;
    const height = 0.8 + (i % 4) * 0.55 + tier * 0.12;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.18, height, 0.18), tier >= 5 ? glow : metal);
    pylon.position.set(Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius);
    pylon.rotation.y = -angle;
    root.add(pylon);
  }
  if (tier >= 2) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6 + tier * 0.12, 0.08, 8, 48), glow);
    ring.rotation.x = Math.PI / 2.8; ring.position.y = 2.2 + tier * 0.18; root.add(ring);
  }
  if (tier >= 4) {
    const array = new THREE.Mesh(new THREE.BoxGeometry(7 + tier, 0.08, 1.5), new THREE.MeshStandardMaterial({ color: 0x234f73, metalness: 0.65, roughness: 0.22 }));
    array.position.set(0, 0.7 + tier * 0.12, 4.2); root.add(array);
  }
  if (tier >= 7) {
    const crown = new THREE.Mesh(new THREE.TorusKnotGeometry(2.1, 0.12, 96, 8, 2, 5), glow);
    crown.position.y = 4.2 + tier * 0.2; root.add(crown);
  }
  root.scale.setScalar(0.72 + tier * 0.055);
  return root;
}
