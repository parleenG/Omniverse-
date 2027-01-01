export type ExpeditionStage =
  | 'GATHER_MATERIALS'
  | 'BUILD_SHIP'
  | 'LAUNCH'
  | 'LAND_ON_WORLD'
  | 'COLLECT_SAMPLE'
  | 'RETURN_TO_EARTH'
  | 'COMPLETE';

export type StarterMaterials = {
  alloy: number;
  crystal: number;
  polymer: number;
  energyCell: number;
};

export type FirstExpeditionState = {
  stage: ExpeditionStage;
  materialsCollected: number;
  starterMaterials: StarterMaterials;
  samplesCollected: number;
};

export type FirstExpeditionEvent =
  | { type: 'EARTH_RESOURCE_COLLECTED'; material: keyof StarterMaterials }
  | { type: 'SHIP_CONSTRUCTED' }
  | { type: 'SHIP_LAUNCHED' }
  | { type: 'PLANET_LANDED' }
  | { type: 'RARE_SAMPLE_COLLECTED' }
  | { type: 'EARTH_LANDED' };

export const STARTER_MATERIAL_REQUIREMENTS: StarterMaterials = {
  alloy: 12,
  crystal: 6,
  polymer: 8,
  energyCell: 4
};

export const FIRST_EXPEDITION_START: FirstExpeditionState = {
  stage: 'GATHER_MATERIALS',
  materialsCollected: 0,
  starterMaterials: { alloy: 0, crystal: 0, polymer: 0, energyCell: 0 },
  samplesCollected: 0
};

const stages: readonly ExpeditionStage[] = [
  'GATHER_MATERIALS', 'BUILD_SHIP', 'LAUNCH', 'LAND_ON_WORLD',
  'COLLECT_SAMPLE', 'RETURN_TO_EARTH', 'COMPLETE'
];

export function normalizeFirstExpeditionState(value: unknown): FirstExpeditionState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...FIRST_EXPEDITION_START, starterMaterials: { ...FIRST_EXPEDITION_START.starterMaterials } };
  }
  const record = value as Record<string, unknown>;
  const stage = stages.includes(record.stage as ExpeditionStage) ? record.stage as ExpeditionStage : 'GATHER_MATERIALS';
  const bounded = (input: unknown, max: number) =>
    typeof input === 'number' && Number.isFinite(input) ? Math.max(0, Math.min(max, Math.floor(input))) : 0;
  const rawMaterials = record.starterMaterials && typeof record.starterMaterials === 'object' && !Array.isArray(record.starterMaterials)
    ? record.starterMaterials as Record<string, unknown> : {};
  const starterMaterials: StarterMaterials = {
    alloy: bounded(rawMaterials.alloy, STARTER_MATERIAL_REQUIREMENTS.alloy),
    crystal: bounded(rawMaterials.crystal, STARTER_MATERIAL_REQUIREMENTS.crystal),
    polymer: bounded(rawMaterials.polymer, STARTER_MATERIAL_REQUIREMENTS.polymer),
    energyCell: bounded(rawMaterials.energyCell, STARTER_MATERIAL_REQUIREMENTS.energyCell)
  };
  const materialsCollected = Object.values(starterMaterials).reduce((sum, amount) => sum + amount, 0);
  return { stage, materialsCollected, starterMaterials, samplesCollected: bounded(record.samplesCollected, 1) };
}

export function advanceFirstExpedition(
  current: FirstExpeditionState,
  event: FirstExpeditionEvent
): FirstExpeditionState {
  const state = normalizeFirstExpeditionState(current);
  if (state.stage === 'COMPLETE') return state;
  switch (event.type) {
    case 'EARTH_RESOURCE_COLLECTED':
      if (state.stage !== 'GATHER_MATERIALS') return state;
      state.starterMaterials[event.material] = Math.min(
        STARTER_MATERIAL_REQUIREMENTS[event.material],
        state.starterMaterials[event.material] + 1
      );
      state.materialsCollected = Object.values(state.starterMaterials).reduce((sum, amount) => sum + amount, 0);
      if (Object.keys(STARTER_MATERIAL_REQUIREMENTS).every(key =>
        state.starterMaterials[key as keyof StarterMaterials] >= STARTER_MATERIAL_REQUIREMENTS[key as keyof StarterMaterials]
      )) state.stage = 'BUILD_SHIP';
      break;
    case 'SHIP_CONSTRUCTED':
      if (state.stage === 'BUILD_SHIP') state.stage = 'LAUNCH';
      break;
    case 'SHIP_LAUNCHED':
      if (state.stage === 'LAUNCH') state.stage = 'LAND_ON_WORLD';
      break;
    case 'PLANET_LANDED':
      if (state.stage === 'LAND_ON_WORLD') state.stage = 'COLLECT_SAMPLE';
      break;
    case 'RARE_SAMPLE_COLLECTED':
      if (state.stage === 'COLLECT_SAMPLE') {
        state.samplesCollected = 1;
        state.stage = 'RETURN_TO_EARTH';
      }
      break;
    case 'EARTH_LANDED':
      if (state.stage === 'RETURN_TO_EARTH') state.stage = 'COMPLETE';
      break;
  }
  return state;
}

export function getFirstExpeditionObjective(state: FirstExpeditionState): string {
  switch (state.stage) {
    case 'GATHER_MATERIALS':
      return `FIRST EXPEDITION · ALLOY ${state.starterMaterials.alloy}/12 · CRYSTAL ${state.starterMaterials.crystal}/6 · POLYMER ${state.starterMaterials.polymer}/8 · ENERGY ${state.starterMaterials.energyCell}/4`;
    case 'BUILD_SHIP': return 'FIRST EXPEDITION · SUBMIT STARTER MATERIALS AND START SHIP CONSTRUCTION';
    case 'LAUNCH': return 'FIRST EXPEDITION · LAUNCH YOUR NEW STARSHIP';
    case 'LAND_ON_WORLD': return 'FIRST EXPEDITION · PILOT TO A PLANET AND LAND SAFELY';
    case 'COLLECT_SAMPLE': return 'FIRST EXPEDITION · EXPLORE THE SURFACE AND COLLECT A RARE SAMPLE';
    case 'RETURN_TO_EARTH': return 'FIRST EXPEDITION · RETURN TO EARTH AND LAND';
    case 'COMPLETE': return 'FIRST EXPEDITION COMPLETE · YOUR JOURNEY HAS BEGUN';
  }
}

export function getFirstExpeditionEngineerDialogue(state: FirstExpeditionState): string {
  const dialogue: Record<ExpeditionStage, string> = {
    GATHER_MATERIALS: 'Bring me 12 alloy, 6 crystal, 8 polymer and 4 energy cells. The expedition tracker shows exactly what remains.',
    BUILD_SHIP: 'Materials are accounted for. Choose your blueprint and configuration; my engineers will handle construction.',
    LAUNCH: 'Your ship is ready. Launch from the shipyard, then pilot manually toward your first destination.',
    LAND_ON_WORLD: 'Keep your speed controlled on approach. Wait for the landing window, then set down safely.',
    COLLECT_SAMPLE: 'Explore the surface and secure one rare sample. The regional intel points to a broad search sector, not an exact spot.',
    RETURN_TO_EARTH: 'Sample secured. Set Earth as your destination and bring your ship home safely.',
    COMPLETE: 'Excellent expedition. Your first journey is complete. The workshop is ready for your next design.'
  };
  return dialogue[state.stage];
}
