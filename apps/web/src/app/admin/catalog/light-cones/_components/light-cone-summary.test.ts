import assert from 'node:assert/strict';
import { test } from 'vitest';
import type { LightConeEffect } from '../../../../../lib/api';
import { formatLightConeEffect, formatLightConeEffectCount } from './light-cone-summary';

const CRIT_EFFECT: LightConeEffect = {
  stat: 'crit_rate',
  condition: 'always',
  target: 'self',
  values: [0.18, 0.21, 0.24, 0.27, 0.3],
  scalesWith: null,
  scalingCap: null,
  note: null,
};

test('formatLightConeEffectCount pluralizes the read-only effect count', () => {
  assert.equal(formatLightConeEffectCount([]), 'Sin efectos');
  assert.equal(formatLightConeEffectCount(undefined), 'Sin efectos');
  assert.equal(formatLightConeEffectCount([CRIT_EFFECT]), '1 efecto');
  assert.equal(formatLightConeEffectCount([CRIT_EFFECT, CRIT_EFFECT]), '2 efectos');
});

test('formatLightConeEffect lists stat, condition, target, values and scaling', () => {
  assert.equal(
    formatLightConeEffect(CRIT_EFFECT),
    'crit_rate · always · self · 0.18 / 0.21 / 0.24 / 0.27 / 0.3',
  );
  assert.equal(
    formatLightConeEffect({
      ...CRIT_EFFECT,
      stat: 'dmg_bonus',
      scalesWith: 'speed',
      scalingCap: 8,
      note: 'por cada 10 SPD',
    }),
    'dmg_bonus · always · self · 0.18 / 0.21 / 0.24 / 0.27 / 0.3 · escala con speed (máx. 8) · por cada 10 SPD',
  );
});
