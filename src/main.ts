import * as THREE from 'three';
import { createTerrain, createWater, createFoliage, heightAt } from './world/terrain';
import { MobileControls } from './game/controls';
import { createMultiverseAtlas } from './multiverse/atlas';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ab9c3);
const fog = new THREE.FogExp2(0x9ab9c3, 0.00225);
scene.fog = fog;
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1200);
camera.position.set(0, 8, 17);

const renderer = new THREE.WebGLRenderer({ antialias: innerWidth > 900, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
app.prepend(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xd5eaff, 0x35412e, 1.45);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe5bd, 3.1);
sun.position.set(-90, 125, 70);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100 });
scene.add(sun);

const earthWorld = new THREE.Group();
earthWorld.name = 'EARTH FRONTIER';
scene.add(earthWorld);
createTerrain(earthWorld);
createWater(earthWorld);
createFoliage(earthWorld);

const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.95, 5, 8), new THREE.MeshStandardMaterial({ color: 0x263c43, roughness: 0.72, metalness: 0.12 }));
const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 10), new THREE.MeshStandardMaterial({ color: 0xb5a58e, roughness: 0.8 }));
body.position.y = 1.1; body.castShadow = true; head.position.y = 2;
player.add(body, head);
player.position.set(0, heightAt(0, 0), 0);
earthWorld.add(player);

const atlas = createMultiverseAtlas();
scene.add(atlas.group);
atlas.group.visible = false;
const controls = new MobileControls();
const clock = new THREE.Clock();
let elapsed = 0;
let frames = 0;
let fpsTime = 0;
let view: 'earth' | 'cosmos' | 'portal' | 'blackhole' = 'earth';
let temporalEra = 'PRESENT';
let selectedDestination = 'EARTH';
let closeApproach = false;
let destinationTarget = new THREE.Vector3(28, 0, 0);
let destinationRadius = 18;
const fpsLabel = document.querySelector('#fps')!;
const worldLabel = document.querySelector('#world-label')!;
const loading = document.querySelector('#loading')!;
const controlHint = document.querySelector('#control-hint') as HTMLElement;
const lookHint = document.querySelector('#look-hint') as HTMLElement;

const civilizationData = [
  ['0', 'PLANETARY EMERGENCE', 'Early planetary civilization; beginning to access and distribute energy across its home world.'],
  ['I', 'PLANETARY', 'Harnesses and manages energy at planetary scale; climate and infrastructure become coordinated systems.'],
  ['II', 'STELLAR', 'Uses a substantial fraction of its star’s energy through vast orbital infrastructure.'],
  ['III', 'GALACTIC', 'Coordinates energy and engineering across a galaxy and its many star systems.'],
  ['IV', 'UNIVERSAL', 'Hypothetical civilization operating on universal scales, manipulating extreme astrophysical resources.'],
  ['V', 'MULTIVERSAL', 'Speculative capability spanning multiple universes or disconnected cosmic domains.'],
  ['VI', 'REALITY ENGINEERING', 'Fictional tier able to reshape physical laws and create controlled pocket realities.'],
  ['VII', 'COSMIC ARCHITECT', 'Fictional mastery of universe-scale structures, constants and causal frameworks.'],
  ['VIII', 'OMNIVERSAL NETWORK', 'Fictional civilization coordinating countless realities through stable dimensional networks.'],
  ['IX', 'TRANSCENDENT', 'Mythic tier beyond conventional spacetime, identity and material infrastructure.'],
  ['X', 'OMNIPOTENT HYPOTHESIS', 'Purely fictional endpoint: a civilization with effectively unlimited control over all realities.']
];
const destinationList = document.querySelector<HTMLDivElement>('#destination-list')!;
const destinationReadout = document.querySelector<HTMLDivElement>('#destination-readout')!;
const destinationTypes: Record<string, string> = { MERCURY:'ROCKY PLANET',VENUS:'VOLCANIC CLOUD WORLD',EARTH:'OCEAN PLANET',MARS:'ARID PLANET',JUPITER:'GAS GIANT',SATURN:'RINGED GAS GIANT',URANUS:'ICE GIANT',NEPTUNE:'ICE GIANT',LUNA:'EARTH MOON',PHOBOS:'MARTIAN MOON',EUROPA:'OCEAN MOON',TITAN:'HYDROCARBON MOON',ENCELADUS:'GEYSER MOON',PLUTO:'DWARF PLANET','TRAPPIST-1E':'EXOPLANET · TEMPERATE','KEPLER-186F':'EXOPLANET · ROCKY',PYROXIS:'EXOPLANET · VOLCANIC',CRYON:'EXOPLANET · ICE',VESPER:'EXOPLANET · TWILIGHT' };
atlas.destinations.forEach((planet, name) => {
  const button = document.createElement('button');
  button.innerHTML = name + '<small>' + (destinationTypes[name] || 'CELESTIAL BODY') + '</small>';
  button.addEventListener('click', () => {
    selectedDestination = name;
    closeApproach = true;
    destinationTarget.copy(planet.position);
    const mesh = planet.children[0] as THREE.Mesh;
    destinationRadius = (mesh.geometry as THREE.SphereGeometry).parameters.radius;
    destinationList.querySelectorAll('button').forEach(item => item.classList.toggle('selected', item === button));
    destinationReadout.textContent = 'NAV LOCK: ' + name + ' · CLOSE APPROACH INITIATED';
    document.querySelector('#destinations')?.classList.add('hidden');
    setView('cosmos');
  });
  destinationList.append(button);
});
const civList = document.querySelector('#civilization-list')!;
civilizationData.forEach(([level, name, description]) => {
  const row = document.createElement('div');
  row.className = 'civ-row';
  row.innerHTML = `<div class="civ-level">${level}</div><div><strong>TYPE ${level} · ${name}</strong><span>${description}</span></div>`;
  civList.append(row);
});

