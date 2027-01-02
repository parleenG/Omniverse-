import * as THREE from 'three';
import { ThreeRenderer } from './renderer/three-integration';
import { createTerrain, createWater, createFoliage, heightAt, updateWater, updateFoliageWind, updateEarthCloudShadows } from './world/terrain';
import { createEarthSkyDome, updateEarthWeather } from './world/earth-sky';
import { getEarthQualityProfile } from './world/earth-quality';
import { MobileControls } from './game/controls';
import { createMultiverseAtlas } from './multiverse/atlas';
import { createPlanetSurface, createCivilizationStructure, samplePlanetSurfaceRadius, type PlanetBiome } from './world/planet-surface';
import { createPlanetaryVisualLayers } from './world/planetary-visuals';
import { SHIP_BLUEPRINTS, STARTER_BLUEPRINT_ID, getShipBlueprint, getMaterialSearchIntel } from './game/ship-blueprints';
import { enableFrustumCulling, markInstancedRenderables } from './game/render-optimization';
import { createBlueprintPreview } from './game/ship-preview';
import { createOrbitalStation, STATION_MODULES, canDockAtStation, canRepairAtStation, calculateStationRefuel, depositStationCargo, withdrawStationCargo, analyseStationSamples, canBuildStationModule, purchaseStationModule, type StationModuleCounts, type StationModuleId } from './game/orbital-station';
import { readJsonSave, readStorageString, writeJsonSave, sanitizeNumericRecord, sanitizeNumberMap, sanitizeNestedNumberMap, sanitizeIndexArray, sanitizeIndexMap, sanitizeStringArray, sanitizeConfiguration, sanitizeFleetShipStates, chooseVersionedSave } from './game/local-save';
import { advanceFirstExpedition, getFirstExpeditionObjective, getFirstExpeditionEngineerDialogue, normalizeFirstExpeditionState, type FirstExpeditionEvent, type FirstExpeditionState } from './game/first-expedition';
import { advanceWorkshopConstruction, canDepositWorkshopMaterials, depositWorkshopMaterials, workshopMaterialsReady } from './game/workshop';
import './style.css';
import { applyPolyHavenForestLighting } from './world/photoreal-ground.ts';
import { addAuthoredEarthTreeLod } from './world/earth-vegetation.ts';
import { createForestFloorScatter } from './world/forest-floor.ts';
import { createEarthAtmosphereEffects, updateEarthAtmosphereEffects } from './world/earth-atmosphere-effects.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ab9c3);
const fog = new THREE.FogExp2(0x9ab9c3, 0.00225);
scene.fog = fog;
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1200);
camera.position.set(0, 8, 17);

const mobileGPU = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
const earthQuality = getEarthQualityProfile(mobileGPU ? 'medium' : 'high');
const qualityCap = earthQuality.pixelRatioCap;
let renderScale = Math.min(devicePixelRatio, qualityCap);
let qualitySampleTime = 0;
const renderCanvas = document.createElement('canvas');
const renderingArchitecture = new ThreeRenderer({ canvas: renderCanvas, width: innerWidth, height: innerHeight, pixelRatio: renderScale, antialias: !mobileGPU, powerPreference: 'high-performance', enablePostProcessing: false, enableParticles: false, scene, camera, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08, colorSpace: THREE.SRGBColorSpace });
const renderer = renderingArchitecture.renderer;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.prepend(renderer.domElement);
void applyPolyHavenForestLighting(scene,renderer);

const hemi = new THREE.HemisphereLight(0xd5eaff, 0x35412e, 1.45);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe5bd, 3.1);
sun.position.set(-90, 125, 70);
sun.castShadow = true;
sun.shadow.mapSize.set(earthQuality.shadowMapSize, earthQuality.shadowMapSize);
Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100 });
scene.add(sun);

const earthWorld = new THREE.Group();
earthWorld.name = 'EARTH FRONTIER';
scene.add(earthWorld);
createTerrain(earthWorld, earthQuality);
const earthWater = createWater(earthWorld);
const earthTerrain = earthWorld.getObjectByName('EARTH TERRAIN CULLING CELLS') as THREE.Group;
const earthFoliage = createFoliage(earthWorld, earthQuality);
createForestFloorScatter(earthFoliage, earthQuality);
// Mid-scale geological detail: deterministic instanced basalt, granite and mossy boulders.
const geologicalDetail = new THREE.Group();
geologicalDetail.name = 'EARTH · GEOLOGICAL DETAIL';
const rockGeometries = [new THREE.DodecahedronGeometry(1, 1), new THREE.IcosahedronGeometry(1, 1)];
const rockMaterials = [
 new THREE.MeshStandardMaterial({ color: 0x454d49, roughness: 0.94, metalness: 0.04 }),
 new THREE.MeshStandardMaterial({ color: 0x687064, roughness: 0.98, metalness: 0.02 })
];
let rockSeed = 74291;
const nextRockRandom = () => { rockSeed = (rockSeed * 1664525 + 1013904223) >>> 0; return rockSeed / 4294967296; };
for (let kind = 0; kind < rockGeometries.length; kind++) {
 const rocks = new THREE.InstancedMesh(rockGeometries[kind], rockMaterials[kind], 180);
 rocks.name = kind === 0 ? 'BASALT BOULDERS' : 'MOSSY STONE CLUSTERS';
 rocks.castShadow = true; rocks.receiveShadow = true;
 const dummy = new THREE.Object3D();
 for (let i = 0; i < 180; i++) {
  const angle = nextRockRandom() * Math.PI * 2;
  const radius = 12 + nextRockRandom() * 115;
  const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
  dummy.position.set(x, heightAt(x,z) + 0.15, z);
  dummy.rotation.set(nextRockRandom()*0.5, nextRockRandom()*Math.PI, nextRockRandom()*0.5);
  const scale = 0.35 + nextRockRandom() * (kind ? 0.9 : 1.45);
  dummy.scale.set(scale * (0.8 + nextRockRandom()*0.5), scale * (0.55 + nextRockRandom()*0.55), scale * (0.8 + nextRockRandom()*0.5));
  dummy.updateMatrix(); rocks.setMatrixAt(i,dummy.matrix);
 }
 rocks.instanceMatrix.needsUpdate = true; geologicalDetail.add(rocks);
}
earthWorld.add(geologicalDetail);
void addAuthoredEarthTreeLod(earthFoliage, earthQuality);
const earthSky = createEarthSkyDome();
earthWorld.add(earthSky);
const earthAtmosphere = createEarthAtmosphereEffects(earthWorld, earthQuality);

// Procedural articulated explorer: reusable geometry, joint pivots and deterministic gait.
const player = new THREE.Group();
player.name = 'PLAYER · ARTICULATED EXPLORER';
const suitMat = new THREE.MeshStandardMaterial({ color: 0x263c43, roughness: 0.48, metalness: 0.32 });
const armorMat = new THREE.MeshStandardMaterial({ color: 0x526c70, roughness: 0.38, metalness: 0.58 });
const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x102d3a, metalness: 0.82, roughness: 0.16, clearcoat: 1, emissive: 0x0b5364, emissiveIntensity: 0.22 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xb5a58e, roughness: 0.82 });
const limbGeo = new THREE.CapsuleGeometry(0.13, 0.48, 4, 8);
const jointGeo = new THREE.SphereGeometry(0.15, 12, 10);
function characterMesh(geometry: THREE.BufferGeometry, material: THREE.Material, position: THREE.Vector3, parent: THREE.Object3D) {
 const mesh = new THREE.Mesh(geometry, material); mesh.position.copy(position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
const torso = characterMesh(new THREE.CapsuleGeometry(0.34,0.58,6,12), armorMat, new THREE.Vector3(0,1.18,0), player);
const chest = characterMesh(new THREE.BoxGeometry(0.56,0.32,0.28), suitMat, new THREE.Vector3(0,1.42,-0.02), player);
const pack = characterMesh(new THREE.BoxGeometry(0.48,0.62,0.22), suitMat, new THREE.Vector3(0,1.32,0.29), player);
const headRig = new THREE.Group(); headRig.position.set(0,1.82,0); player.add(headRig);
characterMesh(new THREE.SphereGeometry(0.235,16,12), skinMat, new THREE.Vector3(0,0.12,0), headRig);
characterMesh(new THREE.SphereGeometry(0.205,16,12), visorMat, new THREE.Vector3(0,0.13,-0.105), headRig);
const limbPivots: THREE.Group[] = [];
for (const side of [-1,1]) {
 const arm = new THREE.Group(); arm.position.set(side*0.43,1.52,0); player.add(arm); limbPivots.push(arm);
 characterMesh(limbGeo, suitMat, new THREE.Vector3(0,-0.29,0), arm);
 characterMesh(jointGeo, armorMat, new THREE.Vector3(0,-0.55,0), arm);
 const leg = new THREE.Group(); leg.position.set(side*0.19,0.83,0); player.add(leg); limbPivots.push(leg);
 characterMesh(limbGeo, armorMat, new THREE.Vector3(0,-0.34,0), leg);
 characterMesh(new THREE.BoxGeometry(0.25,0.13,0.4), suitMat, new THREE.Vector3(0,-0.66,-0.09), leg);
}
const playerVelocity = new THREE.Vector3();
let playerVerticalVelocity = 0;
let playerGrounded = true;
let playerGait = 0;
const playerForward = new THREE.Vector3(0,0,-1);
player.position.set(0, heightAt(0, 0), 0);
earthWorld.add(player);

const pickups: THREE.Group[] = [];
const pickupSpecs = [
  { key: 'alloy' as const, color: 0xb8c3c9, count: 18 },
  { key: 'crystal' as const, color: 0x69d9e9, count: 10 },
  { key: 'polymer' as const, color: 0x9acb76, count: 14 },
  { key: 'energyCell' as const, color: 0xf5bd58, count: 8 }
];
pickupSpecs.forEach((spec, typeIndex) => {
  for (let i = 0; i < spec.count; i++) {
    const pickup = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshStandardMaterial({ color: spec.color, emissive: spec.color, emissiveIntensity: 0.32, roughness: 0.34, metalness: 0.35 }));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.7 }));
    halo.rotation.x = Math.PI / 2;
    pickup.add(core, halo);
    const sectorCenters = [-Math.PI / 3, Math.PI / 6, Math.PI * 5 / 6, Math.PI / 3];
    const sectorSpread = ((i / Math.max(1, spec.count - 1)) - 0.5) * 1.05;
    const angle = sectorCenters[typeIndex] + sectorSpread;
    const radius = 9 + (i % 5) * 5 + typeIndex * 3;
    pickup.position.set(Math.cos(angle) * radius, heightAt(Math.cos(angle) * radius, Math.sin(angle) * radius) + 0.7, Math.sin(angle) * radius);
    pickup.userData.resource = spec.key;
    pickup.userData.phase = i * 0.7;
    earthWorld.add(pickup);
    pickups.push(pickup);
  }
});

