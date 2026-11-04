import {
  createRosterPrisma,
  ROSTER_STAT_CASES,
  rosterRow,
  type RosterRow,
} from '../../test/helpers/roster-fixtures';
import { UserCharactersService } from '../user-characters/user-characters.service';
import { SimulationsService } from './simulations.service';

// The simulation loads the cone with its effects; the roster ignores them.
function withConeEffects(row: RosterRow): RosterRow {
  return row.lightCone
    ? { ...row, lightCone: { ...row.lightCone, effects: [] } }
    : row;
}

describe('roster and simulation stats', () => {
  it.each(ROSTER_STAT_CASES)(
    'are the same for an entry with %s',
    async (_label, overrides) => {
      const { prismaService } = createRosterPrisma(
        withConeEffects(rosterRow(overrides)),
      );
      const roster = new UserCharactersService(prismaService);
      const simulations = new SimulationsService(prismaService);

      const entry = await roster.findOne(9, 5);
      const scenario = await simulations.simulateDamage(9, {
        characterId: 1,
        stats: {},
      });

      const simulatedKeys = Object.keys(scenario.baseStats);
      expect(simulatedKeys).toEqual(
        expect.arrayContaining(['hp', 'atk', 'def']),
      );
      const rosterSubset = Object.fromEntries(
        simulatedKeys.map((key) => [
          key,
          entry.stats[key as keyof typeof entry.stats],
        ]),
      );
      expect(rosterSubset).toEqual(scenario.baseStats);
    },
  );
});
