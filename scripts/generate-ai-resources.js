#!/usr/bin/env node
/* eslint-disable no-undef */

/**
 * Writes the generated AI files into `public/`, which musclog.app serves: the exercise catalogue,
 * JSON Schemas and example plans an external assistant reads, and the model list the app downloads.
 * They are built from what the app itself uses so the published files cannot drift.
 *
 * Never hand-edit the output. It runs with `npm run web` and `npm run build-android-web`, and
 * `utils/aiWorkoutPlan/__tests__/publicResources.test.ts` fails when the committed files are stale.
 * A new major version writes new file names; keep the old ones for the apps that still link them.
 */
const fs = require('fs');
const path = require('path');
const createJiti = require('jiti');

const ROOT = path.join(__dirname, '..');

function loadPublicResources() {
  const jiti = createJiti(__filename, { alias: { '@': ROOT } });
  return [
    ...jiti(path.join(ROOT, 'utils/aiWorkoutPlan/publicResources.ts')).buildPublicResources(),
    ...jiti(path.join(ROOT, 'utils/mealPlanPublicResources.ts')).buildMealPlanPublicResources(),
    jiti(path.join(ROOT, 'utils/aiModelListResource.ts')).buildAiModelListResource(),
  ];
}

function writePublicResources(publicDirectory = path.join(ROOT, 'public')) {
  return loadPublicResources().map((resource) => {
    const target = path.join(publicDirectory, resource.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    resource.check?.(fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null);
    fs.writeFileSync(target, resource.content);
    return resource.path;
  });
}

if (require.main === module) {
  console.log(`[generate-ai-resources] wrote ${writePublicResources().join(', ')}`);
}

module.exports = { writePublicResources };