const atlas = createMultiverseAtlas();
enableFrustumCulling(atlas.group);
markInstancedRenderables(atlas.group);
scene.add(atlas.group);
atlas.group.visible = false;
const jumpButton = document.createElement('button');
jumpButton.id = 'jump-button';
jumpButton.type = 'button';
jumpButton.className = 'jump-button';
jumpButton.textContent = 'JUMP';
jumpButton.setAttribute('aria-label', 'Jump');
document.querySelector('#hud')!.append(jumpButton);
const controls = new MobileControls();
const clock = new THREE.Clock();
let elapsed = 0;
let frames = 0;
let fpsTime = 0;
let view: 'earth' | 'cosmos' | 'portal' | 'blackhole' | 'flight' | 'surface' = 'earth';
let shipBuilt = false;
let constructionRemaining = 0;
type ShipClass = 'EXPLORER' | 'SCOUT' | 'HAULER';
let shipClass: ShipClass = (readStorageString('omniverse-ship-class') as ShipClass) || 'EXPLORER';
let selectedRefitClass: ShipClass = shipClass;
if (!['EXPLORER', 'SCOUT', 'HAULER'].includes(shipClass)) shipClass = 'EXPLORER';
let ship: THREE.Group | null = null;
let blueprintPreview: THREE.Group | null = null;
let orbitalStation: THREE.Group | null = null;
let stationDocked = false;
let stationBuilt = false;
const stationModules: StationModuleCounts = { CORE: 0, FUEL_DEPOT: 0, REPAIR_BAY: 0, CARGO_VAULT: 0, SCIENCE_LAB: 0 };
const stationStorage = { xenocrystal: 0, isotope: 0, biofibre: 0 };
const shipVelocity = new THREE.Vector3();
let shipFuel = 100;
let boostHeld = false;
let brakeHeld = false;
let maxShipFuel = 100;
let shipEngineTier = 0;
let fuelTankTier = 0;
let scannerTier = 0;
let suitTier = 0;
let suitIntegrity = 100;
let hullIntegrity = 100;
let hazardTick = 0;
const inventory = { alloy: 0, crystal: 0, polymer: 0, energyCell: 0, xenocrystal: 0, isotope: 0, biofibre: 0, fuelCanister: 0 };
function cargoCapacityForClass(_kind: ShipClass = shipClass) { return configuredStats(activeBlueprintId, activeShipConfiguration).cargo; }
function rareCargoUsed() { return inventory.xenocrystal + inventory.isotope + inventory.biofibre; }
function cargoUsed() { return rareCargoUsed() + inventory.fuelCanister * 8; }
function hasRareCargoSpace(amount = 1) { return cargoUsed() + amount <= cargoCapacityForClass(); }
type ShipConfiguration = { speed: 0 | 1 | 2; fuel: 0 | 1 | 2; cargo: 0 | 1 | 2; durability: 0 | 1 | 2 };
type FleetShipState = { shipClass: ShipClass; configuration: ShipConfiguration; fuel: number; hullIntegrity: number; engineTier: number; fuelTankTier: number; scannerTier: number; suitTier: number; suitIntegrity: number };
const ownedBlueprintIds: string[] = [];
const fleetShipStates: Record<string, FleetShipState> = {};
let pendingBlueprintId = STARTER_BLUEPRINT_ID;
let pendingShipClass: ShipClass = 'EXPLORER';
let pendingShipConfiguration: ShipConfiguration = { speed: 0, fuel: 0, cargo: 0, durability: 0 };
let shipConfiguration: ShipConfiguration = { speed: 0, fuel: 0, cargo: 0, durability: 0 };
let activeShipConfiguration: ShipConfiguration = { ...shipConfiguration };
function configuredRequirements(blueprintId: string, config: ShipConfiguration): Partial<typeof inventory> {
  const result: Partial<typeof inventory> = { ...getShipBlueprint(blueprintId).materials };
  const add = (key: keyof typeof inventory, amount: number) => { result[key] = (result[key] || 0) + amount; };
  add('alloy', config.speed * 6 + config.fuel * 4 + config.cargo * 8 + config.durability * 10);
  add('crystal', config.speed * 4 + config.durability * 2);
  add('polymer', config.fuel * 6 + config.cargo * 8 + config.durability * 6);
  add('energyCell', config.speed * 2 + config.fuel * 3);
  return result;
}
function configuredStats(blueprintId: string, config: ShipConfiguration) {
  const blueprint = getShipBlueprint(blueprintId);
  return {
    speed: Math.round(blueprint.speed * (1 + config.speed * 0.12)),
    fuel: Math.round(blueprint.fuel * (1 + config.fuel * 0.25)),
    cargo: Math.round(blueprint.cargo * (1 + config.cargo * 0.2)),
    durability: Math.round(blueprint.durability * (1 + config.durability * 0.2)),
    range: Number((blueprint.range * (1 + config.fuel * 0.12 + config.speed * 0.04)).toFixed(2))
  };
}
let required: Partial<typeof inventory> = configuredRequirements(STARTER_BLUEPRINT_ID, shipConfiguration);
let selectedBlueprintId = STARTER_BLUEPRINT_ID;
let activeBlueprintId = STARTER_BLUEPRINT_ID;
const workshopDeposits: Record<string, Partial<typeof inventory>> = {};
const blueprintConfigurations: Record<string, ShipConfiguration> = {};
let temporalEra = 'PRESENT';
let timelineBranch = 'PRIME';
let temporalAnomaly: THREE.Group | null = null;
let researchPoints = 0;
let civilizationTier = 0;
type InfrastructureKind = 'SOLAR ARRAY' | 'MATERIALS REFINERY' | 'RESEARCH LAB';
const infrastructure: Record<InfrastructureKind, number> = { 'SOLAR ARRAY': 0, 'MATERIALS REFINERY': 0, 'RESEARCH LAB': 0 };
let productionClock = 0;
const civilizationCosts = [0,5,12,22,35,52,75,105,145,195,260];
type OmniverseSave = {
  inventory: typeof inventory;
  researchPoints: number;
  civilizationTier: number;
  temporalEra: string;
  timelineBranch: string;
  collectedEarth: number[];
  collectedSurface: Record<string, number[]>;
  shipFuel?: number;
  shipEngineTier?: number;
  fuelTankTier?: number;
  scannerTier?: number;
  shipBuilt?: boolean;
  constructionRemaining?: number;
  suitTier?: number;
  suitIntegrity?: number;
  hullIntegrity?: number;
  expeditionSamples?: Record<string, number>;
  completedExpeditions?: string[];
  shipClass?: ShipClass;
  infrastructure?: Partial<Record<InfrastructureKind, number>>;
  selectedBlueprintId?: string;
  activeBlueprintId?: string;
  workshopDeposits?: Record<string, Partial<typeof inventory>>;
  shipConfiguration?: ShipConfiguration;
  activeShipConfiguration?: ShipConfiguration;
  blueprintConfigurations?: Record<string, ShipConfiguration>;
  stationModules?: Partial<StationModuleCounts>;
  stationStorage?: Partial<typeof stationStorage>;
  ownedBlueprintIds?: string[];
  fleetShipStates?: Record<string, FleetShipState>;
  pendingBlueprintId?: string;
  pendingShipClass?: ShipClass;
  pendingShipConfiguration?: ShipConfiguration;
  firstExpedition?: unknown;
  schemaVersion?: number;
};
const SAVE_KEY = 'omniverse-chronicles-save-v2';
const LEGACY_SAVE_KEY = 'omniverse-chronicles-save-v1';
let collectedSurface: Record<string, number[]> = {};
let collectedEarth: number[] = [];
let expeditionSamples: Record<string, number> = {};
let completedExpeditions: string[] = [];
const currentSaveSnapshot = readJsonSave<OmniverseSave>(SAVE_KEY);
const legacySaveSnapshot = readJsonSave<OmniverseSave>(LEGACY_SAVE_KEY);
const selectedSave = chooseVersionedSave(currentSaveSnapshot, legacySaveSnapshot, 2);
const saveSnapshot = selectedSave.snapshot;
let firstExpeditionState = normalizeFirstExpeditionState(saveSnapshot.firstExpedition);
Object.assign(inventory, sanitizeNumericRecord(saveSnapshot.inventory, Object.keys(inventory) as (keyof typeof inventory)[], 1_000_000));
selectedBlueprintId = SHIP_BLUEPRINTS.some(blueprint => blueprint.id === saveSnapshot.selectedBlueprintId) ? saveSnapshot.selectedBlueprintId! : STARTER_BLUEPRINT_ID;
activeBlueprintId = SHIP_BLUEPRINTS.some(blueprint => blueprint.id === saveSnapshot.activeBlueprintId) ? saveSnapshot.activeBlueprintId! : selectedBlueprintId;
shipConfiguration = sanitizeConfiguration(saveSnapshot.shipConfiguration);
shipConfiguration = { speed: THREE.MathUtils.clamp(shipConfiguration.speed, 0, 2) as 0 | 1 | 2, fuel: THREE.MathUtils.clamp(shipConfiguration.fuel, 0, 2) as 0 | 1 | 2, cargo: THREE.MathUtils.clamp(shipConfiguration.cargo, 0, 2) as 0 | 1 | 2, durability: THREE.MathUtils.clamp(shipConfiguration.durability, 0, 2) as 0 | 1 | 2 };
activeShipConfiguration = sanitizeConfiguration(saveSnapshot.activeShipConfiguration || saveSnapshot.fleetShipStates?.[activeBlueprintId]?.configuration || shipConfiguration);
Object.assign(workshopDeposits, sanitizeNestedNumberMap(saveSnapshot.workshopDeposits, SHIP_BLUEPRINTS.map(blueprint => blueprint.id), Object.keys(inventory), 1_000_000));
if (saveSnapshot.blueprintConfigurations) for (const blueprint of SHIP_BLUEPRINTS) { const config = saveSnapshot.blueprintConfigurations[blueprint.id]; if (config) blueprintConfigurations[blueprint.id] = sanitizeConfiguration(config); }
Object.assign(stationModules, sanitizeNumericRecord(saveSnapshot.stationModules, ['CORE', 'FUEL_DEPOT', 'REPAIR_BAY', 'CARGO_VAULT', 'SCIENCE_LAB'] as const, 1));
Object.assign(stationStorage, sanitizeNumericRecord(saveSnapshot.stationStorage, Object.keys(stationStorage) as (keyof typeof stationStorage)[], 1_000_000));
ownedBlueprintIds.push(...sanitizeStringArray(saveSnapshot.ownedBlueprintIds, SHIP_BLUEPRINTS.length, 80).filter(id => SHIP_BLUEPRINTS.some(blueprint => blueprint.id === id)));
Object.assign(fleetShipStates, sanitizeFleetShipStates(saveSnapshot.fleetShipStates, SHIP_BLUEPRINTS.map(blueprint => blueprint.id)));
stationBuilt = stationModules.CORE > 0;
blueprintConfigurations[selectedBlueprintId] ||= { ...shipConfiguration };
required = configuredRequirements(selectedBlueprintId, shipConfiguration);
researchPoints = Number(saveSnapshot.researchPoints) || 0;
civilizationTier = THREE.MathUtils.clamp(Number(saveSnapshot.civilizationTier) || 0, 0, 10);
Object.assign(infrastructure, sanitizeNumericRecord(saveSnapshot.infrastructure, Object.keys(infrastructure) as InfrastructureKind[], 100));
temporalEra = ['PRESENT', 'PAST', 'FUTURE', 'PARADOX'].includes(String(saveSnapshot.temporalEra)) ? saveSnapshot.temporalEra! : 'PRESENT';
timelineBranch = ['PRIME', 'STABLE', 'ECHO'].includes(String(saveSnapshot.timelineBranch)) ? saveSnapshot.timelineBranch! : 'PRIME';
collectedEarth = sanitizeIndexArray(saveSnapshot.collectedEarth, pickups.length);
collectedSurface = sanitizeIndexMap(saveSnapshot.collectedSurface, 10_000);
expeditionSamples = sanitizeNumberMap(saveSnapshot.expeditionSamples, Object.keys(saveSnapshot.expeditionSamples || {}), 10_000);
completedExpeditions = sanitizeStringArray(saveSnapshot.completedExpeditions, 500, 80);
if (saveSnapshot.shipClass && ['EXPLORER', 'SCOUT', 'HAULER'].includes(saveSnapshot.shipClass)) shipClass = saveSnapshot.shipClass;
selectedRefitClass = shipClass;
shipBuilt = saveSnapshot.shipBuilt === true;
if (shipBuilt && (firstExpeditionState.stage === 'GATHER_MATERIALS' || firstExpeditionState.stage === 'BUILD_SHIP')) firstExpeditionState = { ...firstExpeditionState, stage: 'LAUNCH' };
constructionRemaining = THREE.MathUtils.clamp(Number(saveSnapshot.constructionRemaining) || 0, 0, 14);
pendingBlueprintId = SHIP_BLUEPRINTS.some(blueprint => blueprint.id === saveSnapshot.pendingBlueprintId) ? saveSnapshot.pendingBlueprintId! : (constructionRemaining > 0 ? activeBlueprintId : selectedBlueprintId);
pendingShipClass = ['EXPLORER', 'SCOUT', 'HAULER'].includes(String(saveSnapshot.pendingShipClass)) ? saveSnapshot.pendingShipClass! : getShipBlueprint(pendingBlueprintId).hull;
pendingShipConfiguration = sanitizeConfiguration(saveSnapshot.pendingShipConfiguration || blueprintConfigurations[pendingBlueprintId] || { speed: 0, fuel: 0, cargo: 0, durability: 0 });
shipEngineTier = THREE.MathUtils.clamp(Number(saveSnapshot.shipEngineTier) || 0, 0, 3);
fuelTankTier = THREE.MathUtils.clamp(Number(saveSnapshot.fuelTankTier) || 0, 0, 3);
scannerTier = THREE.MathUtils.clamp(Number(saveSnapshot.scannerTier) || 0, 0, 3);
suitTier = THREE.MathUtils.clamp(Number(saveSnapshot.suitTier) || 0, 0, 3);
suitIntegrity = THREE.MathUtils.clamp(Number(saveSnapshot.suitIntegrity ?? 100), 0, 100);
hullIntegrity = THREE.MathUtils.clamp(Number(saveSnapshot.hullIntegrity ?? 100), 0, 100);
maxShipFuel = configuredStats(activeBlueprintId, activeShipConfiguration).fuel + fuelTankTier * 25;
shipFuel = THREE.MathUtils.clamp(Number(saveSnapshot.shipFuel ?? maxShipFuel), 0, maxShipFuel);
if (shipBuilt && !ownedBlueprintIds.includes(activeBlueprintId)) ownedBlueprintIds.push(activeBlueprintId);
if (shipBuilt && fleetShipStates[activeBlueprintId]) { const active = fleetShipStates[activeBlueprintId]; shipClass = active.shipClass; activeShipConfiguration = { ...active.configuration }; hullIntegrity = THREE.MathUtils.clamp(active.hullIntegrity, 0, 100); shipEngineTier = active.engineTier; fuelTankTier = active.fuelTankTier; scannerTier = active.scannerTier; suitTier = active.suitTier; suitIntegrity = THREE.MathUtils.clamp(active.suitIntegrity, 0, 100); maxShipFuel = configuredStats(activeBlueprintId, activeShipConfiguration).fuel + fuelTankTier * 25; shipFuel = THREE.MathUtils.clamp(active.fuel, 0, maxShipFuel); }
if (shipBuilt && !fleetShipStates[activeBlueprintId]) fleetShipStates[activeBlueprintId] = { shipClass, configuration: { ...activeShipConfiguration }, fuel: shipFuel, hullIntegrity, engineTier: shipEngineTier, fuelTankTier, scannerTier, suitTier, suitIntegrity };
for (let tier = 1; tier <= civilizationTier; tier++) {
  const structure = createCivilizationStructure(tier);
  const x = 5 + tier * 1.8;
  structure.position.set(x, heightAt(x, 4), 4);
  earthWorld.add(structure);
}
for (const kind of Object.keys(infrastructure) as InfrastructureKind[]) {
  for (let index = 0; index < infrastructure[kind]; index++) {
    const tier = kind === 'SOLAR ARRAY' ? 1 : kind === 'MATERIALS REFINERY' ? 2 : 3;
    const structure = createCivilizationStructure(Math.min(10, tier + index));
    const x = 9 + tier * 5 + (index + 1) * 2.5;
    const z = kind === 'SOLAR ARRAY' ? -7 : kind === 'MATERIALS REFINERY' ? 7 : 12;
    structure.position.set(x, heightAt(x, z), z);
    structure.scale.setScalar(kind === 'SOLAR ARRAY' ? 0.65 : kind === 'MATERIALS REFINERY' ? 0.8 : 0.72);
    structure.userData.infrastructure = kind;
    earthWorld.add(structure);
  }
}
pickups.forEach((pickup, index) => { if (collectedEarth.includes(index)) pickup.visible = false; });
enableFrustumCulling(earthWorld);
markInstancedRenderables(earthWorld);
function syncActiveFleetState() {
  if (!shipBuilt) return;
  if (!ownedBlueprintIds.includes(activeBlueprintId)) ownedBlueprintIds.push(activeBlueprintId);
  blueprintConfigurations[activeBlueprintId] = { ...activeShipConfiguration };
  fleetShipStates[activeBlueprintId] = {
    shipClass, configuration: { ...activeShipConfiguration }, fuel: shipFuel, hullIntegrity,
    engineTier: shipEngineTier, fuelTankTier, scannerTier, suitTier, suitIntegrity
  };
}
function refreshFirstExpeditionObjective() {
  const readout = document.querySelector<HTMLElement>('#campaign-objective');
  if (readout) readout.textContent = getFirstExpeditionObjective(firstExpeditionState);
  const engineerDialogue = document.querySelector<HTMLElement>('#engineer-dialogue');
  if (engineerDialogue) engineerDialogue.textContent = getFirstExpeditionEngineerDialogue(firstExpeditionState);
}
function recordFirstExpeditionEvent(event: FirstExpeditionEvent) {
  firstExpeditionState = advanceFirstExpedition(firstExpeditionState, event);
  refreshFirstExpeditionObjective();
}
function saveGame() {
  syncActiveFleetState();
  const saved = writeJsonSave<OmniverseSave>(SAVE_KEY, {
    schemaVersion: 2, inventory, researchPoints, civilizationTier, temporalEra, timelineBranch,
    collectedEarth,
    collectedSurface, expeditionSamples, completedExpeditions, shipClass, infrastructure,
    shipFuel, shipEngineTier, fuelTankTier, scannerTier, shipBuilt, suitTier, suitIntegrity, hullIntegrity,
    selectedBlueprintId, activeBlueprintId, workshopDeposits, shipConfiguration, activeShipConfiguration, blueprintConfigurations, constructionRemaining,
    stationModules, stationStorage, ownedBlueprintIds, fleetShipStates,
    pendingBlueprintId, pendingShipClass, pendingShipConfiguration, firstExpedition: firstExpeditionState
  });
  const status = document.querySelector<HTMLElement>('#save-status');
  if (status) { status.textContent = saved ? 'LOCAL SAVE · SAVED' : 'SAVE FAILED · STORAGE FULL OR UNAVAILABLE'; status.classList.toggle('error', !saved); }
}
let selectedDestination = 'EARTH';
let closeApproach = false;
let landingProgress = 0;
const landingStartPosition = new THREE.Vector3();
const landingTargetPosition = new THREE.Vector3();
let takeoffProgress = 0;
const takeoffStartPosition = new THREE.Vector3();
const takeoffTargetPosition = new THREE.Vector3();
let destinationTarget = new THREE.Vector3(28, 0, 0);
let destinationRadius = 18;
let activeSurface: ReturnType<typeof createPlanetSurface> | null = null;
let activePlanetaryVisuals: ReturnType<typeof createPlanetaryVisualLayers> | null = null;
let surfaceLongitude = 0;
let surfaceLatitude = 0;
let surfaceBiome: PlanetBiome = 'RED DESERT';
const surfaceAction = document.createElement('button');
surfaceAction.className = 'surface-action';
surfaceAction.textContent = 'LAND ON WORLD';
document.querySelector('#hud')!.append(surfaceAction);
const expeditionReadout = document.createElement('div');
expeditionReadout.className = 'expedition-readout';
document.querySelector('#hud')!.append(expeditionReadout);
const flightControls = document.createElement('div');
flightControls.className = 'flight-controls';
const flightReadout = document.createElement('div');
flightReadout.className = 'flight-readout';
const transferFuelButton = document.createElement('button');
transferFuelButton.className = 'flight-control reserve-fuel';
transferFuelButton.textContent = 'TRANSFER RESERVE FUEL';
transferFuelButton.addEventListener('click', () => {
  if (view !== 'flight' || inventory.fuelCanister < 1 || shipFuel >= maxShipFuel) return;
  inventory.fuelCanister--;
  shipFuel = Math.min(maxShipFuel, shipFuel + 25);
  refreshShipyard();
  saveGame();
});
const stationDockButton = document.createElement('button');
stationDockButton.className = 'flight-control station-dock'; stationDockButton.textContent = 'DOCK AT ORBITAL STATION'; stationDockButton.hidden = true;
const boostButton = document.createElement('button');
boostButton.className = 'flight-control boost';
boostButton.textContent = 'BOOST';
const brakeButton = document.createElement('button');
brakeButton.className = 'flight-control brake';
brakeButton.textContent = 'BRAKE';
flightControls.append(flightReadout, stationDockButton, boostButton, brakeButton, transferFuelButton);
document.querySelector('#hud')!.append(flightControls);
const stationPanel = document.querySelector<HTMLElement>('#orbital-station')!;
const stationStatusReadout = document.querySelector<HTMLElement>('#station-status')!;
const stationModuleReadout = document.querySelector<HTMLElement>('#station-module-readout')!;
const stationRefuelButton = document.querySelector<HTMLButtonElement>('#station-refuel')!;
const stationRepairButton = document.querySelector<HTMLButtonElement>('#station-repair')!;
const stationDepositButton = document.querySelector<HTMLButtonElement>('#station-deposit')!;
const stationWithdrawButton = document.querySelector<HTMLButtonElement>('#station-withdraw')!;
const stationResearchButton = document.querySelector<HTMLButtonElement>('#station-research')!;
function refreshStationPanel() {
  const moduleNames = STATION_MODULES.filter(module => stationModules[module.id] > 0).map(module => module.name);
  stationStatusReadout.textContent = stationDocked ? 'DOCKED · ' + (ship ? getShipBlueprint(String(ship.userData.blueprintId || activeBlueprintId)).name : 'STARSHIP') + ' · FUEL ' + Math.round(shipFuel) + '/' + maxShipFuel + ' · HULL ' + Math.round(hullIntegrity) + '%' : 'STATION SERVICES REQUIRE DOCKING';
  stationModuleReadout.textContent = 'ONLINE MODULES: ' + (moduleNames.join(' · ') || 'NONE') + '\nSTORED SAMPLES: XENO ' + stationStorage.xenocrystal + ' · ISOTOPE ' + stationStorage.isotope + ' · BIOFIBRE ' + stationStorage.biofibre;
  stationRefuelButton.disabled = !stationDocked || stationModules.FUEL_DEPOT < 1 || inventory.energyCell < 2 || shipFuel >= maxShipFuel;
  stationRefuelButton.textContent = stationModules.FUEL_DEPOT < 1 ? 'FUEL DEPOT NOT INSTALLED' : 'REFUEL +50 · 2 ENERGY CELLS · ' + Math.round(shipFuel) + '/' + maxShipFuel;
  stationRepairButton.disabled = !stationDocked || stationModules.REPAIR_BAY < 1 || (hullIntegrity >= 100 && suitIntegrity >= 100) || !canAfford({ alloy: 4, polymer: 3 });
  stationRepairButton.textContent = stationModules.REPAIR_BAY < 1 ? 'REPAIR BAY NOT INSTALLED' : 'REPAIR HULL + SUIT · 4 ALLOY + 3 POLYMER';
  stationDepositButton.disabled = !stationDocked || stationModules.CARGO_VAULT < 1 || rareCargoUsed() < 1;
  stationDepositButton.textContent = stationModules.CARGO_VAULT < 1 ? 'CARGO VAULT NOT INSTALLED' : 'STORE ALL RARE CARGO · ' + rareCargoUsed() + ' UNITS';
  const stored = stationStorage.xenocrystal + stationStorage.isotope + stationStorage.biofibre;
  stationWithdrawButton.disabled = !stationDocked || stationModules.CARGO_VAULT < 1 || stored < 1 || !hasRareCargoSpace();
  stationWithdrawButton.textContent = stationModules.CARGO_VAULT < 1 ? 'CARGO VAULT NOT INSTALLED' : 'RETRIEVE SAMPLES · ' + stored + ' STORED';
  stationResearchButton.disabled = !stationDocked || stationModules.SCIENCE_LAB < 1 || stationStorage.xenocrystal < 2 || stationStorage.isotope < 2;
  stationResearchButton.textContent = stationModules.SCIENCE_LAB < 1 ? 'SCIENCE LAB NOT INSTALLED' : 'ANALYSE 2 XENO + 2 ISOTOPE · +8 RESEARCH';
}
stationDockButton.addEventListener('click', () => {
  if (!ship || !orbitalStation || !stationBuilt || view !== 'flight' || !canDockAtStation(ship.position.distanceTo(orbitalStation.position), shipVelocity.length())) return;
  stationDocked = true; stationNavButton.disabled = false; shipVelocity.set(0, 0, 0);
  ship.position.copy(orbitalStation.position).add(new THREE.Vector3(0, 0, 9));
  stationPanel.classList.remove('hidden');
  document.querySelectorAll('.panel').forEach(panel => { if (panel !== stationPanel) panel.classList.add('hidden'); });
  refreshStationPanel(); saveGame();
});
stationRefuelButton.addEventListener('click', () => {
  if (!stationDocked || stationModules.FUEL_DEPOT < 1) return;
  const result = calculateStationRefuel(shipFuel, maxShipFuel, inventory.energyCell);
  if (!result.changed) return;
  inventory.energyCell = result.energyCells; shipFuel = result.fuel;
  refreshStationPanel(); refreshShipyard(); saveGame();
});
stationRepairButton.addEventListener('click', () => {
  const cost = { alloy: 4, polymer: 3 };
  if (!canRepairAtStation(stationDocked, stationModules.REPAIR_BAY > 0, hullIntegrity, suitIntegrity, inventory.alloy, inventory.polymer)) return;
  payCost(cost); hullIntegrity = 100; suitIntegrity = 100;
  refreshStationPanel(); refreshShipyard(); saveGame();
});
stationDepositButton.addEventListener('click', () => {
  if (!stationDocked || stationModules.CARGO_VAULT < 1 || rareCargoUsed() < 1) return;
  const result = depositStationCargo(inventory, stationStorage);
  Object.assign(inventory, result.inventory); Object.assign(stationStorage, result.storage);
  refreshStationPanel(); refreshShipyard(); saveGame();
});
stationWithdrawButton.addEventListener('click', () => {
  if (!stationDocked || stationModules.CARGO_VAULT < 1) return;
  const result = withdrawStationCargo(inventory, stationStorage, cargoCapacityForClass() - cargoUsed());
  Object.assign(inventory, result.inventory); Object.assign(stationStorage, result.storage);
  refreshStationPanel(); refreshShipyard(); saveGame();
});
stationResearchButton.addEventListener('click', () => {
  if (!stationDocked || stationModules.SCIENCE_LAB < 1) return;
  const result = analyseStationSamples(stationStorage);
  if (!result) return;
  Object.assign(stationStorage, result.storage); researchPoints += result.researchAwarded;
  refreshCivilization(); refreshStationPanel(); saveGame();
});
document.querySelector<HTMLButtonElement>('#station-undock')!.addEventListener('click', () => {
  stationDocked = false; stationNavButton.disabled = true; stationPanel.classList.add('hidden'); shipVelocity.set(0, 0, 0);
  refreshStationPanel(); saveGame();
});
const bindHold = (button: HTMLButtonElement, setter: (held: boolean) => void) => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    setter(true);
  });
  const release = () => setter(false);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
};
bindHold(boostButton, held => { boostHeld = held; });
bindHold(brakeButton, held => { brakeHeld = held; });
const biomeForDestination: Record<string, PlanetBiome> = { LUNA:'LUNAR HIGHLANDS', EUROPA:'FROZEN OCEAN', TITAN:'METHANE TUNDRA', ENCELADUS:'ICE SHELF', PHOBOS:'LUNAR HIGHLANDS', MARS:'RED DESERT', PYROXIS:'VOLCANIC BADLANDS', CRYON:'ICE SHELF', VESPER:'TWILIGHT PLAINS', 'TRAPPIST-1E':'ALIEN FOREST', 'KEPLER-186F':'ALIEN FOREST', MERCURY:'VOLCANIC BADLANDS', 'RIGEL-4':'RED DESERT', 'NOVA PRIME':'ALIEN FOREST', AURELIA:'TWILIGHT PLAINS', THALASSA:'FROZEN OCEAN', CINDER:'VOLCANIC BADLANDS', MIRAGE:'TWILIGHT PLAINS', 'ALPHA CENTAURI B1':'RED DESERT', 'ALPHA CENTAURI B2':'FROZEN OCEAN', 'ALPHA CENTAURI B3':'VOLCANIC BADLANDS', 'TRAPPIST-1B':'VOLCANIC BADLANDS', 'TRAPPIST-1C':'ALIEN FOREST', 'TRAPPIST-1D':'FROZEN OCEAN', 'KEPLER FRONTIER A':'RED DESERT', 'KEPLER FRONTIER B':'ALIEN FOREST', 'KEPLER FRONTIER C':'TWILIGHT PLAINS', VENUS:'VOLCANIC BADLANDS', PLUTO:'ICE SHELF' };
function showPlanetSurface() {
  shipVelocity.set(0, 0, 0);
  surfaceBiome = biomeForDestination[selectedDestination] || 'TWILIGHT PLAINS';
  if (activeSurface) scene.remove(activeSurface.group);
  if (activePlanetaryVisuals) scene.remove(activePlanetaryVisuals.group);
  activeSurface = createPlanetSurface(selectedDestination, surfaceBiome, 14);
  activePlanetaryVisuals = createPlanetaryVisualLayers(selectedDestination, activeSurface.radius, surfaceBiome);
  enableFrustumCulling(activeSurface.group);
  markInstancedRenderables(activeSurface.group);
  const restoredNodes = new Set(collectedSurface[selectedDestination] || []);
  activeSurface.group.children.filter(child => !!child.userData.resource).forEach((node, index) => { if (restoredNodes.has(index)) { node.visible = false; node.userData.collected = true; } });
  for (let tier = 1; tier <= civilizationTier; tier++) {
    const structure = createCivilizationStructure(tier);
    const angle = tier * 2.399;
    const latitude = Math.sin(tier * 1.7) * 0.55;
    const normal = new THREE.Vector3(Math.cos(latitude) * Math.cos(angle), Math.sin(latitude), Math.cos(latitude) * Math.sin(angle));
    structure.position.copy(normal).multiplyScalar(samplePlanetSurfaceRadius(selectedDestination, surfaceBiome, normal, activeSurface.radius) + 0.45);
    structure.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    activeSurface.group.add(structure);
  }
  scene.add(activeSurface.group);
  scene.add(activePlanetaryVisuals.group);
  activeSurface.group.visible = true;
  activePlanetaryVisuals.group.visible = true;
  scene.add(player);
  atlas.group.visible = false; earthWorld.visible = false;
  if (ship) ship.visible = false;
  player.visible = true;
  surfaceLongitude = 0; surfaceLatitude = 0;
  player.position.set(samplePlanetSurfaceRadius(selectedDestination, surfaceBiome, new THREE.Vector3(1, 0, 0), activeSurface.radius) + 1.05, 0, 0);
  player.rotation.set(0, 0, 0);
  view = 'surface';
  recordFirstExpeditionEvent({ type: selectedDestination === 'EARTH' ? 'EARTH_LANDED' : 'PLANET_LANDED' });
  saveGame();
  flightControls.classList.remove('visible');
  scene.fog = new THREE.Fog(0x182b38, 28, 85);
  scene.background = new THREE.Color(0x0a1523);
  worldLabel.textContent = selectedDestination + ' · ' + surfaceBiome;
  controlHint.textContent = 'SURFACE EXPEDITION · LEFT STICK TO WALK';
  lookHint.textContent = 'DRAG TO LOOK';
  surfaceAction.textContent = 'TAKE OFF'; surfaceAction.disabled = false; surfaceAction.classList.add('visible');
  hazardTick = 0;
  expeditionReadout.classList.add('visible');
  expeditionReadout.textContent = 'SUIT INTEGRITY ' + Math.round(suitIntegrity) + '% · ' + (['VOLCANIC BADLANDS','METHANE TUNDRA','ICE SHELF','LUNAR HIGHLANDS','FROZEN OCEAN'].includes(surfaceBiome) ? 'HAZARD ZONE' : 'SAFE ZONE');
  document.querySelector('#landing-readout')!.textContent = completedExpeditions.includes(selectedDestination) ? 'SURVEY COMPLETE · ' + selectedDestination + ' · EXPEDITION REWARDS CLAIMED' : 'SURVEY CONTRACT · COLLECT 3 RARE DEPOSITS · ' + (expeditionSamples[selectedDestination] || 0) + '/3 SAMPLES';
  if (temporalEra === 'PAST' || temporalEra === 'FUTURE') {
    const terrain = activeSurface.group.children.find(child => child.name === 'PROCEDURAL BIOME TERRAIN') as THREE.Mesh | undefined;
    if (terrain && terrain.material instanceof THREE.MeshStandardMaterial) terrain.material.color.setHex(temporalEra === 'PAST' ? 0xb78a56 : 0x7ab8cf);
    createTemporalLandmark(temporalEra);
  }
}
surfaceAction.addEventListener('click', () => {
  if (view === 'surface' && ship) {
    if (shipFuel < 8) { document.querySelector('#landing-readout')!.textContent = 'TAKEOFF LOCKED · COLLECT ISOTOPE NODES TO REFUEL'; return; }
    shipFuel = Math.max(0, shipFuel - 8); saveGame();
    takeoffStartPosition.copy(ship.position);
    takeoffTargetPosition.copy(destinationTarget).add(new THREE.Vector3(0, destinationRadius + 20, 0));
    takeoffProgress = 0.001;
    shipVelocity.set(0, 0, 0);
    ship.visible = true;
    atlas.group.visible = true;
    earthWorld.visible = false;
    player.visible = false;
    surfaceAction.disabled = true;
    surfaceAction.textContent = 'ASCENDING…';
    flightControls.classList.add('visible');
    worldLabel.textContent = selectedDestination + ' · ASCENT';
    controlHint.textContent = 'AUTOPILOT ASCENT · FLIGHT CONTROLS ENABLE AT ORBIT';
  } else if (view === 'flight' && ship && ship.position.distanceTo(destinationTarget) < destinationRadius + 9 && !selectedDestination.startsWith('SYSTEM:') && !selectedDestination.startsWith('GALAXY:') && !['JUPITER','SATURN','URANUS','NEPTUNE'].includes(selectedDestination)) {
    landingStartPosition.copy(ship.position);
    landingTargetPosition.copy(destinationTarget).add(new THREE.Vector3(0, destinationRadius + 1.8, 0));
    landingProgress = 0.001;
    surfaceAction.disabled = true;
    surfaceAction.textContent = 'DESCENDING…';
    flightReadout.textContent = 'AUTOPILOT · CONTROLLED DESCENT';
  }
});
const fpsLabel = document.querySelector('#fps')!;
const renderStatsLabel = document.querySelector('#render-stats')!;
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
const inventoryReadout = document.querySelector<HTMLDivElement>('#inventory-readout')!;
const shipStatus = document.querySelector<HTMLDivElement>('#ship-status')!;
const blueprintSearch = document.createElement('input'); blueprintSearch.className = 'blueprint-search'; blueprintSearch.type = 'search'; blueprintSearch.placeholder = 'SEARCH 120 SHIP DESIGNS';
const blueprintSelector = document.createElement('div'); blueprintSelector.className = 'blueprint-list';
const configurationPanel = document.createElement('div'); configurationPanel.className = 'blueprint-config';
const configurationSelects = {} as Record<keyof ShipConfiguration, HTMLSelectElement>;
for (const [key, label] of [['speed','SPEED'],['fuel','FUEL'],['cargo','CARGO'],['durability','HULL DURABILITY']] as const) {
  const wrapper = document.createElement('label'); wrapper.textContent = label;
  const select = document.createElement('select');
  [['STANDARD',0],['ENHANCED',1],['EXTREME',2]].forEach(([name,value]) => { const option = document.createElement('option'); option.textContent = String(name); option.value = String(value); select.append(option); });
  select.value = String(shipConfiguration[key]);
  select.addEventListener('change', () => {
    const deposits = workshopDeposits[selectedBlueprintId] || {};
    if (Object.values(deposits).some(value => (value || 0) > 0)) { select.value = String(shipConfiguration[key]); return; }
    shipConfiguration[key] = Number(select.value) as 0 | 1 | 2;
    blueprintConfigurations[selectedBlueprintId] = { ...shipConfiguration };
    required = configuredRequirements(selectedBlueprintId, shipConfiguration);
    saveGame(); refreshShipyard();
  });
  configurationSelects[key] = select; wrapper.append(select); configurationPanel.append(wrapper);
}
const blueprintDetails = document.createElement('div'); blueprintDetails.className = 'blueprint-details';
const submitMaterialsButton = document.createElement('button'); submitMaterialsButton.className = 'ship-action secondary'; submitMaterialsButton.type = 'button'; submitMaterialsButton.textContent = 'SUBMIT MATERIALS TO ENGINEERS';
const constructionProgressReadout = document.createElement('div'); constructionProgressReadout.className = 'construction-progress';
const stationWorkshopPanel = document.createElement('div'); stationWorkshopPanel.className = 'station-workshop';
const stationWorkshopTitle = document.createElement('strong'); stationWorkshopTitle.textContent = 'ORBITAL STATION CONSTRUCTION';
const stationWorkshopStatus = document.createElement('div'); stationWorkshopStatus.className = 'station-workshop-status';
const stationModuleButtons = new Map<StationModuleId, HTMLButtonElement>();
const stationNavButton = document.querySelector<HTMLButtonElement>('#station-nav')!;
stationWorkshopPanel.append(stationWorkshopTitle, stationWorkshopStatus);
for (const module of STATION_MODULES) {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'ship-action secondary';
  button.addEventListener('click', () => {
    const purchase = purchaseStationModule(module.id, stationModules, inventory, shipBuilt, view === 'earth');
    if (!purchase) return;
    Object.assign(stationModules, purchase.modules); Object.assign(inventory, purchase.inventory); stationBuilt = stationModules.CORE > 0;
    refreshOrbitalStation(); refreshStationWorkshop(); refreshShipyard(); saveGame();
  });
  stationModuleButtons.set(module.id, button); stationWorkshopPanel.append(button);
}
const buildShipButton = document.querySelector<HTMLButtonElement>('#build-ship')!;
const launchShipButton = document.querySelector<HTMLButtonElement>('#launch-ship')!;
const shipClassSelector = document.createElement('div');
shipClassSelector.className = 'ship-class-select';
shipClassSelector.style.display = 'none';
shipClassSelector.setAttribute('aria-label', 'Starship class');
const shipClassButtons = {} as Record<ShipClass, HTMLButtonElement>;
const shipClassDescriptions: Record<ShipClass, string> = { EXPLORER: 'BALANCED · LONG-RANGE · 40 CARGO', SCOUT: 'FAST · AGILE · 24 CARGO', HAULER: 'HEAVY · STABLE · 72 CARGO' };
const refitCosts: Record<ShipClass, Partial<typeof inventory>> = {
  EXPLORER: { alloy: 8, crystal: 4, polymer: 4 },
  SCOUT: { alloy: 10, crystal: 6, energyCell: 5 },
  HAULER: { alloy: 16, polymer: 8, energyCell: 6 }
};
const refitButton = document.createElement('button');
refitButton.className = 'ship-action secondary';
refitButton.type = 'button';
refitButton.addEventListener('click', () => {
  const cost = refitCosts[selectedRefitClass];
  if (!shipBuilt || !ship || view !== 'earth' || selectedRefitClass === (ship.userData.shipClass as ShipClass) || !canAfford(cost)) return;
  payCost(cost);
  shipClass = selectedRefitClass;
  localStorage.setItem('omniverse-ship-class', shipClass);
  const previousPosition = ship.position.clone();
  const previousRotation = ship.rotation.clone();
  const wasVisible = ship.visible;
  createStarship();
  if (ship) { ship.position.copy(previousPosition); ship.rotation.copy(previousRotation); ship.visible = wasVisible; }
  saveGame();
  refreshShipyard();
});
for (const kind of ['EXPLORER', 'SCOUT', 'HAULER'] as ShipClass[]) {
  const button = document.createElement('button');
  button.type = 'button'; button.textContent = kind + ' · ' + shipClassDescriptions[kind];
  button.addEventListener('click', () => {
    if (shipBuilt) selectedRefitClass = kind;
    else { shipClass = kind; selectedRefitClass = kind; localStorage.setItem('omniverse-ship-class', shipClass); }
    refreshShipyard();
  });
  shipClassButtons[kind] = button; shipClassSelector.append(button);
}
buildShipButton.parentElement?.insertBefore(blueprintSearch, inventoryReadout.nextSibling);
buildShipButton.parentElement?.insertBefore(blueprintSelector, blueprintSearch.nextSibling);
buildShipButton.parentElement?.insertBefore(configurationPanel, blueprintSelector.nextSibling);
buildShipButton.parentElement?.insertBefore(blueprintDetails, configurationPanel.nextSibling);
buildShipButton.parentElement?.insertBefore(submitMaterialsButton, buildShipButton);
buildShipButton.parentElement?.insertBefore(constructionProgressReadout, launchShipButton);
buildShipButton.parentElement?.insertBefore(stationWorkshopPanel, launchShipButton);
buildShipButton.parentElement?.insertBefore(shipClassSelector, buildShipButton);
buildShipButton.parentElement?.insertBefore(refitButton, buildShipButton.nextSibling);
const upgradeList = document.createElement('div');
upgradeList.className = 'upgrade-list';
const upgradeButtons = {
  engine: document.createElement('button'),
  tank: document.createElement('button'),
  scanner: document.createElement('button'),
  suit: document.createElement('button')
};
upgradeButtons.engine.className = upgradeButtons.tank.className = upgradeButtons.scanner.className = upgradeButtons.suit.className = 'ship-action secondary';
upgradeList.append(upgradeButtons.engine, upgradeButtons.tank, upgradeButtons.scanner, upgradeButtons.suit);
document.querySelector('#shipyard')!.append(upgradeList);
const upgradeCosts = {
  engine: [{ alloy: 8, crystal: 4 }, { alloy: 14, crystal: 8 }, { isotope: 6, xenocrystal: 4 }],
  tank: [{ alloy: 6, polymer: 10, energyCell: 3 }, { alloy: 12, polymer: 16, energyCell: 6 }, { isotope: 8, biofibre: 6, energyCell: 8 }],
  scanner: [{ crystal: 5, energyCell: 4, polymer: 4 }, { crystal: 9, energyCell: 7, polymer: 8 }, { xenocrystal: 8, isotope: 4, biofibre: 3 }],
  suit: [{ polymer: 8, biofibre: 3 }, { polymer: 12, isotope: 4, biofibre: 6 }, { xenocrystal: 6, isotope: 8, biofibre: 10 }]
};
function canAfford(cost: Partial<typeof inventory>) {
  return (Object.keys(cost) as (keyof typeof inventory)[]).every(key => inventory[key] >= (cost[key] || 0));
}
function payCost(cost: Partial<typeof inventory>) {
  (Object.keys(cost) as (keyof typeof inventory)[]).forEach(key => { inventory[key] -= cost[key] || 0; });
}
function formatCost(cost: Partial<typeof inventory>) {
  return Object.entries(cost).map(([key, value]) => key.toUpperCase() + ' ' + value).join(' · ');
}
function refreshUpgrades() {
  const levels = { engine: shipEngineTier, tank: fuelTankTier, scanner: scannerTier, suit: suitTier };
  (Object.keys(upgradeButtons) as (keyof typeof upgradeButtons)[]).forEach(kind => {
    const level = levels[kind];
    const cost = upgradeCosts[kind][level];
    const button = upgradeButtons[kind];
    button.disabled = !shipBuilt || !cost || !canAfford(cost);
    button.textContent = !shipBuilt ? 'CONSTRUCT SHIP TO UNLOCK UPGRADES' : !cost ? kind.toUpperCase() + ' · MAX TIER' : 'UPGRADE ' + kind.toUpperCase() + ' · TIER ' + (level + 1) + ' · ' + formatCost(cost);
  });
}
function buyUpgrade(kind: keyof typeof upgradeButtons) {
  const levels = { engine: shipEngineTier, tank: fuelTankTier, scanner: scannerTier, suit: suitTier };
  const cost = upgradeCosts[kind][levels[kind]];
  if (!shipBuilt || !cost || !canAfford(cost)) return;
  payCost(cost);
  if (kind === 'engine') shipEngineTier++;
  if (kind === 'tank') { fuelTankTier++; maxShipFuel = configuredStats(activeBlueprintId, activeShipConfiguration).fuel + fuelTankTier * 25; shipFuel = Math.min(maxShipFuel, shipFuel + 25); }
  if (kind === 'scanner') scannerTier++;
  if (kind === 'suit') { suitTier++; suitIntegrity = 100; }
  refreshShipyard(); saveGame();
}
upgradeButtons.engine.addEventListener('click', () => buyUpgrade('engine'));
upgradeButtons.tank.addEventListener('click', () => buyUpgrade('tank'));
upgradeButtons.scanner.addEventListener('click', () => buyUpgrade('scanner'));
upgradeButtons.suit.addEventListener('click', () => buyUpgrade('suit'));
const fuelCanisterButton = document.createElement('button');
fuelCanisterButton.className = 'ship-action secondary';
fuelCanisterButton.addEventListener('click', () => {
  const cost = { alloy: 3, polymer: 4, energyCell: 1 };
  if (!shipBuilt || view !== 'earth' || !canAfford(cost) || !hasRareCargoSpace(8)) return;
  payCost(cost);
  inventory.fuelCanister++;
  refreshShipyard();
  saveGame();
});
document.querySelector('#shipyard')!.append(fuelCanisterButton);
const repairHullButton = document.createElement('button');
repairHullButton.className = 'ship-action secondary';
repairHullButton.addEventListener('click', () => {
  const cost = { alloy: 6, polymer: 4 };
  if (!shipBuilt || view !== 'earth' || hullIntegrity >= 100 || !canAfford(cost)) return;
  payCost(cost); hullIntegrity = 100; refreshShipyard(); saveGame();
});
document.querySelector('#shipyard')!.append(repairHullButton);
const repairSuitButton = document.createElement('button');
repairSuitButton.className = 'ship-action secondary';
repairSuitButton.textContent = 'REPAIR SUIT · 3 BIOFIBRE + 2 ISOTOPE';
repairSuitButton.addEventListener('click', () => {
  if (inventory.biofibre < 3 || inventory.isotope < 2 || suitIntegrity >= 100) return;
  inventory.biofibre -= 3; inventory.isotope -= 2; suitIntegrity = 100;
  refreshShipyard(); saveGame();
});
document.querySelector('#shipyard')!.append(repairSuitButton);
const refuelButton = document.createElement('button');
refuelButton.className = 'ship-action secondary';
refuelButton.addEventListener('click', () => {
  if (!shipBuilt || view !== 'earth' || inventory.energyCell < 1 || shipFuel >= maxShipFuel) return;
  inventory.energyCell -= 1;
  shipFuel = Math.min(maxShipFuel, shipFuel + 20);
  refreshShipyard();
  saveGame();
});
document.querySelector('#shipyard')!.append(refuelButton);

