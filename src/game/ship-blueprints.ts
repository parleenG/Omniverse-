export type ShipHull = 'EXPLORER' | 'SCOUT' | 'HAULER';
export type ShipMaterial = 'alloy' | 'crystal' | 'polymer' | 'energyCell' | 'xenocrystal' | 'isotope' | 'biofibre';

export interface ShipBlueprint {
  id: string;
  name: string;
  family: string;
  hull: ShipHull;
  tier: number;
  description: string;
  materials: Partial<Record<ShipMaterial, number>>;
  speed: number;
  fuel: number;
  cargo: number;
  durability: number;
  range: number;
  accent: number;
}

const foundations = [
  { name: 'WAYFARER', family: 'EXPLORATION', hull: 'EXPLORER' as const, description: 'Reliable first-contact explorer.', base: { alloy: 12, crystal: 6, polymer: 8, energyCell: 4 }, speed: 52, fuel: 100, cargo: 40, durability: 55, range: 1, accent: 0x68c9d8 },
  { name: 'COMET', family: 'SCOUT', hull: 'SCOUT' as const, description: 'Lightweight fast-response scout.', base: { alloy: 14, crystal: 8, polymer: 5, energyCell: 6 }, speed: 78, fuel: 85, cargo: 24, durability: 38, range: 0.9, accent: 0x80baff },
  { name: 'ATLAS', family: 'HAULER', hull: 'HAULER' as const, description: 'Heavy resource transport platform.', base: { alloy: 22, crystal: 5, polymer: 16, energyCell: 7 }, speed: 38, fuel: 125, cargo: 72, durability: 78, range: 1.1, accent: 0xd9aa72 },
  { name: 'SEEKER', family: 'RESEARCH', hull: 'EXPLORER' as const, description: 'Long-range survey and science vessel.', base: { alloy: 18, crystal: 16, polymer: 9, energyCell: 10 }, speed: 48, fuel: 125, cargo: 34, durability: 58, range: 1.35, accent: 0x83e2c5 },
  { name: 'PHANTOM', family: 'INTERCEPTOR', hull: 'SCOUT' as const, description: 'Agile high-speed frontier craft.', base: { alloy: 20, crystal: 14, polymer: 8, energyCell: 12 }, speed: 94, fuel: 105, cargo: 22, durability: 48, range: 1.05, accent: 0xa78bfa },
  { name: 'TITAN', family: 'INDUSTRIAL', hull: 'HAULER' as const, description: 'Industrial carrier with reinforced frame.', base: { alloy: 34, crystal: 10, polymer: 24, energyCell: 12 }, speed: 34, fuel: 155, cargo: 96, durability: 92, range: 1.25, accent: 0xe0a56e },
  { name: 'NOMAD', family: 'DEEP SPACE', hull: 'EXPLORER' as const, description: 'Extended-range expedition vessel.', base: { alloy: 28, crystal: 22, polymer: 14, energyCell: 18, isotope: 4 }, speed: 56, fuel: 190, cargo: 42, durability: 66, range: 1.9, accent: 0x70c7ff },
  { name: 'BASTION', family: 'DEFENCE', hull: 'HAULER' as const, description: 'Armoured long-duration support ship.', base: { alloy: 42, crystal: 18, polymer: 20, energyCell: 18, isotope: 6 }, speed: 42, fuel: 160, cargo: 58, durability: 115, range: 1.4, accent: 0xd47c78 },
  { name: 'AETHER', family: 'ADVANCED EXPLORATION', hull: 'EXPLORER' as const, description: 'High-efficiency multi-system explorer.', base: { alloy: 48, crystal: 34, polymer: 24, energyCell: 28, xenocrystal: 8, isotope: 8 }, speed: 72, fuel: 240, cargo: 56, durability: 88, range: 2.5, accent: 0x9a9cff },
  { name: 'ODYSSEY', family: 'INTERSTELLAR', hull: 'HAULER' as const, description: 'Interstellar command and expedition vessel.', base: { alloy: 72, crystal: 48, polymer: 36, energyCell: 42, xenocrystal: 18, isotope: 18, biofibre: 12 }, speed: 68, fuel: 320, cargo: 88, durability: 125, range: 3.4, accent: 0x7be0d0 },
  { name: 'ARK', family: 'COLONY', hull: 'HAULER' as const, description: 'Mobile colony carrier with habitat modules and long-duration life support.', base: { alloy: 88, crystal: 42, polymer: 64, energyCell: 38, xenocrystal: 14, isotope: 18, biofibre: 28 }, speed: 30, fuel: 380, cargo: 180, durability: 160, range: 4.1, accent: 0x91d8b5 },
  { name: 'NEXUS', family: 'CONSTRUCTION', hull: 'HAULER' as const, description: 'Deep-space construction platform for station and megastructure assembly.', base: { alloy: 96, crystal: 38, polymer: 52, energyCell: 44, xenocrystal: 18, isotope: 14, biofibre: 12 }, speed: 42, fuel: 300, cargo: 150, durability: 172, range: 3.7, accent: 0x83c7e8 }
] as const;

