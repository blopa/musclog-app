import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  LOCAL_MODEL_MIRROR_ORIGIN,
  LOCAL_MODELS,
  VOICE_ROUTER_MODEL,
} from '@/constants/localModels';
import { SPEECH_MODELS } from '@/constants/speechModels';
import { modelFileUrl, modelMirrorKey } from '@/utils/localModels/install';

const ROOT = path.resolve(__dirname, '../..');

function listing(): string[][] {
  const output = execFileSync(
    process.execPath,
    ['--no-warnings', path.join(ROOT, 'scripts/model-mirror/list.mjs')],
    { encoding: 'utf8' }
  );

  return output
    .trim()
    .split('\n')
    .map((line) => line.split('\t'));
}

describe('model mirror', () => {
  it('lists every file the app can download, keyed like the app reads it', () => {
    const manifests = [...LOCAL_MODELS, VOICE_ROUTER_MODEL, ...Object.values(SPEECH_MODELS)];
    const expected = manifests.flatMap((manifest) =>
      manifest.files.map((file) => [
        modelMirrorKey(manifest, file),
        modelFileUrl(manifest, file),
        String(file.bytes),
        file.sha256,
      ])
    );

    expect(listing()).toEqual(expected);
  });

  it('uploads to the bucket and hostname the app and the Terraform module name', () => {
    const script = readFileSync(path.join(ROOT, 'scripts/mirror-models-r2.sh'), 'utf8');
    const variables = readFileSync(path.join(ROOT, 'infra/models/variables.tf'), 'utf8');
    const host = new URL(LOCAL_MODEL_MIRROR_ORIGIN).host;

    expect(script).toContain(`MODEL_MIRROR_ORIGIN:-${LOCAL_MODEL_MIRROR_ORIGIN}}`);
    expect(variables).toContain(`default     = "${host}"`);
    expect(script).toContain('R2_BUCKET:-musclog-models}');
    expect(variables).toContain('default     = "musclog-models"');
  });
});
