import fs from 'fs';
import path from 'path';

import { assertAiModelListRevision, buildAiModelListResource } from '@/utils/aiModelListResource';
import { BUNDLED_AI_MODEL_LIST } from '@/utils/aiModelList';

const PUBLISHED_FILE = path.join(__dirname, '../../public/data/ai-models/v1.json');

describe('aiModelListResource', () => {
  it('the committed public/data/ai-models/v1.json matches the bundled list (run npm run generate-ai-resources if this fails)', () => {
    const committed = fs.readFileSync(PUBLISHED_FILE, 'utf8');

    expect(committed).toBe(buildAiModelListResource().content);
  });

  it('passes when there is no previous file', () => {
    expect(() => assertAiModelListRevision(null, 'anything')).not.toThrow();
  });

  it('passes when the content is identical', () => {
    const { content } = buildAiModelListResource();

    expect(() => assertAiModelListRevision(content, content)).not.toThrow();
  });

  it('throws when the content changed but the published revision is not below the bundled one', () => {
    const previous = JSON.stringify({ ...BUNDLED_AI_MODEL_LIST }, null, 4);

    expect(() => assertAiModelListRevision(previous, buildAiModelListResource().content)).toThrow(
      /raise AI_MODEL_LIST_REVISION/
    );
  });

  it('passes when the published revision is lower than the bundled one', () => {
    const previous = JSON.stringify(
      { ...BUNDLED_AI_MODEL_LIST, revision: BUNDLED_AI_MODEL_LIST.revision - 1 },
      null,
      4
    );

    expect(() =>
      assertAiModelListRevision(previous, buildAiModelListResource().content)
    ).not.toThrow();
  });
});
