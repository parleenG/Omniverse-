export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Circle {
  x: number
  y: number
  radius: number
}

export interface Hitbox {
  id: string
  owner: string
  type: 'box' | 'circle'
  shape: Box | Circle
  damage: number
  active: boolean
  lifetime: number
  createdAt: number
}

export interface HitResult {
  hit: boolean
  hitboxId: string
  targetId: string
  damage: number
  distance: number
}

export function createBoxHitbox(
  id: string,
  owner: string,
  x: number,
  y: number,
  width: number,
  height: number,
  damage: number,
  lifetime = 100
): Hitbox {
  return {
    id,
    owner,
    type: 'box',
    shape: { x, y, width, height },
    damage,
    active: true,
    lifetime,
    createdAt: Date.now()
  }
}

export function createCircleHitbox(
  id: string,
  owner: string,
  x: number,
  y: number,
  radius: number,
  damage: number,
  lifetime = 100
): Hitbox {
  return {
    id,
    owner,
    type: 'circle',
    shape: { x, y, radius },
    damage,
    active: true,
    lifetime,
    createdAt: Date.now()
  }
}

export function boxIntersectsBox(a: Box, b: Box): boolean {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y
}

export function circleIntersectsCircle(a: Circle, b: Circle): boolean {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const distance = Math.sqrt(dx * dx + dy * dy)
  return distance < a.radius + b.radius
}

export function boxIntersectsCircle(box: Box, circle: Circle): boolean {
  const closestX = Math.max(box.x, Math.min(circle.x, box.x + box.width))
  const closestY = Math.max(box.y, Math.min(circle.y, box.y + box.height))
  const dx = circle.x - closestX
  const dy = circle.y - closestY
  return (dx * dx + dy * dy) < (circle.radius * circle.radius)
}

export function checkHit(hitbox: Hitbox, target: Box | Circle, targetId: string): HitResult {
  let hit = false
  let distance = 0

  if (hitbox.type === 'box') {
    const hb = hitbox.shape as Box
    if (target && 'radius' in target) {
      hit = boxIntersectsCircle(hb, target as Circle)
      const dx = (hb.x + hb.width / 2) - (target as Circle).x
      const dy = (hb.y + hb.height / 2) - (target as Circle).y
      distance = Math.sqrt(dx * dx + dy * dy)
    } else {
      hit = boxIntersectsBox(hb, target as Box)
      const dx = (hb.x + hb.width / 2) - ((target as Box).x + (target as Box).width / 2)
      const dy = (hb.y + hb.height / 2) - ((target as Box).y + (target as Box).height / 2)
      distance = Math.sqrt(dx * dx + dy * dy)
    }
  } else {
    const hc = hitbox.shape as Circle
    if (target && 'radius' in target) {
      hit = circleIntersectsCircle(hc, target as Circle)
      const dx = hc.x - (target as Circle).x
      const dy = hc.y - (target as Circle).y
      distance = Math.sqrt(dx * dx + dy * dy)
    } else {
      hit = boxIntersectsCircle(target as Box, hc)
      const dx = (target as Box).x + (target as Box).width / 2 - hc.x
      const dy = (target as Box).y + (target as Box).height / 2 - hc.y
      distance = Math.sqrt(dx * dx + dy * dy)
    }
  }

  return {
    hit,
    hitboxId: hitbox.id,
    targetId,
    damage: hit ? hitbox.damage : 0,
    distance
  }
}

export function updateHitboxes(hitboxes: Hitbox[], deltaTime: number): Hitbox[] {
  const now = Date.now()
  return hitboxes.filter(h => {
    if (!h.active) return false
    if (now - h.createdAt > h.lifetime) return false
    return true
  })
}

export function getHitboxesInArea(hitboxes: Hitbox[], area: Box): Hitbox[] {
  return hitboxes.filter(h => {
    const shape = h.shape
    if (h.type === 'box') {
      return boxIntersectsBox(shape as Box, area)
    } else {
      const c = shape as Circle
      return boxIntersectsCircle(area, c)
    }
  })
}
