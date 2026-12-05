import encoderRecord from '@/data/voiceRouterModel.json';
import appHelp from '@/data/coachAppHelp.json';
import head from '@/data/coachContextHead.json';
import exerciseVectors from '@/data/coachExerciseVectors.json';
import { parseCoachContextHead } from '@/utils/coachContext/head';
import { parseVectorIndex } from '@/utils/coachContext/vectorIndexFile';

describe('committed coach context data', () => {
  it('is a placeholder or a head trained on the published encoder file', () => {
    const isPlaceholder = 'untrained' in head && head.untrained === true;

    expect(isPlaceholder || parseCoachContextHead(head, encoderRecord.sha256) !== null).toBe(true);
  });

  it('has exercise vectors that are empty or for the published encoder', () => {
    expect(parseVectorIndex(exerciseVectors, encoderRecord.sha256)).not.toBeNull();
  });

  it('has an app help corpus with one vector per snippet', () => {
    const index = parseVectorIndex(appHelp.index, encoderRecord.sha256);

    expect(index).not.toBeNull();
    expect(index?.ids).toEqual(appHelp.snippets.map((snippet) => snippet.id));
  });
});
