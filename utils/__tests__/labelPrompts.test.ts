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
  it('leaves units and arithmetic to the app by default', () => {
    const prompt = buildPrompt();

    expect(prompt).not.toMatch(/kilojoule|\bkJ\b/i);
    expect(prompt).not.toContain('4.184');
    expect(prompt).not.toContain('without fiber');
    expect(prompt).not.toContain('Keep in mind the relation between macros and calories');
  });

  it('asks for kilojoules when the label is read in kJ', () => {
    const prompt = buildPrompt('kj');

    expect(prompt).toContain('kJ');
    expect(prompt).not.toContain('4.184');
    expect(prompt).not.toContain('without fiber');
  });
});

describe('the label energy schema', () => {
  const energyProperties = (energyUnit?: 'kcal' | 'kj', dialect?: MealSchemaDialect) => {
    const [fn] = getEstimateMacrosFunctions(energyUnit, dialect) as any[];
    return fn.parameters;
  };

  it('names the energy field kj when kilojoules are asked for', () => {
    const parameters = energyProperties('kj');

    expect(parameters.properties).toHaveProperty('kj');
    expect(parameters.properties).not.toHaveProperty('kcal');
    expect(parameters.required).toContain('kj');
  });

  it.each<MealSchemaDialect>(['gemini', 'claude', 'on-device', 'gguf', 'optional'])(
    'leaves the barcode out of the required fields for %s',
    (dialect) => {
      const parameters = energyProperties('kcal', dialect);

      expect(parameters.properties.barcode.type).toBe('string');
      expect(parameters.required).not.toContain('barcode');
    }
  );

  it('lets a strict OpenAI reply answer null for the barcode', () => {
    const parameters = energyProperties('kcal', 'openai');

    expect(parameters.properties.barcode.type).toEqual(['string', 'null']);
    expect(parameters.required).toEqual(Object.keys(parameters.properties));
  });

  it('names the energy field kcal by default', () => {
    const parameters = energyProperties();

    expect(parameters.properties).toHaveProperty('kcal');
    expect(parameters.properties).not.toHaveProperty('kj');
  });
});
