export type ExpeditionStage =
  | 'GATHER_MATERIALS'
  | 'BUILD_SHIP'
  | 'LAUNCH'
  | 'LAND_ON_WORLD'
  | 'COLLECT_SAMPLE'
  | 'RETURN_TO_EARTH'
  | 'COMPLETE';

export type FirstExpeditionState = {
  stage: ExpeditionStage;
  materialsCollected: number;
  samplesCollected: number;
};

export type FirstExpeditionEvent =
  | { type: 'EARTH_RESOURCE_COLLECTED' }
  | { type: 'SHIP_CONSTRUCTED' }
  | { type: 'SHIP_LAUNCHED' }
  | { type: 'PLANET_LANDED' }
  | { type: 'RARE_SAMPLE_COLLECTED' }
  | { type: 'EARTH_LANDED' };

export const FIRST_EXPEDITION_START: FirstExpeditionState = {
  stage: 'GATHER_MATERIALS',
  materialsCollected: 0,
  samplesCollected: 0
};

const stages: readonly ExpeditionStage[] = [
  'GATHER_MATERIALS', 'BUILD_SHIP', 'LAUNCH', 'LAND_ON_WORLD',
  'COLLECT_SAMPLE', 'RETURN_TO_EARTH', 'COMPLETE'
];

export function normalizeFirstExpeditionState(value: unknown): FirstExpeditionState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...FIRST_EXPEDITION_START };
  const record = value as Record<string, unknown>;
  const stage = stages.includes(record.stage as ExpeditionStage) ? record.stage as ExpeditionStage : 'GATHER_MATERIALS';
  const bounded = (input: unknown, max: number) =>
    typeof input === 'number' && Number.isFinite(input) ? Math.max(0, Math.min(max, Math.floor(input))) : 0;
  return {
    stage,
    materialsCollected: bounded(record.materialsCollected, 30),
    samplesCollected: bounded(record.samplesCollected, 1)
  };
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
      state.materialsCollected = Math.min(30, state.materialsCollected + 1);
      if (state.materialsCollected >= 30) state.stage = 'BUILD_SHIP';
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
    case 'GATHER_MATERIALS': return `FIRST EXPEDITION · COLLECT STARTER MATERIALS ${state.materialsCollected}/30`;
    case 'BUILD_SHIP': return 'FIRST EXPEDITION · SUBMIT MATERIALS AND START SHIP CONSTRUCTION';
    case 'LAUNCH': return 'FIRST EXPEDITION · LAUNCH YOUR NEW STARSHIP';
    case 'LAND_ON_WORLD': return 'FIRST EXPEDITION · PILOT TO A PLANET AND LAND SAFELY';
    case 'COLLECT_SAMPLE': return 'FIRST EXPEDITION · EXPLORE THE SURFACE AND COLLECT A RARE SAMPLE';
    case 'RETURN_TO_EARTH': return 'FIRST EXPEDITION · RETURN TO EARTH AND LAND';
    case 'COMPLETE': return 'FIRST EXPEDITION COMPLETE · YOUR JOURNEY HAS BEGUN';
  }
}
