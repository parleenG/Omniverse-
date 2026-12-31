export interface Archetype {
  id: string
  name: string
  description: string
  role: 'tank' | 'dps' | 'support' | 'controller'
  primaryStat: 'strength' | 'intelligence' | 'dexterity' | 'willpower'
  abilities: readonly string[]
  playstyle: string
}

export const ARCHETYPES: Record<string, Archetype> = {
  ANCHOR: {
    id: 'anchor',
    name: 'Anchor',
    description: 'Reality stabilization, barrier creation, zone control',
    role: 'tank',
    primaryStat: 'willpower',
    abilities: ['Barrier', 'Stabilize', 'Zone Control'],
    playstyle: 'Control the battlefield with barriers and zone denial'
  },
  SYNTHETIC: {
    id: 'synthetic',
    name: 'Synthetic',
    description: 'Technology integration, drone control, system hacks',
    role: 'dps',
    primaryStat: 'intelligence',
    abilities: ['Drone Swarm', 'System Hack', 'Overload'],
    playstyle: 'Summon drones and hack enemy systems for automated damage'
  },
  WEAVER: {
    id: 'weaver',
    name: 'Weaver',
    description: 'Timeline weaving, probability manipulation, temporal bolts',
    role: 'dps',
    primaryStat: 'dexterity',
    abilities: ['Temporal Bolt', 'Probability Shift', 'Time Dilate'],
    playstyle: 'Manipulate probability and time for unpredictable attacks'
  },
  HERALD: {
    id: 'herald',
    name: 'Herald',
    description: 'Simulation communication, anomaly propagation, belief transfer',
    role: 'support',
    primaryStat: 'willpower',
    abilities: ['Belief Transfer', 'Anomaly Propagate', 'Sim Sync'],
    playstyle: 'Transfer beliefs between allies and propagate beneficial anomalies'
  },
  DRIFTER: {
    id: 'drifter',
    name: 'Drifter',
    description: 'Reality shifting, phase walking, nomad abilities',
    role: 'controller',
    primaryStat: 'dexterity',
    abilities: ['Phase Walk', 'Reality Shift', "Nomad's Pace"],
    playstyle: 'Phase through reality, shift positions, control pace of combat'
  }
}

export type ArchetypeId = keyof typeof ARCHETYPES

