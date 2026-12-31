// Deterministic, data-first universe catalogue. Detailed worlds are streamed only on approach.
const hash32 = (value) => {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
};
const rngFor = (key) => {
  let state = hash32(key) || 1;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pick = (rng, values) => values[Math.floor(rng() * values.length)];
const galaxyTypes = ['Spiral','Barred Spiral','Elliptical','Irregular'];
const starClasses = ['G-type','K-type','M-type','F-type','A-type','Binary'];
const planetKinds = ['Terrestrial','Ocean','Desert','Ice','Forest','Volcanic','Gas Giant','Super-Earth'];
const namesA = ['Aster','Vela','Orion','Nyx','Cinder','Eidolon','Solis','Morrow','Thalen','Ilyr','Caelum','Nacre'];
const namesB = ['Reach','Haven','Drift','Crown','Hollow','Garden','Expanse','Archive','Veil','Tide','Sanctum','Frontier'];
const systemName = (rng) => pick(rng, namesA) + ' ' + pick(rng, namesB);

export function generateUniverseSector({ seed = 1847, x = 0, y = 0, z = 0, rules = {} } = {}) {
  if (![seed, x, y, z].every(Number.isFinite)) throw new TypeError('Sector coordinates and seed must be finite numbers');
  const key = [Math.trunc(seed), Math.trunc(x), Math.trunc(y), Math.trunc(z)].join(':');
  const rng = rngFor(key);
  const safeRules = rules && typeof rules === 'object' ? rules : {};
  const gravityScale = Number.isFinite(safeRules.gravityScale) ? Math.max(0.4, Math.min(2.5, safeRules.gravityScale)) : 1;
  const civilizationChance = Number.isFinite(safeRules.civilizationChance) ? Math.max(0, Math.min(0.6, safeRules.civilizationChance)) : 0.16;
  const wormholeRate = Number.isFinite(safeRules.wormholeRate) ? Math.max(0, Math.min(1, safeRules.wormholeRate)) : 0.65;
  const blackHoleRate = Number.isFinite(safeRules.blackHoleRate) ? Math.max(0, Math.min(1, safeRules.blackHoleRate)) : 0.42;
  const preferredKinds = Array.isArray(safeRules.preferredPlanetKinds) ? safeRules.preferredPlanetKinds.filter(kind => planetKinds.includes(kind)) : [];
  const safePreferredKinds = preferredKinds.length ? preferredKinds : planetKinds;
  const galaxy = {
    id: 'galaxy-' + hash32(key).toString(16),
    name: systemName(rng) + ' Galaxy',
    type: pick(rng, galaxyTypes),
    sector: { x: Math.trunc(x), y: Math.trunc(y), z: Math.trunc(z) },
    systems: []
  };
  const systemCount = 3 + Math.floor(rng() * 5);
  for (let s = 0; s < systemCount; s++) {
    const id = galaxy.id + '-system-' + s;
    const planets = [];
    const planetCount = 2 + Math.floor(rng() * 7);
    const starClass = pick(rng, starClasses);
    for (let p = 0; p < planetCount; p++) {
      const kind = rng() < 0.58 ? pick(rng, safePreferredKinds) : pick(rng, planetKinds);
      planets.push({
        id: id + '-world-' + p,
        name: systemName(rng),
        kind,
        radius: Number((((kind === 'Gas Giant' ? 4 : 0.55) + rng() * (kind === 'Gas Giant' ? 8 : 1.9)) * gravityScale).toFixed(2)),
        orbitAU: Number((0.25 + p * 0.42 + rng() * 0.3).toFixed(2)),
        civilizationTier: rng() < civilizationChance ? Math.floor(rng() * 11) : null,
        surfaceGravity: Number((gravityScale * (0.72 + rng() * 0.56)).toFixed(2)),
        hasSurface: kind !== 'Gas Giant'
      });
    }
    galaxy.systems.push({
      id,
      name: systemName(rng),
      starClass,
      luminosity: Number((0.12 + rng() * 4.8).toFixed(2)),
      planets
    });
  }
  galaxy.anomalies = [];
  if (rng() < wormholeRate) galaxy.anomalies.push({ id: galaxy.id + '-anomaly-wormhole', type: 'Wormhole', stability: Number((0.2 + rng() * 0.8).toFixed(2)) });
  if (rng() < blackHoleRate) galaxy.anomalies.push({ id: galaxy.id + '-anomaly-singularity', type: 'Black hole', class: pick(rng, ['Stellar','Intermediate','Supermassive']) });
  return galaxy;
}

export function generateUniverseNeighborhood(options = {}, radius = 1) {
  if (!Number.isInteger(radius) || radius < 0 || radius > 4) throw new RangeError('Neighborhood radius must be an integer from 0 to 4');
  const center = { x: options.x ?? 0, y: options.y ?? 0, z: options.z ?? 0 };
  const sectors = [];
  for (let x = -radius; x <= radius; x++) {
    for (let y = -radius; y <= radius; y++) {
      for (let z = -radius; z <= radius; z++) {
        sectors.push(generateUniverseSector({ ...options, x: center.x + x, y: center.y + y, z: center.z + z }));
      }
    }
  }
  return sectors;
}

export function civilizationLabel(tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 10) return 'Unclassified';
  return ['Pre-industrial','Planetary emerging','Planetary','Planetary advanced','Stellar emerging','Stellar','Stellar advanced','Galactic emerging','Galactic','Intergalactic','Cosmic'][tier];
}

