import type { LightConeEffect } from '../../../../../lib/api';

/** Read-only effect count shown in the admin list ("2 efectos"). */
export function formatLightConeEffectCount(effects: LightConeEffect[] | undefined) {
  const count = effects?.length ?? 0;

  if (count === 0) {
    return 'Sin efectos';
  }

  return count === 1 ? '1 efecto' : `${count} efectos`;
}

/** One line per seed-managed effect: stat, condition, target, values per superimposition. */
export function formatLightConeEffect(effect: LightConeEffect) {
  const parts = [
    effect.stat,
    effect.condition,
    effect.target,
    effect.values.join(' / '),
  ];

  if (effect.scalesWith) {
    parts.push(
      effect.scalingCap != null
        ? `escala con ${effect.scalesWith} (máx. ${effect.scalingCap})`
        : `escala con ${effect.scalesWith}`,
    );
  }

  if (effect.note) {
    parts.push(effect.note);
  }

  return parts.join(' · ');
}