function getSelectedBlueprint() { return getShipBlueprint(selectedBlueprintId); }
function isBlueprintOwned(id: string) { return ownedBlueprintIds.includes(id); }
function refreshBlueprintPreview() {
  const panel = document.querySelector('#shipyard');
  if (isBlueprintOwned(selectedBlueprintId) || constructionRemaining > 0) { if (blueprintPreview) blueprintPreview.visible = false; return; }
  if (!blueprintPreview || blueprintPreview.userData.blueprintId !== selectedBlueprintId) {
    if (blueprintPreview) earthWorld.remove(blueprintPreview);
    blueprintPreview = createBlueprintPreview(getSelectedBlueprint());
    blueprintPreview.userData.blueprintId = selectedBlueprintId;
    blueprintPreview.position.set(player.position.x - 5.2, player.position.y + 2.1, player.position.z - 2.2);
    earthWorld.add(blueprintPreview);
  }
  blueprintPreview.visible = view === 'earth' && !!panel && !panel.classList.contains('hidden');
}
let lastBlueprintCatalogKey = '';
function refreshBlueprintCatalog() {
  const catalogKey = civilizationTier + ':' + view + ':' + constructionRemaining + ':' + ownedBlueprintIds.join(',') + ':' + activeBlueprintId + ':' + blueprintSearch.value.trim().toLowerCase() + ':' + selectedBlueprintId;
  if (catalogKey === lastBlueprintCatalogKey) return;
  lastBlueprintCatalogKey = catalogKey;
  blueprintSelector.innerHTML = '';
  const available = SHIP_BLUEPRINTS.filter(blueprint => blueprint.tier <= civilizationTier + 1);
  const query = blueprintSearch.value.trim().toLowerCase();
  const filtered = SHIP_BLUEPRINTS.filter(blueprint => (blueprint.name + ' ' + blueprint.family).toLowerCase().includes(query));
  for (const blueprint of filtered) {
    const unlocked = blueprint.tier <= civilizationTier + 1;
    const button = document.createElement('button');
    button.type = 'button';
    const owned = isBlueprintOwned(blueprint.id);
    const active = blueprint.id === activeBlueprintId;
    button.className = 'blueprint-option' + (blueprint.id === selectedBlueprintId ? ' selected' : '') + (!unlocked ? ' locked' : '') + (owned ? ' owned' : '');
    button.disabled = !unlocked || constructionRemaining > 0 || (owned && (active || view !== 'earth'));
    button.innerHTML = '<strong>' + blueprint.name + '</strong><small>' + (!unlocked ? 'LOCKED · UNLOCK TYPE ' + Math.max(0, blueprint.tier - 1) : owned ? (active ? 'ACTIVE SHIP' : 'OWNED · TAP TO SWITCH AT EARTH') : blueprint.family + ' · TIER ' + blueprint.tier) + '</small>';
    button.addEventListener('click', () => {
      if (!unlocked || constructionRemaining > 0) return;
      if (owned) { if (view === 'earth') activateFleetShip(blueprint.id); return; }
      selectedBlueprintId = blueprint.id;
      shipConfiguration = { ...(blueprintConfigurations[blueprint.id] || { speed: 0, fuel: 0, cargo: 0, durability: 0 }) };
      blueprintConfigurations[blueprint.id] = { ...shipConfiguration };
      for (const key of Object.keys(configurationSelects) as (keyof ShipConfiguration)[]) configurationSelects[key].value = String(shipConfiguration[key]);
      required = configuredRequirements(blueprint.id, shipConfiguration);
      pendingShipClass = blueprint.hull;
      saveGame();
      refreshShipyard();
    });
    blueprintSelector.append(button);
  }
  const locked = SHIP_BLUEPRINTS.length - available.length;
  const note = document.createElement('small');
  note.className = 'blueprint-locked-note';
  note.textContent = filtered.length === 0 ? 'NO MATCHING BLUEPRINTS.' : locked ? locked + ' of ' + SHIP_BLUEPRINTS.length + ' designs locked. Advance civilization technology to unlock them. · FLEET ' + ownedBlueprintIds.length : 'FLEET ' + ownedBlueprintIds.length + ' · TAP AN OWNED DESIGN TO SWITCH YOUR ACTIVE SHIP AT EARTH.';
  blueprintSelector.append(note);
}
blueprintSearch.addEventListener('input', refreshBlueprintCatalog);
function refreshBlueprintDetails() {
  const blueprint = getSelectedBlueprint();
  const deposited = workshopDeposits[blueprint.id] || {};
  const rows = Object.entries(required).map(([key, amount]) => {
    const material = key as keyof typeof inventory;
    const submitted = deposited[material] || 0;
    const remaining = Math.max(0, amount - submitted);
    return key.toUpperCase() + ' · ' + submitted + '/' + amount + ' SUBMITTED · ' + remaining + ' NEEDED' + (remaining ? ' · ' + getMaterialSearchIntel(material as Parameters<typeof getMaterialSearchIntel>[0]) : '');
  });
  const stats = configuredStats(blueprint.id, shipConfiguration);
  blueprintDetails.textContent = blueprint.name + ' · ' + blueprint.description + '\nSPEED ' + stats.speed + ' · FUEL ' + stats.fuel + ' · CARGO ' + stats.cargo + ' · DURABILITY ' + stats.durability + ' · RANGE ' + stats.range + 'x\n' + rows.join('\n') + '\nRegional guidance only: explore the indicated broad area; no exact deposit coordinates are provided.';
  for (const key of Object.keys(configurationSelects) as (keyof ShipConfiguration)[]) configurationSelects[key].disabled = view !== 'earth' || isBlueprintOwned(blueprint.id) || constructionRemaining > 0 || Object.values(deposited).some(value => (value || 0) > 0);
  const allSubmitted = workshopMaterialsReady(deposited, required);
  const canSubmit = canDepositWorkshopMaterials(inventory, deposited, required);
  const owned = isBlueprintOwned(blueprint.id);
  submitMaterialsButton.disabled = view !== 'earth' || owned || constructionRemaining > 0 || !canSubmit;
  submitMaterialsButton.textContent = owned ? 'SHIP ALREADY IN FLEET' : allSubmitted ? 'ALL MATERIALS SUBMITTED · ENGINEERS READY' : 'SUBMIT AVAILABLE MATERIALS TO ENGINEERS';
  buildShipButton.disabled = view !== 'earth' || owned || constructionRemaining > 0 || !allSubmitted;
  buildShipButton.textContent = owned ? (blueprint.id === activeBlueprintId ? 'THIS IS YOUR ACTIVE SHIP' : 'OWNED · SELECT DESIGN TO SWITCH SHIP') : constructionRemaining > 0 ? 'ENGINEERS BUILDING · ' + Math.ceil(constructionRemaining) + ' SEC' : allSubmitted ? 'START CONSTRUCTION' : 'MATERIALS NOT YET SUBMITTED';
  constructionProgressReadout.textContent = constructionRemaining > 0 ? 'WORKSHOP ASSEMBLY · ' + Math.round((1 - constructionRemaining / 14) * 100) + '% COMPLETE' : owned ? 'BLUEPRINT ALREADY IN YOUR FLEET' : 'ENGINEERS STANDING BY';
  constructionProgressReadout.classList.toggle('active', constructionRemaining > 0 || owned);
}
submitMaterialsButton.addEventListener('click', () => {
  if (view !== 'earth' || isBlueprintOwned(selectedBlueprintId) || constructionRemaining > 0) return;
  const blueprint = getSelectedBlueprint();
  const deposited = workshopDeposits[blueprint.id] || {};
  const result = depositWorkshopMaterials(inventory, deposited, required);
  Object.assign(inventory, result.inventory);
  workshopDeposits[blueprint.id] = result.deposits;
  refreshShipyard();
  saveGame();
});
function refreshShipyard() {
  refreshBlueprintCatalog();
  refreshBlueprintDetails();
  refreshBlueprintPreview();
  refreshStationWorkshop();
  inventoryReadout.textContent = `ALLOY ${inventory.alloy}/${required.alloy} · CRYSTAL ${inventory.crystal}/${required.crystal} · POLYMER ${inventory.polymer}/${required.polymer} · ENERGY ${inventory.energyCell}/${required.energyCell} · XENO ${inventory.xenocrystal} · ISOTOPE ${inventory.isotope} · BIOFIBRE ${inventory.biofibre} · FUEL CANISTERS ${inventory.fuelCanister} · CARGO ${cargoUsed()}/${cargoCapacityForClass()}`;
  const deposited = workshopDeposits[selectedBlueprintId] || {};
  const ready = workshopMaterialsReady(deposited, required);
  for (const kind of Object.keys(shipClassButtons) as ShipClass[]) {
    shipClassButtons[kind].classList.toggle('selected', (shipBuilt ? selectedRefitClass : shipClass) === kind);
    shipClassButtons[kind].disabled = false;
  }
  buildShipButton.disabled = view !== 'earth' || !ready || isBlueprintOwned(selectedBlueprintId) || constructionRemaining > 0;
  buildShipButton.textContent = isBlueprintOwned(selectedBlueprintId) ? 'BLUEPRINT ALREADY OWNED' : constructionRemaining > 0 ? 'ENGINEERS BUILDING · ' + Math.ceil(constructionRemaining) + ' SEC' : ready ? 'START CONSTRUCTION' : 'MATERIALS NOT YET SUBMITTED';
  launchShipButton.disabled = !shipBuilt || constructionRemaining > 0;
  launchShipButton.textContent = constructionRemaining > 0 ? 'ENGINEERS BUILDING · LAUNCH LOCKED' : 'LAUNCH ACTIVE SHIP';
  refuelButton.disabled = !shipBuilt || view !== 'earth' || inventory.energyCell < 1 || shipFuel >= maxShipFuel;
  refuelButton.textContent = !shipBuilt ? 'REFUELING LOCKED · CONSTRUCT STARSHIP' : view !== 'earth' ? 'REFUEL AT EARTH SHIPYARD' : shipFuel >= maxShipFuel ? 'FUEL TANK FULL' : 'REFUEL +20 · 1 ENERGY CELL · CURRENT ' + Math.round(shipFuel) + '/' + maxShipFuel;
  fuelCanisterButton.disabled = !shipBuilt || view !== 'earth' || !canAfford({ alloy: 3, polymer: 4, energyCell: 1 }) || !hasRareCargoSpace(8);
  fuelCanisterButton.textContent = !shipBuilt ? 'RESERVE FUEL LOCKED · CONSTRUCT SHIP' : view !== 'earth' ? 'CRAFT RESERVE CANISTERS AT EARTH' : !hasRareCargoSpace(8) ? 'CARGO HOLD FULL · NO CANISTER SPACE' : 'CRAFT FUEL CANISTER · +25 FUEL · 8 CARGO';
  repairHullButton.disabled = !shipBuilt || view !== 'earth' || hullIntegrity >= 100 || !canAfford({ alloy: 6, polymer: 4 });
  repairHullButton.textContent = !shipBuilt ? 'HULL REPAIR LOCKED' : view !== 'earth' ? 'HULL REPAIR AT EARTH SHIPYARD' : hullIntegrity >= 100 ? 'HULL INTEGRITY 100%' : 'REPAIR HULL ' + Math.round(hullIntegrity) + '% · 6 ALLOY + 4 POLYMER';
  shipStatus.textContent = shipBuilt ? 'ACTIVE SHIP: ' + getShipBlueprint(activeBlueprintId).name + ' · FLEET ' + ownedBlueprintIds.length + ' SHIPS · ' + shipClass + ' · ENGINE T' + shipEngineTier + ' · TANK T' + fuelTankTier + ' · SCANNER T' + scannerTier + ' · SUIT T' + suitTier + ' · CARGO ' + cargoUsed() + '/' + cargoCapacityForClass() + ' · RESERVE ' + inventory.fuelCanister + ' CANISTERS' : ready ? 'SHIPYARD: MATERIALS READY' : 'SHIPYARD: BLUEPRINT LOCKED · COLLECT RESOURCES ON EARTH';
  refitButton.hidden = true;
  refitButton.disabled = !shipBuilt || !ship || view !== 'earth' || selectedRefitClass === (ship?.userData.shipClass as ShipClass) || !canAfford(refitCosts[selectedRefitClass]);
  refitButton.textContent = shipBuilt ? 'REFIT TO ' + selectedRefitClass + ' · ' + formatCost(refitCosts[selectedRefitClass]) : 'REFIT UNAVAILABLE';
  refreshUpgrades();
}
refreshShipyard();
function refreshStationWorkshop() {
  stationNavButton.hidden = !stationBuilt;
  stationNavButton.disabled = !stationBuilt || !stationDocked;
  stationWorkshopStatus.textContent = stationBuilt ? 'ORBITAL OUTPOST ACTIVE · ' + Object.entries(stationModules).filter(([id,count]) => id !== 'CORE' && count > 0).length + '/4 SERVICE MODULES ONLINE' : 'BUILD THE COMMAND CORE TO ESTABLISH YOUR FIRST ORBITAL OUTPOST.';
  for (const module of STATION_MODULES) {
    const button = stationModuleButtons.get(module.id)!;
    const installed = stationModules[module.id] > 0;
    const locked = module.id !== 'CORE' && !stationBuilt;
    button.disabled = !canBuildStationModule(module.id, stationModules, inventory, shipBuilt, view === 'earth');
    button.textContent = installed ? module.name + ' · INSTALLED' : locked ? module.name + ' · BUILD COMMAND CORE FIRST' : module.name + ' · ' + formatCost(module.cost);
  }
}
function refreshOrbitalStation() {
  if (orbitalStation) { scene.remove(orbitalStation); orbitalStation = null; }
  if (!stationBuilt) return;
  orbitalStation = createOrbitalStation(stationModules);
  const earth = atlas.destinations.get('EARTH');
  orbitalStation.position.copy(earth?.position || new THREE.Vector3(28, 0, 0)).add(new THREE.Vector3(0, 38, 0));
  scene.add(orbitalStation);
  orbitalStation.visible = view === 'flight' || view === 'cosmos';
}
refreshOrbitalStation();
function createStarship() {
  const previousPosition = ship?.position.clone();
  const previousRotation = ship?.rotation.clone();
  if (ship) { earthWorld.remove(ship); ship = null; }
  shipBuilt = true;
  ship = new THREE.Group();
  const blueprint = getShipBlueprint(activeBlueprintId);
  const blueprintFamily = blueprint.family;
  const blueprintVariant = Number(activeBlueprintId.split('-').pop()) || 1;
  ship.userData.shipClass = shipClass;
  ship.userData.blueprintId = activeBlueprintId;
  ship.userData.blueprintName = getShipBlueprint(activeBlueprintId).name;
  ship.userData.blueprintStats = configuredStats(activeBlueprintId, activeShipConfiguration);
  ship.userData.hullIntegrity = hullIntegrity;
  const hullGeometry = shipClass === 'SCOUT' ? new THREE.ConeGeometry(0.92, 5.6, 10) : shipClass === 'HAULER' ? new THREE.BoxGeometry(5.6, 1.55, 2.65) : new THREE.CapsuleGeometry(1.05, 4.8, 6, 12);
  const hull = new THREE.Mesh(hullGeometry, new THREE.MeshPhysicalMaterial({ color: blueprint.accent, metalness: 0.78, roughness: 0.24, clearcoat: 0.72, clearcoatRoughness: 0.18 }));
  hull.rotation.z = shipClass === 'SCOUT' ? -Math.PI / 2 : shipClass === 'HAULER' ? 0 : Math.PI / 2;
  hull.castShadow = true;
  ship.add(hull);
  if (shipClass === 'SCOUT') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 4.3), new THREE.MeshStandardMaterial({ color: 0x526f89, metalness: 0.72, roughness: 0.34 }));
    wing.position.set(-0.45, -0.12, 0); wing.castShadow = true; ship.add(wing);
  } else if (shipClass === 'HAULER') {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.25), new THREE.MeshStandardMaterial({ color: 0x6d6255, metalness: 0.62, roughness: 0.48 }));
      pod.position.set(-0.3, -0.1, side * 2.05); pod.castShadow = true; ship.add(pod);
    }
  }
  const blueprintTrim = new THREE.MeshStandardMaterial({ color: blueprint.accent, metalness: 0.72, roughness: 0.3, emissive: blueprint.accent, emissiveIntensity: 0.08 });
  const blueprintDark = new THREE.MeshStandardMaterial({ color: 0x263c4b, metalness: 0.82, roughness: 0.38 });
  if (blueprintFamily === 'RESEARCH') {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.4 + blueprintVariant * 0.12, 8), blueprintDark);
    mast.position.set(-0.2, 1.25, 0); ship.add(mast);
    const dish = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.09, 8, 32), blueprintTrim);
    dish.position.set(-0.2, 2.45 + blueprintVariant * 0.12, 0); dish.rotation.x = Math.PI / 2; ship.add(dish);
    for (const side of [-1, 1]) { const sensor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.7), blueprintTrim); sensor.position.set(0, 0.5, side * 2.6); ship.add(sensor); }
  } else if (blueprintFamily === 'INDUSTRIAL') {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(3.1 + blueprintVariant * 0.12, 1.45, 1.45), blueprintDark);
      pod.position.set(-0.2, -0.25, side * 2.55); pod.castShadow = true; ship.add(pod);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.5), blueprintTrim);
      stripe.position.set(-0.2, 0.51, side * 2.55); ship.add(stripe);
    }
  } else if (blueprintFamily === 'INTERCEPTOR') {
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 2.2), blueprintTrim);
      fin.position.set(0.25, -0.08, side * 2.1); fin.rotation.y = side * -0.18; ship.add(fin);
    }
  } else if (blueprintFamily === 'DEEP SPACE') {
    for (const side of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.4 + blueprintVariant * 0.16, 12), blueprintDark);
      tank.rotation.z = Math.PI / 2; tank.position.set(-0.8, -0.75, side * 1.9); ship.add(tank);
      const solar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 1.7), blueprintTrim);
      solar.position.set(-0.2, 0.7, side * 3.8); ship.add(solar);
    }
  } else if (blueprintFamily === 'DEFENCE') {
    for (const side of [-1, 1]) {
      const armour = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 0.45), blueprintDark);
      armour.position.set(-0.1, 0.18, side * 1.55); ship.add(armour);
      const shield = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 8), blueprintTrim);
      shield.position.set(0.8, 0.65, side * 2.0); ship.add(shield);
    }
  } else if (blueprintFamily === 'COLONY') {
    const habitatRing = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.28, 10, 48), blueprintTrim);
    habitatRing.rotation.y = Math.PI / 2; habitatRing.position.x = -0.25; ship.add(habitatRing);
    for (const side of [-1, 1]) {
      const habitat = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 3.4, 14), blueprintDark);
      habitat.rotation.z = Math.PI / 2; habitat.position.set(-0.3, 0.65, side * 2.35); ship.add(habitat);
      const greenhouse = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 8), blueprintTrim);
      greenhouse.position.set(0.5, 1.15, side * 3.25); ship.add(greenhouse);
    }
  } else if (blueprintFamily === 'CONSTRUCTION') {
    for (const side of [-1, 1]) {
      const cargoPod = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.7, 1.5), blueprintDark);
      cargoPod.position.set(-0.4, -0.45, side * 2.35); ship.add(cargoPod);
      const crane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), blueprintTrim);
      crane.position.set(-1.25, 1.55, side * 2.5); ship.add(crane);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.18), blueprintTrim);
      boom.position.set(-0.25, 2.95, side * 2.5); ship.add(boom);
    }
    const solarBridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 7.2), blueprintTrim);
    solarBridge.position.y = 1.25; ship.add(solarBridge);
  } else if (blueprintFamily === 'ADVANCED EXPLORATION' || blueprintFamily === 'INTERSTELLAR') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8 + blueprintVariant * 0.12, blueprintFamily === 'INTERSTELLAR' ? 0.16 : 0.1, 10, 64), blueprintTrim);
    ring.rotation.y = Math.PI / 2; ring.position.x = -0.2; ship.add(ring);
    if (blueprintFamily === 'INTERSTELLAR') {
      for (const side of [-1, 1]) {
        const habitat = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 2.8, 12), blueprintDark);
        habitat.rotation.z = Math.PI / 2; habitat.position.set(-0.5, 1.0, side * 2.7); ship.add(habitat);
      }
    }
  }
  if (blueprintVariant >= 5) {
    const dorsal = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 0.42), blueprintTrim);
    dorsal.position.set(-0.1, 0.9, 0); ship.add(dorsal);
  }
  if (shipClass === 'EXPLORER' || shipClass === 'HAULER') {
    const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x1e4f70, metalness: 0.72, roughness: 0.3, emissive: 0x0a263c, emissiveIntensity: 0.25 });
    for (const side of [-1, 1]) {
      const boom = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.12), new THREE.MeshStandardMaterial({ color: 0x8299a5, metalness: 0.82, roughness: 0.28 }));
      boom.position.set(-0.15, 0.45, side * (shipClass === 'HAULER' ? 3.1 : 2.15));
      ship.add(boom);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 1.35), panelMaterial);
      panel.position.set(-0.15, 0.48, side * (shipClass === 'HAULER' ? 4.0 : 3.0));
      ship.add(panel);
      for (let stripe = -1; stripe <= 1; stripe++) {
        const cell = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: 0x69c8e5 }));
        cell.position.set(-0.15, 0.535, side * (shipClass === 'HAULER' ? 4.0 : 3.0) + stripe * 0.38);
        ship.add(cell);
      }
    }
  }
  if (scannerTier > 0) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 1.05 + scannerTier * 0.22, 8), new THREE.MeshStandardMaterial({ color: 0x9eabb4, metalness: 0.85, roughness: 0.25 }));
    mast.position.set(0.1, 1.05, 0);
    ship.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.62 + scannerTier * 0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: 0x82bdc7, metalness: 0.7, roughness: 0.24, side: THREE.DoubleSide }));
    dish.position.set(0.1, 1.65 + scannerTier * 0.22, 0);
    dish.rotation.x = Math.PI;
    ship.add(dish);
    const scannerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.12 + scannerTier * 0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0x73f5df }));
    scannerGlow.position.set(0.1, 1.58 + scannerTier * 0.22, 0);
    ship.add(scannerGlow);
  }
  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 28, 20),
    new THREE.MeshPhysicalMaterial({ color: 0x48b9d4, metalness: 0.18, roughness: 0.08, transmission: 0.42, thickness: 0.65, ior: 1.32, transparent: true, opacity: 0.94, clearcoat: 1, clearcoatRoughness: 0.06 })
  );
  cockpit.scale.set(1.38, 0.72, 0.92);
  cockpit.position.set(2.3, 0.55, 0);
  ship.add(cockpit);
  const cockpitFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.075, 10, 36),
    new THREE.MeshPhysicalMaterial({ color: 0x253e4e, metalness: 0.88, roughness: 0.22, clearcoat: 0.45 })
  );
  cockpitFrame.scale.set(1.34, 0.72, 1);
  cockpitFrame.position.copy(cockpit.position);
  cockpitFrame.rotation.y = Math.PI / 2;
  ship.add(cockpitFrame);
  const engineCasing = new THREE.MeshPhysicalMaterial({ color: 0x354c5c, metalness: 0.86, roughness: 0.24, clearcoat: 0.5 });
  const engineGlow = new THREE.MeshBasicMaterial({ color: 0x51dfff, transparent: true, opacity: 0.88 });
  for (const side of [-1, 1]) {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.7, 2.2, 20), engineCasing);
    engine.rotation.z = Math.PI / 2;
    engine.position.set(-2.2, 0, side * 1.1);
    ship.add(engine);
    const nozzle = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.09, 10, 28), blueprintDark);
    nozzle.rotation.y = Math.PI / 2;
    nozzle.position.set(-3.22, 0, side * 1.1);
    ship.add(nozzle);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), engineGlow);
    glow.position.set(-3.35, 0, side * 1.1);
    ship.add(glow);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 2.1, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x3daeff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    plume.rotation.z = -Math.PI / 2;
    plume.position.set(-4.35, 0, side * 1.1);
    ship.add(plume);
  }
  ship.position.copy(previousPosition || new THREE.Vector3(player.position.x, player.position.y + 2.2, player.position.z - 5));
  if (previousRotation) ship.rotation.copy(previousRotation);
  if (!previousPosition) shipVelocity.set(0, 0, 0);
  earthWorld.add(ship);
  player.visible = false;
  refreshShipyard();
}
function activateFleetShip(blueprintId: string) {
  if (view !== 'earth' || constructionRemaining > 0 || !isBlueprintOwned(blueprintId) || blueprintId === activeBlueprintId) return;
  syncActiveFleetState();
  const state = fleetShipStates[blueprintId];
  if (!state) return;
  activeBlueprintId = blueprintId; selectedBlueprintId = blueprintId;
  activeShipConfiguration = { ...state.configuration }; shipConfiguration = { ...state.configuration };
  blueprintConfigurations[blueprintId] = { ...state.configuration };
  shipClass = state.shipClass; selectedRefitClass = shipClass;
  shipEngineTier = state.engineTier; fuelTankTier = state.fuelTankTier; scannerTier = state.scannerTier; suitTier = state.suitTier;
  suitIntegrity = state.suitIntegrity; hullIntegrity = state.hullIntegrity;
  maxShipFuel = configuredStats(activeBlueprintId, activeShipConfiguration).fuel + fuelTankTier * 25;
  shipFuel = THREE.MathUtils.clamp(state.fuel, 0, maxShipFuel);
  required = configuredRequirements(selectedBlueprintId, shipConfiguration);
  shipVelocity.set(0, 0, 0); localStorage.setItem('omniverse-ship-class', shipClass);
  createStarship(); refreshShipyard(); saveGame();
}
function completeShipConstruction() {
  syncActiveFleetState();
  activeBlueprintId = pendingBlueprintId;
  selectedBlueprintId = pendingBlueprintId;
  shipConfiguration = { ...pendingShipConfiguration };
  activeShipConfiguration = { ...pendingShipConfiguration };
  blueprintConfigurations[activeBlueprintId] = { ...activeShipConfiguration };
  shipClass = pendingShipClass; selectedRefitClass = shipClass;
  shipEngineTier = 0; fuelTankTier = 0; scannerTier = 0; suitTier = 0;
  suitIntegrity = 100; hullIntegrity = 100;
  maxShipFuel = configuredStats(activeBlueprintId, activeShipConfiguration).fuel;
  shipFuel = maxShipFuel; shipBuilt = true;
  if (!ownedBlueprintIds.includes(activeBlueprintId)) ownedBlueprintIds.push(activeBlueprintId);
  fleetShipStates[activeBlueprintId] = { shipClass, configuration: { ...activeShipConfiguration }, fuel: shipFuel, hullIntegrity, engineTier: 0, fuelTankTier: 0, scannerTier: 0, suitTier: 0, suitIntegrity: 100 };
  shipVelocity.set(0, 0, 0); localStorage.setItem('omniverse-ship-class', shipClass);
  createStarship(); recordFirstExpeditionEvent({ type: 'SHIP_CONSTRUCTED' }); refreshShipyard(); saveGame();
}
buildShipButton.addEventListener('click', () => {
  const deposited = workshopDeposits[selectedBlueprintId] || {};
  const ready = Object.entries(required).every(([key, amount]) => (deposited[key as keyof typeof inventory] || 0) >= (amount || 0));
  if (view !== 'earth' || isBlueprintOwned(selectedBlueprintId) || constructionRemaining > 0 || !ready) return;
  pendingBlueprintId = selectedBlueprintId;
  pendingShipClass = getSelectedBlueprint().hull;
  pendingShipConfiguration = { ...shipConfiguration };
  constructionRemaining = 14;
  refreshShipyard();
  saveGame();
});
if (shipBuilt) createStarship();
launchShipButton.addEventListener('click', () => { if (!shipBuilt || !ship) return; setView('flight'); recordFirstExpeditionEvent({ type: 'SHIP_LAUNCHED' }); saveGame(); });
const destinationReadout = document.querySelector<HTMLDivElement>('#destination-readout')!;
const destinationTypes: Record<string, string> = { 'SYSTEM: ALPHA CENTAURI':'STAR SYSTEM · 3 PLANETARY ORBITS','SYSTEM: TRAPPIST':'STAR SYSTEM · RED DWARF','SYSTEM: KEPLER':'STAR SYSTEM · DEEP FRONTIER', 'ALPHA CENTAURI B1':'ALPHA CENTAURI · ROCKY WORLD', 'ALPHA CENTAURI B2':'ALPHA CENTAURI · OCEAN WORLD', 'ALPHA CENTAURI B3':'ALPHA CENTAURI · VOLCANIC WORLD', 'TRAPPIST-1B':'TRAPPIST · VOLCANIC WORLD', 'TRAPPIST-1C':'TRAPPIST · FOREST WORLD', 'TRAPPIST-1D':'TRAPPIST · ICE WORLD', 'KEPLER FRONTIER A':'KEPLER · ROCKY WORLD', 'KEPLER FRONTIER B':'KEPLER · FOREST WORLD', 'KEPLER FRONTIER C':'KEPLER · TWILIGHT WORLD','GALAXY: ANDROMEDA':'GALAXY · LOCAL GROUP','GALAXY: TRIANGULUM':'GALAXY · SPIRAL FRONTIER','GALAXY: SOMBRERO':'GALAXY · DISTANT SPIRAL', 'RIGEL-4':'EXOPLANET · ROCKY', 'NOVA PRIME':'EXOPLANET · TEMPERATE', 'AURELIA':'EXOPLANET · TEMPERATE', 'THALASSA':'EXOPLANET · OCEAN', 'CINDER':'EXOPLANET · VOLCANIC', 'MIRAGE':'EXOPLANET · TWILIGHT', MERCURY:'ROCKY PLANET',VENUS:'VOLCANIC CLOUD WORLD',EARTH:'OCEAN PLANET',MARS:'ARID PLANET',JUPITER:'GAS GIANT',SATURN:'RINGED GAS GIANT',URANUS:'ICE GIANT',NEPTUNE:'ICE GIANT',LUNA:'EARTH MOON',PHOBOS:'MARTIAN MOON',EUROPA:'OCEAN MOON',TITAN:'HYDROCARBON MOON',ENCELADUS:'GEYSER MOON',PLUTO:'DWARF PLANET','TRAPPIST-1E':'EXOPLANET · TEMPERATE','KEPLER-186F':'EXOPLANET · ROCKY',PYROXIS:'EXOPLANET · VOLCANIC',CRYON:'EXOPLANET · ICE',VESPER:'EXOPLANET · TWILIGHT' };
atlas.destinations.forEach((planet, name) => {
  const button = document.createElement('button');
  button.innerHTML = name + '<small>' + (destinationTypes[name] || 'CELESTIAL BODY') + '</small>';
  button.addEventListener('click', () => {
    selectedDestination = name;
    closeApproach = true;
    destinationTarget.copy(planet.position);
    destinationRadius = Number(planet.userData.radius) || 1;
    destinationList.querySelectorAll('button').forEach(item => item.classList.toggle('selected', item === button));
    destinationReadout.textContent = shipBuilt ? 'FLIGHT PLAN: ' + name + ' · NAVIGATION LOCKED — PILOT THE SHIP' : 'DESTINATION LOCKED: ' + name + ' · BUILD A STARSHIP TO TRAVEL';
    document.querySelector('#destinations')?.classList.add('hidden');
    if (shipBuilt) setView('flight'); else setView('cosmos');
  });
  destinationList.append(button);
});
const civList = document.querySelector('#civilization-list')!;
const civProgress = document.createElement('div');
civProgress.id = 'civ-progress'; civProgress.className = 'ship-readout';
const advanceCiv = document.createElement('button');
advanceCiv.className = 'ship-action';
function refreshCivilization() {
  const nextCost = civilizationCosts[civilizationTier + 1];
  civProgress.textContent = 'CURRENT: TYPE ' + civilizationTier + ' · RESEARCH ' + researchPoints + '/' + (nextCost ?? 'MAX');
  advanceCiv.disabled = civilizationTier >= 10 || researchPoints < nextCost;
  advanceCiv.textContent = civilizationTier >= 10 ? 'TYPE X ACHIEVED' : 'UNLOCK TYPE ' + (civilizationTier + 1) + ' · ' + nextCost + ' RESEARCH';
}
advanceCiv.addEventListener('click', () => {
  if (civilizationTier < 10 && researchPoints >= civilizationCosts[civilizationTier + 1]) {
    civilizationTier++;
    const structure = createCivilizationStructure(civilizationTier);
    if (activeSurface) {
      const angle = civilizationTier * 2.399;
      const latitude = Math.sin(civilizationTier * 1.7) * 0.55;
      const normal = new THREE.Vector3(Math.cos(latitude) * Math.cos(angle), Math.sin(latitude), Math.cos(latitude) * Math.sin(angle));
      structure.position.copy(normal).multiplyScalar(samplePlanetSurfaceRadius(selectedDestination, surfaceBiome, normal, activeSurface.radius) + 0.45);
      structure.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      activeSurface.group.add(structure);
    } else {
      structure.position.set(5 + civilizationTier * 1.8, heightAt(5 + civilizationTier * 1.8, 4), 4);
      earthWorld.add(structure);
    }
    refreshCivilization();
    refreshInfrastructure();
    saveGame();
    document.querySelector('#timeline-readout')!.textContent = 'CIVILIZATION ADVANCED TO TYPE ' + civilizationTier + ' · NEW FRONTIERS UNLOCKED';
  }
});
civList.append(civProgress);
civList.append(advanceCiv);
refreshCivilization();
const infrastructurePanel = document.createElement('div');
infrastructurePanel.className = 'infrastructure-panel';
const infrastructureTitle = document.createElement('strong');
infrastructureTitle.textContent = 'PLANETARY INDUSTRY NETWORK';
const infrastructureDescription = document.createElement('p');
infrastructureDescription.textContent = 'Build facilities on Earth. They generate resources and research over time while you explore.';
const infrastructureReadout = document.createElement('div');
infrastructureReadout.className = 'ship-readout';
infrastructurePanel.append(infrastructureTitle, infrastructureDescription, infrastructureReadout);
const infrastructureButtons = new Map<InfrastructureKind, HTMLButtonElement>();
const infrastructureSpecs: Record<InfrastructureKind, { tier: number; cost: Partial<typeof inventory>; output: string }> = {
  'SOLAR ARRAY': { tier: 1, cost: { alloy: 8, polymer: 4 }, output: '+1 ENERGY CELL / 30 SEC' },
  'MATERIALS REFINERY': { tier: 2, cost: { alloy: 10, crystal: 3 }, output: '1 ENERGY → +1 ALLOY / 30 SEC' },
  'RESEARCH LAB': { tier: 3, cost: { alloy: 8, crystal: 6, energyCell: 4 }, output: '2 ENERGY → +1 RESEARCH / 30 SEC' }
};
function refreshInfrastructure() {
  infrastructureReadout.textContent = 'SOLAR ' + infrastructure['SOLAR ARRAY'] + ' · REFINERY ' + infrastructure['MATERIALS REFINERY'] + ' · LAB ' + infrastructure['RESEARCH LAB'] + ' · NEXT OUTPUT IN ' + Math.ceil(30 - productionClock) + ' SEC';
  for (const kind of Object.keys(infrastructureSpecs) as InfrastructureKind[]) {
    const spec = infrastructureSpecs[kind];
    let button = infrastructureButtons.get(kind);
    if (!button) {
      button = document.createElement('button');
      button.className = 'ship-action secondary';
      button.addEventListener('click', () => {
        if (civilizationTier < spec.tier || !canAfford(spec.cost)) return;
        payCost(spec.cost);
        const count = ++infrastructure[kind];
        const structure = createCivilizationStructure(Math.min(10, spec.tier + count - 1));
        const x = 9 + spec.tier * 5 + count * 2.5;
        const z = kind === 'SOLAR ARRAY' ? -7 : kind === 'MATERIALS REFINERY' ? 7 : 12;
        structure.position.set(x, heightAt(x, z), z);
        structure.scale.setScalar(kind === 'SOLAR ARRAY' ? 0.65 : kind === 'MATERIALS REFINERY' ? 0.8 : 0.72);
        structure.userData.infrastructure = kind;
        earthWorld.add(structure);
        refreshInfrastructure();
        refreshShipyard();
        saveGame();
      });
      infrastructureButtons.set(kind, button);
      infrastructurePanel.append(button);
    }
    button.disabled = civilizationTier < spec.tier || !canAfford(spec.cost);
    button.textContent = kind + ' · ' + infrastructure[kind] + ' BUILT · ' + spec.output + ' · ' + (civilizationTier < spec.tier ? 'UNLOCK TYPE ' + spec.tier : 'BUILD · ' + formatCost(spec.cost));
  }
}
civList.append(infrastructurePanel);
refreshInfrastructure();
civilizationData.forEach(([level, name, description]) => {
  const row = document.createElement('div');
  row.className = 'civ-row';
  row.innerHTML = `<div class="civ-level">${level}</div><div><strong>TYPE ${level} · ${name}</strong><span>${description}</span></div>`;
  civList.append(row);
});

