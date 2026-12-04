import appHelpSnippets from '@/coach-context-model/data/appHelpSnippets.json';
import exercisesData from '@/data/exercisesData.json';
import {
  loadAppHelpCorpus,
  resetAppHelpCorpusForTests,
} from '@/services/coachContext/appHelpCorpus';
import {
  loadExerciseVectors,
  resetExerciseVectorsForTests,
} from '@/services/coachContext/exerciseVectors';

beforeEach(() => {
  resetExerciseVectorsForTests();
  resetAppHelpCorpusForTests();
});

describe('bundled lookup data', () => {
  it('ships one exercise vector per catalogue exercise, built for the current encoder', async () => {
    const vectors = await loadExerciseVectors();

    expect(vectors?.ids.length).toBe(exercisesData.length);
    expect(vectors?.dim).toBe(384);
  });

  it('ships every app help snippet with its vector, built for the current encoder', async () => {
    const corpus = await loadAppHelpCorpus();

    expect(corpus?.snippets.length).toBe(appHelpSnippets.snippets.length);
    expect(corpus?.index.ids).toEqual(appHelpSnippets.snippets.map((snippet) => snippet.id));
  });
});
