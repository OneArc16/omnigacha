const fs = require('fs');
const path = require('path');
const {
  LightConeEffectCondition,
  LightConeEffectScaling,
  LightConeEffectStat,
  LightConeEffectTarget,
} = require('@prisma/client');

// One JSON file per Path (e.g. destruction.json), see odd/tasks/light-cone-structured-effects.md.
const LIGHT_CONE_EFFECTS_DIR = path.join(
  __dirname,
  'data',
  'light-cone-effects',
);
const SUPERIMPOSITION_COUNT = 5;
const FLAT_STATS = new Set([LightConeEffectStat.SPEED_FLAT]);
// Some passives exceed 100% (e.g. ATK +128%); the cap only catches "16" written for 16%.
const MAX_FRACTION_VALUE = 2;
const ENTRY_KEYS = new Set(['lightCone', 'effects', 'unmodeled']);
const EFFECT_KEYS = new Set([
  'stat',
  'values',
  'condition',
  'target',
  'scalesWith',
  'scalingCap',
  'note',
]);

function assertKnownKeys(object, allowedKeys, context) {
  const unknownKeys = Object.keys(object).filter(
    (key) => !allowedKeys.has(key),
  );
  if (unknownKeys.length > 0) {
    throw new Error(
      `${context}: claves desconocidas (${unknownKeys.join(', ')}).`,
    );
  }
}

function assertOptionalText(value, label, context) {
  if (value != null && typeof value !== 'string') {
    throw new Error(`${context}: ${label} debe ser texto.`);
  }
}

function pathFromFileName(fileName) {
  const baseName = path.basename(fileName, '.json');
  return baseName.charAt(0).toUpperCase() + baseName.slice(1);
}

function assertEnumValue(enumObject, value, label, context) {
  if (!Object.values(enumObject).includes(value)) {
    throw new Error(`${context}: ${label} invalido (${value}).`);
  }
}

function assertEffectValues(effect, context) {
  const { values, stat } = effect;
  if (!Array.isArray(values) || values.length !== SUPERIMPOSITION_COUNT) {
    throw new Error(
      `${context}: values debe tener ${SUPERIMPOSITION_COUNT} numeros (S1..S5).`,
    );
  }

  values.forEach((value, index) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      throw new Error(`${context}: S${index + 1} debe ser un numero positivo.`);
    }
    if (!FLAT_STATS.has(stat) && value > MAX_FRACTION_VALUE) {
      throw new Error(
        `${context}: S${index + 1} = ${value}; los porcentajes van como fraccion (16% = 0.16).`,
      );
    }
    if (index > 0 && value < values[index - 1]) {
      throw new Error(
        `${context}: los valores no pueden bajar al subir la superposicion.`,
      );
    }
  });
}

// Scaled effects store values per point of the attribute, applied up to the cap.
function assertScaling(effect, context) {
  const hasScaling = effect.scalesWith != null;
  if (hasScaling !== (effect.scalingCap != null)) {
    throw new Error(`${context}: scalesWith y scalingCap van juntos.`);
  }
  if (!hasScaling) {
    return;
  }

  assertEnumValue(
    LightConeEffectScaling,
    effect.scalesWith,
    'scalesWith',
    context,
  );
  if (
    typeof effect.scalingCap !== 'number' ||
    !Number.isFinite(effect.scalingCap) ||
    effect.scalingCap <= 0
  ) {
    throw new Error(`${context}: scalingCap debe ser un numero positivo.`);
  }
}

function parseEffect(effect, context) {
  assertKnownKeys(effect, EFFECT_KEYS, context);
  assertScaling(effect, context);
  assertEnumValue(LightConeEffectStat, effect.stat, 'stat', context);
  assertEnumValue(
    LightConeEffectCondition,
    effect.condition,
    'condition',
    context,
  );
  assertEnumValue(LightConeEffectTarget, effect.target, 'target', context);
  assertEffectValues(effect, context);
  assertOptionalText(effect.note, 'note', context);

  return {
    stat: effect.stat,
    condition: effect.condition,
    target: effect.target,
    values: effect.values,
    scalesWith: effect.scalesWith ?? null,
    scalingCap: effect.scalingCap ?? null,
    note: effect.note?.trim() || null,
  };
}

function readEffectFile(filePath) {
  const fileName = path.basename(filePath);
  const entries = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(entries)) {
    throw new Error(`${fileName} debe contener un array de conos.`);
  }

  return entries.map((entry, index) => {
    const lightCone =
      typeof entry.lightCone === 'string' ? entry.lightCone.trim() : '';
    const context = `${fileName} > ${lightCone || `[${index}]`}`;
    if (!lightCone || !Array.isArray(entry.effects)) {
      throw new Error(`${context}: falta lightCone o effects.`);
    }
    assertKnownKeys(entry, ENTRY_KEYS, context);
    // `unmodeled` documents passive parts the stat list cannot express; it is not persisted.
    assertOptionalText(entry.unmodeled, 'unmodeled', context);

    return {
      lightCone,
      path: pathFromFileName(fileName),
      effects: entry.effects.map((effect, effectIndex) =>
        parseEffect(effect, `${context} > efecto ${effectIndex + 1}`),
      ),
    };
  });
}

function loadLightConeEffects(dataDir = LIGHT_CONE_EFFECTS_DIR) {
  const files = fs
    .readdirSync(dataDir)
    .filter((fileName) => fileName.endsWith('.json'))
    .sort();
  const entries = files.flatMap((fileName) =>
    readEffectFile(path.join(dataDir, fileName)),
  );

  const seen = new Set();
  for (const entry of entries) {
    if (seen.has(entry.lightCone)) {
      throw new Error(
        `El cono ${entry.lightCone} tiene efectos definidos mas de una vez.`,
      );
    }
    seen.add(entry.lightCone);
  }

  return entries;
}

// Cross-checks the effect entries against the light cone catalog and returns
// the effects indexed by light cone name. Every catalog cone must be covered.
function indexLightConeEffects(entries, lightCones) {
  const catalogByName = new Map(
    lightCones.map((lightCone) => [lightCone.name, lightCone]),
  );
  const effectsByName = new Map();

  for (const entry of entries) {
    const lightCone = catalogByName.get(entry.lightCone);
    if (!lightCone) {
      throw new Error(
        `El cono ${entry.lightCone} de los efectos no existe en el catalogo.`,
      );
    }
    if (lightCone.path !== entry.path) {
      throw new Error(
        `El cono ${entry.lightCone} es de ${lightCone.path} pero sus efectos estan en ${entry.path}.`,
      );
    }
    effectsByName.set(entry.lightCone, entry.effects);
  }

  const missing = lightCones.filter(
    (lightCone) => !effectsByName.has(lightCone.name),
  );
  if (missing.length > 0) {
    throw new Error(
      `Faltan efectos para ${missing.length} conos: ${missing.map((cone) => cone.name).join(', ')}.`,
    );
  }

  return effectsByName;
}

module.exports = {
  LIGHT_CONE_EFFECTS_DIR,
  indexLightConeEffects,
  loadLightConeEffects,
};

if (require.main === module) {
  const entries = loadLightConeEffects(
    process.argv[2] ?? LIGHT_CONE_EFFECTS_DIR,
  );
  const effectCount = entries.reduce(
    (total, entry) => total + entry.effects.length,
    0,
  );
  console.log(
    `Efectos validos: ${entries.length} conos, ${effectCount} efectos.`,
  );
}
