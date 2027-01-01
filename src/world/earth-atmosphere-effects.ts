import * as THREE from 'three';
import type { EarthQualityProfile } from './earth-quality.ts';

type ParticleState = {
  positions: Float32Array;
  velocities: Float32Array;
  phases: Float32Array;
  bounds: THREE.Vector3;
};

export type EarthAtmosphereEffects = {
  group: THREE.Group;
  particles: THREE.Points;
  shafts: THREE.Mesh[];
  state: ParticleState;
};

/** Adds a bounded, deterministic pollen field and subtle art-directed sun shafts. */
export function createEarthAtmosphereEffects(
  parent: THREE.Group,
  quality?: EarthQualityProfile
): EarthAtmosphereEffects {
  const count = quality?.foliageInstances
    ? Math.max(48, Math.min(240, Math.round(quality.foliageInstances * 0.28)))
    : 112;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const fract = (value: number) => value - Math.floor(value);
  for (let i = 0; i < count; i += 1) {
    const seed = i + 1;
    positions[i * 3] = (fract(Math.sin(seed * 12.9898) * 43758.5453) - 0.5) * 150;
    positions[i * 3 + 1] = 1.2 + fract(Math.sin(seed * 78.233) * 19341.17) * 15;
    positions[i * 3 + 2] = (fract(Math.sin(seed * 39.425) * 9137.13) - 0.5) * 120;
    velocities[i * 3] = 0.08 + fract(Math.sin(seed * 5.17) * 317.7) * 0.16;
    velocities[i * 3 + 1] = 0.012 + fract(Math.sin(seed * 8.91) * 127.1) * 0.035;
    velocities[i * 3 + 2] = (fract(Math.sin(seed * 3.71) * 91.7) - 0.5) * 0.06;
    phases[i] = seed * 0.73;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 110);
  const material = new THREE.PointsMaterial({
    color: 0xe8d9a6,
    size: 0.075,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const particles = new THREE.Points(geometry, material);
  particles.name = 'EARTH ATMOSPHERE · FLOATING POLLEN';
  particles.frustumCulled = false;

  const shafts: THREE.Mesh[] = [];
  const shaftMaterial = new THREE.MeshBasicMaterial({
    color: 0xffe3ad,
    transparent: true,
    opacity: 0.045,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  for (let i = 0; i < 3; i += 1) {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32 + i * 0.08, 3.2 + i * 0.7, 22, 12, 1, true),
      shaftMaterial.clone()
    );
    shaft.name = `EARTH ATMOSPHERE · SUN SHAFT ${i + 1}`;
    shaft.position.set(-24 + i * 17, 12, -34 - i * 9);
    shaft.rotation.set(0.12, 0, -0.24 + i * 0.09);
    shaft.renderOrder = 2;
    shaft.frustumCulled = false;
    shafts.push(shaft);
  }

  const group = new THREE.Group();
  group.name = 'EARTH ATMOSPHERIC PARTICLES AND LIGHT SHAFTS';
  group.add(particles, ...shafts);
  parent.add(group);
  return {
    group,
    particles,
    shafts,
    state: { positions, velocities, phases, bounds: new THREE.Vector3(75, 18, 60) }
  };
}

/** Integrates pollen on the CPU using one dynamic position buffer and one draw call. */
export function updateEarthAtmosphereEffects(
  effects: EarthAtmosphereEffects,
  deltaSeconds: number,
  elapsedSeconds: number
): void {
  const dt = Number.isFinite(deltaSeconds) ? THREE.MathUtils.clamp(deltaSeconds, 0, 0.04) : 0;
  const time = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  const { positions, velocities, phases, bounds } = effects.state;
  for (let i = 0; i < phases.length; i += 1) {
    const index = i * 3;
    const phase = phases[i];
    positions[index] += (velocities[index] + Math.sin(time * 0.24 + phase) * 0.035) * dt;
    positions[index + 1] += (velocities[index + 1] + Math.sin(time * 0.4 + phase) * 0.012) * dt;
    positions[index + 2] += (velocities[index + 2] + Math.cos(time * 0.2 + phase) * 0.025) * dt;
    if (positions[index] > bounds.x) positions[index] = -bounds.x;
    if (positions[index + 1] > bounds.y) positions[index + 1] = 0.5;
    if (positions[index + 2] > bounds.z) positions[index + 2] = -bounds.z;
    if (positions[index + 2] < -bounds.z) positions[index + 2] = bounds.z;
  }
  const position = effects.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
  position.needsUpdate = true;
  for (let i = 0; i < effects.shafts.length; i += 1) {
    const material = effects.shafts[i].material as THREE.MeshBasicMaterial;
    material.opacity = 0.028 + (Math.sin(time * 0.18 + i * 1.7) + 1) * 0.009;
  }
}