function setView(next: typeof view) {
  if (next === 'flight' && constructionRemaining > 0) { destinationReadout.textContent = 'ENGINEERS ARE BUILDING YOUR NEW SHIP · LAUNCH WILL UNLOCK WHEN COMPLETE'; return; }
  view = next;
  if (next !== 'surface' && activeSurface) activeSurface.group.visible = false;
  if (next === 'earth') {
    if (activeSurface) { scene.remove(activeSurface.group); activeSurface = null; }
    earthWorld.add(player);
    player.position.set(0, heightAt(0, 0), 0);
    player.rotation.set(0, 0, 0);
    if (temporalEra === 'PAST' || temporalEra === 'FUTURE') createTemporalLandmark(temporalEra);
  }
  const isEarth = next === 'earth';
  const isFlight = next === 'flight';
  const isSurface = next === 'surface';
  if (next !== 'flight' && stationDocked) { stationDocked = false; document.querySelector('#orbital-station')?.classList.add('hidden'); }
  if (orbitalStation) orbitalStation.visible = stationBuilt && (isFlight || next === 'cosmos');
  if (next !== 'flight') stationNavButton.disabled = true;
  stationDockButton.hidden = true;
  flightControls.classList.toggle('visible', isFlight);
  expeditionReadout.classList.toggle('visible', isSurface);
  surfaceAction.classList.toggle('visible', isFlight && !!ship && ship.position.distanceTo(destinationTarget) < destinationRadius + 9);
  earthWorld.visible = isEarth || isFlight;
  atlas.group.visible = !isEarth;
  player.visible = isEarth || isSurface;
  if (ship) ship.visible = isFlight || isEarth;
  scene.fog = isEarth ? fog : isSurface ? new THREE.Fog(0x182b38, 28, 85) : null;
  const navButtons = document.querySelectorAll<HTMLButtonElement>('[data-view]');
  navButtons.forEach(button => button.classList.toggle('active', button.dataset.view === next || (next === 'portal' && button.dataset.view === 'portal') || (next === 'blackhole' && button.dataset.view === 'blackhole')));
  controlHint.textContent = isEarth ? 'COLLECT GLOWING RESOURCES · LEFT STICK TO MOVE' : isSurface ? 'SURFACE EXPEDITION · LEFT STICK TO WALK' : isFlight ? 'PILOT STARSHIP · LEFT STICK TO THRUST · DRAG TO STEER' : closeApproach && next === 'cosmos' ? 'CELESTIAL CLOSE APPROACH · DRAG TO ORBIT' : 'EXPLORE THE CELESTIAL ATLAS';
  lookHint.textContent = isEarth ? 'TOUCH TO LOOK' : 'DRAG TO ORBIT';
  worldLabel.textContent = isEarth ? 'EARTH · FRONTIER BIOME' : isSurface ? selectedDestination + ' · ' + surfaceBiome : isFlight ? 'STARSHIP · DEEP SPACE FLIGHT' : next === 'portal' ? 'WORMHOLE · CHRONO GATE' : next === 'blackhole' ? 'SINGULARITY · EVENT HORIZON' : closeApproach ? selectedDestination + ' · CELESTIAL APPROACH' : 'LOCAL GROUP · CELESTIAL ATLAS';
  refreshShipyard();
}

