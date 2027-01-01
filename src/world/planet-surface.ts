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

export function createPlanetSurface(name: string, biome: PlanetBiome, radius = 14) {
  const root = new THREE.Group();
  root.name = name + ' SURFACE';
  const geometry = new THREE.SphereGeometry(radius, 112, 80);
  const positions = geometry.attributes.position;
  const colors: number[] = [];
  const palette = biomePalette[biome][0].map(c => new THREE.Color(c));
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const n = hash(Math.round(x * 1.7), Math.round(y * 1.7), Math.round(z * 1.7), name.length);
    const ridge = Math.sin(x * 0.43 + z * 0.31) * Math.cos(y * 0.52 - z * 0.21);
    const height = (n - 0.5) * 0.8 + ridge * 0.24;
    const p = new THREE.Vector3(x, y, z).normalize().multiplyScalar(radius + height);
    positions.setXYZ(i, p.x, p.y, p.z);
    const t = THREE.MathUtils.clamp(0.42 + height * 0.45 + n * 0.18, 0, 1);
    color.copy(palette[0]).lerp(palette[1], t < 0.55 ? t / 0.55 : 1).lerp(palette[2], Math.max(0, (t - 0.55) / 0.45) * 0.55);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const surface = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 }));
  surface.name = 'PROCEDURAL BIOME TERRAIN';
  surface.receiveShadow = true;
  root.add(surface);

  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.025, 64, 48), new THREE.MeshBasicMaterial({ color: palette[2], transparent: true, opacity: 0.075, side: THREE.BackSide, depthWrite: false }));
  root.add(atmosphere);

  const resourceColors = [0x9deaff, 0xe4b66b, 0x9bdf9b];
  for (let i = 0; i < 22; i++) {
    const lat = -1.15 + hash(i, 2, 1, name.length) * 2.3;
    const lon = hash(i, 7, 3, name.length) * Math.PI * 2;
    const normal = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    const node = new THREE.Group();
    node.position.copy(normal).multiplyScalar(radius + 0.9);
    node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.34 + (i % 3) * 0.1, 1), new THREE.MeshStandardMaterial({ color: resourceColors[i % 3], emissive: resourceColors[i % 3], emissiveIntensity: 0.55, metalness: 0.3, roughness: 0.28 }));
    node.add(crystal);
    node.userData.resource = ['xenocrystal', 'isotope', 'biofibre'][i % 3];
    node.userData.collected = false;
    root.add(node);
  }
  return { group: root, radius, biome };
}
