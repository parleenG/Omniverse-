export interface Projectile {
  id: string
  type: string
  position: { x: number; y: number }
  velocity: { x: number; y: number }
  damage: number
  owner: string
  createdAt: number
  lifetime: number
  gravity: number
  drag: number
  isAlive: boolean
  radius: number
}

export interface ProjectilePool {
  projectiles: Projectile[]
  maxProjectiles: number
  spawn: (data: Omit<Projectile, 'id' | 'createdAt' | 'isAlive'>) => Projectile
  update: (deltaTime: number) => Projectile[]
  recycle: (projectile: Projectile) => void
}

let projectileIdCounter = 0

export function createProjectilePool(maxProjectiles = 256): ProjectilePool {
  const projectiles: Projectile[] = []
  const pool: Projectile[] = []

  for (let i = 0; i < maxProjectiles; i++) {
    pool.push({
      id: `proj-${i}`,
      type: 'bullet',
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 },
      damage: 0,
      owner: '',
      createdAt: 0,
      lifetime: 0,
      gravity: 0,
      drag: 0,
      isAlive: false,
      radius: 0.1
    })
  }

  return {
    projectiles,
    maxProjectiles,
    spawn: (data) => {
      const proj = pool.find(p => !p.isAlive)
      if (!proj) return projectiles[0]
      Object.assign(proj, data, { id: `proj-${++projectileIdCounter}`, createdAt: Date.now(), isAlive: true })
      projectiles.push(proj)
      return proj
    },
    update: (deltaTime) => {
      const now = Date.now()
      const alive: Projectile[] = []
      for (const proj of projectiles) {
        if (!proj.isAlive) continue
        if (now - proj.createdAt > proj.lifetime) {
          proj.isAlive = false
          pool.push(proj)
          continue
        }
        proj.velocity.y += proj.gravity * deltaTime
        proj.velocity.x *= (1 - proj.drag * deltaTime)
        proj.velocity.y *= (1 - proj.drag * deltaTime)
        proj.position.x += proj.velocity.x * deltaTime
        proj.position.y += proj.velocity.y * deltaTime
        alive.push(proj)
      }
      projectiles.length = 0
      projectiles.push(...alive)
      return alive
    },
    recycle: (projectile) => {
      projectile.isAlive = false
      pool.push(projectile)
    }
  }
}

export function calculateTrajectory(
  start: { x: number; y: number },
  velocity: { x: number; y: number },
  gravity: number,
  time: number
): { x: number; y: number } {
  return {
    x: start.x + velocity.x * time,
    y: start.y + velocity.y * time + 0.5 * gravity * time * time
  }
}

export const PROJECTILE_CONFIGS = {
  bullet: { gravity: 0, drag: 0.001, lifetime: 3000, radius: 0.05 },
  pellet: { gravity: 9.8, drag: 0.01, lifetime: 1000, radius: 0.08 },
  grenade: { gravity: 9.8, drag: 0.02, lifetime: 5000, radius: 0.3 },
  plasma: { gravity: 0, drag: 0.002, lifetime: 2000, radius: 0.15 },
  drone: { gravity: 0, drag: 0.05, lifetime: 5000, radius: 0.2 },
  'temporal-bolt': { gravity: 0, drag: 0, lifetime: 1500, radius: 0.1 }
} as const
