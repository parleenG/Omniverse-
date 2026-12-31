// Spatial hash collision for deterministic environment obstacles.
export class SpatialCollisionGrid {
  constructor(cellSize = 48) {
    if (!Number.isFinite(cellSize) || cellSize <= 0) throw new RangeError('cellSize must be positive');
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  clear() {
    this.cells.clear();
  }

  add(x, z, radius) {
    if (![x, z, radius].every(Number.isFinite) || radius < 0) {
      throw new TypeError('Obstacle coordinates and radius must be finite; radius cannot be negative');
    }
    const key = this.#key(Math.floor(x / this.cellSize), Math.floor(z / this.cellSize));
    let bucket = this.cells.get(key);
    if (!bucket) this.cells.set(key, bucket = []);
    bucket.push({ x, z, radius });
  }

  isBlocked(x, z, padding = 0) {
    if (![x, z, padding].every(Number.isFinite) || padding < 0) return false;
    const gx = Math.floor(x / this.cellSize);
    const gz = Math.floor(z / this.cellSize);
    const reach = Math.ceil((padding + this.#maxRadiusNear(x, z)) / this.cellSize) + 1;
    for (let ox = -reach; ox <= reach; ox++) {
      for (let oz = -reach; oz <= reach; oz++) {
        const bucket = this.cells.get(this.#key(gx + ox, gz + oz));
        if (!bucket) continue;
        for (const obstacle of bucket) {
          const dx = x - obstacle.x;
          const dz = z - obstacle.z;
          const minimum = obstacle.radius + padding;
          if (dx * dx + dz * dz < minimum * minimum) return true;
        }
      }
    }
    return false;
  }

  #maxRadiusNear(x, z) {
    let max = 0;
    const gx = Math.floor(x / this.cellSize);
    const gz = Math.floor(z / this.cellSize);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const bucket = this.cells.get(this.#key(gx + ox, gz + oz));
        if (bucket) for (const obstacle of bucket) max = Math.max(max, obstacle.radius);
      }
    }
    return max;
  }

  #key(x, z) {
    return x + ',' + z;
  }
}