const universeProfiles = [
  { name: 'Baseline Continuum', laws: 'Familiar stellar and planetary physics', gravity: 'Standard', spacetime: 'Stable', rules: { gravityScale: 1, civilizationChance: .16, wormholeRate: .65, blackHoleRate: .42 } },
  { name: 'Pelagic Continuum', laws: 'Ocean-dominant worlds and dense atmospheric systems', gravity: 'Variable', spacetime: 'Stable', rules: { gravityScale: .9, civilizationChance: .12, wormholeRate: .7, blackHoleRate: .35, preferredPlanetKinds: ['Ocean','Terrestrial'] } },
  { name: 'Luminous Continuum', laws: 'High-energy stars and radiant nebular regions', gravity: 'Standard', spacetime: 'Stable', rules: { gravityScale: .95, civilizationChance: .18, wormholeRate: .8, blackHoleRate: .55, preferredPlanetKinds: ['Ice','Super-Earth','Volcanic'] } },
  { name: 'Crystalline Continuum', laws: 'Silicate megastructures and mineral-rich planetary systems', gravity: 'Elevated', spacetime: 'Stable', rules: { gravityScale: 1.35, civilizationChance: .14, wormholeRate: .55, blackHoleRate: .5, preferredPlanetKinds: ['Super-Earth','Desert','Ice'] } },
  { name: 'Umbral Continuum', laws: 'Dark-matter-dominant structures and sparse visible matter', gravity: 'Anomalous', spacetime: 'Stable', rules: { gravityScale: 1.15, civilizationChance: .08, wormholeRate: .45, blackHoleRate: .75, preferredPlanetKinds: ['Ice','Desert','Gas Giant'] } },
  { name: 'Tidal Continuum', laws: 'Strong orbital resonances and extreme tidal environments', gravity: 'Variable', spacetime: 'Distorted locally', rules: { gravityScale: 1.1, civilizationChance: .17, wormholeRate: .75, blackHoleRate: .45, preferredPlanetKinds: ['Ocean','Terrestrial'] } },
  { name: 'Echo Continuum', laws: 'Fictional regions with measurable temporal drift', gravity: 'Standard', spacetime: 'Variable', rules: { gravityScale: 1, civilizationChance: .2, wormholeRate: .9, blackHoleRate: .5, preferredPlanetKinds: ['Forest','Terrestrial'] } },
  { name: 'Verdant Continuum', laws: 'Biosphere-dominant worlds and unusually resilient ecosystems', gravity: 'Standard', spacetime: 'Stable', rules: { gravityScale: .95, civilizationChance: .24, wormholeRate: .55, blackHoleRate: .25, preferredPlanetKinds: ['Forest','Terrestrial','Ocean'] } },
  { name: 'Ember Continuum', laws: 'Red-dwarf abundance and active volcanic planetary systems', gravity: 'Elevated', spacetime: 'Stable', rules: { gravityScale: 1.25, civilizationChance: .12, wormholeRate: .45, blackHoleRate: .7, preferredPlanetKinds: ['Volcanic','Desert','Gas Giant'] } },
  { name: 'Fractal Continuum', laws: 'Self-similar galaxy clusters and recursive large-scale structure', gravity: 'Variable', spacetime: 'Fractal', rules: { gravityScale: 1.05, civilizationChance: .19, wormholeRate: .85, blackHoleRate: .6, preferredPlanetKinds: ['Super-Earth','Gas Giant'] } },
  { name: 'Clockwork Continuum', laws: 'Highly ordered orbital resonances and predictable celestial cycles', gravity: 'Standard', spacetime: 'Stable', rules: { gravityScale: 1, civilizationChance: .18, wormholeRate: .4, blackHoleRate: .3, preferredPlanetKinds: ['Terrestrial','Ice'] } },
  { name: 'Mirror Continuum', laws: 'Exotic matter symmetry and unusual luminous-matter distributions', gravity: 'Anomalous', spacetime: 'Stable', rules: { gravityScale: 1.2, civilizationChance: .13, wormholeRate: .7, blackHoleRate: .65, preferredPlanetKinds: ['Ice','Volcanic'] } },
  { name: 'Hollow Continuum', laws: 'Vast low-density voids and isolated stellar islands', gravity: 'Weak', spacetime: 'Stable', rules: { gravityScale: .7, civilizationChance: .04, wormholeRate: .2, blackHoleRate: .2, preferredPlanetKinds: ['Gas Giant','Ice'] } },
  { name: 'Aurora Continuum', laws: 'Charged nebulae and magnetically active planetary environments', gravity: 'Variable', spacetime: 'Stable', rules: { gravityScale: .9, civilizationChance: .16, wormholeRate: .8, blackHoleRate: .45, preferredPlanetKinds: ['Ice','Ocean'] } },
  { name: 'Liminal Continuum', laws: 'Frequent transit anomalies and unstable interstellar boundaries', gravity: 'Anomalous', spacetime: 'Distorted', rules: { gravityScale: 1.05, civilizationChance: .15, wormholeRate: .95, blackHoleRate: .8, preferredPlanetKinds: ['Super-Earth','Volcanic'] } },
  { name: 'Shattered Continuum', laws: 'Fragmented cosmic structures and localized spacetime discontinuities', gravity: 'Variable', spacetime: 'Fractured', rules: { gravityScale: 1.4, civilizationChance: .11, wormholeRate: .9, blackHoleRate: .7, preferredPlanetKinds: ['Volcanic','Desert','Super-Earth'] } }
];

export function generateMultiverseCatalog({ seed = 1847, radius = 1 } = {}, count = universeProfiles.length) {
  if (!Number.isFinite(seed)) throw new TypeError('Multiverse seed must be finite');
  if (!Number.isInteger(count) || count < 1 || count > universeProfiles.length) throw new RangeError('Universe count must be from 1 to ' + universeProfiles.length);
  return universeProfiles.slice(0, count).map((profile, index) => {
    const universeSeed = Math.trunc(seed) + (index + 1) * 7919;
    return {
      id: 'universe-' + hash32(String(universeSeed)).toString(16),
      name: profile.name,
      seed: universeSeed,
      laws: profile.laws,
      gravity: profile.gravity,
      spacetime: profile.spacetime,
      rules: profile.rules,
      galaxies: generateUniverseNeighborhood({ seed: universeSeed, rules: profile.rules }, radius)
    };
  });
}
