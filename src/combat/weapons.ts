export interface Weapon {
  id: string
  name: string
  type: 'pistol' | 'rifle' | 'shotgun' | 'sniper' | 'launcher' | 'energy' | 'melee'
  damage: number
  fireRate: number // rounds per minute
  magazineSize: number
  reloadTime: number // ms
  projectileSpeed: number
  projectileType: string
  spread: number // degrees
  range: number
  ammoType: string
  upgrades: WeaponUpgrade[]
}

export interface WeaponUpgrade {
  id: string
  name: string
  description: string
  statModifiers: Partial<Weapon>
  cost: number
  requiredLevel: number
}

export interface Ammo {
  type: string
  current: number
  reserve: number
  maxReserve: number
}

export const WEAPONS = {
  // Pistols
  SIDEARM: {
    id: 'sidearm',
    name: 'Sidearm',
    type: 'pistol',
    damage: 25,
    fireRate: 300,
    magazineSize: 15,
    reloadTime: 1500,
    projectileSpeed: 500,
    projectileType: 'bullet',
    spread: 1.5,
    range: 40,
    ammoType: 'light',
    upgrades: [
      { id: 'extended-mag', name: 'Extended Magazine', description: '+5 magazine size', statModifiers: { magazineSize: 20 }, cost: 500, requiredLevel: 2 },
      { id: 'hair-trigger', name: 'Hair Trigger', description: '+20% fire rate', statModifiers: { fireRate: 360 }, cost: 800, requiredLevel: 4 },
      { id: 'match-barrel', name: 'Match Barrel', description: '-50% spread', statModifiers: { spread: 0.75 }, cost: 1200, requiredLevel: 6 }
    ]
  },
  // Rifles
  ASSAULT_RIFLE: {
    id: 'assault-rifle',
    name: 'Assault Rifle',
    type: 'rifle',
    damage: 35,
    fireRate: 600,
    magazineSize: 30,
    reloadTime: 2500,
    projectileSpeed: 700,
    projectileType: 'bullet',
    spread: 2.0,
    range: 80,
    ammoType: 'medium',
    upgrades: [
      { id: 'compensator', name: 'Compensator', description: '-30% spread', statModifiers: { spread: 1.4 }, cost: 1000, requiredLevel: 3 },
      { id: 'drum-mag', name: 'Drum Magazine', description: 'Double magazine size', statModifiers: { magazineSize: 60 }, cost: 1500, requiredLevel: 5 },
      { id: 'burst-fire', name: 'Burst Fire', description: '3-round burst mode', statModifiers: { fireRate: 800 }, cost: 2000, requiredLevel: 7 }
    ]
  },
  // Shotguns
  PUMP_SHOTGUN: {
    id: 'pump-shotgun',
    name: 'Pump Shotgun',
    type: 'shotgun',
    damage: 120,
    fireRate: 60,
    magazineSize: 8,
    reloadTime: 3000,
    projectileSpeed: 400,
    projectileType: 'pellet',
    spread: 15.0,
    range: 25,
    ammoType: 'shell',
    upgrades: [
      { id: 'choke', name: 'Choke', description: '-40% spread', statModifiers: { spread: 9 }, cost: 800, requiredLevel: 3 },
      { id: 'auto-loader', name: 'Auto Loader', description: '-30% reload time', statModifiers: { reloadTime: 2100 }, cost: 1200, requiredLevel: 5 }
    ]
  },
  // Snipers
  PRECISION_RIFLE: {
    id: 'precision-rifle',
    name: 'Precision Rifle',
    type: 'sniper',
    damage: 200,
    fireRate: 30,
    magazineSize: 5,
    reloadTime: 3500,
    projectileSpeed: 1200,
    projectileType: 'bullet',
    spread: 0.1,
    range: 200,
    ammoType: 'heavy',
    upgrades: [
      { id: 'thermal-scope', name: 'Thermal Scope', description: 'See through obstacles', statModifiers: {}, cost: 3000, requiredLevel: 6 },
      { id: 'ap-rounds', name: 'AP Rounds', description: '+50% damage vs barriers', statModifiers: { damage: 300 }, cost: 2500, requiredLevel: 8 }
    ]
  },
  // Launchers
  GRENADE_LAUNCHER: {
    id: 'grenade-launcher',
    name: 'Grenade Launcher',
    type: 'launcher',
    damage: 150,
    fireRate: 40,
    magazineSize: 4,
    reloadTime: 4000,
    projectileSpeed: 200,
    projectileType: 'grenade',
    spread: 0.5,
    range: 60,
    ammoType: 'explosive',
    upgrades: [
      { id: 'cluster', name: 'Cluster Munitions', description: 'Split into 3 submunitions', statModifiers: {}, cost: 2000, requiredLevel: 5 },
      { id: 'proximity', name: 'Proximity Fuse', description: 'Detonate near enemies', statModifiers: {}, cost: 2500, requiredLevel: 7 }
    ]
  },
  // Energy
  PLASMA_RIFLE: {
    id: 'plasma-rifle',
    name: 'Plasma Rifle',
    type: 'energy',
    damage: 50,
    fireRate: 200,
    magazineSize: 50,
    reloadTime: 2000,
    projectileSpeed: 600,
    projectileType: 'plasma',
    spread: 1.0,
    range: 70,
    ammoType: 'energy-cell',
    upgrades: [
      { id: 'overcharge', name: 'Overcharge Capacitor', description: '+30% damage, -20% fire rate', statModifiers: { damage: 65, fireRate: 160 }, cost: 2000, requiredLevel: 4 },
      { id: 'focus-lens', name: 'Focus Lens', description: '-50% spread, +20% range', statModifiers: { spread: 0.5, range: 84 }, cost: 1800, requiredLevel: 6 }
    ]
  },
  // Melee
  ENERGY_BLADE: {
    id: 'energy-blade',
    name: 'Energy Blade',
    type: 'melee',
    damage: 80,
    fireRate: 120,
    magazineSize: 1,
    reloadTime: 0,
    projectileSpeed: 0,
    projectileType: 'melee',
    spread: 0,
    range: 3,
    ammoType: 'none',
    upgrades: [
      { id: 'phase-edge', name: 'Phase Edge', description: 'Ignores barriers', statModifiers: {}, cost: 2500, requiredLevel: 6 },
      { id: 'vampiric', name: 'Vampiric Edge', description: 'Heal 20% of damage dealt', statModifiers: {}, cost: 3000, requiredLevel: 8 }
    ]
  }
} as const

