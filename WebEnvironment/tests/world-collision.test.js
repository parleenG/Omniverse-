import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialCollisionGrid } from '../world-collision.js';

test('collision grid blocks points inside an obstacle plus player padding', () => {
  const grid = new SpatialCollisionGrid(32);
  grid.add(0, 0, 5);
  assert.equal(grid.isBlocked(6, 0, 2), true);
  assert.equal(grid.isBlocked(8, 0, 2), false);
});

test('collision grid resolves obstacles across spatial-cell boundaries', () => {
  const grid = new SpatialCollisionGrid(32);
  grid.add(31, 0, 5);
  assert.equal(grid.isBlocked(36, 0, 1), true);
  assert.equal(grid.isBlocked(50, 0, 1), false);
});

test('collision grid supports multiple obstacles in a shared cell', () => {
  const grid = new SpatialCollisionGrid(48);
  grid.add(-4, 0, 3);
  grid.add(12, 0, 4);
  assert.equal(grid.isBlocked(-4, 0), true);
  assert.equal(grid.isBlocked(12, 0), true);
  assert.equal(grid.isBlocked(24, 0), false);
});

test('collision grid rejects invalid obstacle geometry', () => {
  const grid = new SpatialCollisionGrid();
  assert.throws(() => grid.add(0, 0, -1), TypeError);
  assert.throws(() => grid.add(Number.NaN, 0, 1), TypeError);
});

test('collision grid can be cleared when streamed chunks unload', () => {
  const grid = new SpatialCollisionGrid(32);
  grid.add(0, 0, 5);
  assert.equal(grid.isBlocked(0, 0), true);
  grid.clear();
  assert.equal(grid.isBlocked(0, 0), false);
});