document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button => {
  button.addEventListener('click', () => setView(button.dataset.view as typeof view));
});
document.querySelectorAll<HTMLButtonElement>('[data-panel]').forEach(button => {
  button.addEventListener('click', () => {
    const id = button.dataset.panel!;
    const panel = document.getElementById(id)!;
    if (id === 'orbital-station' && !stationDocked) return;
    panel.classList.toggle('hidden');
    document.querySelectorAll('.panel').forEach(other => { if (other !== panel) other.classList.add('hidden'); });
    refreshBlueprintPreview();
    if (id === 'orbital-station') refreshStationPanel();
  });
});
document.querySelectorAll<HTMLButtonElement>('.close-panel').forEach(button => button.addEventListener('click', () => { button.closest('.panel')?.classList.add('hidden'); refreshBlueprintPreview(); }));
document.querySelectorAll<HTMLButtonElement>('[data-era]').forEach(button => {
  button.addEventListener('click', () => {
    temporalEra = button.dataset.era!;
    saveGame();
    createTemporalLandmark(temporalEra);
    document.querySelectorAll('[data-era]').forEach(other => other.classList.toggle('selected', other === button));
    document.querySelector('#timeline-readout')!.textContent = `TEMPORAL COORDINATE: ${temporalEra} · ${button.dataset.year}`;
    const tint = temporalEra === 'PAST' ? 0xb78a56 : temporalEra === 'FUTURE' ? 0x7ab8cf : temporalEra === 'PARADOX' ? 0x9a72d5 : 0xffffff;
    if (view === 'surface' && activeSurface) {
      const terrain = activeSurface.group.children.find(child => child.name === 'PROCEDURAL BIOME TERRAIN') as THREE.Mesh | undefined;
      if (terrain && terrain.material instanceof THREE.MeshStandardMaterial) terrain.material.color.setHex(tint);
    }
    if (temporalEra === 'PARADOX') {
      fog.color.set(0x40336f);
      scene.background = new THREE.Color(0x17112f);
      triggerParadoxEvent();
    } else if (view === 'earth') {
      fog.color.set(temporalEra === 'PAST' ? 0x9e8d71 : temporalEra === 'FUTURE' ? 0x9aa9bb : 0x9ab9c3);
      scene.background = fog.color;
    }
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-era]').forEach(button => button.classList.toggle('selected', button.dataset.era === temporalEra));
const restoredEraButton = document.querySelector<HTMLButtonElement>('[data-era="' + temporalEra + '"]');
if (restoredEraButton) document.querySelector('#timeline-readout')!.textContent = 'TEMPORAL COORDINATE: ' + temporalEra + ' · ' + restoredEraButton.dataset.year;
const paradoxEvents = document.querySelector('#paradox-events')!;
function createTemporalLandmark(era: string) {
  if (temporalAnomaly?.parent) temporalAnomaly.parent.remove(temporalAnomaly);
  temporalAnomaly = null;
  if (era === 'PRESENT' || era === 'PARADOX') return;
  const landmark = new THREE.Group();
  landmark.name = era + ' TIMELINE LANDMARK';
  const material = new THREE.MeshStandardMaterial({
    color: era === 'PAST' ? 0x8c7554 : 0x79cce0,
    emissive: era === 'FUTURE' ? 0x287eaa : 0x24180d,
    emissiveIntensity: era === 'FUTURE' ? 0.8 : 0.05,
    metalness: era === 'FUTURE' ? 0.72 : 0.18,
    roughness: era === 'FUTURE' ? 0.28 : 0.9
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, era === 'PAST' ? 4.8 : 6.4, 8), material);
  pillar.position.y = era === 'PAST' ? 2.4 : 3.2;
  landmark.add(pillar);
  const crown = new THREE.Mesh(
    era === 'PAST' ? new THREE.TorusGeometry(1.4, 0.16, 8, 32) : new THREE.TorusKnotGeometry(1.5, 0.12, 64, 8, 2, 3),
    new THREE.MeshBasicMaterial({ color: era === 'PAST' ? 0xc5a16a : 0x6ce6ff, transparent: true, opacity: 0.86 })
  );
  crown.position.y = era === 'PAST' ? 4.7 : 5.2;
  landmark.add(crown);
  if (activeSurface) {
    const normal = player.position.clone().normalize();
    landmark.position.copy(normal).multiplyScalar(samplePlanetSurfaceRadius(selectedDestination, surfaceBiome, normal, activeSurface.radius) + 0.4);
    landmark.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    activeSurface.group.add(landmark);
  } else {
    const x = player.position.x + 5;
    const z = player.position.z + 5;
    landmark.position.set(x, heightAt(x, z), z);
    earthWorld.add(landmark);
  }
  temporalAnomaly = landmark;
}
function triggerParadoxEvent() {
  paradoxEvents.innerHTML = '';
  const title = document.createElement('strong'); title.textContent = 'CHRONO-STORM: THE ECHO OF TOMORROW'; paradoxEvents.append(title);
  const copy = document.createElement('p'); copy.textContent = 'A future signal has appeared in the present. Choose whether to preserve the known timeline or follow the anomaly.'; paradoxEvents.append(copy);
  for (const [label, outcome] of [['ANCHOR THE TIMELINE','ANCHOR'],['FOLLOW THE ECHO','ECHO']]) { const choice = document.createElement('button'); choice.className = 'ship-action'; choice.textContent = label; choice.addEventListener('click', () => { temporalEra = outcome === 'ANCHOR' ? 'PRESENT' : 'PARADOX'; timelineBranch = outcome === 'ANCHOR' ? 'STABLE' : 'ECHO'; researchPoints += outcome === 'ECHO' ? 8 : 3; refreshCivilization(); saveGame();
      document.querySelectorAll<HTMLButtonElement>('[data-era]').forEach(button => button.classList.toggle('selected', button.dataset.era === temporalEra));
      if (outcome === 'ANCHOR') {
        const terrain = activeSurface?.group.children.find(child => child.name === 'PROCEDURAL BIOME TERRAIN') as THREE.Mesh | undefined;
        if (terrain && terrain.material instanceof THREE.MeshStandardMaterial) terrain.material.color.setHex(0xffffff);
        scene.background = new THREE.Color(view === 'surface' ? 0x0a1523 : 0x9ab9c3);
      } else {
        const terrain = activeSurface?.group.children.find(child => child.name === 'PROCEDURAL BIOME TERRAIN') as THREE.Mesh | undefined;
        if (terrain && terrain.material instanceof THREE.MeshStandardMaterial) terrain.material.color.setHex(0x9a72d5);
      }
      if (temporalAnomaly?.parent) temporalAnomaly.parent.remove(temporalAnomaly);
      temporalAnomaly = new THREE.Group();
      const anomalyRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.16, 10, 48), new THREE.MeshBasicMaterial({ color: outcome === 'ECHO' ? 0xb47aff : 0x70dfc4, transparent: true, opacity: 0.9 }));
      anomalyRing.rotation.x = Math.PI / 2.5; temporalAnomaly.add(anomalyRing);
      const anomalyCore = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 16), new THREE.MeshBasicMaterial({ color: outcome === 'ECHO' ? 0x4c267f : 0x1d796d, transparent: true, opacity: 0.32 })); temporalAnomaly.add(anomalyCore);
      if (activeSurface) { const normal = player.position.clone().normalize(); temporalAnomaly.position.copy(normal).multiplyScalar(activeSurface.radius + 0.5); temporalAnomaly.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), normal); activeSurface.group.add(temporalAnomaly); } else { temporalAnomaly.position.set(player.position.x + 5, player.position.y + 1, player.position.z + 5); earthWorld.add(temporalAnomaly); }
      scene.background = new THREE.Color(outcome === 'ECHO' ? 0x281746 : 0x142b39); fog.color.set(outcome === 'ECHO' ? 0x40336f : 0x9ab9c3); document.querySelector('#timeline-readout')!.textContent = outcome === 'ECHO' ? 'BRANCH CREATED: ECHO FUTURE · +8 RESEARCH · ANOMALY MANIFESTED' : 'TIMELINE ANCHORED · +3 RESEARCH · STABILITY RELAY MANIFESTED'; paradoxEvents.innerHTML = ''; }); paradoxEvents.append(choice); }
}

