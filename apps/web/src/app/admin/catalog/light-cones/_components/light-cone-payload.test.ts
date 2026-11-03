import assert from 'node:assert/strict';
import { test } from 'vitest';
import { formDataWith } from '../../../../../lib/test-utils';
import { buildLightConePayload } from './light-cone-payload';

const LIGHT_CONE_FORM = {
  name: 'Cruising in the Stellar Sea',
  slug: '',
  path: 'Hunt',
  rarity: '5',
  status: 'DRAFT',
  effectDescription: '',
  baseHp: '',
  baseAtk: '',
  baseDef: '',
};

test('light cone payload requires the path and omits a blank effect and blank base stats', () => {
  assert.deepEqual(buildLightConePayload(formDataWith(LIGHT_CONE_FORM)), {
    name: 'Cruising in the Stellar Sea',
    rarity: 5,
    status: 'DRAFT',
    path: 'Hunt',
  });
  assert.throws(
    () => buildLightConePayload(formDataWith({ ...LIGHT_CONE_FORM, path: '' })),
    /Camino es obligatorio\./,
  );
});

test('light cone payload includes the effect description when written', () => {
  const payload = buildLightConePayload(
    formDataWith({ ...LIGHT_CONE_FORM, effectDescription: 'Aumenta la prob. crítica.' }),
  );

  assert.equal(payload.effectDescription, 'Aumenta la prob. crítica.');
});

test('light cone payload sends only the base stats that were written', () => {
  assert.deepEqual(
    buildLightConePayload(
      formDataWith({ ...LIGHT_CONE_FORM, baseHp: '1058', baseAtk: '582', baseDef: '463' }),
    ),
    {
      name: 'Cruising in the Stellar Sea',
      rarity: 5,
      status: 'DRAFT',
      path: 'Hunt',
      baseHp: 1058,
      baseAtk: 582,
      baseDef: 463,
    },
  );

  const partial = buildLightConePayload(formDataWith({ ...LIGHT_CONE_FORM, baseAtk: '582' }));
  assert.equal(partial.baseAtk, 582);
  assert.equal('baseHp' in partial, false);
  assert.equal('baseDef' in partial, false);
});

test('light cone payload rejects base stats that are not positive integers', () => {
  assert.throws(
    () => buildLightConePayload(formDataWith({ ...LIGHT_CONE_FORM, baseHp: '0' })),
    /HP base debe ser mayor o igual a 1\./,
  );
  assert.throws(
    () => buildLightConePayload(formDataWith({ ...LIGHT_CONE_FORM, baseAtk: '58.5' })),
    /ATK base debe ser un número entero\./,
  );
  assert.throws(
    () => buildLightConePayload(formDataWith({ ...LIGHT_CONE_FORM, baseDef: 'abc' })),
    /DEF base debe ser un número válido\./,
  );
});
