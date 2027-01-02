import { Archetype, ARCHETYPES, ArchetypeId } from './archetypes.js'

export interface Stats {
  strength: number
  intelligence: number
  dexterity: number
  willpower: number
  agility: number
  health: number
  maxHealth: number
  energy: number
  maxEnergy: number
}

export interface Ability {
  id: string
  name: string
  description: string
  cooldown: number
  energyCost: number
  execute: (ctx: AbilityContext) => AbilityResult
}

export interface AbilityContext {
  caster: Character
  target?: Character
  position: { x: number; y: number }
  direction: { x: number; y: number }
  deltaTime: number
}

export interface AbilityResult {
  success: boolean
  damage?: number
  healing?: number
  effects?: Effect[]
  projectiles?: ProjectileData[]
}

export interface Effect {
  id: string
  type: 'buff' | 'debuff' | 'dot' | 'hot' | 'stun' | 'slow' | 'barrier' | 'phase'
  duration: number
  magnitude: number
  source: string
}

export interface ProjectileData {
  type: string
  position: { x: number; y: number }
  velocity: { x: number; y: number }
  damage: number
  owner: Character
}

export class Character {
  id: string
  archetype: Archetype
  stats: Stats
  abilities: Map<string, Ability>
  activeEffects: Effect[] = []
  position: { x: number; y: number } = { x: 0, y: 0 }
  velocity: { x: number; y: number } = { x: 0, y: 0 }
  isAlive = true
  lastAbilityUse: Map<string, number> = new Map()

  constructor(id: string, archetypeId: ArchetypeId, level = 1) {
    this.id = id
    this.archetype = ARCHETYPES[archetypeId]
    this.stats = this.calculateBaseStats(level)
    this.abilities = this.createAbilities()
  }

  private calculateBaseStats(level: number): Stats {
    const base: Stats = {
      strength: 10,
      intelligence: 10,
      dexterity: 10,
      willpower: 10,
      agility: 10,
      health: 100,
      maxHealth: 100,
      energy: 100,
      maxEnergy: 100
    }
    const primary = this.archetype.primaryStat
    base[primary] += 5 * level
    base.health += 20 * level
    base.maxHealth = base.health
    base.energy += 10 * level
    base.maxEnergy = base.energy
    return base
  }

  private createAbilities(): Map<string, Ability> {
    const map = new Map<string, Ability>()
    for (const abilityName of this.archetype.abilities) {
      const ability = ABILITY_DEFINITIONS.get(`${this.archetype.id}:${abilityName}`)
      if (ability) map.set(abilityName, ability)
    }
    return map
  }

  canUseAbility(name: string): boolean {
    const ability = this.abilities.get(name)
    if (!ability) return false
    const lastUse = this.lastAbilityUse.get(name) ?? 0
    const now = Date.now()
    if (now - lastUse < ability.cooldown) return false
    if (this.stats.energy < ability.energyCost) return false
    return true
  }

  useAbility(name: string, ctx: AbilityContext): AbilityResult {
    const ability = this.abilities.get(name)
    if (!ability || !this.canUseAbility(name)) return { success: false }
    this.stats.energy -= ability.energyCost
    this.lastAbilityUse.set(name, Date.now())
    return ability.execute(ctx)
  }

  takeDamage(amount: number, source: string): number {
    const barrier = this.activeEffects.find(e => e.type === 'barrier')
    let actualDamage = amount
    if (barrier) {
      const absorbed = Math.min(barrier.magnitude, amount)
      barrier.magnitude -= absorbed
      actualDamage -= absorbed
      if (barrier.magnitude <= 0) this.activeEffects = this.activeEffects.filter(e => e !== barrier)
    }
    this.stats.health = Math.max(0, this.stats.health - actualDamage)
    if (this.stats.health <= 0) this.isAlive = false
    return actualDamage
  }

  heal(amount: number): number {
    const healed = Math.min(amount, this.stats.maxHealth - this.stats.health)
    this.stats.health += healed
    return healed
  }

  applyEffect(effect: Effect): void {
    this.activeEffects.push(effect)
  }

