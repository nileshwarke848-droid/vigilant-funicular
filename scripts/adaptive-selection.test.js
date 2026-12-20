import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdaptiveSet } from '../serverlib/adaptive-selection.js';

const difficulties = ['Easy', 'Medium', 'Hard', 'Expert'];
const pool = difficulties.flatMap((difficulty) =>
  Array.from({ length: 30 }, (_, index) => ({ id: `${difficulty}-${index}`, difficulty }))
);
const index = new Map(difficulties.map((difficulty, rank) => [difficulty, rank]));
const meanDifficulty = (items) => items.reduce((sum, item) => sum + index.get(item.difficulty), 0) / items.length;

test('returns the requested number of distinct questions without replacement', () => {
  const result = buildAdaptiveSet(pool, 12, new Set(), 60);
  assert.equal(result.length, 12);
  assert.equal(new Set(result.map((question) => question.id)).size, 12);
});

test('shifts question difficulty upward as mastery increases', () => {
  const meanAt = (mastery) => {
    let score = 0;
    for (let run = 0; run < 60; run += 1) score += meanDifficulty(buildAdaptiveSet(pool, 12, new Set(), mastery));
    return score / 60;
  };
  const beginner = meanAt(25);
  const developing = meanAt(55);
  const proficient = meanAt(75);
  const advanced = meanAt(95);
  assert.ok(developing > beginner + 0.25, `${developing} should exceed ${beginner}`);
  assert.ok(proficient > developing + 0.15, `${proficient} should exceed ${developing}`);
  assert.ok(advanced > proficient + 0.1, `${advanced} should exceed ${proficient}`);
});

test('prefers unseen questions and reuses seen questions only when needed', () => {
  const seen = new Set(pool.slice(0, 20).map((question) => question.id));
  const result = buildAdaptiveSet(pool, 12, seen, 75);
  assert.ok(result.every((question) => !seen.has(question.id)));
  const exhausted = pool.slice(0, 8);
  const fallback = buildAdaptiveSet(exhausted, 12, new Set(exhausted.map((question) => question.id)), 70);
  assert.equal(fallback.length, exhausted.length);
});

test('clamps mastery inputs and tolerates an empty pool', () => {
  assert.equal(buildAdaptiveSet(pool, 8, new Set(), -10).length, 8);
  assert.equal(buildAdaptiveSet(pool, 8, new Set(), 101).length, 8);
  assert.deepEqual(buildAdaptiveSet([], 8, new Set(), 50), []);
});
