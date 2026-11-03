import assert from 'node:assert/strict';
import { test } from 'vitest';
import type { Character, LightCone } from './api';
import {
  buildCharacterStatsFormValues,
  formatCharacterStatChip,
  formatFlatStatsSummary,
  formatLightConeOptionLabel,
  fromStatInputValue,
  getVisibleCharacterStatKeys,
  toStatInputValue,
} from './character-stats';

function characterWithProfile(
  statProfile: Character['statProfile'],
): Character {
  return { statProfile } as Character;
}

test('percent stats are stored as ratios but edited as percentages', () => {
  assert.equal(toStatInputValue('crit_rate', 0.755), '75.5');
  assert.equal(fromStatInputValue('crit_rate', '75.5'), 0.755);
});

test('flat stats are rounded to integers in both directions', () => {
  assert.equal(toStatInputValue('atk', 3200.4), '3200');
  assert.equal(fromStatInputValue('atk', '3200.6'), 3201);
});

test('fromStatInputValue rejects blank and non-numeric input', () => {
  assert.equal(fromStatInputValue('atk', '   '), null);
  assert.equal(fromStatInputValue('atk', 'abc'), null);
});

test('toStatInputValue leaves missing stats empty', () => {
  assert.equal(toStatInputValue('speed', undefined), '');
});

test('buildCharacterStatsFormValues fills every stat key, blank when absent', () => {
  const values = buildCharacterStatsFormValues({ atk: 2800, crit_rate: 0.5 });

  assert.equal(values.atk, '2800');
  assert.equal(values.crit_rate, '50');
  assert.equal(values.hp, '');
});

test('getVisibleCharacterStatKeys puts prioritized stats first without duplicates', () => {
  const character = characterWithProfile({
    prioritizedStatKeys: ['atk', 'speed'],
    enabledStatKeys: ['speed', 'hp'],
  });

  assert.deepEqual(getVisibleCharacterStatKeys(character), ['atk', 'speed', 'hp']);
});

test('getVisibleCharacterStatKeys falls back to the core offensive stats', () => {
  const fallback = ['atk', 'crit_rate', 'crit_damage', 'speed'];

  assert.deepEqual(getVisibleCharacterStatKeys(null), fallback);
  assert.deepEqual(
    getVisibleCharacterStatKeys(
      characterWithProfile({ prioritizedStatKeys: [], enabledStatKeys: [] }),
    ),
    fallback,
  );
});

test('formatCharacterStatChip labels the value and marks missing stats', () => {
  assert.equal(formatCharacterStatChip('crit_rate', 0.05), 'Prob. crítico (%): 5%');
  assert.equal(formatCharacterStatChip('atk', undefined), 'Ataque: -');
});

test('formatFlatStatsSummary joins the known flat stats with the app labels', () => {
  assert.equal(
    formatFlatStatsSummary({ hp: 1058, atk: 582, def: 463 }),
    'Vida: 1058 · Ataque: 582 · Defensa: 463',
  );
  assert.equal(formatFlatStatsSummary({ hp: null, atk: 582, def: null }), 'Ataque: 582');
  assert.equal(formatFlatStatsSummary({ hp: null, atk: null, def: null }), '');
  assert.equal(formatFlatStatsSummary(null), '');
  assert.equal(formatFlatStatsSummary(undefined), '');
});

test('formatLightConeOptionLabel appends the max-level base stats when known', () => {
  const lightCone = {
    id: 1,
    name: 'In the Night',
    path: 'Hunt',
    rarity: 5,
    baseHp: 1058,
    baseAtk: 582,
    baseDef: 463,
  } as LightCone;

  assert.equal(
    formatLightConeOptionLabel(lightCone),
    'In the Night - Hunt - 5* · Vida: 1058 · Ataque: 582 · Defensa: 463',
  );
  assert.equal(
    formatLightConeOptionLabel({ ...lightCone, baseHp: null, baseAtk: null, baseDef: null }),
    'In the Night - Hunt - 5*',
  );
});
