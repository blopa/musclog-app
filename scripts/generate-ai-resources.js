#!/usr/bin/env node
/* eslint-disable no-undef */

/**
 * Writes the files an external AI assistant reads to build a workout plan into `public/`, which
 * musclog.app serves: the exercise catalogue, the plan's JSON Schema and an example plan. They are
 * built from `utils/aiWorkoutPlan/publicResources.ts`, the same code the app uses to share them as
 * files, so there is no second description of either to keep in step.
 *
 * Never hand-edit the output. It runs with `npm run web` and `npm run build-android-web`, and
 * `utils/aiWorkoutPlan/__tests__/publicResources.test.ts` fails when the committed files are stale.
 * A new major version writes new file names; keep the old ones for the apps that still link them.
 */
const fs = require('fs');
const Module = require('module');
const path = require('path');
const createJiti = require('jiti');

const ROOT = path.join(__dirname, '..');

function loadPublicResources() {
  const resolveFilename = Module._resolveFilename;
  // jiti 1 hands a `.json` import to Node's own require without applying its alias option.
  Module._resolveFilename = function resolveAlias(request, ...rest) {
    const target = request.startsWith('@/') ? path.join(ROOT, request.slice(2)) : request;
    return resolveFilename.call(this, target, ...rest);
  };

  try {
    const jiti = createJiti(__filename, { alias: { '@': ROOT } });
    return jiti(path.join(ROOT, 'utils/aiWorkoutPlan/publicResources.ts')).buildPublicResources();
  } finally {
    Module._resolveFilename = resolveFilename;
  }
}

function writePublicResources(publicDirectory = path.join(ROOT, 'public')) {
  return loadPublicResources().map((resource) => {
    const target = path.join(publicDirectory, resource.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, resource.content);
    return resource.path;
  });
}

if (require.main === module) {
  console.log(`[generate-ai-resources] wrote ${writePublicResources().join(', ')}`);
}

module.exports = { writePublicResources };
