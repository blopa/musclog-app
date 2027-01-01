import {
  LFM_12B,
  LFM_VL_450M,
  TEXT_READER_MODELS,
  VOICE_ROUTER_MODEL,
} from '@/constants/localModels';
import type { LocalModelManifest } from '@/constants/localModels';
import { fileBasename, matchPickedFiles, type PickedModelFile } from '../importMatch';

const modelFile = LFM_VL_450M.files[0];
const projectorFile = LFM_VL_450M.files[1];
const modelName = fileBasename(modelFile.path);
const projectorName = fileBasename(projectorFile.path);

const pick = (name: string, size: number, uri = `file:///downloads/${name}`): PickedModelFile => ({
  uri,
  name,
  size,
});

describe('fileBasename', () => {
  it('keeps the part after the last slash', () => {
    expect(fileBasename('a/b/model.gguf')).toBe('model.gguf');
    expect(fileBasename('model.gguf')).toBe('model.gguf');
  });
});

describe('matchPickedFiles', () => {
  it('matches exact file names', () => {
    const result = matchPickedFiles(LFM_VL_450M, [
      pick(modelName, modelFile.bytes),
      pick(projectorName, projectorFile.bytes),
    ]);
    expect(result).toEqual({
      ok: true,
      selection: { withProjector: true },
      matched: [
        { picked: pick(modelName, modelFile.bytes), file: modelFile },
        { picked: pick(projectorName, projectorFile.bytes), file: projectorFile },
      ],
    });
  });

  it('matches a renamed download by its exact size', () => {
    const result = matchPickedFiles(LFM_VL_450M, [pick('model (1).gguf', modelFile.bytes)]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.matched[0].file).toBe(modelFile);
  });

  it('prefers a name match over a size match, then refuses the wrong size', () => {
    expect(matchPickedFiles(LFM_VL_450M, [pick(modelName, projectorFile.bytes)])).toEqual({
      ok: false,
      reason: 'wrongSize',
    });
  });

  it('accepts a file whose size the picker did not report', () => {
    const result = matchPickedFiles(LFM_VL_450M, [pick(modelName, 0)]);
    expect(result.ok && result.matched[0].file).toBe(modelFile);
  });

  it('rejects a file that matches nothing by name or size', () => {
    expect(
      matchPickedFiles(LFM_VL_450M, [pick(modelName, modelFile.bytes), pick('notes.txt', 12)])
    ).toEqual({
      ok: false,
      reason: 'unknownFile',
    });
  });

  it('rejects two picked files resolving to the same manifest file', () => {
    expect(
      matchPickedFiles(LFM_VL_450M, [
        pick(modelName, modelFile.bytes),
        pick('copy.gguf', modelFile.bytes),
      ])
    ).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('requires the model file', () => {
    expect(matchPickedFiles(LFM_VL_450M, [pick(projectorName, projectorFile.bytes)])).toEqual({
      ok: false,
      reason: 'noModelFile',
    });
  });

  it('reports no model file for an empty list', () => {
    expect(matchPickedFiles(LFM_VL_450M, [])).toEqual({ ok: false, reason: 'noModelFile' });
  });

  it('reports unknown files before duplicates and duplicates before a missing model file', () => {
    expect(
      matchPickedFiles(LFM_VL_450M, [pick(projectorName, projectorFile.bytes), pick('x', 1)])
    ).toEqual({ ok: false, reason: 'unknownFile' });
    expect(
      matchPickedFiles(LFM_VL_450M, [
        pick(projectorName, projectorFile.bytes),
        pick('copy.gguf', projectorFile.bytes),
      ])
    ).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('leaves the projector out when it is not picked', () => {
    const result = matchPickedFiles(LFM_VL_450M, [pick(modelName, modelFile.bytes)]);
    expect(result.ok && result.selection).toEqual({ withProjector: false });
  });

  it('accepts a manifest with no projector and reports withProjector false', () => {
    const result = matchPickedFiles(LFM_12B, [
      pick(fileBasename(LFM_12B.files[0].path), LFM_12B.files[0].bytes),
    ]);
    expect(result.ok && result.selection).toEqual({ withProjector: false });
  });

  it('matches a single-file router manifest', () => {
    const routerFile = VOICE_ROUTER_MODEL.files[0];
    const result = matchPickedFiles(VOICE_ROUTER_MODEL, [pick('router.gguf', routerFile.bytes)]);
    expect(result).toEqual({
      ok: true,
      selection: { withProjector: false },
      matched: [{ picked: pick('router.gguf', routerFile.bytes), file: routerFile }],
    });
  });

  it('orders matches like the manifest files, whatever the pick order', () => {
    const manifest: LocalModelManifest = LFM_VL_450M;
    const result = matchPickedFiles(manifest, [
      pick(projectorName, projectorFile.bytes),
      pick(modelName, modelFile.bytes),
    ]);
    expect(result.ok && result.matched.map((m) => m.file)).toEqual([modelFile, projectorFile]);
  });
});

describe('matchPickedFiles for a model whose files are all required', () => {
  const readerFiles = TEXT_READER_MODELS.large.files;
  const pickAll = () => readerFiles.map((file) => pick(fileBasename(file.path), file.bytes));

  it('accepts every required file', () => {
    expect(matchPickedFiles(TEXT_READER_MODELS.large, pickAll()).ok).toBe(true);
  });

  it('reports missingFile when a required file is not picked', () => {
    const withoutDictionary = pickAll().filter(
      (item) => item.name !== fileBasename(readerFiles[3].path)
    );

    expect(matchPickedFiles(TEXT_READER_MODELS.large, withoutDictionary)).toEqual({
      ok: false,
      reason: 'missingFile',
    });
  });
});
