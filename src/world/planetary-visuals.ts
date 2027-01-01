import * as THREE from 'three';

export interface PlanetaryVisualLayers {
  group: THREE.Group;
  update: (deltaSeconds: number) => void;
}

const atmosphereColors: Record<string, number> = {
  EARTH: 0x55b9ff,
  VENUS: 0xe7a45c,
  TITAN: 0xd69a50,
  MARS: 0xd97852,
  EUROPA: 0x8ed9ed,
  ENCELADUS: 0xa8e9ff,
  'TRAPPIST-1E': 0x6bb7a5,
  'KEPLER-186F': 0x83a8dc
};

const cloudWorlds = new Set(['EARTH', 'VENUS', 'TITAN', 'TRAPPIST-1E', 'KEPLER-186F', 'NOVA PRIME', 'AURELIA']);

export function createPlanetaryVisualLayers(
  worldName: string,
  surfaceRadius: number,
  biome: string
): PlanetaryVisualLayers {
  const group = new THREE.Group();
  group.name = worldName + ' ATMOSPHERE AND CLOUD LAYERS';
  const color = new THREE.Color(atmosphereColors[worldName] ?? (
    biome.includes('ICE') || biome.includes('FROZEN') ? 0x8bcfe8 :
    biome.includes('VOLCANIC') ? 0xe7774c :
    biome.includes('FOREST') ? 0x75c5a1 : 0x9c9edc
  ));
  const atmosphereMaterial = new THREE.ShaderMaterial({
    uniforms: { atmosphereColor: { value: color }, atmospherePower: { value: 2.25 }, atmosphereOpacity: { value: 0.72 } },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vViewDirection;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDirection = normalize(cameraPosition - worldPosition.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 atmosphereColor;
      uniform float atmospherePower;
      uniform float atmosphereOpacity;
      varying vec3 vWorldNormal;
      varying vec3 vViewDirection;
      void main() {
        float rim = pow(1.0 - max(dot(normalize(vWorldNormal), normalize(vViewDirection)), 0.0), atmospherePower);
        float alpha = smoothstep(0.08, 0.92, rim) * atmosphereOpacity;
        gl_FragColor = vec4(atmosphereColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending
  });
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(surfaceRadius * 1.095, 48, 32),
    atmosphereMaterial
  );
  atmosphere.name = 'FRESNEL PLANETARY ATMOSPHERE';
  atmosphere.renderOrder = 5;
  group.add(atmosphere);

  if (cloudWorlds.has(worldName)) {
    const cloudMaterial = new THREE.ShaderMaterial({
      uniforms: {
        cloudTint: { value: new THREE.Color(worldName === 'VENUS' ? 0xe7c49a : 0xe8f4f6) },
        cloudOpacity: { value: worldName === 'VENUS' ? 0.19 : 0.14 },
        cloudTime: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 cloudTint;
        uniform float cloudOpacity;
        uniform float cloudTime;
        varying vec2 vUv;
        varying vec3 vNormal;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec2 p = vec2(vUv.x * 18.0 + cloudTime * 0.012, vUv.y * 9.0);
          float broad = noise(p);
          float detail = noise(p * 2.1 + vec2(4.7, 8.2));
          float density = smoothstep(0.54, 0.76, broad * 0.72 + detail * 0.28);
          float limb = 0.55 + 0.45 * abs(vNormal.y);
          float alpha = density * cloudOpacity * limb;
          gl_FragColor = vec4(cloudTint, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide
    });
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(surfaceRadius * 1.035, 48, 32),
      cloudMaterial
    );
    clouds.name = 'PROCEDURAL CLOUD DECK';
    clouds.renderOrder = 4;
    group.add(clouds);
  }

  return {
    group,
    update(deltaSeconds: number) {
      const safeDelta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(deltaSeconds, 0.1)) : 0;
      group.children.forEach(layer => {
        const material = (layer as THREE.Mesh).material;
        if (material instanceof THREE.ShaderMaterial && material.uniforms.cloudTime) {
          material.uniforms.cloudTime.value += safeDelta;
        }
      });
    }
  };
}
