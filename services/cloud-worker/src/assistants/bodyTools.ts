import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { Body, type WeighIn } from './body';
import { dayField, weightField, weightUnitField } from './fields';
import { type Person, requireRecentDay, todayOf } from './person';
import { fromKg, toKg, type WeightUnit } from './preferences';
import { addTool, type ToolGate } from './toolbox';

const LOG_WEIGHT = z.object({
  weight: weightField,
  unit: weightUnitField.describe('The unit the person used'),
  day: dayField.optional().describe('YYYY-MM-DD. Leave out for today'),
});

export const weighInOut = ({ entryId, day, kg }: WeighIn, unit: WeightUnit) => ({
  entry_id: entryId,
  day,
  weight: fromKg(kg, unit),
  unit,
});

export function addBodyTools(server: McpServer, gate: ToolGate, person: Person): void {
  const body = new Body(person.timeZone, person.documents, person.now);

  addTool(server, gate, {
    name: 'log_weight',
    title: 'Log body weight',
    description:
      'Adds a weigh-in for the person. Only for their own body weight, never for a weight they lifted.',
    does: 'add',
    input: LOG_WEIGHT,
    run: async ({ weight, unit, day }) => {
      const { alreadyLogged, ...weighIn } = await body.logWeight(
        toKg(weight, unit),
        day ? requireRecentDay(person, day, 0) : todayOf(person)
      );

      return { ...weighInOut(weighIn, unit), already_logged: alreadyLogged };
    },
  });
}
