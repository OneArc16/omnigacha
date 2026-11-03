const fs = require('fs');
const path = require('path');

// Generated from StarRailRes (index_new/en/characters.json, `max_sp`); `sourceId`
// keeps each row traceable for a re-sync. Keyed by the "Personajes" sheet name.
const CHARACTER_MAX_ENERGY_PATH = path.join(
  __dirname,
  'data',
  'character-max-energy.json',
);

function loadCharacterMaxEnergy(filePath = CHARACTER_MAX_ENERGY_PATH) {
  const entries = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(entries)) {
    throw new Error(
      `${path.basename(filePath)} debe contener un array de personajes.`,
    );
  }

  const maxEnergyByName = new Map();
  entries.forEach((entry, index) => {
    const name =
      typeof entry.character === 'string' ? entry.character.trim() : '';
    if (!name) {
      throw new Error(`Energia maxima [${index}]: falta character.`);
    }
    // null is explicit: the character has no Energy (e.g. Castorice's Ultimate uses Newbud).
    const isNoEnergy = entry.maxEnergy === null;
    if (
      !isNoEnergy &&
      (!Number.isInteger(entry.maxEnergy) || entry.maxEnergy <= 0)
    ) {
      throw new Error(
        `Energia maxima de ${name}: maxEnergy debe ser un entero positivo o null.`,
      );
    }
    if (maxEnergyByName.has(name)) {
      throw new Error(`Energia maxima de ${name} definida mas de una vez.`);
    }
    maxEnergyByName.set(name, entry.maxEnergy);
  });

  return maxEnergyByName;
}

// Every catalog character must have a max energy, and every entry must name one.
function assertCharacterMaxEnergyCoverage(maxEnergyByName, characters) {
  const catalogNames = new Set(characters.map((character) => character.name));
  const unknown = [...maxEnergyByName.keys()].filter(
    (name) => !catalogNames.has(name),
  );
  if (unknown.length > 0) {
    throw new Error(
      `Energia maxima para personajes inexistentes: ${unknown.join(', ')}.`,
    );
  }

  const missing = characters.filter(
    (character) => !maxEnergyByName.has(character.name),
  );
  if (missing.length > 0) {
    throw new Error(
      `Falta la energia maxima de: ${missing.map((character) => character.name).join(', ')}.`,
    );
  }
}

module.exports = {
  assertCharacterMaxEnergyCoverage,
  loadCharacterMaxEnergy,
};
