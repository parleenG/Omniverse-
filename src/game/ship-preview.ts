import * as THREE from 'three';
import type { ShipBlueprint } from './ship-blueprints';

export function createBlueprintPreview(blueprint: ShipBlueprint): THREE.Group {
  const root = new THREE.Group();
  root.name = 'SHIP BLUEPRINT PREVIEW · ' + blueprint.name;
  const hullMaterial = new THREE.MeshStandardMaterial({ color: blueprint.accent, metalness: 0.76, roughness: 0.28 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xa9d8e4, metalness: 0.68, roughness: 0.26, emissive: blueprint.accent, emissiveIntensity: 0.12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x253b4b, metalness: 0.84, roughness: 0.34 });
  const hull = new THREE.Mesh(
    blueprint.hull === 'SCOUT' ? new THREE.ConeGeometry(0.68, 3.8, 9)
      : blueprint.hull === 'HAULER' ? new THREE.BoxGeometry(3.8, 1.05, 2)
      : new THREE.CapsuleGeometry(0.72, 3.3, 5, 10),
    hullMaterial
  );
  hull.rotation.z = blueprint.hull === 'SCOUT' ? -Math.PI / 2 : blueprint.hull === 'EXPLORER' ? Math.PI / 2 : 0;
  hull.castShadow = true;
  root.add(hull);
  const family = blueprint.family;
  if (family === 'SCOUT' || family === 'INTERCEPTOR') {
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.4), trim);
      wing.position.set(0, 0, side * 1.15); root.add(wing);
    }
  } else if (family === 'INDUSTRIAL' || blueprint.hull === 'HAULER') {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.85), dark);
      pod.position.set(-0.25, -0.12, side * 1.55); root.add(pod);
    }
  } else if (family === 'RESEARCH') {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 8), dark);
    mast.position.y = 0.9; root.add(mast);
    const dish = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 24), trim);
    dish.position.y = 1.7; dish.rotation.x = Math.PI / 2; root.add(dish);
  } else if (family === 'DEEP SPACE' || family === 'ADVANCED EXPLORATION' || family === 'INTERSTELLAR') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(family === 'INTERSTELLAR' ? 2.25 : 1.8, 0.09, 8, 40), trim);
    ring.rotation.y = Math.PI / 2; root.add(ring);
    for (const side of [-1, 1]) {
      const array = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 0.95), trim);
      array.position.set(-0.25, 0.42, side * 2.2); root.add(array);
    }
  } else if (family === 'DEFENCE') {
    for (const side of [-1, 1]) {
      const armour = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.45, 0.42), dark);
      armour.position.set(0, 0.1, side * 1.15); root.add(armour);
    }
  } else if (family === 'COLONY') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.2, 8, 36), trim);
    ring.rotation.y = Math.PI / 2; root.add(ring);
    for (const side of [-1, 1]) {
      const habitat = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.4, 12), dark);
      habitat.rotation.z = Math.PI / 2; habitat.position.set(-0.2, 0.55, side * 1.8); root.add(habitat);
    }
  } else if (family === 'CONSTRUCTION') {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 1.0), dark);
      pod.position.set(-0.2, -0.25, side * 1.7); root.add(pod);
      const crane = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 0.16), trim);
      crane.position.set(-1.2, 1.1, side * 1.8); root.add(crane);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.14), trim);
      boom.position.set(-0.3, 2.15, side * 1.8); root.add(boom);
    }
  }
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0x62cce0, metalness: 0.16, roughness: 0.12, transmission: 0.18, transparent: true, opacity: 0.9 }));
  cockpit.position.x = 1.75; root.add(cockpit);
  for (const side of [-1, 1]) {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.2, 12), dark);
    engine.rotation.z = Math.PI / 2; engine.position.set(-1.75, 0, side * 0.68); root.add(engine);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: blueprint.accent }));
    glow.position.set(-2.42, 0, side * 0.68); root.add(glow);
  }
  root.scale.setScalar(0.72);
  return root;
}
