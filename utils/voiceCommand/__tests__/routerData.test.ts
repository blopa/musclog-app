import voiceRouterModel from '@/data/voiceRouterModel.json';
import { VOICE_ROUTER_MODEL } from '@/constants/localModels';
import { isPublishedModel } from '@/utils/localModels/install';
import { VOICE_ROUTER_HEAD } from '@/utils/voiceCommand/router';
import { VOICE_ACTION_TOOLS } from '@/utils/voiceCommand/types';

const EMBEDDING_SIZE = 384;

function allFinite(values: readonly number[]): boolean {
  return values.every((value) => typeof value === 'number' && Number.isFinite(value));
}

describe('voice router head', () => {
  it('has no duplicate classes and exactly the voice tools plus none', () => {
    expect(new Set(VOICE_ROUTER_HEAD.classes).size).toBe(VOICE_ROUTER_HEAD.classes.length);
    expect([...VOICE_ROUTER_HEAD.classes].sort()).toEqual([...VOICE_ACTION_TOOLS, 'none'].sort());
  });

  it('has equal numbers of classes, weight rows and biases', () => {
    expect(VOICE_ROUTER_HEAD.weights).toHaveLength(VOICE_ROUTER_HEAD.classes.length);
    expect(VOICE_ROUTER_HEAD.bias).toHaveLength(VOICE_ROUTER_HEAD.classes.length);
  });

  it('has 384 finite numbers in every weight row and in the reference embedding', () => {
    for (const row of VOICE_ROUTER_HEAD.weights) {
      expect(row).toHaveLength(EMBEDDING_SIZE);
      expect(allFinite(row)).toBe(true);
    }
    expect(VOICE_ROUTER_HEAD.reference.embedding).toHaveLength(EMBEDDING_SIZE);
    expect(allFinite(VOICE_ROUTER_HEAD.reference.embedding)).toBe(true);
  });
});

describe('data/voiceRouterModel.json', () => {
  const encoder = VOICE_ROUTER_HEAD.encoder;

  it('names the same encoder the head was trained on', () => {
    expect(voiceRouterModel.sha256).toBe(encoder.ggufSha256);
    expect(voiceRouterModel.bytes).toBe(encoder.ggufBytes);
    expect(voiceRouterModel.file).toBe(encoder.gguf);
  });

  it('has a revision that is empty or a 40-character lowercase commit', () => {
    expect(
      voiceRouterModel.revision === '' || /^[0-9a-f]{40}$/.test(voiceRouterModel.revision)
    ).toBe(true);
  });

  // A retrained encoder empties the record until `publish.sh` runs: such a build offers no download.
  it('is published, so builds offer the download', () => {
    expect(isPublishedModel(VOICE_ROUTER_MODEL)).toBe(true);
  });

  it('has a repository exactly when it has a revision, containing a slash', () => {
    expect(voiceRouterModel.repository === '').toBe(voiceRouterModel.revision === '');
    if (voiceRouterModel.repository !== '') {
      expect(voiceRouterModel.repository).toContain('/');
    }
  });
});

describe('VOICE_ROUTER_MODEL', () => {
  it('uses the repository and revision of the JSON file', () => {
    expect(VOICE_ROUTER_MODEL.repo).toBe(voiceRouterModel.repository);
    expect(VOICE_ROUTER_MODEL.revision).toBe(voiceRouterModel.revision);
  });

  it('has one file with the path, bytes and hash of the JSON file', () => {
    expect(VOICE_ROUTER_MODEL.files).toHaveLength(1);
    expect(VOICE_ROUTER_MODEL.files[0]).toMatchObject({
      path: voiceRouterModel.file,
      bytes: voiceRouterModel.bytes,
      sha256: voiceRouterModel.sha256,
    });
  });
});