function setView(next: typeof view) {
  view = next;
  const isEarth = next === 'earth';
  earthWorld.visible = isEarth;
  atlas.group.visible = !isEarth;
  scene.fog = isEarth ? fog : null;
  const navButtons = document.querySelectorAll<HTMLButtonElement>('[data-view]');
  navButtons.forEach(button => button.classList.toggle('active', button.dataset.view === next || (next === 'portal' && button.dataset.view === 'portal') || (next === 'blackhole' && button.dataset.view === 'blackhole')));
  controlHint.textContent = isEarth ? 'DRAG TO LOOK · LEFT STICK TO MOVE' : closeApproach && next === 'cosmos' ? 'CELESTIAL CLOSE APPROACH · DRAG TO ORBIT' : 'EXPLORE THE CELESTIAL ATLAS';
  lookHint.textContent = isEarth ? 'TOUCH TO LOOK' : 'DRAG TO ORBIT';
  worldLabel.textContent = isEarth ? 'EARTH · FRONTIER BIOME' : next === 'portal' ? 'WORMHOLE · CHRONO GATE' : next === 'blackhole' ? 'SINGULARITY · EVENT HORIZON' : closeApproach ? selectedDestination + ' · CELESTIAL APPROACH' : 'LOCAL GROUP · CELESTIAL ATLAS';
}

document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button => {
  button.addEventListener('click', () => setView(button.dataset.view as typeof view));
});
document.querySelectorAll<HTMLButtonElement>('[data-panel]').forEach(button => {
  button.addEventListener('click', () => {
    const id = button.dataset.panel!;
    const panel = document.getElementById(id)!;
    panel.classList.toggle('hidden');
    document.querySelectorAll('.panel').forEach(other => { if (other !== panel) other.classList.add('hidden'); });
  });
});
document.querySelectorAll<HTMLButtonElement>('.close-panel').forEach(button => button.addEventListener('click', () => button.closest('.panel')?.classList.add('hidden')));
document.querySelectorAll<HTMLButtonElement>('[data-era]').forEach(button => {
  button.addEventListener('click', () => {
    temporalEra = button.dataset.era!;
    document.querySelectorAll('[data-era]').forEach(other => other.classList.toggle('selected', other === button));
    document.querySelector('#timeline-readout')!.textContent = `TEMPORAL COORDINATE: ${temporalEra} · ${button.dataset.year}`;
    if (temporalEra === 'PARADOX') {
      fog.color.set(0x40336f);
      scene.background = new THREE.Color(0x17112f);
    } else if (view === 'earth') {
      fog.color.set(temporalEra === 'PAST' ? 0x9e8d71 : temporalEra === 'FUTURE' ? 0x9aa9bb : 0x9ab9c3);
      scene.background = fog.color;
    }
  });
});
document.querySelector('[data-era="PRESENT"]')?.classList.add('selected');

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < 700 ? 68 : 62;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.25 : 1.7));
}
window.addEventListener('resize', resize);

