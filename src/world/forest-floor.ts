import * as THREE from 'three';
import type { EarthQualityProfile } from './earth-quality.ts';
import { heightAt } from './terrain.ts';

const fract = (n: number) => n - Math.floor(n);
function hash(x: number, z: number): number {
  return fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
}

type ScatterPoint = { x: number; y: number; z: number; scale: number; rotation: number };

function placements(count: number, step: number, minHeight: number, maxHeight: number): ScatterPoint[] {
  const candidates: Array<ScatterPoint & { priority: number }> = [];
  for (let x = -196; x <= 196; x += step) {
    for (let z = -196; z <= 196; z += step) {
      const px = x + (hash(x, z) - 0.5) * step * 0.82;
      const pz = z + (hash(z, x) - 0.5) * step * 0.82;
      const y = heightAt(px, pz);
      if (y < minHeight || y > maxHeight || Math.abs(px + pz * 0.22) < 36) continue;
      if (hash(px + 13, pz - 29) < 0.3) continue;
      candidates.push({
        x: px, y, z: pz,
        scale: 0.65 + hash(px + 7, pz + 3) * 0.8,
        rotation: hash(px - 11, pz + 17) * Math.PI * 2,
        priority: hash(px + 31, pz - 43)
      });
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  return candidates.slice(0, count);
}

function createGrassGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let blade = 0; blade < 5; blade++) {
    const angle = blade * Math.PI * 0.4;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const width = 0.055 + (blade % 2) * 0.018;
    const height = 0.42 + (blade % 3) * 0.13;
    const base = positions.length / 3;
    for (let segment = 0; segment <= 3; segment++) {
      const t = segment / 3;
      const half = width * (1 - t) * 0.5;
      const bend = t * t * 0.16;
      const cx = dx * bend, cz = dz * bend;
      positions.push(cx - dz * half, height * t, cz + dx * half);
      positions.push(cx + dz * half, height * t, cz - dx * half);
      uvs.push(0, t, 1, t);
    }
    for (let segment = 0; segment < 3; segment++) {
      const a = base + segment * 2;
      positions.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const vertexPositions: number[] = [];
  // Expand indexed blade strips into triangles for a compact, valid BufferGeometry.
  for (let i = 0; i < positions.length; i += 3) vertexPositions.push(positions[i], positions[i + 1], positions[i + 2]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertexPositions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createFernGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const addTriangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let frond = 0; frond < 7; frond++) {
    const angle = frond / 7 * Math.PI * 2;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const length = 0.65 + (frond % 3) * 0.12;
    const start = new THREE.Vector3(0, 0.04, 0);
    const end = new THREE.Vector3(dx * length, 0.3 + (frond % 2) * 0.1, dz * length);
    addTriangle(start, end, new THREE.Vector3(-dz * 0.035, 0.06, dx * 0.035));
    for (let leaflet = 1; leaflet <= 5; leaflet++) {
      const t = leaflet / 6;
      const center = start.clone().lerp(end, t);
      const side = new THREE.Vector3(-dz, 0.12, dx).multiplyScalar(0.15 * (1 - t * 0.45));
      const tip = center.clone().add(side);
      const root = center.clone().add(new THREE.Vector3(dx, 0.02, dz).multiplyScalar(0.06));
      addTriangle(center, tip, root);
      addTriangle(center, root, center.clone().sub(side));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeInstanced(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  points: ScatterPoint[],
  name: string,
  yOffset = 0
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, points.length);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  points.forEach((point, index) => {
    dummy.position.set(point.x, point.y + yOffset, point.z);
    dummy.rotation.set(0, point.rotation, 0);
    dummy.scale.setScalar(point.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    if (mesh.instanceColor === null) {
      mesh.setColorAt(index, new THREE.Color().setHSL(0.25 + hash(point.x, point.z) * 0.12, 0.28, 0.24 + hash(point.z, point.x) * 0.16));
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Adds four instanced forest-floor layers. Each layer is one draw call, uses
 * deterministic placement and stays within a bounded mobile instance budget.
 */
export function createForestFloorScatter(parent: THREE.Group, quality?: EarthQualityProfile): THREE.Group {
  const factor = quality?.foliageInstances ? Math.min(1, quality.foliageInstances / 420) : 1;
  const floor = new THREE.Group();
  floor.name = 'EARTH FOREST FLOOR SCATTER';
  const grassCount = Math.round(760 * factor);
  const fernCount = Math.round(170 * factor);
  const rockCount = Math.round(145 * factor);
  const logCount = Math.round(34 * factor);

  const grassMaterial = new THREE.MeshStandardMaterial({ color: 0x78904b, roughness: 0.96, side: THREE.DoubleSide });
  const grass = makeInstanced(createGrassGeometry(), grassMaterial, placements(grassCount, 5, 0.5, 24), 'Forest floor · grass clumps', 0.015);
  grassMaterial.userData.windTime = 0;
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uFloorWindTime = { value: grassMaterial.userData.windTime as number };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFloorWindTime;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float floorPhase = instanceMatrix[3].x * 0.07 + instanceMatrix[3].z * 0.05;
      transformed.x += sin(uFloorWindTime * 1.4 + floorPhase + position.y * 2.0) * 0.055 * position.y;
      transformed.z += cos(uFloorWindTime * 1.1 + floorPhase) * 0.025 * position.y;`);
    grassMaterial.userData.windUniform = shader.uniforms.uFloorWindTime;
  };

  const fernMaterial = new THREE.MeshStandardMaterial({ color: 0x3d7049, roughness: 0.94, side: THREE.DoubleSide });
  const ferns = makeInstanced(createFernGeometry(), fernMaterial, placements(fernCount, 11, 0.5, 18), 'Forest floor · fern clusters', 0.025);

  const rockGeometry = new THREE.IcosahedronGeometry(1, 1);
  const rockPosition = rockGeometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < rockPosition.count; i++) {
    const factorNoise = 0.78 + hash(i * 3.1, i * 7.7) * 0.42;
    rockPosition.setXYZ(i, rockPosition.getX(i) * factorNoise, rockPosition.getY(i) * factorNoise, rockPosition.getZ(i) * factorNoise);
  }
  rockGeometry.computeVertexNormals();
  const rocks = makeInstanced(
    rockGeometry,
    new THREE.MeshStandardMaterial({ color: 0x77766c, roughness: 0.98 }),
    placements(rockCount, 9, 0.2, 30).map((p) => ({ ...p, scale: p.scale * 0.32 })),
    'Forest floor · scattered stones',
    0.12
  );

  const logGeometry = new THREE.CylinderGeometry(0.16, 0.2, 1.8, 7, 1);
  logGeometry.rotateZ(Math.PI / 2);
  const logs = makeInstanced(
    logGeometry,
    new THREE.MeshStandardMaterial({ color: 0x59412e, roughness: 1 }),
    placements(logCount, 24, 1, 22).map((p) => ({ ...p, scale: p.scale * 0.9 })),
    'Forest floor · fallen timber',
    0.18
  );
  floor.add(grass, ferns, rocks, logs);
  parent.add(floor);
  return floor;
}

/** Advances the grass vertex shader without per-instance CPU work. */
export function updateForestFloorWind(floor: THREE.Object3D, elapsedSeconds: number): void {
  const time = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  floor.traverse((object) => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    const material = object.material;
    if (!(material instanceof THREE.MeshStandardMaterial)) return;
    material.userData.windTime = time;
    const uniform = material.userData.windUniform as { value: number } | undefined;
    if (uniform) uniform.value = time;
  });
}