export const AMMO_TYPES = {
  light: { maxReserve: 300 },
  medium: { maxReserve: 240 },
  heavy: { maxReserve: 60 },
  shell: { maxReserve: 80 },
  explosive: { maxReserve: 20 },
  'energy-cell': { maxReserve: 200 },
  none: { maxReserve: 0 }
} as const

export function createWeapon(weaponId: keyof typeof WEAPONS): Weapon {
  const base = WEAPONS[weaponId]
  return { ...base, upgrades: [...base.upgrades] }
}

export function applyUpgrade(weapon: Weapon, upgradeId: string): Weapon {
  const upgrade = weapon.upgrades.find(u => u.id === upgradeId)
  if (!upgrade) return weapon
  return { ...weapon, ...upgrade.statModifiers, upgrades: weapon.upgrades.filter(u => u.id !== upgradeId) }
}

export function createAmmo(type: keyof typeof AMMO_TYPES): Ammo {
  const config = AMMO_TYPES[type]
  return { type, current: 0, reserve: config.maxReserve, maxReserve: config.maxReserve }
}

export function reloadWeapon(weapon: Weapon, ammo: Ammo): { weapon: Weapon; ammo: Ammo } {
  if (ammo.type === 'none') return { weapon: { ...weapon, magazineSize: 1 }, ammo }
  const needed = weapon.magazineSize - (weapon.magazineSize === 1 ? 0 : weapon.magazineSize)
  const available = Math.min(needed, ammo.reserve)
  return {
    weapon: { ...weapon, magazineSize: weapon.magazineSize },
    ammo: { ...ammo, reserve: ammo.reserve - available, current: available }
  }
}