if (temporalEra === 'PAST' || temporalEra === 'FUTURE') createTemporalLandmark(temporalEra);

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < 700 ? 68 : 62;
  camera.updateProjectionMatrix();
  renderingArchitecture.setSize(innerWidth, innerHeight);
  renderScale = Math.min(renderScale, Math.min(devicePixelRatio, qualityCap));
  renderingArchitecture.setPixelRatio(renderScale);
}
window.addEventListener('resize', resize);
window.addEventListener('beforeunload', saveGame);

const desiredPosition = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
const flightAtmosphereFog = new THREE.FogExp2(0x86b9d8, 0.001);
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  elapsed += dt;
  updateWater(earthWater, elapsed, renderer, scene);
  updateEarthCloudShadows(earthTerrain, elapsed);
  updateFoliageWind(earthFoliage, elapsed);
  updateEarthWeather(earthSky, elapsed, 0.48 + Math.sin(elapsed * 0.0007) * 0.12);
  updateEarthAtmosphereEffects(earthAtmosphere, dt, elapsed);
  if (activePlanetaryVisuals && view === 'surface') activePlanetaryVisuals.update(dt);
  productionClock += dt;
  if (constructionRemaining > 0) {
    constructionRemaining = advanceWorkshopConstruction(constructionRemaining, dt);
    refreshBlueprintDetails();
    if (constructionRemaining <= 0) completeShipConstruction();
  }
  if (productionClock >= 30) {
    productionClock -= 30;
    let changed = false;
    if (infrastructure['SOLAR ARRAY'] > 0) {
      inventory.energyCell += infrastructure['SOLAR ARRAY'];
      changed = true;
    }
    if (infrastructure['MATERIALS REFINERY'] > 0 && inventory.energyCell > 0) {
      const output = Math.min(infrastructure['MATERIALS REFINERY'], inventory.energyCell);
      inventory.energyCell -= output;
      inventory.alloy += output;
      changed = true;
    }
    if (infrastructure['RESEARCH LAB'] > 0 && inventory.energyCell >= 2) {
      const powered = Math.min(infrastructure['RESEARCH LAB'], Math.floor(inventory.energyCell / 2));
      inventory.energyCell -= powered * 2;
      researchPoints += powered;
      changed = true;
    }
    if (changed) {
      refreshCivilization();
      refreshInfrastructure();
      refreshShipyard();
      saveGame();
    }
  }
  frames++;
  fpsTime += dt;
  if (fpsTime > 1) {
    const measuredFps = frames / fpsTime;
    fpsLabel.textContent = `${Math.round(measuredFps)} FPS`;
    renderStatsLabel.textContent = renderer.info.render.calls + ' DRAW · ' + Math.round(renderer.info.render.triangles / 1000) + 'K TRI';
    qualitySampleTime += fpsTime;
    if (qualitySampleTime >= 3 && mobileGPU) {
      const targetScale = measuredFps < 38 ? Math.max(0.75, renderScale - 0.12) : measuredFps > 55 ? Math.min(qualityCap, renderScale + 0.05) : renderScale;
      if (Math.abs(targetScale - renderScale) >= 0.04) {
        renderScale = targetScale;
        renderer.setPixelRatio(renderScale);
      }
      qualitySampleTime = 0;
    }
    frames = 0; fpsTime = 0;
  }

  if (view === 'earth' || view === 'flight' || view === 'surface') {
    const input = controls.getMovement();
    const forward = new THREE.Vector3(-Math.sin(controls.yaw), 0, -Math.cos(controls.yaw));
    const right = new THREE.Vector3(Math.cos(controls.yaw), 0, -Math.sin(controls.yaw));
    const velocity = forward.multiplyScalar(input.y).add(right.multiplyScalar(input.x));
    if (view === 'surface' && activeSurface) {
      const hazardousBiome = ['VOLCANIC BADLANDS','METHANE TUNDRA','ICE SHELF','LUNAR HIGHLANDS','FROZEN OCEAN'].includes(surfaceBiome);
      hazardTick += dt;
      if (hazardousBiome && hazardTick >= 1) {
        hazardTick = 0;
        suitIntegrity = Math.max(0, suitIntegrity - Math.max(0.15, 1.15 - suitTier * 0.32));
        saveGame();
      }
      const suitFactor = suitIntegrity <= 0 ? 0.45 : 1;
      expeditionReadout.textContent = 'SUIT INTEGRITY ' + Math.round(suitIntegrity) + '% · ' + (hazardousBiome ? (suitIntegrity <= 0 ? 'CRITICAL · MOVEMENT LIMITED' : 'ENVIRONMENTAL EXPOSURE') : 'SAFE ZONE') + ' · RESOURCE SECTORS: XENO NORTH HIGHLANDS · ISOTOPE SOUTH POLAR CRATERS · BIOFIBRE EQUATORIAL BELT';
      surfaceLongitude += input.x * dt * 0.75 * suitFactor;
      surfaceLatitude = THREE.MathUtils.clamp(surfaceLatitude + input.y * dt * 0.55 * suitFactor, -1.35, 1.35);
      const normal = new THREE.Vector3(Math.cos(surfaceLatitude) * Math.cos(surfaceLongitude), Math.sin(surfaceLatitude), Math.cos(surfaceLatitude) * Math.sin(surfaceLongitude));
      player.position.copy(normal).multiplyScalar(samplePlanetSurfaceRadius(selectedDestination, surfaceBiome, normal, activeSurface.radius) + 1.05);
      player.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      desiredTarget.copy(player.position);
      desiredPosition.copy(player.position).add(normal.clone().multiplyScalar(8));
      desiredPosition.add(new THREE.Vector3(-Math.sin(surfaceLongitude + controls.yaw), 0, Math.cos(surfaceLongitude + controls.yaw)).multiplyScalar(5 + controls.pitch * 3));
      for (const node of activeSurface.group.children) {
        if (node.userData.resource && !node.userData.collected && node.position.distanceTo(player.position) < 2.1 + scannerTier * 0.9) {
          if (!hasRareCargoSpace()) { document.querySelector('#landing-readout')!.textContent = 'CARGO HOLD FULL · RETURN TO EARTH OR REFIT TO HAULER'; continue; }
          node.userData.collected = true;
          node.visible = false;
          researchPoints += 2;
          const rareResource = node.userData.resource as 'xenocrystal' | 'isotope' | 'biofibre';
          inventory[rareResource]++;
          recordFirstExpeditionEvent({ type: 'RARE_SAMPLE_COLLECTED' });
          let missionCompletedNow = false;
          let surveyBonusIsotope = false;
          if (!completedExpeditions.includes(selectedDestination)) {
            expeditionSamples[selectedDestination] = (expeditionSamples[selectedDestination] || 0) + 1;
            if (expeditionSamples[selectedDestination] >= 3) {
              completedExpeditions.push(selectedDestination);
              researchPoints += 10;
              if (hasRareCargoSpace(2)) { inventory.isotope += 2; surveyBonusIsotope = true; }
              missionCompletedNow = true;
            }
          }
          if (rareResource === 'isotope') shipFuel = Math.min(maxShipFuel, shipFuel + 12);
          refreshCivilization();
          refreshInfrastructure();
          refreshShipyard();
          const resourceNodes = activeSurface.group.children.filter(child => !!child.userData.resource);
          const nodeIndex = resourceNodes.indexOf(node);
          if (nodeIndex >= 0) { collectedSurface[selectedDestination] ||= []; collectedSurface[selectedDestination].push(nodeIndex); }
          saveGame();
          document.querySelector('#landing-readout')!.textContent = (missionCompletedNow ? 'SURVEY CONTRACT COMPLETE · +10 RESEARCH · ISOTOPE +2 · ' : 'RESOURCE SECURED: ') + node.userData.resource.toUpperCase() + ' · +2 RESEARCH · ' + rareResource.toUpperCase() + ' +1' + (rareResource === 'isotope' ? ' · FUEL +12' : '') + (missionCompletedNow ? (surveyBonusIsotope ? ' · ISOTOPE +2 BONUS' : ' · CARGO FULL: BONUS ISOTOPE NOT STORED') : '') + ' · SURVEY ' + (completedExpeditions.includes(selectedDestination) ? 'COMPLETE' : (expeditionSamples[selectedDestination] || 0) + '/3');
        }
      }
    } else if (view === 'earth') {
      // Grounded character controller: acceleration, drag, gravity, terrain contact and jump.
      const desiredVelocity = velocity.clone().multiplyScalar(5.6);
      const response = input.lengthSq() > 0.001 ? 13.5 : 9.0;
      playerVelocity.x = THREE.MathUtils.damp(playerVelocity.x, desiredVelocity.x, response, dt);
      playerVelocity.z = THREE.MathUtils.damp(playerVelocity.z, desiredVelocity.z, response, dt);
      playerVerticalVelocity -= 19.2 * dt;
      if ((controls as any).jumpPressed && playerGrounded) { playerVerticalVelocity = 7.2; playerGrounded = false; }
      player.position.x += playerVelocity.x * dt;
      player.position.z += playerVelocity.z * dt;
      player.position.y += playerVerticalVelocity * dt;
      const groundY = heightAt(player.position.x, player.position.z);
      if (player.position.y <= groundY) { player.position.y = groundY; playerVerticalVelocity = 0; playerGrounded = true; }
      player.rotation.y = controls.yaw;
      const horizontalSpeed = Math.hypot(playerVelocity.x, playerVelocity.z);
      playerGait += dt * (3.2 + horizontalSpeed * 1.65);
      const gaitWeight = THREE.MathUtils.clamp(horizontalSpeed / 2.4, 0, 1);
      limbPivots[0].rotation.x = Math.sin(playerGait) * 0.58 * gaitWeight;
      limbPivots[2].rotation.x = -Math.sin(playerGait) * 0.58 * gaitWeight;
      limbPivots[1].rotation.x = -Math.sin(playerGait) * 0.72 * gaitWeight;
      limbPivots[3].rotation.x = Math.sin(playerGait) * 0.72 * gaitWeight;
      torso.rotation.z = -playerVelocity.x * 0.025;
      torso.rotation.x = -Math.min(horizontalSpeed, 5) * 0.018;
      player.position.y += playerGrounded ? Math.abs(Math.sin(playerGait * 2)) * gaitWeight * 0.035 : 0;
      headRig.rotation.y = Math.sin(elapsed * 0.32) * 0.035;
      for (const pickup of pickups) {
        pickup.rotation.y += dt * 0.8;
        pickup.position.y += Math.sin(elapsed * 1.8 + pickup.userData.phase) * dt * 0.12;
        if (pickup.visible && pickup.position.distanceTo(player.position) < 2.1 + scannerTier * 0.9) {
          const key = pickup.userData.resource as keyof typeof inventory;
          inventory[key]++;
          if (key === 'alloy' || key === 'crystal' || key === 'polymer' || key === 'energyCell') recordFirstExpeditionEvent({ type: 'EARTH_RESOURCE_COLLECTED', material: key });
          researchPoints += 1; refreshCivilization(); refreshInfrastructure();
          collectedEarth.push(pickups.indexOf(pickup));
          pickup.visible = false;
          saveGame();
          refreshShipyard();
        }
      }
      desiredTarget.set(player.position.x, player.position.y + 1.5, player.position.z);
      desiredPosition.set(desiredTarget.x + Math.sin(controls.yaw) * 8.5, desiredTarget.y + 3.2 + controls.pitch * 4, desiredTarget.z + Math.cos(controls.yaw) * 8.5);
    } else if (ship) {
      if (takeoffProgress > 0) {
        takeoffProgress = Math.min(1, takeoffProgress + dt * 0.42);
        const eased = takeoffProgress * takeoffProgress * (3 - 2 * takeoffProgress);
        ship.position.lerpVectors(takeoffStartPosition, takeoffTargetPosition, eased);
        ship.rotation.x = Math.sin(takeoffProgress * Math.PI) * 0.08;
        shipVelocity.set(0, 0, 0);
        desiredTarget.copy(ship.position);
        desiredPosition.set(ship.position.x + 10, ship.position.y + 5, ship.position.z + 12);
        flightReadout.textContent = 'AUTOPILOT · ASCENT ' + Math.round(takeoffProgress * 100) + '%';
        surfaceAction.textContent = 'ASCENDING…';
        if (takeoffProgress >= 1) {
          takeoffProgress = 0;
          if (activeSurface) scene.remove(activeSurface.group);
          if (activePlanetaryVisuals) scene.remove(activePlanetaryVisuals.group);
          activeSurface = null;
          activePlanetaryVisuals = null;
          view = 'flight';
          shipVelocity.set(0, 3, 0);
          surfaceAction.classList.remove('visible');
          surfaceAction.disabled = false;
          expeditionReadout.classList.remove('visible');
          flightControls.classList.add('visible');
          scene.fog = null;
          worldLabel.textContent = 'STARSHIP · ' + selectedDestination + ' ORBIT';
          controlHint.textContent = 'PILOT STARSHIP · LEFT STICK TO THRUST · DRAG TO STEER';
          saveGame();
        }
      } else if (landingProgress > 0) {
        landingProgress = Math.min(1, landingProgress + dt * 0.72);
        const eased = landingProgress * landingProgress * (3 - 2 * landingProgress);
        ship.position.lerpVectors(landingStartPosition, landingTargetPosition, eased);
        shipVelocity.set(0, 0, 0);
        desiredTarget.copy(ship.position);
        desiredPosition.set(ship.position.x + 10, ship.position.y + 5, ship.position.z + 12);
        flightReadout.textContent = 'AUTOPILOT · DESCENT ' + Math.round(landingProgress * 100) + '%';
        if (landingProgress >= 1) { landingProgress = 0; showPlanetSurface(); }
      } else {
      atlas.update(elapsed);
      const flightForward = new THREE.Vector3(
        -Math.sin(controls.yaw) * Math.cos(controls.pitch),
        -Math.sin(controls.pitch),
        -Math.cos(controls.yaw) * Math.cos(controls.pitch)
      );
      const flightRight = new THREE.Vector3(Math.cos(controls.yaw), 0, -Math.sin(controls.yaw));
      const thrust = flightForward.multiplyScalar(input.y).add(flightRight.multiplyScalar(input.x)).clampLength(0, 1);
      const boosting = boostHeld || controls.boosting;
      const braking = brakeHeld || controls.braking;
      const designStats = configuredStats(activeBlueprintId, activeShipConfiguration);
      const configurationBurn = 1 + activeShipConfiguration.speed * 0.18;
      if (!stationDocked && braking) {
        shipVelocity.multiplyScalar(Math.exp(-4.8 * dt));
      } else if (!stationDocked && thrust.lengthSq() > 0.001 && shipFuel > 0) {
        const boostFactor = boosting ? 2.7 : 1;
        const classAcceleration = shipClass === 'SCOUT' ? 1.35 : shipClass === 'HAULER' ? 0.78 : 1;
        const cargoLoad = THREE.MathUtils.clamp(cargoUsed() / cargoCapacityForClass(), 0, 1);
        const cargoAccelerationFactor = 1 - cargoLoad * 0.22;
        const hullPerformance = hullIntegrity <= 0 ? 0.62 : 1;
        shipVelocity.addScaledVector(thrust, (14 + civilizationTier * 1.2 + shipEngineTier * 4) * classAcceleration * (1 + activeShipConfiguration.speed * 0.1) * cargoAccelerationFactor * hullPerformance * boostFactor * dt);
        shipFuel = Math.max(0, shipFuel - dt * (boosting ? 1.55 : 0.16) * configurationBurn);
      }
      shipVelocity.multiplyScalar(Math.exp(-0.035 * dt));
      const classSpeed = shipClass === 'SCOUT' ? 1.25 : shipClass === 'HAULER' ? 0.82 : 1;
      const cargoLoad = THREE.MathUtils.clamp(cargoUsed() / cargoCapacityForClass(), 0, 1);
      const cargoSpeedFactor = 1 - cargoLoad * 0.12;
      const hullPerformance = hullIntegrity <= 0 ? 0.72 : 1;
      const maxSpeed = (designStats.speed + civilizationTier * 4 + shipEngineTier * 12) * (boosting ? 1.45 : 1) * classSpeed * cargoSpeedFactor * hullPerformance;
      shipVelocity.clampLength(0, maxSpeed);
      ship.position.addScaledVector(shipVelocity, dt);
      ship.rotation.y = controls.yaw - Math.PI / 2;
      ship.rotation.z = controls.pitch * 0.55;
      desiredTarget.copy(ship.position);
      desiredPosition.set(ship.position.x + Math.sin(controls.yaw) * 12, ship.position.y + 4 + controls.pitch * 5, ship.position.z + Math.cos(controls.yaw) * 12);
      flightReadout.textContent = 'VELOCITY ' + shipVelocity.length().toFixed(1) + ' U/S  ·  FUEL ' + Math.round(shipFuel) + '%  ·  CARGO ' + rareCargoUsed() + '/' + cargoCapacityForClass() + (stationBuilt && orbitalStation ? '  ·  STATION RANGE ' + ship.position.distanceTo(orbitalStation.position).toFixed(0) + ' U' : '') + '  ·  ' + (stationDocked ? 'DOCKED' : boosting ? 'BOOST' : braking ? 'BRAKING' : 'CRUISE');
      const liveDestination = atlas.destinations.get(selectedDestination);
      if (liveDestination) destinationTarget.copy(liveDestination.position);
      const remaining = ship.position.distanceTo(destinationTarget);
      const atmosphericWorlds: Record<string, number> = {
        EARTH: 0x78a9d1, MARS: 0xc87955, VENUS: 0xd9a16a, MERCURY: 0xb5a18b,
        MOON: 0x9b9ca5, LUNA: 0x9b9ca5, EUROPA: 0x9ccbd9, TITAN: 0xd19a62,
        ENCELADUS: 0xa8dce8, PLUTO: 0x8eabc3
      };
      const atmosphereRange = destinationRadius * 4.5;
      const atmosphereBlend = 1 - THREE.MathUtils.clamp((remaining - destinationRadius * 1.15) / Math.max(1, atmosphereRange - destinationRadius * 1.15), 0, 1);
      const hasAtmosphere = !selectedDestination.startsWith('SYSTEM:') && !selectedDestination.startsWith('GALAXY:');
      let entryHeat = 0;
      if (atmosphereBlend > 0.015 && hasAtmosphere) {
        // Atmospheric drag provides a controllable braking window during manual planetary approach.
        const drag = 0.18 + atmosphereBlend * 1.65;
        shipVelocity.multiplyScalar(Math.exp(-drag * dt));
        const inward = destinationTarget.clone().sub(ship.position).normalize();
        shipVelocity.addScaledVector(inward, atmosphereBlend * 2.8 * dt);
        entryHeat = THREE.MathUtils.clamp(shipVelocity.length() / 65 * atmosphereBlend, 0, 1);
        if (entryHeat > 0.72) {
          const durability = Math.max(20, configuredStats(activeBlueprintId, activeShipConfiguration).durability);
          hullIntegrity = Math.max(0, hullIntegrity - dt * (entryHeat - 0.72) * 2.8 * (75 / durability));
        }
      }
      if (atmosphereBlend > 0.015 && hasAtmosphere) {
        flightAtmosphereFog.color.setHex(atmosphericWorlds[selectedDestination] || 0x8a9eb8);
        flightAtmosphereFog.density = 0.00035 + atmosphereBlend * 0.0065;
        scene.fog = flightAtmosphereFog;
      } else scene.fog = null;
      const nonLandable = selectedDestination.startsWith('SYSTEM:') || selectedDestination.startsWith('GALAXY:') || ['JUPITER','SATURN','URANUS','NEPTUNE'].includes(selectedDestination);
      const landingRange = remaining < destinationRadius + 9;
      const landingSpeedSafe = shipVelocity.length() < 12;
      const canLand = landingRange && landingSpeedSafe && !nonLandable;
      surfaceAction.classList.toggle('visible', landingRange && !nonLandable);
      surfaceAction.disabled = !canLand;
      surfaceAction.textContent = canLand ? 'LAND ON WORLD' : landingRange && !nonLandable ? 'BRAKE TO LAND · ' + shipVelocity.length().toFixed(1) + ' U/S' : 'LAND ON WORLD';
      const atmosphereStatus = atmosphereBlend > 0.015 && hasAtmosphere ? ' · ATMOSPHERE ' + Math.round(atmosphereBlend * 100) + '% · ENTRY HEAT ' + Math.round(entryHeat * 100) + '%' : '';
      const approachStatus = landingRange ? (landingSpeedSafe ? 'LANDING WINDOW READY' : 'BRAKE TO ORBITAL SPEED') : 'KEEP PILOTING';
      const estimatedRoundTripFuel = remaining * 2 / 150;
      const fuelMargin = shipFuel + inventory.fuelCanister * 25 - estimatedRoundTripFuel;
      const cargoLoadPercent = Math.round(cargoUsed() / cargoCapacityForClass() * 100);
      transferFuelButton.disabled = inventory.fuelCanister < 1 || shipFuel >= maxShipFuel;
      transferFuelButton.textContent = inventory.fuelCanister > 0 ? 'TRANSFER CANISTER · +' + Math.min(25, maxShipFuel - shipFuel) + ' FUEL (' + inventory.fuelCanister + ')' : 'NO RESERVE CANISTERS';
      flightReadout.textContent = 'VELOCITY ' + shipVelocity.length().toFixed(1) + ' U/S · FUEL ' + Math.round(shipFuel) + '/' + maxShipFuel + ' · RESERVE ' + inventory.fuelCanister + ' · ROUND-TRIP EST. ' + Math.ceil(estimatedRoundTripFuel) + ' · ' + (fuelMargin >= 0 ? 'RETURN FUEL OK' : 'RETURN FUEL SHORT') + ' · HULL ' + Math.round(hullIntegrity) + '% · CARGO ' + cargoUsed() + '/' + cargoCapacityForClass() + ' (' + cargoLoadPercent + '% LOAD)' + atmosphereStatus;
      shipStatus.textContent = 'IN FLIGHT · ' + selectedDestination + ' · NAV RANGE ' + remaining.toFixed(1) + ' UNITS · ' + approachStatus;
      }
    }
    if (view === 'earth') sun.position.set(-90 + Math.sin(elapsed * 0.018) * 90, 80 + Math.cos(elapsed * 0.018) * 45, 70);
    sun.intensity = 1.25 + (Math.sin(elapsed * 0.018) + 1) * 0.9;
    hemi.intensity = 0.85 + (Math.sin(elapsed * 0.018) + 1) * 0.4;
    if (view === 'earth' && temporalEra !== 'PARADOX') {
      const phase = (Math.sin(elapsed * 0.018) + 1) * 0.5;
      if (temporalEra === 'PAST') fog.color.setRGB(0.32 + phase * 0.32, 0.24 + phase * 0.25, 0.13 + phase * 0.16);
      else if (temporalEra === 'FUTURE') fog.color.setRGB(0.08 + phase * 0.18, 0.28 + phase * 0.32, 0.42 + phase * 0.38);
      else fog.color.setRGB(0.12 + phase * 0.48, 0.2 + phase * 0.5, 0.25 + phase * 0.53);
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
  if (stationDocked) shipVelocity.set(0, 0, 0);
  if (blueprintPreview?.visible) blueprintPreview.rotation.y += dt * 0.42;
  if (orbitalStation && stationBuilt) {
    const earth = atlas.destinations.get('EARTH');
    if (earth) orbitalStation.position.copy(earth.position).add(new THREE.Vector3(0, 38, 0));
    orbitalStation.rotation.y += dt * 0.012;
    if (view === 'flight' && ship) {
      const stationOffset = orbitalStation.position.clone().sub(ship.position);
      const stationDistance = stationOffset.length();
      const stationRight = new THREE.Vector3(Math.cos(controls.yaw), 0, -Math.sin(controls.yaw));
      const stationSide = stationOffset.dot(stationRight);
      const stationDirection = Math.abs(stationSide) < 3 ? (stationOffset.y > 0 ? 'ABOVE' : 'BELOW') : stationSide > 0 ? 'RIGHT' : 'LEFT';
      const dockingSpeedSafe = shipVelocity.length() <= 4;
      stationDockButton.hidden = stationDocked || stationDistance > 36;
      stationDockButton.disabled = stationDistance > 16 || !dockingSpeedSafe;
      stationDockButton.textContent = stationDistance > 16 ? 'STATION ' + stationDirection + ' · ' + stationDistance.toFixed(0) + ' U' : !dockingSpeedSafe ? 'BRAKE TO DOCK · ' + shipVelocity.length().toFixed(1) + ' U/S' : 'DOCK AT ORBITAL STATION';
    } else stationDockButton.hidden = true;
  } else stationDockButton.hidden = true;
  renderingArchitecture.renderFrame(dt, elapsed);
}
refreshFirstExpeditionObjective();
const initialSaveStatus = document.querySelector<HTMLElement>('#save-status');
if (initialSaveStatus && Object.keys(saveSnapshot).length > 0) initialSaveStatus.textContent = selectedSave.migrated ? 'LOCAL SAVE · MIGRATED' : 'LOCAL SAVE · RESTORED';
animate();
setTimeout(() => loading.classList.add('done'), 700);
setTimeout(() => loading.remove(), 1600);