const desiredPosition = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  elapsed += dt;
  frames++;
  fpsTime += dt;
  if (fpsTime > 1) {
    fpsLabel.textContent = `${Math.round(frames / fpsTime)} FPS`;
    frames = 0; fpsTime = 0;
  }

  if (view === 'earth') {
    const input = controls.getMovement();
    const forward = new THREE.Vector3(-Math.sin(controls.yaw), 0, -Math.cos(controls.yaw));
    const right = new THREE.Vector3(Math.cos(controls.yaw), 0, -Math.sin(controls.yaw));
    const velocity = forward.multiplyScalar(input.y).add(right.multiplyScalar(input.x));
    player.position.addScaledVector(velocity, dt * 10);
    player.position.y = heightAt(player.position.x, player.position.z);
    player.rotation.y = controls.yaw;
    desiredTarget.set(player.position.x, player.position.y + 1.5, player.position.z);
    desiredPosition.set(desiredTarget.x + Math.sin(controls.yaw) * 8.5, desiredTarget.y + 3.2 + controls.pitch * 4, desiredTarget.z + Math.cos(controls.yaw) * 8.5);
    sun.position.set(-90 + Math.sin(elapsed * 0.018) * 90, 80 + Math.cos(elapsed * 0.018) * 45, 70);
    sun.intensity = 1.25 + (Math.sin(elapsed * 0.018) + 1) * 0.9;
    hemi.intensity = 0.85 + (Math.sin(elapsed * 0.018) + 1) * 0.4;
    if (temporalEra !== 'PARADOX') {
      const phase = (Math.sin(elapsed * 0.018) + 1) * 0.5;
      fog.color.setRGB(0.12 + phase * 0.48, 0.2 + phase * 0.5, 0.25 + phase * 0.53);
      scene.background = fog.color;
    }
  } else {
    atlas.update(elapsed);
    if (view === 'portal') {
      desiredTarget.set(-72, 1, 30);
      desiredPosition.set(desiredTarget.x + Math.sin(controls.yaw) * 27, desiredTarget.y + 4 + controls.pitch * 12, desiredTarget.z + Math.cos(controls.yaw) * 27);
    } else if (view === 'blackhole') {
      desiredTarget.set(-48, 5, -32);
      desiredPosition.set(desiredTarget.x + Math.sin(controls.yaw) * 27, desiredTarget.y + 8 + controls.pitch * 12, desiredTarget.z + Math.cos(controls.yaw) * 27);
    } else {
      desiredTarget.copy(closeApproach ? destinationTarget : new THREE.Vector3(90, 0, 0));
      const orbitDistance = closeApproach ? Math.max(destinationRadius * 4.8, 7) : 300;
      desiredPosition.set(desiredTarget.x + Math.sin(controls.yaw) * orbitDistance, desiredTarget.y + (closeApproach ? destinationRadius * 1.7 : 105) + controls.pitch * (closeApproach ? destinationRadius * 2 : 65), desiredTarget.z + Math.cos(controls.yaw) * orbitDistance);
    }
  }
  camera.position.lerp(desiredPosition, 1 - Math.pow(0.001, dt));
  camera.lookAt(desiredTarget);
  renderer.render(scene, camera);
}
animate();
setTimeout(() => loading.classList.add('done'), 700);
setTimeout(() => loading.remove(), 1600);
