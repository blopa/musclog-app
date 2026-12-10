import {
  getEstimateMacrosFunctions,
  getExtractMacrosFromLabelPrompt,
  getExtractMacrosFromLabelTextPrompt,
} from '../prompts';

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
  const energyProperties = (energyUnit?: 'kcal' | 'kj') => {
    const [fn] = getEstimateMacrosFunctions(true, false, energyUnit) as any[];
    return fn.parameters;
  };

  it('names the energy field kj when kilojoules are asked for', () => {
    const parameters = energyProperties('kj');

    expect(parameters.properties).toHaveProperty('kj');
    expect(parameters.properties).not.toHaveProperty('kcal');
    expect(parameters.required).toContain('kj');
  });

  it('names the energy field kcal by default', () => {
    const parameters = energyProperties();

    expect(parameters.properties).toHaveProperty('kcal');
    expect(parameters.properties).not.toHaveProperty('kj');
  });
});
