import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { ONLY_KEY, PROFILE } from '../../../../utils/cloud/documentKeys';
import { Body } from './body';
import { weighInOut } from './bodyTools';
import { Diary, MEALS } from './diary';
import { type EntryPlace, readEntryId } from './entryId';
import {
  dayField,
  foodOut,
  gramsField,
  nutrientFields,
  nutrientsIn,
  servingsField,
  timeField,
  weightField,
  weightUnitField,
} from './fields';
import { type Person, readNamed, requireRecentDay } from './person';
import { preferencesIn, toKg } from './preferences';
import { addTool, type ToolGate } from './toolbox';
import { missingEntry, ToolError } from './toolError';

const FOOD_DAYS_AHEAD = 7;

const entryField = z.string().max(200).describe('entry_id from get_day or from logging');

const UPDATE_ENTRY = z.object({
  entry_id: entryField,
  grams: gramsField.optional().describe('Food: the new weight. Its nutrients follow by themselves'),
  servings: servingsField.optional().describe('Food counted in servings: the new number'),
  ...z.object(nutrientFields).partial().shape,
  meal: z.enum(MEALS).optional(),
  day: dayField.optional().describe('YYYY-MM-DD, to move the entry'),
  time: timeField.optional().describe('Food: HH:MM, 24-hour'),
  weight: weightField.optional().describe('Weigh-in: the new body weight, together with unit'),
  unit: weightUnitField.optional(),
});

const DELETE_ENTRY = z.object({ entry_id: entryField });

function placeOf(person: Person, entryId: string): EntryPlace {
  const place = readEntryId(entryId);

  if (!place || !person.scopes.includes(place.type === 'food' ? 'food' : 'body')) {
    throw missingEntry();
  }

  return place;
}

export function addEntryTools(server: McpServer, gate: ToolGate, person: Person): void {
  const diary = new Diary(person.timeZone, person.documents, person.now);
  const body = new Body(person.timeZone, person.documents, person.now);
  const usualUnit = async () => {
    const rowsOf = await readNamed(person, { profile: { kind: PROFILE, key: ONLY_KEY } });
    return preferencesIn(rowsOf('profile')).weightUnit;
  };

  addTool(server, gate, {
    name: 'update_entry',
    title: 'Correct an entry',
    description:
      'Corrects one food entry or weigh-in. Send only what changes. If it was a different food, delete the entry and log the right one.',
    does: 'change',
    input: UPDATE_ENTRY,
    run: async ({ entry_id: entryId, weight, unit, ...change }) => {
      const place = placeOf(person, entryId);

      const { grams, servings, meal, day, time } = change;
      const ofFood = { grams, servings, meal, time, ...nutrientsIn(change) };

      if (place.type === 'food') {
        const wanted = { ...ofFood, day };

        if (weight !== undefined || unit !== undefined) {
          throw new ToolError('This is a food entry: weight and unit belong to a weigh-in.');
        }

        if (Object.values(wanted).every((value) => value === undefined)) {
          throw new ToolError(
            'Say what changes: an amount, nutrients, the meal, the day or the time.'
          );
        }

        const { day: newDay, ...entry } = await diary.change(place, {
          ...wanted,
          day: day && requireRecentDay(person, day, FOOD_DAYS_AHEAD),
        });

        return { day: newDay, ...foodOut(entry) };
      }

      if (Object.values(ofFood).some((value) => value !== undefined)) {
        throw new ToolError('This is a weigh-in: only weight, unit and day can change.');
      }

      if (weight === undefined ? day === undefined : unit === undefined) {
        throw new ToolError(
          'A weigh-in changes with weight and unit, with a day, or with all three.'
        );
      }

      const weighIn = await body.change(place, {
        kg: weight === undefined || unit === undefined ? undefined : toKg(weight, unit),
        day: day && requireRecentDay(person, day, 0),
      });

      return weighInOut(weighIn, unit ?? (await usualUnit()));
    },
  });

  addTool(server, gate, {
    name: 'delete_entry',
    title: 'Delete an entry',
    description:
      'Deletes one food entry or weigh-in from Musclog and from every phone of the person. This cannot be undone here.',
    does: 'delete',
    input: DELETE_ENTRY,
    run: async ({ entry_id: entryId }) => {
      const place = placeOf(person, entryId);

      return {
        deleted:
          place.type === 'food'
            ? foodOut(await diary.delete(place))
            : weighInOut(await body.delete(place), await usualUnit()),
      };
    },
  });
}