const blueprints: ShipBlueprint[] = foundations.flatMap((base, familyIndex) =>
  Array.from({ length: 10 }, (_, variant) => {
    const tier = Math.min(10, familyIndex + Math.floor(variant / 2));
    const multiplier = 1 + variant * 0.13 + familyIndex * 0.08;
    const materials = Object.fromEntries(Object.entries(base.base).map(([key, value]) => [key, Math.ceil(value * multiplier)])) as ShipBlueprint['materials'];
    return {
      id: base.name.toLowerCase() + '-' + String(variant + 1).padStart(2, '0'),
      name: variant === 0 ? base.name : base.name + ' ' + ['MK-II', 'MK-III', 'NOVA', 'APEX', 'VANGUARD', 'ECLIPSE', 'ASCENDANT', 'QUANTUM', 'OMEGA'][variant - 1],
      family: base.family,
      hull: base.hull,
      tier,
      description: base.description + (variant ? ' Advanced configuration ' + (variant + 1) + '.' : ''),
      materials,
      speed: Math.round(base.speed * (1 + variant * 0.035)),
      fuel: Math.round(base.fuel * (1 + variant * 0.09)),
      cargo: Math.round(base.cargo * (1 + variant * 0.075)),
      durability: Math.round(base.durability * (1 + variant * 0.065)),
      range: Number((base.range * (1 + variant * 0.1)).toFixed(2)),
      accent: base.accent
    };
  })
);

export const SHIP_BLUEPRINTS: readonly ShipBlueprint[] = blueprints;
export const STARTER_BLUEPRINT_ID = 'wayfarer-01';

export function getShipBlueprint(id: string): ShipBlueprint {
  return SHIP_BLUEPRINTS.find(blueprint => blueprint.id === id) ?? SHIP_BLUEPRINTS[0];
}

export function getBlueprintUnlockTier(blueprint: ShipBlueprint): number {
  return blueprint.tier;
}

export function getMaterialSearchIntel(material: ShipMaterial): string {
  const intel: Record<ShipMaterial, string> = {
    alloy: 'EARTH · northern mountain and industrial frontier belt · search broadly north / northeast',
    crystal: 'EARTH · eastern highland cave belt · search broadly east / southeast',
    polymer: 'EARTH · western coastal salvage belt · search broadly west / southwest',
    energyCell: 'EARTH · southern abandoned industrial belt · search broadly south / southeast',
    xenocrystal: 'MARS / VOLCANIC WORLDS · northern highland and volcanic ridge belt · search broadly north',
    isotope: 'MOON / ICE MOONS · southern polar crater belt · search broadly south',
    biofibre: 'FOREST / OCEAN WORLDS · equatorial life-bearing belt · search broadly along the equator'
  };
  return intel[material];
}