  update(deltaTime: number): void {
    this.activeEffects = this.activeEffects.filter(effect => {
      effect.duration -= deltaTime
      return effect.duration > 0
    })
    this.stats.energy = Math.min(this.stats.maxEnergy, this.stats.energy + 5 * deltaTime)
  }

  getPrimaryStat(): number {
    return this.stats[this.archetype.primaryStat]
  }
}

const ABILITY_DEFINITIONS = new Map<string, Ability>([
  ['anchor:Barrier', {
    id: 'barrier',
    name: 'Barrier',
    description: 'Create a reality barrier that absorbs damage',
    cooldown: 15000,
    energyCost: 30,
    execute: (ctx) => ({
      success: true,
      effects: [{
        id: 'barrier',
        type: 'barrier',
        duration: 10000,
        magnitude: ctx.caster.getPrimaryStat() * 2,
        source: 'anchor'
      }]
    })
  }],
  ['anchor:Stabilize', {
    id: 'stabilize',
    name: 'Stabilize',
    description: 'Stabilize reality in an area, preventing enemy abilities',
    cooldown: 20000,
    energyCost: 40,
    execute: (ctx) => ({
      success: true,
      effects: [{
        id: 'stabilize',
        type: 'debuff',
        duration: 5000,
        magnitude: 1,
        source: 'anchor'
      }]
    })
  }],
  ['anchor:Zone Control', {
    id: 'zone-control',
    name: 'Zone Control',
    description: 'Control a zone, slowing enemies and buffing allies',
    cooldown: 25000,
    energyCost: 50,
    execute: (ctx) => ({
      success: true,
      effects: [
        { id: 'zone-slow', type: 'slow', duration: 8000, magnitude: 0.5, source: 'anchor' },
        { id: 'zone-buff', type: 'buff', duration: 8000, magnitude: 1.2, source: 'anchor' }
      ]
    })
  }],
  ['synthetic:Drone Swarm', {
    id: 'drone-swarm',
    name: 'Drone Swarm',
    description: 'Deploy autonomous attack drones',
    cooldown: 18000,
    energyCost: 35,
    execute: (ctx) => ({
      success: true,
      projectiles: Array.from({ length: 3 }, (_, i) => ({
        type: 'drone',
        position: { ...ctx.position },
        velocity: {
          x: Math.cos(ctx.direction.x + i * Math.PI / 4) * 200,
          y: Math.sin(ctx.direction.y + i * Math.PI / 4) * 200
        },
        damage: ctx.caster.getPrimaryStat() * 1.5,
        owner: ctx.caster
      }))
    })
  }],
  ['synthetic:System Hack', {
    id: 'system-hack',
    name: 'System Hack',
    description: 'Hack enemy systems, causing damage over time',
    cooldown: 12000,
    energyCost: 25,
    execute: (ctx) => ({
      success: true,
      damage: ctx.caster.getPrimaryStat() * 2,
      effects: ctx.target ? [{
        id: 'hack-dot',
        type: 'dot',
        duration: 6000,
        magnitude: ctx.caster.getPrimaryStat() * 0.5,
        source: 'synthetic'
      }] : undefined
    })
  }],
  ['synthetic:Overload', {
    id: 'overload',
    name: 'Overload',
    description: 'Overload nearby tech, dealing burst damage',
    cooldown: 30000,
    energyCost: 60,
    execute: (ctx) => ({
      success: true,
      damage: ctx.caster.getPrimaryStat() * 3,
      effects: [{ id: 'overload-stun', type: 'stun', duration: 2000, magnitude: 1, source: 'synthetic' }]
    })
  }],
  ['weaver:Temporal Bolt', {
    id: 'temporal-bolt',
    name: 'Temporal Bolt',
    description: 'Fire a bolt that damages and shifts target in time',
    cooldown: 8000,
    energyCost: 20,
    execute: (ctx) => ({
      success: true,
      damage: ctx.caster.getPrimaryStat() * 1.8,
      projectiles: [{
        type: 'temporal-bolt',
        position: { ...ctx.position },
        velocity: { x: ctx.direction.x * 400, y: ctx.direction.y * 400 },
        damage: ctx.caster.getPrimaryStat() * 1.8,
        owner: ctx.caster
      }]
    })
  }],
  ['weaver:Probability Shift', {
    id: 'probability-shift',
    name: 'Probability Shift',
    description: 'Shift probability - next attack crits or enemy misses',
    cooldown: 15000,
    energyCost: 30,
    execute: (ctx) => ({
      success: true,
      effects: [{
        id: 'prob-shift',
        type: 'buff',
        duration: 5000,
        magnitude: 2.0,
        source: 'weaver'
      }]
    })
  }],
  ['weaver:Time Dilate', {
    id: 'time-dilate',
    name: 'Time Dilate',
    description: 'Dilate time in an area, slowing all enemies',
    cooldown: 25000,
    energyCost: 50,
    execute: (ctx) => ({
      success: true,
      effects: [{
        id: 'time-dilate',
        type: 'slow',
        duration: 6000,
        magnitude: 0.3,
        source: 'weaver'
      }]
    })
  }],
  ['herald:Belief Transfer', {
    id: 'belief-transfer',
    name: 'Belief Transfer',
    description: 'Transfer belief/confidence from self to ally, healing and buffing',
    cooldown: 12000,
    energyCost: 25,
    execute: (ctx) => ({
      success: true,
      healing: ctx.caster.getPrimaryStat() * 2,
      effects: ctx.target ? [{
        id: 'belief-buff',
        type: 'buff',
        duration: 8000,
        magnitude: 1.5,
        source: 'herald'
      }] : undefined
    })
  }],
  ['herald:Anomaly Propagate', {
    id: 'anomaly-propagate',
    name: 'Anomaly Propagate',
    description: 'Propagate beneficial anomalies to nearby allies',
    cooldown: 20000,
    energyCost: 40,
    execute: (ctx) => ({
      success: true,
      effects: [{
        id: 'anomaly-spread',
        type: 'buff',
        duration: 10000,
        magnitude: 1.3,
        source: 'herald'
      }]
    })
  }],
  ['herald:Sim Sync', {
    id: 'sim-sync',
    name: 'Sim Sync',
    description: 'Synchronize with simulation, granting energy and cooldown reduction',
    cooldown: 30000,
    energyCost: 0,
    execute: (ctx) => ({
      success: true,
      effects: [
        { id: 'energy-restore', type: 'hot', duration: 5000, magnitude: 10, source: 'herald' },
        { id: 'cd-reduction', type: 'buff', duration: 10000, magnitude: 0.5, source: 'herald' }
      ]
    })
  }],
  ['drifter:Phase Walk', {
    id: 'phase-walk',
    name: 'Phase Walk',
    description: 'Phase through reality, becoming untargetable and moving through obstacles',
    cooldown: 15000,
    energyCost: 30,
    execute: (ctx) => ({
      success: true,
      effects: [{
        id: 'phase',
        type: 'phase',
        duration: 3000,
        magnitude: 1,
        source: 'drifter'
      }]
    })
  }],
  ['drifter:Reality Shift', {
    id: 'reality-shift',
    name: 'Reality Shift',
    description: 'Shift to alternate reality position, swapping with target or teleporting',
    cooldown: 20000,
    energyCost: 35,
    execute: (ctx) => ({
      success: true,
      effects: ctx.target ? [{
        id: 'reality-swap',
        type: 'phase',
        duration: 1000,
        magnitude: 1,
        source: 'drifter'
      }] : undefined
    })
  }],
  ["drifter:Nomad's Pace", {
    id: 'nomads-pace',
    name: "Nomad's Pace",
    description: 'Increase movement speed and gain evasion for a duration',
    cooldown: 18000,
    energyCost: 25,
    execute: (ctx) => ({
      success: true,
      effects: [
        { id: 'speed-boost', type: 'buff', duration: 10000, magnitude: 1.8, source: 'drifter' },
        { id: 'evasion', type: 'buff', duration: 10000, magnitude: 0.3, source: 'drifter' }
      ]
    })
  }]
])

export function createCharacter(id: string, archetypeId: ArchetypeId, level = 1): Character {
  return new Character(id, archetypeId, level)
}

export function getArchetype(id: ArchetypeId): Archetype {
  return ARCHETYPES[id]
}
