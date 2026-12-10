import {
  getEstimateMacrosFunctions,
  getExtractMacrosFromLabelPrompt,
  getExtractMacrosFromLabelTextPrompt,
} from '../prompts';
import type { MealSchemaDialect } from '../structuredDialect';

const builders = [
  ['photo', getExtractMacrosFromLabelPrompt],
  ['OCR text', getExtractMacrosFromLabelTextPrompt],
] as const;

describe.each(builders)('the %s label prompt', (_, buildPrompt) => {
  it.each([
    ['', 'copy the energy value word for word'],
    ['kcal', 'copy the energy in kcal word for word'],
    ['kj', 'copy the energy in kJ word for word'],
  ] as const)('asks for the energy as printed when the unit is %j', (unit, phrase) => {
    const prompt = buildPrompt(unit);

    expect(prompt).toContain(phrase);
    expect(prompt).not.toContain('4.184');
    expect(prompt).not.toContain('without fiber');
    expect(prompt).not.toContain('Keep in mind the relation between macros and calories');
  });
});

describe('the label energy schema', () => {
  const parametersOf = (dialect: MealSchemaDialect) => {
    const [fn] = getEstimateMacrosFunctions(dialect) as any[];
    return fn.parameters;
  };

  it('reads the energy as a string as printed, with neither kcal nor kj', () => {
    const parameters = parametersOf('gemini');

    expect(parameters.properties.energyText.type).toBe('string');
    expect(parameters.properties).not.toHaveProperty('kcal');
    expect(parameters.properties).not.toHaveProperty('kj');
    expect(parameters.required).toContain('energyText');
  });

  it.each<MealSchemaDialect>(['gemini', 'claude', 'on-device', 'gguf', 'optional'])(
    'leaves the barcode out of the required fields for %s',
    (dialect) => {
      const parameters = parametersOf(dialect);

      expect(parameters.properties.barcode.type).toBe('string');
      expect(parameters.required).not.toContain('barcode');
    }
  );

  it('lets a strict OpenAI reply answer null for the barcode', () => {
    const parameters = parametersOf('openai');

    expect(parameters.properties.barcode.type).toEqual(['string', 'null']);
    expect(parameters.required).toEqual(Object.keys(parameters.properties));
  });
});
