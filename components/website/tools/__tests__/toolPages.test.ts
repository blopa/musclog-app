import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

import { localeScopeOf } from '@/components/website/localeRoutes';

import { TOOLS, toolPath } from '../toolsRegistry';

const root = join(__dirname, '..', '..', '..', '..');
const LOCALES = ['en-us', 'es-es', 'nl-nl', 'pt-br', 'ru-ru'];
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const strip = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const pascal = (key: string) => key.charAt(0).toUpperCase() + key.slice(1);

const SHARED_FUNCTIONS: Record<(typeof TOOLS)[number]['key'], string[]> = {
  oneRepMax: ['calculateAverage1RM', 'calculateRepsForTargetRIR', 'MAX_E1RM_REPS'],
  plateCalculator: ['platesPerSide', 'nearestLoadableKg'],
  strengthLevel: ['gradeStrength', 'MAX_E1RM_REPS', 'calculateAverage1RM'],
  warmUpCalculator: ['buildWarmupSets', 'platesPerSide'],
  rpeChart: ['repsInReserveFromRpe', 'calculateWeightForTargetRIR', 'calculateAverage1RM'],
  proteinCalculator: ['bodyweightProtein', 'PROTEIN_G_PER_KG_BODYWEIGHT'],
  calorieDeficit: ['calculateTDEE', 'getMinCalories'],
  netCarbs: ['digestibleCarbs', 'totalCarbsFromSource'],
  progressiveOverload: ['computeStartTarget', 'loadStepFor'],
  deloadCalculator: ['deloadedLoad', 'loadBelow', 'lighterSetCount'],
  workoutLogTemplate: ['parseWorkoutImport'],
  nutritionLogTemplate: ['inferCaloriesFromMacrosPer100g'],
  workoutBuilder: ['displayToKg', 'kgToDisplay'],
};

describe.each(TOOLS)('tool $key', ({ key, routeKey }) => {
  const slug = toolPath(key).split('/').pop()!;
  const folder = localeScopeOf(toolPath(key)) === 'en' ? 'en' : '[locale]';
  const pagePath = `app/(website)/${folder}/tools/${slug}`;
  const modelName = `${key}Model`;

  it('is a /tools route with a web page and a native redirect', () => {
    expect(toolPath(key)).toBe(`/tools/${slug}`);
    expect(existsSync(join(root, `${pagePath}.web.tsx`))).toBe(true);
    expect(read(`${pagePath}.tsx`)).toContain('<Redirect href="/app" />');
  });

  it('exports metadata for its route key and renders the shared layout', () => {
    const page = strip(read(`${pagePath}.web.tsx`));
    expect(page).toContain(`fixedMetadataFor('${routeKey}')`);
    expect(page).toContain(`routeKey="${routeKey}"`);
    expect(page).toContain('<ToolLayout');
  });

  it('calls the shared functions through its model', () => {
    const page = strip(read(`${pagePath}.web.tsx`));
    expect(page).toContain(`@/components/website/tools/${modelName}`);
    const model = strip(read(`components/website/tools/${modelName}.ts`));
    for (const identifier of SHARED_FUNCTIONS[key]) {
      expect(model).toMatch(new RegExp(`import[^;]*\\b${identifier}\\b[^;]*from '@/utils/`));
    }
  });

  it('has its copy in every locale, with the same keys', () => {
    const rootKey = `websiteTool${pascal(key)}`;
    const shape = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(shape)
        : value && typeof value === 'object'
          ? Object.fromEntries(
              Object.entries(value as Record<string, unknown>)
                .map(([k, v]) => [k.replace(PLURAL_SUFFIX, ''), shape(v)] as const)
                .sort(([a], [b]) => a.localeCompare(b))
            )
          : 'text';
    const copies = LOCALES.map((locale) =>
      JSON.parse(read(`lang/locales/${locale}/${rootKey}.json`))
    );
    for (const copy of copies) {
      expect(Object.keys(copy)).toEqual([rootKey]);
    }

    expect(copies.map((copy) => shape(copy))).toEqual(copies.map(() => shape(copies[0])));
  });

  it('has an SEO title and description in every locale', () => {
    for (const locale of LOCALES) {
      const seo = JSON.parse(read(`lang/locales/${locale}/website.json`)).website.seo.routes[
        routeKey
      ];
      expect(seo.title).toBeTruthy();
      expect(seo.description).toBeTruthy();
    }
  });
});
