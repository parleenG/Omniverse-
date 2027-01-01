import * as THREE from 'three';

export type StationModuleId = 'CORE' | 'FUEL_DEPOT' | 'REPAIR_BAY' | 'CARGO_VAULT' | 'SCIENCE_LAB';
export type StationModuleCounts = Record<StationModuleId, number>;

export interface StationModuleDefinition {
  id: StationModuleId;
  name: string;
  description: string;
  cost: Partial<Record<'alloy' | 'crystal' | 'polymer' | 'energyCell' | 'xenocrystal' | 'isotope' | 'biofibre', number>>;
  service: string;
}

export const STATION_MODULES: readonly StationModuleDefinition[] = [
  { id: 'CORE', name: 'ORBITAL COMMAND CORE', description: 'Establishes your first permanent orbital outpost and docking beacon.', cost: { alloy: 20, crystal: 12, polymer: 14, energyCell: 8 }, service: 'Station access and docking' },
  { id: 'FUEL_DEPOT', name: 'FUEL DEPOT', description: 'Stores refined propellant for expedition refuelling.', cost: { alloy: 12, crystal: 4, polymer: 8, energyCell: 6 }, service: 'Refuel +50 for 2 energy cells' },
  { id: 'REPAIR_BAY', name: 'REPAIR BAY', description: 'Repairs ship hull and environmental suit between expeditions.', cost: { alloy: 14, crystal: 6, polymer: 10, energyCell: 4 }, service: 'Restore hull and suit integrity' },
  { id: 'CARGO_VAULT', name: 'CARGO VAULT', description: 'Adds secure storage for rare planetary resources.', cost: { alloy: 16, crystal: 4, polymer: 14, energyCell: 4 }, service: 'Store and retrieve rare resources' },
  { id: 'SCIENCE_LAB', name: 'SCIENCE LAB', description: 'Analyses stored samples to advance civilization research.', cost: { alloy: 10, crystal: 12, polymer: 6, energyCell: 8, isotope: 4 }, service: 'Convert samples into research' }
] as const;

export function getStationModule(id: StationModuleId): StationModuleDefinition {
  return STATION_MODULES.find(module => module.id === id)!;
}

export function createOrbitalStation(modules: StationModuleCounts): THREE.Group {
  const root = new THREE.Group();
  root.name = 'PLAYER ORBITAL STATION';
  const hull = new THREE.MeshStandardMaterial({ color: 0x718d9d, metalness: 0.82, roughness: 0.32 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x9edbd7, metalness: 0.64, roughness: 0.28, emissive: 0x174c54, emissiveIntensity: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c2e40, metalness: 0.72, roughness: 0.42 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(2.2, 18, 14), hull);
  core.castShadow = true; root.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.34, 8, 48), hull);
  ring.rotation.x = Math.PI / 2.5; root.add(ring);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.12, 6, 40), trim);
  innerRing.rotation.x = Math.PI / 2.5; root.add(innerRing);
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), new THREE.MeshBasicMaterial({ color: 0x83f4dc }));
  beacon.position.y = 2.4; root.add(beacon);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 3.9), dark);
    spoke.position.set(Math.cos(angle) * 2.9, 0, Math.sin(angle) * 2.9);
    spoke.rotation.y = -angle; root.add(spoke);
    const dock = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 1.8), hull);
    dock.position.set(Math.cos(angle) * 5.3, 0, Math.sin(angle) * 5.3);
    dock.rotation.y = -angle; dock.castShadow = true; root.add(dock);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0x65e5c8 }));
    light.position.set(Math.cos(angle) * 6.25, 0.55, Math.sin(angle) * 6.25); root.add(light);
  }
  const modulePositions: Record<Exclude<StationModuleId, 'CORE'>, THREE.Vector3> = {
    FUEL_DEPOT: new THREE.Vector3(0, 0, 7.2),
    REPAIR_BAY: new THREE.Vector3(7.2, 0, 0),
    CARGO_VAULT: new THREE.Vector3(0, 0, -7.2),
    SCIENCE_LAB: new THREE.Vector3(-7.2, 0, 0)
  };
  for (const id of ['FUEL_DEPOT', 'REPAIR_BAY', 'CARGO_VAULT', 'SCIENCE_LAB'] as const) {
    if (modules[id] < 1) continue;
    const position = modulePositions[id];
    const module = new THREE.Mesh(
      id === 'SCIENCE_LAB' ? new THREE.SphereGeometry(1.35, 12, 10) : new THREE.BoxGeometry(2.8, 1.6, 2.8),
      id === 'SCIENCE_LAB' ? trim : hull
    );
    module.position.copy(position); module.castShadow = true; root.add(module);
    const solar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 1.3), trim);
    solar.position.copy(position).add(new THREE.Vector3(0, 1.2, 0)); root.add(solar);
  }
  root.scale.setScalar(0.9);
  return root;
}
