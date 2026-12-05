import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SAFE_KEY = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) {
      const path = `${ROOT}/${specifier.slice(2)}`;

      return {
        url: pathToFileURL(/\.(json|ts)$/.test(path) ? path : `${path}.ts`).href,
        shortCircuit: true,
      };
    }

    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('.json')) {
      return {
        format: 'module',
        source: `export default ${readFileSync(new URL(url), 'utf8')};`,
        shortCircuit: true,
      };
    }

    return next(url, context);
  },
});

const load = (path) => import(pathToFileURL(`${ROOT}/${path}`).href);

const { LOCAL_MODELS, VOICE_ROUTER_MODEL } = await load('constants/localModels.ts');
const { SPEECH_MODELS } = await load('constants/speechModels.ts');
const { isPublishedModel, modelFileUrl, modelMirrorKey } = await load(
  'utils/localModels/install.ts'
);

const manifests = [...LOCAL_MODELS, VOICE_ROUTER_MODEL, ...Object.values(SPEECH_MODELS)];
const seen = new Set();

for (const manifest of manifests) {
  if (!isPublishedModel(manifest)) {
    process.stderr.write(`skipping ${manifest.id}: not published\n`);
    continue;
  }

  for (const file of manifest.files) {
    const key = modelMirrorKey(manifest, file);
    if (!SAFE_KEY.test(key) || key.split('/').includes('..')) {
      throw new Error(`unsafe mirror key: ${key}`);
    }

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    process.stdout.write(
      [key, modelFileUrl(manifest, file), file.bytes, file.sha256].join('\t') + '\n'
    );
  }
}
